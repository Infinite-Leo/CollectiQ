import { supabaseAdmin } from '../config/supabase.js';

const LOCALIZED_WHATSAPP_TEMPLATES = {
    en: {
        OVERDUE_ESCALATION: 'Namaskar {{donor_name}}, your promised contribution of ₹{{pending_amount}} for {{event_name}} was due on {{due_date}}. Kindly settle via UPI or our collector visit.',
        DUE_3_DAYS_BEFORE: 'Namaskar {{donor_name}}, a gentle reminder that your pledged contribution of ₹{{pending_amount}} for {{event_name}} is scheduled for {{due_date}}. Thank you!',
        PARTIAL_BALANCE_NUDGE: 'Namaskar {{donor_name}}, thank you for your advance of ₹{{collected_amount}} towards {{event_name}}. Remaining balance is ₹{{pending_amount}}.',
        INSTANT_RECEIPT: 'Namaskar {{donor_name}}, thank you! Your contribution of ₹{{amount}} for {{event_name}} is recorded. Official Receipt: {{receipt_number}}.',
    },
    hi: {
        OVERDUE_ESCALATION: 'नमस्कार {{donor_name}}, {{event_name}} के लिए आपका ₹{{pending_amount}} का योगदान {{due_date}} को देय था। कृपया UPI या हमारे संग्रहकर्ता के माध्यम से जमा करें।',
        DUE_3_DAYS_BEFORE: 'नमस्कार {{donor_name}}, {{event_name}} हेतु आपकी ₹{{pending_amount}} की सहयोग राशि {{due_date}} को निर्धारित है। सहयोग के लिए धन्यवाद!',
        PARTIAL_BALANCE_NUDGE: 'नमस्कार {{donor_name}}, {{event_name}} में ₹{{collected_amount}} अग्रिम जमा करने के लिए धन्यवाद। शेष राशि ₹{{pending_amount}} है।',
        INSTANT_RECEIPT: 'नमस्कार {{donor_name}}, धन्यवाद! {{event_name}} के लिए ₹{{amount}} प्राप्त हुए। रसीद संख्या: {{receipt_number}}।',
    },
    bn: {
        OVERDUE_ESCALATION: 'নমস্কার {{donor_name}}, {{event_name}}-এর জন্য আপনার ₹{{pending_amount}} অনুদান {{due_date}} তারিখে দেয় ছিল। অনুগ্রহ করে UPI বা আমাদের সংগ্রাহকের মাধ্যমে জমা দিন।',
        DUE_3_DAYS_BEFORE: 'নমস্কার {{donor_name}}, {{event_name}}-এর জন্য আপনার ₹{{pending_amount}} অনুদানের নির্ধারিত তারিখ {{due_date}}। আপনার সহযোগিতার জন্য ধন্যবাদ!',
        PARTIAL_BALANCE_NUDGE: 'নমস্কার {{donor_name}}, {{event_name}}-এ ₹{{collected_amount}} অগ্রিম প্রদানের জন্য ধন্যবাদ। বাকি ₹{{pending_amount}} অনুগ্রহ করে মিটিয়ে দিন।',
        INSTANT_RECEIPT: 'নমস্কার {{donor_name}}, ধন্যবাদ! {{event_name}}-এর জন্য ₹{{amount}} গৃহীত হয়েছে। রসিদ নম্বর: {{receipt_number}}।',
    },
    mr: {
        OVERDUE_ESCALATION: 'नमस्कार {{donor_name}}, {{event_name}} साठी आपली ₹{{pending_amount}} ची देणगी {{due_date}} रोजी देय होती. कृपया UPI किंवा कार्यकर्त्यामार्फत जमा करावी.',
        DUE_3_DAYS_BEFORE: 'नमस्कार {{donor_name}}, {{event_name}} साठी आपली ₹{{pending_amount}} ची देणगी {{due_date}} रोजी नियोजित आहे. सहकार्याबद्दल धन्यवाद!',
        PARTIAL_BALANCE_NUDGE: 'नमस्कार {{donor_name}}, {{event_name}} साठी ₹{{collected_amount}} आगाऊ दिल्याबद्दल धन्यवाद. उर्वरित रक्कम ₹{{pending_amount}} आहे.',
        INSTANT_RECEIPT: 'नमस्कार {{donor_name}}, धन्यवाद! {{event_name}} साठी ₹{{amount}} प्राप्त झाले. पावती क्र.: {{receipt_number}}.',
    },
    ta: {
        OVERDUE_ESCALATION: 'வணக்கம் {{donor_name}}, {{event_name}} விழாவிற்கான ₹{{pending_amount}} நன்கொடை {{due_date}} அன்று செலுத்த வேண்டியிருந்தது. UPI அல்லது சேகரிப்பாளர் மூலம் செலுத்தவும்.',
        DUE_3_DAYS_BEFORE: 'வணக்கம் {{donor_name}}, {{event_name}} விழாவிற்கு ₹{{pending_amount}} நன்கொடை {{due_date}} அன்று திட்டமிடப்பட்டுள்ளது. நன்றி!',
        PARTIAL_BALANCE_NUDGE: 'வணக்கம் {{donor_name}}, {{event_name}}-க்கு ₹{{collected_amount}} முன்பணம் செலுத்தியதற்கு நன்றி. மீதி தொகை ₹{{pending_amount}}.',
        INSTANT_RECEIPT: 'வணக்கம் {{donor_name}}, நன்றி! {{event_name}}-க்கான ₹{{amount}} பெறப்பட்டது. ரசீது எண்: {{receipt_number}}.',
    },
    te: {
        OVERDUE_ESCALATION: 'నమస్కారం {{donor_name}}, {{event_name}} కోసం మీ ₹{{pending_amount}} విరాళం {{due_date}} నాటికి చెల్లించవలసి ఉంది. దయచేసి UPI లేదా మా ప్రతినిధి ద్వారా అందించండి.',
        DUE_3_DAYS_BEFORE: 'నమస్కారం {{donor_name}}, {{event_name}} కోసం మీ ₹{{pending_amount}} విరాళం {{due_date}} న నిర్ణయించబడింది. ధన్యవాదాలు!',
        PARTIAL_BALANCE_NUDGE: 'నమస్కారం {{donor_name}}, {{event_name}} కోసం ₹{{collected_amount}} చెల్లించినందుకు ధన్యవాదాలు. మిగిలిన మొత్తం ₹{{pending_amount}}.',
        INSTANT_RECEIPT: 'నమస్కారం {{donor_name}}, ధన్యవాదాలు! {{event_name}} కోసం ₹{{amount}} స్వీకరించబడింది. రశీదు సంఖ్య: {{receipt_number}}.',
    },
    gu: {
        OVERDUE_ESCALATION: 'નમસ્તે {{donor_name}}, {{event_name}} માટે તમારું ₹{{pending_amount}} નું યોગદાન {{due_date}} ના રોજ બાકી હતું. કૃપા કરીને UPI અથવા અમારા પ્રતિનિધિ દ્વારા જમા કરાવો.',
        DUE_3_DAYS_BEFORE: 'નમસ્તે {{donor_name}}, {{event_name}} માટે ₹{{pending_amount}} ની રકમ {{due_date}} ના રોજ નિર્ધારિત છે. સહયોગ બદલ આભાર!',
        PARTIAL_BALANCE_NUDGE: 'નમસ્તે {{donor_name}}, {{event_name}} માટે ₹{{collected_amount}} અગાઉથી આપવા બદલ આભાર. બાકી રકમ ₹{{pending_amount}} છે.',
        INSTANT_RECEIPT: 'નમસ્તે {{donor_name}}, આભાર! {{event_name}} માટે ₹{{amount}} પ્રાપ્ત થયા છે. રસીદ નંબર: {{receipt_number}}.',
    },
    kn: {
        OVERDUE_ESCALATION: 'ನಮಸ್ಕಾರ {{donor_name}}, {{event_name}} ಗಾಗಿ ನಿಮ್ಮ ₹{{pending_amount}} ದೇಣಿಗೆ {{due_date}} ರಂದು ಬಾಕಿ ಇತ್ತು. ದಯವಿಟ್ಟು UPI ಅಥವಾ ಸಂಗ್ರಹಕಾರರ ಮೂಲಕ ಪಾವತಿಸಿ.',
        DUE_3_DAYS_BEFORE: 'ನಮಸ್ಕಾರ {{donor_name}}, {{event_name}} ಗಾಗಿ ₹{{pending_amount}} ದೇಣಿಗೆ {{due_date}} ರಂದು ನಿಗದಿಯಾಗಿದೆ. ಧನ್ಯವಾದಗಳು!',
        PARTIAL_BALANCE_NUDGE: 'ನಮಸ್ಕಾರ {{donor_name}}, {{event_name}} ಗಾಗಿ ₹{{collected_amount}} ಮುಂಗಡ ನೀಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ಉಳಿದ ಮೊತ್ತ ₹{{pending_amount}}.',
        INSTANT_RECEIPT: 'ನಮಸ್ಕಾರ {{donor_name}}, ಧನ್ಯವಾದಗಳು! {{event_name}} ಗಾಗಿ ₹{{amount}} ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ರಸೀದಿ ಸಂಖ್ಯೆ: {{receipt_number}}.',
    },
    ml: {
        OVERDUE_ESCALATION: 'നമസ്കാരം {{donor_name}}, {{event_name}} ചടങ്ങിനായുള്ള ₹{{pending_amount}} സംഭാവന {{due_date}} തീയതിയിൽ നൽകേണ്ടതായിരുന്നു. ദയവായി UPI വഴിയോ പ്രതിനിധി വഴിയോ നൽകുക.',
        DUE_3_DAYS_BEFORE: 'നമസ്കാരം {{donor_name}}, {{event_name}}-നായുള്ള ₹{{pending_amount}} സംഭാവന {{due_date}} തീയതിയിലേക്കാണ് നിശ്ചയിച്ചിരിക്കുന്നത്. നന്ദി!',
        PARTIAL_BALANCE_NUDGE: 'നമസ്കാരം {{donor_name}}, {{event_name}}-നായി ₹{{collected_amount}} നൽകിയതിന് നന്ദി. ബാക്കി തുക ₹{{pending_amount}} ആണ്.',
        INSTANT_RECEIPT: 'നമസ്കാരം {{donor_name}}, നന്ദി! {{event_name}}-നായി ₹{{amount}} ലഭിച്ചു. രസീത് നമ്പർ: {{receipt_number}}.',
    },
    pa: {
        OVERDUE_ESCALATION: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ {{donor_name}}, {{event_name}} ਲਈ ਤੁਹਾਡਾ ₹{{pending_amount}} ਦਾ ਯੋਗਦਾਨ {{due_date}} ਨੂੰ ਬਾਕੀ ਸੀ। ਕਿਰਪਾ ਕਰਕੇ UPI ਜਾਂ ਸਾਡੇ ਮੈਂਬਰ ਰਾਹੀਂ ਜਮ੍ਹਾਂ ਕਰਵਾਓ।',
        DUE_3_DAYS_BEFORE: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ {{donor_name}}, {{event_name}} ਲਈ ₹{{pending_amount}} ਦੀ ਸੇਵਾ {{due_date}} ਨੂੰ ਨਿਰਧਾਰਤ ਹੈ। ਧੰਨਵਾਦ!',
        PARTIAL_BALANCE_NUDGE: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ {{donor_name}}, {{event_name}} ਲਈ ₹{{collected_amount}} ਅਦਾ ਕਰਨ ਲਈ ਧੰਨਵਾਦ। ਬਾਕੀ ਰਕਮ ₹{{pending_amount}} ਹੈ।',
        INSTANT_RECEIPT: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ {{donor_name}}, ਧੰਨਵਾਦ! {{event_name}} ਲਈ ₹{{amount}} ਪ੍ਰਾਪਤ ਹੋਏ। ਰਸੀਦ ਨੰਬਰ: {{receipt_number}}।',
    },
    or: {
        OVERDUE_ESCALATION: 'ନମସ୍କାର {{donor_name}}, {{event_name}} ପାଇଁ ଆପଣଙ୍କ ₹{{pending_amount}} ଦାନ {{due_date}} ରେ ଦେୟ ଥିଲା। ଦୟାକରି UPI କିମ୍ବା ଆମ ପ୍ରତିନିଧିଙ୍କ ମାଧ୍ୟମରେ ଦିଅନ୍ତୁ।',
        DUE_3_DAYS_BEFORE: 'ନମସ୍କାର {{donor_name}}, {{event_name}} ପାଇଁ ₹{{pending_amount}} ଦାନ {{due_date}} ତାରିଖରେ ନିର୍ଦ୍ଧାରିତ। ଧନ୍ୟବାଦ!',
        PARTIAL_BALANCE_NUDGE: 'ନମସ୍କାର {{donor_name}}, {{event_name}} ପାଇଁ ₹{{collected_amount}} ଅଗ୍ରିମ ଦେଇଥିବାରୁ ଧନ୍ୟବାଦ। ବାକି ରାଶି ₹{{pending_amount}}।',
        INSTANT_RECEIPT: 'ନମସ୍କାର {{donor_name}}, ଧନ୍ୟବାଦ! {{event_name}} ପାଇଁ ₹{{amount}} ଗ୍ରହଣ କରାଗଲା। ରସିଦ ନମ୍ବର: {{receipt_number}}।',
    },
    as: {
        OVERDUE_ESCALATION: 'নমস্কাৰ {{donor_name}}, {{event_name}}-ৰ বাবে আপোনাৰ ₹{{pending_amount}} বৰঙণি {{due_date}} তাৰিখে দিবলগীয়া আছিল। অনুগ্ৰহ কৰি UPI বা আমাৰ সংগ্ৰহকাৰীৰ জৰিয়তে প্ৰদান কৰক।',
        DUE_3_DAYS_BEFORE: 'নমস্কাৰ {{donor_name}}, {{event_name}}-ৰ বাবে ₹{{pending_amount}} বৰঙণি {{due_date}} তাৰিখত নিৰ্ধাৰিত কৰা হৈছে। ধন্যবাদ!',
        PARTIAL_BALANCE_NUDGE: 'নমস্কাৰ {{donor_name}}, {{event_name}}-ৰ বাবে ₹{{collected_amount}} আগধন দিয়াৰ বাবে ধন্যবাদ। বাকী ধন ₹{{pending_amount}}।',
        INSTANT_RECEIPT: 'নমস্কাৰ {{donor_name}}, ধন্যবাদ! {{event_name}}-ৰ বাবে ₹{{amount}} গ্ৰহণ কৰা হৈছে। ৰচিদ নম্বৰ: {{receipt_number}}।',
    },
};

