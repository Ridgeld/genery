import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { confirmPasswordReset } from "firebase/auth";
import { useAuth } from "../../../providers/Authprovired";
import { Field } from "../../bento/Bento.jsx";
import AuthScreen from "../AuthScreen.jsx";
import { authErrorText, MIN_PASSWORD } from "../authErrors.js";


export default function NewPassword() {
    const [firstPassword, setFirstPassword] = useState('');
    const [secondPassword, setSecondPassword] = useState('');
    const [done, setDone] = useState("");
    const [isSending, setIsSending] = useState(false);
    const location = useLocation();
    const oobCode = new URLSearchParams(location.search).get("oobCode"); // код из письма
    const [error, setError] = useState(oobCode ? "" : "Ссылка неполная, откройте её из письма ещё раз");

    const { ga } = useAuth();
    const navigateTo = useNavigate();

    // Пароль сменён: через 3 секунды открываем вход
    useEffect(() => {
        if (!done) return;
        const timer = setTimeout(() => navigateTo('/sign-in'), 3000);
        return () => clearTimeout(timer);
    }, [done]);

    const handleSetNewPassword = async (e) => {
        e.preventDefault();
        if (isSending || done) return;
        if (!oobCode) {
            setError('Ссылка неполная, откройте её из письма ещё раз');
            return;
        }
        if (firstPassword.length < MIN_PASSWORD) {
            setError(`Пароль слишком короткий, нужно минимум ${MIN_PASSWORD} символов`);
            return;
        }
        if (firstPassword !== secondPassword) {
            setError('Пароли не совпадают');
            return;
        }
    
        setError('');
        setIsSending(true);
        try {
            await confirmPasswordReset(ga, oobCode, firstPassword);
            setDone('Пароль изменён, открываем вход');
        } catch (error) {
            setError(authErrorText(error));
        } finally {
            setIsSending(false);
        }
    };
    
    return (
        <AuthScreen
            title={'Новый\nпароль'}
            error={error}
            done={done}
            submit='Сохранить пароль'
            busy={isSending && 'Сохраняем…'}
            onSubmit={handleSetNewPassword}
            link={{ hint: 'Вспомнили пароль?', label: 'Войти', onClick: () => navigateTo('/sign-in') }}>
            <Field
                label='Новый пароль'
                type='password'
                autoComplete='new-password'
                placeholder={`Минимум ${MIN_PASSWORD} символов`}
                value={firstPassword}
                invalid={Boolean(error)}
                onChange={(e) => setFirstPassword(e.target.value)}/>
            <Field
                label='Повторите пароль'
                type='password'
                autoComplete='new-password'
                value={secondPassword}
                invalid={Boolean(error)}
                onChange={(e) => setSecondPassword(e.target.value)}/>
        </AuthScreen>
    );
}
