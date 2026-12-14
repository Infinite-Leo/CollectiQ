import { supabaseAdmin } from '../config/supabase.js';
import { translateTexts } from './translationService.js';

const LANGUAGE_NAMES = {
    en: 'English',
    hi: 'Hindi (हिन्दी)',
    bn: 'Bengali (বাংলা)',
    mr: 'Marathi (मराठी)',
    ta: 'Tamil (தமிழ்)',
    te: 'Telugu (తెలుగు)',
    gu: 'Gujarati (ગુજરાતી)',
    kn: 'Kannada (ಕನ್ನಡ)',
    ml: 'Malayalam (മലയാളം)',
    pa: 'Punjabi (ਪੰਜਾਬੀ)',
    or: 'Odia (ଓଡ଼ିଆ)',
    as: 'Assamese (অসমীয়া)',
};

const LOCALIZED_GREETINGS = {
    en: 'Namaskar',
    hi: 'नमस्कार',
    bn: 'নমস্কার',
    mr: 'नमस्कार',
    ta: 'வணக்கம்',
    te: 'నమస్కారం',
    gu: 'નમસ્તે',
    kn: 'ನಮಸ್ಕಾರ',
    ml: 'നമസ്കാരം',
    pa: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ',
    or: 'ନମସ୍କାର',
    as: 'নমস্কাৰ',
};

let inMemoryInteractions = [];

const ROLE_CAPABILITIES = {
    president: {
        label: 'Club President',
        allowedIntents: ['GREETING_HELP', 'LOG_DONATION', 'QUERY_COLLECTIONS', 'QUERY_PENDING_RECOVERY', 'QUERY_FINANCE_BUDGET', 'QUERY_TEAM_ROUTES', 'QUERY_ANOMALIES', 'QUERY_ML_FORECAST', 'PUBLIC_EVENT_HELP'],
        quickPrompts: () => [
            'Show campaign target & emergency reserve surplus',
            'Any ML anomalies or lapsed VIP donors?',
            'Summarize zone-wise collections & active team',
        ],
    },
    secretary: {
        label: 'General Secretary',
        allowedIntents: ['GREETING_HELP', 'LOG_DONATION', 'QUERY_COLLECTIONS', 'QUERY_PENDING_RECOVERY', 'QUERY_TEAM_ROUTES', 'QUERY_ANOMALIES', 'QUERY_ML_FORECAST', 'PUBLIC_EVENT_HELP'],
        quickPrompts: () => [
            'Which zones have highest multi-year yield?',
            'Show active vs inactive collectors',
            'Predict peak day attendance & Prasad plates',
        ],
    },
    cashier: {
        label: 'Finance Cashier',
        allowedIntents: ['GREETING_HELP', 'QUERY_COLLECTIONS', 'QUERY_PENDING_RECOVERY', 'QUERY_FINANCE_BUDGET', 'QUERY_ANOMALIES', 'PUBLIC_EVENT_HELP'],
        quickPrompts: () => [
            'Show pending advance expenses & (+/-) balances',
            'List overdue pledges ready for WhatsApp',
            'What is our Emergency Reserve balance?',
        ],
    },
    collector: {
        label: 'Field Collector',
        allowedIntents: ['GREETING_HELP', 'LOG_DONATION', 'QUERY_PENDING_RECOVERY', 'QUERY_TEAM_ROUTES', 'PUBLIC_EVENT_HELP'],
        quickPrompts: () => [
            'Ramesh Ghosh paid ₹500 by UPI',
            'Anirban Sen promised ₹2000 due 2026-12-20',
            'Who should I visit next for recovery?',
        ],
    },
    auditor: {
        label: 'Compliance Auditor',
        allowedIntents: ['GREETING_HELP', 'QUERY_COLLECTIONS', 'QUERY_FINANCE_BUDGET', 'QUERY_ANOMALIES', 'QUERY_PENDING_RECOVERY', 'PUBLIC_EVENT_HELP'],
        quickPrompts: () => [
            'Any ML anomalies or handover discrepancies?',
            'Summarize total collections & Emergency Reserve',
            'List pending dues & audit status',
        ],
    },
    public: {
        label: 'Public Visitor',
        allowedIntents: ['GREETING_HELP', 'PUBLIC_EVENT_HELP'],
        quickPrompts: (festivalName = 'Durga Puja 2026') => [
            `What ${festivalName} events & zones are active?`,
            'How do I donate or get a WhatsApp receipt?',
            'What are Aarti & Prasad / Bhog timings?',
        ],
    },
};