export function getLocalizedTemplate(ruleCode, lang = 'en', fallbackTemplate = '') {
    const dict = LOCALIZED_WHATSAPP_TEMPLATES[lang] || LOCALIZED_WHATSAPP_TEMPLATES.en;
    return dict[ruleCode] || LOCALIZED_WHATSAPP_TEMPLATES.en[ruleCode] || fallbackTemplate;
}

let automationRules = [
    {
        id: 'rule-overdue',
        rule_code: 'OVERDUE_ESCALATION',
        title: 'Overdue Pledge Escalation',
        trigger_type: 'OVERDUE',
        days_offset: -1,
        is_enabled: true,
        template_text: 'Namaskar {{donor_name}}, your promised contribution of ₹{{pending_amount}} for {{event_name}} was due on {{due_date}}. Kindly settle via UPI or our collector visit.',
    },
    {
        id: 'rule-before-due',
        rule_code: 'DUE_3_DAYS_BEFORE',
        title: 'Upcoming Due Date Reminder (3 Days)',
        trigger_type: 'BEFORE_DUE',
        days_offset: 3,
        is_enabled: true,
        template_text: 'Namaskar {{donor_name}}, a gentle reminder that your pledged contribution of ₹{{pending_amount}} for {{event_name}} is scheduled for {{due_date}}. Thank you for your support!',
    },
    {
        id: 'rule-partial',
        rule_code: 'PARTIAL_BALANCE_NUDGE',
        title: 'Partial Payment Balance Nudge',
        trigger_type: 'PARTIAL_BALANCE',
        days_offset: 0,
        is_enabled: true,
        template_text: 'Namaskar {{donor_name}}, thank you for your advance of ₹{{collected_amount}} towards {{event_name}}. Remaining balance is ₹{{pending_amount}}. Reply to schedule pickup or UPI.',
    },
    {
        id: 'rule-receipt',
        rule_code: 'INSTANT_RECEIPT',
        title: 'Instant Digital Receipt Confirmation',
        trigger_type: 'INSTANT_RECEIPT',
        days_offset: 0,
        is_enabled: true,
        template_text: 'Namaskar {{donor_name}}, thank you! Your contribution of ₹{{amount}} for {{event_name}} is recorded. Official Receipt: {{receipt_number}}.',
    },
];

