import React, { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BentoPage, IconButton, cx } from '../../components/bento/Bento.jsx';
import Icon from '../../components/bento/icons.jsx';
import bento from '../../components/bento/Bento.module.scss';
import Glyph from '../../components/widgets/custom/Glyph.jsx';
import { formatNumber, plural } from '../../components/widgets/custom/data.js';
import OwnDishes from './OwnDishes.jsx';
import { MENU, addDish, changeCount, changePrice, countDish, loadDishes, saveDishes, totalsOf, updateLines } from './order.js';
import styles from './OrderCalculator.module.scss';

function OrderCalculator() {
    const navigateTo = useNavigate();
    const [lines, setLines] = useState([]);
    const [dishes, setDishes] = useState(loadDishes); // свои блюда
    const [isOwnOpen, setIsOwnOpen] = useState(false);
    const { count, price, litres } = totalsOf(lines);
    const closeOwn = useCallback(() => setIsOwnOpen(false), []);

    const changeDishes = (next) => {
        setDishes(next);
        saveDishes(next);
    };
    // Новое блюдо сразу попадает и в меню, и в чек: ради этого его и вводят
    const createDish = (dish) => {
        changeDishes([...dishes, dish]);
        setLines((list) => addDish(list, dish));
        closeOwn();
    };
    const updateDish = (dish) => {
        const before = dishes.find((d) => d.id === dish.id);
        changeDishes(dishes.map((d) => (d.id === dish.id ? dish : d)));
        setLines((list) => updateLines(list, before, dish));
    };

    return (
        <BentoPage as='main' nav='home'>
            <header className={styles.header}>
                <IconButton icon='back' label='Назад' onClick={() => navigateTo('/menu')}/>
                <h1>Калькулятор заказа</h1>
                {count > 0 && <IconButton icon='trash' label='Очистить чек' onClick={() => setLines([])}/>}
            </header>

            <section className={cx(bento.tile, bento.blue, styles.total)} aria-live='polite' data-tile>
                <Glyph name='sparkle'/>
                <small>{count > 0 ? `Итого за ${count} ${plural(count, ['позицию', 'позиции', 'позиций'])}` : 'Итого'}</small>
                <strong className={price > 999999 ? styles.long : undefined}>{formatNumber(price)} с</strong>
                <p>{count > 0 ? `Сушняка на всех: ${litres.map(formatNumber).join('–')} л` : 'Выбери, что закажете'}</p>
            </section>

            <div className={styles.menu} data-tile>
                {[...MENU, ...dishes].map((dish) => {
                    const added = countDish(lines, dish.name);
                    return (
                        <button
                            key={dish.name}
                            type='button'
                            className={cx(bento.plain, styles.dish)}
                            aria-label={`Добавить: ${dish.name}, ${dish.price} с${added ? `, в чеке ${added}` : ''}`}
                            onClick={() => setLines((list) => addDish(list, dish))}>
                            <span><b>{dish.name}</b><small>{formatNumber(dish.price)} с</small></span>
                            <i className={added ? styles.added : undefined}>{added || <Icon name='plus'/>}</i>
                        </button>
                    );
                })}
                <button type='button' className={cx(styles.dish, styles.own)} onClick={() => setIsOwnOpen(true)}>
                    <span>
                        <b>{dishes.length ? 'Свои блюда' : 'Своё блюдо'}</b>
                        <small>{dishes.length ? 'Добавить или изменить' : 'Название и цена'}</small>
                    </span>
                    <Icon name={dishes.length ? 'pencil' : 'plus'}/>
                </button>
            </div>
            <OwnDishes
                open={isOwnOpen}
                dishes={dishes}
                onCreate={createDish}
                onUpdate={updateDish}
                onDelete={(id) => changeDishes(dishes.filter((d) => d.id !== id))}
                onClose={closeOwn}/>

            <section className={cx(bento.card, styles.receipt)} aria-label='Чек' data-tile>
                {lines.length === 0 && <p className={styles.empty}>Чек пуст. Нажми на блюдо, чтобы добавить его</p>}
                {lines.map((line) => (
                    <div key={line.id} className={styles.line}>
                        <b>{line.name}</b>
                        <label className={styles.price}>
                            <input
                                type='text'
                                inputMode='numeric'
                                aria-label={`Цена за штуку: ${line.name}`}
                                value={line.price || ''}
                                placeholder='0'
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => setLines((list) => changePrice(list, line.id, e.target.value))}/>
                            <span>с</span>
                        </label>
                        <div className={styles.stepper}>
                            <IconButton
                                icon={line.count > 1 ? 'minus' : 'trash'}
                                label={line.count > 1 ? `Убрать одну: ${line.name}` : `Удалить из чека: ${line.name}`}
                                onClick={() => setLines((list) => changeCount(list, line.id, -1))}/>
                            <span>{line.count}</span>
                            <IconButton
                                icon='plus'
                                label={`Ещё одна: ${line.name}`}
                                onClick={() => setLines((list) => changeCount(list, line.id, 1))}/>
                        </div>
                    </div>
                ))}
            </section>
        </BentoPage>
    );
}

export default OrderCalculator;
