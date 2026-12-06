import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, CheckCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import { formatIndianCurrency } from '../utils/indianNumberFormat';

const IS = { width:'100%', minHeight:'48px', padding:'10px 14px', fontSize:'0.9375rem', borderRadius:'10px', border:'1.5px solid rgba(212,175,55,0.2)', background:'rgba(255,255,255,0.04)', color:'#F2E4CF', fontFamily:'Sora,sans-serif', outline:'none', transition:'border-color 0.15s', boxSizing:'border-box' };
const LS = { display:'block', fontSize:'0.75rem', fontWeight:700, marginBottom:'6px', color:'rgba(212,175,55,0.65)', letterSpacing:'0.04em', textTransform:'uppercase' };
const CS = { background:'rgba(22,10,4,0.92)', border:'1px solid rgba(212,175,55,0.18)', borderTop:'3px solid #C97B2A', borderRadius:'16px', padding:'32px', boxShadow:'0 12px 40px rgba(0,0,0,0.5)' };
const PB = { minHeight:'48px', padding:'12px 24px', background:'linear-gradient(135deg,#C97B2A,#D4AF37)', color:'#fff', border:'none', borderRadius:'10px', fontWeight:800, fontSize:'0.9375rem', cursor:'pointer', display:'flex', alignItems:'center', gap:'8px', boxShadow:'0 4px 18px rgba(201,123,42,0.4)', fontFamily:'Sora,sans-serif' };
const GB = { minHeight:'48px', padding:'8px 16px', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(212,175,55,0.2)', borderRadius:'10px', fontWeight:700, fontSize:'0.875rem', cursor:'pointer', color:'rgba(212,175,55,0.7)', display:'flex', alignItems:'center', gap:'6px', fontFamily:'Sora,sans-serif' };

export default function Onboarding() {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [orgName, setOrgName] = useState('Ballygunge Cultural Association');
    const [city, setCity] = useState('Kolkata, West Bengal');
    const [establishedYear, setEstablishedYear] = useState('1972');
    const [campaignName, setCampaignName] = useState('Durga Puja 2026');
    const [targetAmount, setTargetAmount] = useState('700000');
    const [startDate, setStartDate] = useState('2026-09-01');
    const [endDate, setEndDate] = useState('2026-10-25');

    const handleFinish = () => {
        localStorage.setItem('collectiq_org_name', orgName);
        localStorage.setItem('collectiq_active_campaign', campaignName);
        localStorage.setItem('collectiq_target_amount', targetAmount);
        navigate('/dashboard');
    };

    const STEPS = [{ s:1, label:'Committee' }, { s:2, label:'Campaign' }, { s:3, label:'Get Started' }];

    return (
        <div style={{ minHeight:'100vh', background:'radial-gradient(ellipse at 20% 20%,rgba(201,123,42,0.1) 0%,transparent 50%),radial-gradient(ellipse at 80% 80%,rgba(212,175,55,0.07) 0%,transparent 50%),#0F0906', display:'flex', alignItems:'center', justifyContent:'center', padding:'40px 20px', fontFamily:'Sora,sans-serif' }}>
        <div style={{ width:'100%', maxWidth:'680px' }}>
            {/* Brand */}
            <div style={{ textAlign:'center', marginBottom:'36px' }}>
                <div style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', width:'64px', height:'64px', borderRadius:'18px', background:'linear-gradient(135deg,#C97B2A,#D4AF37)', color:'#fff', marginBottom:'16px', boxShadow:'0 8px 28px rgba(201,123,42,0.45)' }}>
                    <Sparkles size={30} />
                </div>
                <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:800, color:'#D4AF37', margin:'0 0 8px', letterSpacing:'-0.02em' }}>Welcome to CollectiQ</h1>
                <p style={{ fontSize:'0.9375rem', color:'rgba(251,245,230,0.5)', margin:0 }}>Set up your puja committee and festival campaign in 2 minutes</p>
            </div>

            {/* Steps */}
            <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:'4px', marginBottom:'28px' }}>
                {STEPS.map((item, idx) => (
                    <div key={item.s} style={{ display:'flex', alignItems:'center', gap:'4px' }}>
                        <div style={{ display:'flex', alignItems:'center', gap:'8px' }}>
                            <div style={{ width:'28px', height:'28px', borderRadius:'50%', background: step>item.s?'linear-gradient(135deg,#2D8A58,#4BD688)':step===item.s?'linear-gradient(135deg,#C97B2A,#D4AF37)':'rgba(255,255,255,0.06)', border:step>=item.s?'none':'1px solid rgba(212,175,55,0.2)', color:step>=item.s?'#fff':'rgba(212,175,55,0.4)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.75rem', fontWeight:800, flexShrink:0, boxShadow:step===item.s?'0 4px 14px rgba(201,123,42,0.35)':'none' }}>
                                {step>item.s?<CheckCircle size={13}/>:item.s}
                            </div>
                            <span style={{ fontWeight:700, fontSize:'0.8125rem', color:step>=item.s?'#D4AF37':'rgba(212,175,55,0.35)' }}>{item.label}</span>
                        </div>
                        {idx < STEPS.length-1 && <div style={{ width:'32px', height:'1px', background:step>item.s?'rgba(212,175,55,0.45)':'rgba(212,175,55,0.12)', margin:'0 4px' }} />}
                    </div>
                ))}
            </div>

            {/* STEP 1 */}
            {step === 1 && (
                <div style={CS}>
                    <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.375rem', fontWeight:800, color:'#F2E4CF', margin:'0 0 6px' }}>Step 1 â€” Committee Details</h2>
                    <p style={{ fontSize:'0.8125rem', color:'rgba(251,245,230,0.45)', margin:'0 0 24px', lineHeight:1.5 }}>This appears on donation receipts, WhatsApp messages, and reports.</p>
                    <div style={{ display:'flex', flexDirection:'column', gap:'18px' }}>
                        <div><label style={LS}>Club / Puja Samity Full Name *</label><input type="text" required value={orgName} onChange={e=>setOrgName(e.target.value)} placeholder="e.g. Ballygunge Cultural Association" style={IS} onFocus={e=>e.target.style.borderColor='#C97B2A'} onBlur={e=>e.target.style.borderColor='rgba(212,175,55,0.2)'} /></div>
                        <div><label style={LS}>Locality / City *</label><input type="text" required value={city} onChange={e=>setCity(e.target.value)} placeholder="e.g. Ballygunge, Kolkata" style={IS} onFocus={e=>e.target.style.borderColor='#C97B2A'} onBlur={e=>e.target.style.borderColor='rgba(212,175,55,0.2)'} /></div>
                        <div><label style={LS}>Established Year (Optional)</label><input type="text" value={establishedYear} onChange={e=>setEstablishedYear(e.target.value)} placeholder="e.g. 1972" style={IS} onFocus={e=>e.target.style.borderColor='#C97B2A'} onBlur={e=>e.target.style.borderColor='rgba(212,175,55,0.2)'} /></div>
                        <div style={{ display:'flex', justifyContent:'flex-end', marginTop:'8px' }}>
                            <button type="button" style={PB} onClick={()=>{ if(!orgName.trim()){alert('Please enter your club name');return;} setStep(2); }}><span>Next: Setup Campaign</span><ArrowRight size={16}/></button>
                        </div>
                    </div>
                </div>
            )}

            {/* STEP 2 */}
            {step === 2 && (
                <div style={CS}>
                    <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.375rem', fontWeight:800, color:'#F2E4CF', margin:'0 0 6px' }}>Step 2 â€” Festival Campaign</h2>
                    <p style={{ fontSize:'0.8125rem', color:'rgba(251,245,230,0.45)', margin:'0 0 24px', lineHeight:1.5 }}>Define target collection goals for your upcoming festival event.</p>
                    <div style={{ display:'flex', flexDirection:'column', gap:'18px' }}>
                        <div><label style={LS}>Campaign Name *</label><input type="text" required value={campaignName} onChange={e=>setCampaignName(e.target.value)} placeholder="e.g. Durga Puja 2026" style={IS} onFocus={e=>e.target.style.borderColor='#C97B2A'} onBlur={e=>e.target.style.borderColor='rgba(212,175,55,0.2)'} /></div>
                        <div>
                            <label style={LS}>Target Collection Goal (â‚¹) *</label>
                            <input type="number" required min="1000" step="1000" value={targetAmount} onChange={e=>setTargetAmount(e.target.value)} placeholder="e.g. 700000" style={{...IS,fontWeight:700}} onFocus={e=>e.target.style.borderColor='#C97B2A'} onBlur={e=>e.target.style.borderColor='rgba(212,175,55,0.2)'} />
                            <span style={{ fontSize:'0.75rem', color:'#D4AF37', fontWeight:700, marginTop:'6px', display:'block' }}>Target: {formatIndianCurrency(Number(targetAmount)||0)}</span>
                        </div>
                        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px' }}>
                            <div><label style={LS}>Start Date</label><input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} style={{...IS,colorScheme:'dark'}} /></div>
                            <div><label style={LS}>End Date</label><input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)} style={{...IS,colorScheme:'dark'}} /></div>
                        </div>
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:'8px' }}>
                            <button type="button" style={GB} onClick={()=>setStep(1)}><ArrowLeft size={16}/><span>Back</span></button>
                            <button type="button" style={PB} onClick={()=>setStep(3)}><span>Next: Choose Start</span><ArrowRight size={16}/></button>
                        </div>
                    </div>
                </div>
            )}

            {/* STEP 3 */}
            {step === 3 && (
                <div style={CS}>
                    <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.375rem', fontWeight:800, color:'#F2E4CF', margin:'0 0 6px' }}>Step 3 â€” How Would You Like to Start?</h2>
                    <p style={{ fontSize:'0.8125rem', color:'rgba(251,245,230,0.45)', margin:'0 0 24px', lineHeight:1.5 }}>Import previous donor records or begin with an empty ledger.</p>
                    <div style={{ display:'flex', flexDirection:'column', gap:'14px', marginBottom:'28px' }}>
                        {[
                            { icon:'ðŸ“¥', title:'Import Existing Donors', desc:"Upload a CSV â€” we'll map your columns automatically", action: handleFinish },
                            { icon:'âœ¨', title:'Start Fresh (Empty Ledger)', desc:'Begin collecting donations immediately without any prior data', action: handleFinish },
                        ].map(opt => (
                            <button key={opt.title} type="button" onClick={opt.action} style={{ background:'rgba(255,255,255,0.03)', border:'1.5px solid rgba(212,175,55,0.18)', borderRadius:'12px', padding:'18px 20px', display:'flex', alignItems:'center', gap:'16px', cursor:'pointer', textAlign:'left', transition:'all 0.15s', width:'100%', fontFamily:'Sora,sans-serif' }}
                                onMouseEnter={e=>{e.currentTarget.style.borderColor='#C97B2A';e.currentTarget.style.background='rgba(201,123,42,0.08)';}}
                                onMouseLeave={e=>{e.currentTarget.style.borderColor='rgba(212,175,55,0.18)';e.currentTarget.style.background='rgba(255,255,255,0.03)';}}>
                                <div style={{ fontSize:'2rem', flexShrink:0 }}>{opt.icon}</div>
                                <div>
                                    <div style={{ fontWeight:700, color:'#F2E4CF', fontSize:'0.9375rem', marginBottom:'4px' }}>{opt.title}</div>
                                    <div style={{ fontSize:'0.8125rem', color:'rgba(251,245,230,0.45)', lineHeight:1.4 }}>{opt.desc}</div>
                                </div>
                                <ArrowRight size={18} style={{ marginLeft:'auto', color:'rgba(212,175,55,0.4)', flexShrink:0 }} />
                            </button>
                        ))}
                    </div>
                    <button type="button" style={GB} onClick={()=>setStep(2)}><ArrowLeft size={16}/><span>Back</span></button>
                </div>
            )}
        </div>
        </div>
    );
}

