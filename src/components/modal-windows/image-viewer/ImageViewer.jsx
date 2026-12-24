import React, { useContext, useEffect, useRef, useState } from 'react';
import styles from './ImageViewer.module.scss'
import { ElementContext } from '../../../providers/ElementProvider';
import { Motion, Presence } from '../../../motion/Motion.jsx';
import { BASE, EASE_IN, EASE_OUT, FAST, calm, gsap } from '../../../motion/core.js';
import { getDownloadURL, ref } from 'firebase/storage';
import { storage } from '../../../../firebase';

const SWIPE = 60; // пикселей: дальше фото листается

/** Миниатюра этого фото на странице: из неё фото вырастает и в неё возвращается */
function thumbOf(url, viewer) {
    return [...document.images].find((img) => {
        if (img.src !== url || viewer.contains(img)) return false;
        const r = img.getBoundingClientRect();
        return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight;
    });
}

/** Сдвиг и масштаб, при которых фото совпадает с миниатюрой */
function fitTo(img, thumb) {
    const a = img.getBoundingClientRect();
    const b = thumb.getBoundingClientRect();
    return {
        x: b.left + b.width / 2 - a.left - a.width / 2,
        y: b.top + b.height / 2 - a.top - a.height / 2,
        scale: Math.max(b.width / a.width, b.height / a.height),
    };
}

