// Gemini через Firebase AI Logic. Своего сервера и ключа ИИ в коде нет: запросы идут через прокси Firebase,
// который пускает только приложения, прошедшие App Check (reCAPTCHA Enterprise).
//
// Чтобы включить, нужны два шага:
//   1. В консоли Firebase включить AI Logic (Gemini Developer API) и App Check для веб-приложения.
//   2. Записать ключ сайта reCAPTCHA Enterprise в .env.local: VITE_RECAPTCHA_ENTERPRISE_KEY=...
// Пока ключа нет, виджеты собирает composer.js.
//
// ВНИМАНИЕ: условия Gemini API запрещают его в приложениях, куда вероятно заходят люди младше 18.
// Вопрос о возрасте в generate.js этого не заменяет: не включай, пока приложением пользуются школьники.
import { app } from '../../../../firebase.js';
import { WIDGET_INSTRUCTIONS, WIDGET_SCHEMA, readWidgetAnswer, widgetPrompt } from './aiContract.js';

const SITE_KEY = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY;
const MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-3.5-flash-lite';
const TIMEOUT_MS = 20000;

export const isGeminiReady = Boolean(SITE_KEY);

let modelPromise;
function getModel() {
    modelPromise = modelPromise || (async () => {
        const [{ getAI, getGenerativeModel, GoogleAIBackend }, { initializeAppCheck, ReCaptchaEnterpriseProvider }] = await Promise.all([
            import('firebase/ai'),
            import('firebase/app-check'),
        ]);
        // Для localhost: токен из консоли браузера надо один раз добавить в App Check → «Отладочные токены»
        if (import.meta.env.DEV) window.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
        initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(SITE_KEY), isTokenAutoRefreshEnabled: true });
        return getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
            model: MODEL,
            systemInstruction: WIDGET_INSTRUCTIONS,
            generationConfig: { responseMimeType: 'application/json', responseJsonSchema: WIDGET_SCHEMA },
        }, { timeout: TIMEOUT_MS });
    })();
    modelPromise.catch(() => { modelPromise = null; });
    return modelPromise;
}

/** Конфиг виджета или отказ. Бросает ошибку, если Gemini недоступен */
export async function askGemini(prompt, current) {
    const model = await getModel();
    const { response } = await model.generateContent(widgetPrompt(prompt, current));
    return readWidgetAnswer(response.text());
}
