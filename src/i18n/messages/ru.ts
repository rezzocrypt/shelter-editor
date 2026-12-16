import type { Messages } from './en.ts';
import { ruDwellers } from './parts/ru.dwellers.ts';
import { ruRooms } from './parts/ru.rooms.ts';
import { ruCatalogs } from './parts/ru.catalogs.ts';
import { ruSeason } from './parts/ru.season.ts';
import { ruChrome } from './parts/ru.chrome.ts';

// Russian messages. The `Messages` type keeps this file structurally identical to
// en.ts: a missing or extra key is a compile error.
export const ru: Messages = {
  ...ruDwellers,
  ...ruRooms,
  ...ruCatalogs,
  ...ruSeason,
  ...ruChrome,

  language: {
    label: 'Язык',
    en: 'English',
    ru: 'Русский',
  },

  fontSize: {
    label: 'Размер шрифта',
    small: 'Мелкий',
    medium: 'Средний',
    large: 'Крупный',
  },

  theme: {
    label: 'Тема',
    system: 'Системная',
    light: 'Светлая',
    dark: 'Тёмная',
  },

  enums: {
    rarity: {
      none: 'Нет',
      common: 'Распространённый',
      normal: 'Обычный',
      rare: 'Редкий',
      legendary: 'Легендарный',
    },
    weaponType: {
      none: 'Нет',
      melee: 'Ближний бой',
      gun: 'Пистолет',
      flame: 'Огнемёт',
      rifle: 'Винтовка',
      fatMan: 'Толстяк',
      miniGun: 'Миниган',
      gatlingLaser: 'Гатлинг-лазер',
      missile: 'Гранатомёт',
      junkJet: 'Хламотрон',
      thrower: 'Метатель',
      institutePistol: 'Пистолет Института',
      instituteRifle: 'Винтовка Института',
      baseballBat: 'Бейсбольная бита',
      knife: 'Нож',
      pickaxe: 'Кирка',
      poolCue: 'Кий',
      sword: 'Меч',
      ripper: 'Потрошитель',
      powerFist: 'Силовая перчатка',
      pulseRifle: 'Импульсная винтовка',
    },
    outfitCategory: {
      none: 'Нет',
      casual: 'Повседневная',
      premium: 'Премиум',
      default: 'Стандартная',
      codeControlled: 'Кодовая',
    },
    roomClass: {
      none: 'Нет',
      training: 'Тренировочная',
      production: 'Производственная',
      crafting: 'Мастерская',
      utility: 'Служебная',
      facility: 'Сооружение',
      consumable: 'Расходуемая',
      quest: 'Задание',
    },
    stat: {
      none: 'Нет',
      strength: 'Сила',
      perception: 'Восприятие',
      endurance: 'Выносливость',
      charisma: 'Харизма',
      intelligence: 'Интеллект',
      agility: 'Ловкость',
      luck: 'Удача',
    },
    collectionCategory: {
      weapon: 'Оружие',
      outfit: 'Одежда',
      dweller: 'Житель',
      pet: 'Питомец',
      petBreed: 'Порода питомца',
      junk: 'Хлам',
    },
  },

  app: {
    title: 'Редактор сохранений Fallout Shelter',
    skipToContent: 'Перейти к содержимому',
    metaDescription:
      'Бесплатный редактор сохранений Fallout Shelter в браузере: жители, комнаты, ресурсы и квесты. Работает с PC (Windows), Android, iOS и Nintendo Switch. Открытый код (MIT), без аккаунтов и рекламы.',
  },

  nav: {
    vault: 'Убежище',
    dwellers: 'Жители',
    rooms: 'Комнаты',
    weapons: 'Оружие',
    outfits: 'Одежда',
    recipes: 'Рецепты',
    survivalGuide: 'Путеводитель',
    pets: 'Питомцы',
    handies: 'Мистеры Хэнди',
    junk: 'Хлам',
    storage: 'Склад',
    quests: 'Квесты',
    sectionsAria: 'Разделы',
    badgeIssues: 'Структурных проблем: {count}',
    badgeAdvisor: 'Рекомендаций советника: {count}',
  },

  topbar: {
    undo: 'Отменить',
    redo: 'Повторить',
    history: 'История',
    loadFile: 'Загрузить файл',
    export: 'Скачать сохранение',
    unsaved: '● несохранённые изменения',
    undoTitle: 'Отменить: {label} (Ctrl+Z)',
    undoEmpty: 'Нечего отменять',
    redoTitle: 'Повторить: {label} (Ctrl+Y)',
    redoEmpty: 'Нечего повторять',
    historyTitle: 'История правок - переход к любому моменту',
    githubTitle: 'Открыть проект на GitHub',
    vaultSummary: '· Убежище {vault} · жителей: {count}',
    vaultSummaryCap: '· Убежище {vault} · жителей: {count}/{cap}',
  },

  disclaimer: {
    title: 'Перед редактированием',
    bodyPrivacy:
      'Инструмент читает и изменяет сохранения Fallout Shelter полностью в браузере. Файлы сохранений не загружаются на сервер: у редактора нет сервера. Просмотры страниц учитываются аналитикой Umami.',
    bodyRisk:
      'Правка сохранения может безвозвратно его испортить. Изменение сохранений может нарушать условия игры или платформы и стоить вам аккаунта, достижений или прогресса. Перед первым экспортом скачивается резервная копия исходного файла с отметкой времени, но свою копию тоже сохраните.',
    bodyLegal:
      'Это неофициальный фанатский проект, предоставляемый «как есть», без каких-либо гарантий. Он не связан с Bethesda Softworks, ZeniMax Media, Microsoft и их аффилированными лицами, не одобрен и не спонсируется ими. Fallout и Fallout Shelter - товарные знаки соответствующих правообладателей. Вы используете инструмент полностью на свой риск.',
    accept: 'Я понимаю и принимаю риски',
  },

  sourcePicker: {
    reading: 'Чтение…',
    readError: 'Не удалось прочитать файл.',
    base64Error: 'Файл не похож на сохранение: содержимое не является корректным base64.',
    utf8Error: 'Файл не является корректным текстом UTF-8.',
    jsonError: 'В файле некорректный JSON.',
    jsonErrorAt: 'В файле некорректный JSON (позиция {position}).',
    httpError: 'Не удалось скачать файл (HTTP {status}).',
  },

  import: {
    title: 'Открыть сохранение',
    description:
      'Редактируйте существующее убежище Fallout Shelter или начните с готового «песочного» убежища. В обоих случаях вы получите настоящий .sav, который можно скачать. Файл не покидает ваш компьютер.',
    uploadTitle: 'Загрузить свой файл',
    uploadDescription:
      'Обычно это Vault1.sav. Резервная копия игры .sav.bkp и собственные файлы редактора .backup-*.sav тоже открываются.',
    uploadHint: 'Или перетащите .sav на эту карточку.',
    chooseFile: 'Выбрать .sav',
    prebuiltTitle: 'Нет файла? Создайте его',
    prebuiltDescription:
      'Создаёт настоящее полностью редактируемое новое убежище, которое можно изменить и скачать для игры.',
    startFresh: 'Новое убежище / песочница',
  },

  landing: {
    title: 'Что умеет редактор',
    introBefore:
      'Бесплатный редактор сохранений Fallout Shelter, который работает прямо в браузере. Откройте файл Vault1.sav (Vault<N>.sav), измените жителей, комнаты, ресурсы, квесты и инвентарь и скачайте сохранение, которое откроется в игре. Расшифровка, правка и шифрование идут на вашем устройстве; файл никуда не отправляется.',
    dwellersTerm: 'Жители',
    dwellersDetail:
      'S.P.E.C.I.A.L., уровень и опыт, счастье, здоровье, оружие, одежда, питомец, внешность и оживление погибших.',
    vaultTerm: 'Убежище',
    vaultDetail:
      'название, крышки, еда, вода, энергия, «Ядер-кола», ланчбоксы, расходники, режим игры и Таинственный незнакомец.',
    roomsTerm: 'Комнаты',
    roomsDetail:
      'перестановка, улучшение, темы, автоукомплектование, расчистка камней и ремонт; правка таймеров производства, крафта, обучения и спешки.',
    questsTerm: 'Квесты',
    questsDetail: 'каталог квестов и целей, таблица квестов, добыча, награды и ежедневные задания.',
    catalogsTerm: 'Каталоги предметов',
    catalogsDetail:
      'всё оружие, одежда, питомцы, Мистеры Хэнди, хлам, рецепты и Путеводитель по коллекциям.',
    healthTerm: 'Проверка сохранения',
    healthDetail:
      'поиск структурных ошибок и починка; перед первым экспортом автоматически скачивается резервная копия.',
  },

  wheresMyFile: {
    title: 'Где искать файл сохранения?',
    saveIntro: 'Файл Vault<N>.sav лежит в папке сохранений Fallout Shelter:',
    seasonIntro: 'Файлы spd.dat и nvf.dat лежат рядом с Vault<N>.sav:',
    confirmed: 'проверено',
    communityReported: 'сообщество',
    steamWarning:
      'Перед заменой закройте игру и отключите Steam Cloud. Сохранения Switch, Xbox и iOS часто требуют особых инструментов.',
  },

  view: {
    vaultOverview: 'Обзор убежища',
    vaultSettings: 'Настройки убежища',
    dwellers: 'Жители',
    rooms: 'Комнаты',
    weapons: 'Оружие',
    outfits: 'Одежда',
    recipes: 'Рецепты',
    survivalGuide: 'Путеводитель',
    pets: 'Питомцы',
    handies: 'Мистеры Хэнди',
    junk: 'Хлам',
    storage: 'Склад',
    quests: 'Квесты',
    healthCheck: 'Проверка состояния',
  },
  table: {
    searchPlaceholder: 'Поиск…',
    searchAria: 'Поиск',
    resizeColumn: 'Изменить ширину столбца «{column}»',
    columns: 'Столбцы',
    moveUp: 'Переместить «{column}» вверх',
    moveDown: 'Переместить «{column}» вниз',
    filterColumn: 'Фильтр: {column}',
    filteringColumn: 'Фильтр: {column}',
    filterHeading: 'Фильтр:',
    clearFilter: 'Сбросить фильтр',
    contains: 'Содержит…',
    containsColumn: '«{column}» содержит',
    min: 'мин',
    max: 'макс',
    noValues: 'Нет значений',
    minimumColumn: 'минимум для «{column}»',
    maximumColumn: 'максимум для «{column}»',
  },
  dwellers: {
    searchPlaceholder: 'Поиск жителей…',
    searchAria: 'Поиск жителей',
    chipFistOnly: 'Только кулаки',
    chipVaultSuitOnly: 'Только комбинезон',
    chipEmptyPet: 'Без питомца',
    chipDeadOnly: 'Только погибшие',
    resetFilters: 'Сбросить фильтры',
    addDweller: '+ Добавить жителя',
    addSpecial: '+ Добавить особого',
    loadingGameData: 'загрузка данных игры…',
    gameDataUnavailable: 'данные игры недоступны - показаны исходные id',
    countTitle: 'Жители в сохранении и вместимость убежища по жилым комнатам',
    shownOf: '{shown} из {total}',
    empty: 'Нет жителей, подходящих под фильтры.',
    resizePanel: 'Изменить ширину панели жителя',
    vaultFull:
      'Убежище заполнено ({population}/{cap}) и очередь у двери тоже ({waiting}/{doorCap})',
    gameDataLoadingTitle: 'Загрузка данных игры…',
    toastBothFull: 'Убежище и очередь у двери заполнены.',
    toastAtCapacity: 'Убежище заполнено - новый житель ждёт у двери.',
  },

  dwellerColumns: {
    name: 'Имя',
    weapon: 'Оружие',
    outfit: 'Одежда',
    pet: 'Питомец',
    level: 'Уровень',
    happy: 'Счастье',
    happiness: 'Счастье',
    health: 'Здоровье',
    rarity: 'Редкость',
    gender: 'Пол',
    assignment: 'Расположение',
    pregnant: 'Беременна',
    babyReady: 'Готова родить',
  },
};