function Viewer({images, index, onClose}){
    const { theme } = useContext(ElementContext);
    const imageUrls = (Array.isArray(images) ? images : [images]).filter(Boolean);
    const [currentIndex, setCurrentIndex] = useState(index || 0);
    const viewerRef = useRef(null);
    const imageRef = useRef(null);
    const step = useRef(0);      // куда листаем: 1 вперёд, -1 назад, 0 — просмотр только открылся
    const swipe = useRef(null);
    const isMany = imageUrls.length > 1;

    // Фото загрузилось: первое вырастает из миниатюры, следующие въезжают со стороны листания
    const onLoad = () => {
        const img = imageRef.current;
        if (calm()) { gsap.set(img, { opacity: 1 }); return; }
        const thumb = !step.current && thumbOf(imageUrls[currentIndex], viewerRef.current);
        const from = step.current ? { x: step.current * 90, opacity: 0 } : thumb ? { ...fitTo(img, thumb), opacity: 1 } : { scale: 0.92, opacity: 0 };
        gsap.fromTo(img, from, { x: 0, y: 0, scale: 1, opacity: 1, duration: thumb ? 0.38 : BASE, ease: EASE_OUT, overwrite: true });
    };

    const go = (by) => {
        if (!isMany || (step.current && gsap.isTweening(imageRef.current))) return;
        step.current = by;
        gsap.to(imageRef.current, {
            x: -by * 140, opacity: 0, duration: calm() ? 0 : FAST * 0.8, ease: EASE_IN, overwrite: true,
            onComplete: () => setCurrentIndex((i) => (i + by + imageUrls.length) % imageUrls.length),
        });
    };
    const showNextPhoto = () => go(1);
    const showPrevPhoto = () => go(-1);

    const close = () => {
        const img = imageRef.current;
        const thumb = img && !calm() && thumbOf(imageUrls[currentIndex], viewerRef.current);
        if (thumb) {
            gsap.set(img, { x: 0, y: 0, scale: 1 });
            gsap.to(img, { ...fitTo(img, thumb), duration: 0.26, ease: 'power2.inOut', overwrite: true });
        }
        onClose();
    };

    const keys = useRef({});
    keys.current = { Escape: close, ArrowRight: showNextPhoto, ArrowLeft: showPrevPhoto };
    useEffect(() => {
        const onKey = (e) => keys.current[e.key]?.();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const onPointerDown = (e) => {
        if (e.button) return;
        gsap.getTweensOf(imageRef.current).forEach((tween) => tween.progress(1)); // перехватили на лету
        swipe.current = { id: e.pointerId, x: e.clientX };
        e.currentTarget.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e) => {
        if (swipe.current?.id !== e.pointerId) return;
        const x = e.clientX - swipe.current.x;
        gsap.set(imageRef.current, { x: isMany ? x : x * 0.25 });
    };
    // Палец влево — следующее фото, вправо — предыдущее
    const onPointerUp = (e) => {
        if (swipe.current?.id !== e.pointerId) return;
        const x = e.clientX - swipe.current.x;
        swipe.current = null;
        if (e.type === 'pointerup' && isMany && Math.abs(x) > SWIPE) go(x < 0 ? 1 : -1);
        else if (x) gsap.to(imageRef.current, { x: 0, duration: BASE, ease: EASE_OUT });
    };

    // const download = () => {
    //     console.log(imageUrls[currentIndex]);
    //     const link = document.createElement('a');
    //     link.href = imageUrls[currentIndex];
    //     link.download = '5'; // Задаем имя файла для скачивания
    //     link.click(); // Инициируем клик по ссылке
    // }
    const convertFirebaseUrlToPath = (url) => {
        // Декодируем URL, чтобы получить читабельный путь
        const decodedUrl = decodeURIComponent(url);
    
        // Определяем путь до файла в URL
        const pathStart = decodedUrl.indexOf('post_photos/');
        const pathEnd = decodedUrl.indexOf('?alt=media');
        
        if (pathStart === -1 || pathEnd === -1) {
            throw new Error('Не удалось найти путь в URL');
        }
    
        // Извлекаем путь
        const filePath = decodedUrl.substring(pathStart, pathEnd);
    
        return filePath;
    };
    // const downloadFile = () => {
    //     const fileUrl = imageUrls[currentIndex]; // URL для скачивания
    //     const fileName = 'downloaded_image.png';
    //     console.log(imageUrls[currentIndex]);

    //     const filePath = convertFirebaseUrlToPath(imageUrls[currentIndex]);
    //     console.log(filePath);
    // };
     // Импортируйте необходимые функции из Firebase Storage

    // const downloadFile = () => {
    //     const url = imageUrls[currentIndex]
    //     // Функция для преобразования URL в путь
    //     const convertFirebaseUrlToPath = (url) => {
    //         const decodedUrl = decodeURIComponent(url);
    //         const pathStart = decodedUrl.indexOf('post_photos/');
    //         const pathEnd = decodedUrl.indexOf('?alt=media');
            
    //         if (pathStart === -1 || pathEnd === -1) {
    //             throw new Error('Не удалось найти путь в URL');
    //         }
    
    //         return decodedUrl.substring(pathStart, pathEnd);
    //     };
    
    //     try {
    //         // Извлекаем путь из URL
    //         const path = convertFirebaseUrlToPath(url);
            
    //         // Получаем ссылку для скачивания файла
    //         getDownloadURL(ref(storage, path))
    //             .then((downloadUrl) => {
    //                 // `downloadUrl` - это URL для скачивания файла
    
    //                 // Создаем запрос для получения файла
    //                 const xhr = new XMLHttpRequest();
    //                 xhr.responseType = 'blob';
    //                 xhr.onload = () => {
    //                     const blob = xhr.response;
    //                     // Создаем ссылку на скачивание файла
    //                     const downloadLink = document.createElement('a');
    //                     downloadLink.href = window.URL.createObjectURL(blob);
    //                     // Устанавливаем имя файла
    //                     downloadLink.download = path.split('/').pop(); // Получаем имя файла из пути
    //                     // Добавляем ссылку на страницу и эмулируем клик по ней
    //                     document.body.appendChild(downloadLink);
    //                     downloadLink.click();
    //                     // Удаляем ссылку из документа
    //                     document.body.removeChild(downloadLink);
    //                 };
    //                 xhr.open('GET', downloadUrl);
    //                 xhr.send();
    //             })
    //             .catch((error) => {
    //                 // Обработка ошибок
    //                 console.log(error);
    //             });
    //     } catch (error) {
    //         console.error('Ошибка при преобразовании URL:', error);
    //     }
    // };
    // const downloadFile = () => {
    //     const url = imageUrls[currentIndex];
    
    //     // Функция для преобразования URL в путь
    //     const convertFirebaseUrlToPath = (url) => {
    //         const decodedUrl = decodeURIComponent(url);
    //         const pathStart = decodedUrl.indexOf('/o/') + 3; // Начало пути после /o/
    //         const pathEnd = decodedUrl.indexOf('?'); // Конец пути перед ?
    
    //         if (pathStart === -1 || pathEnd === -1) {
    //             throw new Error('Не удалось найти путь в URL');
    //         }
    
    //         return decodedUrl.substring(pathStart, pathEnd).replace(/%2F/g, '/'); // Заменяем %2F на /
    //     };
    
    //     try {
    //         // Извлекаем путь из URL
    //         const path = convertFirebaseUrlToPath(url);
            
    //         // Получаем ссылку для скачивания файла
    //         getDownloadURL(ref(storage, path))
    //             .then((downloadUrl) => {
    //                 // `downloadUrl` - это URL для скачивания файла
    
    //                 // Создаем запрос для получения файла
    //                 const xhr = new XMLHttpRequest();
    //                 xhr.responseType = 'blob';
    //                 xhr.onload = () => {
    //                     const blob = xhr.response;
    //                     // Создаем ссылку на скачивание файла
    //                     const downloadLink = document.createElement('a');
    //                     downloadLink.href = window.URL.createObjectURL(blob);
    //                     // Устанавливаем имя файла
    //                     downloadLink.download = path.split('/').pop(); // Получаем имя файла из пути
    //                     // Добавляем ссылку на страницу и эмулируем клик по ней
    //                     document.body.appendChild(downloadLink);
    //                     downloadLink.click();
    //                     // Удаляем ссылку из документа
    //                     document.body.removeChild(downloadLink);
    //                 };
    //                 xhr.open('GET', downloadUrl);
    //                 xhr.send();
    //             })
    //             .catch((error) => {
    //                 // Обработка ошибок
    //                 console.log(error);
    //             });
    //     } catch (error) {
    //         console.error('Ошибка при преобразовании URL:', error);
    //     }
    // };

    const downloadFile = () => {
        const url = imageUrls[currentIndex];
        const link = document.createElement('a');
        
        console.log('URL:', url); // Проверка URL
        
        // Установите имя файла
        const fileName = 'повестка.png';
    
        if (url.startsWith('blob:')) {
            console.log('Downloading blob URL');
            link.href = url;
            link.download = fileName; // Устанавливаем имя файла
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } else if (url.startsWith('https://firebasestorage.googleapis.com')) {
            console.log('Downloading from Firebase Storage');
            try {
                const path = convertFirebaseUrlToPath(url);
                getDownloadURL(ref(storage, path))
                    .then((downloadUrl) => {
                        console.log('Firebase download URL:', downloadUrl);
                        fetch(downloadUrl)
                            .then(response => {
                                if (!response.ok) throw new Error('Network response was not ok.');
                                return response.blob();
                            })
                            .then(blob => {
                                console.log('Blob:', blob);
                                const blobUrl = window.URL.createObjectURL(blob);
                                console.log('Blob URL:', blobUrl);
                                link.href = blobUrl;
                                link.download = fileName; // Устанавливаем имя файла
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                window.URL.revokeObjectURL(blobUrl); // Освобождаем память
                            })
                            .catch(error => {
                                console.error('Error fetching file:', error);
                            });
                    })
                    .catch((error) => {
                        console.error('Error getting download URL from Firebase:', error);
                    });
            } catch (error) {
                console.error('Error converting Firebase URL:', error);
            }
        } else {
            console.log('Downloading from other URL');
            link.href = url;
            link.download = fileName; // Устанавливаем имя файла
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };
    
    
    
    // Пример использования
    // const storage = {}; // Ваш экземпляр Firebase Storage
    // const fileUrl = 'https://firebasestorage.googleapis.com/v0/b/genery-c83e3.appspot.com/o/post_photos%2FhH5NntB6GCafXav2VkMnG4R7AXe2%2F2024-07-07T16%3A15%3A50.611Z_IMG_20221117_202722_LMC8.4-MI11U-Yukoz-v4.3y.jpg?alt=media&token=bae8a11f-8f39-4af6-ad47-847c013fc1ba';
    
    

    return(
      <Motion ref={viewerRef} className={styles['viewer-area']} from={{ opacity: 0 }} exitDuration={0.26}>
        <div className={styles['viewer-actions']}>
          <button
            className={`${styles['viewer-button']} ${styles['download']}`}
            onClick={downloadFile}
          >
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M8.5 1C8.5 0.447715 8.05228 2.41411e-08 7.5 0C6.94772 -2.41411e-08 6.5 0.447715 6.5 1L8.5 1ZM6.79289 14.435C7.18342 14.8256 7.81658 14.8256 8.20711 14.435L14.5711 8.07107C14.9616 7.68054 14.9616 7.04738 14.5711 6.65685C14.1805 6.26633 13.5474 6.26633 13.1569 6.65685L7.5 12.3137L1.84315 6.65685C1.45262 6.26633 0.819456 6.26633 0.428932 6.65685C0.0384075 7.04738 0.0384075 7.68054 0.428932 8.07107L6.79289 14.435ZM6.5 1L6.5 13.7279L8.5 13.7279L8.5 1L6.5 1Z" fill={theme.text_first_color}/>
            </svg>
          </button>
          <button
            className={`${styles['viewer-button']} ${styles['close']}`}
            onClick={close}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M1 9H9M17 9L9 9M9 9V1M9 9L9 17" stroke={theme.text_first_color} stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>

        <div className={styles['image-wrapper']}>
          {imageUrls.length > 1 && (
            <button
              className={styles['prev-button']}
              onClick={showPrevPhoto}
            >                       
                <svg width="16" height="15" viewBox="0 0 16 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M14.3638 6.36395C14.9161 6.36395 15.3638 6.81167 15.3638 7.36395C15.3638 7.91624 14.9161 8.36395 14.3638 8.36395L14.3638 6.36395ZM0.92874 8.07106C0.538216 7.68053 0.538216 7.04737 0.92874 6.65684L7.2927 0.292884C7.68323 -0.0976401 8.31639 -0.09764 8.70692 0.292884C9.09744 0.683409 9.09744 1.31657 8.70692 1.7071L3.05006 7.36395L8.70691 13.0208C9.09744 13.4113 9.09744 14.0445 8.70691 14.435C8.31639 14.8255 7.68322 14.8255 7.2927 14.435L0.92874 8.07106ZM14.3638 8.36395L1.63585 8.36395L1.63585 6.36395L14.3638 6.36395L14.3638 8.36395Z" fill={theme.text_first_color}/>
                </svg>
            </button>
          )}

          {imageUrls.length > 0 && (
            <div
              className={styles['image-view']}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <div className={styles['image-view-bg']}>
                <div className={styles['image-no-select']}></div>
                <img
                  ref={imageRef}
                  key={imageUrls[currentIndex]}
                  src={imageUrls[currentIndex]}
                  onLoad={onLoad}
                  style={{ opacity: 0 }}
                  draggable={false}
                  alt=""
                  className={styles['your-image-style']}
                />
              </div>
            </div>
          )}

          {imageUrls.length > 1 && (
            <button
              className={styles['next-button']}
              onClick={showNextPhoto}
            >
              <svg width="15" height="16" viewBox="0 0 15 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M1 9C0.447715 9 0 8.55228 0 8C0 7.44772 0.447715 7 1 7L1 9ZM14.435 7.29289C14.8256 7.68342 14.8256 8.31658 14.435 8.70711L8.07107 15.0711C7.68054 15.4616 7.04738 15.4616 6.65685 15.0711C6.26633 14.6805 6.26633 14.0474 6.65685 13.6569L12.3137 8L6.65685 2.34315C6.26633 1.95262 6.26633 1.31946 6.65685 0.928932C7.04738 0.538408 7.68054 0.538408 8.07107 0.928932L14.435 7.29289ZM1 7L13.7279 7V9L1 9L1 7Z" fill={theme.text_first_color}/>
            </svg>
            </button>
          )}
        </div>
      </Motion>
    )
}

function ImageViewer({isShow, ...props}){
    return <Presence>{isShow && <Viewer key="viewer" {...props}/>}</Presence>
}
export default ImageViewer