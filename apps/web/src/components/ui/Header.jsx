import { useState, useRef, useEffect } from 'react';
import { Bell, Search, ChevronDown, User, Settings, LogOut, ShieldAlert, AlertTriangle, Globe } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import RoleSwitcher from '../RoleSwitcher';

const notifications = [
    { id: 1, title: 'New Fraud Flag', desc: 'GPS anomaly detected for Ravi Kumar', time: '2 min ago', type: 'warning' },
    { id: 2, title: 'Collection Goal Reached', desc: 'Zone A has reached 80% collection target', time: '15 min ago', type: 'success' },
    { id: 3, title: 'Duplicate Entry', desc: 'Possible duplicate: Rajesh Banerjee ₹5,000', time: '1 hr ago', type: 'info' },
    { id: 4, title: 'Due Payment Reminder', desc: '3 donations marked as Due over 48hrs', time: '3 hrs ago', type: 'warning' },
];

export default function Header() {
    const [showNotifications, setShowNotifications] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const notifRef = useRef(null);
    const userRef = useRef(null);
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { lang, setLang, languages, activeFestival, setActiveFestival, festivals, t } = useI18n();

    const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
    const displayRole = user?.app_metadata?.role || 'Member';
    const initials = displayName.charAt(0).toUpperCase();

    // Close dropdowns on outside click
    useEffect(() => {
        function handleClick(e) {
            if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifications(false);
            if (userRef.current && !userRef.current.contains(e.target)) setShowUserMenu(false);
        }
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    const handleSearch = (e) => {
        if (e.key === 'Enter' && searchValue.trim()) {
            if (displayRole === 'collector') {
                navigate(`/collector`);
            } else {
                navigate(`/donations?q=${encodeURIComponent(searchValue.trim())}`);
            }
            setSearchValue('');
        }
    };

    return (
        <header className="page-header">
            <div className="page-header-left">
                <h1>Community Festival Hub</h1>
                <div className="event-badge" style={{ gap: '6px' }}>
                    <span className="event-badge-dot" />
                    <select
                        value={activeFestival}
                        onChange={(e) => setActiveFestival(e.target.value)}
                        title={t('festival_label')}
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'inherit',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            cursor: 'pointer',
                            outline: 'none',
                        }}
                    >
                        {festivals.map((f) => (
                            <option key={f} value={f} style={{ backgroundColor: '#1A0A04', color: '#FFFBF3' }}>
                                {f}
                            </option>
                        ))}
                    </select>
                </div>
                <div style={{
                    padding: '3px 10px',
                    borderRadius: '6px',
                    fontSize: '0.6875rem',
                    fontWeight: 800,
                    backgroundColor: displayRole === 'collector'
                        ? 'rgba(139, 92, 246, 0.15)'
                        : displayRole === 'cashier'
                            ? 'rgba(16, 185, 129, 0.12)'
                            : 'rgba(212, 175, 55, 0.14)',
                    color: displayRole === 'collector' ? '#A78BFA'
                        : displayRole === 'cashier' ? '#34D399'
                        : '#E8C85A',
                    border: `1px solid ${displayRole === 'collector' ? 'rgba(139,92,246,0.35)' : displayRole === 'cashier' ? 'rgba(16,185,129,0.3)' : 'rgba(212,175,55,0.3)'}`,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                }}>
                    {displayRole} Workspace
                </div>
            </div>

            <div className="page-header-right">
                {/* Pan-Indian Language Selector */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', backgroundColor: 'rgba(212, 175, 55, 0.08)', border: '1px solid rgba(212, 175, 55, 0.25)', borderRadius: '8px', padding: '4px 8px', height: '36px' }}>
                    <Globe size={14} color="#D4AF37" />
                    <select
                        value={lang}
                        onChange={(e) => setLang(e.target.value)}
                        aria-label="Select Indian Language"
                        data-no-translate="true"
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#FFFBF3',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            outline: 'none',
                        }}
                    >
                        {languages.map((l) => (
                            <option key={l.code} value={l.code} style={{ backgroundColor: '#1A0A04', color: '#FFFBF3' }}>
                                {l.nativeName} ({l.name})
                            </option>
                        ))}
                    </select>
                </div>

                {/* Search */}
                <div style={{ position: 'relative' }}>
                    <Search
                        size={16}
                        style={{
                            position: 'absolute',
                            left: '12px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            color: 'var(--text-muted)',
                        }}
                    />
                    <input
                        type="text"
                        placeholder={t('search_placeholder')}
                        className="form-input"
                        value={searchValue}
                        onChange={(e) => setSearchValue(e.target.value)}
                        onKeyDown={handleSearch}
                        style={{
                            paddingLeft: '36px',
                            paddingRight: '56px',
                            width: '260px',
                            height: '36px',
                            fontSize: '0.8125rem',
                        }}
                    />
                    <div className="search-hint">
                        <span className="kbd">⌘</span>
                        <span className="kbd">K</span>
                    </div>
                </div>

                {/* Notifications */}
                <div style={{ position: 'relative' }} ref={notifRef}>
                    <button
                        className="btn btn-ghost"
                        style={{ position: 'relative', height: '36px', width: '36px', padding: 0, justifyContent: 'center' }}
                        onClick={() => { setShowNotifications(!showNotifications); setShowUserMenu(false); }}
                    >
                        <Bell size={18} />
                        <span
                            style={{
                                position: 'absolute',
                                top: '5px',
                                right: '5px',
                                width: '7px',
                                height: '7px',
                                borderRadius: '50%',
                                background: '#C97B2A',
                                border: '2px solid var(--bg-page)',
                            }}
                        />
                    </button>

                    {showNotifications && (
                        <div className="dropdown-panel" style={{ width: '360px' }}>
                            <div className="dropdown-panel-header">
                                <h4>Notifications</h4>
                                <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                                    {notifications.length} new
                                </span>
                            </div>
                            <div className="dropdown-panel-body" style={{ padding: 'var(--space-2)' }}>
                                {notifications.map((n) => (
                                    <div key={n.id} className="notification-item" onClick={() => setShowNotifications(false)}>
                                        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                                            <div style={{ marginTop: '3px' }}>
                                                {n.type === 'warning'
                                                    ? <AlertTriangle size={14} color="#D4AF37" />
                                                    : n.type === 'success'
                                                        ? <ShieldAlert size={14} color="#1E5C3A" />
                                                        : <Bell size={14} color="#4A6FA5" />
                                                }
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div className="title">{n.title}</div>
                                                <div className="desc">{n.desc}</div>
                                                <div className="time">{n.time}</div>
                                            </div>
                                            <div className="notification-dot" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div style={{ padding: 'var(--space-3) var(--space-4)', borderTop: '1px solid var(--border-light)', textAlign: 'center' }}>
                                {user && (
                                    <Link
                                        to="/audit"
                                        style={{ fontSize: '0.75rem', fontWeight: 600, color: '#C97B2A' }}
                                        onClick={() => setShowNotifications(false)}
                                    >
                                        View all activity →
                                    </Link>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Quick Role Switcher */}
                <RoleSwitcher />

                {/* User Menu */}
                <div style={{ position: 'relative' }} ref={userRef}>
                    <button
                        className="btn btn-ghost"
                        style={{ gap: '6px', fontSize: '0.8125rem', height: '36px' }}
                        onClick={() => { setShowUserMenu(!showUserMenu); setShowNotifications(false); }}
                    >
                        <div
                            style={{
                                width: '28px',
                                height: '28px',
                                borderRadius: '50%',
                                background: 'linear-gradient(135deg, #C97B2A, #D4AF37)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'white',
                                fontWeight: 700,
                                fontSize: '0.875rem',
                                boxShadow: '0 2px 6px rgba(201, 123, 42, 0.25)',
                            }}
                        >
                            👨🏽‍💼
                        </div>
                        <ChevronDown size={14} style={{ transition: 'transform 0.2s', transform: showUserMenu ? 'rotate(180deg)' : 'rotate(0)', color: 'var(--text-muted)' }} />
                    </button>

                    {showUserMenu && (
                        <div className="dropdown-panel" style={{ width: '220px' }}>
                            <div style={{ padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--border-light)' }}>
                                <div style={{ fontWeight: 600, fontSize: '0.875rem', fontFamily: 'var(--font-heading)' }}>{displayName}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{displayRole}</div>
                            </div>
                            <div className="dropdown-panel-body">
                                <Link to="/settings" className="dropdown-item" onClick={() => setShowUserMenu(false)}>
                                    <User size={16} /> My Profile
                                </Link>
                                <Link to="/settings" className="dropdown-item" onClick={() => setShowUserMenu(false)}>
                                    <Settings size={16} /> Settings
                                </Link>
                                <div className="dropdown-divider" />
                                <button
                                    className="dropdown-item"
                                    style={{ width: '100%', border: 'none', background: 'none', cursor: 'pointer', color: '#8B1A1A' }}
                                    onClick={async () => { setShowUserMenu(false); await logout(); navigate('/login'); }}
                                >
                                    <LogOut size={16} /> Sign Out
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}
