// Погода с Open-Meteo: ключ не нужен, запросы идут прямо из браузера.
// Бесплатный доступ только для некоммерческого использования.
import { useEffect, useState } from 'react';

const CACHE_KEY = 'genery.weather';
const FRESH_MS = 20 * 60 * 1000;

const CONDITIONS = [
    [[0], 'Ясно'], [[1], 'Почти ясно'], [[2], 'Переменная облачность'], [[3], 'Пасмурно'], [[45, 48], 'Туман'],
    [[51, 53, 55, 56, 57], 'Морось'], [[61, 63, 65, 66, 67], 'Дождь'], [[71, 73, 75, 77], 'Снег'],
    [[80, 81, 82], 'Ливень'], [[85, 86], 'Снегопад'], [[95, 96, 97, 99], 'Гроза'],
];
const conditionOf = (code) => CONDITIONS.find(([codes]) => codes.includes(code))?.[1] || '';

const readCache = () => {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch { return {}; }
};

const getJson = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Open-Meteo: ${response.status}`);
    return response.json();
};

const pending = {};
async function loadWeather(city) {
    const key = city.toLowerCase();
    const cached = readCache()[key];
    let place = cached?.place;
    if (!place) {
        const search = async (name) => (await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=ru&format=json`)).results?.[0];
        // «в Самарканде» → «Самарканд»: если город не нашёлся, пробуем без падежного окончания
        const hit = await search(city) || (/[аеуиыя]$/i.test(city) && city.length > 4 ? await search(city.slice(0, -1)) : null);
        if (!hit) return { notFound: true };
        place = { name: hit.name, latitude: hit.latitude, longitude: hit.longitude };
    }
    const forecast = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}`
        + '&current=temperature_2m,apparent_temperature,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4');
    const weather = {
        place,
        at: Date.now(),
        temp: Math.round(forecast.current.temperature_2m),
        feels: Math.round(forecast.current.apparent_temperature),
        condition: conditionOf(forecast.current.weather_code),
        days: forecast.daily.time.map((date, i) => ({
            date,
            max: Math.round(forecast.daily.temperature_2m_max[i]),
            min: Math.round(forecast.daily.temperature_2m_min[i]),
            condition: conditionOf(forecast.daily.weather_code[i]),
        })),
    };
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...readCache(), [key]: weather })); } catch { /* нет места */ }
    return weather;
}

/** { weather, error }: пока грузится — оба пустые; без сети показываем последние сохранённые данные */
export function useWeather(city) {
    const [state, setState] = useState({ city, weather: readCache()[city.toLowerCase()] || null, error: null });

    useEffect(() => {
        let cancelled = false;
        const refresh = async () => {
            const cached = readCache()[city.toLowerCase()] || null;
            setState({ city, weather: cached, error: null });
            if (cached && Date.now() - cached.at < FRESH_MS) return;
            try {
                pending[city] = pending[city] || loadWeather(city).finally(() => { delete pending[city]; });
                const weather = await pending[city];
                if (cancelled) return;
                setState(weather.notFound
                    ? { city, weather: null, error: 'Город не найден' }
                    : { city, weather, error: null });
            } catch (error) {
                console.error('Погода не загрузилась', error);
                if (!cancelled) setState({ city, weather: cached, error: cached ? null : 'Нет связи с погодой' });
            }
        };
        refresh();
        const id = setInterval(refresh, FRESH_MS);
        return () => { cancelled = true; clearInterval(id); };
    }, [city]);

    return state;
}
