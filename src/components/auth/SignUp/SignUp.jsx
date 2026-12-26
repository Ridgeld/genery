import { createUserWithEmailAndPassword } from "firebase/auth";
import React, { useState, useEffect } from "react";
import { db } from "../../../../firebase";
import { useAuth } from "../../../providers/Authprovired";
import { useNavigate } from "react-router-dom";
import { doc, setDoc } from "firebase/firestore";
import { Field } from "../../bento/Bento.jsx";
import AuthScreen from "../AuthScreen.jsx";
import AvatarPicker, { randomAvatars } from "./AvatarPicker.jsx";
import { authErrorText, MIN_PASSWORD } from "../authErrors.js";


function SignUp(){
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('')
    const [error, setError] = useState(''); 
    const [isSending, setIsSending] = useState(false);
    const { authUser, ga } = useAuth();
    const [avatars, setAvatars] = useState(randomAvatars);
    const navigateTo = useNavigate()

    async function register(e) {
        e.preventDefault();
        if (isSending) return;
        const cleanName = name.trim();
    
        // Проверка ввода
        if (!email && !password && !cleanName) {
            setError('Введите имя, email и пароль');
            return;
        } else if (!cleanName) {
            setError('Введите имя');
            return;
        } else if (!email) {
            setError('Введите email');
            return;
        } else if (!password) {
            setError('Введите пароль');
            return;
        } else if (password.length < MIN_PASSWORD) {
            setError(`Пароль слишком короткий, нужно минимум ${MIN_PASSWORD} символов`);
            return;
        }
    
        setError('');
        setIsSending(true);
        try {
            const userCredential = await createUserWithEmailAndPassword(ga, email, password);
            const user = userCredential.user;

            const userDocRef = doc(db, 'users', user.uid, 'info', 'preferences');
            await setDoc(userDocRef, {
                uid: user.uid,
                name: cleanName,
                photo: avatars[0],
                cover: 'blue',
                biography: '',
                boughtThemes: ['default'], 
                boughtColors: ['default'],
                boughtEmojies: [],
                censorState: true,  // Добавляем поле censorState
                balance: 1000, 
                followers: []             // Добавляем поле balance
            }, { merge: true });
            
            localStorage.setItem('censor', true);
            localStorage.setItem('theme', 'default');
        } catch (error) {
            setError(authErrorText(error));
            console.error("Error creating user or updating profile: ", error);
        } finally {
            setIsSending(false);
        }
    }

    useEffect(() => {
        if(authUser) navigateTo("/menu");

    }, [authUser])
    return(
        <AuthScreen
            title={'Давай\nзнакомиться'}
            color='soft'
            hero={<AvatarPicker list={avatars} onChange={setAvatars}/>}
            error={error}
            submit='Создать аккаунт'
            busy={isSending && 'Создаём аккаунт…'}
            onSubmit={register}
            link={{ hint: 'Уже есть аккаунт?', label: 'Войти', onClick: () => navigateTo('/sign-in') }}>
            <Field
                label='Имя'
                autoComplete='nickname'
                placeholder='Как тебя зовут'
                value={name}
                invalid={Boolean(error) && !name.trim()}
                onChange={(e) => setName(e.target.value)}/>
            <Field
                label='Email'
                type='email'
                autoComplete='email'
                placeholder='name@mail.kg'
                value={email}
                invalid={Boolean(error) && (!email || error.includes('email'))}
                onChange={(e) => setEmail(e.target.value)}/>
            <Field
                label='Пароль'
                type='password'
                autoComplete='new-password'
                placeholder={`Минимум ${MIN_PASSWORD} символов`}
                value={password}
                invalid={Boolean(error) && password.length < MIN_PASSWORD}
                onChange={(e) => setPassword(e.target.value)}/>
        </AuthScreen>
    )
}
export default SignUp
