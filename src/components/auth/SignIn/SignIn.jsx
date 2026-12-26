import { signInWithEmailAndPassword } from "firebase/auth";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../providers/Authprovired";
import { Field } from "../../bento/Bento.jsx";
import AuthScreen from "../AuthScreen.jsx";
import styles from "../AuthScreen.module.scss";
import { authErrorText } from "../authErrors.js";

function SignIn(){
    const { authUser, ga } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(''); 
    const [isSending, setIsSending] = useState(false);

    const navigateTo = useNavigate();

    async function login(e){
        e.preventDefault()
        if (isSending) return;
        if (!email && !password) {
            setError('Введите email и пароль');
            return;
        } else if (!email) {
            setError('Введите email');
            return;
        } else if (!password) {
            setError('Введите пароль');
            return;
        }

        setError('');
        setIsSending(true);
        try {
            await signInWithEmailAndPassword(ga, email, password);
        } catch (error) {
            setError(authErrorText(error));
        } finally {
            setIsSending(false);
        }
    }
    useEffect(() => {
        if(authUser) navigateTo("/menu");

    }, [authUser])

    return(
        <AuthScreen
            title={'Снова\nпривет'}
            error={error}
            submit='Войти'
            busy={isSending && 'Входим…'}
            onSubmit={login}
            link={{ hint: 'Впервые здесь?', label: 'Создать аккаунт', glyph: 'burst', onClick: () => navigateTo('/sign-up') }}>
            <Field
                label='Email'
                type='email'
                autoComplete='email'
                placeholder='name@mail.kg'
                value={email}
                invalid={Boolean(error)}
                onChange={(e) => setEmail(e.target.value)}/>
            <Field
                label='Пароль'
                type='password'
                autoComplete='current-password'
                value={password}
                invalid={Boolean(error)}
                onChange={(e) => setPassword(e.target.value)}/>
            <button type='button' className={styles.textButton} onClick={() => navigateTo('/resetpassword')}>Забыли пароль?</button>
        </AuthScreen>
    )
}
export default SignIn
