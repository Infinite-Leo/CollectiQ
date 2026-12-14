import { Outlet } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Sidebar from '../components/ui/Sidebar';
import Header from '../components/ui/Header';
import RoleAiAssistant from '../components/RoleAiAssistant';

// Ambient floating particles — same system as LandingPage
function AmbientParticles() {
    const [particles] = useState(() =>
        Array.from({ length: 18 }, (_, i) => ({
            id: i,
            x: Math.random() * 100,
            size: 2 + Math.random() * 4,
            delay: Math.random() * 10,
            duration: 9 + Math.random() * 9,
            opacity: 0.12 + Math.random() * 0.2,
            drift: (Math.random() - 0.5) * 50,
        }))
    );
    return (
        <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0, overflow: 'hidden' }}>
            {particles.map(p => (
                <div
                    key={p.id}
                    style={{
                        position: 'absolute',
                        bottom: '-10px',
                        left: `${p.x}%`,
                        width: `${p.size}px`,
                        height: `${p.size}px`,
                        borderRadius: '50%',
                        background: 'radial-gradient(circle, #E8963A, #D4AF37)',
                        opacity: p.opacity,
                        animation: `appParticleFloat ${p.duration}s ${p.delay}s ease-in-out infinite`,
                        '--drift': `${p.drift}px`,
                    }}
                />
            ))}
            {/* Subtle corner glows */}
            <div style={{ position:'absolute', top:0, right:0, width:'400px', height:'400px', borderRadius:'50%', background:'radial-gradient(circle, rgba(201,123,42,0.06) 0%, transparent 70%)', pointerEvents:'none' }} />
            <div style={{ position:'absolute', bottom:0, left:0, width:'300px', height:'300px', borderRadius:'50%', background:'radial-gradient(circle, rgba(212,175,55,0.04) 0%, transparent 70%)', pointerEvents:'none' }} />
        </div>
    );
}

export default function Layout() {
    return (
        <div className="app-layout">
            <AmbientParticles />
            <Sidebar />
            <div className="main-content" style={{ position: 'relative', zIndex: 1 }}>
                <Header />
                <main className="page-body">
                    <Outlet />
                </main>
            </div>
            <RoleAiAssistant />
        </div>
    );
}