function extractDueDate(text = '') {
    const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    if (isoMatch) return isoMatch[1];

    const lower = text.toLowerCase();
    const today = new Date();
    if (lower.includes('tomorrow') || lower.includes('kal')) {
        return new Date(today.getTime() + 86400000).toISOString().split('T')[0];
    }
    if (lower.includes('today') || lower.includes('aaj')) {
        return today.toISOString().split('T')[0];
    }
    const inDays = lower.match(/in\s+(\d+)\s+days?/);
    if (inDays) {
        return new Date(today.getTime() + Number(inDays[1]) * 86400000).toISOString().split('T')[0];
    }
    return null;
}

function classifyIntentAndEntities(prompt = '', parseDonationFn, role = 'public') {
    const text = String(prompt || '').trim();
    const lower = text.toLowerCase();

    if (/^(hi+|hello+|hey+|namaste|namaskar|nomoshkar|vanakkam|help|who are you|what can you do)\b/i.test(lower)) {
        return { intent: 'GREETING_HELP', entities: {} };
    }

    // Public informational how-to / discovery questions should not trigger internal RBAC denials
    if (role === 'public' && /^(how do i|what .* events|what are .* timings|tell me about|where|which festival|languages)/i.test(lower)) {
        return { intent: 'PUBLIC_EVENT_HELP', entities: {} };
    }

    // 1. Check conversational donation entry intent (English + Hinglish + Indic cues)
    const strippedForMoney = text.replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ');
    const hasMoneyCue = /(?:₹|rs\.?|inr|\b\d{2,6}\b)/i.test(strippedForMoney);
    const hasDonationVerb = /(paid|received|collected|collect|promised|promise|pending|partial|advance|gave|donate|donated|donation|diyeche|dilo|diya|bheja|baaki|baki|chanda|chada|dakshina|dan|log|record|entry|जमा|दिया|दान|बकाया|চাঁদা|দিয়েছে|দিল|বাকি|पावती)/i.test(lower);
    const hasPaymentModeWord = /\b(cash|upi|gpay|phonepe|paytm|bank|cheque|check|नकद|यूपीआई|নগদ)\b/i.test(lower);
    const isQuestionForm = /\?|^(show|list|what|who|which|how|why|when|where|any|tell|summarize|predict)\b/i.test(lower);

    if (hasMoneyCue && (hasDonationVerb || (hasPaymentModeWord && !isQuestionForm))) {
        const parsed = parseDonationFn ? parseDonationFn(text) : {};
        const dueDate = extractDueDate(text);
        return {
            intent: 'LOG_DONATION',
            entities: {
                ...parsed,
                due_date: dueDate,
            },
        };
    }

    if (/(anomaly|anomalies|fraud|flag|suspicious|outlier|discrepancy|audit|गड़बड़ी|संदिग्ध|অনিয়ম)/i.test(lower)) {
        return { intent: 'QUERY_ANOMALIES', entities: {} };
    }
    if (/(budget|expense|advance|emergency|reserve|surplus|excess|handover|vault|khata|बजट|खर्च|आपातकालीन|বাজেট|খরচ|খাতা)/i.test(lower)) {
        return { intent: 'QUERY_FINANCE_BUDGET', entities: {} };
    }
    if (/(pending|overdue|dues|due\b|pledge|whatsapp reminder|unpaid|recover|बकाया|बाकी|বকেয়া|বাকি)/i.test(lower)) {
        return { intent: 'QUERY_PENDING_RECOVERY', entities: {} };
    }
    if (/(team|collector|inactive|replace|route|heatmap|cluster|visit|yield|zone-wise|zones\b|टीम|ज़ोन|দল|এলাকা)/i.test(lower) && !/(events & zones|events are nearby)/i.test(lower)) {
        return { intent: 'QUERY_TEAM_ROUTES', entities: {} };
    }
    if (/(forecast|predict|attendance|bhog|prasad|churn|lapsed|vip|case study|pace|ml|अनुमान|भीड़|ভবিষ্যদ্বাণী)/i.test(lower)) {
        if (/(timing|time|schedule|when|aarti|pass|ticket|book)/i.test(lower)) {
            return { intent: 'PUBLIC_EVENT_HELP', entities: {} };
        }
        return { intent: 'QUERY_ML_FORECAST', entities: {} };
    }
    if (/(collection|collected|total|today|upi|cash|target|progress|summary|how much|कुल|संग्रह|आज|হিসাব|মোট)/i.test(lower) && !/(how do i|book|donate or)/i.test(lower)) {
        return { intent: 'QUERY_COLLECTIONS', entities: {} };
    }
    return { intent: 'PUBLIC_EVENT_HELP', entities: {} };
}

