import React, { useContext } from 'react';
import { ElementContext } from '../../../providers/ElementProvider.jsx';
import { getBlockIcon } from '../../../block/blockIcons.jsx';
import Glyph from '../custom/Glyph.jsx';
import { inkFor } from '../custom/config.js';
import { customIdOf, isCustomType, useCustomWidgets } from '../custom/store.js';
import { WIDGET_CATALOG, isWidgetId, widgetType } from '../homeWidgets.js';

const QuoteIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 13.5C3 9 5.4 6 9.5 5V7.6C7.6 8.3 6.6 9.5 6.4 11H10V18H3ZM13.5 13.5C13.5 9 15.9 6 20 5V7.6C18.1 8.3 17.1 9.5 16.9 11H20.5V18H13.5Z" /></svg>
);
const QrIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" />
        <path d="M14 15H17V21M21 14V17M21 21H20" />
    </svg>
);
const ICONS = { quote: <QuoteIcon />, 'lesson-qr': <QrIcon /> };

// Цвет темы бывает градиентом: цвет текста подбираем по первому цвету в нём
const inkOn = (background) => inkFor(/#[0-9a-f]{6}/i.exec(background || '')?.[0] || '#121316');

/** infoOf(tileId) → { name, background, ink, icon } — как показать плитку мини-карточкой */
export function useTileInfo(baseTiles) {
    const { theme } = useContext(ElementContext);
    const custom = useCustomWidgets();

    return (id) => {
        if (!isWidgetId(id)) {
            const tile = baseTiles.find((t) => t.id === id);
            if (!tile) return null;
            const background = theme[tile.color] || theme.first_color;
            return { name: tile.name, background, ink: inkOn(background), icon: ICONS[id] || getBlockIcon(tile.link, tile.name) };
        }
        const type = widgetType(id);
        if (isCustomType(type)) {
            const config = custom[customIdOf(type)]?.config;
            if (!config) return null;
            const { bg, bg2, glyph } = config.style;
            return {
                name: config.title,
                background: bg2 ? `linear-gradient(145deg, ${bg}, ${bg2})` : bg,
                ink: inkFor(bg, bg2),
                icon: <Glyph name={glyph === 'none' ? 'sparkle' : glyph} />,
            };
        }
        const item = WIDGET_CATALOG.find((w) => w.type === type);
        if (!item) return null;
        const background = theme.block_first_color || theme.first_color;
        return { name: item.name, background, ink: inkOn(background), icon: ICONS[type] };
    };
}
