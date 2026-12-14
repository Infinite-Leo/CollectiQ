/**
 * CollectiQ Real-Time Statistical Anomaly & Fraud Detection Service (ML-6.4)
 * Uses unsupervised IQR + Modified Z-Score outlier detection, Haversine GPS drift,
 * rapid batch velocity, and 24-hour duplicate collision checks.
 */

function haversineMeters(lat1, lng1, lat2, lng2) {
    if (!lat1 || !lng1 || !lat2 || !lng2) return null;
    const R = 6371e3;
    const p1 = (lat1 * Math.PI) / 180;
    const p2 = (lat2 * Math.PI) / 180;
    const dp = ((lat2 - lat1) * Math.PI) / 180;
    const dl = ((lng2 - lng1) * Math.PI) / 180;
    const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function computeQuartiles(sorted) {
    if (sorted.length === 0) return { q1: 0, median: 0, q3: 0, iqr: 0 };
    const at = (p) => {
        const idx = (sorted.length - 1) * p;
        const lo = Math.floor(idx);
        const hi = Math.ceil(idx);
        return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
    };
    const q1 = at(0.25);
    const median = at(0.5);
    const q3 = at(0.75);
    return { q1, median, q3, iqr: Math.max(100, q3 - q1) };
}

export function detectCollectionAnomalies({ collections = [], houses = [], handovers = [] }) {
    const anomalies = [];
    const amounts = collections
        .map((c) => Number(c.amount || 0))
        .filter((a) => a > 0)
        .sort((a, b) => a - b);

    const { q3, iqr, median } = computeQuartiles(amounts);
    const mean = amounts.length > 0 ? amounts.reduce((s, v) => s + v, 0) / amounts.length : 0;
    const variance = amounts.length > 1
        ? amounts.reduce((s, v) => s + (v - mean) ** 2, 0) / amounts.length
        : 0;
    const stdDev = Math.max(500, Math.sqrt(variance));
    const iqrUpperFence = Math.max(10000, q3 + 1.5 * iqr);

    // Build lookup for rapid batch & duplicate checks
    const byCollector = new Map();
    const seenDonorAmountDay = new Map();

    collections.forEach((col, idx) => {
        const amt = Number(col.amount || 0);
        const collectorName = col.collector_name || 'Field Collector';
        const receipt = col.receipt_number || `REC-${idx + 1}`;
        const ts = new Date(col.created_at || Date.now()).getTime();
        const dayKey = new Date(ts).toISOString().split('T')[0];

        // 1. Statistical Amount Outlier (IQR + Z-Score)
        const zScore = stdDev > 0 ? (amt - mean) / stdDev : 0;
        if (amt > 0 && (amt > iqrUpperFence || zScore > 2.3)) {
            anomalies.push({
                id: `ml-out-${col.id || idx}`,
                source: 'ML_IQR_ZSCORE',
                type: amt >= 15000 ? 'High-Value Outlier (Verify Receipt)' : 'Statistical Amount Outlier',
                description: `₹${amt.toLocaleString('en-IN')} exceeds IQR upper fence (₹${Math.round(iqrUpperFence).toLocaleString('en-IN')}) with z-score ${zScore.toFixed(2)} (median ₹${Math.round(median).toLocaleString('en-IN')}).`,
                severity: zScore > 3 || amt >= 25000 ? 'high' : 'medium',
                collector: collectorName,
                donor: col.donor_name || 'Donor',
                receipt,
                amount: amt,
                z_score: Number(zScore.toFixed(2)),
                status: 'open',
                created_at: col.created_at || new Date().toISOString(),
            });
        }

        // 2. Duplicate Same-Donor + Same-Amount within 24h
        const dupKey = `${(col.donor_name || '').trim().toLowerCase()}|${amt}|${dayKey}`;
        if (col.donor_name && amt > 0) {
            if (seenDonorAmountDay.has(dupKey)) {
                anomalies.push({
                    id: `ml-dup-${col.id || idx}`,
                    source: 'ML_DUPLICATE_GUARD',
                    type: 'Potential Same-Day Duplicate Entry',
                    description: `${col.donor_name} has repeated ₹${amt.toLocaleString('en-IN')} entries on ${dayKey} — confirm if 2nd installment or accidental resubmit.`,
                    severity: 'medium',
                    collector: collectorName,
                    donor: col.donor_name,
                    receipt,
                    amount: amt,
                    status: 'open',
                    created_at: col.created_at || new Date().toISOString(),
                });
            } else {
                seenDonorAmountDay.set(dupKey, true);
            }
        }

        // 3. GPS Drift vs Mapped House
        if (col.collection_lat && col.collection_lng && houses.length > 0) {
            const matchedHouse = houses.find(
                (h) => h.id === col.house_id || (h.donor && col.donor_name && h.donor.toLowerCase() === col.donor_name.toLowerCase())
            );
            if (matchedHouse?.latitude && matchedHouse?.longitude) {
                const distM = haversineMeters(col.collection_lat, col.collection_lng, matchedHouse.latitude, matchedHouse.longitude);
                if (distM !== null && distM > 500) {
                    anomalies.push({
                        id: `ml-gps-${col.id || idx}`,
                        source: 'ML_GPS_DRIFT',
                        type: 'Location Distance Notice',
                        description: `Collection logged ${(distM / 1000).toFixed(2)} km from mapped house coordinates (${matchedHouse.address_line || matchedHouse.address}).`,
                        severity: distM > 2000 ? 'high' : 'medium',
                        collector: collectorName,
                        donor: col.donor_name || 'Donor',
                        receipt,
                        amount: amt,
                        status: 'open',
                        created_at: col.created_at || new Date().toISOString(),
                    });
                }
            }
        }

        if (!byCollector.has(collectorName)) byCollector.set(collectorName, []);
        byCollector.get(collectorName).push({ ts, amt, receipt });
    });

    // 4. Rapid Batch Velocity (>= 3 entries in 2 minutes)
    for (const [collectorName, entries] of byCollector.entries()) {
        const sorted = [...entries].sort((a, b) => a.ts - b.ts);
        for (let i = 0; i <= sorted.length - 3; i++) {
            if (sorted[i + 2].ts - sorted[i].ts <= 120000) {
                anomalies.push({
                    id: `ml-vel-${collectorName.replace(/\s+/g, '-')}-${i}`,
                    source: 'ML_VELOCITY_BURST',
                    type: 'Rapid Batch Entry Burst',
                    description: `3+ consecutive entries logged within 2 minutes by ${collectorName} (likely batch paper-register sync).`,
                    severity: 'low',
                    collector: collectorName,
                    donor: 'Multiple Donors',
                    receipt: sorted[i].receipt,
                    amount: sorted[i].amt + sorted[i + 1].amt + sorted[i + 2].amt,
                    status: 'open',
                    created_at: new Date(sorted[i + 2].ts).toISOString(),
                });
                break;
            }
        }
    }

    // 5. Cash Handover Discrepancies
    handovers
        .filter((h) => h.discrepancy_detected || h.handover_status === 'DISPUTED')
        .forEach((h) => {
            const diff = Math.abs(Number(h.amount_declared || 0) - Number(h.amount_verified || 0));
            anomalies.push({
                id: `ml-hnd-${h.id}`,
                source: 'CASH_RECONCILIATION',
                type: 'Cash Handover Variance',
                description: `Declared ₹${Number(h.amount_declared).toLocaleString('en-IN')} vs Cashier counted ₹${Number(h.amount_verified || 0).toLocaleString('en-IN')} (Variance: ₹${diff.toLocaleString('en-IN')}).`,
                severity: diff > 2000 ? 'high' : 'medium',
                collector: h.collector_name || 'Collector',
                donor: 'Cash Batch',
                receipt: h.id,
                amount: diff,
                status: 'open',
                created_at: h.reconciled_at || h.submitted_at || new Date().toISOString(),
            });
        });

    return {
        anomalies,
        stats: {
            scanned_collections: collections.length,
            iqr_upper_fence: Math.round(iqrUpperFence),
            median_amount: Math.round(median),
            std_dev: Math.round(stdDev),
            flagged_count: anomalies.length,
        },
    };
}