function buildPublicTopicAnswer(prompt = '', greet, festivalName) {
    const lower = prompt.toLowerCase();
    if (/(nearby|zone|map|where|location|cluster|area|ward)/i.test(lower)) {
        return `${greet}! Active **${festivalName}** collection zones include Ballygunge, Salt Lake Sector V, Behala Chowrasta, and North/Central wards—all geo-tagged and monitored transparently on the committee map.`;
    }
    if (/(aarti|bhog|prasad|timing|schedule|program|darshan|when)/i.test(lower)) {
        return `${greet}! For **${festivalName}**, community committees publish daily Darshan, Pushpanjali, Sandhya Aarti, and Prasad/Bhog distribution slots on the club portal, along with live attendance estimates so devotees can plan visits comfortably.`;
    }
    if (/(pass|ticket|book|vip|donate|pay|upi|receipt|whatsapp|qr)/i.test(lower)) {
        return `${greet}! Contributing to **${festivalName}** takes seconds via UPI, Cash, or Bank Transfer. Once recorded, CollectiQ immediately generates a verified digital receipt and sends an automated WhatsApp confirmation receipt (with scheduled reminders only if a pledge is marked pending).`;
    }
    if (/(language|hindi|bengali|tamil|marathi|indian|festival)/i.test(lower)) {
        return `${greet}! CollectiQ supports **12 Indian languages** (Hindi, Bengali, Marathi, Tamil, Telugu, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, and English) across major Indian festivals including Durga Puja, Ganesh Chaturthi, Navratri, Diwali, Chhath, Pongal, Onam, Bihu, Eid, and more.`;
    }
    return `${greet}! I can help you explore **${festivalName}** schedules, Prasad/Bhog timings, nearby community zones, and digital UPI donations with instant WhatsApp receipts. Try asking a specific question or selecting a quick prompt above.`;
}

