import React, { useContext, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ElementContext } from '../../providers/ElementProvider.jsx';
import CustomWidget from '../../components/widgets/custom/CustomWidget.jsx';
import Glyph from '../../components/widgets/custom/Glyph.jsx';
import { SIZES, contrast } from '../../components/widgets/custom/config.js';
import { mergeData } from '../../components/widgets/custom/data.js';
import { generateWidget, needsAgeCheck, saveAgeAnswer, usesAi } from '../../components/widgets/custom/generate.js';
import { createCustomWidget, customType, getCustomWidget, updateCustomWidget } from '../../components/widgets/custom/store.js';
import { addWidgetToHome, setHomeWidgetSize } from '../../components/widgets/homeWidgets.js';
import BuildStage, { STEPS } from './BuildStage.jsx';
import {
    ArrowUpIcon, CheckIcon, CheckSquareIcon, CloseIcon, DropIcon, FlameIcon, HourglassIcon, SizeIcon, SunIcon, UndoIcon, WalletIcon,
} from './icons.jsx';
import styles from './CreateWidget.module.scss';

const SUGGESTIONS = [
    { Icon: SunIcon, label: 'Погода', prompt: 'Виджет погоды для Бишкека' },
    { Icon: DropIcon, label: 'Трекер воды', prompt: 'Трекер воды, 8 стаканов в день' },
    { Icon: HourglassIcon, label: 'До экзамена', prompt: 'Сколько дней до экзамена 20 мая, лаймовый' },
    { Icon: CheckSquareIcon, label: 'Список дел', prompt: 'Список дел: купить хлеб, повторить физику' },
    { Icon: WalletIcon, label: 'Расходы', prompt: 'Мои расходы за неделю в сомах, оранжевый' },
    { Icon: FlameIcon, label: 'Привычки', prompt: 'Привычка: зарядка каждый день, чёрный' },
];
const TWEAKS = ['Темнее', 'Другой цвет', 'Крупнее цифры', 'Скругли углы', 'По центру', 'Другой шрифт', 'Градиент'];
const MIN_THINKING_MS = 900; // чтобы сборка по ключевым словам не мелькала
const PROMPT_MAX = 300;

const isDark = (color) => /^#[0-9a-f]{6}$/i.test(color || '') && contrast(color, '#FFFFFF') > 4.5;

