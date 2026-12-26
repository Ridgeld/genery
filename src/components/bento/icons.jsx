import React from 'react';
import styles from './Bento.module.scss';

const PATHS = {
    arrow: <path d="M5 12H19M12.5 5.5L19 12L12.5 18.5" />,
    back: <path d="M19 12H5M11.5 5.5L5 12L11.5 18.5" />,
    eye: <><path d="M2.5 12C4.5 7.5 8 5.5 12 5.5S19.5 7.5 21.5 12C19.5 16.5 16 18.5 12 18.5S4.5 16.5 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
    eyeOff: <><path d="M2.5 12C4.5 7.5 8 5.5 12 5.5S19.5 7.5 21.5 12C19.5 16.5 16 18.5 12 18.5S4.5 16.5 2.5 12Z" /><circle cx="12" cy="12" r="3" /><path d="M4.5 4.5L19.5 19.5" /></>,
    settings: <><path d="M4 7H14M18 7H20M4 17H6M10 17H20" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
    pencil: <path d="M4 20L5 15.5L16.5 4L20 7.5L8.5 19L4 20Z" />,
    link: <path d="M10 14A4 4 0 0 0 15.7 14L19 10.7A4 4 0 0 0 13.3 5L12 6.3M14 10A4 4 0 0 0 8.3 10L5 13.3A4 4 0 0 0 10.7 19L12 17.7" />,
    camera: <><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8L9.5 5H14.5L16 7H18.5A1.5 1.5 0 0 1 20 8.5V17.5A1.5 1.5 0 0 1 18.5 19H5.5A1.5 1.5 0 0 1 4 17.5Z" /><circle cx="12" cy="13" r="3.2" /></>,
    home: <path d="M4 11L12 4L20 11V19A1 1 0 0 1 19 20H5A1 1 0 0 1 4 19Z" />,
    search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16L20.5 20.5" /></>,
    chat: <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5H18.5A1.5 1.5 0 0 1 20 6.5V15A1.5 1.5 0 0 1 18.5 16.5H10L6 20V16.5H5.5A1.5 1.5 0 0 1 4 15Z" />,
    picture: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M4 16L9 11L17 19.5" /><circle cx="15" cy="9" r="1" /></>,
    menu: <path d="M4 7H20M4 12H20M4 17H20" />,
    plus: <path d="M12 5V19M5 12H19" />,
    minus: <path d="M5 12H19" />,
    close: <path d="M6 6L18 18M18 6L6 18" />,
    trash: <path d="M4 7H20M9.5 7V4.5H14.5V7M6 7L7 20H17L18 7M10 11V16M14 11V16" />,
    check: <path d="M5 12.5L10 17.5L19.5 7" />,
    warning: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12.5M12 16H12.01" /></>,
    shuffle: <path d="M20 11A8 8 0 0 0 5.6 7.5L4 9.5M4 4.5V9.5H9M4 13A8 8 0 0 0 18.4 16.5L20 14.5M20 19.5V14.5H15" />,
};

export default function Icon({ name }) {
    return <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;
}
