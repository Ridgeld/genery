// Firebase отдаёт ошибки кодами и английским текстом, людям показываем эти
const messages = {
    'auth/invalid-credential': 'Неверный email или пароль',
    'auth/invalid-login-credentials': 'Неверный email или пароль',
    'auth/wrong-password': 'Неверный email или пароль',
    'auth/user-not-found': 'Неверный email или пароль',
    'auth/invalid-email': 'Проверьте email, в нём ошибка',
    'auth/missing-email': 'Введите email',
    'auth/missing-password': 'Введите пароль',
    'auth/weak-password': 'Пароль слишком короткий, нужно минимум 6 символов',
    'auth/email-already-in-use': 'Этот email уже зарегистрирован, попробуйте войти',
    'auth/user-disabled': 'Аккаунт заблокирован',
    'auth/too-many-requests': 'Слишком много попыток, попробуйте позже',
    'auth/network-request-failed': 'Нет связи, проверьте интернет',
    'auth/expired-action-code': 'Ссылка устарела, запросите новое письмо',
    'auth/invalid-action-code': 'Ссылка уже использована или устарела, запросите новое письмо',
};

export const MIN_PASSWORD = 6;

export function authErrorText(error) {
    return messages[error?.code] || 'Что-то пошло не так, попробуйте ещё раз';
}