/** Экран создания (/create) и доработки (/create/:id) виджета */
export default function CreateWidget() {
    const { id } = useParams();
    const navigateTo = useNavigate();
    const { theme, setElementColors } = useContext(ElementContext);
    const saved = id ? getCustomWidget(id) : null;

    const [phase, setPhase] = useState(saved ? 'ready' : 'start'); // start → age → building → ready
    const [prompt, setPrompt] = useState('');
    const [message, setMessage] = useState('');                    // последняя реплика пользователя
    const [reply, setReply] = useState(saved ? 'Что поменять?' : '');
    const [draft, setDraft] = useState(saved ? { config: saved.config, data: saved.data } : null);
    const [history, setHistory] = useState([]);
    const [work, setWork] = useState({ done: [], busy: [0] }); // номера шагов: сделаны и в работе
    const [busy, setBusy] = useState(false);
    const pendingReply = useRef('');
    const request = useRef(0);
    const dark = isDark(theme.background_color);

    useEffect(() => {
        setElementColors((colors) => ({ ...colors, isHeader: false, isFooter: false, background: theme.background_color }));
        document.body.style.background = dark ? '#0A0B10' : '#ECEDEF';
        return () => { document.body.style.background = theme.background_color; };
    }, [theme, dark, setElementColors]);

    // Ушли с экрана или начали заново — ответ на старый запрос не нужен
    useEffect(() => () => { request.current += 1; }, []);

    const build = async (text) => {
        const current = ++request.current;
        setMessage(text);
        setReply('');
        setDraft(null);
        setHistory([]);
        setWork({ done: [], busy: [0] });
        setPhase('building');
        const [result] = await Promise.all([
            generateWidget(text),
            new Promise((resolve) => { setTimeout(resolve, MIN_THINKING_MS); }),
        ]);
        if (current !== request.current) return;
        if (result.unsupported) {
            setReply(result.reply);
            setPrompt(text);
            setPhase('start');
            return;
        }
        pendingReply.current = result.reply;
        setDraft({ config: result.config, data: {} });
    };

    const submitNew = (text) => {
        const clean = text.trim();
        if (!clean) return;
        if (needsAgeCheck()) {
            setPrompt(clean);
            setPhase('age');
            return;
        }
        setPrompt('');
        build(clean);
    };

    const answerAge = (isAdult) => {
        saveAgeAnswer(isAdult);
        const text = prompt;
        setPrompt('');
        build(text);
    };

    const change = (config, data = draft.data) => {
        setHistory((h) => [...h.slice(-19), draft]);
        setDraft({ config, data });
    };

    const submitRefine = async (text) => {
        const clean = text.trim();
        if (!clean || busy) return;
        const current = ++request.current;
        setBusy(true);
        setMessage(clean);
        setReply('');
        const result = await generateWidget(clean, draft.config);
        if (current !== request.current) return;
        setBusy(false);
        setReply(result.reply);
        if (result.unsupported) return;
        setPrompt('');
        change(result.config, mergeData(draft.data, draft.config, result.config));
    };

    const undo = () => {
        setDraft(history[history.length - 1]);
        setHistory((h) => h.slice(0, -1));
        setReply('Вернул как было');
    };

    const save = () => {
        if (saved) {
            updateCustomWidget(id, draft);
            if (draft.config.size !== saved.config.size) setHomeWidgetSize(customType(id), draft.config.size);
        } else {
            addWidgetToHome(customType(createCustomWidget(draft.config, draft.data)), draft.config.size);
        }
        navigateTo('/menu');
    };

    const onSubmit = (e) => {
        e.preventDefault();
        if (phase === 'ready') submitRefine(prompt);
        else submitNew(prompt);
    };
    const onKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) onSubmit(e);
    };

    const missing = id && !saved;

    return (
        <div className={`${styles.page} ${dark ? styles.dark : ''}`}>
            <header className={styles.topbar}>
                <span className={styles.logo}><i><Glyph name="sparkle" /></i>Genery.open</span>
                <button type="button" className={styles.iconButton} onClick={() => navigateTo('/menu')} aria-label="Закрыть"><CloseIcon /></button>
            </header>

            {missing && phase === 'start' && <p className={styles.notice} role="status">Этого виджета больше нет. Можно собрать новый</p>}

            {phase === 'start' && (
                <main className={styles.start}>
                    <h1>Что создадим сегодня?</h1>
                    <p className={styles.lead}>Опиши виджет словами, а агенты соберут его за пару секунд</p>
                    <form className={styles.promptCard} onSubmit={onSubmit}>
                        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} onKeyDown={onKeyDown} rows={2} maxLength={PROMPT_MAX} placeholder="Сгенерируй виджет погоды для Бишкека" aria-label="Описание виджета" />
                        <div className={styles.promptActions}>
                            <span><Glyph name="sparkle" />{usesAi() ? 'Готовые блоки · ИИ' : 'Готовые блоки'}</span>
                            <button type="submit" className={styles.send} disabled={!prompt.trim()} aria-label="Создать виджет"><ArrowUpIcon size={24} /></button>
                        </div>
                    </form>
                    {reply && <p className={styles.notice} role="alert">{reply}</p>}
                    <div className={styles.chips}>
                        {SUGGESTIONS.map(({ Icon, label, prompt: text }) => (
                            <button type="button" key={label} className={styles.chip} onClick={() => submitNew(text)}><Icon size={18} />{label}</button>
                        ))}
                    </div>
                </main>
            )}

            {phase === 'age' && (
                <main className={styles.start}>
                    <h1>Тебе есть 18?</h1>
                    <p className={styles.lead}>Запросы обрабатывает Gemini от Google, он только для взрослых. Без него виджет тоже соберётся, но сложные фразы могут не сработать</p>
                    <div className={styles.answers}>
                        <button type="button" className={styles.primary} onClick={() => answerAge(true)}>Да, есть 18</button>
                        <button type="button" className={styles.secondary} onClick={() => answerAge(false)}>Нет, собрать без ИИ</button>
                    </div>
                </main>
            )}

            {(phase === 'building' || phase === 'ready') && (
                <main className={styles.workshop}>
                    {message && <div className={styles.message}>{message}</div>}

                    <BuildStage
                        config={draft?.config || null}
                        data={draft?.data}
                        building={phase === 'building'}
                        onWork={setWork}
                        onDone={() => { setReply(pendingReply.current); setPhase('ready'); }}
                    >
                        {draft && <CustomWidget config={draft.config} data={draft.data} onData={(data) => setDraft((d) => ({ ...d, data }))} />}
                    </BuildStage>

                    {phase === 'building' ? (
                        <section className={styles.steps} aria-live="polite">
                            <h2>Агенты собирают виджет</h2>
                            <div className={styles.progress}><div style={{ width: `${((work.done.length + (work.done.length < STEPS.length ? 0.5 : 0)) / STEPS.length) * 100}%` }} /></div>
                            <div className={styles.stepList}>
                                {STEPS.map((name, i) => (
                                    <span key={name} className={`${styles.stepChip} ${work.done.includes(i) ? styles.done : ''} ${work.busy.includes(i) ? styles.active : ''}`}>
                                        <i>{work.done.includes(i) && <CheckIcon size={16} />}</i>{name}
                                    </span>
                                ))}
                            </div>
                        </section>
                    ) : (
                        <section className={styles.tune}>
                            <div className={styles.toolbar}>
                                <div className={styles.sizes} role="group" aria-label="Размер плитки">
                                    {SIZES.map((size) => (
                                        <button type="button" key={size} aria-pressed={draft.config.size === size} aria-label={`Размер ${size.replace('x', ' на ')}`} title={size}
                                            onClick={() => draft.config.size !== size && change({ ...draft.config, size })}>
                                            <SizeIcon size={size} />
                                        </button>
                                    ))}
                                </div>
                                <button type="button" className={styles.iconButton} onClick={undo} disabled={!history.length} aria-label="Отменить правку" title="Отменить правку"><UndoIcon /></button>
                                <button type="button" className={styles.primary} onClick={save}>{saved ? 'Сохранить' : 'На главную'}</button>
                            </div>
                            <p className={styles.reply} role="status">{busy ? 'Меняю' : reply}</p>
                            <div className={styles.tweaks}>
                                {TWEAKS.map((text) => <button type="button" key={text} className={styles.chip} disabled={busy} onClick={() => submitRefine(text)}>{text}</button>)}
                            </div>
                        </section>
                    )}

                    {phase === 'ready' && (
                        <form className={styles.promptBar} onSubmit={onSubmit}>
                            <input value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={PROMPT_MAX} placeholder="Уточнить: сделай темнее" aria-label="Доработать виджет" />
                            <button type="submit" className={styles.sendRound} disabled={!prompt.trim() || busy} aria-label="Отправить"><ArrowUpIcon size={24} /></button>
                        </form>
                    )}
                </main>
            )}
        </div>
    );
}
