import  Block  from '../../block/Block.jsx';
import '../../themes/default.scss';
import { useAuth } from "../../providers/Authprovired.jsx";
import styles from './Menu.module.scss'
import { useNavigate } from 'react-router-dom';
import React, { useCallback, useContext, useEffect, useState } from 'react';
import { ElementContext, useTheme } from '../../providers/ElementProvider.jsx';
import { signOut } from 'firebase/auth';
import InfoBlock from '../../components/blocks/info-block/InfoBlock.jsx';
// import { useTheme } from '../../providers/ElementProvider.jsx';
import quotes from './qoutes.js';
import BannerBlock from '../../components/blocks/banner-block/BannerBlock.jsx';
import LessonQrWidget from '../../components/widgets/lesson-qr/LessonQrWidget.jsx';
import AddWidget from '../../components/widgets/add-widget/AddWidget.jsx';
import HomeGrid from '../../components/home-grid/HomeGrid.jsx';
import CustomWidget from '../../components/widgets/custom/CustomWidget.jsx';
import WidgetSheet from '../../components/widgets/custom/WidgetSheet.jsx';
import { customIdOf, customType, isCustomType, updateCustomWidget, useCustomWidgets } from '../../components/widgets/custom/store.js';
import { useHomeLayout, isWidgetId, widgetId, widgetType, sizesOfType, WIDGET_CATALOG } from '../../components/widgets/homeWidgets.js';
import FolderTile from '../../components/widgets/folders/FolderTile.jsx';
import FolderSheet from '../../components/widgets/folders/FolderSheet.jsx';
import { createFolder, DEFAULT_NAME, folderIdOf, folderType, isFolderType, useFolders } from '../../components/widgets/folders/store.js';
import { useUserColors } from '../../components/widgets/folders/useUserColors.js';
import { useTileInfo } from '../../components/widgets/folders/useTileInfo.jsx';

const WIDGET_COMPONENTS = { 'lesson-qr': LessonQrWidget };

// Встроенные плитки главного экрана. Первый размер — по умолчанию.
// name, color (ключ темы) и link нужны папке, чтобы показать плитку мини-карточкой.
const BASE_TILES = [
  { id: 'quote', sizes: ['2x1', '2x2'], name: 'Ежедневная цитата', color: 'element_first_color', link: '/qoutes' },
  { id: 'updates', sizes: ['1x1', '2x2'], name: 'Обновления', color: 'block_first_color', link: '/updates' },
  { id: 'games', sizes: ['1x1', '2x2'], name: 'Меню игр', color: 'block_second_color', link: '/game-menu' },
  { id: 'timetable', sizes: ['1x1', '2x2'], name: 'Расписание', color: 'block_third_color', link: '/timetable' },
  { id: 'shop', sizes: ['1x1', '2x2'], name: 'Магазин', color: 'block_first_color', link: '/shop' },
  { id: 'order', sizes: ['1x1', '2x2'], name: 'Калькулятор заказа', color: 'block_second_color', link: '/order-calculator' },
  { id: 'canteen', sizes: ['1x1', '2x2'], name: 'Заполненность столовой', color: 'block_third_color', link: '/canteen-occupancy' },
];

