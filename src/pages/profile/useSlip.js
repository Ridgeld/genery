import { useCallback, useEffect, useState } from 'react';

/** Короткое уведомление, которое само исчезает: [данные для SlipNotification, показать(текст)] */
export default function useSlip() {
    const [slip, setSlip] = useState({ isShow: false, text: '' });

    useEffect(() => {
        if (!slip.isShow) return undefined;
        const timer = setTimeout(() => setSlip({ isShow: false, text: '' }), 1500);
        return () => clearTimeout(timer);
    }, [slip]);

    const show = useCallback((text) => setSlip({ isShow: true, text }), []);
    return [slip, show];
}
