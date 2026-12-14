import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { apiFetch } from '../utils/api';
import { lookupOfflinePhrase } from '../i18n/uiDictionary';

export const SUPPORTED_LANGUAGES = [
    { code: 'en', name: 'English', nativeName: 'English', speechCode: 'en-IN' },
    { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', speechCode: 'hi-IN' },
    { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', speechCode: 'bn-IN' },
    { code: 'mr', name: 'Marathi', nativeName: 'मराठी', speechCode: 'mr-IN' },
    { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', speechCode: 'ta-IN' },
    { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', speechCode: 'te-IN' },
    { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', speechCode: 'gu-IN' },
    { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', speechCode: 'kn-IN' },
    { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', speechCode: 'ml-IN' },
    { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', speechCode: 'pa-IN' },
    { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', speechCode: 'or-IN' },
    { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', speechCode: 'as-IN' },
];

export const FESTIVAL_PRESETS = [
    'Durga Puja 2026',
    'Ganesh Chaturthi 2026',
    'Navratri & Garba 2026',
    'Diwali Mahotsav 2026',
    'Kali Puja 2026',
    'Chhath Puja 2026',
    'Saraswati Puja 2026',
    'Pongal Festival 2026',
    'Onam Celebration 2026',
    'Bihu Utsav 2026',
    'Holi Milan 2026',
    'Eid Milan 2026',
    'Christmas Carnival 2026',
    'Ugadi Utsav 2026',
];

const TRANSLATIONS = {
    en: {
        nav_dashboard: 'Dashboard',
        nav_collector_desk: 'Field Collector Desk',
        nav_finance_desk: 'Cashier & Finance Desk',
        nav_donations: 'Donations Register',
        nav_houses: 'Houses & Mapping',
        nav_collectors: 'Collectors',
        nav_import: 'Import Donors (Excel)',
        nav_fraud: 'Review Flags',
        nav_reports: 'Reports & Print',
        nav_close_campaign: 'Close Campaign',
        nav_audit: 'Audit Log',
        nav_settings: 'Settings',
        nav_new_collection: 'Record New Collection',
        search_placeholder: 'Search donors, receipts...',
        todays_collections: "Today's Collections",
        pending_due: 'Pending / Due Amount',
        campaign_target: 'Campaign Target',
        record_collection: 'Record Collection',
        ask_ai: 'Ask CollectiQ AI',
        ask_ai_placeholder: 'Ask or log a donation in your language...',
        live_campaign: 'Live Campaign',
        language_label: 'Language',
        festival_label: 'Festival',
    },
    hi: {
        nav_dashboard: 'डैशबोर्ड',
        nav_collector_desk: 'फ़ील्ड संग्रह डेस्क',
        nav_finance_desk: 'कैशियर व वित्त डेस्क',
        nav_donations: 'दान रजिस्टर',
        nav_houses: 'घर व मानचित्रण',
        nav_collectors: 'संग्रहकर्ता टीम',
        nav_import: 'दाता आयात (Excel)',
        nav_fraud: 'समीक्षा फ्लैग',
        nav_reports: 'रिपोर्ट व प्रिंट',
        nav_close_campaign: 'अभियान समापन',
        nav_audit: 'ऑडिट लॉग',
        nav_settings: 'सेटिंग्स',
        nav_new_collection: 'नया दान दर्ज करें',
        search_placeholder: 'दाता या रसीद खोजें...',
        todays_collections: 'आज का संग्रह',
        pending_due: 'बकाया राशि',
        campaign_target: 'अभियान लक्ष्य',
        record_collection: 'दान दर्ज करें',
        ask_ai: 'CollectiQ AI से पूछें',
        ask_ai_placeholder: 'अपनी भाषा में पूछें या दान लिखें...',
        live_campaign: 'सक्रिय अभियान',
        language_label: 'भाषा',
        festival_label: 'उत्सव',
    },
    bn: {
        nav_dashboard: 'ড্যাশবোর্ড',
        nav_collector_desk: 'ফিল্ড কালেকশন ডেস্ক',
        nav_finance_desk: 'ক্যাশিয়ার ও ফিন্যান্স',
        nav_donations: 'অনুদান খাতা',
        nav_houses: 'বাড়ি ও ম্যাপ',
        nav_collectors: 'সংগ্রাহক দল',
        nav_import: 'দাতা ইমপোর্ট (Excel)',
        nav_fraud: 'রিভিউ ফ্ল্যাগ',
        nav_reports: 'রিপোর্ট ও প্রিন্ট',
        nav_close_campaign: 'ক্যাম্পেইন সমাপ্তি',
        nav_audit: 'অডিট লগ',
        nav_settings: 'সেটিংস',
        nav_new_collection: 'নতুন অনুদান লিখুন',
        search_placeholder: 'দাতা বা রসিদ খুঁজুন...',
        todays_collections: 'আজকের সংগ্রহ',
        pending_due: 'বকেয়া পরিমাণ',
        campaign_target: 'অভিযানের লক্ষ্য',
        record_collection: 'অনুদান লিখুন',
        ask_ai: 'CollectiQ AI-কে জিজ্ঞাসা করুন',
        ask_ai_placeholder: 'আপনার ভাষায় জিজ্ঞাসা করুন বা অনুদান লিখুন...',
        live_campaign: 'চলমান উৎসব',
        language_label: 'ভাষা',
        festival_label: 'উৎসব',
    },
    mr: {
        nav_dashboard: 'डॅशबोर्ड',
        nav_collector_desk: 'फील्ड संकलन डेस्क',
        nav_finance_desk: 'कॅशियर व वित्त डेस्क',
        nav_donations: 'देणगी नोंदवही',
        nav_houses: 'घरे व नकाशा',
        nav_collectors: 'कार्यकर्ते टीम',
        nav_import: 'दाते आयात (Excel)',
        nav_fraud: 'तपासणी सूचना',
        nav_reports: 'अहवाल व प्रिंट',
        nav_close_campaign: 'मोहीम समाप्ती',
        nav_audit: 'ऑडिट लॉग',
        nav_settings: 'सेटिंग्ज',
        nav_new_collection: 'नवीन देणगी नोंदवा',
        search_placeholder: 'दाता किंवा पावती शोधा...',
        todays_collections: 'आजचे संकलन',
        pending_due: 'थकीत रक्कम',
        campaign_target: 'मोहीम उद्दिष्ट',
        record_collection: 'देणगी नोंदवा',
        ask_ai: 'CollectiQ AI ला विचारा',
        ask_ai_placeholder: 'तुमच्या भाषेत विचारा किंवा देणगी नोंदवा...',
        live_campaign: 'सक्रिय उत्सव',
        language_label: 'भाषा',
        festival_label: 'उत्सव',
    },
    ta: {
        nav_dashboard: 'டாஷ்போர்டு',
        nav_collector_desk: 'கள சேகரிப்பு மையம்',
        nav_finance_desk: 'காசாளர் & நிதி மையம்',
        nav_donations: 'நன்கொடை பதிவேடு',
        nav_houses: 'வீடுகள் & வரைபடம்',
        nav_collectors: 'சேகரிப்பாளர்கள்',
        nav_import: 'நன்கொடையாளர் இறக்குமதி',
        nav_fraud: 'மதிப்பாய்வு கொடிகள்',
        nav_reports: 'அறிக்கைகள் & அச்சு',
        nav_close_campaign: 'பிரச்சார முடிவு',
        nav_audit: 'தணிக்கை பதிவு',
        nav_settings: 'அமைப்புகள்',
        nav_new_collection: 'புதிய நன்கொடை பதிவு',
        search_placeholder: 'நன்கொடையாளர், ரசீது தேடு...',
        todays_collections: 'இன்றைய வசூல்',
        pending_due: 'நிலுவைத் தொகை',
        campaign_target: 'இலக்கு தொகை',
        record_collection: 'வசூல் பதிவு செய்',
        ask_ai: 'CollectiQ AI-யிடம் கேளுங்கள்',
        ask_ai_placeholder: 'உங்கள் மொழியில் கேளுங்கள்...',
        live_campaign: 'நேரடி விழா',
        language_label: 'மொழி',
        festival_label: 'விழா',
    },
    te: {
        nav_dashboard: 'డ్యాష్‌బోర్డ్',
        nav_collector_desk: 'ఫీల్డ్ కలెక్షన్ డెస్క్',
        nav_finance_desk: 'క్యాషియర్ & ఫైనాన్స్',
        nav_donations: 'విరాళాల రిజిస్టర్',
        nav_houses: 'ఇళ్లు & మ్యాపింగ్',
        nav_collectors: 'వాలంటీర్లు',
        nav_import: 'దాతల దిగుమతి',
        nav_fraud: 'సమీక్ష ఫ్లాగ్‌లు',
        nav_reports: 'నివేదికలు & ప్రింట్',
        nav_close_campaign: 'ప్రచారం ముగింపు',
        nav_audit: 'ఆడిట్ లాగ్',
        nav_settings: 'సెట్టింగ్స్',
        nav_new_collection: 'కొత్త విరాళం నమోదు',
        search_placeholder: 'దాత లేదా రశీదు వెతకండి...',
        todays_collections: 'నేటి సేకరణ',
        pending_due: 'బాకీ మొత్తం',
        campaign_target: 'లక్ష్యం',
        record_collection: 'విరాళం నమోదు',
        ask_ai: 'CollectiQ AI ని అడగండి',
        ask_ai_placeholder: 'మీ భాషలో అడగండి...',
        live_campaign: 'ప్రస్తుత ఉత్సవం',
        language_label: 'భాష',
        festival_label: 'ఉత్సవం',
    },
    gu: {
        nav_dashboard: 'ડેશબોર્ડ',
        nav_collector_desk: 'ફિલ્ડ કલેક્શન ડેસ્ક',
        nav_finance_desk: 'કેશિયર અને ફાઇનાન્સ',
        nav_donations: 'દાન રજિસ્ટર',
        nav_houses: 'ઘરો અને નકશો',
        nav_collectors: 'સંગ્રહ ટીમ',
        nav_import: 'દાતાઓ આયાત (Excel)',
        nav_fraud: 'સમીક્ષા ફ્લેગ્સ',
        nav_reports: 'રિપોર્ટ્સ અને પ્રિન્ટ',
        nav_close_campaign: 'ઝુંબેશ બંધ કરો',
        nav_audit: 'ઓડિટ લોગ',
        nav_settings: 'સેટિંગ્સ',
        nav_new_collection: 'નવું દાન નોંધો',
        search_placeholder: 'દાતા અથવા રસીદ શોધો...',
        todays_collections: 'આજનું કલેક્શન',
        pending_due: 'બાકી રકમ',
        campaign_target: 'લક્ષ્યાંક',
        record_collection: 'દાન નોંધો',
        ask_ai: 'CollectiQ AI ને પૂછો',
        ask_ai_placeholder: 'તમારી ભાષામાં પૂછો...',
        live_campaign: 'સક્રિય ઉત્સવ',
        language_label: 'ભાષા',
        festival_label: 'ઉત્સવ',
    },
    kn: {
        nav_dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
        nav_collector_desk: 'ಕ್ಷೇತ್ರ ಸಂಗ್ರಹ ಡೆಸ್ಕ್',
        nav_finance_desk: 'ಕ್ಯಾಷಿಯರ್ ಮತ್ತು ಹಣಕಾಸು',
        nav_donations: 'ದೇಣಿಗೆ ನೋಂದಣಿ',
        nav_houses: 'ಮನೆಗಳು ಮತ್ತು ನಕ್ಷೆ',
        nav_collectors: 'ಸಂಗ್ರಹಕಾರರು',
        nav_import: 'ದಾನಿಗಳ ಆಮದು',
        nav_fraud: 'ಪರಿಶೀಲನೆ ಫ್ಲಾಗ್‌ಗಳು',
        nav_reports: 'ವರದಿಗಳು ಮತ್ತು ಮುದ್ರಣ',
        nav_close_campaign: 'ಅಭಿಯಾನ ಮುಕ್ತಾಯ',
        nav_audit: 'ಆಡಿಟ್ ಲಾಗ್',
        nav_settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
        nav_new_collection: 'ಹೊಸ ದೇಣಿಗೆ ದಾಖಲಿಸಿ',
        search_placeholder: 'ದಾನಿ, ರಸೀದಿ ಹುಡುಕಿ...',
        todays_collections: 'ಇಂದಿನ ಸಂಗ್ರಹ',
        pending_due: 'ಬಾಕಿ ಮೊತ್ತ',
        campaign_target: 'ಗುರಿ',
        record_collection: 'ಸಂಗ್ರಹ ದಾಖಲಿಸಿ',
        ask_ai: 'CollectiQ AI ಕೇಳಿ',
        ask_ai_placeholder: 'ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಕೇಳಿ...',
        live_campaign: 'ಸಕ್ರಿಯ ಉತ್ಸವ',
        language_label: 'ಭಾಷೆ',
        festival_label: 'ಉತ್ಸವ',
    },
    ml: {
        nav_dashboard: 'ഡാഷ്ബോർഡ്',
        nav_collector_desk: 'ഫീൽഡ് കളക്ഷൻ ഡെസ്ക്',
        nav_finance_desk: 'കാഷ്യർ & ഫിനാൻസ്',
        nav_donations: 'സംഭാവന രജിസ്റ്റർ',
        nav_houses: 'വീടുകളും മാപ്പും',
        nav_collectors: 'കളക്ടർമാർ',
        nav_import: 'ഡാറ്റ ഇമ്പോർട്ട്',
        nav_fraud: 'റിവ്യൂ ഫ്ലാഗുകൾ',
        nav_reports: 'റിപ്പോർട്ടുകളും പ്രിന്റും',
        nav_close_campaign: 'ക്യാമ്പെയ്ൻ അവസാനിപ്പിക്കുക',
        nav_audit: 'ഓഡിറ്റ് ലോഗ്',
        nav_settings: 'സെറ്റിംഗ്സ്',
        nav_new_collection: 'പുതിയ സംഭാവന ചേർക്കുക',
        search_placeholder: 'ദാതാവ്, രസീത് തിരയുക...',
        todays_collections: 'ഇന്നത്തെ ശേഖരണം',
        pending_due: 'ബാക്കി തുക',
        campaign_target: 'ലക്ഷ്യം',
        record_collection: 'ശേഖരണം രേഖപ്പെടുത്തുക',
        ask_ai: 'CollectiQ AI-യോട് ചോദിക്കൂ',
        ask_ai_placeholder: 'നിങ്ങളുടെ ഭാഷയിൽ ചോദിക്കൂ...',
        live_campaign: 'സജീവ ഉത്സവം',
        language_label: 'ഭാഷ',
        festival_label: 'ഉത്സവം',
    },
    pa: {
        nav_dashboard: 'ਡੈਸ਼ਬੋਰਡ',
        nav_collector_desk: 'ਫੀਲਡ ਕਲੈਕਸ਼ਨ ਡੈਸਕ',
        nav_finance_desk: 'ਕੈਸ਼ੀਅਰ ਅਤੇ ਵਿੱਤ',
        nav_donations: 'ਦਾਨ ਰਜਿਸਟਰ',
        nav_houses: 'ਘਰ ਅਤੇ ਨਕਸ਼ਾ',
        nav_collectors: 'ਕਲੈਕਟਰ ਟੀਮ',
        nav_import: 'ਦਾਨੀ ਆਯਾਤ (Excel)',
        nav_fraud: 'ਰਿਵਿਊ ਫਲੈਗ',
        nav_reports: 'ਰਿਪੋਰਟਾਂ ਅਤੇ ਪ੍ਰਿੰਟ',
        nav_close_campaign: 'ਮੁਹਿੰਮ ਸਮਾਪਤ',
        nav_audit: 'ਆਡਿਟ ਲੌਗ',
        nav_settings: 'ਸੈਟਿੰਗਾਂ',
        nav_new_collection: 'ਨਵਾਂ ਦਾਨ ਦਰਜ ਕਰੋ',
        search_placeholder: 'ਦਾਨੀ ਜਾਂ ਰਸੀਦ ਖੋਜੋ...',
        todays_collections: 'ਅੱਜ ਦਾ ਸੰਗ੍ਰਹਿ',
        pending_due: 'ਬਕਾਇਆ ਰਕਮ',
        campaign_target: 'ਟੀਚਾ',
        record_collection: 'ਦਾਨ ਦਰਜ ਕਰੋ',
        ask_ai: 'CollectiQ AI ਨੂੰ ਪੁੱਛੋ',
        ask_ai_placeholder: 'ਆਪਣੀ ਭਾਸ਼ਾ ਵਿੱਚ ਪੁੱਛੋ...',
        live_campaign: 'ਚੱਲ ਰਿਹਾ ਤਿਉਹਾਰ',
        language_label: 'ਭਾਸ਼ਾ',
        festival_label: 'ਤਿਉਹਾਰ',
    },
    or: {
        nav_dashboard: 'ଡ୍ୟାସବୋର୍ଡ',
        nav_collector_desk: 'ଫିଲ୍ଡ କଲେକ୍ସନ ଡେସ୍କ',
        nav_finance_desk: 'କ୍ୟାସିଅର ଓ ଅର୍ଥ',
        nav_donations: 'ଦାନ ରେଜିଷ୍ଟର',
        nav_houses: 'ଘର ଓ ମ୍ୟାପ୍',
        nav_collectors: 'ସଂଗ୍ରହକାରୀ ଦଳ',
        nav_import: 'ଦାତା ଆମଦାନୀ',
        nav_fraud: 'ସମୀକ୍ଷା ଫ୍ଲାଗ୍',
        nav_reports: 'ରିପୋର୍ଟ ଓ ପ୍ରିଣ୍ଟ',
        nav_close_campaign: 'ଅଭିଯାନ ସମାପ୍ତି',
        nav_audit: 'ଅଡିଟ୍ ଲଗ୍',
        nav_settings: 'ସେଟିଂସ୍',
        nav_new_collection: 'ନୂଆ ଦାନ ଲେଖନ୍ତୁ',
        search_placeholder: 'ଦାତା କିମ୍ବା ରସିଦ ଖୋଜନ୍ତୁ...',
        todays_collections: 'ଆଜିର ସଂଗ୍ରହ',
        pending_due: 'ବାକି ରାଶି',
        campaign_target: 'ଲକ୍ଷ୍ୟ',
        record_collection: 'ଦାନ ଲେଖନ୍ତୁ',
        ask_ai: 'CollectiQ AI କୁ ପଚାରନ୍ତୁ',
        ask_ai_placeholder: 'ଆପଣଙ୍କ ଭାଷାରେ ପଚାରନ୍ତୁ...',
        live_campaign: 'ସକ୍ରିୟ ଉତ୍ସବ',
        language_label: 'ଭାଷା',
        festival_label: 'ଉତ୍ସବ',
    },
    as: {
        nav_dashboard: 'ডেছবৰ্ড',
        nav_collector_desk: 'ফিল্ড সংগ্ৰহ ডেস্ক',
        nav_finance_desk: 'কেছিয়াৰ আৰু বিত্ত',
        nav_donations: 'বৰঙণি পঞ্জী',
        nav_houses: 'ঘৰ আৰু মানচিত্ৰ',
        nav_collectors: 'সংগ্ৰাহক দল',
        nav_import: 'দাতা আমদানি',
        nav_fraud: 'পৰ্যালোচনা ফ্লেগ',
        nav_reports: 'প্ৰতিবেদন আৰু প্ৰিণ্ট',
        nav_close_campaign: 'অভিযান সামৰণি',
        nav_audit: 'অডিট লগ',
        nav_settings: 'ছেটিংছ',
        nav_new_collection: 'নতুন বৰঙণি লিখক',
        search_placeholder: 'দাতা বা ৰচিদ বিচাৰক...',
        todays_collections: 'আজিৰ সংগ্ৰহ',
        pending_due: 'বাকী থকা ধন',
        campaign_target: 'লক্ষ্য',
        record_collection: 'বৰঙণি লিখক',
        ask_ai: 'CollectiQ AI-ক সোধক',
        ask_ai_placeholder: 'আপোনাৰ ভাষাত সোধক...',
        live_campaign: 'সক্ৰিয় উৎসৱ',
        language_label: 'ভাষা',
        festival_label: 'উৎসৱ',
    },
};

const I18nContext = createContext(null);

export function useI18n() {
    const ctx = useContext(I18nContext);
    if (!ctx) {
        return {
            lang: 'en',
            setLang: () => {},
            currentLanguage: SUPPORTED_LANGUAGES[0],
            activeFestival: 'Durga Puja 2026',
            setActiveFestival: () => {},
            t: (k, fallback) => TRANSLATIONS.en[k] || fallback || k,
            languages: SUPPORTED_LANGUAGES,
            festivals: FESTIVAL_PRESETS,
        };
    }
    return ctx;
}

export function I18nProvider({ children }) {
    const [lang, setLangState] = useState(() => localStorage.getItem('collectiq_lang') || 'en');
    const [activeFestival, setActiveFestivalState] = useState(() => localStorage.getItem('collectiq_festival') || 'Durga Puja 2026');
    const [, setCacheVersion] = useState(0);

    // Persistent client-side translation cache per language
    const liveCacheRef = useRef({});
    const nodeRecordsRef = useRef(new WeakMap());
    const trackedNodesRef = useRef(new Set());
    const attrRecordsRef = useRef(new WeakMap());
    const trackedAttrsRef = useRef(new Set());
    const isApplyingRef = useRef(false);
    const activeLangRef = useRef(lang);
    activeLangRef.current = lang;
    const pendingStringsRef = useRef(new Set());
    const inflightStringsRef = useRef(new Set());
    const flushTimerRef = useRef(null);

    const getLangCache = useCallback((code) => {
        if (!code || code === 'en') return {};
        if (!liveCacheRef.current[code]) {
            try {
                const raw = localStorage.getItem(`collectiq_i18n_dom_${code}`);
                liveCacheRef.current[code] = raw ? JSON.parse(raw) : {};
            } catch {
                liveCacheRef.current[code] = {};
            }
        }
        return liveCacheRef.current[code];
    }, []);

    const persistLangCache = useCallback((code) => {
        try {
            const map = liveCacheRef.current[code];
            if (map) {
                localStorage.setItem(`collectiq_i18n_dom_${code}`, JSON.stringify(map));
            }
        } catch {}
    }, []);

    const shouldSkipString = useCallback((raw) => {
        if (!raw) return true;
        const clean = String(raw).replace(/\s+/g, ' ').trim();
        if (!clean || clean.length < 2 || clean.length > 320) return true;
        // Must contain at least 2 consecutive English letters
        if (!/[A-Za-z]{2,}/.test(clean)) return true;
        // Skip brand tokens, codes, URLs, emails, paths, currency abbreviations, timestamps
        if (/^(CollectiQ|CollectiQ AI|CollectiQ v\d+|UPI|GPS|ML|AI|CSV|XLSX|PDF|IQR|VIP|ID|OTP|IFSC|GST|OTP|AM|PM|UTC|IST)$/i.test(clean)) return true;
        if (/^(https?:\/\/|\/api\/|mailto:|tel:)/i.test(clean)) return true;
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return true;
        if (/^[A-Z]{2,5}-\d{2,6}(-[A-Z0-9]+)*$/.test(clean)) return true; // receipt/flag IDs
        if (/^[₹$€£+\-\d.,:/\s]+(L\+|K\+|Cr|L|K|ms|km|hr|hrs|d|m|s)?$/.test(clean)) return true;
        // Skip strings that look like language selector native labels (e.g. "हिन्दी (Hindi)")
        if (SUPPORTED_LANGUAGES.some((l) => l.code !== 'en' && clean.includes(l.nativeName))) return true;
        return false;
    }, []);

    const shouldSkipElement = useCallback((el) => {
        if (!el || el.nodeType !== 1) return true;
        const tag = el.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'CODE' || tag === 'PRE' || tag === 'TEXTAREA' || tag === 'INPUT') {
            return true;
        }
        if (el.getAttribute('aria-label') === 'Language') return true;
        if (el.closest('[data-no-translate="true"], [translate="no"], .notranslate, .leaflet-container, script, style, code, pre')) {
            return true;
        }
        return false;
    }, []);

    const resolveSync = useCallback((code, rawText) => {
        if (!code || code === 'en') return null;
        const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
        if (!clean || shouldSkipString(clean)) return null;

        const cache = getLangCache(code);
        if (cache[clean]) return cache[clean];

        const offline = lookupOfflinePhrase(code, clean);
        if (offline) return offline;

        return null;
    }, [getLangCache, shouldSkipString]);

    const applyTranslationToAll = useCallback((targetLang) => {
        if (!document?.body) return;
        isApplyingRef.current = true;
        try {
            if (targetLang === 'en') {
                // Restore original English strings cleanly
                trackedNodesRef.current.forEach((node) => {
                    const rec = nodeRecordsRef.current.get(node);
                    if (rec && node.isConnected && node.nodeValue !== rec.orig) {
                        node.nodeValue = rec.orig;
                        rec.written = null;
                    }
                });
                trackedAttrsRef.current.forEach((el) => {
                    const attrMap = attrRecordsRef.current.get(el);
                    if (!attrMap || !el.isConnected) return;
                    for (const [attr, rec] of Object.entries(attrMap)) {
                        if (el.getAttribute(attr) !== rec.orig) {
                            el.setAttribute(attr, rec.orig);
                            rec.written = null;
                        }
                    }
                });
                return;
            }

            const queueBatch = new Set();

            const processTextNode = (node) => {
                const parent = node.parentElement;
                if (!parent || shouldSkipElement(parent)) return;

                const currentVal = node.nodeValue || '';
                let rec = nodeRecordsRef.current.get(node);
                if (!rec) {
                    rec = { orig: currentVal, written: null };
                    nodeRecordsRef.current.set(node, rec);
                    trackedNodesRef.current.add(node);
                } else if (currentVal !== rec.written && currentVal !== rec.orig) {
                    // React updated this node's text! Capture new English source.
                    rec.orig = currentVal;
                    rec.written = null;
                }

                const clean = rec.orig.replace(/\s+/g, ' ').trim();
                if (shouldSkipString(clean)) return;

                const translated = resolveSync(targetLang, clean);
                if (translated) {
                    const leading = rec.orig.match(/^\s*/)?.[0] || '';
                    const trailing = rec.orig.match(/\s*$/)?.[0] || '';
                    const nextVal = `${leading}${translated}${trailing}`;
                    if (node.nodeValue !== nextVal) {
                        node.nodeValue = nextVal;
                    }
                    rec.written = nextVal;
                } else {
                    if (node.nodeValue !== rec.orig) {
                        node.nodeValue = rec.orig;
                        rec.written = null;
                    }
                    if (!inflightStringsRef.current.has(clean)) {
                        queueBatch.add(clean);
                    }
                }
            };

            const processElementAttrs = (el) => {
                if (el.getAttribute('aria-label') === 'Language' || el.closest('[data-no-translate="true"], [translate="no"], .notranslate')) return;
                for (const attr of ['placeholder', 'title']) {
                    const val = el.getAttribute(attr);
                    if (!val) continue;
                    let attrMap = attrRecordsRef.current.get(el);
                    if (!attrMap) {
                        attrMap = {};
                        attrRecordsRef.current.set(el, attrMap);
                        trackedAttrsRef.current.add(el);
                    }
                    let rec = attrMap[attr];
                    if (!rec) {
                        rec = { orig: val, written: null };
                        attrMap[attr] = rec;
                    } else if (val !== rec.written && val !== rec.orig) {
                        rec.orig = val;
                        rec.written = null;
                    }
                    const clean = rec.orig.replace(/\s+/g, ' ').trim();
                    if (shouldSkipString(clean)) continue;
                    const translated = resolveSync(targetLang, clean);
                    if (translated) {
                        if (el.getAttribute(attr) !== translated) {
                            el.setAttribute(attr, translated);
                        }
                        rec.written = translated;
                    } else if (!inflightStringsRef.current.has(clean)) {
                        queueBatch.add(clean);
                    }
                }
            };

            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let cur;
            while ((cur = walker.nextNode())) {
                processTextNode(cur);
            }

            const attrEls = document.body.querySelectorAll('[placeholder], [title]');
            attrEls.forEach(processElementAttrs);

            if (queueBatch.size > 0) {
                queueBatch.forEach((s) => pendingStringsRef.current.add(s));
                if (!flushTimerRef.current) {
                    flushTimerRef.current = setTimeout(async () => {
                        flushTimerRef.current = null;
                        const batch = Array.from(pendingStringsRef.current).slice(0, 50);
                        batch.forEach((s) => {
                            pendingStringsRef.current.delete(s);
                            inflightStringsRef.current.add(s);
                        });
                        if (batch.length === 0) return;

                        try {
                            const res = await apiFetch('/api/v1/i18n/translate', {
                                method: 'POST',
                                body: JSON.stringify({ lang: targetLang, texts: batch }),
                            });
                            const mapped = res?.translations || {};
                            const cache = getLangCache(targetLang);
                            let updated = false;
                            for (const [k, v] of Object.entries(mapped)) {
                                if (v && typeof v === 'string') {
                                    cache[k] = v;
                                    updated = true;
                                }
                            }
                            if (updated) {
                                persistLangCache(targetLang);
                                if (activeLangRef.current === targetLang) {
                                    setCacheVersion((c) => c + 1);
                                    applyTranslationToAll(targetLang);
                                }
                            }
                        } catch {
                            // Offline / unreachable: keep offline phrases cleanly
                        } finally {
                            batch.forEach((s) => inflightStringsRef.current.delete(s));
                            if (activeLangRef.current === targetLang && pendingStringsRef.current.size > 0 && !flushTimerRef.current) {
                                // Drain remaining queued strings automatically
                                applyTranslationToAll(targetLang);
                            }
                        }
                    }, 40);
                }
            }
        } finally {
            isApplyingRef.current = false;
        }
    }, [getLangCache, persistLangCache, resolveSync, shouldSkipElement, shouldSkipString]);

    useEffect(() => {
        document.documentElement.lang = lang;

        // Hydrate server cache bundle once per language switch
        if (lang !== 'en') {
            apiFetch(`/api/v1/i18n/bundle?lang=${encodeURIComponent(lang)}`)
                .then((res) => {
                    const bundle = res?.translations || {};
                    if (Object.keys(bundle).length > 0) {
                        const cache = getLangCache(lang);
                        Object.assign(cache, bundle);
                        persistLangCache(lang);
                        applyTranslationToAll(lang);
                    }
                })
                .catch(() => {});
        }

        applyTranslationToAll(lang);

        if (lang === 'en') return undefined;

        let rafId = null;
        const schedulePass = () => {
            if (rafId) return;
            rafId = requestAnimationFrame(() => {
                rafId = null;
                applyTranslationToAll(lang);
            });
        };

        const observer = new MutationObserver((mutations) => {
            if (isApplyingRef.current) return;
            for (const m of mutations) {
                if (m.type === 'childList' || m.type === 'characterData' || m.type === 'attributes') {
                    schedulePass();
                    break;
                }
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['placeholder', 'title'],
        });

        return () => {
            observer.disconnect();
            if (rafId) cancelAnimationFrame(rafId);
            if (flushTimerRef.current) {
                clearTimeout(flushTimerRef.current);
                flushTimerRef.current = null;
            }
        };
    }, [lang, applyTranslationToAll, getLangCache, persistLangCache]);

    const setLang = useCallback((nextLang) => {
        const valid = SUPPORTED_LANGUAGES.some((l) => l.code === nextLang) ? nextLang : 'en';
        pendingStringsRef.current.clear();
        inflightStringsRef.current.clear();
        setLangState(valid);
        localStorage.setItem('collectiq_lang', valid);
    }, []);

    const setActiveFestival = useCallback(async (festivalName) => {
        const clean = String(festivalName || '').trim() || 'Durga Puja 2026';
        setActiveFestivalState(clean);
        localStorage.setItem('collectiq_festival', clean);
        try {
            await apiFetch('/api/events/active-festival', {
                method: 'PATCH',
                body: JSON.stringify({ festival_name: clean }),
            });
        } catch {}
    }, []);

    const t = useCallback((key, fallback = '') => {
        const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
        if (dict[key]) return dict[key];
        const engText = TRANSLATIONS.en[key] || fallback || key;
        if (lang !== 'en') {
            const resolved = resolveSync(lang, engText);
            if (resolved) return resolved;
        }
        return engText;
    }, [lang, resolveSync]);

    const currentLanguage = SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];

    return (
        <I18nContext.Provider
            value={{
                lang,
                setLang,
                currentLanguage,
                activeFestival,
                setActiveFestival,
                t,
                languages: SUPPORTED_LANGUAGES,
                festivals: FESTIVAL_PRESETS,
            }}
        >
            {children}
        </I18nContext.Provider>
    );
}
