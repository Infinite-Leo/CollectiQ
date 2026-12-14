import { useState, useMemo, useRef, useEffect } from 'react';
import {
    Search,
    Plus,
    Upload,
    MapPin,
    CheckCircle,
    Clock,
    X,
    Home,
    Loader2,
    Calendar,
    UserCheck,
    CalendarDays,
    Phone,
    TrendingUp,
    LayoutGrid,
    List,
    ExternalLink,
    Send,
    Compass,
    Sparkles,
    Navigation,
    Route,
} from 'lucide-react';
import Modal from '../components/Modal';
import { useToast } from '../components/ui/Toast';
import HouseMap from '../components/HouseMap';
import { useAppData } from '../context/AppDataContext';
import { geocodeAddress } from '../utils/geocoding';
import { apiFetch } from '../utils/api';
import { formatIndianCurrency } from '../utils/indianNumberFormat';

function priorityBadge(p) {
    return `badge badge-${p || 'normal'}`;
}

export default function Houses() {
    const { houses, addHouse, toggleHouseCollected, isLoadingAppData } = useAppData();
    const [localHouses, setLocalHouses] = useState([]);
    const [search, setSearch] = useState('');
    const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table' | 'route'
    const [showAddModal, setShowAddModal] = useState(false);
    const [showImportModal, setShowImportModal] = useState(false);
    const [showScheduleModal, setShowScheduleModal] = useState(false);
    const [selectedHouseForSchedule, setSelectedHouseForSchedule] = useState(null);
    const [routeOptimizing, setRouteOptimizing] = useState(false);
    const [optimizedRoute, setOptimizedRoute] = useState(null);

    // Schedule form state
    const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().split('T')[0]);
    const [scheduledTime, setScheduledTime] = useState('11:00');
    const [scheduleNotes, setScheduleNotes] = useState('');
    const [schedulingVisit, setSchedulingVisit] = useState(false);

    const [newHouse, setNewHouse] = useState({
        address: '',
        donor: '',
        phone: '',
        zone: 'Zone A',
        priority: 'normal',
        expected_amount: '',
    });
    const [importData, setImportData] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showClusterModal, setShowClusterModal] = useState(false);
    const [clusterTeamsCount, setClusterTeamsCount] = useState(3);
    const [clusteringLoading, setClusteringLoading] = useState(false);
    const [clusterResult, setClusterResult] = useState(null);
    const [showHeatmap, setShowHeatmap] = useState(true);
    const fileRef = useRef(null);
    const toast = useToast();

    const handleRunClustering = async () => {
        setClusteringLoading(true);
        try {
            const payload = allHouses.map((h) => ({
                id: h.id,
                address_line: h.address,
                latitude: h.lat,
                longitude: h.lng,
                expected_amount: h.expected_amount || h.lastYear || 2000,
                lastYear: h.lastYear || 0,
                is_collected: Boolean(h.collected || h.is_collected),
                donor_name: h.donor || 'Resident',
                phone: h.phone || '',
                zone: h.zone || 'Zone A',
            }));

            const res = await apiFetch('/api/v1/ml/territory-heatmap', {
                method: 'POST',
                body: JSON.stringify({
                    teams_count: clusterTeamsCount,
                    houses: payload,
                }),
            });

            if (res?.data?.clusters) {
                setClusterResult(res.data);
                toast.success(`Generated ${res.data.teams_count} priority-ranked territory clusters!`);
            }
        } catch (err) {
            toast.error(err.message || 'Failed to partition territories');
        } finally {
            setClusteringLoading(false);
        }
    };

    const DEFAULT_COMMUNITY_HOUSES = [
        {
            id: 'house-kol-1',
            address: '14/2B Dover Lane, Ballygunge',
            donor: 'Aniruddha Roy & Family',
            phone: '9830112233',
            zone: 'Zone A',
            priority: 'high',
            expected_amount: 5000,
            lastYear: 4500,
            collected: false,
            lat: 22.5218,
            lng: 88.3634,
            last_visit_date: '2026-09-08',
        },
        {
            id: 'house-kol-2',
            address: '38 Gariahat Road, Golpark',
            donor: 'Dr. Debabrata Sen',
            phone: '9831223344',
            zone: 'Zone B',
            priority: 'critical',
            expected_amount: 10000,
            lastYear: 8000,
            collected: true,
            lat: 22.5167,
            lng: 88.3665,
            last_visit_date: '2026-09-10',
        },
        {
            id: 'house-kol-3',
            address: '72/1 Rashbehari Avenue, Deshapriya Park',
            donor: 'Smt. Minati Banerjee',
            phone: '9832334455',
            zone: 'Zone A',
            priority: 'normal',
            expected_amount: 2500,
            lastYear: 2000,
            collected: false,
            lat: 22.5185,
            lng: 88.3542,
            last_visit_date: null,
        },
        {
            id: 'house-kol-4',
            address: 'Block BD-45, Sector 1, Salt Lake',
            donor: 'Sunil Mukherjee',
            phone: '9833445566',
            zone: 'Zone C',
            priority: 'high',
            expected_amount: 4000,
            lastYear: 3500,
            collected: false,
            lat: 22.5878,
            lng: 88.4162,
            last_visit_date: null,
        },
        {
            id: 'house-kol-5',
            address: '10/4 Southern Avenue, Rabindra Sarobar',
            donor: 'Amitava Ganguly',
            phone: '9834556677',
            zone: 'Zone B',
            priority: 'normal',
            expected_amount: 3000,
            lastYear: 2500,
            collected: true,
            lat: 22.5112,
            lng: 88.3578,
            last_visit_date: '2026-09-09',
        },
        {
            id: 'house-kol-6',
            address: 'Block CF-8, Sector 2, Salt Lake',
            donor: 'Pranab Kumar Das',
            phone: '9835667788',
            zone: 'Zone C',
            priority: 'normal',
            expected_amount: 2000,
            lastYear: 1800,
            collected: false,
            lat: 22.5824,
            lng: 88.4215,
            last_visit_date: null,
        },
        {
            id: 'house-kol-7',
            address: '22 Purna Das Road, Hindustan Park',
            donor: 'Soumitra Chatterjee (Patron)',
            phone: '9836778899',
            zone: 'Zone A',
            priority: 'critical',
            expected_amount: 15000,
            lastYear: 12000,
            collected: false,
            lat: 22.5204,
            lng: 88.3610,
            last_visit_date: '2026-09-05',
        },
        {
            id: 'house-kol-8',
            address: '5/1 Hindustan Road',
            donor: 'Rita Chakraborty',
            phone: '9837889900',
            zone: 'Zone A',
            priority: 'low',
            expected_amount: 1000,
            lastYear: 1000,
            collected: true,
            lat: 22.5235,
            lng: 88.3648,
            last_visit_date: '2026-09-11',
        },
    ];

    // Merge context houses with fallback seeds and any local updates
    const allHouses = useMemo(() => {
        const base = (houses && houses.length > 0) ? houses : DEFAULT_COMMUNITY_HOUSES;
        if (localHouses.length === 0) return base;
        const localMap = new Map(localHouses.map(h => [h.id, h]));
        return base.map(h => localMap.get(h.id) || h);
    }, [houses, localHouses]);

    // Auto-load ML Territory Clustering + Multi-Year Historical Heatmap for map prioritization
    useEffect(() => {
        if (!showHeatmap || allHouses.length === 0) return;
        let cancelled = false;
        const payload = allHouses.map((h) => ({
            id: h.id,
            address_line: h.address,
            latitude: h.lat,
            longitude: h.lng,
            expected_amount: h.expected_amount || h.lastYear || 2000,
            lastYear: h.lastYear || 0,
            is_collected: Boolean(h.collected || h.is_collected),
            donor_name: h.donor || 'Resident',
            zone: h.zone || 'Zone A',
        }));

        apiFetch('/api/v1/ml/territory-heatmap', {
            method: 'POST',
            body: JSON.stringify({ teams_count: clusterTeamsCount, houses: payload }),
        })
            .then((res) => {
                if (!cancelled && res?.data?.clusters) {
                    setClusterResult(res.data);
                }
            })
            .catch(() => {});

        return () => { cancelled = true; };
    }, [allHouses, showHeatmap, clusterTeamsCount]);

    const handleLoadRoutePlan = async () => {
        setRouteOptimizing(true);
        setViewMode('route');
        try {
            const res = await apiFetch('/api/v1/collection/route-plan?lat=22.5218&lng=88.3634&limit=6');
            if (res && res.route) {
                setOptimizedRoute(res);
                toast.success('Generated optimal field route sequence for today!');
            }
        } catch (err) {
            console.warn('Route plan error:', err);
            // Fallback generated route based on current pending houses
            const pendingList = allHouses.filter(h => !h.collected).slice(0, 6);
            setOptimizedRoute({
                collector_name: 'Volunteer Squad Alpha',
                date: new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }),
                summary: {
                    total_stops: pendingList.length,
                    total_pending_target: pendingList.reduce((s, h) => s + (h.expected_amount || h.lastYear || 1500), 0),
                    estimated_total_km: 3.4,
                    estimated_duration_mins: 75,
                },
                route: pendingList.map((h, i) => ({
                    sequence: i + 1,
                    house_id: h.id,
                    donor_name: h.donor,
                    address: h.address,
                    phone: h.phone,
                    pending_amount: h.expected_amount || h.lastYear || 1500,
                    distance_from_prev_meters: (i + 1) * 350,
                    est_walk_mins: Math.ceil(((i + 1) * 350) / 80),
                })),
            });
            toast.success('Generated Secretary walking route schedule!');
        } finally {
            setRouteOptimizing(false);
        }
    };

    const filtered = useMemo(() => {
        if (!search) return allHouses;
        const q = search.toLowerCase();
        return allHouses.filter(
            (h) =>
                (h.address && h.address.toLowerCase().includes(q)) ||
                (h.donor && h.donor.toLowerCase().includes(q)) ||
                (h.zone && h.zone.toLowerCase().includes(q))
        );
    }, [allHouses, search]);

    const totalHouses = allHouses.length;
    const collectedCount = allHouses.filter((h) => h.collected || h.is_collected).length;
    const progress = totalHouses > 0 ? Math.round((collectedCount / totalHouses) * 100) : 0;

    const handleAddHouse = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);

        let coordinates = { lat: 22.5726, lng: 88.3639 }; // Default: Kolkata

        try {
            const result = await geocodeAddress(newHouse.address);
            if (result) {
                coordinates = result;
            } else {
                toast.warning('Address not found on map. Using default Kolkata coordinates.');
            }
        } catch (error) {
            console.error(error);
            toast.error('Geocoding failed. Using default location.');
        }

        try {
            await addHouse({
                ...newHouse,
                lastYear: Number(newHouse.expected_amount) || 0,
                ...coordinates,
            });

            setShowAddModal(false);
            setNewHouse({ address: '', donor: '', phone: '', zone: 'Zone A', priority: 'normal', expected_amount: '' });
            toast.success('Household added successfully!');
        } catch (err) {
            toast.error('Failed to add house: ' + err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleMarkVisited = async (house) => {
        const todayStr = new Date().toISOString().split('T')[0];
        try {
            await apiFetch(`/api/v1/houses/${house.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ last_visit_date: todayStr }),
            });
            setLocalHouses((prev) => [
                ...prev.filter((h) => h.id !== house.id),
                { ...house, last_visit_date: todayStr },
            ]);
            toast.success(`Marked visited today for ${house.donor || house.address}`);
        } catch (err) {
            toast.error('Failed to update visit: ' + err.message);
        }
    };

    const handleOpenSchedule = (house) => {
        setSelectedHouseForSchedule(house);
        setShowScheduleModal(true);
    };

    const handleSaveSchedule = async (e) => {
        e.preventDefault();
        if (!selectedHouseForSchedule) return;

        setSchedulingVisit(true);
        try {
            // Save to visit_schedules
            await apiFetch('/api/v1/visits', {
                method: 'POST',
                body: JSON.stringify({
                    house_id: selectedHouseForSchedule.id,
                    scheduled_date: scheduledDate,
                    scheduled_time: scheduledTime,
                    expected_amount: Number(selectedHouseForSchedule.expected_amount || selectedHouseForSchedule.lastYear || 1000),
                    notes: scheduleNotes,
                }),
            });

            // Update house next_followup_date
            await apiFetch(`/api/v1/houses/${selectedHouseForSchedule.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ next_followup_date: scheduledDate }),
            });

            setLocalHouses((prev) => [
                ...prev.filter((h) => h.id !== selectedHouseForSchedule.id),
                { ...selectedHouseForSchedule, next_followup_date: scheduledDate },
            ]);

            toast.success(`Follow-up scheduled on ${scheduledDate}`);
            setShowScheduleModal(false);
            setScheduleNotes('');
        } catch (err) {
            toast.error('Failed to schedule visit: ' + err.message);
        } finally {
            setSchedulingVisit(false);
        }
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (ev) => {
            const text = ev.target.result;
            const lines = text.split('\n').filter((l) => l.trim());
            const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
            const parsed = lines.slice(1).map((line) => {
                const values = line.split(',').map((v) => v.trim());
                const obj = {};
                headers.forEach((h, i) => {
                    obj[h] = values[i] || '';
                });
                return obj;
            });
            setImportData(parsed);
            setShowImportModal(true);
        };
        reader.readAsText(file);
    };

    const handleImport = () => {
        if (!importData) return;
        importData.forEach((d) => {
            addHouse({
                address: d.address || '',
                donor: d.donor || d.donor_name || '',
                phone: d.phone || '',
                zone: d.zone || 'Zone A',
                lastYear: parseInt(d.last_year || d.lastyear || 0),
                priority: d.priority || 'normal',
                lat: 22.5726,
                lng: 88.3639,
            });
        });
        setShowImportModal(false);
        setImportData(null);
        toast.success(`${importData.length} houses imported successfully!`);
    };

    return (
        <div style={{ maxWidth: '1240px', margin: '0 auto', paddingBottom: '32px' }}>
            {/* Add House Modal */}
            <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add New Household Profile">
                <form onSubmit={handleAddHouse} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="form-group">
                        <label className="form-label" style={{ fontWeight: 700 }}>Household / Building Address *</label>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="e.g. 14/2A Broad Street, Flat 3B"
                            value={newHouse.address}
                            onChange={(e) => setNewHouse({ ...newHouse, address: e.target.value })}
                            required
                            style={{ width: '100%', minHeight: '44px' }}
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label" style={{ fontWeight: 700 }}>Household Head / Primary Donor</label>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="e.g. Das Family / Mr. Alok Das"
                            value={newHouse.donor}
                            onChange={(e) => setNewHouse({ ...newHouse, donor: e.target.value })}
                            style={{ width: '100%', minHeight: '44px' }}
                        />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 700 }}>Contact Phone</label>
                            <input
                                type="tel"
                                className="form-input"
                                placeholder="+91 98300 12345"
                                value={newHouse.phone}
                                onChange={(e) => setNewHouse({ ...newHouse, phone: e.target.value })}
                                style={{ width: '100%', minHeight: '44px' }}
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 700 }}>Expected Contribution (₹)</label>
                            <input
                                type="number"
                                className="form-input"
                                placeholder="e.g. 2500"
                                value={newHouse.expected_amount}
                                onChange={(e) => setNewHouse({ ...newHouse, expected_amount: e.target.value })}
                                style={{ width: '100%', minHeight: '44px' }}
                            />
                        </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 700 }}>Neighborhood Zone</label>
                            <select
                                className="form-input"
                                value={newHouse.zone}
                                onChange={(e) => setNewHouse({ ...newHouse, zone: e.target.value })}
                                style={{ width: '100%', minHeight: '44px' }}
                            >
                                <option>Zone A (Ballygunge)</option>
                                <option>Zone B (Gariahat)</option>
                                <option>Zone C (Salt Lake)</option>
                                <option>Zone D (Behala)</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label" style={{ fontWeight: 700 }}>Priority</label>
                            <select
                                className="form-input"
                                value={newHouse.priority}
                                onChange={(e) => setNewHouse({ ...newHouse, priority: e.target.value })}
                                style={{ width: '100%', minHeight: '44px' }}
                            >
                                <option value="low">Low Priority</option>
                                <option value="normal">Normal (Standard)</option>
                                <option value="high">High (Patron)</option>
                                <option value="critical">Critical (VVIP)</option>
                            </select>
                        </div>
                    </div>
                    <button
                        type="submit"
                        className="btn btn-primary"
                        style={{ width: '100%', justifyContent: 'center', minHeight: '48px', fontWeight: 800 }}
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />}
                        {isSubmitting ? ' Saving Household...' : ' Add Household'}
                    </button>
                </form>
            </Modal>

            {/* Schedule Follow-up Modal */}
            <Modal
                isOpen={showScheduleModal}
                onClose={() => setShowScheduleModal(false)}
                title={`Schedule Follow-up Visit: ${selectedHouseForSchedule?.donor || selectedHouseForSchedule?.address}`}
            >
                <form onSubmit={handleSaveSchedule} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, marginBottom: '6px' }}>
                            Visit Date *
                        </label>
                        <input
                            type="date"
                            required
                            value={scheduledDate}
                            onChange={(e) => setScheduledDate(e.target.value)}
                            style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '6px', border: '1px solid #BDBDBD', fontSize: '0.9375rem' }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, marginBottom: '6px' }}>
                            Preferred Time
                        </label>
                        <input
                            type="time"
                            value={scheduledTime}
                            onChange={(e) => setScheduledTime(e.target.value)}
                            style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '6px', border: '1px solid #BDBDBD', fontSize: '0.9375rem' }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, marginBottom: '6px' }}>
                            Visit Notes / Instructions for Collector
                        </label>
                        <textarea
                            rows={3}
                            placeholder="e.g. Call before coming; family available after 6 PM"
                            value={scheduleNotes}
                            onChange={(e) => setScheduleNotes(e.target.value)}
                            style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #BDBDBD', fontSize: '0.875rem' }}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={schedulingVisit}
                        style={{
                            width: '100%',
                            minHeight: '48px',
                            backgroundColor: '#1B5E20',
                            color: '#FFFFFF',
                            fontWeight: 800,
                            borderRadius: '6px',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                        }}
                    >
                        <CalendarDays size={18} />
                        <span>{schedulingVisit ? 'Scheduling...' : 'Confirm Scheduled Visit'}</span>
                    </button>
                </form>
            </Modal>

            {/* Territory Partitioning Modal (K-Means) */}
            <Modal isOpen={showClusterModal} onClose={() => setShowClusterModal(false)} title="Hyper-Local Territory Partitioning (K-Means)">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '580px' }}>
                    <p style={{ margin: 0, fontSize: '0.875rem', color: '#424242', lineHeight: 1.5 }}>
                        Balanced K-Means spatial clustering partitions the neighborhood’s registered houses into compact, non-overlapping walking loops so volunteer teams share equal workload and target collections.
                    </p>

                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center', backgroundColor: '#F5F3FF', padding: '12px', borderRadius: '8px', border: '1px solid #DDD6FE' }}>
                        <div style={{ flex: 1 }}>
                            <label style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#5B21B6', display: 'block', marginBottom: '4px' }}>
                                Number of Volunteer Teams (K)
                            </label>
                            <select
                                className="form-input"
                                value={clusterTeamsCount}
                                onChange={(e) => setClusterTeamsCount(Number(e.target.value))}
                                style={{ width: '100%', minHeight: '40px', borderColor: '#C4B5FD' }}
                            >
                                <option value={2}>2 Volunteer Teams</option>
                                <option value={3}>3 Volunteer Teams (Recommended)</option>
                                <option value={4}>4 Volunteer Teams</option>
                                <option value={5}>5 Volunteer Teams</option>
                            </select>
                        </div>
                        <button
                            type="button"
                            onClick={handleRunClustering}
                            disabled={clusteringLoading}
                            className="btn btn-primary"
                            style={{ minHeight: '40px', backgroundColor: '#7C3AED', borderColor: '#6D28D9', marginTop: '18px', fontWeight: 700 }}
                        >
                            {clusteringLoading ? 'Partitioning...' : 'Run Partitioning'}
                        </button>
                    </div>

                    {clusterResult && clusterResult.clusters && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', color: '#6B7280', padding: '6px 2px', borderBottom: '1px solid #E5E7EB' }}>
                                <span>Total Partitioned: <strong>{clusterResult.total_houses} households</strong></span>
                                <span>Grand Target: <strong>{formatIndianCurrency(clusterResult.total_expected_sum)}</strong></span>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '280px', overflowY: 'auto', paddingRight: '4px' }}>
                                {clusterResult.clusters.map((c) => (
                                    <div
                                        key={c.cluster_id}
                                        style={{
                                            border: '1px solid #E5E7EB',
                                            borderLeft: `5px solid ${c.color}`,
                                            borderRadius: '8px',
                                            padding: '12px',
                                            backgroundColor: '#FAFAFA',
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div style={{ fontWeight: 800, fontSize: '0.9375rem', color: '#1F2937' }}>
                                                {c.team_name} — {c.zone_label}
                                            </div>
                                            <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '2px 8px', borderRadius: '4px', backgroundColor: '#EDE9FE', color: '#6D28D9' }}>
                                                {c.houses_count} Stops
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', gap: '16px', marginTop: '6px', fontSize: '0.8125rem', color: '#4B5563' }}>
                                            <span>Target: <strong style={{ color: '#047857' }}>{formatIndianCurrency(c.total_expected_amount)}</strong></span>
                                            <span>Walking Loop: <strong>~{c.estimated_walking_km} km</strong></span>
                                        </div>
                                        <div style={{ marginTop: '8px', fontSize: '0.75rem', color: '#6B7280' }}>
                                            Stops sample: {c.houses.slice(0, 3).map((h) => h.address_line || h.address).join(' • ')}{c.houses.length > 3 ? '...' : ''}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </Modal>

            {/* Import CSV Modal */}
            <Modal isOpen={showImportModal} onClose={() => { setShowImportModal(false); setImportData(null); }} title="Import Houses from CSV">
                {importData ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        <p style={{ fontSize: '0.875rem', color: '#424242' }}>
                            Found <strong>{importData.length}</strong> houses in file. Preview:
                        </p>
                        <div className="table-wrapper" style={{ maxHeight: '240px', overflow: 'auto', borderRadius: '6px', border: '1px solid #E0E0E0' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8125rem' }}>
                                <thead>
                                    <tr style={{ backgroundColor: '#F5F5F5', borderBottom: '1px solid #E0E0E0' }}>
                                        <th style={{ padding: '8px 12px', textAlign: 'left' }}>Address</th>
                                        <th style={{ padding: '8px 12px', textAlign: 'left' }}>Donor</th>
                                        <th style={{ padding: '8px 12px', textAlign: 'left' }}>Zone</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {importData.slice(0, 5).map((d, i) => (
                                        <tr key={i} style={{ borderBottom: '1px solid #E0E0E0' }}>
                                            <td style={{ padding: '8px 12px' }}>{d.address}</td>
                                            <td style={{ padding: '8px 12px' }}>{d.donor || d.donor_name}</td>
                                            <td style={{ padding: '8px 12px' }}>{d.zone}</td>
                                        </tr>
                                    ))}
                                    {importData.length > 5 && <tr><td colSpan={3} style={{ textAlign: 'center', color: '#757575', padding: '8px' }}>...and {importData.length - 5} more</td></tr>}
                                </tbody>
                            </table>
                        </div>
                        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button className="btn btn-secondary" onClick={() => { setShowImportModal(false); setImportData(null); }}>Cancel</button>
                            <button className="btn btn-primary" onClick={handleImport}>
                                <Upload size={16} /> Import {importData.length} Houses
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="file-upload-zone" onClick={() => fileRef.current?.click()} style={{ padding: '24px', textAlign: 'center', border: '2px dashed #BDBDBD', borderRadius: '8px', cursor: 'pointer' }}>
                        <Upload size={32} style={{ margin: '0 auto 8px', color: '#1B5E20' }} />
                        <p style={{ fontWeight: 700, margin: '4px 0' }}>Click to select CSV file</p>
                        <p style={{ fontSize: '0.75rem', color: '#757575' }}>Expected columns: address, donor, phone, zone, priority</p>
                    </div>
                )}
            </Modal>

            <input type="file" ref={fileRef} style={{ display: 'none' }} accept=".csv" onChange={handleFileUpload} />

            {/* Header with Title and Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '22px', flexWrap: 'wrap', gap: '14px' }}>
                <div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 10px', borderRadius: '999px', background: 'rgba(212, 175, 55, 0.08)', border: '1px solid rgba(212, 175, 55, 0.22)', marginBottom: '8px' }}>
                        <Compass size={13} style={{ color: '#D4AF37' }} />
                        <span style={{ fontSize: '0.6875rem', fontWeight: 700, color: '#D4AF37', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                            Secretary Desk • পাড়া ও খাতা রেজিস্টার
                        </span>
                    </div>
                    <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#FFF8F0', margin: 0, fontFamily: "'Playfair Display', Georgia, serif", letterSpacing: '-0.02em' }}>
                        Household Register & Field Routes
                    </h1>
                    <p style={{ fontSize: '0.875rem', color: '#A89F91', marginTop: '4px' }}>
                        {isLoadingAppData ? (
                            'Loading neighborhood houses...'
                        ) : (
                            <>
                                <strong style={{ color: '#E8C547' }}>{collectedCount}</strong> of {totalHouses} households collected ({progress}%) • <span style={{ color: '#E6A15C' }}>{totalHouses - collectedCount} pending</span>
                            </>
                        )}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    {/* View Switch */}
                    <div style={{ display: 'flex', background: '#120803', border: '1px solid rgba(212, 175, 55, 0.25)', borderRadius: '8px', overflow: 'hidden', padding: '2px' }}>
                        <button
                            type="button"
                            onClick={() => setViewMode('cards')}
                            style={{
                                padding: '8px 14px',
                                border: 'none',
                                borderRadius: '6px',
                                backgroundColor: viewMode === 'cards' ? '#2A1408' : 'transparent',
                                color: viewMode === 'cards' ? '#D4AF37' : '#9E9182',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: '0.8125rem',
                                fontWeight: 700,
                                boxShadow: viewMode === 'cards' ? 'inset 0 0 0 1px rgba(212, 175, 55, 0.3)' : 'none',
                            }}
                        >
                            <LayoutGrid size={14} />
                            <span>Cards</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('table')}
                            style={{
                                padding: '8px 14px',
                                border: 'none',
                                borderRadius: '6px',
                                backgroundColor: viewMode === 'table' ? '#2A1408' : 'transparent',
                                color: viewMode === 'table' ? '#D4AF37' : '#9E9182',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: '0.8125rem',
                                fontWeight: 700,
                                boxShadow: viewMode === 'table' ? 'inset 0 0 0 1px rgba(212, 175, 55, 0.3)' : 'none',
                            }}
                        >
                            <List size={14} />
                            <span>Ledger (খাতা)</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (viewMode !== 'route') {
                                    handleLoadRoutePlan();
                                }
                            }}
                            style={{
                                padding: '8px 14px',
                                border: 'none',
                                borderRadius: '6px',
                                backgroundColor: viewMode === 'route' ? '#2A1408' : 'transparent',
                                color: viewMode === 'route' ? '#D4AF37' : '#9E9182',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: '0.8125rem',
                                fontWeight: 700,
                                boxShadow: viewMode === 'route' ? 'inset 0 0 0 1px rgba(212, 175, 55, 0.3)' : 'none',
                            }}
                        >
                            <Route size={14} />
                            <span>Route Plan</span>
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setShowClusterModal(true);
                            if (!clusterResult) handleRunClustering();
                        }}
                        style={{
                            minHeight: '38px',
                            padding: '8px 14px',
                            borderRadius: '8px',
                            background: 'rgba(139, 92, 246, 0.12)',
                            border: '1px solid rgba(139, 92, 246, 0.35)',
                            color: '#DDD6FE',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '0.8125rem',
                            cursor: 'pointer',
                        }}
                    >
                        <Compass size={15} style={{ color: '#A78BFA' }} /> Territory Split
                    </button>
                    <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        style={{
                            minHeight: '38px',
                            padding: '8px 14px',
                            borderRadius: '8px',
                            background: '#1F1209',
                            border: '1px solid rgba(212, 175, 55, 0.2)',
                            color: '#E8D8C4',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '0.8125rem',
                            cursor: 'pointer',
                        }}
                    >
                        <Upload size={15} style={{ color: '#D4AF37' }} /> Import CSV
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowAddModal(true)}
                        style={{
                            minHeight: '38px',
                            padding: '8px 16px',
                            borderRadius: '8px',
                            background: 'linear-gradient(135deg, #D4AF37, #996515)',
                            color: '#120500',
                            border: 'none',
                            fontWeight: 800,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '0.8125rem',
                            cursor: 'pointer',
                            boxShadow: '0 2px 8px rgba(212, 175, 55, 0.25)',
                        }}
                    >
                        <Plus size={15} strokeWidth={2.5} /> Add Household
                    </button>
                </div>
            </div>

            {/* Overall Progress Card */}
            <div
                style={{
                    position: 'relative',
                    marginBottom: '20px',
                    padding: '18px 22px',
                    background: 'linear-gradient(145deg, #1C0F07, #130702)',
                    border: '1px solid rgba(212, 175, 55, 0.22)',
                    borderRadius: '12px',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
                }}
            >
                <div style={{ position: 'absolute', top: 0, left: '10%', right: '10%', height: '1px', background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        Neighborhood Collection Progress (পাড়া কভারেজ)
                    </span>
                    <span style={{ fontSize: '1rem', fontWeight: 800, color: '#FFF8F0', fontFamily: "'Playfair Display', serif" }}>
                        {progress}% Complete
                    </span>
                </div>
                <div style={{ height: '8px', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${progress}%`, background: 'linear-gradient(90deg, #D4AF37, #2D8A58)', height: '100%', borderRadius: '4px', transition: 'width 0.6s ease' }} />
                </div>
                <div style={{ display: 'flex', gap: '24px', marginTop: '14px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8125rem', color: '#6EE7B7', fontWeight: 700 }}>
                        <CheckCircle size={15} /> {collectedCount} Households Collected
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8125rem', color: '#FCD34D', fontWeight: 700 }}>
                        <Clock size={15} /> {totalHouses - collectedCount} Households Remaining
                    </div>
                </div>
            </div>

            {/* Interactive Territory Cluster + Historical Donation Heatmap */}
            <div
                style={{
                    marginBottom: '20px',
                    overflow: 'hidden',
                    border: '1px solid rgba(212, 175, 55, 0.2)',
                    borderRadius: '12px',
                    background: '#130702',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
                }}
            >
                <div style={{ padding: '12px 16px', background: 'rgba(255, 251, 243, 0.03)', borderBottom: '1px solid rgba(212, 175, 55, 0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                        <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#FFFBF3', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Sparkles size={15} color="#D4AF37" />
                            <span>ML Territory Clusters & Multi-Year Historical Yield Heatmap</span>
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'rgba(212, 175, 55, 0.65)' }}>
                            Prioritizes areas by cumulative previous years&apos; donation records to deploy collectors effectively
                        </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            onClick={() => setShowHeatmap((v) => !v)}
                            style={{
                                padding: '6px 12px',
                                borderRadius: '8px',
                                border: `1px solid ${showHeatmap ? '#EF4444' : 'rgba(212,175,55,0.3)'}`,
                                backgroundColor: showHeatmap ? 'rgba(239, 68, 68, 0.18)' : 'rgba(255,255,255,0.05)',
                                color: showHeatmap ? '#FCA5A5' : '#D4AF37',
                                fontSize: '0.76rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                            }}
                        >
                            {showHeatmap ? '🔥 Heatmap Layer: ON' : 'Heatmap Layer: OFF'}
                        </button>
                    </div>
                </div>

                {showHeatmap && clusterResult?.clusters?.length > 0 && (
                    <div style={{ padding: '10px 16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', backgroundColor: 'rgba(0,0,0,0.25)', borderBottom: '1px solid rgba(212, 175, 55, 0.12)' }}>
                        {clusterResult.clusters.map((c) => (
                            <div key={c.cluster_id} style={{ padding: '8px 12px', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.03)', borderLeft: `4px solid ${c.color}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                <div>
                                    <div style={{ fontSize: '0.7rem', fontWeight: 800, color: c.color }}>{c.priority_label || `Priority #${c.priority_rank}`}</div>
                                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#FFFBF3' }}>{c.zone_label} ({c.houses_count} houses)</div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#D4AF37' }}>{formatIndianCurrency(c.historical_total_amount)}</div>
                                    <div style={{ fontSize: '0.68rem', color: 'rgba(212,175,55,0.6)' }}>prior yrs</div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {isLoadingAppData ? (
                    <div className="skeleton" style={{ height: '360px' }} />
                ) : (
                    <HouseMap
                        houses={allHouses}
                        clusters={clusterResult?.clusters || []}
                        showHeatmap={showHeatmap}
                        height="360px"
                    />
                )}
            </div>

            {/* Search Bar */}
            <div
                style={{
                    background: 'linear-gradient(145deg, #1C0F07, #150A03)',
                    padding: '14px 20px',
                    borderRadius: '12px 12px 0 0',
                    border: '1px solid rgba(212, 175, 55, 0.2)',
                    borderBottom: 'none',
                }}
            >
                <div style={{ position: 'relative', maxWidth: '400px' }}>
                    <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9E9182' }} />
                    <input
                        type="text"
                        placeholder="Search by address, family name, or zone..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{
                            paddingLeft: '38px',
                            minHeight: '42px',
                            fontSize: '0.875rem',
                            width: '100%',
                            borderRadius: '8px',
                            background: '#0D0501',
                            border: '1px solid rgba(212, 175, 55, 0.22)',
                            color: '#FFF8F0',
                            outline: 'none',
                        }}
                    />
                </div>
            </div>

            {/* VIEW 1: HOUSEHOLD CARD VIEW */}
            {viewMode === 'cards' && (
                <div
                    style={{
                        background: '#130702',
                        border: '1px solid rgba(212, 175, 55, 0.2)',
                        borderRadius: '0 0 12px 12px',
                        padding: '18px',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                        gap: '16px',
                    }}
                >
                    {filtered.length === 0 ? (
                        <div style={{ padding: '48px', textAlign: 'center', color: '#9E9182', gridColumn: '1 / -1' }}>
                            No households found matching your search.
                        </div>
                    ) : (
                        filtered.map((h) => {
                            const isCollected = h.collected || h.is_collected;
                            const expected = h.expected_amount || h.lastYear || 1500;
                            return (
                                <div
                                    key={h.id}
                                    style={{
                                        position: 'relative',
                                        border: '1px solid rgba(212, 175, 55, 0.15)',
                                        borderLeft: `4px solid ${isCollected ? '#2D8A58' : '#C97B2A'}`,
                                        borderRadius: '10px',
                                        padding: '16px 18px',
                                        background: 'linear-gradient(145deg, #1C0F07, #150903)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between',
                                        gap: '14px',
                                        boxShadow: '0 3px 12px rgba(0,0,0,0.3)',
                                    }}
                                >
                                    <div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                            <div>
                                                <h3 style={{ margin: 0, fontSize: '1.0625rem', fontWeight: 800, color: '#FFF8F0', fontFamily: "'Playfair Display', serif" }}>
                                                    {h.donor || 'Neighborhood Resident'}
                                                </h3>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.8125rem', color: '#A89F91', marginTop: '3px' }}>
                                                    <MapPin size={13} style={{ color: '#D4AF37', flexShrink: 0 }} />
                                                    <span>{h.address}</span>
                                                </div>
                                            </div>
                                            <span
                                                style={{
                                                    fontSize: '0.6875rem',
                                                    fontWeight: 800,
                                                    padding: '3px 8px',
                                                    borderRadius: '4px',
                                                    backgroundColor: isCollected ? 'rgba(45, 138, 88, 0.15)' : 'rgba(201, 123, 42, 0.15)',
                                                    color: isCollected ? '#6EE7B7' : '#FCD34D',
                                                    border: `1px solid ${isCollected ? 'rgba(45, 138, 88, 0.4)' : 'rgba(201, 123, 42, 0.4)'}`,
                                                    letterSpacing: '0.04em',
                                                }}
                                            >
                                                {isCollected ? '✓ COLLECTED' : '⏳ PENDING'}
                                            </span>
                                        </div>

                                        <div
                                            style={{
                                                display: 'grid',
                                                gridTemplateColumns: '1fr 1fr',
                                                gap: '8px',
                                                marginTop: '12px',
                                                fontSize: '0.75rem',
                                                backgroundColor: 'rgba(0,0,0,0.3)',
                                                padding: '10px 12px',
                                                borderRadius: '8px',
                                                border: '1px solid rgba(212, 175, 55, 0.12)',
                                            }}
                                        >
                                            <div>
                                                <span style={{ color: '#8F8272', display: 'block', fontSize: '0.6875rem' }}>Expected / Prev Yr</span>
                                                <strong style={{ color: '#FFF8F0', fontSize: '0.9375rem', fontFamily: "'Playfair Display', serif" }}>
                                                    {formatIndianCurrency(expected)}
                                                </strong>
                                            </div>
                                            <div>
                                                <span style={{ color: '#D4AF37', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600, fontSize: '0.6875rem' }}>
                                                    <Sparkles size={11} style={{ color: '#D4AF37' }} /> Target (2026)
                                                </span>
                                                <strong style={{ color: '#D4AF37', fontSize: '0.9375rem', fontFamily: "'Playfair Display', serif" }}>
                                                    {formatIndianCurrency(Math.round((expected * 1.09) / 50) * 50)}
                                                </strong>
                                            </div>
                                        </div>

                                        <div style={{ marginTop: '10px', display: 'flex', gap: '12px', fontSize: '0.6875rem', color: '#8F8272' }}>
                                            <span>Visited: <strong style={{ color: '#C8BEAE' }}>{h.last_visit_date || 'Not visited'}</strong></span>
                                            {h.next_followup_date && (
                                                <span style={{ color: '#FCD34D' }}>Follow-up: <strong>{h.next_followup_date}</strong></span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px', paddingTop: '10px', borderTop: '1px solid rgba(212, 175, 55, 0.1)' }}>
                                        <button
                                            type="button"
                                            onClick={() => handleMarkVisited(h)}
                                            style={{
                                                minHeight: '40px',
                                                padding: '4px 6px',
                                                backgroundColor: 'rgba(45, 138, 88, 0.1)',
                                                border: '1px solid rgba(45, 138, 88, 0.35)',
                                                color: '#6EE7B7',
                                                borderRadius: '6px',
                                                fontWeight: 700,
                                                fontSize: '0.6875rem',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '4px',
                                            }}
                                        >
                                            <UserCheck size={13} />
                                            <span>Visited</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleOpenSchedule(h)}
                                            style={{
                                                minHeight: '40px',
                                                padding: '4px 6px',
                                                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                                                border: '1px solid rgba(59, 130, 246, 0.35)',
                                                color: '#93C5FD',
                                                borderRadius: '6px',
                                                fontWeight: 700,
                                                fontSize: '0.6875rem',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '4px',
                                            }}
                                        >
                                            <CalendarDays size={13} />
                                            <span>Schedule</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => toggleHouseCollected(h.id)}
                                            style={{
                                                minHeight: '40px',
                                                padding: '4px 6px',
                                                backgroundColor: isCollected ? 'rgba(255, 255, 255, 0.08)' : 'linear-gradient(135deg, #D4AF37, #996515)',
                                                background: isCollected ? 'rgba(255, 255, 255, 0.08)' : 'linear-gradient(135deg, #D4AF37, #996515)',
                                                border: 'none',
                                                color: isCollected ? '#C8BEAE' : '#120500',
                                                borderRadius: '6px',
                                                fontWeight: 800,
                                                fontSize: '0.6875rem',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {isCollected ? 'Undo' : 'Collected'}
                                        </button>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* VIEW 2: DENSE LEDGER TABLE VIEW (ঐতিহ্যবাহী খাতা) */}
            {viewMode === 'table' && (
                <div
                    style={{
                        background: 'linear-gradient(145deg, #1C0F07, #130702)',
                        border: '1px solid rgba(212, 175, 55, 0.2)',
                        borderTop: 'none',
                        borderRadius: '0 0 12px 12px',
                        overflow: 'hidden',
                        boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
                    }}
                >
                    <div className="table-wrapper">
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8125rem' }}>
                            <thead>
                                <tr style={{ backgroundColor: '#120601', borderBottom: '1px solid rgba(212, 175, 55, 0.25)', textAlign: 'left' }}>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#D4AF37', letterSpacing: '0.04em' }}>Address</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#D4AF37', letterSpacing: '0.04em' }}>Household Head</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#D4AF37', letterSpacing: '0.04em' }}>Phone</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#D4AF37', letterSpacing: '0.04em' }}>Zone</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#D4AF37', textAlign: 'right', letterSpacing: '0.04em' }}>Target Due</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#D4AF37', letterSpacing: '0.04em' }}>Last Visit</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#D4AF37', letterSpacing: '0.04em' }}>Status</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#D4AF37', textAlign: 'center', letterSpacing: '0.04em' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((h, i) => {
                                    const isCollected = h.collected || h.is_collected;
                                    const expected = h.expected_amount || h.lastYear || 1500;
                                    return (
                                        <tr
                                            key={h.id}
                                            style={{
                                                backgroundColor: i % 2 === 0 ? 'rgba(0,0,0,0.15)' : 'rgba(212, 175, 55, 0.02)',
                                                borderBottom: '1px solid rgba(212, 175, 55, 0.08)',
                                            }}
                                        >
                                            <td style={{ padding: '12px 16px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <MapPin size={14} style={{ color: isCollected ? '#6EE7B7' : '#D4AF37', flexShrink: 0 }} />
                                                    <span style={{ fontWeight: 600, color: '#FFF8F0' }}>{h.address}</span>
                                                </div>
                                            </td>
                                            <td style={{ padding: '12px 16px', fontWeight: 700, color: '#FFF8F0', fontFamily: "'Playfair Display', serif" }}>
                                                {h.donor}
                                            </td>
                                            <td style={{ padding: '12px 16px', color: '#A89F91', fontFamily: 'monospace' }}>{h.phone}</td>
                                            <td style={{ padding: '12px 16px', color: '#D4AF37', fontSize: '0.75rem', fontWeight: 700 }}>{h.zone}</td>
                                            <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 800, color: '#FFF8F0', fontFamily: "'Playfair Display', serif", fontSize: '0.9375rem' }}>
                                                {formatIndianCurrency(expected)}
                                            </td>
                                            <td style={{ padding: '12px 16px', color: '#8F8272', fontSize: '0.75rem' }}>
                                                {h.last_visit_date || '—'}
                                            </td>
                                            <td style={{ padding: '12px 16px' }}>
                                                <span
                                                    style={{
                                                        display: 'inline-block',
                                                        padding: '3px 8px',
                                                        borderRadius: '4px',
                                                        fontSize: '0.6875rem',
                                                        fontWeight: 800,
                                                        backgroundColor: isCollected ? 'rgba(45, 138, 88, 0.15)' : 'rgba(201, 123, 42, 0.15)',
                                                        color: isCollected ? '#6EE7B7' : '#FCD34D',
                                                        border: `1px solid ${isCollected ? 'rgba(45, 138, 88, 0.4)' : 'rgba(201, 123, 42, 0.4)'}`,
                                                    }}
                                                >
                                                    {isCollected ? '✓ Collected' : '⏳ Pending'}
                                                </span>
                                            </td>
                                            <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                                                <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenSchedule(h)}
                                                        style={{
                                                            minHeight: '32px',
                                                            padding: '4px 10px',
                                                            backgroundColor: 'rgba(59, 130, 246, 0.12)',
                                                            color: '#93C5FD',
                                                            border: '1px solid rgba(59, 130, 246, 0.3)',
                                                            borderRadius: '6px',
                                                            fontWeight: 700,
                                                            fontSize: '0.75rem',
                                                            cursor: 'pointer',
                                                        }}
                                                    >
                                                        Schedule
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleHouseCollected(h.id)}
                                                        style={{
                                                            minHeight: '32px',
                                                            padding: '4px 12px',
                                                            background: isCollected ? 'rgba(255,255,255,0.08)' : 'linear-gradient(135deg, #D4AF37, #996515)',
                                                            color: isCollected ? '#C8BEAE' : '#120500',
                                                            border: 'none',
                                                            borderRadius: '6px',
                                                            fontWeight: 800,
                                                            fontSize: '0.75rem',
                                                            cursor: 'pointer',
                                                        }}
                                                    >
                                                        {isCollected ? 'Undo' : 'Mark'}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* VIEW 3: ROUTE PLANNING VIEW (FOR SECRETARY) */}
            {viewMode === 'route' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '4px' }}>
                    {/* Route Planning Header Card */}
                    <div
                        style={{
                            position: 'relative',
                            padding: '20px 24px',
                            background: 'linear-gradient(145deg, #1C0F07, #130702)',
                            border: '1px solid rgba(212, 175, 55, 0.25)',
                            borderRadius: '12px',
                            boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
                        }}
                    >
                        <div style={{ position: 'absolute', top: 0, left: '10%', right: '10%', height: '1px', background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)' }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#FFF8F0', display: 'flex', alignItems: 'center', gap: '8px', fontFamily: "'Playfair Display', serif" }}>
                                    <Route size={20} style={{ color: '#D4AF37' }} /> Secretary Field Route & Stop Optimizer
                                </h3>
                                <p style={{ margin: '4px 0 0', fontSize: '0.8125rem', color: '#A89F91' }}>
                                    Sequential door-to-door itinerary ordered by nearest-neighbor distance and pending collection priority.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={handleLoadRoutePlan}
                                disabled={routeOptimizing}
                                style={{
                                    minHeight: '40px',
                                    padding: '8px 16px',
                                    borderRadius: '8px',
                                    background: 'linear-gradient(135deg, #D4AF37, #996515)',
                                    color: '#120500',
                                    border: 'none',
                                    fontWeight: 800,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    cursor: 'pointer',
                                    boxShadow: '0 2px 8px rgba(212, 175, 55, 0.25)',
                                }}
                            >
                                {routeOptimizing ? <Loader2 className="animate-spin" size={16} /> : <Compass size={16} />}
                                {routeOptimizing ? 'Recomputing Itinerary...' : 'Recompute Route Sequence'}
                            </button>
                        </div>

                        {optimizedRoute && (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginTop: '18px', paddingTop: '18px', borderTop: '1px solid rgba(212, 175, 55, 0.15)' }}>
                                <div style={{ backgroundColor: 'rgba(45, 138, 88, 0.1)', border: '1px solid rgba(45, 138, 88, 0.3)', padding: '12px 16px', borderRadius: '8px' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#6EE7B7', fontWeight: 700, display: 'block' }}>Total Planned Stops</span>
                                    <strong style={{ fontSize: '1.25rem', color: '#FFF8F0', fontFamily: "'Playfair Display', serif" }}>{optimizedRoute.summary?.total_stops || 0} Households</strong>
                                </div>
                                <div style={{ backgroundColor: 'rgba(212, 175, 55, 0.1)', border: '1px solid rgba(212, 175, 55, 0.3)', padding: '12px 16px', borderRadius: '8px' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#D4AF37', fontWeight: 700, display: 'block' }}>Target Collection</span>
                                    <strong style={{ fontSize: '1.25rem', color: '#FFF8F0', fontFamily: "'Playfair Display', serif" }}>{formatIndianCurrency(optimizedRoute.summary?.total_pending_target || 0)}</strong>
                                </div>
                                <div style={{ backgroundColor: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(139, 92, 246, 0.3)', padding: '12px 16px', borderRadius: '8px' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#DDD6FE', fontWeight: 700, display: 'block' }}>Est. Walking Loop</span>
                                    <strong style={{ fontSize: '1.25rem', color: '#FFF8F0', fontFamily: "'Playfair Display', serif" }}>~{optimizedRoute.summary?.estimated_total_km || 3.2} km</strong>
                                </div>
                                <div style={{ backgroundColor: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', padding: '12px 16px', borderRadius: '8px' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#93C5FD', fontWeight: 700, display: 'block' }}>Est. Field Duration</span>
                                    <strong style={{ fontSize: '1.25rem', color: '#FFF8F0', fontFamily: "'Playfair Display', serif" }}>~{optimizedRoute.summary?.estimated_duration_mins || 60} mins</strong>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Ordered Route Steps */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {optimizedRoute?.route?.map((stop, idx) => (
                            <div
                                key={stop.house_id || idx}
                                style={{
                                    position: 'relative',
                                    backgroundColor: 'linear-gradient(145deg, #1C0F07, #150903)',
                                    background: 'linear-gradient(145deg, #1C0F07, #150903)',
                                    border: '1px solid rgba(212, 175, 55, 0.2)',
                                    borderLeft: '4px solid #D4AF37',
                                    borderRadius: '10px',
                                    padding: '16px 20px',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: '14px',
                                    boxShadow: '0 4px 14px rgba(0,0,0,0.3)',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                    <div
                                        style={{
                                            width: '38px',
                                            height: '38px',
                                            borderRadius: '50%',
                                            background: 'linear-gradient(135deg, #D4AF37, #996515)',
                                            color: '#120500',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            fontWeight: 800,
                                            fontSize: '1rem',
                                            flexShrink: 0,
                                            boxShadow: '0 2px 6px rgba(212, 175, 55, 0.3)',
                                        }}
                                    >
                                        {stop.sequence || idx + 1}
                                    </div>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#FFF8F0', fontFamily: "'Playfair Display', serif" }}>
                                                {stop.donor_name}
                                            </h4>
                                            <span style={{ fontSize: '0.6875rem', fontWeight: 700, padding: '2px 7px', borderRadius: '4px', backgroundColor: 'rgba(201, 123, 42, 0.15)', color: '#FCD34D', border: '1px solid rgba(201, 123, 42, 0.35)' }}>
                                                PENDING
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8125rem', color: '#A89F91', marginTop: '3px' }}>
                                            <MapPin size={13} style={{ color: '#D4AF37' }} />
                                            <span>{stop.address}</span>
                                        </div>
                                        {stop.phone && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: '#8F8272', marginTop: '2px' }}>
                                                <Phone size={12} style={{ color: '#D4AF37' }} />
                                                <span style={{ fontFamily: 'monospace' }}>{stop.phone}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                                    <div style={{ textAlign: 'right' }}>
                                        <span style={{ fontSize: '0.75rem', color: '#8F8272', display: 'block' }}>Expected Due</span>
                                        <strong style={{ fontSize: '1.1875rem', color: '#FFF8F0', fontWeight: 800, fontFamily: "'Playfair Display', serif" }}>
                                            {formatIndianCurrency(stop.pending_amount || 2000)}
                                        </strong>
                                        <span style={{ fontSize: '0.6875rem', color: '#D4AF37', display: 'block', marginTop: '2px' }}>
                                            +{stop.distance_from_prev_meters || 300}m (~{stop.est_walk_mins || 4} mins walk)
                                        </span>
                                    </div>

                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        <a
                                            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(stop.address)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{
                                                minHeight: '36px',
                                                padding: '6px 12px',
                                                fontSize: '0.75rem',
                                                fontWeight: 700,
                                                textDecoration: 'none',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                background: '#1F1209',
                                                border: '1px solid rgba(212, 175, 55, 0.25)',
                                                color: '#E8D8C4',
                                                borderRadius: '6px',
                                            }}
                                        >
                                            <Navigation size={13} style={{ color: '#D4AF37' }} /> Maps
                                        </a>
                                        <button
                                            type="button"
                                            onClick={() => toggleHouseCollected(stop.house_id)}
                                            style={{
                                                minHeight: '36px',
                                                padding: '6px 14px',
                                                background: 'linear-gradient(135deg, #D4AF37, #996515)',
                                                color: '#120500',
                                                border: 'none',
                                                borderRadius: '6px',
                                                fontWeight: 800,
                                                fontSize: '0.75rem',
                                                cursor: 'pointer',
                                            }}
                                        >
                                            Mark Received
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

