import React, { useContext, useRef, useState } from 'react';
import styles from './PromoMenu.module.scss'
import { ElementContext } from '../../../providers/ElementProvider';
import Sheet from '../../../motion/Sheet.jsx';
import { useAuth } from "../../../providers/Authprovired.jsx";
import { db } from '../../../../firebase';
import { doc, getDoc } from 'firebase/firestore';


// ТЕСТИРОВАНИЕ СЕМАНТИКИ И ТЭГОВ
function PromoMenu({isShow, setShow, onClick}){
    const { theme, setThemeById, elementColors, setElementColors } = useContext(ElementContext);
    const { authUser } = useAuth();
    const [promoValues, setPromoValues] = useState(Array(6).fill(''));
    const [promo, setPromo] = useState([]);
    const [disable, setDisable] = useState(true);

    const [promoName, setPromoName] = useState();
    const [promoMoney, setPromoMoney] = useState();

    const inputRefs = useRef([]);

    const inputChange = (e, index) => {
        const value = e.target.value;
        const newPromoValues = [...promoValues];
        newPromoValues[index] = value;
        setPromoValues(newPromoValues);
    
        if (value.length === 1 && index < inputRefs.current.length - 1) {
          inputRefs.current[index + 1].focus();
        } else if (value.length === 0 && index > 0) {
          inputRefs.current[index - 1].focus();
        }
    
        const filledValues = newPromoValues.filter(val => val !== '');
        setDisable(filledValues.length < 6);
    };

    const parsePromoDate = (dateString, timeString) => {
        const [day, month, year] = dateString.split('.').map(Number);
        const [hours, minutes] = timeString.split(':').map(Number);
    
        return new Date(year, month - 1, day, hours, minutes);
    };

    const handleButtonClick = async () => {
        setPromoValues(Array(6).fill(''));
        setDisable(true);
        const promoCode = promoValues.join('').toUpperCase();
        const docRef = doc(db, 'promocodes', promoCode);
        const docSnap = await getDoc(docRef);
    
        if (docSnap.exists()) {
          const promoData = docSnap.data();
          const promoExpiryDate = parsePromoDate(promoData.time.data, promoData.time.time);// Преобразование времени из базы данных
          const currentDate = new Date();
            
          if (promoExpiryDate > currentDate) {
            onClick('found', promoData.money)
            // alert(`Промокод действителен. Сумма: ${promoData.money}`);
            // setSlipData({
            //     isShow: true,
            //     text: `Промокод действителен. Ваш баланс пополнен на ${promoData.money}`
            // })
            setShow(false);
          } else {
                onClick('time exist', 0)
            // alert(`Промокод истёк. текущая дата:  ${currentDate} дата промокода: ${promoData.time}  `);
            // setSlipData({
            //     isShow: true,
            //     text: `Промокод истёк`
            // })
          }
        } else {
            onClick('not found', 0)
        //   alert('Промокод не найден.');
        //   setSlipData({
        //     isShow: true,
        //     text: `Промокод не найден`
        // })
        }
    };
    return(
        <Sheet
            open={isShow}
            onClose={() => setShow(false)}
            backdropClassName={styles['overlay']}
            className={styles['menu-wrapper']}
            label="Промокод"
            style={{
                background: theme.element_first_color
            }}>
                <div className={styles['grip']} data-sheet-grip>
                    <div className={styles['line']}
                        style={{
                            background: theme.element_second_color,
                        }}></div>
                </div>
                <div className={styles['content-wrapper']}>
                    <h3 className={styles['menu-title']}
                        style={{
                            color: theme.text_first_color
                        }}>Промокод</h3>
                    <div className={styles['content']}>
                        {promoValues.map((val, index) => (
                            <input
                            key={index}
                            type="text"
                            className={styles['input-promo']}
                            style={{
                                color: theme.text_first_color,
                                background: theme.element_second_color,
                                '--focusColor': theme.gradient_first_color,
                            }}
                            maxLength={1}
                            value={val}
                            onChange={(e) => inputChange(e, index)}
                            ref={el => inputRefs.current[index] = el}
                            />
                        ))}
                    </div>
                    <button className={styles['main-button']}
                        style={{
                            background: disable ? theme.element_second_color : theme.first_color,
                            color: theme.text_third_color,
                            // '--disableColor': theme.element_second_color
                        }}
                        disabled={disable}
                        onClick={handleButtonClick}>
                        Активировать</button>
                </div>
        </Sheet>
    )
}
export default PromoMenu