let schedulerState = {
    active: false,
    interval_hours: 12,
    last_run_at: null,
    last_result: null,
    event_end_date: null,
    campaign_ended: false,
};

let schedulerTimer = null;
let messageLogs = [];

export function sanitizeIndianPhone(phone = '') {
    let clean = String(phone || '').replace(/[^0-9]/g, '');
    if (clean.length === 10) clean = '91' + clean;
    return clean;
}

export function buildWhatsAppLink(phone = '', message = '') {
    const clean = sanitizeIndianPhone(phone);
    const base = clean ? `https://wa.me/${clean}` : 'https://wa.me/';
    return `${base}?text=${encodeURIComponent(message)}`;
}

export function renderTemplate(template, vars = {}) {
    return String(template || '').replace(/\{\{(\w+)\}\}/g, (_m, key) => {
        const val = vars[key];
        return val !== undefined && val !== null ? String(val) : '';
    });
}

export function getAutomationRules() {
    return automationRules;
}

export function updateAutomationRule(idOrCode, patch = {}) {
    const idx = automationRules.findIndex((r) => r.id === idOrCode || r.rule_code === idOrCode);
    if (idx === -1) return null;
    automationRules[idx] = {
        ...automationRules[idx],
        ...(patch.is_enabled !== undefined ? { is_enabled: Boolean(patch.is_enabled) } : {}),
        ...(patch.template_text ? { template_text: patch.template_text } : {}),
        ...(patch.days_offset !== undefined ? { days_offset: Number(patch.days_offset) } : {}),
    };
    return automationRules[idx];
}

