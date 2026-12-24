import React, { useContext, useRef } from 'react';
import styles from './SlipNotification.module.scss';
import { ElementContext } from '../../../providers/ElementProvider';
import { Motion } from '../../../motion/Motion.jsx';

function SlipNotification({text, isShow}){
    const { theme } = useContext(ElementContext);
    // Текст убирают вместе с isShow: пока уведомление уезжает, показываем последний
    const shown = useRef(text);
    if (isShow) shown.current = text;
    return(
        <Motion className={styles['notif-area']} show={isShow} from={{ autoAlpha: 0 }}>
            <Motion className={styles['notif-body']}
                show={isShow}
                from={{ y: () => window.innerHeight * 0.3 }}
                duration={0.4}
                style={{
                    background: theme.element_first_color,
                    color: theme.text_first_color
                }}>
                {shown.current}
            </Motion>
        </Motion>
    )
}
export default SlipNotification