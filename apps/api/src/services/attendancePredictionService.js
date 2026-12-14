/**
 * CollectiQ Event Attendance & Bhog/Pass Demand Forecasting Service (ML-6.6)
 * Multiple Linear Regression model projecting festival turnout and Bhog plate capacity.
 */

export function forecastEventAttendance({
    registered_households = 180,
    active_zones = 4,
    collection_progress_pct = 74,
    prior_year_attendance = 2400,
    day_profile = 'ASHTAMI', // 'SHASHTHI' | 'SAPTAMI' | 'ASHTAMI' | 'NAVAMI' | 'DASHAMI'
} = {}) {
    const DAY_MULTIPLIERS = {
        SHASHTHI: 0.72,
        SAPTAMI: 0.92,
        ASHTAMI: 1.28,
        NAVAMI: 1.18,
        DASHAMI: 1.05,
    };

    const households = Math.max(10, Number(registered_households) || 180);
    const zones = Math.max(1, Number(active_zones) || 4);
    const progress = Math.min(130, Math.max(0, Number(collection_progress_pct) || 74));
    const priorBase = Math.max(100, Number(prior_year_attendance) || 2400);
    const dayKey = (day_profile || 'ASHTAMI').toUpperCase();
    const dayMult = DAY_MULTIPLIERS[dayKey] || 1.0;

    // Multiple Linear Regression core:
    // y_hat = 180 + 4.8 * households + 95 * zones + 5.2 * progress_pct + 0.48 * priorBase
    const baseLinear = 180 + 4.8 * households + 95 * zones + 5.2 * progress + 0.48 * priorBase;
    const predictedTotal = Math.round((baseLinear * dayMult) / 10) * 10;
    const margin = Math.round(predictedTotal * 0.09);

    const bhogPlatesRecommended = Math.round((predictedTotal * 0.62) / 50) * 50;
    const passDemand = Math.round((predictedTotal * 0.35) / 10) * 10;

    const dailyBreakdown = Object.entries(DAY_MULTIPLIERS).map(([day, mult]) => ({
        day,
        predicted_footfall: Math.round((baseLinear * mult) / 10) * 10,
        bhog_plates: Math.round((baseLinear * mult * 0.62) / 50) * 50,
    }));

    return {
        model: 'Multiple Linear Regression (Turnout & Bhog Forecast)',
        day_profile: dayKey,
        predicted_attendance: predictedTotal,
        confidence_interval: {
            low: predictedTotal - margin,
            high: predictedTotal + margin,
            label: `${(predictedTotal - margin).toLocaleString('en-IN')} – ${(predictedTotal + margin).toLocaleString('en-IN')}`,
        },
        bhog_plates_recommended: bhogPlatesRecommended,
        vip_pass_demand_estimate: passDemand,
        daily_breakdown: dailyBreakdown,
    };
}
