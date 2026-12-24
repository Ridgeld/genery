// Сборка виджета по ключевым словам, без ИИ. Работает, когда Gemini не подключён, не ответил
// или пользователю нет 18. Отдаёт такой же конфиг, как ИИ, поэтому остальной код не различает источник.
import { COLORS, PADDING, RADIUS, SCALES, TYPES, inkFor, isoDate, mix, normalizeConfig } from './config.js';

const has = (text, re) => re.test(text);
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];

const TYPE_RULES = [
    ['weather', /погод|прогноз|температур|weather/],
    ['expenses', /расход|трат|бюджет|деньг|финанс|кошел/],
    ['todo', /список|дела(?![а-я])|дел(?![а-я])|задач|покуп|чек-?лист|todo/],
    ['counter', /сч[её]тчик/],
    ['countdown', /отсч[её]т|сколько (осталось )?дней|дней до|осталось до|(^|\s)до (орт|экзамен|нов|дня|отпуск|каникул|свадьб|егэ|огэ|сесси)|обратн/],
    ['habit', /привыч|каждый день|зарядк|медитац|ежедневн/],
    ['counter', /вод[ауы](?![а-я])|стакан|счетчик|счётчик|трекер|шаг|отжим|страниц|калор|считать|кофе/],
    ['clock', /час(ы|ов)(?![а-я])|врем(я|ени)/],
    ['note', /замет|напомин|цитат|идеи|текст|записк/],
];

const COLOR_RULES = [
    ['lime', /лайм|салатов/], ['navy', /т[её]мно-?син/], ['sky', /голуб|небесн|бирюз/], ['blue', /син(?!т)/],
    ['mint', /мятн/], ['green', /зел[её]н/], ['orange', /оранж|апельсин/], ['yellow', /ж[её]лт|золот/],
    ['pink', /розов/], ['red', /красн|алый|алую/], ['lilac', /сирен|лаванд/], ['purple', /фиолет|пурпур/],
    ['white', /бел(ый|ая|ое|ым|ую|ой)/], ['gray', /сер(ый|ая|ое|ым|ую|ой)/], ['black', /ч[её]рн/],
    ['beige', /беж|кремов/], ['brown', /коричн|шоколад/],
];

const CITIES = [
    ['Бишкек', /бишкек/], ['Ош', /(^|\s)ош(а|е|у)?(?![а-я])/], ['Каракол', /каракол/], ['Джалал-Абад', /джалал/], ['Нарын', /нарын/],
    ['Талас', /талас/], ['Токмок', /токмок/], ['Алматы', /алмат/], ['Астана', /астан/], ['Ташкент', /ташкент/], ['Москва', /москв/],
    ['Санкт-Петербург', /петербург|питер/], ['Новосибирск', /новосибирск/], ['Казань', /казан/], ['Стамбул', /стамбул/],
    ['Дубай', /дуба/], ['Лондон', /лондон/], ['Париж', /париж/], ['Нью-Йорк', /нью-?йорк/], ['Берлин', /берлин/], ['Сеул', /сеул/], ['Токио', /токио/],
];

