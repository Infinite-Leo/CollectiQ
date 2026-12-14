import { Router } from 'express';
import { getCachedBundle, SUPPORTED_TARGET_LANGS, translateTexts } from '../services/translationService.js';

const router = Router();

// GET /api/v1/i18n/bundle?lang=hi — Fetch cached server translations for instant hydration
router.get('/bundle', (req, res) => {
    const lang = String(req.query.lang || 'en').toLowerCase();
    if (lang === 'en') {
        return res.json({ success: true, lang: 'en', translations: {} });
    }
    if (!SUPPORTED_TARGET_LANGS.has(lang)) {
        return res.status(400).json({ error: `Unsupported language: ${lang}` });
    }
    return res.json({
        success: true,
        lang,
        translations: getCachedBundle(lang),
    });
});

// POST /api/v1/i18n/translate — Batch translate UI strings & persist to disk cache
router.post('/translate', async (req, res, next) => {
    try {
        const { lang = 'en', texts = [] } = req.body || {};
        if (!Array.isArray(texts)) {
            return res.status(400).json({ error: 'texts must be an array of strings' });
        }
        const clipped = texts.slice(0, 60);
        const result = await translateTexts(clipped, lang);
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
});

export default router;
