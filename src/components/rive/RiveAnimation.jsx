import React, { useState } from 'react';
import { useRive } from '@rive-app/react-canvas';

// Обёртка над Rive. Файлы анимаций кладём в public/animations/<name>.riv.
// Если файла нет или он не загрузился, компонент ничего не рисует,
// поэтому экран не ломается, пока анимация ещё не готова.
function RiveCanvas({ src, stateMachine, className, style, onError }) {
    const { RiveComponent } = useRive({
        src,
        stateMachine,
        autoplay: true,
        onLoadError: onError
    });
    return <RiveComponent className={className} style={style} />;
}

export default function RiveAnimation({ name, stateMachine = 'State Machine 1', className, style }) {
    const [failed, setFailed] = useState(false);
    if (failed || !name) return null;
    const src = `${import.meta.env.BASE_URL}animations/${name}.riv`;
    return (
        <RiveCanvas
            src={src}
            stateMachine={stateMachine}
            className={className}
            style={style}
            onError={() => setFailed(true)}
        />
    );
}
