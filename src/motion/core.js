// Единая точка входа в GSAP. Анимации приложения берут gsap, темп и кривые отсюда.
import { gsap } from 'gsap';

gsap.config({ nullTargetWarn: false });

/** Темп, секунды */
export const FAST = 0.18;
export const BASE = 0.3;
export const SLOW = 0.45;

export const EASE_OUT = 'power3.out';      // появление и перестановка
export const EASE_IN = 'power2.in';        // уход
export const EASE_MOVE = 'power3.inOut';   // перенос с места на место
export const EASE_POP = 'back.out(1.7)';   // лёгкий отскок для мелочей: лайк, маркер

/** В системе включено «уменьшить движение» */
export const calm = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export { gsap };
