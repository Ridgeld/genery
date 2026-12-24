import React from 'react';

const line = (d) => function Icon({ size = 20 }) {
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {d}
        </svg>
    );
};

export const SunIcon = line(<><circle cx="12" cy="12" r="4" /><path d="M12 2.5V5M12 19V21.5M2.5 12H5M19 12H21.5M5.3 5.3L7 7M17 17L18.7 18.7M18.7 5.3L17 7M7 17L5.3 18.7" /></>);
export const DropIcon = line(<path d="M12 3C12 3 5.5 9.6 5.5 14.5A6.5 6.5 0 0 0 18.5 14.5C18.5 9.6 12 3 12 3Z" />);
export const HourglassIcon = line(<path d="M6 3H18M6 21H18M7 3V7L12 12L17 7V3M7 21V17L12 12L17 17V21" />);
export const CheckSquareIcon = line(<><path d="M20 11V17A3 3 0 0 1 17 20H7A3 3 0 0 1 4 17V7A3 3 0 0 1 7 4H15" /><path d="M8.5 11.5L12 15L20.5 5.5" /></>);
export const WalletIcon = line(<><path d="M18 8V5.5A1.5 1.5 0 0 0 16.5 4H5.5A2.5 2.5 0 0 0 5.5 8H19A1.5 1.5 0 0 1 20.5 9.5V18.5A1.5 1.5 0 0 1 19 20H6A3 3 0 0 1 3 17V6" /><path d="M16.5 14H16.6" /></>);
export const FlameIcon = line(<path d="M12 3C13 7 17.5 8.5 17.5 14A5.5 5.5 0 0 1 6.5 14C6.5 11.5 8 10.5 8.5 8.5C10 9.5 10.5 10.5 10.5 12C12.5 10 13 6.5 12 3Z" />);
export const ArrowUpIcon = line(<path d="M12 19V5M5.5 11.5L12 5L18.5 11.5" />);
export const CloseIcon = line(<path d="M6 6L18 18M18 6L6 18" />);
export const UndoIcon = line(<path d="M8 5L4 9L8 13M4 9H14.5A5.5 5.5 0 0 1 14.5 20H9" />);
export const CheckIcon = line(<path d="M5 12.5L10 17.5L19.5 7" />);

// Размер плитки: контур сетки 2x2 и закрашенные клетки
export function SizeIcon({ size }) {
    const [w, h] = size.split('x').map(Number);
    return (
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="5" fill="currentColor" opacity="0.25" />
            <rect x="2" y={h === 2 ? 2 : 12} width={w * 10} height={h * 10} rx="4" fill="currentColor" />
        </svg>
    );
}
