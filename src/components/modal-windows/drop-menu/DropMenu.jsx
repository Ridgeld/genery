import React, { useContext } from 'react';
import styles from './DropMenu.module.scss';
import { Motion } from '../../../motion/Motion.jsx';
import { ElementContext } from '../../../providers/ElementProvider';
import items from './DropMenu';
import parse from "html-react-parser";


function DropMenu({isShow, onClick}){
    const { theme, setElementColors } = useContext(ElementContext);

    const handleItemClick = (id) => {
        onClick(id)
    };

    return(
        <Motion className={styles['body']}
            show={isShow}
            from={{ autoAlpha: 0, scale: 0.85 }}
            duration={0.2}
            style={{
                background: theme.element_second_color,
                boxShadow: `0 5px 10px 5px ${theme.shadow_color}`,
            }}>
            {items.map((item, index) => {
                const iconWithThemeColor = item.icon.replace(/{theme.text_first_color}/g, theme.text_first_color);
                return(
                    <div className={styles['item-body']}
                        key={index}
                        onClick={() => handleItemClick(item.id)}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = theme.active_element_color;
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'none';
                        }}>
                        <div className={styles['item-info']}>
                            <div className={styles['item-icon']}>
                                {parse(iconWithThemeColor)}
                            </div>
                            <div className={styles['item-name']}
                                style={{
                                    color: theme.text_first_color
                                }}>
                                {item.name}
                            </div>
                        </div>
                    </div>
                )   
            })}
        </Motion>
    )
}
export default DropMenu