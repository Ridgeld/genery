// Единая точка генерации: сначала Gemini (если подключён и человеку есть 18), иначе сборка по ключевым словам
import { compose, refine } from './composer.js';
import { askGemini, isGeminiReady } from './gemini.js';

const AGE_KEY = 'genery.aiAdult';
export const ageAnswer = () => localStorage.getItem(AGE_KEY); // 'yes' | 'no' | null
export const saveAgeAnswer = (isAdult) => localStorage.setItem(AGE_KEY, isAdult ? 'yes' : 'no');
export const needsAgeCheck = () => isGeminiReady && ageAnswer() === null;
export const usesAi = () => isGeminiReady && ageAnswer() !== 'no';

const UNSUPPORTED = 'Такого блока пока нет. Я умею погоду, счётчики, отсчёт до даты, дела, расходы, привычки, заметки и часы';
const NOT_UNDERSTOOD = 'Не понял правку. Попробуй «темнее», «крупнее цифры», «сделай лаймовым» или «по центру»';

export async function generateWidget(prompt, current = null) {
    let aiFailed = false;
    if (isGeminiReady && ageAnswer() === 'yes') {
        try {
            return await askGemini(prompt, current);
        } catch (error) {
            console.error('Gemini не ответил, собираю по ключевым словам', error);
            aiFailed = true;
        }
    }
    const result = current ? refine(current, prompt) : compose(prompt);
    if (!result) return { unsupported: true, reply: aiFailed ? 'ИИ сейчас не отвечает. Попробуй ещё раз чуть позже' : (current ? NOT_UNDERSTOOD : UNSUPPORTED) };
    return aiFailed ? { ...result, reply: `ИИ не ответил, собрал по ключевым словам. ${result.reply}` } : result;
}