export function evaluateAutomationCandidates({
    unpaidPledges = [],
    eventName = 'Community Festival 2026',
    eventEndDate = null,
    lang = 'en',
}) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Stop regular reminders once the event end day has passed
    if (eventEndDate) {
        const end = new Date(eventEndDate);
        end.setHours(23, 59, 59, 999);
        if (Date.now() > end.getTime()) {
            return [];
        }
    }

    const enabledRules = automationRules.filter((r) => r.is_enabled);
    const candidates = [];

    for (const p of unpaidPledges) {
        if ((p.status || '').toUpperCase() === 'PAID') continue;
        const pending = Number(p.pending_amount ?? (Number(p.promised_amount || 0) - Number(p.collected_amount || 0)));
        if (pending <= 0) continue;

        let daysToDue = null;
        if (p.due_date) {
            const due = new Date(p.due_date);
            due.setHours(0, 0, 0, 0);
            daysToDue = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        }

        let matchedRule = null;
        if (daysToDue !== null && daysToDue < 0) {
            matchedRule = enabledRules.find((r) => r.trigger_type === 'OVERDUE');
        } else if ((p.status || '').toUpperCase() === 'PARTIAL') {
            matchedRule = enabledRules.find((r) => r.trigger_type === 'PARTIAL_BALANCE');
        } else if (daysToDue !== null && daysToDue >= 0 && daysToDue <= 3) {
            matchedRule = enabledRules.find((r) => r.trigger_type === 'BEFORE_DUE');
        } else if (enabledRules.find((r) => r.trigger_type === 'BEFORE_DUE')) {
            matchedRule = enabledRules.find((r) => r.trigger_type === 'BEFORE_DUE');
        }

        if (!matchedRule) continue;

        const templateStr = getLocalizedTemplate(matchedRule.rule_code, lang, matchedRule.template_text);
        const messageText = renderTemplate(templateStr, {
            donor_name: p.donor_name || 'Donor',
            pending_amount: pending.toLocaleString('en-IN'),
            collected_amount: Number(p.collected_amount || 0).toLocaleString('en-IN'),
            due_date: p.due_date || 'this week',
            event_name: eventName,
        });

        candidates.push({
            pledge_id: p.id,
            donor_name: p.donor_name,
            phone: p.phone,
            zone: p.zone,
            pending_amount: pending,
            due_date: p.due_date || null,
            days_to_due: daysToDue,
            rule_code: matchedRule.rule_code,
            rule_title: matchedRule.title,
            message_text: messageText,
            wa_link: buildWhatsAppLink(p.phone, messageText),
            recovery_percent: p.ml_recovery?.recovery_percent ?? null,
        });
    }

    return candidates;
}

