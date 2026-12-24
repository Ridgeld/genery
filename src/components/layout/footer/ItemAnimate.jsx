import React, { useContext } from 'react';
import styles from './Footer.module.scss'
import Pill from '../../../motion/Pill.jsx';
import { ElementContext } from '../../../providers/ElementProvider';

// Подложка активного пункта: переезжает к новому разделу
function ItemAnimate(){
    const { theme } = useContext(ElementContext);

    return <Pill group="footer" className={styles['item-bg']} style={{ background: theme.active_element_color }} />
}
export default ItemAnimate
