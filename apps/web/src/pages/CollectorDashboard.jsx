import { useState, useEffect, useRef, useCallback } from 'react';
import {
    IndianRupee,
    TrendingUp,
    Wallet,
    QrCode,
    Send,
    Edit3,
    CheckCircle,
    MapPin,
    Smartphone,
    Navigation,
    Calendar,
    Sparkles,
    AlertTriangle,
    ShieldCheck,
    X,
    Route,
    CalendarDays,
    Printer,
    Crosshair,
    RefreshCw,
    Compass,
    MessageSquare,
    Copy,
    Check,
    ExternalLink,
    Maximize2,
    Minimize2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../utils/api';
import { formatIndianCurrency, formatIndianCompact } from '../utils/indianNumberFormat';
import CollectorMap from '../components/CollectorMap';
import OfflineIndicator from '../components/OfflineIndicator';
import ReceiptModal from '../components/ReceiptModal';

// Available events for community festival operations
const FESTIVAL_CAMPAIGNS = [
    { id: 'camp-dp-2026', name: 'Durga Puja 2026', target: 700000 },
    { id: 'camp-kp-2026', name: 'Kali Puja 2026', target: 450000 },
    { id: 'camp-sp-2026', name: 'Saraswati Puja 2026', target: 150000 },
];

export default function CollectorDashboard() {
    const { user } = useAuth();
    const collectorName = user?.user_metadata?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'Rahul';

    // Time of day greeting
    const [greeting, setGreeting] = useState('Good morning');
    useEffect(() => {
        const hour = new Date().getHours();
        if (hour < 12) setGreeting('Good morning');
        else if (hour < 17) setGreeting('Good afternoon');
        else setGreeting('Good evening');
    }, []);

    // Selected event campaign
    const [selectedCampaign, setSelectedCampaign] = useState(FESTIVAL_CAMPAIGNS[0]);

    // Active tab: 'form' | 'chat' | 'route' | 'visits' | 'map'
    const [activeTab, setActiveTab] = useState('form');

    // 4-box summary statistics
    const [summary, setSummary] = useState({
        collected_today: 18500,
        target_progress: { current: 542500, target: 700000, percent: 78 },
        cash_in_hand: 12400,
        upi_settlements: { count: 14, total: 6100 },
    });

    // Browser GPS coordinates & resilient live tracking state
    const [gpsLocation, setGpsLocation] = useState({ lat: 22.5354, lng: 88.3652 });
    const [gpsStatus, setGpsStatus] = useState('FETCHING'); // 'FETCHING' | 'LOCKED' | 'APPROXIMATE' | 'DENIED' | 'UNAVAILABLE'
    const [gpsAccuracy, setGpsAccuracy] = useState(null);
    const [gpsSource, setGpsSource] = useState('DEFAULT'); // 'HARDWARE_GPS' | 'NETWORK' | 'IP_GEO' | 'DEFAULT'
    const [isLocating, setIsLocating] = useState(false);
    const [gpsErrorMsg, setGpsErrorMsg] = useState('');
    const [detectedStreet, setDetectedStreet] = useState('');
    const [showPermissionBanner, setShowPermissionBanner] = useState(false);
    const watchIdRef = useRef(null);

    // Reverse geocode latitude and longitude to street name
    const reverseGeocode = async (lat, lng) => {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 4000);
            const res = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
                {
                    headers: { 'Accept-Language': 'en' },
                    signal: controller.signal,
                }
            );
            clearTimeout(timer);
            if (res.ok) {
                const data = await res.json();
                const addr = data.address;
                const road = addr?.road || addr?.neighbourhood || addr?.suburb || addr?.village || '';
                const city = addr?.city || addr?.town || addr?.county || 'Kolkata';
                const formatted = road ? `${road}, ${city}` : data.display_name?.split(',').slice(0, 2).join(',') || '';
                if (formatted) {
                    setDetectedStreet(formatted);
                    setFormAddress((prev) => (!prev || prev === 'Ballygunge Ward 85, Kolkata' ? formatted : prev));
                }
            }
        } catch {
            // Geocode enhancement non-blocking
        }
    };

    // Fallback: IP-based Geolocation (Tier 3)
    const fallbackToIpLocation = async () => {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);
            const res = await fetch('https://get.geojs.io/v1/ip/geo.json', { signal: controller.signal });
            clearTimeout(timer);
            if (res.ok) {
                const data = await res.json();
                const lat = parseFloat(data.latitude);
                const lng = parseFloat(data.longitude);
                if (!isNaN(lat) && !isNaN(lng)) {
                    setGpsLocation({ lat, lng });
                    setGpsStatus('APPROXIMATE');
                    setGpsAccuracy(3000);
                    setGpsSource('IP_GEO');
                    const locName = `${data.city || 'Ward'}, ${data.region || 'Kolkata'}`;
                    setDetectedStreet(locName);
                    setFormAddress((prev) => (!prev || prev === 'Ballygunge Ward 85, Kolkata' ? locName : prev));
                    return true;
                }
            }
        } catch (e) {
            console.warn('IP Geolocation fallback notice:', e);
        }
        return false;
    };

    // Primary Multi-Tier Location Resolver
    const fetchLiveLocation = useCallback(async (isManual = false) => {
        setIsLocating(true);
        setGpsStatus('FETCHING');
        setGpsErrorMsg('');

        if (!('geolocation' in navigator)) {
            setGpsStatus('UNAVAILABLE');
            setGpsErrorMsg('Browser does not support geolocation.');
            await fallbackToIpLocation();
            setIsLocating(false);
            return;
        }

        const getPositionPromise = (options) =>
            new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, options);
            });

        // Tier 1: High Accuracy GPS (10 seconds timeout)
        try {
            const pos = await getPositionPromise({
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: isManual ? 0 : 30000,
            });
            const { latitude, longitude, accuracy } = pos.coords;
            setGpsLocation({ lat: latitude, lng: longitude });
            setGpsAccuracy(Math.round(accuracy));
            setGpsStatus('LOCKED');
            setGpsSource(accuracy <= 35 ? 'HARDWARE_GPS' : 'NETWORK');
            setShowPermissionBanner(false);
            reverseGeocode(latitude, longitude);
        } catch (errTier1) {
            console.warn('Tier 1 GPS timeout/error:', errTier1.code, errTier1.message);

            if (errTier1.code === 1) { // PERMISSION_DENIED
                setGpsStatus('DENIED');
                setGpsErrorMsg('Location permission denied in browser.');
                setShowPermissionBanner(true);
                await fallbackToIpLocation();
                setIsLocating(false);
                return;
            }

            // Tier 2: Low-accuracy fast network/cell triangulation (8 seconds timeout)
            try {
                const pos = await getPositionPromise({
                    enableHighAccuracy: false,
                    timeout: 8000,
                    maximumAge: isManual ? 0 : 60000,
                });
                const { latitude, longitude, accuracy } = pos.coords;
                setGpsLocation({ lat: latitude, lng: longitude });
                setGpsAccuracy(Math.round(accuracy));
                setGpsStatus('LOCKED');
                setGpsSource('NETWORK');
                setShowPermissionBanner(false);
                reverseGeocode(latitude, longitude);
            } catch (errTier2) {
                console.warn('Tier 2 Network Geolocation error:', errTier2.code, errTier2.message);
                if (errTier2.code === 1) {
                    setGpsStatus('DENIED');
                    setGpsErrorMsg('Location permission denied.');
                    setShowPermissionBanner(true);
                } else {
                    setGpsStatus('APPROXIMATE');
                    setGpsErrorMsg('GPS signal unavailable indoors. Using approximate location.');
                }
                await fallbackToIpLocation();
            }
        } finally {
            setIsLocating(false);
        }
    }, []);

    // Initial acquisition & continuous live position tracking
    useEffect(() => {
        fetchLiveLocation(false);

        // Continuous tracking as collector moves
        if ('geolocation' in navigator) {
            try {
                watchIdRef.current = navigator.geolocation.watchPosition(
                    (pos) => {
                        const { latitude, longitude, accuracy } = pos.coords;
                        setGpsLocation({ lat: latitude, lng: longitude });
                        setGpsAccuracy(Math.round(accuracy));
                        setGpsStatus('LOCKED');
                        setGpsSource(accuracy <= 35 ? 'HARDWARE_GPS' : 'NETWORK');
                    },
                    (err) => {
                        console.warn('Live tracking watch notice:', err.message);
                    },
                    { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
                );
            } catch (e) {
                console.warn('WatchPosition error:', e);
            }
        }

        return () => {
            if (watchIdRef.current !== null && 'geolocation' in navigator) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
        };
    }, [fetchLiveLocation]);

    // Route Planning & Scheduled Visits State
    const [routePlan, setRoutePlan] = useState(null);
    const [loadingRoute, setLoadingRoute] = useState(false);
    const [visits, setVisits] = useState([]);
    const [loadingVisits, setLoadingVisits] = useState(false);

    // Digital Receipt Modal State
    const [receiptData, setReceiptData] = useState(null);
    const [isReceiptOpen, setIsReceiptOpen] = useState(false);

    // Load live summary, route plan, and visits
    useEffect(() => {
        apiFetch('/api/v1/collection/collector-summary')
            .then((res) => {
                if (res?.data) setSummary(res.data);
            })
            .catch((err) => console.warn('Collector summary fetch notice:', err.message));

        loadRoutePlan();
        loadVisits();
    }, [gpsLocation.lat, gpsLocation.lng]);

    const loadRoutePlan = async () => {
        setLoadingRoute(true);
        try {
            const res = await apiFetch(`/api/v1/collection/route-plan?lat=${gpsLocation.lat}&lng=${gpsLocation.lng}&limit=6`);
            if (res?.data) setRoutePlan(res.data);
        } catch (err) {
            console.warn('Route plan fetch notice:', err.message);
        } finally {
            setLoadingRoute(false);
        }
    };

    const loadVisits = async () => {
        setLoadingVisits(true);
        try {
            const res = await apiFetch('/api/v1/visits?today=true');
            if (res?.data) setVisits(res.data);
        } catch (err) {
            console.warn('Visits fetch notice:', err.message);
        } finally {
            setLoadingVisits(false);
        }
    };

    const handleCompleteVisit = async (visitId) => {
        try {
            await apiFetch(`/api/v1/visits/${visitId}`, {
                method: 'PATCH',
                body: JSON.stringify({ status: 'COMPLETED' }),
            });
            setVisits((prev) => prev.map((v) => (v.id === visitId ? { ...v, status: 'COMPLETED' } : v)));
        } catch (err) {
            alert('Failed to update visit: ' + err.message);
        }
    };

    // -------------------------------------------------------------
    // Tab 1: Quick Form Input State
    // -------------------------------------------------------------
    const [formDonorName, setFormDonorName] = useState('');
    const [formDonorPhone, setFormDonorPhone] = useState('');
    const [formAmount, setFormAmount] = useState('');
    const [formMode, setFormMode] = useState('CASH');
    const [formStatus, setFormStatus] = useState('PAID');
    const [formAddress, setFormAddress] = useState('Ballygunge Ward 85, Kolkata');
    const [formSubmitting, setFormSubmitting] = useState(false);
    const [formSuccess, setFormSuccess] = useState(null);
    const [copiedUpi, setCopiedUpi] = useState(false);
    const [isQrExpanded, setIsQrExpanded] = useState(false);

    // Club's Official UPI Configuration
    const CLUB_UPI_VPA = 'collectiq.durga26@okhdfcbank';
    const CLUB_PAYEE_NAME = 'Durga Puja Sharodotsav Committee';

    // Dynamic UPI URL & QR generator
    const upiAmountParam = formAmount && Number(formAmount) > 0 ? `&am=${encodeURIComponent(formAmount)}` : '';
    const dynamicUpiUri = `upi://pay?pa=${CLUB_UPI_VPA}&pn=${encodeURIComponent(CLUB_PAYEE_NAME)}${upiAmountParam}&cu=INR&tn=Durga+Puja+2026+Chanda`;
    const qrCodeImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(dynamicUpiUri)}&margin=10`;

    const handleCopyUpi = () => {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(CLUB_UPI_VPA);
            setCopiedUpi(true);
            setTimeout(() => setCopiedUpi(false), 2500);
        }
    };

    const getWhatsAppReminderUrl = (phone, donorName, amount, status) => {
        const cleanPhone = (phone || '').replace(/[^0-9]/g, '');
        const targetNumber = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
        const statusBengali = status === 'PENDING' ? 'বকেয়া (Pending)' : 'আংশিক (Partial)';
        const amountDisplay = amount ? `₹${Number(amount).toLocaleString('en-IN')}` : 'কথিত অনুদান';

        const msg =
`🙏 *Durga Puja Sharodotsav 2026*
নমস্কার *${donorName || 'সম্মানীয় দাতা'}* বাবু / মহাশয়া,