function buildLocalRoleResponse({ prompt, role, intent, entities, context, language = 'en', festivalName = 'Durga Puja 2026' }) {
    const cap = ROLE_CAPABILITIES[role] || ROLE_CAPABILITIES.public;
    const greet = LOCALIZED_GREETINGS[language] || 'Namaskar';
    const prompts = cap.quickPrompts(festivalName);

    if (!cap.allowedIntents.includes(intent)) {
        return `${greet}! As **${cap.label}**, your role does not have access to \`${intent}\`. Try asking: "${prompts[0]}".`;
    }

    switch (intent) {
        case 'GREETING_HELP': {
            if (role === 'public') {
                return `${greet}! I am your **Event Guide AI** for **${festivalName}**. Ask me about timings, Prasad/Bhog schedules, digital UPI receipts, active zones, or supported Indian languages.`;
            }
            const entryHint = cap.allowedIntents.includes('LOG_DONATION')
                ? ' You can also log donations directly, e.g. "Ramesh Ghosh paid ₹500 UPI".'
                : '';
            return `${greet}! I am **${cap.label} AI** for **${festivalName}**.${entryHint} Try asking: "${prompts[0]}".`;
        }
        case 'LOG_DONATION': {
            const st = entities.payment_status || 'PAID';
            const mode = entities.payment_mode || 'CASH';
            const dueNote = entities.due_date ? ` (Due Date: ${entities.due_date})` : '';
            return `${greet}! Prepared ${st} entry for **${entities.donor_name || 'Donor'}** (${festivalName}): **₹${Number(entities.amount || 0).toLocaleString('en-IN')}** via **${mode}**${dueNote}. Review and click Confirm & Save.`;
        }
        case 'QUERY_COLLECTIONS': {
            const c = context.collections || {};
            return `${greet}! **${festivalName} Collection:** ₹${Number(c.total_collected || 0).toLocaleString('en-IN')} (${c.total_count || 0} receipts) — Cash ₹${Number(c.cash || 0).toLocaleString('en-IN')}, UPI ₹${Number(c.upi || 0).toLocaleString('en-IN')}, Bank ₹${Number(c.bank || 0).toLocaleString('en-IN')}. Campaign target: ₹${Number(context.campaignTarget || 2500000).toLocaleString('en-IN')}.`;
        }
        case 'QUERY_PENDING_RECOVERY': {
            const p = context.pending || {};
            return `${greet}! **Pending Recovery (${festivalName}):** ${p.count || 0} pledges totaling **₹${Number(p.total_outstanding || 0).toLocaleString('en-IN')}** (${p.overdue_count || 0} overdue). Top priority: **${p.top_donor || 'Pending Donor'}** (${p.top_recovery_pct || 72}% recovery probability).`;
        }
        case 'QUERY_FINANCE_BUDGET': {
            const f = context.finance || {};
            return `${greet}! **Treasury & Advances:** Vault balance ₹${Number(f.net_vault_balance || 0).toLocaleString('en-IN')}, Emergency Reserve **₹${Number(f.emergency_fund_balance || 0).toLocaleString('en-IN')}**, pending advances ₹${Number(f.total_advances_pending || 0).toLocaleString('en-IN')}.`;
        }
        case 'QUERY_TEAM_ROUTES': {
            const t = context.team || {};
            return `${greet}! **Field Team & Priority Zones:** ${t.active_count || 3} active / ${t.inactive_count || 0} inactive collectors. Top historical yield cluster: **${t.top_cluster || 'Zone A (North/Central)'}** (₹${Number(t.top_cluster_yield || 67500).toLocaleString('en-IN')}).`;
        }
        case 'QUERY_ANOMALIES': {
            const a = context.anomalies || {};
            return `${greet}! **ML Anomaly Scanner:** Scanned ${a.scanned || 0} entries (median ₹${Number(a.median || 0).toLocaleString('en-IN')}, IQR upper fence ₹${Number(a.upper_fence || 10000).toLocaleString('en-IN')}). **${a.open_count || 0} open flag(s)** awaiting review.`;
        }
        case 'QUERY_ML_FORECAST': {
            const m = context.ml || {};
            return `${greet}! **ML Forecasts (${festivalName}):** Peak day turnout projected at **${Number(m.attendance || 3790).toLocaleString('en-IN')} visitors** (~${Number(m.bhog_plates || 2350).toLocaleString('en-IN')} Bhog/Prasad plates). Lapsed VIPs flagged: **${m.churn_count || 0}** (at-risk ₹${Number(m.at_risk_revenue || 0).toLocaleString('en-IN')}).`;
        }
        default: {
            return buildPublicTopicAnswer(prompt, greet, festivalName);
        }
    }
}

