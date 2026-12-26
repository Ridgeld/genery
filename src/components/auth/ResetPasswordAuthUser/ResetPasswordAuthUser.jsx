import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { sendPasswordResetEmail } from "firebase/auth";
import { useAuth } from "../../../providers/Authprovired";
import AuthScreen from "../AuthScreen.jsx";
import { authErrorText } from "../authErrors.js";


export default function ResetPasswordAuthUser() {
    const [error, setError] = useState("");
    const [done, setDone] = useState("");
    const [isSending, setIsSending] = useState(false);
    const { authUser, ga } = useAuth();
    const navigateTo = useNavigate()

    const handleResetPassword = async (e) => {
        e.preventDefault();
        if (isSending) return;
        setError('');
        setDone('');
        setIsSending(true);
        try {
            await sendPasswordResetEmail(ga, authUser.email);
            setDone('Письмо отправлено. Проверьте почту и папку «Спам»');
        } catch (error) {
            setError(authErrorText(error));
        } finally {
            setIsSending(false);
        }
    };

    return (
        <AuthScreen
            title={'Новый\nпароль'}
            text={`Пришлём ссылку на ${authUser.email}`}
            error={error}
            done={done}
            submit='Отправить письмо'
            busy={isSending && 'Отправляем…'}
            onSubmit={handleResetPassword}
            link={{ hint: 'Передумали?', label: 'Вернуться в настройки', onClick: () => navigateTo('/settings') }}/>
    );
}