CollectiQ দুর্গাপূজা কমিটির পক্ষ থেকে শারদ শুভেচ্ছা জানাই। 
আপনার দুর্গাপূজার চাঁদা সংক্রান্ত হিসাব:
💰 চাঁদা / অনুদান অঙ্গীকার: *${amountDisplay}*
📊 বর্তমান স্থিতি: *${statusBengali}*

অনুগ্রহ করে সুবিধামতো চাঁদা প্রদান করে মায়ের পূজাকে সার্থক করে তুলুন।
অনলাইনে চাঁদা পাঠাতে ক্লাবের অফিশিয়াল UPI QR স্ক্যান করতে পারেন অথবা নিচের UPI ID-তে পাঠাতে পারেন:
🔗 *UPI ID:* ${CLUB_UPI_VPA}
(Google Pay, PhonePe, Paytm, BHIM গ্রহণযোগ্য)

মা দুর্গার আশীর্বাদে আপনার ও আপনার সমগ্র পরিবারের সর্বাঙ্গীন মঙ্গল ও আনন্দ কামনা করি। 🌸
— ${collectorName} (ফিল্ড কালেক্টর), CollectiQ`;

        return `https://wa.me/${targetNumber}?text=${encodeURIComponent(msg)}`;
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        if (!formDonorName || !formAmount) return;

        setFormSubmitting(true);
        try {
            const rawStatus = (formStatus || 'PAID').toUpperCase();
            const normalizedStatus = (rawStatus === 'PENDING' || rawStatus === 'DUE') ? 'PENDING' : rawStatus === 'PARTIAL' ? 'PARTIAL' : 'PAID';

            const res = await apiFetch('/api/v1/collection/confirm', {
                method: 'POST',
                body: JSON.stringify({
                    donor_name: formDonorName,
                    donor_phone: formDonorPhone,
                    phone: formDonorPhone,
                    amount: parseFloat(formAmount),
                    promised_amount: parseFloat(formAmount),
                    payment_mode: formMode,
                    payment_status: normalizedStatus,
                    physical_address_raw: formAddress,
                    gps_lat: gpsLocation.lat,
                    gps_lng: gpsLocation.lng,
                    campaign_id: selectedCampaign.id,
                }),
            });

            const generatedReceipt = res?.ledger?.receipt_number || res?.donation?.receipt_number || `DP26-${Math.floor(100000 + Math.random() * 900000)}`;
            const newReceipt = {
                receipt_number: generatedReceipt,
                donor_name: formDonorName,
                donor_phone: formDonorPhone,
                amount: parseFloat(formAmount),
                payment_mode: formMode,
                payment_status: normalizedStatus,
                collector_name: collectorName,
                campaign_name: selectedCampaign?.name,
            };
            setReceiptData(newReceipt);
            setIsReceiptOpen(true);

            setFormSuccess({
                text: `Recorded ${formatIndianCurrency(formAmount)} from ${formDonorName}`,
                status: normalizedStatus,
                donorName: formDonorName,
                donorPhone: formDonorPhone,
                amount: formAmount,
            });
            setFormDonorName('');
            setFormDonorPhone('');
            setFormAmount('');

            // Update stats optimistically
            setSummary((prev) => ({
                ...prev,
                collected_today: prev.collected_today + (normalizedStatus !== 'PENDING' ? parseFloat(formAmount) : 0),
                cash_in_hand: prev.cash_in_hand + (formMode === 'CASH' && normalizedStatus !== 'PENDING' ? parseFloat(formAmount) : 0),
            }));

            setTimeout(() => setFormSuccess(null), 8000);
        } catch (err) {
            alert('Error recording collection: ' + err.message);
        } finally {
            setFormSubmitting(false);
        }
    };

    // -------------------------------------------------------------
    // Tab 2: Quick Chat Parsing State & Confirmation Interceptor
    // -------------------------------------------------------------
    const [chatInput, setChatInput] = useState('');
    const [parsingChat, setParsingChat] = useState(false);
    const [tentativeEntry, setTentativeEntry] = useState(null);
    const [interceptorOpen, setInterceptorOpen] = useState(false);
    const [confirmSubmitting, setConfirmSubmitting] = useState(false);

    const sampleChips = [
        'Anindita Roy 500 cash',
        'Rahul Sharma paid 12000 through UPI',
        'Amit Ghosh payment pending',
        'Sneha Mukherjee 2500 partial paid cash',
    ];

    const handleParseChat = async (textToParse) => {
        const text = textToParse || chatInput;
        if (!text.trim()) return;

        setParsingChat(true);
        try {
            const res = await apiFetch('/api/v1/collection/parse-chat', {
                method: 'POST',
                body: JSON.stringify({ text }),
            });

            if (res.parsed) {
                setTentativeEntry(res.parsed);
                // Open confirmation interceptor modal (strictly requires explicit user confirmation)
                setInterceptorOpen(true);
            }
        } catch (err) {
            alert('Parser Error: ' + err.message);
        } finally {
            setParsingChat(false);
        }
    };

    const handleConfirmTentative = async () => {
        if (!tentativeEntry) return;
        setConfirmSubmitting(true);
        try {
            const rawStatus = (tentativeEntry.payment_status || 'PAID').toUpperCase();
            const normalizedStatus = (rawStatus === 'PENDING' || rawStatus === 'DUE') ? 'PENDING' : rawStatus === 'PARTIAL' ? 'PARTIAL' : 'PAID';

            const tentPhone = tentativeEntry.donor_phone || tentativeEntry.phone || '';
            const res = await apiFetch('/api/v1/collection/confirm', {
                method: 'POST',
                body: JSON.stringify({
                    donor_name: tentativeEntry.donor_name,
                    donor_phone: tentPhone,
                    phone: tentPhone,
                    amount: tentativeEntry.amount,
                    promised_amount: tentativeEntry.amount,
                    payment_mode: tentativeEntry.payment_mode || 'CASH',
                    payment_status: normalizedStatus,
                    physical_address_raw: `${formAddress} (via Chat Parser)`,
                    gps_lat: gpsLocation.lat,
                    gps_lng: gpsLocation.lng,
                    campaign_id: selectedCampaign.id,
                }),
            });

            const generatedReceipt = res?.ledger?.receipt_number || res?.donation?.receipt_number || `DP26-${Math.floor(100000 + Math.random() * 900000)}`;
            const newReceipt = {
                receipt_number: generatedReceipt,
                donor_name: tentativeEntry.donor_name,
                donor_phone: tentPhone,
                amount: tentativeEntry.amount,
                payment_mode: tentativeEntry.payment_mode || 'CASH',
                payment_status: normalizedStatus,
                collector_name: collectorName,
                campaign_name: selectedCampaign?.name,
            };
            setReceiptData(newReceipt);
            setIsReceiptOpen(true);

            setFormSuccess({
                text: `Confirmed: ${tentativeEntry.donor_name} — ${formatIndianCurrency(tentativeEntry.amount)}`,
                status: normalizedStatus,
            });
            setInterceptorOpen(false);
            setChatInput('');
            setTentativeEntry(null);

            // Update stats
            setSummary((prev) => ({
                ...prev,
                collected_today: prev.collected_today + (normalizedStatus !== 'PENDING' ? tentativeEntry.amount : 0),
                cash_in_hand: prev.cash_in_hand + (tentativeEntry.payment_mode === 'CASH' && normalizedStatus !== 'PENDING' ? tentativeEntry.amount : 0),
                upi_settlements: {
                    count: prev.upi_settlements.count + (tentativeEntry.payment_mode === 'UPI' && normalizedStatus !== 'PENDING' ? 1 : 0),
                    total: prev.upi_settlements.total + (tentativeEntry.payment_mode === 'UPI' && normalizedStatus !== 'PENDING' ? tentativeEntry.amount : 0),
                },
            }));

            setTimeout(() => setFormSuccess(null), 5000);
        } catch (err) {
            alert('Confirmation error: ' + err.message);
        } finally {
            setConfirmSubmitting(false);
        }
    };

    const handleEditTentative = () => {
        if (!tentativeEntry) return;
        setFormDonorName(tentativeEntry.donor_name);
        setFormAmount(tentativeEntry.amount ? tentativeEntry.amount.toString() : '');
        setFormMode(tentativeEntry.payment_mode || 'CASH');
        setFormStatus(tentativeEntry.payment_status || 'PAID');
        setInterceptorOpen(false);
        setActiveTab('form');
    };

    // -------------------------------------------------------------
    // Tab 5: Priority Routing Map State
    // -------------------------------------------------------------
    const [mapTargets, setMapTargets] = useState([]);
    const [nextStopData, setNextStopData] = useState(null);
    const [mapLoading, setMapLoading] = useState(false);

    const loadPriorityMap = () => {
        setMapLoading(true);
        apiFetch(`/api/v1/collector/priority-map?lat=${gpsLocation.lat}&lng=${gpsLocation.lng}&search_radius=10`)
            .then((res) => {
                if (res.groupings?.all_targets) {
                    setMapTargets(res.groupings.all_targets);
                }
                if (res.next_stop) {
                    setNextStopData(res.next_stop);
                }
            })
            .catch((err) => console.warn('Priority map fetch notice:', err.message))
            .finally(() => setMapLoading(false));
    };

    useEffect(() => {
        if (activeTab === 'map') {
            loadPriorityMap();
        }
    }, [activeTab]);

    return (
        <div style={{ maxWidth: '1000px', margin: '0 auto', paddingBottom: '48px', fontFamily: "'Sora', sans-serif" }}>
            <OfflineIndicator />

            {/* 1. Header: Greeting + Dynamic Event Switcher */}
            <div
                style={{
                    position: 'relative',
                    background: 'linear-gradient(135deg, rgba(26, 10, 4, 0.95) 0%, rgba(38, 16, 6, 0.85) 100%)',
                    border: '1.5px solid rgba(212, 175, 55, 0.22)',
                    borderRadius: '24px',
                    padding: '24px 28px',
                    marginBottom: '28px',
                    boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '16px',
                    overflow: 'hidden',
                }}
            >
                {/* Gold hairline highlight */}
                <div style={{ position: 'absolute', top: 0, left: '10%', right: '10%', height: '2px', background: 'linear-gradient(90deg, transparent, #2D8A58, transparent)' }} />

                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                        <span style={{ fontSize: '20px' }}>🪔</span>
                        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#E8963A', textTransform: 'uppercase', letterSpacing: '0.06em', backgroundColor: 'rgba(201, 123, 42, 0.15)', border: '1px solid rgba(201, 123, 42, 0.3)', padding: '3px 12px', borderRadius: '12px' }}>
                            Field Collector Console
                        </span>
                        <button
                            type="button"
                            onClick={() => fetchLiveLocation(true)}
                            title="Click to refresh live GPS position"
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                backgroundColor:
                                    gpsStatus === 'LOCKED'
                                        ? 'rgba(45, 138, 88, 0.18)'
                                        : gpsStatus === 'FETCHING'
                                            ? 'rgba(232, 150, 58, 0.18)'
                                            : gpsStatus === 'DENIED'
                                                ? 'rgba(239, 68, 68, 0.18)'
                                                : 'rgba(212, 175, 55, 0.15)',
                                border: `1px solid ${gpsStatus === 'LOCKED'
                                        ? 'rgba(45, 138, 88, 0.4)'
                                        : gpsStatus === 'FETCHING'
                                            ? 'rgba(232, 150, 58, 0.4)'
                                            : gpsStatus === 'DENIED'
                                                ? 'rgba(239, 68, 68, 0.4)'
                                                : 'rgba(212, 175, 55, 0.3)'
                                    }`,
                                padding: '3px 10px',
                                borderRadius: '12px',
                                fontSize: '0.75rem',
                                color:
                                    gpsStatus === 'LOCKED'
                                        ? '#34D399'
                                        : gpsStatus === 'FETCHING'
                                            ? '#E8963A'
                                            : gpsStatus === 'DENIED'
                                                ? '#F87171'
                                                : '#D4AF37',
                                fontWeight: 700,
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                            }}
                        >
                            {isLocating ? (
                                <RefreshCw size={11} style={{ animation: 'spin 1s linear infinite' }} />
                            ) : (
                                <div
                                    style={{
                                        width: '6px',
                                        height: '6px',
                                        borderRadius: '50%',
                                        backgroundColor:
                                            gpsStatus === 'LOCKED'
                                                ? '#34D399'
                                                : gpsStatus === 'FETCHING'
                                                    ? '#E8963A'
                                                    : gpsStatus === 'DENIED'
                                                        ? '#F87171'
                                                        : '#D4AF37',
                                        boxShadow: `0 0 6px ${gpsStatus === 'LOCKED'
                                                ? '#34D399'
                                                : gpsStatus === 'FETCHING'
                                                    ? '#E8963A'
                                                    : gpsStatus === 'DENIED'
                                                        ? '#F87171'
                                                        : '#D4AF37'
                                            }`,
                                    }}
                                />
                            )}
                            <span>
                                {gpsStatus === 'FETCHING'
                                    ? 'Acquiring GPS...'
                                    : gpsStatus === 'LOCKED'
                                        ? `Live GPS ${gpsAccuracy ? `(±${gpsAccuracy}m)` : ''}`
                                        : gpsStatus === 'APPROXIMATE'
                                            ? 'Approx Location'
                                            : gpsStatus === 'DENIED'
                                                ? 'GPS Blocked (Tap)'
                                                : 'Locate Me'}
                            </span>
                            <Crosshair size={12} style={{ opacity: 0.7 }} />
                        </button>
                    </div>
                    <h1 style={{ fontFamily: "'Playfair Display', serif", margin: '4px 0 0', fontSize: '2rem', fontWeight: 800, color: '#FFFBF3', letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                        {greeting}, {collectorName}
                    </h1>
                </div>

                {/* Event Switcher Dropdown */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Calendar size={18} color="#D4AF37" />
                    <select
                        value={selectedCampaign.id}
                        onChange={(e) => {
                            const found = FESTIVAL_CAMPAIGNS.find((c) => c.id === e.target.value);
                            if (found) setSelectedCampaign(found);
                        }}
                        style={{
                            padding: '10px 16px',
                            fontWeight: 700,
                            fontSize: '0.85rem',
                            color: '#FFFBF3',
                            backgroundColor: 'rgba(0, 0, 0, 0.4)',
                            border: '1px solid rgba(212, 175, 55, 0.3)',
                            borderRadius: '12px',
                            cursor: 'pointer',
                            outline: 'none',
                        }}
                    >
                        {FESTIVAL_CAMPAIGNS.map((c) => (
                            <option key={c.id} value={c.id} style={{ backgroundColor: '#1A0A04', color: '#FFFBF3' }}>
                                {c.name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Location Permission Dismissible Warning Banner */}
            {showPermissionBanner && gpsStatus === 'DENIED' && (
                <div
                    style={{
                        backgroundColor: 'rgba(239, 68, 68, 0.12)',
                        border: '1.5px solid rgba(239, 68, 68, 0.35)',
                        borderRadius: '16px',
                        padding: '14px 20px',
                        marginBottom: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexWrap: 'wrap',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <AlertTriangle size={20} color="#F87171" />
                        <div>
                            <div style={{ color: '#F87171', fontWeight: 800, fontSize: '0.85rem' }}>
                                Geolocation Permission Denied
                            </div>
                            <div style={{ color: 'rgba(255, 251, 243, 0.7)', fontSize: '0.78rem', marginTop: '2px' }}>
                                Accurate door-to-door receipts require device location. Please allow location access in your browser or tap retry below.
                            </div>
                        </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                            type="button"
                            onClick={() => fetchLiveLocation(true)}
                            style={{
                                backgroundColor: '#EF4444',
                                color: '#FFFFFF',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '8px 14px',
                                fontSize: '0.78rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                            }}
                        >
                            <Crosshair size={14} />
                            Retry GPS
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowPermissionBanner(false)}
                            style={{
                                background: 'none',
                                border: 'none',
                                color: 'rgba(255, 251, 243, 0.5)',
                                cursor: 'pointer',
                                padding: '4px',
                            }}
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>
            )}

            {/* Success Alert Banner */}
            {formSuccess && (() => {
                const isObject = typeof formSuccess === 'object' && formSuccess !== null;
                const status = (isObject ? formSuccess.status : 'PAID').toUpperCase();
                const text = isObject ? formSuccess.text : formSuccess;

                const isPending = status === 'PENDING' || status === 'DUE';
                const isPartial = status === 'PARTIAL';

                const bannerBg = isPending
                    ? 'linear-gradient(135deg, rgba(220, 38, 38, 0.2) 0%, rgba(26, 10, 4, 0.85) 100%)'
                    : isPartial
                        ? 'linear-gradient(135deg, rgba(217, 119, 6, 0.2) 0%, rgba(26, 10, 4, 0.85) 100%)'
                        : 'linear-gradient(135deg, rgba(30, 92, 58, 0.2) 0%, rgba(26, 10, 4, 0.85) 100%)';

                const bannerBorder = isPending
                    ? 'rgba(239, 68, 68, 0.4)'
                    : isPartial
                        ? 'rgba(245, 158, 11, 0.4)'
                        : 'rgba(45, 138, 88, 0.4)';

                const bannerColor = isPending ? '#FCA5A5' : isPartial ? '#FCD34D' : '#34D399';
                const badgeText = isPending ? '⏳ PENDING / DUE' : isPartial ? '⚡ PARTIAL ADVANCE' : '✓ FULLY PAID';

                return (
                    <div
                        style={{
                            background: bannerBg,
                            color: bannerColor,
                            border: `1.5px solid ${bannerBorder}`,
                            borderRadius: '14px',
                            padding: '14px 20px',
                            marginBottom: '20px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '12px',
                            fontSize: '0.875rem',
                            fontWeight: 700,
                            boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            {isPending ? (
                                <AlertTriangle size={18} color={bannerColor} />
                            ) : (
                                <CheckCircle size={18} color={bannerColor} />
                            )}
                            <span>{text}</span>
                        </div>
                        <span
                            style={{
                                fontSize: '0.75rem',
                                fontWeight: 800,
                                padding: '4px 10px',
                                borderRadius: '6px',
                                backgroundColor: isPending ? 'rgba(239, 68, 68, 0.2)' : isPartial ? 'rgba(245, 158, 11, 0.2)' : 'rgba(45, 138, 88, 0.2)',
                                border: `1px solid ${bannerBorder}`,
                                letterSpacing: '0.04em',
                            }}
                        >
                            {badgeText}
                        </span>
                    </div>
                );
            })()}

            {/* 2. Four-Box Numerical Summary Block (Tactile Field Pocket Cards) */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                    gap: '16px',
                    marginBottom: '28px',
                }}
            >
                {/* 1. Collected Today */}
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '20px',
                        padding: '20px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: 'linear-gradient(90deg, transparent, #2D8A58, transparent)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>COLLECTED TODAY</span>
                        <div style={{ width: '32px', height: '32px', borderRadius: '10px', backgroundColor: 'rgba(45, 138, 88, 0.15)', border: '1px solid rgba(45, 138, 88, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#34D399' }}>
                            <IndianRupee size={16} />
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '2rem', fontWeight: 800, color: '#34D399', fontVariantNumeric: 'tabular-nums' }}>
                        {formatIndianCurrency(summary.collected_today)}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#34D399', fontWeight: 700, marginTop: '4px' }}>
                        ● Active collection shift
                    </div>
                </div>

                {/* 2. Target Progress */}
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '20px',
                        padding: '20px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: 'linear-gradient(90deg, transparent, #C97B2A, transparent)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>TARGET PROGRESS</span>
                        <div style={{ width: '32px', height: '32px', borderRadius: '10px', backgroundColor: 'rgba(201, 123, 42, 0.15)', border: '1px solid rgba(201, 123, 42, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E8963A' }}>
                            <TrendingUp size={16} />
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.6rem', fontWeight: 800, color: '#E8963A', fontVariantNumeric: 'tabular-nums' }}>
                        {formatIndianCompact(summary.target_progress?.current || 542500)} / {formatIndianCompact(selectedCampaign.target)}
                    </div>
                    {/* Saffron Highlight Progress Bar */}
                    <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255, 255, 255, 0.08)', borderRadius: '999px', marginTop: '8px', overflow: 'hidden' }}>
                        <div
                            style={{
                                width: `${Math.min(100, summary.target_progress?.percent || 78)}%`,
                                height: '100%',
                                background: 'linear-gradient(90deg, #C97B2A, #D4AF37)',
                                borderRadius: '999px',
                            }}
                        />
                    </div>
                </div>

                {/* 3. Cash In Hand Balance */}
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '20px',
                        padding: '20px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>CASH IN BAG / HAND</span>
                        <div style={{ width: '32px', height: '32px', borderRadius: '10px', backgroundColor: 'rgba(212, 175, 55, 0.15)', border: '1px solid rgba(212, 175, 55, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D4AF37' }}>
                            <Wallet size={16} />
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '2rem', fontWeight: 800, color: '#D4AF37', fontVariantNumeric: 'tabular-nums' }}>
                        {formatIndianCurrency(summary.cash_in_hand)}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)', marginTop: '4px' }}>
                        Awaiting cashier handover
                    </div>
                </div>

                {/* 4. UPI Settlements Completed */}
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '20px',
                        padding: '20px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: 'linear-gradient(90deg, transparent, #7BA3D9, transparent)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>DIRECT UPI SETTLED</span>
                        <div style={{ width: '32px', height: '32px', borderRadius: '10px', backgroundColor: 'rgba(123, 163, 217, 0.15)', border: '1px solid rgba(123, 163, 217, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7BA3D9' }}>
                            <QrCode size={16} />
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.8rem', fontWeight: 800, color: '#FFFBF3', fontVariantNumeric: 'tabular-nums' }}>
                        {summary.upi_settlements?.count || 14} <span style={{ fontSize: '0.9rem', color: '#7BA3D9', fontWeight: 600 }}>({formatIndianCurrency(summary.upi_settlements?.total || 6100)})</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#34D399', fontWeight: 700, marginTop: '4px' }}>
                        ✓ Direct bank credit
                    </div>
                </div>
            </div>

            {/* 3. Functional Primary Tabs */}
            <div
                style={{
                    display: 'flex',
                    background: 'rgba(26, 10, 4, 0.85)',
                    border: '1.5px solid rgba(212, 175, 55, 0.18)',
                    borderRadius: '20px 20px 0 0',
                    borderBottom: 'none',
                    padding: '8px 12px 0',
                    overflowX: 'auto',
                    gap: '6px',
                }}
            >
                {[
                    { id: 'form', label: 'Quick Receipt Form', icon: Edit3 },
                    { id: 'chat', label: 'Voice / Chat Parser', icon: Sparkles },
                    { id: 'route', label: 'Smart Route Plan', icon: Route },
                    { id: 'visits', label: `Today's Visits (${visits.length})`, icon: CalendarDays },
                    { id: 'map', label: 'Priority Map', icon: Navigation },
                ].map((t) => {
                    const Icon = t.icon;
                    const isActive = activeTab === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            style={{
                                flex: 1,
                                padding: '12px 14px',
                                minHeight: '48px',
                                border: 'none',
                                borderBottom: isActive ? '3px solid #D4AF37' : '3px solid transparent',
                                backgroundColor: isActive ? 'rgba(212, 175, 55, 0.12)' : 'transparent',
                                color: isActive ? '#FFFBF3' : 'rgba(212, 175, 55, 0.6)',
                                fontWeight: 700,
                                fontSize: '0.825rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                whiteSpace: 'nowrap',
                                borderRadius: '12px 12px 0 0',
                                transition: 'all 0.2s',
                            }}
                        >
                            <Icon size={16} color={isActive ? '#D4AF37' : 'rgba(212, 175, 55, 0.6)'} />
                            <span>{t.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Tab 1 Content: Quick Form Input */}
            {activeTab === 'form' && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '0 0 20px 20px',
                        padding: '28px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    {formSuccess && (
                        <div
                            style={{
                                backgroundColor: formSuccess.status === 'PENDING'
                                    ? 'rgba(239, 68, 68, 0.15)'
                                    : formSuccess.status === 'PARTIAL'
                                        ? 'rgba(245, 158, 11, 0.15)'
                                        : 'rgba(45, 138, 88, 0.15)',
                                border: `1.5px solid ${
                                    formSuccess.status === 'PENDING'
                                        ? 'rgba(239, 68, 68, 0.4)'
                                        : formSuccess.status === 'PARTIAL'
                                            ? 'rgba(245, 158, 11, 0.4)'
                                            : 'rgba(45, 138, 88, 0.4)'
                                }`,
                                borderRadius: '12px',
                                padding: '14px 18px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '12px',
                                marginBottom: '20px',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <CheckCircle
                                    size={20}
                                    color={
                                        formSuccess.status === 'PENDING'
                                            ? '#F87171'
                                            : formSuccess.status === 'PARTIAL'
                                                ? '#F59E0B'
                                                : '#34D399'
                                    }
                                />
                                <div>
                                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#FFFBF3' }}>
                                        {formSuccess.text}
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: 'rgba(255, 251, 243, 0.7)' }}>
                                        Status: <strong>{formSuccess.status}</strong> • Receipt generated and synced to live cashier register.
                                    </div>
                                </div>
                            </div>

                            {(formSuccess.status === 'PENDING' || formSuccess.status === 'PARTIAL') && formSuccess.donorPhone && (
                                <a
                                    href={getWhatsAppReminderUrl(formSuccess.donorPhone, formSuccess.donorName, formSuccess.amount, formSuccess.status)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        backgroundColor: '#25D366',
                                        color: '#073318',
                                        padding: '8px 14px',
                                        borderRadius: '8px',
                                        fontWeight: 800,
                                        fontSize: '0.78rem',
                                        textDecoration: 'none',
                                        boxShadow: '0 4px 12px rgba(37, 211, 102, 0.3)',
                                    }}
                                >
                                    <MessageSquare size={14} />
                                    <span>Send WhatsApp Reminder Now</span>
                                    <ExternalLink size={12} />
                                </a>
                            )}
                        </div>
                    )}

                    <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        {/* 1. Donor Name, WhatsApp Number & Amount Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                            {/* Donor Name */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.75)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
                                    Donor Full Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Subhashis Paul"
                                    value={formDonorName}
                                    onChange={(e) => setFormDonorName(e.target.value)}
                                    style={{
                                        width: '100%',
                                        minHeight: '48px',
                                        padding: '12px 16px',
                                        fontSize: '0.95rem',
                                        border: '1px solid rgba(212, 175, 55, 0.3)',
                                        borderRadius: '10px',
                                        backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                        color: '#FFFBF3',
                                        outline: 'none',
                                    }}
                                />
                            </div>

                            {/* WhatsApp Mobile Number for Reminders */}
                            <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.75)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                        WhatsApp Number
                                    </label>
                                    <span style={{ fontSize: '0.68rem', color: '#25D366', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <MessageSquare size={11} />
                                        For Chanda Reminders & Slip
                                    </span>
                                </div>
                                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                                    <div style={{
                                        position: 'absolute',
                                        left: '12px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        color: 'rgba(212, 175, 55, 0.85)',
                                        fontSize: '0.85rem',
                                        fontWeight: 700,
                                        pointerEvents: 'none',
                                    }}>
                                        <span>🇮🇳 +91</span>
                                    </div>
                                    <input
                                        type="tel"
                                        placeholder="98301 23456"
                                        value={formDonorPhone}
                                        onChange={(e) => setFormDonorPhone(e.target.value.replace(/[^0-9\s]/g, '').slice(0, 14))}
                                        style={{
                                            width: '100%',
                                            minHeight: '48px',
                                            padding: '12px 16px 12px 76px',
                                            fontSize: '0.95rem',
                                            border: '1px solid rgba(212, 175, 55, 0.3)',
                                            borderRadius: '10px',
                                            backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                            color: '#FFFBF3',
                                            outline: 'none',
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Collection Amount */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.75)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
                                    Collection Amount (₹) *
                                </label>
                                <input
                                    type="number"
                                    required
                                    min="0"
                                    step="1"
                                    placeholder="e.g. 1500"
                                    value={formAmount}
                                    onChange={(e) => setFormAmount(e.target.value)}
                                    style={{
                                        width: '100%',
                                        minHeight: '48px',
                                        padding: '12px 16px',
                                        fontSize: '1.1rem',
                                        fontWeight: 800,
                                        fontFamily: "'Playfair Display', serif",
                                        border: '1px solid rgba(212, 175, 55, 0.3)',
                                        borderRadius: '10px',
                                        backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                        color: '#D4AF37',
                                        outline: 'none',
                                    }}
                                />
                            </div>
                        </div>

                        {/* 2. Payment Method & Status Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
                            {/* Payment Method */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.75)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
                                    Payment Method *
                                </label>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                                    {['CASH', 'UPI', 'BANK_TRANSFER'].map((mode) => (
                                        <button
                                            key={mode}
                                            type="button"
                                            onClick={() => setFormMode(mode)}
                                            style={{
                                                minHeight: '44px',
                                                border: formMode === mode ? '1.5px solid #D4AF37' : '1px solid rgba(212, 175, 55, 0.2)',
                                                backgroundColor: formMode === mode ? 'rgba(212, 175, 55, 0.2)' : 'rgba(255, 251, 243, 0.03)',
                                                color: formMode === mode ? '#F5E090' : 'rgba(212, 175, 55, 0.7)',
                                                fontWeight: 700,
                                                fontSize: '0.8rem',
                                                borderRadius: '8px',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s',
                                            }}
                                        >
                                            {mode === 'BANK_TRANSFER' ? 'BANK' : mode}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Payment Status */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.75)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
                                    Collection Status *
                                </label>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                                    {[
                                        { val: 'PAID', label: 'Paid', color: '#34D399', bg: 'rgba(45, 138, 88, 0.2)' },
                                        { val: 'PARTIAL', label: 'Partial', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.2)' },
                                        { val: 'PENDING', label: 'Pending', color: '#F87171', bg: 'rgba(239, 68, 68, 0.2)' },
                                    ].map((st) => (
                                        <button
                                            key={st.val}
                                            type="button"
                                            onClick={() => setFormStatus(st.val)}
                                            style={{
                                                minHeight: '44px',
                                                border: formStatus === st.val ? `1.5px solid ${st.color}` : '1px solid rgba(212, 175, 55, 0.2)',
                                                backgroundColor: formStatus === st.val ? st.bg : 'rgba(255, 251, 243, 0.03)',
                                                color: formStatus === st.val ? st.color : 'rgba(212, 175, 55, 0.7)',
                                                fontWeight: 800,
                                                fontSize: '0.8rem',
                                                borderRadius: '8px',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s',
                                            }}
                                        >
                                            {st.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* 3. WhatsApp Chanda Reminder Action Box (Shown for PENDING or PARTIAL donors) */}
                        {(formStatus === 'PENDING' || formStatus === 'PARTIAL') && (
                            <div
                                style={{
                                    backgroundColor: 'rgba(37, 211, 102, 0.08)',
                                    border: '1.5px dashed rgba(37, 211, 102, 0.45)',
                                    borderRadius: '14px',
                                    padding: '16px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '12px',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div style={{
                                            width: '36px',
                                            height: '36px',
                                            borderRadius: '10px',
                                            backgroundColor: 'rgba(37, 211, 102, 0.2)',
                                            border: '1px solid rgba(37, 211, 102, 0.4)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: '#25D366',
                                        }}>
                                            <MessageSquare size={18} />
                                        </div>
                                        <div>
                                            <div style={{ fontSize: '0.875rem', fontWeight: 800, color: '#25D366' }}>
                                                WhatsApp Chanda Reminder (Pending / Partial Follow-up)
                                            </div>
                                            <div style={{ fontSize: '0.75rem', color: 'rgba(255, 251, 243, 0.7)' }}>
                                                Status is marked as <strong>{formStatus}</strong>. Send an automated festive WhatsApp reminder with UPI details.
                                            </div>
                                        </div>
                                    </div>

                                    {formDonorPhone && formDonorPhone.replace(/[^0-9]/g, '').length >= 10 ? (
                                        <a
                                            href={getWhatsAppReminderUrl(formDonorPhone, formDonorName, formAmount, formStatus)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '6px',
                                                backgroundColor: '#25D366',
                                                color: '#073318',
                                                padding: '9px 16px',
                                                borderRadius: '10px',
                                                fontWeight: 800,
                                                fontSize: '0.8rem',
                                                textDecoration: 'none',
                                                boxShadow: '0 4px 14px rgba(37, 211, 102, 0.35)',
                                                cursor: 'pointer',
                                            }}
                                        >
                                            <Send size={14} />
                                            <span>Send WhatsApp Reminder (+91 {formDonorPhone.trim()})</span>
                                            <ExternalLink size={12} />
                                        </a>
                                    ) : (
                                        <div style={{ fontSize: '0.75rem', color: '#F59E0B', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <AlertTriangle size={14} />
                                            <span>Enter donor's 10-digit WhatsApp number above to dispatch reminder</span>
                                        </div>
                                    )}
                                </div>
                                <div style={{
                                    fontSize: '0.75rem',
                                    color: 'rgba(255, 251, 243, 0.65)',
                                    backgroundColor: 'rgba(0, 0, 0, 0.35)',
                                    borderRadius: '8px',
                                    padding: '10px 14px',
                                    borderLeft: '3px solid #25D366',
                                    lineHeight: 1.45,
                                }}>
                                    <span style={{ color: '#25D366', fontWeight: 700 }}>Auto-Prepared Message: </span>
                                    "🙏 Durga Puja Sharodotsav 2026: নমস্কার {formDonorName || 'সম্মানীয় দাতা'} বাবু, দুর্গাপূজার চাঁদা অনুদান সংক্রান্ত হিসাব: ₹{formAmount || '0'} ({formStatus === 'PENDING' ? 'বকেয়া / Pending' : 'আংশিক / Partial'})। অনলাইনে চাঁদা পাঠাতে ক্লাবের অফিশিয়াল UPI ID: <code>{CLUB_UPI_VPA}</code>..."
                                </div>
                            </div>
                        )}

                        {/* 4. Dedicated Club Official UPI QR Code Box */}
                        <div
                            style={{
                                backgroundColor: formMode === 'UPI' ? 'rgba(212, 175, 55, 0.08)' : 'rgba(0, 0, 0, 0.35)',
                                border: formMode === 'UPI' ? '1.5px solid #D4AF37' : '1px solid rgba(212, 175, 55, 0.25)',
                                borderRadius: '16px',
                                padding: '18px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '14px',
                                boxShadow: formMode === 'UPI' ? '0 0 24px rgba(212, 175, 55, 0.15)' : 'none',
                                transition: 'all 0.3s ease',
                            }}
                        >
                            {/* QR Box Header */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <div style={{
                                        width: '36px',
                                        height: '36px',
                                        borderRadius: '10px',
                                        backgroundColor: 'rgba(212, 175, 55, 0.15)',
                                        border: '1px solid rgba(212, 175, 55, 0.35)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: '#D4AF37',
                                    }}>
                                        <QrCode size={20} />
                                    </div>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#FFFBF3', fontFamily: "'Playfair Display', serif" }}>
                                                Club Official UPI QR Code
                                            </span>
                                            <span style={{
                                                fontSize: '0.65rem',
                                                fontWeight: 700,
                                                backgroundColor: 'rgba(212, 175, 55, 0.2)',
                                                color: '#F5E090',
                                                padding: '2px 8px',
                                                borderRadius: '6px',
                                                border: '1px solid rgba(212, 175, 55, 0.3)'
                                            }}>
                                                ক্লাব অফিশিয়াল কিউআর
                                            </span>
                                        </div>
                                        <div style={{ fontSize: '0.75rem', color: 'rgba(255, 251, 243, 0.65)' }}>
                                            {CLUB_PAYEE_NAME} • Direct Bank Credit
                                        </div>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    {formAmount && Number(formAmount) > 0 ? (
                                        <span style={{
                                            fontSize: '0.75rem',
                                            fontWeight: 800,
                                            color: '#34D399',
                                            backgroundColor: 'rgba(52, 211, 153, 0.15)',
                                            border: '1px solid rgba(52, 211, 153, 0.3)',
                                            padding: '4px 10px',
                                            borderRadius: '8px',
                                        }}>
                                            ₹{Number(formAmount).toLocaleString('en-IN')} Auto-Tagged
                                        </span>
                                    ) : (
                                        <span style={{
                                            fontSize: '0.72rem',
                                            fontWeight: 600,
                                            color: 'rgba(212, 175, 55, 0.7)',
                                            backgroundColor: 'rgba(255, 251, 243, 0.05)',
                                            padding: '4px 8px',
                                            borderRadius: '6px',
                                        }}>
                                            Open Amount QR
                                        </span>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setIsQrExpanded(true)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                            backgroundColor: 'rgba(212, 175, 55, 0.15)',
                                            border: '1px solid rgba(212, 175, 55, 0.3)',
                                            borderRadius: '8px',
                                            padding: '6px 10px',
                                            fontSize: '0.75rem',
                                            color: '#F5E090',
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <Maximize2 size={13} />
                                        <span>Fullscreen</span>
                                    </button>
                                </div>
                            </div>

                            {/* QR Display + Payment Details Grid */}
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                                gap: '16px',
                                alignItems: 'center',
                                backgroundColor: 'rgba(0, 0, 0, 0.25)',
                                borderRadius: '12px',
                                padding: '16px',
                                border: '1px solid rgba(212, 175, 55, 0.15)',
                            }}>
                                {/* QR Code Presentation Box */}
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                    <div
                                        onClick={() => setIsQrExpanded(true)}
                                        style={{
                                            position: 'relative',
                                            width: '160px',
                                            height: '160px',
                                            backgroundColor: '#FFFFFF',
                                            borderRadius: '12px',
                                            padding: '8px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
                                            cursor: 'pointer',
                                            border: '2px solid #D4AF37',
                                        }}
                                        title="Click to expand QR Code"
                                    >
                                        <img
                                            src={qrCodeImageUrl}
                                            alt="Club Official UPI QR Code"
                                            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                        />
                                        {/* Center Festival Badge */}
                                        <div style={{
                                            position: 'absolute',
                                            width: '28px',
                                            height: '28px',
                                            borderRadius: '50%',
                                            backgroundColor: '#1A0A04',
                                            border: '2px solid #D4AF37',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            fontSize: '12px',
                                        }}>
                                            🌸
                                        </div>
                                    </div>
                                    <div style={{ fontSize: '0.7rem', color: 'rgba(212, 175, 55, 0.7)', textAlign: 'center' }}>
                                        Tap to enlarge for donor to scan
                                    </div>
                                </div>

                                {/* Merchant & Bank Details */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <div>
                                        <div style={{ fontSize: '0.7rem', color: 'rgba(212, 175, 55, 0.6)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                            Official Club VPA / UPI ID
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                                            <code style={{
                                                fontSize: '0.85rem',
                                                fontWeight: 700,
                                                color: '#F5E090',
                                                backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                                padding: '4px 8px',
                                                borderRadius: '6px',
                                                border: '1px solid rgba(212, 175, 55, 0.2)',
                                            }}>
                                                {CLUB_UPI_VPA}
                                            </code>
                                            <button
                                                type="button"
                                                onClick={handleCopyUpi}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '4px',
                                                    backgroundColor: copiedUpi ? 'rgba(52, 211, 153, 0.2)' : 'rgba(212, 175, 55, 0.15)',
                                                    color: copiedUpi ? '#34D399' : '#D4AF37',
                                                    border: '1px solid rgba(212, 175, 55, 0.3)',
                                                    borderRadius: '6px',
                                                    padding: '4px 8px',
                                                    fontSize: '0.72rem',
                                                    fontWeight: 700,
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                {copiedUpi ? <Check size={12} /> : <Copy size={12} />}
                                                <span>{copiedUpi ? 'Copied!' : 'Copy'}</span>
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <div style={{ fontSize: '0.7rem', color: 'rgba(212, 175, 55, 0.6)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                            Account Payee
                                        </div>
                                        <div style={{ fontSize: '0.825rem', fontWeight: 700, color: '#FFFBF3' }}>
                                            {CLUB_PAYEE_NAME}
                                        </div>
                                        <div style={{ fontSize: '0.72rem', color: 'rgba(255, 251, 243, 0.5)', marginTop: '2px' }}>
                                            HDFC Bank • Current A/c No: **** 4892 (Ballygunge Branch)
                                        </div>
                                    </div>

                                    {/* Quick Mode Switcher */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '4px' }}>
                                        {formMode !== 'UPI' ? (
                                            <button
                                                type="button"
                                                onClick={() => setFormMode('UPI')}
                                                style={{
                                                    backgroundColor: 'rgba(212, 175, 55, 0.15)',
                                                    border: '1px solid #D4AF37',
                                                    borderRadius: '8px',
                                                    padding: '6px 12px',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 700,
                                                    color: '#F5E090',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                ⚡ Switch Mode to UPI
                                            </button>
                                        ) : (
                                            <span style={{ fontSize: '0.75rem', color: '#34D399', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <CheckCircle size={14} /> Active Payment Mode: UPI
                                            </span>
                                        )}
                                    </div>

                                    {/* Supported Payment App badges */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '2px' }}>
                                        {['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'Cred'].map((app) => (
                                            <span
                                                key={app}
                                                style={{
                                                    fontSize: '0.65rem',
                                                    fontWeight: 700,
                                                    backgroundColor: 'rgba(255, 251, 243, 0.06)',
                                                    color: 'rgba(255, 251, 243, 0.7)',
                                                    padding: '2px 6px',
                                                    borderRadius: '4px',
                                                    border: '1px solid rgba(255, 251, 243, 0.1)',
                                                }}
                                            >
                                                {app}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Physical Address / Landmark */}
                        <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.75)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
                                Physical Neighborhood Address
                            </label>
                            <input
                                type="text"
                                placeholder="e.g. 14/2 Broad Street, Ballygunge"
                                value={formAddress}
                                onChange={(e) => setFormAddress(e.target.value)}
                                style={{
                                    width: '100%',
                                    minHeight: '48px',
                                    padding: '10px 16px',
                                    fontSize: '0.9rem',
                                    border: '1px solid rgba(212, 175, 55, 0.3)',
                                    borderRadius: '10px',
                                    backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                    color: '#FFFBF3',
                                    outline: 'none',
                                }}
                            />
                        </div>

                        {/* Map Preview Block: Location captured via browser GPS */}
                        <div
                            style={{
                                backgroundColor:
                                    gpsStatus === 'LOCKED'
                                        ? 'rgba(45, 138, 88, 0.12)'
                                        : gpsStatus === 'APPROXIMATE'
                                            ? 'rgba(212, 175, 55, 0.12)'
                                            : 'rgba(239, 68, 68, 0.1)',
                                border: `1px solid ${gpsStatus === 'LOCKED'
                                        ? 'rgba(45, 138, 88, 0.3)'
                                        : gpsStatus === 'APPROXIMATE'
                                            ? 'rgba(212, 175, 55, 0.3)'
                                            : 'rgba(239, 68, 68, 0.3)'
                                    }`,
                                borderRadius: '12px',
                                padding: '12px 16px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '12px',
                                flexWrap: 'wrap',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <MapPin
                                    size={18}
                                    color={gpsStatus === 'LOCKED' ? '#34D399' : gpsStatus === 'APPROXIMATE' ? '#D4AF37' : '#F87171'}
                                />
                                <div>
                                    <div
                                        style={{
                                            fontSize: '0.825rem',
                                            color: gpsStatus === 'LOCKED' ? '#34D399' : gpsStatus === 'APPROXIMATE' ? '#F5E090' : '#F87171',
                                            fontWeight: 700,
                                        }}
                                    >
                                        {gpsStatus === 'LOCKED'
                                            ? `GPS Position Locked: ${gpsLocation.lat.toFixed(5)}° N, ${gpsLocation.lng.toFixed(5)}° E`
                                            : gpsStatus === 'FETCHING'
                                                ? 'Acquiring live satellite coordinates...'
                                                : gpsStatus === 'APPROXIMATE'
                                                    ? `Approx Coordinates: ${gpsLocation.lat.toFixed(4)}° N, ${gpsLocation.lng.toFixed(4)}° E (IP Geo)`
                                                    : `Default Coordinates: ${gpsLocation.lat.toFixed(4)}° N, ${gpsLocation.lng.toFixed(4)}° E`}
                                        {gpsAccuracy ? ` (±${gpsAccuracy}m)` : ''}
                                    </div>
                                    {detectedStreet && (
                                        <div style={{ fontSize: '0.75rem', color: 'rgba(255, 251, 243, 0.65)', marginTop: '2px' }}>
                                            Detected Area: {detectedStreet}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => fetchLiveLocation(true)}
                                disabled={isLocating}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    backgroundColor: 'rgba(255, 251, 243, 0.08)',
                                    border: '1px solid rgba(212, 175, 55, 0.3)',
                                    borderRadius: '8px',
                                    padding: '6px 12px',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    color: '#FFFBF3',
                                    cursor: 'pointer',
                                }}
                            >
                                <Crosshair size={13} style={isLocating ? { animation: 'spin 1s linear infinite' } : {}} />
                                {isLocating ? 'Locating...' : 'Refresh GPS'}
                            </button>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={formSubmitting}
                            style={{
                                minHeight: '52px',
                                background: 'linear-gradient(135deg, #C97B2A, #E8963A)',
                                color: '#FFFFFF',
                                border: 'none',
                                borderRadius: '12px',
                                fontSize: '1rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '10px',
                                boxShadow: '0 6px 24px rgba(201, 123, 42, 0.45)',
                                transition: 'all 0.2s',
                            }}
                        >
                            <CheckCircle size={18} />
                            <span>{formSubmitting ? 'Recording Collection...' : 'Record Collection & Issue Receipt'}</span>
                        </button>
                    </form>

                    {/* Fullscreen QR Modal for Easy Donor Scanning */}
                    {isQrExpanded && (
                        <div
                            style={{
                                position: 'fixed',
                                inset: 0,
                                zIndex: 9999,
                                backgroundColor: 'rgba(0, 0, 0, 0.92)',
                                backdropFilter: 'blur(8px)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '20px',
                            }}
                            onClick={() => setIsQrExpanded(false)}
                        >
                            <div
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                    backgroundColor: '#1A0A04',
                                    border: '2px solid #D4AF37',
                                    borderRadius: '24px',
                                    padding: '28px',
                                    maxWidth: '380px',
                                    width: '100%',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    textAlign: 'center',
                                    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.85)',
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '16px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <QrCode size={20} color="#D4AF37" />
                                        <span style={{ fontSize: '1rem', fontWeight: 800, color: '#FFFBF3', fontFamily: "'Playfair Display', serif" }}>
                                            Scan & Pay Chanda
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setIsQrExpanded(false)}
                                        style={{
                                            background: 'transparent',
                                            border: 'none',
                                            color: 'rgba(212, 175, 55, 0.8)',
                                            cursor: 'pointer',
                                            padding: '4px',
                                        }}
                                    >
                                        <X size={20} />
                                    </button>
                                </div>

                                <div style={{
                                    backgroundColor: '#FFFFFF',
                                    borderRadius: '16px',
                                    padding: '12px',
                                    border: '3px solid #D4AF37',
                                    boxShadow: '0 8px 30px rgba(212, 175, 55, 0.25)',
                                    marginBottom: '16px',
                                    position: 'relative',
                                }}>
                                    <img
                                        src={qrCodeImageUrl}
                                        alt="Club Official UPI QR Code"
                                        style={{ width: '240px', height: '240px', display: 'block' }}
                                    />
                                    {/* Central Emblem */}
                                    <div style={{
                                        position: 'absolute',
                                        top: '50%',
                                        left: '50%',
                                        transform: 'translate(-50%, -50%)',
                                        width: '36px',
                                        height: '36px',
                                        borderRadius: '50%',
                                        backgroundColor: '#1A0A04',
                                        border: '2px solid #D4AF37',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '16px',
                                    }}>
                                        🌸
                                    </div>
                                </div>

                                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#D4AF37', fontFamily: "'Playfair Display', serif", marginBottom: '4px' }}>
                                    {formAmount && Number(formAmount) > 0 ? `₹${Number(formAmount).toLocaleString('en-IN')}` : 'Durga Puja Sharodotsav'}
                                </div>
                                <div style={{ fontSize: '0.8rem', color: 'rgba(255, 251, 243, 0.7)', marginBottom: '12px' }}>
                                    {CLUB_PAYEE_NAME}
                                </div>

                                <div style={{
                                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                                    border: '1px solid rgba(212, 175, 55, 0.3)',
                                    borderRadius: '10px',
                                    padding: '8px 14px',
                                    fontSize: '0.825rem',
                                    color: '#F5E090',
                                    fontWeight: 700,
                                    width: '100%',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    marginBottom: '16px',
                                }}>
                                    <span>{CLUB_UPI_VPA}</span>
                                    <button
                                        type="button"
                                        onClick={handleCopyUpi}
                                        style={{
                                            background: 'transparent',
                                            border: 'none',
                                            color: copiedUpi ? '#34D399' : '#D4AF37',
                                            cursor: 'pointer',
                                            fontWeight: 700,
                                            fontSize: '0.75rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                        }}
                                    >
                                        {copiedUpi ? <Check size={13} /> : <Copy size={13} />}
                                        {copiedUpi ? 'Copied' : 'Copy'}
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setIsQrExpanded(false)}
                                    style={{
                                        width: '100%',
                                        padding: '12px',
                                        borderRadius: '10px',
                                        backgroundColor: 'rgba(212, 175, 55, 0.2)',
                                        border: '1px solid #D4AF37',
                                        color: '#FFFBF3',
                                        fontWeight: 700,
                                        fontSize: '0.9rem',
                                        cursor: 'pointer',
                                    }}
                                >
                                    Done / Back to Form
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Tab 2 Content: Quick Chat Parsing Mode */}
            {activeTab === 'chat' && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '0 0 20px 20px',
                        padding: '28px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    <div style={{ marginBottom: '18px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <Sparkles size={18} color="#E8963A" />
                            <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.25rem', fontWeight: 800, color: '#FFFBF3' }}>
                                Field Voice / Natural Language Parser
                            </h3>
                        </div>
                        <p style={{ margin: 0, fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.6)' }}>
                            Type or speak field collection notes in English or Bengali. CollectiQ automatically parses the donor name, amount, and payment mode with zero latency.
                        </p>
                    </div>

                    {/* Quick Test Chips */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', alignSelf: 'center' }}>Try sample:</span>
                        {sampleChips.map((chip, i) => (
                            <button
                                key={i}
                                type="button"
                                onClick={() => {
                                    setChatInput(chip);
                                    handleParseChat(chip);
                                }}
                                style={{
                                    backgroundColor: 'rgba(255, 251, 243, 0.04)',
                                    border: '1px solid rgba(212, 175, 55, 0.25)',
                                    borderRadius: '16px',
                                    padding: '6px 12px',
                                    fontSize: '0.75rem',
                                    color: '#F5E090',
                                    cursor: 'pointer',
                                }}
                            >
                                "{chip}"
                            </button>
                        ))}
                    </div>

                    {/* Chat Text Input Container */}
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <input
                            type="text"
                            placeholder="e.g. Anindita Roy 500 cash or Rahul Sharma paid 12000 through UPI"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleParseChat();
                            }}
                            style={{
                                flex: 1,
                                minHeight: '50px',
                                padding: '12px 18px',
                                fontSize: '0.95rem',
                                border: '1.5px solid rgba(212, 175, 55, 0.35)',
                                borderRadius: '10px',
                                backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                color: '#FFFBF3',
                                outline: 'none',
                            }}
                        />
                        <button
                            type="button"
                            disabled={parsingChat || !chatInput.trim()}
                            onClick={() => handleParseChat()}
                            style={{
                                padding: '0 24px',
                                minHeight: '50px',
                                background: 'linear-gradient(135deg, #C97B2A, #E8963A)',
                                color: '#FFFFFF',
                                border: 'none',
                                borderRadius: '10px',
                                fontWeight: 800,
                                fontSize: '0.9rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                boxShadow: '0 4px 16px rgba(201,123,42,0.4)',
                            }}
                        >
                            <Send size={16} />
                            <span>{parsingChat ? 'Parsing...' : 'Parse'}</span>
                        </button>
                    </div>

                    <div style={{ marginTop: '14px', fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.6)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <ShieldCheck size={15} color="#34D399" />
                        <span>Database Safety Guarantee: Direct database commits are strictly blocked until verified on screen.</span>
                    </div>
                </div>
            )}

            {/* Tab 3 Content: Smart Route Planning */}
            {activeTab === 'route' && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '0 0 20px 20px',
                        padding: '28px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '20px' }}>
                        <div>
                            <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.3rem', fontWeight: 800, color: '#FFFBF3' }}>
                                Today's Optimized Walking Route
                            </h3>
                            <p style={{ margin: '3px 0 0', fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.6)' }}>
                                Nearest-neighbor door sequence prioritizing high pledge amounts near your GPS location.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={loadRoutePlan}
                            disabled={loadingRoute}
                            style={{
                                padding: '8px 16px',
                                minHeight: '40px',
                                backgroundColor: 'rgba(212, 175, 55, 0.15)',
                                border: '1px solid rgba(212, 175, 55, 0.35)',
                                borderRadius: '10px',
                                color: '#F5E090',
                                fontWeight: 700,
                                fontSize: '0.825rem',
                                cursor: 'pointer',
                            }}
                        >
                            {loadingRoute ? 'Optimizing...' : '↻ Recalculate Route'}
                        </button>
                    </div>

                    {/* Route Metric Summary */}
                    {routePlan && (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                                gap: '12px',
                                padding: '16px',
                                backgroundColor: 'rgba(255, 251, 243, 0.03)',
                                border: '1px solid rgba(212, 175, 55, 0.15)',
                                borderRadius: '14px',
                                marginBottom: '24px',
                            }}
                        >
                            <div>
                                <span style={{ fontSize: '0.75rem', color: 'rgba(212,175,55,0.6)' }}>Total Stops:</span>
                                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#FFFBF3', fontFamily: "'Playfair Display', serif" }}>
                                    {routePlan.stops_count || 4} Stops
                                </div>
                            </div>
                            <div>
                                <span style={{ fontSize: '0.75rem', color: 'rgba(212,175,55,0.6)' }}>Total Distance:</span>
                                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#FFFBF3', fontFamily: "'Playfair Display', serif" }}>
                                    ~{routePlan.total_distance_km || '1.8'} km
                                </div>
                            </div>
                            <div>
                                <span style={{ fontSize: '0.75rem', color: 'rgba(212,175,55,0.6)' }}>Estimated Time:</span>
                                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#FFFBF3', fontFamily: "'Playfair Display', serif" }}>
                                    ~{routePlan.estimated_time_minutes || '55'} mins
                                </div>
                            </div>
                            <div>
                                <span style={{ fontSize: '0.75rem', color: 'rgba(212,175,55,0.6)' }}>Expected Collection:</span>
                                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#34D399', fontFamily: "'Playfair Display', serif" }}>
                                    {formatIndianCurrency(routePlan.total_expected_amount || 9000)}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Ordered Route Stops */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {(routePlan?.stops || []).map((stop, index) => (
                            <div
                                key={stop.house_id || index}
                                style={{
                                    border: '1px solid rgba(212, 175, 55, 0.18)',
                                    borderRadius: '14px',
                                    padding: '18px 20px',
                                    backgroundColor: index === 0 ? 'rgba(212, 175, 55, 0.08)' : 'rgba(255, 251, 243, 0.02)',
                                    borderLeft: `5px solid ${index === 0 ? '#D4AF37' : 'rgba(212, 175, 55, 0.3)'}`,
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <div
                                            style={{
                                                width: '36px',
                                                height: '36px',
                                                borderRadius: '50%',
                                                backgroundColor: index === 0 ? '#D4AF37' : 'rgba(255, 255, 255, 0.1)',
                                                color: index === 0 ? '#1A0A04' : '#FFFBF3',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontWeight: 800,
                                                fontSize: '0.9rem',
                                            }}
                                        >
                                            {index + 1}
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: 800, fontSize: '1rem', color: '#FFFBF3' }}>
                                                {stop.donor_name}
                                            </div>
                                            <div style={{ fontSize: '0.8rem', color: 'rgba(212, 175, 55, 0.6)', marginTop: '2px' }}>
                                                {stop.address}
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#D4AF37', fontFamily: "'Playfair Display', serif", fontVariantNumeric: 'tabular-nums' }}>
                                            {formatIndianCurrency(stop.pending_amount || stop.expected_amount)}
                                        </div>
                                        {stop.ai_predicted_target && (
                                            <div style={{ fontSize: '0.75rem', color: '#7BA3D9', fontWeight: 700 }}>
                                                Target: {formatIndianCurrency(stop.ai_predicted_target)}
                                            </div>
                                        )}
                                        <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.5)' }}>
                                            ~{stop.distance_from_previous_meters ? `${stop.distance_from_previous_meters}m away` : 'Next stop'}
                                        </div>
                                    </div>
                                </div>

                                {/* Stop Actions */}
                                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                                    <a
                                        href={stop.nav_url || `https://www.google.com/maps/dir/?api=1&destination=${stop.latitude},${stop.longitude}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{
                                            flex: 1,
                                            minHeight: '42px',
                                            backgroundColor: 'rgba(212, 175, 55, 0.15)',
                                            border: '1px solid rgba(212, 175, 55, 0.35)',
                                            color: '#F5E090',
                                            borderRadius: '8px',
                                            fontSize: '0.85rem',
                                            fontWeight: 700,
                                            textDecoration: 'none',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px',
                                        }}
                                    >
                                        <Navigation size={15} /> Navigate
                                    </a>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFormDonorName(stop.donor_name);
                                            setFormAmount(String(stop.ai_predicted_target || stop.pending_amount || stop.expected_amount || 1000));
                                            setFormAddress(stop.address);
                                            setActiveTab('form');
                                        }}
                                        style={{
                                            flex: 1,
                                            minHeight: '42px',
                                            background: 'linear-gradient(135deg, #C97B2A, #E8963A)',
                                            border: 'none',
                                            color: '#FFFFFF',
                                            borderRadius: '8px',
                                            fontSize: '0.85rem',
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        Record Collection
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Tab 4 Content: Scheduled Donor Appointments / Visits */}
            {activeTab === 'visits' && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '0 0 20px 20px',
                        padding: '28px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                        <div>
                            <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.3rem', fontWeight: 800, color: '#FFFBF3' }}>
                                Today's Scheduled Visits
                            </h3>
                            <p style={{ margin: '3px 0 0', fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.6)' }}>
                                Appointments scheduled for today's collection rounds.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={loadVisits}
                            disabled={loadingVisits}
                            style={{
                                padding: '8px 16px',
                                minHeight: '38px',
                                backgroundColor: 'rgba(212, 175, 55, 0.15)',
                                border: '1px solid rgba(212, 175, 55, 0.35)',
                                borderRadius: '10px',
                                color: '#F5E090',
                                fontWeight: 700,
                                fontSize: '0.825rem',
                                cursor: 'pointer',
                            }}
                        >
                            {loadingVisits ? 'Refreshing...' : '↻ Refresh'}
                        </button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {visits.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '40px 16px', color: 'rgba(212, 175, 55, 0.6)' }}>
                                <CalendarDays size={36} style={{ margin: '0 auto 12px', opacity: 0.5, color: '#D4AF37' }} />
                                <p style={{ margin: 0, fontWeight: 700, fontSize: '1rem', color: '#FFFBF3' }}>No visits scheduled for today.</p>
                                <span style={{ fontSize: '0.825rem' }}>Schedule follow-ups when donors request a later visit.</span>
                            </div>
                        ) : (
                            visits.map((v) => (
                                <div
                                    key={v.id}
                                    style={{
                                        border: '1px solid rgba(212, 175, 55, 0.18)',
                                        borderRadius: '14px',
                                        padding: '18px 20px',
                                        backgroundColor: v.status === 'COMPLETED' ? 'rgba(45, 138, 88, 0.08)' : 'rgba(255, 251, 243, 0.02)',
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                                        <div>
                                            <div style={{ fontWeight: 800, fontSize: '1rem', color: '#FFFBF3' }}>
                                                {v.donor?.full_name || 'Household Representative'}
                                            </div>
                                            <div style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.6)', marginTop: '2px' }}>
                                                ⏰ Scheduled: {new Date(v.scheduled_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                            {v.house?.address_line && (
                                                <div style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.7)', marginTop: '2px' }}>
                                                    🏠 {v.house.address_line}
                                                </div>
                                            )}
                                            {v.notes && (
                                                <div style={{ fontSize: '0.825rem', color: '#E8963A', marginTop: '4px', fontStyle: 'italic' }}>
                                                    Note: {v.notes}
                                                </div>
                                            )}
                                        </div>

                                        <div>
                                            <span
                                                style={{
                                                    padding: '4px 10px',
                                                    borderRadius: '8px',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 800,
                                                    backgroundColor: v.status === 'COMPLETED' ? 'rgba(45, 138, 88, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                                    color: v.status === 'COMPLETED' ? '#34D399' : '#F59E0B',
                                                    border: `1px solid ${v.status === 'COMPLETED' ? 'rgba(45, 138, 88, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
                                                }}
                                            >
                                                {v.status}
                                            </span>
                                        </div>
                                    </div>

                                    {v.status !== 'COMPLETED' && (
                                        <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setFormDonorName(v.donor?.full_name || '');
                                                    setFormAddress(v.house?.address_line || formAddress);
                                                    setActiveTab('form');
                                                }}
                                                style={{
                                                    flex: 1,
                                                    minHeight: '40px',
                                                    background: 'linear-gradient(135deg, #C97B2A, #E8963A)',
                                                    color: '#FFFFFF',
                                                    border: 'none',
                                                    borderRadius: '8px',
                                                    fontSize: '0.85rem',
                                                    fontWeight: 700,
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                Record Collection
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleCompleteVisit(v.id)}
                                                style={{
                                                    minHeight: '40px',
                                                    padding: '0 18px',
                                                    backgroundColor: 'rgba(255, 251, 243, 0.05)',
                                                    border: '1px solid rgba(212, 175, 55, 0.3)',
                                                    borderRadius: '8px',
                                                    color: '#FFFBF3',
                                                    fontSize: '0.85rem',
                                                    fontWeight: 700,
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                Mark Done
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {/* Tab 5 Content: Field Priority Map Canvas */}
            {activeTab === 'map' && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '0 0 20px 20px',
                        padding: '24px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    <CollectorMap
                        collectorLocation={gpsLocation}
                        targets={mapTargets}
                        nextStop={nextStopData}
                        onRefresh={loadPriorityMap}
                        loading={mapLoading}
                    />
                </div>
            )}

            {/* High-Contrast Confirmation Interceptor Modal */}
            {interceptorOpen && tentativeEntry && (
                <div
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(10, 4, 2, 0.85)',
                        backdropFilter: 'blur(12px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999,
                        padding: '20px',
                    }}
                >
                    <div
                        style={{
                            backgroundColor: '#1A0A04',
                            width: '100%',
                            maxWidth: '460px',
                            borderRadius: '24px',
                            border: '1.5px solid rgba(212, 175, 55, 0.35)',
                            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.7)',
                            overflow: 'hidden',
                        }}
                    >
                        {/* Modal Header */}
                        <div
                            style={{
                                background: 'linear-gradient(135deg, rgba(201, 123, 42, 0.25) 0%, rgba(26, 10, 4, 0.95) 100%)',
                                borderBottom: '1px solid rgba(212, 175, 55, 0.25)',
                                padding: '16px 20px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <ShieldCheck size={20} color="#D4AF37" />
                                <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.15rem', fontWeight: 800, color: '#FFFBF3' }}>
                                    Confirm Collection Entry
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setInterceptorOpen(false)}
                                style={{ background: 'transparent', border: 'none', color: 'rgba(212, 175, 55, 0.6)', cursor: 'pointer', fontSize: '18px' }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div style={{ padding: '24px' }}>
                            <p style={{ margin: '0 0 16px', fontSize: '0.8rem', color: 'rgba(212, 175, 55, 0.6)' }}>
                                Parsed from: <em>"{tentativeEntry.raw_text}"</em>
                            </p>

                            <div
                                style={{
                                    backgroundColor: 'rgba(255, 251, 243, 0.03)',
                                    border: '1px solid rgba(212, 175, 55, 0.2)',
                                    borderRadius: '14px',
                                    padding: '16px',
                                    marginBottom: '20px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '12px',
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.7)' }}>Donor Name:</span>
                                    <strong style={{ fontSize: '1rem', color: '#FFFBF3' }}>{tentativeEntry.donor_name}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.7)' }}>Amount:</span>
                                    <strong style={{ fontSize: '1.25rem', color: '#D4AF37', fontFamily: "'Playfair Display', serif", fontWeight: 800 }}>
                                        {formatIndianCurrency(tentativeEntry.amount)}
                                    </strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.7)' }}>Payment Mode:</span>
                                    <span
                                        style={{
                                            fontWeight: 700,
                                            fontSize: '0.75rem',
                                            backgroundColor: 'rgba(212, 175, 55, 0.12)',
                                            color: '#F5E090',
                                            padding: '2px 8px',
                                            borderRadius: '6px',
                                            border: '1px solid rgba(212, 175, 55, 0.25)',
                                        }}
                                    >
                                        {tentativeEntry.payment_mode || 'None / Pending'}
                                    </span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.7)' }}>Status:</span>
                                    <span
                                        style={{
                                            fontWeight: 800,
                                            fontSize: '0.75rem',
                                            backgroundColor: tentativeEntry.payment_status === 'PAID' ? 'rgba(45, 138, 88, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                            color: tentativeEntry.payment_status === 'PAID' ? '#34D399' : '#F59E0B',
                                            padding: '2px 8px',
                                            borderRadius: '6px',
                                            border: `1px solid ${tentativeEntry.payment_status === 'PAID' ? 'rgba(45, 138, 88, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
                                        }}
                                    >
                                        {tentativeEntry.payment_status}
                                    </span>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div style={{ display: 'flex', gap: '10px' }}>
                                <button
                                    type="button"
                                    onClick={handleEditTentative}
                                    style={{
                                        flex: 1,
                                        minHeight: '48px',
                                        backgroundColor: 'rgba(255, 251, 243, 0.05)',
                                        color: '#FFFBF3',
                                        border: '1px solid rgba(212, 175, 55, 0.25)',
                                        borderRadius: '12px',
                                        fontWeight: 700,
                                        fontSize: '0.875rem',
                                        cursor: 'pointer',
                                    }}
                                >
                                    Edit Details
                                </button>
                                <button
                                    type="button"
                                    disabled={confirmSubmitting}
                                    onClick={handleConfirmTentative}
                                    style={{
                                        flex: 2,
                                        minHeight: '48px',
                                        background: 'linear-gradient(135deg, #1E5C3A, #2D8A58)',
                                        color: '#FFFFFF',
                                        border: 'none',
                                        borderRadius: '12px',
                                        fontWeight: 800,
                                        fontSize: '0.925rem',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px',
                                        boxShadow: '0 4px 16px rgba(30, 92, 58, 0.4)',
                                    }}
                                >
                                    <CheckCircle size={18} />
                                    <span>{confirmSubmitting ? 'Saving...' : 'Confirm & Issue Receipt'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Instant Digital Receipt Modal */}
            <ReceiptModal
                isOpen={isReceiptOpen}
                onClose={() => setIsReceiptOpen(false)}
                receipt={receiptData}
                receiptNumber={receiptData?.receipt_number}
                donorName={receiptData?.donor_name}
                donorPhone={receiptData?.donor_phone}
                amount={receiptData?.amount}
                paymentMode={receiptData?.payment_mode}
                paymentStatus={receiptData?.payment_status}
                collectorName={receiptData?.collector_name || collectorName}
                campaignName={receiptData?.campaign_name || selectedCampaign?.name}
            />
        </div>
    );
}