const MONTHS = ['январ', 'феврал', 'март', 'апрел', 'ма[йя]', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'];

const BASE_STYLES = {
    weather: { bg: COLORS.navy, bg2: COLORS.blue, glyph: 'sparkle', grain: true },
    counter: { bg: COLORS.blue, glyph: 'star' },
    countdown: { bg: COLORS.lime, glyph: 'burst' },
    todo: { bg: COLORS.white, glyph: 'sparkle' },
    expenses: { bg: COLORS.orange, glyph: 'star8' },
    habit: { bg: COLORS.black, glyph: 'asterisk' },
    note: { bg: COLORS.lilac, glyph: 'burst' },
    clock: { bg: COLORS.black, glyph: 'none' },
};

function findDate(t) {
    const now = new Date();
    const upcoming = (month, day, year) => {
        const d = new Date(year || now.getFullYear(), month, day);
        if (!year && d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(d.getFullYear() + 1);
        return d.getMonth() === month ? isoDate(d) : null;
    };
    let m = t.match(/(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?/);
    if (m && +m[2] >= 1 && +m[2] <= 12) return upcoming(+m[2] - 1, +m[1], m[3] && +m[3]);
    for (let i = 0; i < 12; i++) {
        m = t.match(new RegExp(`(\\d{1,2})\\s+${MONTHS[i]}[а-я]*(?:\\s+(\\d{4}))?`));
        if (m) return upcoming(i, +m[1], m[2] && +m[2]);
    }
    m = t.match(/через (\d+) (дн|недел)/);
    if (m) {
        const d = new Date(now);
        d.setDate(d.getDate() + +m[1] * (m[2] === 'дн' ? 1 : 7));
        return isoDate(d);
    }
    if (has(t, /нов(ого|ый) год/)) return `${now.getFullYear() + 1}-01-01`;
    return null;
}

const findNumber = (t) => {
    const m = t.replace(/(\d)[\s\u00A0](?=\d{3})/g, '$1').match(/\d+/);
    return m ? Number(m[0]) : null;
};
const findCity = (t) => CITIES.find(([, re]) => re.test(t))?.[0] || null;
const splitItems = (s) => s.split(/[,;\n]|\sи\s/).map((i) => capitalize(i.trim())).filter(Boolean);

function findTitle(raw) {
    const m = raw.match(/(?:назови|название|заголовок|переименуй в|подпиши)\s*:?\s*[«"“]?([^»"”,.]{1,40})/i);
    return m ? capitalize(m[1].trim()) : null;
}

/** Правки оформления из текста. Возвращает названия того, что поменялось */
function applyStyle(config, t) {
    const s = config.style;
    const done = [];
    const colors = COLOR_RULES.map(([name, re]) => [name, t.search(re)]).filter(([, at]) => at >= 0).sort((a, b) => a[1] - b[1]).map(([name]) => name);
    if (colors.length) {
        s.bg = COLORS[colors[0]];
        const gradient = has(t, /градиент|перелив/);
        s.bg2 = gradient ? COLORS[colors[1]] || mix(s.bg, inkFor(s.bg) === '#FFFFFF' ? '#FFFFFF' : COLORS.blue, 0.45) : null;
        done.push('цвет');
    } else if (has(t, /градиент|перелив/)) {
        s.bg2 = has(t, /без градиент|убери градиент/) ? null : mix(s.bg, inkFor(s.bg) === '#FFFFFF' ? '#FFFFFF' : COLORS.blue, 0.45);
        done.push('градиент');
    } else if (has(t, /друг(ой|ого|им) цвет|(поменяй|смени|измени) цвет/)) {
        const palette = ['blue', 'lime', 'orange', 'purple', 'pink', 'green', 'black', 'yellow'].map((n) => COLORS[n]).filter((c) => c !== s.bg);
        s.bg = pickRandom(palette);
        s.bg2 = null;
        done.push('цвет');
    }
    if (has(t, /темнее|потемн|т[её]мн(ый|ая|ым|ую)(?!-)/) && !colors.length) {
        s.bg = mix(s.bg, '#000000', 0.4);
        if (s.bg2) s.bg2 = mix(s.bg2, '#000000', 0.4);
        done.push('цвет');
    }
    if (has(t, /светлее|посветл|светл(ый|ая|ым|ую)/) && !colors.length) {
        s.bg = mix(s.bg, '#FFFFFF', 0.4);
        if (s.bg2) s.bg2 = mix(s.bg2, '#FFFFFF', 0.4);
        done.push('цвет');
    }
    if (has(t, /зерн|текстур|шум/)) {
        s.grain = !has(t, /без|убери/);
        done.push('текстуру');
    }

    const scaleAt = SCALES.indexOf(s.scale);
    if (has(t, /крупн|больш(ие|ой|ими) (цифр|шрифт|текст)|увелич/)) {
        s.scale = SCALES[Math.min(2, scaleAt + 1)];
        done.push('размер текста');
    } else if (has(t, /мельче|мелк|маленьк(ие|ий|ими) (цифр|шрифт|текст)|уменьш/)) {
        s.scale = SCALES[Math.max(0, scaleAt - 1)];
        done.push('размер текста');
    }
    if (has(t, /остр|прям(ые|ыми) угл|квадратн|без скругл/)) {
        s.radius = 6;
        done.push('углы');
    } else if (has(t, /скругл|округл(ые|ыми|ее) угл|круглее/)) {
        s.radius = Math.min(RADIUS[1], Math.max(32, s.radius + 10));
        done.push('углы');
    }
    if (has(t, /просторн|воздух|больше отступ/)) {
        s.padding = Math.min(PADDING[1], s.padding + 6);
        done.push('отступы');
    } else if (has(t, /плотн|компактн|меньше отступ/)) {
        s.padding = Math.max(PADDING[0], s.padding - 5);
        done.push('отступы');
    }

    const font = [
        ['serif', /засечк|serif|книжн|журнальн/], ['mono', /моноширин|код(а|овый)|mono/], ['wide', /широк(ий|им) шрифт|футурист|unbounded/],
        ['rounded', /округл(ый|ым) шрифт|мягк(ий|им) шрифт|nunito/], ['noto', /обычн(ый|ым) шрифт|noto/],
    ].find(([, re]) => re.test(t))?.[0] || (has(t, /друг(ой|им) шрифт|(поменяй|смени) шрифт/)
        ? pickRandom(['rounded', 'wide', 'serif', 'mono'].filter((f) => f !== s.font)) : null);
    if (font) {
        s.font = font;
        done.push('шрифт');
    }

    const align = [['center', /по центру|в центр|посередине/], ['left', /слева|влево|по левому/], ['right', /справа|вправо|по правому/]].find(([, re]) => re.test(t))?.[0];
    if (align) {
        s.align = align;
        if (align === 'center') s.layout = 'center';
        else if (s.layout === 'center') s.layout = 'bottom';
        done.push('расположение');
    }
    if (has(t, /наверх|сверху|вверх/)) {
        s.layout = 'top';
        done.push('расположение');
    } else if (has(t, /вниз|снизу/)) {
        s.layout = 'bottom';
        done.push('расположение');
    }

    const glyph = [
        ['none', /(без|убери) (фигур|значк|иконк|звезд|искр)/], ['burst', /взрыв|солнц/], ['asterisk', /астериск|снежинк|звёздочк|звездочк/],
        ['star', /звезд/], ['sparkle', /искр|бл[её]ск/],
    ].find(([, re]) => re.test(t))?.[0];
    if (glyph) {
        s.glyph = glyph;
        done.push('фигуру');
    }
    return done;
}

function findSize(t) {
    if (has(t, /2\s*[xх×на]+\s*2|больш(ой|ую|ая) (виджет|плитк|квадрат)/)) return '2x2';
    if (has(t, /2\s*[xх×на]+\s*1|длинн|вытянут|широк(ий|ую|ая) (виджет|плитк)/)) return '2x1';
    if (has(t, /1\s*[xх×на]+\s*1|маленьк(ий|ую|ая) (виджет|плитк|квадрат)/)) return '1x1';
    return null;
}
// Размер плитки («2x2») не должен попасть в числа и даты
const withoutSize = (t) => t.replace(/[12]\s*[xх×]\s*[12]/g, ' ');

const COUNTERS = [
    [/вод|стакан/, 'Стаканов воды', 8, 1], [/шаг/, 'Шагов', 10000, 500], [/отжим/, 'Отжиманий', 50, 10],
    [/страниц|чтен|книг/, 'Страниц', 30, 5], [/кофе/, 'Чашек кофе', 3, 1], [/калор/, 'Калорий', 2000, 100],
];
const HABITS = [[/заряд/, 'Зарядка'], [/медит/, 'Медитация'], [/чита|чтен/, 'Чтение'], [/бег/, 'Бег'], [/англ/, 'Английский'], [/сон|спать/, 'Лечь вовремя']];

/** Собрать виджет с нуля. null — подходящего готового блока нет */
export function compose(prompt) {
    const raw = prompt.trim();
    const t = raw.toLowerCase();
    const type = TYPE_RULES.find(([, re]) => re.test(t))?.[0];
    if (!type) return null;

    const plain = withoutSize(t);
    const tail = raw.includes(':') ? raw.slice(raw.indexOf(':') + 1).trim() : '';
    const config = normalizeConfig({ type, title: findTitle(raw) || undefined, style: BASE_STYLES[type], options: {} });
    const titled = Boolean(findTitle(raw));

    if (type === 'weather') {
        const named = raw.match(/(?:\sв|\sво|\sдля|город)\s+([А-ЯЁA-Z][\p{L}-]+)/u);
        config.options.city = findCity(t) || named?.[1] || 'Бишкек';
    }
    if (type === 'counter') {
        const known = COUNTERS.find(([re]) => re.test(t));
        const [, name, goal, step] = known || [null, 'Счётчик', 0, 1];
        const topic = raw.match(/(?:трекер|сч[её]тчик)\s+(?!на\s|до\s)([\p{L}]+)/iu)?.[1];
        if (!titled) config.title = known ? name : capitalize(topic || name);
        config.options = { goal: findNumber(plain) ?? goal, step, daily: true };
    }
    if (type === 'countdown') {
        const date = findDate(plain);
        const event = raw.match(/(?:^|\s)до\s+([^,.:]+)/i)?.[1]
            .replace(/\s*\d{1,2}[.\s].*$/, '').replace(/\s+(через|лаймов|син|красн|ч[её]рн|бел|с\s|в\s).*$/i, '').trim();
        if (!titled) config.title = event ? `До ${event}` : 'До события';
        if (date) config.options.date = date;
    }
    if (type === 'todo') {
        config.options.items = tail ? splitItems(tail) : [];
        if (!titled) config.title = has(t, /покуп/) ? 'Покупки' : 'Дела на сегодня';
    }
    if (type === 'expenses') {
        config.options.currency = [['₽', /рубл|₽/], ['₸', /тенге|₸/], ['$', /доллар|\$/], ['€', /евро|€/]].find(([, re]) => re.test(t))?.[0] || 'сом';
    }
    if (type === 'habit' && !titled) config.title = HABITS.find(([re]) => re.test(t))?.[1] || (tail ? capitalize(tail) : 'Привычка');
    if (type === 'note') config.options.text = tail;

    applyStyle(config, tail ? t.slice(0, t.indexOf(':')) : t);
    config.size = findSize(t) || TYPES[type].size;
    const needsDate = type === 'countdown' && !findDate(plain);
    return {
        config: normalizeConfig(config),
        reply: needsDate ? 'Дату не нашёл, поставил Новый год. Напиши, например: «дата 20 мая»' : 'Готово. Можно доработать репликой',
    };
}

/** Доработать готовый виджет. null — реплику не понял */
export function refine(current, message) {
    const raw = message.trim();
    const t = raw.toLowerCase();
    const config = structuredClone(current);
    const done = [];

    // «Добавь дело: …» — это содержимое, слова внутри не должны менять оформление
    const add = config.type === 'todo' && raw.match(/^(?:добавь|допиши)(?:\s+(?:дело|дела|задачу|задачи|пункт|в список))?\s*:?\s+(.+)/i);
    if (add) {
        config.options.items = [...config.options.items, ...splitItems(add[1])];
        return { config: normalizeConfig(config), reply: 'Добавил в список' };
    }
    const title = findTitle(raw);
    if (title) {
        config.title = title;
        return { config: normalizeConfig(config), reply: 'Поменял название' };
    }

    const size = findSize(t);
    if (size && size !== config.size) {
        config.size = size;
        done.push('размер');
    }
    const plain = withoutSize(t);
    if (config.type === 'weather' && findCity(t)) {
        config.options.city = findCity(t);
        done.push('город');
    }
    if (config.type === 'countdown' && findDate(plain)) {
        config.options.date = findDate(plain);
        done.push('дату');
    }
    if (config.type === 'counter' && has(t, /цель|норм|до \d/) && findNumber(plain) !== null) {
        config.options.goal = findNumber(plain);
        done.push('цель');
    }
    done.push(...applyStyle(config, t));
    if (!done.length) return null;
    return { config: normalizeConfig(config), reply: `Поменял ${[...new Set(done)].join(', ')}` };
}
