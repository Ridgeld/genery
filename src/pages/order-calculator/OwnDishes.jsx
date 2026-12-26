import React, { useEffect, useState } from 'react';
import { BentoSheet, Field, IconButton, MainButton } from '../../components/bento/Bento.jsx';
import Icon from '../../components/bento/icons.jsx';
import bento from '../../components/bento/Bento.module.scss';
import { formatNumber } from '../../components/widgets/custom/data.js';
import { MAX_NAME, checkDish, parsePrice } from './order.js';
import styles from './OrderCalculator.module.scss';

const EMPTY = { id: null, name: '', price: '' };

/** Шторка своих блюд: форма, под ней сохранённые с правкой и удалением */
export default function OwnDishes({ open, dishes, onCreate, onUpdate, onDelete, onClose }) {
    const [form, setForm] = useState(EMPTY); // id есть, когда правим сохранённое
    const [problem, setProblem] = useState(null);

    const reset = (next = EMPTY) => {
        setForm(next);
        setProblem(null);
    };
    useEffect(() => { if (open) reset(); }, [open]);

    const change = (patch) => {
        setForm({ ...form, ...patch });
        setProblem(null);
    };

    const submit = (e) => {
        e.preventDefault();
        const { dish, ...failed } = checkDish(dishes, form);
        if (!dish) {
            setProblem(failed);
            return;
        }
        if (form.id) {
            onUpdate(dish);
            reset();
        } else onCreate(dish);
    };

    const remove = (id) => {
        if (id === form.id) reset();
        onDelete(id);
    };

    return (
        <BentoSheet open={open} title={form.id ? 'Изменить блюдо' : 'Своё блюдо'} onClose={onClose}>
            <form className={styles.form} onSubmit={submit} noValidate>
                <div role='alert'>
                    {problem && <p className={bento.error}><Icon name='warning'/>{problem.error}</p>}
                </div>
                <Field
                    label='Название'
                    placeholder='Например, лагман'
                    autoComplete='off'
                    maxLength={MAX_NAME}
                    value={form.name}
                    invalid={problem?.field === 'name'}
                    onChange={(e) => change({ name: e.target.value })}/>
                <Field
                    label='Цена, с'
                    placeholder='0'
                    autoComplete='off'
                    inputMode='numeric'
                    value={form.price}
                    invalid={problem?.field === 'price'}
                    onChange={(e) => change({ price: String(parsePrice(e.target.value) || '') })}/>
                <MainButton icon={form.id ? 'check' : 'plus'}>{form.id ? 'Сохранить' : 'Добавить в чек'}</MainButton>
                {form.id && <button type='button' className={styles.cancel} onClick={() => reset()}>Отменить</button>}
            </form>
            {dishes.length > 0 && (
                <ul className={styles.saved} aria-label='Сохранённые блюда'>
                    {dishes.map((dish) => (
                        <li key={dish.id}>
                            <span><b>{dish.name}</b><small>{formatNumber(dish.price)} с</small></span>
                            <IconButton icon='pencil' label={`Изменить: ${dish.name}`} onClick={() => reset({ ...dish, price: String(dish.price) })}/>
                            <IconButton icon='trash' label={`Удалить из меню: ${dish.name}`} onClick={() => remove(dish.id)}/>
                        </li>
                    ))}
                </ul>
            )}
        </BentoSheet>
    );
}