function About(){
  const [quote, setQuote] = useState('')
  const { authUser } = useAuth();
  const navigateTo = useNavigate();
  const {theme, setThemeById, elementColors, setElementColors } = useContext(ElementContext);
  const { items, setItems, widgets, addWidget, removeWidget, moveToFolder, takeOut, dissolveFolder } = useHomeLayout(BASE_TILES);
  const customWidgets = useCustomWidgets();
  const [openWidget, setOpenWidget] = useState(null); // id кастомного виджета в шторке
  const folders = useFolders();
  const [openFolder, setOpenFolder] = useState(null); // id открытой папки
  const [folderMode, setFolderMode] = useState('view');
  const folderColors = useUserColors();
  const infoOf = useTileInfo(BASE_TILES);
  const isFolderTile = (id) => isWidgetId(id) && isFolderType(widgetType(id));
  const folderOfTile = (id) => folderIdOf(widgetType(id));
  const showFolder = (id, mode = 'view') => { setFolderMode(mode); setOpenFolder(id); };
  const closeFolder = useCallback(() => setOpenFolder(null), []);

  const addFolder = () => {
    const id = createFolder(folderColors);
    addWidget(folderType(id));
    showFolder(id, 'edit');
  };

  // Что ещё можно положить в открытую папку: сначала с главного экрана, потом из других папок, потом из каталога
  const folderOptions = () => {
    const onHome = items.filter((i) => !isFolderTile(i.id)).map((i) => ({ id: i.id, note: 'На главном экране' }));
    const inOther = Object.values(folders).filter((f) => f.id !== openFolder)
      .flatMap((f) => f.items.map((i) => ({ id: i.id, note: `В папке «${f.name || DEFAULT_NAME}»` })));
    const spare = [...Object.keys(customWidgets).map(customType), ...WIDGET_CATALOG.map((w) => w.type)]
      .filter((type) => !widgets.includes(type)).map((type) => ({ id: widgetId(type), note: 'Не на экране' }));
    return [...onHome, ...inOther, ...spare];
  };

  const isCustomTile = (id) => isWidgetId(id) && isCustomType(widgetType(id));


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

  const editCustom = (id) => navigateTo(`/create/${customIdOf(widgetType(id))}`);

  const getSizes = (id) => {
    if (isWidgetId(id)) return sizesOfType(widgetType(id)) || ['1x1'];
    return BASE_TILES.find((t) => t.id === id)?.sizes || ['1x1'];
  };

  const renderTile = (id, size, { isTarget } = {}) => {
    if (isFolderTile(id)) {
      const folder = folders[folderOfTile(id)];
      return folder ? <FolderTile folder={folder} size={size} infoOf={infoOf} isTarget={isTarget} onOpen={() => showFolder(folder.id)} /> : null;
    }
    if (isCustomTile(id)) {
      const customId = customIdOf(widgetType(id));
      const widget = customWidgets[customId];
      return widget ? <CustomWidget
          config={widget.config}
          data={widget.data}
          size={size}
          onData={(data) => updateCustomWidget(customId, { data })}
          onOpen={() => setOpenWidget(customId)}
      /> : null;
    }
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
        onRemove={(id) => (isFolderTile(id) ? dissolveFolder(folderOfTile(id)) : removeWidget(widgetType(id)))}
        removeLabel={(id) => (isFolderTile(id) ? 'Разобрать папку' : 'Убрать с главного экрана')}
        canEdit={(id) => isFolderTile(id) || isCustomTile(id)}
        onEdit={(id) => (isFolderTile(id) ? showFolder(folderOfTile(id), 'edit') : editCustom(id))}
        canDropInto={(id, target) => isFolderTile(target) && !isFolderTile(id)}
        onDropInto={(id, target) => moveToFolder(id, folderOfTile(target))}
        renderTile={renderTile}
        footer={<AddWidget widgets={widgets} onAdd={addWidget} onRemove={removeWidget} onCreateFolder={addFolder}/>}
      />
      <FolderSheet
        folder={openFolder && folders[openFolder]}
        colors={folderColors}
        mode={folderMode}
        setMode={setFolderMode}
        covered={Boolean(openWidget)}
        renderTile={renderTile}
        getSizes={getSizes}
        infoOf={infoOf}
        options={openFolder && folderMode === 'add' ? folderOptions() : []}
        onPick={(id) => moveToFolder(id, openFolder)}
        onTakeOut={takeOut}
        onDissolve={() => { dissolveFolder(openFolder); closeFolder(); }}
        canEdit={isCustomTile}
        onEdit={editCustom}
        onClose={closeFolder}
      />
      <WidgetSheet
        widget={openWidget && customWidgets[openWidget]}
        onData={(data) => updateCustomWidget(openWidget, { data })}
        onConfig={(config) => updateCustomWidget(openWidget, { config })}
        onRefine={() => navigateTo(`/create/${openWidget}`)}
        onClose={() => setOpenWidget(null)}
      />
    </div>
  )
}
export default About