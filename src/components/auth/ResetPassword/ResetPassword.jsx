import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { sendPasswordResetEmail } from "firebase/auth";
import { useAuth } from "../../../providers/Authprovired";
import { Field } from "../../bento/Bento.jsx";
import AuthScreen from "../AuthScreen.jsx";
import { authErrorText } from "../authErrors.js";


export default function ResetPassword() {
    const [email, setEmail] = useState("");
    const [error, setError] = useState("");
    const [done, setDone] = useState("");
    const [isSending, setIsSending] = useState(false);
    const { ga } = useAuth();
    const navigateTo = useNavigate()

    const handleResetPassword = async (e) => {
        e.preventDefault();
        if (isSending) return;
        setDone('');
        if (!email) {
            setError('Введите email');
            return;
        }
        setError('');
        setIsSending(true);
        try {
            await sendPasswordResetEmail(ga, email);
            setDone('Письмо отправлено. Проверьте почту и папку «Спам»');
        } catch (error) {
            setError(authErrorText(error));
        } finally {
            setIsSending(false);
        }
    };

    return (
        <AuthScreen
            title={'Вернём\nдоступ'}
            text='Пришлём на почту ссылку для нового пароля'
            error={error}
            done={done}
            submit='Отправить письмо'
            busy={isSending && 'Отправляем…'}
            onSubmit={handleResetPassword}
            link={{ hint: 'Вспомнили пароль?', label: 'Войти', onClick: () => navigateTo('/sign-in') }}>
            <Field
                label='Email'
                type='email'
                autoComplete='email'
                placeholder='name@mail.kg'
                value={email}
                invalid={Boolean(error)}
                onChange={(e) => setEmail(e.target.value)}/>
        </AuthScreen>
    );
}