export async function dispatchWhatsAppMessage({
    clubId = null,
    userId = null,
    donor_name = 'Donor',
    phone = '',
    message_text = '',
    rule_code = 'MANUAL_REMINDER',
    pledge_id = null,
}) {
    const waLink = buildWhatsAppLink(phone, message_text);
    const cleanPhone = sanitizeIndianPhone(phone);
    let deliveryMode = 'WA_ME_QUEUE';
    let status = 'QUEUED';

    // Optional Meta WhatsApp Cloud API live dispatch when credentials exist
    if (process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && cleanPhone) {
        try {
            const resp = await fetch(
                `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${process.env.WHATSAPP_CLOUD_TOKEN}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        messaging_product: 'whatsapp',
                        to: cleanPhone,
                        type: 'text',
                        text: { body: message_text },
                    }),
                }
            );
            deliveryMode = 'CLOUD_API';
            status = resp.ok ? 'SENT' : 'FAILED';
        } catch (err) {
            console.warn('WhatsApp Cloud API fallback to wa.me:', err?.message);
            deliveryMode = 'WA_ME_QUEUE';
            status = 'QUEUED';
        }
    } else if (rule_code === 'MANUAL_REMINDER') {
        status = 'OPENED';
    }

    const logEntry = {
        id: 'wa-' + Date.now() + '-' + Math.floor(Math.random() * 999),
        club_id: clubId,
        rule_code,
        pledge_id,
        donor_name,
        phone,
        message_text,
        wa_link: waLink,
        delivery_mode: deliveryMode,
        status,
        created_at: new Date().toISOString(),
    };

    try {
        if (clubId) {
            const { data } = await supabaseAdmin
                .from('whatsapp_message_logs')
                .insert({
                    club_id: clubId,
                    rule_code,
                    pledge_id: pledge_id ? String(pledge_id) : null,
                    donor_name,
                    phone,
                    message_text,
                    wa_link: waLink,
                    delivery_mode: deliveryMode,
                    status,
                    triggered_by: userId || null,
                })
                .select()
                .single();
            if (data?.id) logEntry.id = data.id;
        }
    } catch (dbErr) {
        console.warn('WhatsApp log DB fallback:', dbErr?.message);
    }

    messageLogs.unshift(logEntry);
    return logEntry;
}

export async function sendAutoReceiptWhatsApp({
    clubId = null,
    userId = null,
    donor_name = 'Donor',
    phone = '',
    amount = 0,
    receipt_number = '',
    payment_mode = 'CASH',
    payment_status = 'PAID',
    event_name = 'Community Festival 2026',
    lang = 'en',
}) {
    const rule = automationRules.find((r) => r.rule_code === 'INSTANT_RECEIPT');
    if (rule && !rule.is_enabled) {
        return { skipped: true, reason: 'INSTANT_RECEIPT rule disabled' };
    }

    const template = getLocalizedTemplate('INSTANT_RECEIPT', lang, rule?.template_text);
    const messageText = renderTemplate(template, {
        donor_name,
        amount: Number(amount || 0).toLocaleString('en-IN'),
        receipt_number: receipt_number || 'REC-COLLECTIQ',
        event_name,
        payment_mode,
        payment_status,
    });

    return dispatchWhatsAppMessage({
        clubId,
        userId,
        donor_name,
        phone,
        message_text: messageText,
        rule_code: 'INSTANT_RECEIPT',
        pledge_id: receipt_number || null,
    });
}

export async function runAutomationSweep({
    clubId,
    userId,
    unpaidPledges = [],
    eventName = 'Community Festival 2026',
    eventEndDate = null,
    lang = 'en',
}) {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    if (eventEndDate) {
        const end = new Date(eventEndDate);
        end.setHours(23, 59, 59, 999);
        if (Date.now() > end.getTime()) {
            return {
                campaign_ended: true,
                event_end_date: eventEndDate,
                evaluated_count: 0,
                dispatched_count: 0,
                skipped_duplicate_count: 0,
                dispatched: [],
                skipped: [],
            };
        }
    }

    const candidates = evaluateAutomationCandidates({ unpaidPledges, eventName, eventEndDate, lang });
    const dispatched = [];
    const skipped = [];

    for (const c of candidates) {
        const alreadySentToday = messageLogs.some(
            (l) =>
                l.donor_name?.toLowerCase() === c.donor_name?.toLowerCase() &&
                l.rule_code === c.rule_code &&
                l.created_at?.startsWith(todayStr)
        );
        if (alreadySentToday) {
            skipped.push(c.donor_name);
            continue;
        }
        const sent = await dispatchWhatsAppMessage({
            clubId,
            userId,
            donor_name: c.donor_name,
            phone: c.phone,
            message_text: c.message_text,
            rule_code: c.rule_code,
            pledge_id: c.pledge_id,
        });
        dispatched.push(sent);
    }

    return {
        campaign_ended: false,
        event_end_date: eventEndDate,
        evaluated_count: candidates.length,
        dispatched_count: dispatched.length,
        skipped_duplicate_count: skipped.length,
        dispatched,
        skipped,
    };
}

export function startWhatsAppScheduler({
    getUnpaidPledgesFn,
    getActiveEventFn,
    intervalMs = 12 * 60 * 60 * 1000,
} = {}) {
    if (schedulerTimer) clearInterval(schedulerTimer);

    const runCycle = async () => {
        try {
            const ev = getActiveEventFn ? await getActiveEventFn() : { name: 'Durga Puja 2026', end_date: '2026-12-31' };
            const pledges = getUnpaidPledgesFn ? await getUnpaidPledgesFn() : [];
            const res = await runAutomationSweep({
                clubId: ev?.club_id || null,
                userId: null,
                unpaidPledges: pledges,
                eventName: ev?.name || 'Durga Puja 2026',
                eventEndDate: ev?.end_date || null,
            });
            schedulerState = {
                ...schedulerState,
                active: true,
                interval_hours: Math.round(intervalMs / (60 * 60 * 1000)),
                last_run_at: new Date().toISOString(),
                last_result: {
                    dispatched_count: res.dispatched_count,
                    evaluated_count: res.evaluated_count,
                    campaign_ended: res.campaign_ended,
                },
                event_end_date: ev?.end_date || null,
                campaign_ended: Boolean(res.campaign_ended),
            };
        } catch (err) {
            console.warn('WhatsApp scheduler cycle notice:', err?.message);
        }
    };

    schedulerState.active = true;
    schedulerState.interval_hours = Math.round(intervalMs / (60 * 60 * 1000));
    schedulerTimer = setInterval(runCycle, intervalMs);
    if (typeof schedulerTimer.unref === 'function') schedulerTimer.unref();

    // Perform initial check shortly after server startup
    setTimeout(runCycle, 3000).unref?.();
    return schedulerState;
}

export function getSchedulerStatus() {
    return schedulerState;
}

export async function getWhatsAppLogs(clubId) {
    try {
        if (clubId) {
            const { data, error } = await supabaseAdmin
                .from('whatsapp_message_logs')
                .select('*')
                .eq('club_id', clubId)
                .order('created_at', { ascending: false })
                .limit(50);
            if (!error && data && data.length > 0) return data;
        }
    } catch (dbErr) {
        console.warn('WhatsApp logs DB fetch fallback:', dbErr?.message);
    }
    return messageLogs.slice(0, 50);
}
