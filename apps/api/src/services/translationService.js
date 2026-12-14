import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const CACHE_FILE = path.join(DATA_DIR, 'i18n_cache.json');

export const SUPPORTED_TARGET_LANGS = new Set([
    'hi', 'bn', 'mr', 'ta', 'te', 'gu', 'kn', 'ml', 'pa', 'or', 'as',
]);

const LANGUAGE_NAMES = {
    hi: 'Hindi',
    bn: 'Bengali',
    mr: 'Marathi',
    ta: 'Tamil',
    te: 'Telugu',
    gu: 'Gujarati',
    kn: 'Kannada',
    ml: 'Malayalam',
    pa: 'Punjabi',
    or: 'Odia',
    as: 'Assamese',
};

let translationCache = {};
let saveTimer = null;

function loadCache() {
    try {
        if (fs.existsSync(CACHE_FILE)) {
            const raw = fs.readFileSync(CACHE_FILE, 'utf8');
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                translationCache = parsed;
            }
        }
    } catch (err) {
        console.warn('[i18n] Could not load cache file:', err?.message);
    }
}

loadCache();

function scheduleSaveCache() {
    if (saveTimer) return;
    saveTimer = setTimeout(async () => {
        saveTimer = null;
        try {
            await fs.promises.mkdir(DATA_DIR, { recursive: true });
            await fs.promises.writeFile(CACHE_FILE, JSON.stringify(translationCache, null, 2), 'utf8');
        } catch (err) {
            console.warn('[i18n] Failed to persist translation cache:', err?.message);
        }
    }, 600);
}

function getLangCache(lang) {
    if (!translationCache[lang] || typeof translationCache[lang] !== 'object') {
        translationCache[lang] = {};
    }
    return translationCache[lang];
}

function protectBrand(text) {
    return String(text || '').replace(/\bCollectiQ\b/g, '__99100__');
}

function restoreBrand(text) {
    return String(text || '').replace(/__\s*99100\s*__/g, 'CollectiQ');
}

async function translateViaGoogleSingle(text, targetLang) {
    const protectedText = protectBrand(text);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(protectedText)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data?.[0])) throw new Error('Unexpected response shape');
    const translated = data[0].map((seg) => (Array.isArray(seg) ? seg[0] : '')).join('');
    return restoreBrand(translated).trim();
}

async function translateBatchViaGoogle(items, targetLang) {
    if (!items.length) return {};
    const out = {};
    const DELIM = '\n###99182###\n';
    const joined = items.map((t) => protectBrand(t)).join(DELIM);

    try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(joined)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const combined = Array.isArray(data?.[0])
            ? data[0].map((seg) => (Array.isArray(seg) ? seg[0] : '')).join('')
            : '';
        const parts = combined.split(/\s*###\s*99182\s*###\s*/);
        if (parts.length === items.length) {
            items.forEach((orig, idx) => {
                const cleaned = restoreBrand(parts[idx]).trim();
                if (cleaned) out[orig] = cleaned;
            });
            return out;
        }
    } catch {
        // Fall through to bounded individual calls
    }

    // Fallback: small concurrent individual calls
    const CONCURRENCY = 6;
    for (let i = 0; i < items.length; i += CONCURRENCY) {
        const chunk = items.slice(i, i + CONCURRENCY);
        const settled = await Promise.allSettled(
            chunk.map(async (orig) => [orig, await translateViaGoogleSingle(orig, targetLang)])
        );
        for (const r of settled) {
            if (r.status === 'fulfilled' && r.value?.[1]) {
                out[r.value[0]] = r.value[1];
            }
        }
    }
    return out;
}

async function translateBatchViaGemini(items, targetLang) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !items.length) return {};

    const langName = LANGUAGE_NAMES[targetLang] || targetLang;
    const prompt = [
        `Translate the following UI strings from English into natural, clear ${langName} for an Indian community festival donation & finance web app named "CollectiQ".`,
        `Rules:`,
        `- Keep "CollectiQ", numbers, ₹ currency, URLs, and symbols intact.`,
        `- Keep translations concise so buttons, badges, and table headers fit cleanly.`,
        `- Return ONLY a valid JSON object mapping each exact input string to its ${langName} translation.`,
        `Input strings JSON:`,
        JSON.stringify(items),
    ].join('\n');

    try {
        const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: AbortSignal.timeout(8000),
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
                }),
            }
        );
        if (!res.ok) return {};
        const data = await res.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = JSON.parse(rawText);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

export function getCachedBundle(lang) {
    if (!lang || lang === 'en' || !SUPPORTED_TARGET_LANGS.has(lang)) return {};
    return { ...getLangCache(lang) };
}

export async function translateTexts(texts = [], targetLang = 'en') {
    const cleanLang = String(targetLang || 'en').trim().toLowerCase();
    if (!cleanLang || cleanLang === 'en' || !SUPPORTED_TARGET_LANGS.has(cleanLang)) {
        return { lang: 'en', translations: {}, cachedCount: 0, liveCount: 0 };
    }

    const langCache = getLangCache(cleanLang);
    const unique = [];
    const seen = new Set();

    for (const raw of Array.isArray(texts) ? texts : []) {
        const s = String(raw ?? '').trim();
        if (!s || s.length > 320 || seen.has(s)) continue;
        seen.add(s);
        unique.push(s);
    }

    const translations = {};
    const missing = [];
    let cachedCount = 0;

    for (const item of unique) {
        if (langCache[item]) {
            translations[item] = langCache[item];
            cachedCount += 1;
        } else {
            missing.push(item);
        }
    }

    let liveCount = 0;
    let newlyAdded = false;

    const BATCH_SIZE = 20;
    for (let i = 0; i < missing.length; i += BATCH_SIZE) {
        const batch = missing.slice(i, i + BATCH_SIZE);
        let mapped = await translateBatchViaGemini(batch, cleanLang);

        const stillMissing = batch.filter((s) => !mapped[s]);
        if (stillMissing.length > 0) {
            const googleMapped = await translateBatchViaGoogle(stillMissing, cleanLang);
            mapped = { ...mapped, ...googleMapped };
        }

        for (const orig of batch) {
            const tr = mapped[orig];
            if (tr && typeof tr === 'string' && tr.trim()) {
                langCache[orig] = tr.trim();
                translations[orig] = tr.trim();
                liveCount += 1;
                newlyAdded = true;
            }
        }
    }

    if (newlyAdded) {
        scheduleSaveCache();
    }

    return {
        lang: cleanLang,
        translations,
        cachedCount,
        liveCount,
    };
}
