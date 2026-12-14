import { useEffect, useState } from 'react';
import { Brain, RefreshCw, AlertTriangle, Users, MapPinned } from 'lucide-react';
import { apiFetch } from '../utils/api';

export default function Intelligence() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const load = async () => {
        setLoading(true); setError('');
        try {
            const [pace, donors, anomalies, recovery] = await Promise.all([apiFetch('/api/ml/attendance'), apiFetch('/api/ml/donor-intelligence'), apiFetch('/api/ml/anomalies'), apiFetch('/api/ml/recovery-queue')]);
            setData({ pace: pace.data, donors: donors.data, anomalies: anomalies.data || [], recovery: recovery.data || [] });
        } catch (err) { setError(err.message || 'Unable to load intelligence data'); }
        finally { setLoading(false); }
    };
    useEffect(() => { load(); }, []);
    return <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}><div><h2 style={{ fontFamily: 'var(--font-heading)' }}>AI &amp; ML Intelligence</h2><p style={{ color: 'var(--text-muted)', marginTop: 4 }}>Predictions calculated from this club&apos;s persisted records.</p></div><button className="btn btn-secondary" onClick={load}><RefreshCw size={14} /> Refresh</button></div>
        {error && <div className="alert alert-error">{error}</div>}
        {loading ? <div className="card" style={{ padding: 32 }}>Loading intelligence…</div> : data && <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16, marginBottom: 20 }}>
                <div className="card" style={{ padding: 20 }}><Brain size={20} /><div style={{ color: 'var(--text-muted)', marginTop: 12 }}>Predicted attendance</div><strong style={{ fontSize: 28 }}>{data.pace.predicted_attendance?.toLocaleString('en-IN')}</strong></div>
                <div className="card" style={{ padding: 20 }}><Users size={20} /><div style={{ color: 'var(--text-muted)', marginTop: 12 }}>Donors at risk</div><strong style={{ fontSize: 28 }}>{data.donors?.total_flagged || 0}</strong></div>
                <div className="card" style={{ padding: 20 }}><AlertTriangle size={20} /><div style={{ color: 'var(--text-muted)', marginTop: 12 }}>Anomalies detected</div><strong style={{ fontSize: 28 }}>{data.anomalies.length}</strong></div>
                <div className="card" style={{ padding: 20 }}><MapPinned size={20} /><div style={{ color: 'var(--text-muted)', marginTop: 12 }}>Recovery queue</div><strong style={{ fontSize: 28 }}>{data.recovery.length}</strong></div>
            </div>
            <div className="card" style={{ padding: 20 }}><h3>Priority donor follow-ups</h3>{(data.donors?.donors || []).slice(0, 8).map((donor) => <div key={donor.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border-light)' }}><span>{donor.donor_name}</span><span>{donor.risk_level} · ₹{Number(donor.prior_year_amount || 0).toLocaleString('en-IN')}</span></div>)}</div>
        </>}
    </div>;
}
