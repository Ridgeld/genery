import  Block  from '../../block/Block.jsx';
import '../../themes/default.scss';
import { useAuth } from "../../providers/Authprovired.jsx";
import styles from './Menu.module.scss'
import { useNavigate } from 'react-router-dom';
import React, { useContext, useEffect, useState } from 'react';
import { ElementContext, useTheme } from '../../providers/ElementProvider.jsx';
import { signOut } from 'firebase/auth';
import InfoBlock from '../../components/blocks/info-block/InfoBlock.jsx';
// import { useTheme } from '../../providers/ElementProvider.jsx';
import quotes from './qoutes.js';
import BannerBlock from '../../components/blocks/banner-block/BannerBlock.jsx';
import LessonQrWidget from '../../components/widgets/lesson-qr/LessonQrWidget.jsx';
import AddWidget from '../../components/widgets/add-widget/AddWidget.jsx';
import HomeGrid from '../../components/home-grid/HomeGrid.jsx';
import { useHomeLayout, isWidgetId, widgetType, WIDGET_CATALOG } from '../../components/widgets/homeWidgets.js';

const WIDGET_COMPONENTS = { 'lesson-qr': LessonQrWidget };

// Встроенные плитки главного экрана. Первый размер — по умолчанию.
const BASE_TILES = [
  { id: 'quote', sizes: ['2x1', '2x2'] },
  { id: 'updates', sizes: ['1x1', '2x2'] },
  { id: 'games', sizes: ['1x1', '2x2'] },
  { id: 'timetable', sizes: ['1x1', '2x2'] },
  { id: 'shop', sizes: ['1x1', '2x2'] },
  { id: 'order', sizes: ['1x1', '2x2'] },
  { id: 'canteen', sizes: ['1x1', '2x2'] },
];

function About(){
  const [quote, setQuote] = useState('')
  const { authUser } = useAuth();
  const navigateTo = useNavigate();
  const {theme, setThemeById, elementColors, setElementColors } = useContext(ElementContext);
  const { items, setItems, widgets, addWidget, removeWidget } = useHomeLayout(BASE_TILES);


//   const fetchQuote = async () => {
//     try {
//         const response = await fetch('./quotes.txt');
//         const data = await response.text();
//         const quotes = data.split('\n').filter(line => line.trim() !== '');
//         const randomIndex = Math.floor(Math.random() * quotes.length);
//         return quotes[randomIndex];
//     } catch (error) {
//         console.error('Error fetching quotes:', error);
//         return 'Ошибка загрузки цитаты';
//     }
//   };
    const fetchQuote = () => {
        const randomIndex = Math.floor(Math.random() * quotes.length);
        return quotes[randomIndex];
    };

  const updateQuote = async () => {
      const newQuote = await fetchQuote();
      setQuote(newQuote);
      localStorage.setItem('dailyQuote', newQuote);
      localStorage.setItem('quoteDate', new Date().toISOString());
  };

  useEffect(() => {
      const storedQuote = localStorage.getItem('dailyQuote');
      const storedDate = localStorage.getItem('quoteDate');
      const today = new Date().toISOString().split('T')[0];

      if (storedQuote && storedDate && storedDate.split('T')[0] === today) {
            // updateQuote();
            setQuote(storedQuote);
      } else {
            updateQuote();
      }

      const intervalId = setInterval(updateQuote, 24 * 60 * 60 * 1000); // 24 hours
      return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    setElementColors({
        iconColor: theme.icon_color,
        titleColor: theme.text_first_color,
        showArrow: false,
        arrowColor: theme.text_first_color,
        isHeaderBackground: true,
        headerBackground: theme.background_color,
        isHeader: true,
        isFooter: true,
        footerBackground: theme.background_color,
        activeElementIndex: 0,
        background: theme.background_color
    });
    document.body.style.background = theme.background_color
    },[ElementContext]);

  const getSizes = (id) => {
    if (isWidgetId(id)) return WIDGET_CATALOG.find((w) => w.type === widgetType(id))?.sizes || ['1x1'];
    return BASE_TILES.find((t) => t.id === id)?.sizes || ['1x1'];
  };

  const renderTile = (id) => {
    if (isWidgetId(id)) {
      const Widget = WIDGET_COMPONENTS[widgetType(id)];
      return Widget ? <Widget /> : null;
    }
    switch (id) {
      case 'quote':
        return <InfoBlock
            name={'Ежедневная цитата'}
            text={quote}
            circleColor={theme.block_arrow_first_color}
            onClick={() => navigateTo('/qoutes')}
        />;
      case 'updates':
        return <Block
            name = "Обновления"
            description = "Будь в курсе событий"
            backgroundColor = {theme.block_first_color}
            isBorder={true}
            borderColor={theme.block_border_color}
            linkTo = "/updates"/>;
      case 'games':
        return <Block
            name = "Меню игр"
            description = "Сделаешь ставку?"
            backgroundColor = {theme.block_second_color}
            isBorder={false}
            borderColor={theme.block_border_color}
            linkTo = "/game-menu"/>;
      case 'timetable':
        return <Block
            name = "Расписание"
            description = "Какой сейчас урок?"
            backgroundColor = {theme.block_third_color}
            isBorder={false}
            borderColor={theme.block_border_color}
            linkTo = {`/timetable/${authUser?.mainGroup || ''}`}/>;
      case 'shop':
        return <Block
            name = "Магазин"
            description = "Прояви себя"
            backgroundColor = {theme.block_first_color}
            isBorder={true}
            borderColor={theme.block_border_color}
            linkTo = "/shop"/>;
      case 'order':
        return <Block
            name = "Калькулятор заказа"
            description = "Собери свой заказ"
            backgroundColor = {theme.block_second_color}
            isBorder={false}
            borderColor={theme.block_border_color}
            textColor = {theme.text_second_color}
            arrowColor = {theme.text_third_color}
            arrowBackgroundColor = {theme.block_arrow_second_color}
            linkTo = "/order-calculator"/>;
      case 'canteen':
        return <Block
            name = "Заполненность столовой"
            description = "Свободные места и часы пик"
            backgroundColor = {theme.block_third_color}
            isBorder={false}
            borderColor={theme.block_border_color}
            linkTo = "/canteen-occupancy"/>;
      default:
        return null;
    }
  };

  return (
    <div className={styles['wrapper']}>
      <BannerBlock/>
      <HomeGrid
        items={items}
        onChange={setItems}
        getSizes={getSizes}
        canRemove={isWidgetId}
        onRemove={(id) => removeWidget(widgetType(id))}
        renderTile={renderTile}
        footer={<AddWidget widgets={widgets} onAdd={addWidget} onRemove={removeWidget}/>}
      />
    </div>
  )
}
export default About