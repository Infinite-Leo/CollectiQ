/**
 * CollectiQ Pending Donation Recovery Probability Service (ML-6.5)
 * Logistic Regression model p = 1 / (1 + e^-z) scoring unpaid/partial pledges in [0, 1].
 */

function sigmoid(z) {
    return 1 / (1 + Math.exp(-Math.max(-10, Math.min(10, z))));
}

export function predictRecoveryProbability(pledge = {}) {
    const promised = Number(pledge.promised_amount) || 0;
    const collected = Number(pledge.collected_amount) || 0;
    const pending = Math.max(0, Number(pledge.pending_amount ?? (promised - collected)));
    const status = (pledge.status || pledge.payment_status || 'PENDING').toUpperCase();
    const isPartial = status === 'PARTIAL' || collected > 0 ? 1 : 0;

    let daysToDue = 3;
    if (pledge.due_date) {
        const diffMs = new Date(pledge.due_date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
        daysToDue = Math.round(diffMs / (1000 * 60 * 60 * 24));
    }

    const remindersSent = Number(pledge.whatsapp_reminders_sent) || (pledge.last_reminder && pledge.last_reminder !== 'Never' ? 1 : 0);
    const hasPhone = Boolean(pledge.phone && String(pledge.phone).replace(/[^0-9]/g, '').length >= 10) ? 1 : 0;
    const isHighTierZone = /ballygunge|salt lake|gariahat|southern|park/i.test(pledge.zone || '') ? 1 : 0;

    // Calibrated Logistic Regression weights
    // Positive drivers: Partial advance paid (+1.25), valid phone (+0.55), Tier-1 zone (+0.45), upcoming due date
    // Negative drivers: Overdue > 3 days, very large unbacked pledge, repeated unanswered reminders
    const overduePenalty = daysToDue < 0 ? Math.min(1.5, Math.abs(daysToDue) * 0.18) : 0;
    const dueSoonBoost = daysToDue >= 0 && daysToDue <= 5 ? 0.35 : 0;
    const sizePenalty = pending > 10000 ? 0.35 : pending > 5000 ? 0.15 : 0;
    const reminderFatigue = remindersSent > 2 ? (remindersSent - 2) * 0.2 : 0;

    const z =
        0.15 +
        1.25 * isPartial +
        0.55 * hasPhone +
        0.45 * isHighTierZone +
        dueSoonBoost -
        overduePenalty -
        sizePenalty -
        reminderFatigue;

    const probability = Number(sigmoid(z).toFixed(2));
    const riskBand = probability >= 0.72 ? 'HIGH_LIKELIHOOD' : probability >= 0.45 ? 'MODERATE' : 'AT_RISK';

    const recommendedAction = isPartial
        ? 'High conversion chance (partial paid) — send WhatsApp UPI balance link'
        : daysToDue < 0
            ? 'Overdue promise date — assign priority collector visit today'
            : hasPhone
                ? 'Schedule gentle WhatsApp reminder before promised date'
                : 'Door-to-door follow-up needed (missing phone)';

    return {
        recovery_probability: probability,
        recovery_percent: Math.round(probability * 100),
        risk_band: riskBand,
        days_to_due: pledge.due_date ? daysToDue : null,
        is_overdue: Boolean(pledge.due_date && daysToDue < 0),
        recommended_action: recommendedAction,
    };
}