async function tryGeminiReply({ prompt, role, intent, entities, context, language = 'en', festivalName = 'Durga Puja 2026' }) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;

    const cap = ROLE_CAPABILITIES[role] || ROLE_CAPABILITIES.public;
    const langLabel = LANGUAGE_NAMES[language] || 'English';
    const systemPrompt = [
        `You are CollectiQ AI Assistant helping a user with role: ${cap.label} (${role}) for the festival: ${festivalName}.`,
        `Respond naturally in ${langLabel}. Keep numbers in Indian numbering with ₹ symbol.`,
        `Strictly respect RBAC: only answer within allowed intents (${cap.allowedIntents.join(', ')}). Never fabricate database numbers.`,
        `Detected intent: ${intent}. Extracted entities: ${JSON.stringify(entities)}.`,
        `Live system snapshot: ${JSON.stringify(context)}.`,
        `Keep answers concise (2-4 sentences) and helpful.`,
    ].join('\n');

    try {
        const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: AbortSignal.timeout(7000),
                body: JSON.stringify({
                    contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nUser Question: ${prompt}` }] }],
                    generationConfig: { temperature: 0.3, maxOutputTokens: 260 },
                }),
            }
        );
        if (!resp.ok) return null;
        const json = await resp.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        return text || null;
    } catch (err) {
        console.warn('Gemini API fallback to local engine:', err?.message);
        return null;
    }
}

async function localizeStringsIfNeeded(strings = [], language = 'en') {
    if (!language || language === 'en' || !strings.length) return strings;
    try {
        const res = await translateTexts(strings, language);
        return strings.map((s) => res?.translations?.[s] || s);
    } catch {
        return strings;
    }
}

export async function handleRoleAssistantQuery({
    prompt,
    role = 'public',
    language = 'en',
    festivalName = 'Durga Puja 2026',
    clubId = null,
    userId = null,
    context = {},
    parseDonationFn = null,
}) {
    const normalizedRole = ROLE_CAPABILITIES[role] ? role : 'public';
    const cap = ROLE_CAPABILITIES[normalizedRole];
    const { intent, entities } = classifyIntentAndEntities(prompt, parseDonationFn, normalizedRole);

    let responseText = null;
    let provider = 'LOCAL_ENGINE';

    if (cap.allowedIntents.includes(intent)) {
        const geminiText = await tryGeminiReply({
            prompt,
            role: normalizedRole,
            intent,
            entities,
            context,
            language,
            festivalName,
        });
        if (geminiText) {
            responseText = geminiText;
            provider = 'GEMINI_API';
        }
    }

    if (!responseText) {
        const rawLocal = buildLocalRoleResponse({
            prompt,
            role: normalizedRole,
            intent,
            entities,
            context,
            language,
            festivalName,
        });
        if (language && language !== 'en') {
            const [translated] = await localizeStringsIfNeeded([rawLocal], language);
            responseText = translated || rawLocal;
        } else {
            responseText = rawLocal;
        }
    }

    const rawPrompts = cap.quickPrompts(festivalName);
    const quickPrompts = await localizeStringsIfNeeded(rawPrompts, language);

    const record = {
        id: 'nlp-' + Date.now(),
        club_id: clubId,
        user_id: userId,
        user_role: normalizedRole,
        role_label: cap.label,
        prompt_text: prompt,
        detected_intent: intent,
        extracted_entities: entities,
        response_text: responseText,
        provider,
        requires_confirmation: intent === 'LOG_DONATION' && cap.allowedIntents.includes('LOG_DONATION'),
        quick_prompts: quickPrompts,
        created_at: new Date().toISOString(),
    };

    try {
        if (clubId) {
            await supabaseAdmin.from('nlp_interactions').insert({
                club_id: clubId,
                user_id: userId || null,
                user_role: normalizedRole,
                prompt_text: prompt,
                detected_intent: intent,
                extracted_entities: entities,
                response_text: responseText,
                provider,
            });
        }
    } catch (dbErr) {
        console.warn('NLP interaction log DB fallback:', dbErr?.message);
    }

    inMemoryInteractions.unshift(record);
    return record;
}

export async function getAssistantConfig(role = 'public', { festivalName = 'Durga Puja 2026', language = 'en' } = {}) {
    const normalizedRole = ROLE_CAPABILITIES[role] ? role : 'public';
    const cap = ROLE_CAPABILITIES[normalizedRole];
    const quickPrompts = await localizeStringsIfNeeded(cap.quickPrompts(festivalName), language);
    return {
        role: normalizedRole,
        label: cap.label,
        allowedIntents: cap.allowedIntents,
        quickPrompts,
        gemini_configured: Boolean(process.env.GEMINI_API_KEY),
    };
}

export function getInteractionHistory(role = null) {
    if (!role) return inMemoryInteractions.slice(0, 20);
    return inMemoryInteractions.filter((i) => i.user_role === role).slice(0, 20);
}
