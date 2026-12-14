import { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import { apiFetch } from '../utils/api';
import { useAuth } from './AuthContext';
import { useI18n } from './I18nContext';

const AppDataContext = createContext(null);

export function useAppData() {
    const ctx = useContext(AppDataContext);
    if (!ctx) throw new Error('useAppData must be used within <AppDataProvider>');
    return ctx;
}

export function AppDataProvider({ children }) {
    const { isAuthenticated, session } = useAuth();
    const { lang, activeFestival } = useI18n();
    
    const [donors, setDonors] = useState([]);
    const [donations, setDonations] = useState([]);
    const [houses, setHouses] = useState([]);
    const [collectors, setCollectors] = useState([]);
    
    // Aggregated stats from backend /api/dashboard/summary
    const [dashboardStats, setDashboardStats] = useState({
        total_collection: 0,
        total_donations: 0,
        today_collection: 0,
        today_donations: 0,
        total_houses: 0,
        collected_houses: 0,
        pending_houses: 0
    });
    
    const [trendData, setTrendData] = useState([]);
    const [paymentSplit, setPaymentSplit] = useState([]);
    const [collectorRanking, setCollectorRanking] = useState([]);
    const [zoneCollections, setZoneCollections] = useState([]);
    const [campaignTargetData, setCampaignTargetData] = useState({
        event_id: '00000000-0000-0000-0000-000000000001',
        event_name: 'Durga Puja 2026',
        target_amount: 2500000,
        history: [],
    });
    
    const [loading, setLoading] = useState(true);

    const refreshAppData = useCallback(async () => {
        if (!isAuthenticated) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const [
                donorsRes,
                donationsRes,
                housesRes,
                collectorsRes,
                summaryRes,
                trendRes,
                splitRes,
                collectorRes,
                zoneRes,
                targetRes
            ] = await Promise.all([
                apiFetch('/api/donors'),
                apiFetch('/api/donations?limit=100'),
                apiFetch('/api/houses'),
                apiFetch('/api/collectors'),
                apiFetch('/api/dashboard/summary'),
                apiFetch('/api/dashboard/trend?days=10'),
                apiFetch('/api/dashboard/payment-split'),
                apiFetch('/api/dashboard/collector-stats'),
                apiFetch('/api/dashboard/zone-collections').catch(() => ({ data: [] })),
                apiFetch('/api/events/active-target').catch(() => ({ data: null }))
            ]);

            if (donorsRes.data) {
                setDonors(donorsRes.data.map(d => ({
                    ...d,
                    zone: d.zones?.name || 'Zone A'
                })));
            }

            if (donationsRes.data) {
                setDonations(donationsRes.data.map(d => ({
                    ...d,
                    receipt: d.receipt_number,
                    donor: d.donors?.full_name || '-',
                    collector: d.users?.full_name || 'Collector',
                    zone: d.zones?.name || '-',
                    mode: d.payment_mode,
                    status: d.payment_status,
                    date: d.collected_at || d.created_at
                })));
            }

            if (housesRes.data) {
                setHouses(housesRes.data.map(h => ({
                    ...h,
                    collected: h.is_collected,
                    lastYear: h.last_year || 0,
                    zone: h.zones?.name || 'Zone A',
                    donor: h.donors?.full_name || h.donor_name || 'Guest',
                    phone: h.donors?.phone || h.phone || '-'
                })));
            }
            if (collectorsRes.data) {
                setCollectors(collectorsRes.data);
            }
            if (summaryRes) setDashboardStats(summaryRes);
            if (trendRes.data) {
                setTrendData(trendRes.data.map(t => ({ date: t.date, amount: t.total_amount })));
            }
            if (splitRes.data) {
                const split = splitRes.data.map(s => ({
                    name: s.payment_mode === 'bank_transfer' ? 'Bank Transfer' : s.payment_mode.toUpperCase(),
                    value: s.count,
                    color: s.payment_mode === 'cash' ? '#D97706' : s.payment_mode === 'upi' ? '#3B82F6' : '#10B981'
                }));
                if (split.length > 0) setPaymentSplit(split);
            }
            if (collectorRes.data) {
                setCollectorRanking(collectorRes.data.map(c => ({ name: c.collector_name || 'Unknown', amount: c.total_amount })));
            }
            if (zoneRes?.data) setZoneCollections(zoneRes.data);
            if (targetRes?.data) setCampaignTargetData(targetRes.data);
        } catch (err) {
            console.error("Failed to fetch app data:", err);
        } finally {
            setLoading(false);
        }
    }, [isAuthenticated, session]);

    useEffect(() => {
        refreshAppData();
    }, [refreshAppData]);


    // ── Mutations ─────────────────────────────────────────
    
    const addDonor = useCallback(async (donor) => {
        try {
            const payload = { full_name: donor.full_name, phone: donor.phone || null };
            const res = await apiFetch('/api/donors', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            if (res.data) {
                // Only add to local state if it's genuinely new
                if (!res.existing) {
                    setDonors(prev => [...prev, { ...res.data, zone: 'Zone A' }]);
                }
                return res.data;
            }
        } catch (err) {
            console.error("Failed to add donor:", err);
            // Fallback: try to find existing donor in local state
            const existing = donors.find(d =>
                d.full_name === donor.full_name ||
                (donor.phone && d.phone === donor.phone)
            );
            if (existing) return existing;
            throw err;
        }
    }, [donors]);

    const addDonation = useCallback(async (donation) => {
        try {
            if (!donation.donor_id) {
                throw new Error('Cannot create donation: donor_id is required');
            }
            const payload = {
                amount: parseFloat(donation.amount),
                promised_amount: donation.promised_amount ? parseFloat(donation.promised_amount) : undefined,
                payment_mode: donation.mode || 'cash',
                donor_id: donation.donor_id,
                donor_name: donation.donor,
                phone: donation.phone,
                payment_status: donation.status || 'paid',
                due_date: donation.due_date || null,
                notes: donation.notes || null,
                lang: donation.lang || lang,
                event_name: donation.event_name || activeFestival,
            };
            const res = await apiFetch('/api/donations', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            if (res.data) {
                const donorName = donors.find(d => d.id === donation.donor_id)?.full_name || donation.donor || 'Unknown';
                const collectorName = collectors.find(c => c.id === res.data.collector_id)?.name
                    || session?.user?.user_metadata?.full_name
                    || 'Collector';
                const newDonation = {
                    ...res.data,
                    receipt: res.data.receipt_number,
                    donor: donorName,
                    collector: collectorName,
                    mode: res.data.payment_mode,
                    status: res.data.payment_status,
                    date: res.data.collected_at || res.data.created_at
                };
                setDonations(prev => [newDonation, ...prev]);
                const summaryRes = await apiFetch('/api/dashboard/summary').catch(() => null);
                if (summaryRes) setDashboardStats(summaryRes);
                return { ...res.data, whatsapp_receipt: res.whatsapp_receipt || null };
            }
        } catch (err) {
            console.error("Failed to add donation:", err);
            throw err;
        }
    }, [collectors, donors, session]);

    const addHouse = useCallback(async (house) => {
        try {
            const payload = {
                address_line: house.address,
                donor_name: house.donor,
                phone: house.phone,
                priority: house.priority || 'normal',
                last_year_amount: house.lastYear || 0,
                latitude: house.lat,
                longitude: house.lng
            };
            const res = await apiFetch('/api/houses', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            if (res.data) {
                setHouses(prev => [...prev, {
                    ...res.data,
                    collected: res.data.is_collected,
                    lastYear: res.data.last_year,
                    donor: res.data.donor_name
                }]);
                return res.data;
            }
        } catch (err) {
            console.error("Failed to add house:", err);
            throw err;
        }
    }, []);

    const toggleHouseCollected = useCallback(async (houseId) => {
        const house = houses.find(h => h.id === houseId);
        if (!house) return;

        const newCollectedState = !house.is_collected;

        // Optimistic update
        setHouses(prev => prev.map(h =>
            h.id === houseId ? { ...h, is_collected: newCollectedState } : h
        ));

        try {
            await apiFetch(`/api/houses/${houseId}`, {
                method: 'PATCH',
                body: JSON.stringify({ is_collected: newCollectedState })
            });
        } catch (err) {
            console.error("Failed to toggle house status:", err);
            // Revert on failure
            setHouses(prev => prev.map(h =>
                h.id === houseId ? { ...h, is_collected: house.is_collected } : h
            ));
        }
    }, [houses]);

    const updateCampaignTarget = useCallback(async (newTarget, reason) => {
        const eventId = campaignTargetData?.event_id || '00000000-0000-0000-0000-000000000001';
        const res = await apiFetch(`/api/events/${eventId}/target`, {
            method: 'PATCH',
            body: JSON.stringify({ target_amount: Number(newTarget), reason }),
        });
        if (res?.data) {
            setCampaignTargetData((prev) => ({
                ...prev,
                target_amount: Number(res.data.target_amount),
                history: res.data.history_entry
                    ? [res.data.history_entry, ...(prev.history || [])]
                    : prev.history || [],
            }));
        }
        return res;
    }, [campaignTargetData?.event_id]);

    const refreshCollectors = useCallback(async () => {
        const res = await apiFetch('/api/collectors').catch(() => null);
        if (res?.data) setCollectors(res.data);
        return res;
    }, []);

    // ── Computed Values ────────────────────────────────────
    
    // We map the backend dashboardStats to the keys the UI expects
    const stats = useMemo(() => ({
        totalCollection: dashboardStats.total_collection,
        todaysCollection: dashboardStats.today_collection,
        pendingHouses: dashboardStats.pending_houses,
        collectedHouses: dashboardStats.collected_houses,
        totalHouses: dashboardStats.total_houses,
        activeCollectors: collectors.filter(c => c.status === 'active').length || Array.from(
            new Set(donations.map(d => d.collector).filter(Boolean))
        ).length,
        totalCollectors: collectors.length,
        totalDonations: dashboardStats.total_donations,
        paymentSplit: paymentSplit,
        campaignTarget: Number(campaignTargetData?.target_amount || 2500000),
    }), [dashboardStats, paymentSplit, collectors, donations, campaignTargetData]);

    // Recent donations (latest 5) - already mapped in initial load
    const recentDonations = useMemo(() => {
        return donations.slice(0, 5).map(d => ({
            ...d,
            time: getRelativeTime(d.date || d.created_at),
        }));
    }, [donations]);

    const value = {
        isLoadingAppData: loading,
        // Raw data
        donors, donations, houses, collectors,
        // Mutations
        addDonor, addDonation, addHouse, toggleHouseCollected,
        updateCampaignTarget, refreshCollectors, refreshAppData,
        // Computed
        stats, trendData, collectorRanking, recentDonations,
        zoneCollections, campaignTargetData,
    };

    return (
        <AppDataContext.Provider value={value}>
            {children}
        </AppDataContext.Provider>
    );
}

// ── Helpers ──────────────────────────────────────────────────────
function getRelativeTime(isoDate) {
    if (!isoDate) return '-';
    const diff = Date.now() - new Date(isoDate).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hr ago`;
    const days = Math.floor(hrs / 24);
    return `${days} day${days > 1 ? 's' : ''} ago`;
}
