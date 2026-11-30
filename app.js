'use strict';
/* =========================================================
   Ежедневник — часть 1: ежедневные дела, очки, награды, настройки.
   Все данные хранятся только в этом телефоне (localStorage).
   ========================================================= */

const STORE_KEY = 'kachalka.v1';
const DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const WEEKDAYS = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
// Плитки на «Сегодня». Хранятся в S.parts: их можно добавлять, переименовывать, двигать и удалять.
// from — с какого времени плитка открывается сама ('' — без времени), full — полное название над списком
const MAX_PARTS = 8;
const defaultParts = () => [
  { id: 'morning', name: 'Утро', from: '00:00' },
  { id: 'day', name: 'День', from: '12:00' },
  { id: 'evening', name: 'Вечер', from: '17:00' },
  { id: 'any', name: 'Любое', full: 'В течение дня', from: '' },
];
// Цветовые темы: раскладка одна, меняются фон, карточки и цвет кнопок
const THEMES = {
  night: { name: 'Ночь', accent: 'aqua', bg: '#0B1230' },
  sunset: { name: 'Закат', accent: 'coral', bg: '#22101F' },
  forest: { name: 'Лес', accent: 'mint', bg: '#0A1F19' },
  ocean: { name: 'Океан', accent: 'sky', bg: '#051C2E' },
  graphite: { name: 'Графит', accent: 'orange', bg: '#0E0E10' },
  light: { name: 'Светлая', accent: 'deepteal', bg: '#EEF0FA' },
};
const ACCENTS = {
  aqua: '#3FC1C9', coral: '#FF8A5B', mint: '#7EE08A', sky: '#4CC3FF', deepteal: '#1D9EA6', orange: '#FF9500', pink: '#FF2D55', red: '#FF3B30', green: '#34C759',
  teal: '#30B0C7', blue: '#007AFF', indigo: '#5856D6', purple: '#AF52DE',
};
const LEVELS = [
  { name: 'Новичок', min: 0 }, { name: 'Любитель', min: 200 }, { name: 'Боец', min: 600 },
  { name: 'Атлет', min: 1500 }, { name: 'Чемпион', min: 3000 }, { name: 'Легенда', min: 6000 },
  { name: 'Титан', min: 10000 },
];
const STREAK_STEP = 7;     // каждые 7 дней серии…
const STREAK_BONUS = 50;   // …дают бонус
const EMOJIS = ['toothbrush', 'pill', 'drop', 'apple', 'leaf', 'bowl', 'glass', 'mug', 'fish', 'forkknife', 'run', 'walk', 'bike', 'swim',
  'dumbbell', 'yoga', 'stretch', 'bed', 'moon', 'sun', 'book', 'bulb', 'pencil', 'stethoscope', 'heart', 'heartpulse', 'shower', 'sparkles',
  'target', 'star', 'nosmoke', 'phoneoff', 'paw', 'music', 'scale', 'timer', 'bolt', 'calendar', 'checkcircle', 'flame'];
const REWARD_EMOJIS = ['pizza', 'forkknife', 'cake', 'icecream', 'mug', 'wine', 'gamepad', 'film', 'headphones', 'music', 'phone', 'book',
  'bag', 'shoe', 'gift', 'sparkles', 'car', 'plane', 'umbrella', 'ticket', 'watch', 'trophy', 'fish', 'gem'];
const SKIP_REASONS = ['Болею', 'Нет возможности', 'Выходной', 'В дороге'];

// Сервер уведомлений (Cloudflare Worker) и его открытый ключ
const PUSH_SERVER = 'https://kachalka-push.kachalka-push.workers.dev';
const VAPID_PUBLIC = 'BDLE6K5dQj_NFQlCJH4bvjAVGj8zwN5pZ5CTU9yGAtN_wBQWd-IASq7SPfOUvDaz7V3ZX2aUxGO83icvndFDd6w';
const PUSH_SENT_KEY = 'kachalka.pushSent';

const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 12.5l4 4 9-9.5"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.5v15a1 1 0 001.5.86l12.5-7.5a1 1 0 000-1.72L7.5 3.64A1 1 0 006 4.5z"/></svg>';
const ICON_CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
const ICON_PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';

/* ---------- Значки в стиле Apple: тонкие одноцветные линии ----------
   Рисуются цветом текста (currentColor), поэтому сами подстраиваются под тему и акцент. */
const IC = {
  // быт и здоровье
  toothbrush: '<path d="M4.5 19.5l8-8"/><path d="M11.8 9.2l4.4-4.4a2 2 0 012.8 0l.2.2a2 2 0 010 2.8l-4.4 4.4z"/><path d="M14 7l3 3"/>',
  pill: '<rect x="2.8" y="8.5" width="18.4" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>',
  drop: '<path d="M12 3.5c3.2 4 6 7.3 6 10.5a6 6 0 01-12 0c0-3.2 2.8-6.5 6-10.5z"/>',
  apple: '<path d="M12 8c-1.6-1.1-5.6-1.2-6.5 2.6-.8 3.5 1 8.3 3.6 9.3 1.1.4 1.9-.4 2.9-.4s1.8.8 2.9.4c2.6-1 4.4-5.8 3.6-9.3C17.6 6.8 13.6 6.9 12 8z"/><path d="M12 8c0-2 .7-3.4 2.4-4.3"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l8-8"/>',
  bowl: '<path d="M3.5 11.5h17a8.5 8.5 0 01-17 0z"/><path d="M8 11.5c0-2.5 1.5-4.5 4-5.3M13 11.5c.4-2 2-3.6 4-3.8"/>',
  glass: '<path d="M6.5 4h11l-1.4 15.6a1 1 0 01-1 .9H8.9a1 1 0 01-1-.9z"/><path d="M7.2 10h9.6"/>',
  mug: '<path d="M4.5 9h11.5v5a5 5 0 01-5 5h-1.5a5 5 0 01-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 010 5H16"/><path d="M8.5 3.5c-.6.9-.6 1.8 0 2.7M12 3.5c-.6.9-.6 1.8 0 2.7"/>',
  fish: '<path d="M3 12c3-4.5 8-6 12.5-3.5L20 5v14l-4.5-3.5C11 18 6 16.5 3 12z"/><circle cx="8" cy="11" r=".9" fill="currentColor" stroke="none"/>',
  forkknife: '<path d="M7 3v18M4.5 3v5a2.5 2.5 0 005 0V3M17 21V3c-2.2.8-3.5 3.8-3.5 7.5H17"/>',
  stethoscope: '<path d="M6 3.5v5a4 4 0 008 0v-5"/><path d="M10 12.5V15a4.5 4.5 0 009 0v-1.2"/><circle cx="19" cy="11.8" r="2"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7.2a4.3 4.3 0 017.5 2.6C19.5 15.4 12 20 12 20z"/>',
  person: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.8 20a7.2 7.2 0 0114.4 0"/>',
  heartpulse: '<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7.6a4.3 4.3 0 017.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/><path d="M6.5 12.5h3l1.5-2.5 2 4.5 1.5-2h3"/>',
  bed: '<path d="M3 18.5V6.5M3 13.5h18v5M21 18.5v-3.8A2.7 2.7 0 0018.3 12H11v1.5"/><circle cx="7" cy="10.3" r="1.7"/>',
  moon: '<path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  sunrise: '<path d="M7.5 16.5a4.5 4.5 0 019 0M3 16.5h18M6 20h12M12 3.5v5M9.5 6L12 3.5 14.5 6M4.8 12l1.3.8M19.2 12l-1.3.8"/>',
  sunset: '<path d="M7.5 16.5a4.5 4.5 0 019 0M3 16.5h18M6 20h12M12 3.5v5M9.5 6L12 8.5 14.5 6M4.8 12l1.3.8M19.2 12l-1.3.8"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5M18.3 6.7l1.2-1.2"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0012 3z"/>',
  pencil: '<path d="M4 20l1-4.2L15.8 5a2.1 2.1 0 013 3L8 18.8z"/><path d="M14 7l3 3"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  nosmoke: '<rect x="3" y="12.5" width="13" height="4" rx="1"/><path d="M19 12.5v4M21.5 12.5v4M3.5 3.5l17 17"/>',
  phoneoff: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M3.5 3.5l17 17"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  sparkles: '<path d="M11 3l1.8 4.7 4.7 1.8-4.7 1.8L11 16l-1.8-4.7L4.5 9.5l4.7-1.8z"/><path d="M18 14.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>',
  paw: '<circle cx="6.5" cy="10.5" r="1.7"/><circle cx="10" cy="6.5" r="1.7"/><circle cx="14" cy="6.5" r="1.7"/><circle cx="17.5" cy="10.5" r="1.7"/><path d="M12 12.5c-2.5 0-5 3.4-5 5.4 0 1.5 1.2 2.2 2.6 1.8a8 8 0 014.8 0c1.4.4 2.6-.3 2.6-1.8 0-2-2.5-5.4-5-5.4z"/>',
  shower: '<path d="M4.5 20.5v-12a4 4 0 018 0"/><path d="M9 8.5h7"/><path d="M10.5 12v.6M12.5 12.6v.6M14.5 12v.6M11.5 15.5v.6M13.5 15.5v.6M12.5 19v.6"/>',
  scale: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M8 10a5 5 0 018 0M12 10l1.6-2.2"/>',
  bolt: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
  music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  // спорт
  dumbbell: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  walk: '<circle cx="13" cy="4.3" r="1.8"/><path d="M10.5 21l2.2-6-2.5-2.7 1-4.3 3 3 2.8 1M10.7 8.3L8 10l-1 3.5M12.7 15l2.3 6"/>',
  run: '<circle cx="15.5" cy="4.3" r="1.8"/><path d="M5 19.5l4.2-.8 1.8-3.7M11 15l3.3 1.7.7 4.8M7.5 9.5l3.2-2 3.6 1 1.6 3.3 3.1.9M14.3 8.5L11 15"/>',
  bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l3.5-7h5.5l3 7M9.5 9l3.5 7H6M13.5 6h2.5"/>',
  swim: '<path d="M2.5 18.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0"/><circle cx="17" cy="8" r="1.8"/><path d="M5 14.5l5-5 3 2.5 3.5 2.5"/>',
  yoga: '<circle cx="12" cy="4.5" r="1.8"/><path d="M12 7.5v6M5 10.5l7-1.2 7 1.2M7 19c1.5-2.4 3-3.4 5-3.4s3.5 1 5 3.4M4.5 19h15"/>',
  squat: '<circle cx="10" cy="4.3" r="1.8"/><path d="M10.5 7.2L8 13h6v6.5h3M10.2 8.8l7 .9"/>',
  pushup: '<circle cx="5.5" cy="9.5" r="1.8"/><path d="M7.5 11l12.5 3.5M9.5 11.5V18M20 14.5V18M3 18.5h18"/>',
  plank: '<circle cx="5" cy="11" r="1.8"/><path d="M7 12.5l13 2.5M6.5 13.5L8 18h3M20 15v3.5M3 18.5h18"/>',
  stretch: '<circle cx="8" cy="5" r="1.8"/><path d="M8 8v6l-3 6.5M8 14l4.5 6.5M8 9.5l9-3"/>',
  back: '<circle cx="18.5" cy="12.5" r="1.8"/><path d="M16.5 13.5L5 13M5 13l-1.5-3M16 13.5l2.5 4.5M3 18.5h18"/>',
  wind: '<path d="M3 9h11a3 3 0 10-3-3M3 15h15a3 3 0 11-3 3M3 12h8"/>',
  shoe: '<path d="M3 17.5V11l4-1 2 2.6 3.2-1 8.8 3.4v2.5a1 1 0 01-1 1H4a1 1 0 01-1-1z"/><path d="M3 15h18"/>',
  // награды и достижения
  flame: '<path d="M12 21.5c-3.9 0-6.5-2.7-6.5-6.3 0-3.6 2.8-5.4 3.8-9.2 2.4 1.3 3.2 3.4 3.2 5 1-.6 1.7-1.8 1.8-3 1.9 1.6 4.2 4.1 4.2 7.2 0 3.6-2.6 6.3-6.5 6.3z"/>',
  trophy: '<path d="M7.5 4h9v5a4.5 4.5 0 01-9 0z"/><path d="M7.5 5.5H4.5V7a3 3 0 003 3M16.5 5.5h3V7a3 3 0 01-3 3M12 13.5v3.5M8.5 20.5h7M9.5 17h5v3.5h-5z"/>',
  medal: '<circle cx="12" cy="15.5" r="5"/><path d="M8.7 11.8L5.5 3.5h4L12 9.6l2.5-6.1h4l-3.2 8.3"/><path d="M12 13.5v4"/>',
  crown: '<path d="M4 18.5h16M4.5 15.5L3 7.5l5 3.5L12 5.5l4 5.5 5-3.5-1.5 8z"/>',
  gem: '<path d="M6.5 4h11l3.5 5-9 11L3 9z"/><path d="M3 9h18M9.5 4L8 9l4 11 4-11-1.5-5"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4.5" rx="1.2"/><path d="M5.5 12.5V20h13v-7.5M12 8v12M12 8C10.5 4 6.5 4 6.5 6.3 6.5 8 10 8 12 8zm0 0c1.5-4 5.5-4 5.5-1.7C17.5 8 14 8 12 8z"/>',
  rocket: '<path d="M14.5 4.5C17.5 3 20 3 20 3s0 2.5-1.5 5.5L13 14l-3-3z"/><path d="M10 11l-4 .5-2.5 2.5 4 1M13 14l-.5 4-2.5 2.5-1-4M7 17l-2.5 2.5"/><circle cx="15.5" cy="8.5" r="1.3"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  calcheck: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4"/>',
  pizza: '<path d="M12 21L3.5 6.5a14 14 0 0117 0z"/><path d="M5.2 9.3a12 12 0 0113.6 0"/><circle cx="11" cy="12.5" r=".9" fill="currentColor" stroke="none"/><circle cx="13.5" cy="16" r=".9" fill="currentColor" stroke="none"/>',
  cake: '<path d="M4 20.5h16M5 20.5v-7A1.5 1.5 0 016.5 12h11a1.5 1.5 0 011.5 1.5v7M5 16c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0M12 12V8.5M12 6.5c-.8-.7-.8-1.8 0-3 .8 1.2.8 2.3 0 3z"/>',
  icecream: '<path d="M8 11.5l4 9.5 4-9.5"/><path d="M7.5 11.5a4.5 4.5 0 119 0z"/>',
  gamepad: '<path d="M7.5 7.5h9a4.5 4.5 0 014.3 5.8l-1.2 4a2.4 2.4 0 01-4.1.9L14 16.5h-4l-1.5 1.7a2.4 2.4 0 01-4.1-.9l-1.2-4A4.5 4.5 0 017.5 7.5z"/><path d="M8 10.5v3M6.5 12h3"/><circle cx="16" cy="11" r=".9" fill="currentColor" stroke="none"/><circle cx="17.7" cy="13" r=".9" fill="currentColor" stroke="none"/>',
  film: '<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M8 4v16M16 4v16M3.5 9h4.5M3.5 15h4.5M16 9h4.5M16 15h4.5"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3.5" y="14" width="4" height="6.5" rx="1.5"/><rect x="16.5" y="14" width="4" height="6.5" rx="1.5"/>',
  bag: '<path d="M5 8h14l-1 12.5H6z"/><path d="M9 8V6.5a3 3 0 016 0V8"/>',
  car: '<path d="M3 15.5v-3l2.5-1 2.5-4h7.5l3.5 4 2 1v3h-2M8.5 15.5h6M3 15.5h1.5"/><circle cx="6.8" cy="16" r="1.9"/><circle cx="16.3" cy="16" r="1.9"/>',
  plane: '<path d="M12 2.8c.9 0 1.5.8 1.5 2v4.7l7 4.3v2l-7-2.2v4.1l2 1.6v1.5L12 20l-3.5.8v-1.5l2-1.6v-4.1l-7 2.2v-2l7-4.3V4.8c0-1.2.6-2 1.5-2z"/>',
  umbrella: '<path d="M3 12a9 9 0 0118 0z"/><path d="M12 12v6.5a2 2 0 01-4 0M12 3v.5"/>',
  ticket: '<path d="M3.5 7.5a1 1 0 011-1h15a1 1 0 011 1V10a2 2 0 000 4v2.5a1 1 0 01-1 1h-15a1 1 0 01-1-1V14a2 2 0 000-4z"/><path d="M14 7.5v1.5M14 11.2v1.6M14 15v1.5"/>',
  watch: '<rect x="6.5" y="6" width="11" height="12" rx="3"/><path d="M9 6l.5-3h5l.5 3M9 18l.5 3h5l.5-3M12 9.5V12l1.5 1"/>',
  wine: '<path d="M8 3h8l-.5 5a3.5 3.5 0 01-7 0zM12 11.5V20M8.5 20.5h7"/>',
  // интерфейс
  bell: '<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0"/>',
  bellslash: '<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0M3.5 3.5l17 17"/>',
  send: '<path d="M21 3L3 10.5l7 3 3 7z"/><path d="M10 13.5L21 3"/>',
  doc: '<path d="M6 3h8l4.5 4.5V21H6z"/><path d="M14 3v4.5h4.5M9 12h6M9 15.5h6"/>',
  table: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M3.5 9.5h17M3.5 15h17M9.5 9.5v11"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11v9.5h12V11"/>',
  download: '<path d="M12 3v11M8 10l4 4 4-4"/><path d="M4 15v5.5h16V15"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
  plussquare: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  cloudsun: '<path d="M8 19.5h9a3.5 3.5 0 000-7 5 5 0 00-9.6-1A4 4 0 008 19.5z"/><path d="M15.5 4.5v1M20 6.5l-.7.7M21.5 11h-1"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.5" cy="6.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="17.5" r="1.1" fill="currentColor" stroke="none"/>',
  flag: '<path d="M5 21V4M5 4.5c4-2 7 2 14 0v9c-7 2-10-2-14 0"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5l1 14h9l1-14"/>',
  checkcircle: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.5l2.7 2.7L16.2 9.5"/>',
  warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r=".9" fill="currentColor" stroke="none"/>',
  circle: '<circle cx="12" cy="12" r="8.5"/>',
  extlink: '<path d="M14 4.5h5.5V10M19.5 4.5L11 13"/><path d="M17.5 13.5v4a2 2 0 01-2 2h-9a2 2 0 01-2-2v-9a2 2 0 012-2h4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5"/>',
};

// Старые эмодзи (из уже сохранённых данных) → новые значки
const EMO2IC = {
  '🪥': 'toothbrush', '💊': 'pill', '💧': 'drop', '🍎': 'apple', '🍌': 'leaf', '🥦': 'leaf', '🥗': 'bowl', '🥛': 'glass', '🍵': 'mug',
  '🐟': 'fish', '🤸': 'stretch', '🏃': 'run', '🚶': 'walk', '💪': 'dumbbell', '🏋️': 'dumbbell', '🧘': 'yoga', '🚴': 'bike', '🏊': 'swim',
  '👟': 'shoe', '🛌': 'bed', '😴': 'moon', '📖': 'book', '🧠': 'bulb', '📝': 'pencil', '🩺': 'stethoscope', '🫀': 'heart', '🧴': 'drop',
  '🚿': 'shower', '☀️': 'sun', '🌙': 'moon', '🎯': 'target', '⭐️': 'star', '🙏': 'heart', '🚭': 'nosmoke', '🍬': 'nosmoke', '📵': 'phoneoff',
  '🌿': 'leaf', '🧹': 'sparkles', '🐕': 'paw', '❤️': 'heart',
  '🍕': 'pizza', '🍔': 'forkknife', '🍣': 'forkknife', '🍰': 'cake', '🍦': 'icecream', '☕️': 'mug', '🎮': 'gamepad', '🎬': 'film',
  '🎧': 'headphones', '📱': 'phone', '📚': 'book', '🛍️': 'bag', '🎁': 'gift', '💆': 'sparkles', '🎣': 'fish', '🚗': 'car', '✈️': 'plane',
  '🏖️': 'umbrella', '🎟️': 'ticket', '🧸': 'gift', '⌚️': 'watch', '🍷': 'wine', '🎳': 'trophy',
};
/* Объёмные значки лежат в серой картинке icons/3d.webp (для мелких — icons/3d-s.webp): 11 в ряд, в том же порядке, что и в IC.
   Цвет добавляют стили: он берётся из --accent и сам меняется вместе с темой (см. «версия 34» в styles.css).
   Если порядок IC или картинка изменятся — пересобрать обе и увеличить ?v= в app.js, styles.css, sw.js и index.html.
   Линии (svg) остаются запасным вариантом, если картинка не загрузилась. */
const IC_COLS = 11, IC_POS = Object.fromEntries(Object.keys(IC).map((k, i) => [k, i]));
const ico = (name, cls = '') => {
  const k = IC[name] ? name : 'circle', i = IC_POS[k];
  return `<i-3d class="ico ${cls}" style="--x:${i % IC_COLS};--y:${Math.floor(i / IC_COLS)}" aria-hidden="true"><svg class="i2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg></i-3d>`;
};
(function load3d() {
  const root = document.documentElement, FLAG = 'kachalka.i3d';
  const can = window.CSS && CSS.supports('background-blend-mode', 'hard-light') && (CSS.supports('mask-size', '10% 10%') || CSS.supports('-webkit-mask-size', '10% 10%'));
  if (!can) return;
  const remember = (v) => { try { if (v) localStorage.setItem(FLAG, '1'); else localStorage.removeItem(FLAG); } catch (e) { /* нет места */ } };
  try { if (localStorage.getItem(FLAG)) root.classList.add('i3d'); } catch (e) { /* хранилище недоступно */ }
  const load = (src) => new Promise((ok, no) => { const img = new Image(); img.onload = ok; img.onerror = no; img.src = src; });
  Promise.all([load('icons/3d.webp?v=1'), load('icons/3d-s.webp?v=1')])
    .then(() => { root.classList.add('i3d'); remember(true); }, () => { root.classList.remove('i3d'); remember(false); });
})();
const toIc = (v) => (IC[v] ? v : EMO2IC[v] || 'star');
const glyph = (v, cls = '') => ico(toIc(v), cls);
// Убрать эмодзи из старых подписей (например, в истории очков)
const noEmoji = (s) => String(s || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').trim();

/* ---------- Маленькие помощники ---------- */
const $ = (s) => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = (n) => String(n).padStart(2, '0');
const dkey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
const todayKey = () => dkey(new Date());
const weekday = (k) => { const w = parseKey(k).getDay(); return w === 0 ? 7 : w; }; // 1=Пн … 7=Вс
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = (n) => Math.round(n).toLocaleString('ru-RU');
function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
const fmtDur = (sec) => sec < 60 ? `${sec} сек` : `${Math.round(sec / 60)} мин`;
const pts = (n) => `${fmtNum(n)} ${plural(n, 'очко', 'очка', 'очков')}`;

function fmtDayTitle(k) {
  const t = todayKey();
  if (k === t) return 'Сегодня';
  if (k === addDays(t, -1)) return 'Вчера';
  const d = parseKey(k);
  return d.getDate() + ' ' + MONTHS[d.getMonth()];
}
function fmtDayFull(k) {
  const d = parseKey(k);
  return WEEKDAYS[weekday(k) - 1] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
}
function fmtStamp(ts) {
  const d = new Date(ts);
  const k = dkey(d);
  const base = k === todayKey() ? 'сегодня' : k === addDays(todayKey(), -1) ? 'вчера' : d.getDate() + ' ' + MONTHS[d.getMonth()];
  return `${base}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ---------- Данные ---------- */
let S;
const ui = { tab: 'today', day: todayKey(), lastToday: todayKey(), edit: null, redit: null, timer: null, confirmCb: null, bpRange: 30, bpEdit: null, progView: 'main', wRange: 90, wEdit: null, gOpen: null, gEdit: null, exFilter: 'all', spPicking: false, wk: null };

function defaultState() {
  const t = todayKey();
  const all = [1, 2, 3, 4, 5, 6, 7];
  const h = (name, emoji, part, extra = {}) => ({
    id: uid(), name, emoji, type: 'check', target: 1, unit: '', days: all.slice(), part,
    points: 5, remind: '', created: t, archived: false, ...extra,
  });
  return {
    v: 1,
    habits: [
      h('Почистить зубы', 'toothbrush', 'morning', { remind: '08:00' }),
      h('Утренние таблетки', 'pill', 'morning', { points: 10, remind: '08:30' }),
      h('Зарядка', 'stretch', 'morning', { type: 'timer', target: 600, points: 15 }),
      h('Выпить воды', 'drop', 'any', { type: 'count', target: 8, unit: 'стаканов', points: 10 }),
      h('Съесть фрукты', 'apple', 'day', { type: 'count', target: 2, unit: 'шт.', points: 5 }),
      h('Вечерние таблетки', 'pill', 'evening', { points: 10, remind: '21:00' }),
      h('Почистить зубы', 'toothbrush', 'evening', { remind: '22:30' }),
    ],
    parts: defaultParts(),
    log: {},
    ledger: [],
    bp: [],
    weight: [],
    goals: [],
    workouts: [],
    sport: { home: { prog: '', done: 0 }, db: { prog: '', done: 0 }, finished: 0, push: {} },
    rewards: [
      { id: uid(), name: 'Пицца', emoji: 'pizza', price: 300 },
      { id: uid(), name: 'Поход в кино', emoji: 'film', price: 600 },
      { id: uid(), name: 'Новая игра', emoji: 'gamepad', price: 1500 },
    ],
    ach: [],
    settings: { theme: 'night', accent: 'aqua', design: 2, name: 'Босс', hideInstall: false, push: defaultPush(), bp: { remind: '' }, weight: defaultWeight(), sport: { rTime: '', rDays: [1, 3, 5], section: 'morning' } },
  };
}
function defaultWeight() { return { goal: 0, goalStart: 0, rTime: '', rDay: 7 }; }
function defaultPush() {
  return { on: false, id: '', token: '', summary: '21:30', repeat: 0, quiet: { on: false, from: '23:00', to: '07:00' } };
}

const findPart = (id) => S.parts.find((p) => p.id === id);
const partFull = (p) => p.full || p.name;
// Плитка с таким id, а если её удалили — плитка без времени или последняя
function partOr(id, list = S.parts) {
  return (list.find((p) => p.id === id) || list.find((p) => !p.from) || list[list.length - 1]).id;
}
function normalize(data) {
  const d = defaultState();
  data.habits = Array.isArray(data.habits) ? data.habits : [];
  data.log = data.log && typeof data.log === 'object' ? data.log : {};
  data.ledger = Array.isArray(data.ledger) ? data.ledger : [];
  data.ledger.forEach((l) => { if (l && !l.id) l.id = uid(); });
  data.rewards = Array.isArray(data.rewards) ? data.rewards : [];
  data.ach = Array.isArray(data.ach) ? data.ach : [];
  data.bp = Array.isArray(data.bp) ? data.bp : [];
  data.weight = Array.isArray(data.weight) ? data.weight : [];
  data.goals = Array.isArray(data.goals) ? data.goals : [];
  data.workouts = Array.isArray(data.workouts) ? data.workouts : [];
  const sp = data.sport || {};
  data.sport = { home: { prog: '', done: 0 }, db: { prog: '', done: 0 }, finished: sp.finished || 0, push: sp.push && typeof sp.push === 'object' ? sp.push : {}, was: sp.was && typeof sp.was === 'object' ? sp.was : {}, ...(sp.home ? { home: sp.home } : {}), ...(sp.db ? { db: sp.db } : {}) };
  if (sp.prog && !sp.home) { // старый формат: одна программа на всё
    const sec = { fat: 'home', body: 'home', back: 'home', mass: 'db' }[sp.prog];
    if (sec) data.sport[sec] = { prog: sp.prog, done: sp.done || 0 };
  }
  data.settings = { ...d.settings, ...(data.settings || {}) };
  [data.habits, data.rewards, data.goals || []].forEach((list) => list.forEach((x) => { if (x && x.emoji) x.emoji = toIc(x.emoji); }));
  // плитки: у старых копий данных их нет — ставим обычные четыре
  const seen = new Set();
  data.parts = (Array.isArray(data.parts) ? data.parts : []).filter((x) => {
    if (!x || !/^[\w-]+$/.test(x.id || '') || !String(x.name || '').trim() || seen.has(x.id)) return false;
    seen.add(x.id); return true;
  }).slice(0, MAX_PARTS).map((x) => ({ ...x, name: String(x.name), from: /^\d\d:\d\d$/.test(x.from || '') ? x.from : '' }));
  if (!data.parts.length) data.parts = defaultParts();
  data.habits.forEach((h) => { if (!data.parts.some((x) => x.id === h.part)) h.part = partOr('any', data.parts); });
  const p = data.settings.push || {};
  data.settings.push = { ...defaultPush(), ...p, quiet: { ...defaultPush().quiet, ...(p.quiet || {}) } };
  data.settings.bp = { remind: '', ...(data.settings.bp || {}) };
  data.settings.weight = { ...defaultWeight(), ...(data.settings.weight || {}) };
  data.settings.sport = { rTime: '', rDays: [1, 3, 5], section: 'morning', ...(data.settings.sport || {}) };
  data.settings.collapsed = data.settings.collapsed || {};
  data.settings.skin = data.settings.skin || 'night';
  // новый дизайн (версия 14): тёмная тема «Ночь», бирюзовый цвет — один раз
  if (data.settings.theme !== 'night') { data.settings.design = 2; data.settings.theme = 'night'; data.settings.accent = 'aqua'; }
  return data;
}

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORE_KEY);
    if (raw) { S = normalize(JSON.parse(raw)); return; }
  } catch (e) { // испорченные данные: откладываем их в сторону и начинаем заново
    try { if (raw && !localStorage.getItem(STORE_KEY + '.broken')) localStorage.setItem(STORE_KEY + '.broken', raw); } catch (e2) { /* нет места */ }
  }
  accDataLost();
  S = defaultState();
  save();
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
  catch (e) { toast('⚠️ Не удалось сохранить'); }
  schedulePushSync();
  accTouch();
}

/* ---------- Дела: логика ---------- */
const activeHabits = () => S.habits.filter((h) => !h.archived);
const findHabit = (id) => S.habits.find((h) => h.id === id);
const isScheduled = (h, k) => !h.archived && k >= h.created && h.days.includes(weekday(k));
const entry = (k, hid) => S.log[k] && S.log[k][hid];
function setEntry(k, hid, e) {
  if (e) { (S.log[k] ||= {})[hid] = e; return; }
  if (S.log[k]) { delete S.log[k][hid]; if (!Object.keys(S.log[k]).length) delete S.log[k]; }
}
const isDone = (h, k) => !!(entry(k, h.id) || {}).done;

// Текущая серия дней подряд (пропуск с причиной серию не рвёт, незаконченное «сегодня» — тоже)
function streak(h, k) {
  const t = todayKey();
  let n = 0, d = k;
  for (let i = 0; i < 1500 && d >= h.created; i++) {
    if (h.days.includes(weekday(d))) {
      const e = entry(d, h.id);
      if (e && e.done) n++;
      else if (e && e.skip) { /* не считаем, но и не рвём */ }
      else if (!(d === k && d === t)) break;
    }
    d = addDays(d, -1);
  }
  return n;
}
function bestStreak(h) {
  const t = todayKey();
  let best = 0, cur = 0, d = h.created;
  for (let i = 0; i < 4000 && d <= t; i++) {
    if (h.days.includes(weekday(d))) {
      const e = entry(d, h.id);
      if (e && e.done) { cur++; best = Math.max(best, cur); }
      else if (e && e.skip) { /* ничего */ }
      else if (d !== t) cur = 0;
    }
    d = addDays(d, 1);
  }
  return best;
}
function rate(h, days = 28) {
  const t = todayKey();
  let total = 0, done = 0;
  for (let i = 0; i < days; i++) {
    const k = addDays(t, -i);
    if (!isScheduled(h, k)) continue;
    const e = entry(k, h.id) || {};
    if (e.skip) continue;
    if (k === t && !e.done) continue;
    total++; if (e.done) done++;
  }
  return total ? Math.round(done / total * 100) : 0;
}
function dayStats(k) {
  const hs = activeHabits().filter((h) => isScheduled(h, k));
  let done = 0, skip = 0;
  hs.forEach((h) => { const e = entry(k, h.id) || {}; if (e.done) done++; else if (e.skip) skip++; });
  const total = hs.length - skip;
  return { done, total, skip, all: hs.length, pct: total ? done / total : 0 };
}

/* ---------- Очки ---------- */
const addLedger = (x) => S.ledger.push({ id: uid(), ts: Date.now(), ...x });
const removeLedger = (ref) => { S.ledger = S.ledger.filter((l) => l.ref !== ref); };
const balance = () => S.ledger.reduce((s, l) => s + l.amount, 0);
const earnedTotal = () => S.ledger.reduce((s, l) => s + (l.amount > 0 ? l.amount : 0), 0);
function levelInfo() {
  const e = earnedTotal();
  let i = 0;
  while (i + 1 < LEVELS.length && e >= LEVELS[i + 1].min) i++;
  const cur = LEVELS[i], next = LEVELS[i + 1];
  return { i, cur, next, earned: e, pct: next ? (e - cur.min) / (next.min - cur.min) : 1 };
}

function markDone(h, k, done) {
  const e = entry(k, h.id) || { v: 0 };
  if (!!e.done === done) return;
  if (done) {
    e.done = true; delete e.skip;
    if (h.type === 'count') e.v = Math.max(e.v || 0, h.target);
    setEntry(k, h.id, e);
    addLedger({ kind: 'habit', ref: h.id + '|' + k, date: k, amount: h.points, note: h.name });
    const st = streak(h, k);
    if (st > 0 && st % STREAK_STEP === 0) {
      addLedger({ kind: 'bonus', ref: 'bonus|' + h.id + '|' + k, date: k, amount: STREAK_BONUS, note: `🔥 Серия ${st} ${plural(st, 'день', 'дня', 'дней')}: ${h.name}` });
      toast(`🔥 Серия ${st} ${plural(st, 'день', 'дня', 'дней')}! +${STREAK_BONUS} бонус`);
    } else {
      toast(`+${h.points} ★  ${h.name}`);
    }
  } else {
    e.done = false;
    if (h.type === 'count') e.v = Math.min(e.v || 0, h.target - 1);
    setEntry(k, h.id, e.v || e.skip ? e : null);
    removeLedger(h.id + '|' + k);
    removeLedger('bonus|' + h.id + '|' + k);
  }
}
function changeCount(h, k, delta) {
  const e = entry(k, h.id) || { v: 0 };
  const nv = Math.max(0, (e.v || 0) + delta);
  e.v = nv; delete e.skip;
  setEntry(k, h.id, nv || e.done ? e : null);
  if (nv >= h.target && !e.done) markDone(h, k, true);
  else if (nv < h.target && e.done) markDone(h, k, false);
}
function setSkip(h, k, reason) {
  if (isDone(h, k)) markDone(h, k, false);
  const e = entry(k, h.id) || { v: 0 };
  if (reason) e.skip = reason; else delete e.skip;
  setEntry(k, h.id, e.skip || e.v ? e : null);
}

/* ---------- Достижения ---------- */
function perfectDays() {
  return Object.keys(S.log).filter((k) => { const s = dayStats(k); return s.total > 0 && s.done === s.total; }).length;
}
function achievements() {
  const anyDone = Object.values(S.log).some((o) => Object.values(o).some((e) => e.done));
  const best = S.habits.reduce((m, h) => Math.max(m, bestStreak(h)), 0);
  const perfect = perfectDays();
  const earned = earnedTotal();
  const spent = S.ledger.some((l) => l.kind === 'spend');
  const goalsDone = S.goals.filter((g) => g.doneAt).length;
  const wkN = S.workouts.length;
  const wl = S.weight.slice().sort((a, b) => a.ts - b.ts);
  let peak = 0, lost = 0;
  wl.forEach((e) => { peak = Math.max(peak, e.kg); lost = Math.max(lost, peak - e.kg); });
  const wsA = S.settings.weight, lastKg = wl.length ? wl[wl.length - 1].kg : 0;
  const wGoalOk = !!(wsA.goal && wsA.goalStart && lastKg && (wsA.goalStart >= wsA.goal ? lastKg <= wsA.goal : lastKg >= wsA.goal));
  return [
    { id: 'first', e: 'checkcircle', n: 'Первый шаг', d: 'Первое дело', ok: anyDone },
    { id: 'perfect1', e: 'star', n: 'Идеальный день', d: 'Все дела за день', ok: perfect >= 1 },
    { id: 'streak7', e: 'flame', n: 'Неделя огня', d: 'Серия 7 дней', ok: best >= 7 },
    { id: 'gift', e: 'gift', n: 'Заслужил', d: 'Первая награда', ok: spent },
    { id: 'pts1000', e: 'gem', n: 'Тысячник', d: '1000 очков', ok: earned >= 1000 },
    { id: 'perfect10', e: 'calcheck', n: 'Железный', d: '10 идеальных дней', ok: perfect >= 10 },
    { id: 'streak30', e: 'bolt', n: 'Месяц силы', d: 'Серия 30 дней', ok: best >= 30 },
    { id: 'legend', e: 'crown', n: 'Легенда', d: 'Уровень «Легенда»', ok: earned >= 6000 },
    { id: 'wk1', e: 'shoe', n: 'Разминулся', d: 'Первая тренировка', ok: wkN >= 1 },
    { id: 'wk20', e: 'run', n: 'Спортсмен', d: '20 тренировок', ok: wkN >= 20 },
    { id: 'prog1', e: 'medal', n: 'От и до', d: 'Пройти программу', ok: (S.sport.finished || 0) >= 1 },
    { id: 'goal1', e: 'target', n: 'В яблочко', d: 'Первая цель', ok: goalsDone >= 1 },
    { id: 'goal5', e: 'rocket', n: 'Целеустремлённый', d: '5 целей', ok: goalsDone >= 5 },
    { id: 'minus5', e: 'scale', n: 'Минус 5', d: 'Сбросить 5 кг', ok: lost >= 5 },
    { id: 'wgoal', e: 'trophy', n: 'Вес взят', d: 'Целевой вес', ok: wGoalOk },
  ];
}
function checkAchievements() {
  achievements().forEach((a) => {
    if (a.ok && !S.ach.includes(a.id)) {
      S.ach.push(a.id);
      // всплывашка о достижении отключена: достижения скрыты (версия 16)
    }
  });
}

/* После любого изменения: сохранить, проверить уровень и достижения, перерисовать */
function commit(lvBefore) {
  checkAchievements();
  checkGoals();
  save();
  const L = levelInfo();
  if (false && lvBefore != null && L.i > lvBefore) { // уровни скрыты по просьбе (версия 16)
    setTimeout(() => celebrate('trophy', `Новый уровень: ${L.cur.name}!`, `Уровень ${L.i + 1}. Так держать${S.settings.name ? ', ' + S.settings.name : ''}!`), 500);
  }
  render();
}

/* ---------- Рисование колец ---------- */
function ring(pct, size, stroke, cls = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
  return `<svg class="ring ${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-width="${stroke}" stroke-dasharray="${c}"
      stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 ${size / 2} ${size / 2})" style="opacity:${p > 0 ? 1 : 0}"/></svg>`;
}

/* =========================================================
   ЭКРАНЫ
   ========================================================= */
function render() {
  applyTheme();
  const v = $('#view');
  v.innerHTML = { today: renderToday, goals: renderGoals, sport: renderSport, health: renderHealth, rewards: () => renderRewards(false), settings: renderSettings }[ui.tab]();
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.tab));
  shownPage = [ui.tab, ui.healthView, ui.progView, ui.sportView].join('|');
}
/* Переход на другую страницу: открываем её сверху и плавно показываем.
   Прокручивается только блок #scroll, поэтому нижнее меню на месте. */
let shownPage = '', pageFade = null;
function showPage() {
  const sc = $('#scroll'), was = shownPage;
  // на время отключаем прокрутку — так должно остановиться движение по инерции от прошлой страницы
  sc.style.overflowY = 'hidden';
  sc.scrollTop = 0;
  render();
  sc.style.overflowY = '';
  if (pageFade) { pageFade.cancel(); pageFade = null; }
  if (shownPage === was || !sc.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  pageFade = $('#view').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
  // если система приостановила анимацию, страница всё равно станет видимой
  const fade = pageFade;
  setTimeout(() => fade.cancel(), 300);
}
// После клавиатуры айфон может оставить весь экран сдвинутым — возвращаем его на место
document.addEventListener('focusout', () => setTimeout(() => {
  const el = document.activeElement;
  if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
  if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
}, 100));

function greeting() {
  const h = new Date().getHours();
  const g = h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
  return g + (accIn() && S.settings.name ? ', ' + S.settings.name : '');
}
// Вошли ли в учётную запись (вход мог и закончиться, например после смены пароля)
const accIn = () => !!acc && acc.need !== 'login';
// Приветствие: без входа — без имени и с кнопкой входа
function helloHtml() {
  return `<span class="hello-g">${esc(greeting())}</span>${accIn() ? '' : '<button class="hello-in" data-action="acc-enter">Вы не авторизованы. <b>Войти</b></button>'}`;
}
function avatarBtn() {
  return `<button class="avatar" data-action="open-settings" aria-label="Профиль и настройки">${ico('person')}</button>`;
}
const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

/* ----- Интересный факт (рубрика «Знаете ли вы?» русской Википедии) -----
   Новый факт каждые полчаса по часам. Фактов 28 тысяч, поэтому за год ни один не повторится.
   Факты лежат в facts/000.json … 059.json по 480 штук; загружается только нужная часть. */
const FACT_EPOCH = new Date(2026, 10, 29, 0, 0, 0).getTime();
const FACT_STEP = 30 * 60000;
const FACTS = { index: null, parts: {}, loading: {} };
const factSlot = () => Math.floor((Date.now() - FACT_EPOCH) / FACT_STEP);
function factFor(slot) {
  const ix = FACTS.index; if (!ix) return null;
  const n = ((slot % ix.total) + ix.total) % ix.total, part = Math.floor(n / ix.chunk);
  const list = FACTS.parts[part];
  return list ? { ...list[n % ix.chunk], part, n } : { part, n, wait: true };
}
async function loadFactPart(part) {
  if (FACTS.parts[part] || FACTS.loading[part]) return FACTS.loading[part];
  FACTS.loading[part] = fetch(`facts/${String(part).padStart(3, '0')}.json`).then((r) => r.json())
    .then((x) => { FACTS.parts[part] = x; }).finally(() => { delete FACTS.loading[part]; });
  return FACTS.loading[part];
}
async function ensureFact() {
  try {
    if (!FACTS.index) FACTS.index = await fetch('facts/index.json').then((r) => r.json());
    const f = factFor(factSlot());
    if (f.wait) await loadFactPart(f.part);
    // заранее подгрузить следующую часть, когда текущая подходит к концу
    const ix = FACTS.index, next = Math.floor(((f.n + 48) % ix.total) / ix.chunk);
    if (next !== f.part) loadFactPart(next).catch(() => {});
  } catch (e) { return; } // нет интернета и файл ещё не сохранён — карточку просто не показываем
  const el = document.getElementById('fact-slot');
  if (el) el.innerHTML = factCardHtml();
}
let factShown = null;
function factCardHtml() {
  const f = factFor(factSlot());
  if (!f || f.wait) { setTimeout(ensureFact, 0); return ''; }
  factShown = factSlot();
  const url = 'https://ru.wikipedia.org/wiki/' + encodeURIComponent(f.a.replace(/ /g, '_'));
  // значок ссылки держится за последнее слово, чтобы не уехать один на новую строку
  const txt = f.t.trim(), cut = txt.lastIndexOf(' ') + 1, last = txt.slice(cut);
  const tail = `${esc(last)}${ico('extlink', 'fact-link')}`;
  return `<a class="fact-card" href="${url}" target="_blank" rel="noopener" aria-label="Интересный факт. ${esc(txt)} Открыть статью в Википедии">
      <div class="fact-top"><span class="t-ic">${ico('bulb')}</span>Интересный факт</div>
      <div class="fact-text">${esc(txt.slice(0, cut))}${last.length > 22 ? tail : `<span class="nw">${tail}</span>`}</div></a>`;
}
// каждую минуту: если наступили новые полчаса — показать следующий факт
setInterval(() => { if (ui.tab === 'today' && factShown !== null && factShown !== factSlot()) ensureFact(); }, 60000);

/* ----- Сегодня ----- */
const habitClosed = (h, k) => { const e = entry(k, h.id) || {}; return !!(e.done || e.skip); };
const partHabits = (id, k) => activeHabits().filter((h) => h.part === id && isScheduled(h, k));
const timedParts = () => S.parts.filter((p) => p.from).sort((a, b) => a.from.localeCompare(b.from));
// Какую плитку открыть: сегодня — текущую по времени, а если в ней всё сделано — ту, где остались дела
function pickPart(k) {
  const timed = timedParts(), now = k === todayKey() ? partNow() : '';
  const n = Math.max(0, timed.findIndex((p) => p.id === now));
  const seq = [...timed.slice(n), ...S.parts.filter((p) => !p.from), ...timed.slice(0, n)].map((p) => p.id);
  return seq.find((id) => partHabits(id, k).some((h) => !habitClosed(h, k)))
    || seq.find((id) => partHabits(id, k).length) || seq[0];
}
function renderToday() {
  const k = ui.day, t = todayKey(), isToday = k === t;
  if (!ui.part || !findPart(ui.part)) { ui.part = pickPart(k); ui.partClock = partNow(); }
  const install = !isStandalone() && !S.settings.hideInstall ? `
    <div class="card banner"><div class="b-ico">${ico('plussquare')}</div><div style="flex:1"><b>Установите на экран «Домой»</b>
      <div class="row-sub">В Safari нажмите «Поделиться» (квадрат со стрелкой), затем «На экран "Домой"». Ежедневник откроется как обычное приложение.</div></div>
      <button class="x" data-action="install-hide" aria-label="Скрыть">✕</button></div>` : '';

  const tiles = S.parts.map((p) => {
    const list = partHabits(p.id, k), left = list.filter((h) => !habitClosed(h, k)).length;
    const done = list.filter((h) => isDone(h, k)).length;
    const total = list.length - list.filter((h) => habitClosed(h, k) && !isDone(h, k)).length; // пропущенные не считаем
    const state = !list.length ? '–' : !left ? `<span class="pt-ok">${ICON_CHECK}</span>` : `${done} из ${total}`;
    const say = !list.length ? 'дел нет' : !left ? 'всё сделано' : `сделано ${done} из ${total}`;
    return `<button class="pt ${ui.part === p.id ? 'on' : ''}" data-action="part-pick" data-v="${p.id}" aria-pressed="${ui.part === p.id}" aria-label="${esc(partFull(p))}: ${say}">
      <span class="pt-n">${esc(p.name)}</span><span class="pt-c">${state}</span></button>`;
  }).join('');

  const part = findPart(ui.part), np = S.parts.length, cols = np <= 4 ? np : np <= 6 ? 3 : 4;
  const all = partHabits(part.id, k).sort((a, b) => (a.remind || '99').localeCompare(b.remind || '99'));
  const open = all.filter((h) => !habitClosed(h, k)), closed = all.filter((h) => habitClosed(h, k));
  const note = open.length ? `${open.length} ${plural(open.length, 'дело', 'дела', 'дел')}`
    : !all.length ? '' : closed.some((h) => isDone(h, k)) ? 'Всё сделано' : 'Пропущено';
  const anyToday = activeHabits().some((h) => isScheduled(h, k));
  const empty = !activeHabits().length ? 'Пока нет ни одного дела' : !anyToday ? 'На этот день дел нет' : 'В этой плитке дел нет';
  const wd = WEEKDAYS[weekday(k) - 1];
  const title = isToday || k === addDays(t, -1) ? fmtDayTitle(k) : wd[0].toUpperCase() + wd.slice(1);
  const dt = parseKey(k);

  return `
    <div id="acc-slot">${accBannerHtml()}</div>
    <div class="hello">${avatarBtn()}<div class="hello-t" id="hello-t">${helloHtml()}</div>
      <button class="pill" data-action="tab" data-tab="rewards"><span class="star">★</span>${fmtNum(balance())}</button></div>
    <div id="fact-slot">${factCardHtml()}</div>
    ${install}
    <header class="lg-header day-head"><h1>${title}</h1>
      <button class="pill day-btn" data-action="day-open" aria-label="Выбрать день: ${fmtDayFull(k)}">${dt.getDate()} ${MONTHS[dt.getMonth()]}${ICON_CHEV}</button></header>
    ${!isToday ? '<button class="link today-link" data-action="go-today">Вернуться к сегодня</button>' : ''}
    <div class="parts" style="--cols:${cols}">${tiles}</div>
    <div class="part-head"><b>${esc(partFull(part))}</b><span>${note}</span></div>
    ${all.length ? `<div class="list">${[...open, ...closed].map((h) => habitRow(h, k)).join('')}</div>`
      : `<div class="card empty"><div class="e">${ico('cloudsun')}</div>${empty}</div>`}`;
}

/* ----- Настройка плитки (долгое нажатие) ----- */
const nDel = (n) => `${n} ${plural(n, 'дело', 'дела', 'дел')}`;
const partChecks = (id, k) => partHabits(id, k).filter((h) => h.type === 'check' && !habitClosed(h, k));
function openPartMenu(id) { if (!findPart(id)) return; ui.pm = id; openSheet(partMenuHtml()); }
function partMenuHtml() {
  const p = findPart(ui.pm), i = S.parts.indexOf(p), n = partChecks(p.id, ui.day).length;
  const item = (a, label, cls = '') => `<button class="menu-item ${cls}" data-action="${a}">${label}</button>`;
  return `
    <div class="menu-head"><div class="menu-title">${esc(partFull(p))}</div>
      <div class="menu-sub">${p.from ? `Открывается сама с ${p.from}` : 'Без времени'}</div></div>
    <div class="menu-list">
      ${item('pt-add', 'Добавить дело')}
      ${n ? item('pt-all', `Отметить всё (${n})`) : ''}
      ${item('pt-rename', 'Переименовать')}
      ${item('pt-time', 'Время')}
    </div>
    ${S.parts.length > 1 ? `<div class="pt-move">
      <button data-action="pt-move" data-dir="-1" ${i === 0 ? 'disabled' : ''}>‹ Левее</button>
      <button data-action="pt-move" data-dir="1" ${i === S.parts.length - 1 ? 'disabled' : ''}>Правее ›</button></div>` : ''}
    <div class="menu-list">
      ${item('pt-new', 'Новая плитка')}
      ${S.parts.length > 1 ? item('pt-del', 'Удалить плитку', 'red') : ''}
    </div>
    <button class="btn plain" data-action="close-sheet">Закрыть</button>`;
}
// mode: name — переименовать, time — время, new — новая плитка
function openPartForm(mode) {
  if (mode === 'new' && S.parts.length >= MAX_PARTS) { toast(`Можно сделать не больше ${MAX_PARTS} плиток`); return; }
  const p = mode === 'new' ? { id: '', name: '', from: '' } : findPart(ui.pm);
  if (!p) return;
  ui.pe = { mode, id: p.id, name: p.name, timed: !!p.from, from: p.from || '09:00' };
  openSheet(partFormHtml());
}
function syncPartForm() {
  const n = $('#pt-name'), f = $('#pt-from');
  if (n) ui.pe.name = n.value;
  if (f) ui.pe.from = f.value;
}
function partFormHtml() {
  const e = ui.pe, p = e.id ? findPart(e.id) : null;
  return `<div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button>
      <div class="sheet-title">${{ name: 'Переименовать', time: 'Время плитки', new: 'Новая плитка' }[e.mode]}</div>
      <button class="link strong" data-action="pt-save">Готово</button></div>
    ${e.mode === 'time' ? `<div class="hint" style="text-align:center;margin-top:0">${esc(partFull(p))}</div>`
      : `<div class="group"><input id="pt-name" class="field" placeholder="Например: Работа" value="${esc(e.name)}" maxlength="12"></div>
      <div class="hint">До 12 символов. Если название не поместится на плитке, целиком оно будет над списком дел.</div>`}
    ${e.mode === 'name' ? '' : `<div class="group" style="margin-top:12px">
      <button class="set-row" data-action="pt-timed"><span class="ic">${ico('clock')}</span><span class="lbl">Открывать по времени</span><span class="switch ${e.timed ? 'on' : ''}"></span></button>
      ${e.timed ? `<label class="cell">С какого времени<input id="pt-from" type="time" value="${e.from}"></label>` : ''}</div>
      <div class="hint">${e.timed ? 'С этого времени плитка будет открываться сама, пока не начнётся следующая.' : 'Плитка не привязана ко времени.'} Напоминания о делах не изменятся.</div>`}`;
}
function savePartForm() {
  syncPartForm();
  const e = ui.pe, name = e.name.trim().slice(0, 12);
  const same = (x) => x.id !== e.id;
  if (e.mode !== 'time') {
    if (!name) { toast('Напишите название плитки'); return; }
    if (S.parts.some((x) => same(x) && x.name.toLowerCase() === name.toLowerCase())) { toast(`Плитка «${name}» уже есть`); return; }
  }
  const from = e.timed ? e.from : '';
  if (e.mode !== 'name' && e.timed) {
    if (!from) { toast('Выберите время'); return; }
    const other = S.parts.find((x) => same(x) && x.from === from);
    if (other) { toast(`С ${from} уже открывается «${other.name}»`); return; }
  }
  if (e.mode === 'new') {
    const p = { id: 'p' + uid(), name, from };
    S.parts.push(p);
    if (ui.tab !== 'today') { ui.tab = 'today'; ui.day = todayKey(); }
    ui.part = p.id;
  } else {
    const p = findPart(e.id);
    if (e.mode === 'name') { if (p.name !== name) { p.name = name; delete p.full; } } else p.from = from;
  }
  ui.partClock = partNow(); // выбранная плитка остаётся открытой
  const msg = e.mode === 'new' ? 'Плитка добавлена' : 'Сохранено';
  ui.pe = null; closeSheet(); commit(); toast(msg);
}
function deletePart(id, to) {
  if (S.parts.length < 2) return;
  const p = findPart(id), dest = to ? findPart(to) : null, n = activeHabits().filter((h) => h.part === id).length;
  if (!p || (n && !dest)) return;
  confirmSheet({ emoji: 'trash', title: `Удалить плитку «${esc(p.name)}»?`,
    text: n ? `Дела перейдут в «${esc(partFull(dest))}»: ${n}. Отметки и очки сохранятся.` : 'Дел в ней нет. Отметки и очки сохранятся.', ok: 'Удалить', danger: true }, () => {
    S.parts = S.parts.filter((x) => x.id !== id);
    const target = dest ? dest.id : partOr('any');
    S.habits.forEach((h) => { if (h.part === id) h.part = target; });
    if (ui.part === id) ui.part = dest ? dest.id : null;
    ui.partClock = partNow();
    commit(); toast('Плитка удалена');
  });
}

// Окошко выбора дня: месяц, будущие дни недоступны
const MONTH_TITLES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
function dayPickHtml() {
  const t = todayKey(), first = ui.cal, m = parseKey(first);
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  let cells = '<span></span>'.repeat(weekday(first) - 1);
  for (let i = 0; i < days; i++) {
    const d = addDays(first, i), fut = d > t, pct = fut ? 0 : Math.round(dayStats(d).pct * 100);
    cells += `<button class="cd ${d === ui.day ? 'sel' : ''} ${d === t ? 'today' : ''}" data-action="pick-day" data-day="${d}" ${fut ? 'disabled' : ''} aria-label="${fmtDayFull(d)}">
      ${i + 1}<span class="cd-bar"><i style="width:${pct}%"></i></span></button>`;
  }
  return `<div class="sheet-head"><span style="width:70px"></span><div class="sheet-title">Выберите день</div><button class="link" data-action="close-sheet" style="width:70px;text-align:right">Закрыть</button></div>
    <div class="cal-nav"><button data-action="cal-month" data-dir="-1" aria-label="Прошлый месяц">‹</button>
      <b>${MONTH_TITLES[m.getMonth()]} ${m.getFullYear()}</b>
      <button data-action="cal-month" data-dir="1" aria-label="Следующий месяц" ${first.slice(0, 7) >= t.slice(0, 7) ? 'disabled' : ''}>›</button></div>
    <div class="cal">${DAY_NAMES.map((n) => `<span class="cal-n">${n}</span>`).join('')}${cells}</div>
    <div class="hint">Полоска под числом показывает, сколько дел сделано в этот день.</div>`;
}

function habitCtrl(h, k) {
  const e = entry(k, h.id) || {}, done = !!e.done, skip = !!e.skip;
  if (skip) return `<button class="ghost" data-action="unskip" data-id="${h.id}">Вернуть</button>`;
  if (done || h.type === 'check') return `<button class="check ${done ? 'on' : ''}" data-action="toggle" data-id="${h.id}" aria-label="Отметить">${ICON_CHECK}</button>`;
  if (h.type === 'count') return `<button class="count-btn" data-action="inc" data-id="${h.id}" aria-label="Плюс один">${ring((e.v || 0) / h.target, 40, 4)}<span>+1</span></button>`;
  return `<button class="play" data-action="timer" data-id="${h.id}" aria-label="Запустить таймер">${ICON_PLAY}</button>`;
}
// Плитка, чьё время сейчас идёт. До самой ранней плитки ещё действует последняя вчерашняя
function partNow() {
  const timed = timedParts(), d = new Date(), t = pad(d.getHours()) + ':' + pad(d.getMinutes());
  const cur = timed.filter((p) => p.from <= t).pop() || timed[timed.length - 1];
  return cur ? cur.id : '';
}
// Ближайшее несделанное дело: по времени напоминания, иначе — из текущей части дня
function nextHabit(k) {
  const pend = activeHabits().filter((h) => isScheduled(h, k) && !(entry(k, h.id) || {}).done && !(entry(k, h.id) || {}).skip);
  if (!pend.length) return null;
  const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
  const toM = (x) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
  const timed = pend.filter((h) => h.remind).sort((a, b) => a.remind.localeCompare(b.remind));
  const soon = timed.find((h) => toM(h.remind) >= nowM - 60);
  if (soon && toM(soon.remind) - nowM <= 120) return soon; // скоро (в ближайшие 2 часа) — это важнее всего
  const order = ['morning', 'day', 'evening', 'any'], cur = order.indexOf(partNow());
  const inPart = pend.filter((h) => h.part === order[cur] || h.part === 'any');
  if (inPart.length) return inPart.sort((a, b) => (a.part === 'any') - (b.part === 'any') || (a.remind || '99').localeCompare(b.remind || '99'))[0];
  if (soon) return soon;
  return pend.slice().sort((a, b) => {
    const pa = order.indexOf(a.part), pb = order.indexOf(b.part);
    const da = pa === 3 ? 0 : (pa - cur + 3) % 3, db = pb === 3 ? 0 : (pb - cur + 3) % 3;
    return da - db;
  })[0];
}

function habitRow(h, k) {
  const e = entry(k, h.id) || {}, done = !!e.done, skip = !!e.skip, s = streak(h, k);
  let sub = [];
  if (h.type === 'count') sub.push(`${e.v || 0} из ${h.target}${h.unit ? ' ' + esc(h.unit) : ''}`);
  if (h.type === 'timer') sub.push(ico('timer', 'sm') + ' ' + fmtDur(h.target));
  if (h.remind) sub.push(ico('bell', 'sm') + ' ' + h.remind);
  if (skip) sub = ['Пропущено · ' + esc(e.skip)];
  let ctrl;
  if (skip) ctrl = `<button class="ghost" data-action="unskip" data-id="${h.id}">Вернуть</button>`;
  else if (done || h.type === 'check') ctrl = `<button class="check ${done ? 'on' : ''}" data-action="toggle" data-id="${h.id}" aria-label="Отметить">${ICON_CHECK}</button>`;
  else if (h.type === 'count') ctrl = `<button class="count-btn" data-action="inc" data-id="${h.id}" aria-label="Плюс один">${ring((e.v || 0) / h.target, 40, 4)}<span>+1</span></button>`;
  else ctrl = `<button class="play" data-action="timer" data-id="${h.id}" aria-label="Запустить таймер">${ICON_PLAY}</button>`;
  return `<div class="sw" data-id="${h.id}"><button class="sw-del" data-action="menu-delete" data-id="${h.id}" aria-label="Удалить">${ico('trash')}<span>Удалить</span></button>
    <div class="row ${done ? 'done' : ''} ${skip ? 'skipped' : ''}" data-action="habit-menu" data-id="${h.id}">
    <div class="row-emoji">${glyph(h.emoji)}</div>
    <div class="row-main"><div class="row-title"><span class="t">${esc(h.name)}</span>${s >= 2 ? `<span class="streak">${ico('flame', 'sm')}${s}</span>` : ''}</div>
      ${sub.length ? `<div class="row-sub">${sub.join(' · ')}</div>` : ''}</div>
    <div class="row-pts">+${h.points}</div>${ctrl}</div></div>`;
}

/* ----- Прогресс: статистика ----- */
function statsHtml() {
  const t = todayKey();
  let cols = '', sum7 = 0, n7 = 0, sum28 = 0, n28 = 0;
  for (let i = 27; i >= 0; i--) {
    const k = addDays(t, -i), s = dayStats(k);
    const off = s.total === 0;
    cols += `<div class="col ${off ? 'off' : ''}" title="${fmtDayTitle(k)}"><i style="height:${off ? 0 : Math.max(4, s.pct * 100)}%"></i></div>`;
    if (!off && !(k === t && s.done < s.total)) { sum28 += s.pct; n28++; if (i < 7) { sum7 += s.pct; n7++; } }
  }
  const avg7 = n7 ? Math.round(sum7 / n7 * 100) : 0, avg28 = n28 ? Math.round(sum28 / n28 * 100) : 0;
  return `
    <div class="section-title" style="margin-top:14px">Последние 4 недели</div>
    <div class="card">
      <div class="chart">${cols}</div>
      <div class="chart-axis"><span>${fmtDayTitle(addDays(t, -27))}</span><span>сегодня</span></div>
    </div>
    <div class="stats3" style="margin-top:10px">
      <div class="stat"><b>${avg7}%</b><span>за неделю</span></div>
      <div class="stat"><b>${avg28}%</b><span>за 4 недели</span></div>
      <div class="stat"><b>${perfectDays()}</b><span>${plural(perfectDays(), 'идеальный день', 'идеальных дня', 'идеальных дней')}</span></div>
    </div>`;
}

/* ----- Награды ----- */
function renderRewards(embedded) {
  const bal = balance(), L = levelInfo();
  const rewards = S.rewards.slice().sort((a, b) => a.price - b.price);
  const histAll = S.ledger.slice().sort((a, b) => b.ts - a.ts), hist = histAll.slice(0, ui.histN || 40);
  return `
    ${embedded ? '' : `<header class="lg-header"><div><div class="eyebrow">Копите и тратьте</div><h1>Награды</h1></div>
      <div class="hdr-actions"><button class="icon-btn" data-action="reward-new" aria-label="Новая награда">${ICON_PLUS}</button></div></header>`}
    <div class="balance"${embedded ? ' style="margin-top:14px"' : ''}>
      <div class="big">★ ${fmtNum(bal)}</div>
      <div class="lbl">${plural(bal, 'очко', 'очка', 'очков')} на счету</div>
    </div>
    <div class="section-title">Магазин наград</div>
    ${rewards.length ? '<div class="hint" style="margin-top:0;margin-bottom:10px">Чтобы удалить награду, сдвиньте её влево.</div>' : ''}
    <div class="list${rewards.length ? ' hist-list' : ''}">${rewards.length ? rewards.map((r) => {
      const can = bal >= r.price;
      return `<div class="sw"><button class="sw-del" data-action="reward-delete" data-id="${r.id}" aria-label="Удалить: ${esc(r.name)}">${ico('trash')}<span>Удалить</span></button>
      <div class="reward" data-action="reward-edit" data-id="${r.id}">
        <div class="re">${glyph(r.emoji)}</div>
        <div class="rm"><div class="rn">${esc(r.name)}</div><div class="rp">★ ${fmtNum(r.price)}</div>
          <div class="bar"><i style="width:${Math.max(0, Math.min(100, Math.round(bal / r.price * 100)))}%"></i></div></div>
        ${can ? `<button class="get" data-action="reward-get" data-id="${r.id}">Получить</button>`
              : `<button class="get wait" data-action="reward-edit" data-id="${r.id}">ещё ${fmtNum(r.price - bal)}</button>`}
      </div></div>`;
    }).join('') : `<div class="empty"><div class="e">${ico('gift')}</div>Придумайте себе награду — и копите на неё очки</div>`}
    </div>
    <button class="btn plain" data-action="reward-new">Добавить награду</button>
    <div class="section-title">История</div>
    ${hist.length ? '<div class="hint" style="margin-top:0;margin-bottom:10px">Чтобы удалить запись, сдвиньте её влево.</div>' : ''}
    <div class="list hist-list">${hist.length ? hist.map((l) => `
      <div class="sw"><button class="sw-del" data-action="led-del" data-id="${l.id}" aria-label="Удалить: ${esc(noEmoji(l.note))}">${ico('trash')}<span>Удалить</span></button>
      <div class="hist"><div class="hm"><div class="hn">${esc(noEmoji(l.note))}</div><div class="hd">${l.kind === 'spend' ? fmtStamp(l.ts) : fmtDayTitle(l.date)}</div></div>
        <div class="ha ${l.amount >= 0 ? 'plus' : 'minus'}">${l.amount >= 0 ? '+' : '−'}${fmtNum(Math.abs(l.amount))}</div></div></div>`).join('')
      : '<div class="empty">Здесь появятся заработанные и потраченные очки</div>'}
    </div>
    ${histAll.length > hist.length ? `<button class="btn plain" data-action="led-more">Показать ещё (${fmtNum(histAll.length - hist.length)})</button>` : ''}`;
}

/* ----- Настройки ----- */
function renderSettings() {
  const s = S.settings;
  const habits = activeHabits();
  return `
    <header class="sub-header"><button class="link back" data-action="close-settings">‹ ${{ today: 'Сегодня', goals: 'Цели', rewards: 'Награды', health: 'Здоровье', sport: 'Спорт' }[ui.prevTab] || 'Назад'}</button></header>
    <h1 class="sub-title">Настройки</h1>
    <div class="group-title">Профиль</div>
    <div class="group"><label class="cell">Обращение<input id="s-name" class="name-input" value="${esc(s.name)}" maxlength="20" placeholder="Имя"></label></div>

    <div class="group-title">Тема</div>
    <div class="skins">${Object.entries(THEMES).map(([k, t]) => `<button class="skin ${(s.skin || 'night') === k ? 'on' : ''}" data-action="skin" data-v="${k}">
      <span class="skin-dot" style="background:${t.bg}"><i style="background:${ACCENTS[t.accent]}"></i></span>${t.name}</button>`).join('')}</div>
    <div class="group-title">Цвет кнопок</div>
    <div class="group"><div class="swatches">${Object.entries(ACCENTS).map(([k, c]) =>
      `<button class="swatch ${s.accent === k ? 'on' : ''}" style="background:${c}" data-action="accent" data-v="${k}" aria-label="Цвет"></button>`).join('')}</div></div>

    ${pushSettingsHtml()}

    <div class="hint" style="margin-top:18px">Дела добавляются и удаляются прямо на экране «Сегодня».</div>

    <div class="group-title">Учётная запись</div>
    <div id="acc-box">${accBoxHtml()}</div>

    <div class="group-title">Копия в файл</div>
    <div class="group">
      <button class="set-row" data-action="export"><span class="ic">${ico('share')}</span><span class="lbl">Сохранить копию данных</span><span class="chev">›</span></button>
      <button class="set-row" data-action="import"><span class="ic">${ico('download')}</span><span class="lbl">Загрузить копию</span><span class="chev">›</span></button>
    </div>
    <div class="hint">${acc ? 'Запасной способ: файл можно хранить, например, в «Файлах». Он не зашифрован, никому его не отправляйте.'
      : 'Сейчас все данные хранятся только в этом телефоне. Создайте учётную запись или время от времени сохраняйте копию в «Файлы». Файл не зашифрован, никому его не отправляйте.'}</div>

    <div class="group-title">Скоро в Ежедневнике</div>
    <div class="group">
      ${[['camera', 'Фото тонометра', 'цифры заполнятся сами по фото экрана']]
        .map(([i, n, d]) => `<div class="soon"><span class="ic">${ico(i)}</span><div><div>${n}</div><div class="st">${d}</div></div></div>`).join('')}
    </div>
    <div class="about"><img src="icons/icon-180.png?v=2" alt="">Ежедневник · версия 35</div>
    <div class="about-src">Факты взяты из рубрики «Знаете ли вы?» <a href="https://ru.wikipedia.org/wiki/Проект:Знаете_ли_вы/Архив_рубрики" target="_blank" rel="noopener">русской Википедии</a>, тексты обработаны. Лицензия <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ru" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</div>
    <div class="about-src">Ролики упражнений сделаны на основе моделей <a href="https://github.com/Z-Anatomy/The-blend" target="_blank" rel="noopener">Z-Anatomy</a> (CC BY-SA 4.0) и <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html" target="_blank" rel="noopener">BodyParts3D</a>, © The Database Center for Life Science (<a href="https://creativecommons.org/licenses/by-sa/2.1/jp/" target="_blank" rel="noopener">CC BY-SA 2.1 Japan</a>). Изменения: части тела объединены, добавлены скелет, движения и цвет. Лицензия роликов — <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ru" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</div>`;
}

/* ----- Настройки: напоминания ----- */
function pushSettingsHtml() {
  const p = S.settings.push;
  const head = '<div class="group-title">Напоминания</div>';
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!isStandalone() || !supported) {
    return head + `<div class="group"><div class="set-row"><span class="ic">${ico('bell')}</span><span class="lbl">Уведомления</span><span class="val">недоступны</span></div></div>
      <div class="hint">${!isStandalone()
        ? 'Уведомления на айфоне работают, только когда Ежедневник открыт с иконки на экране «Домой».'
        : 'Этот телефон не поддерживает уведомления от веб-приложений. Нужна iOS 16.4 или новее.'}</div>`;
  }
  if (Notification.permission === 'denied') {
    return head + `<div class="group"><div class="set-row"><span class="ic">${ico('bellslash')}</span><span class="lbl">Уведомления</span><span class="val">запрещены</span></div></div>
      <div class="hint">Разрешите их в «Настройки» айфона → «Уведомления» → «Ежедневник» (у старой иконки — «Качалка»), затем вернитесь сюда.</div>`;
  }
  if (!p.on) {
    return head + `<div class="group"><button class="set-row accent" data-action="push-on"><span class="ic">${ico('bell')}</span><span class="lbl">Включить уведомления</span></button></div>
      <div class="hint">Ежедневник напомнит о делах в то время, которое указано у дела, и пришлёт вечернюю сводку. Уже отмеченные дела не напоминаются.</div>`;
  }
  const st = ui.pushMsg || { cls: '', text: 'Соединяюсь с сервером…' };
  const repeat = [[0, 'Нет'], [15, '15 мин'], [30, '30 мин'], [60, '1 час']]
    .map(([v, l]) => `<button class="${p.repeat === v ? 'on' : ''}" data-action="push-repeat" data-v="${v}">${l}</button>`).join('');
  const withTime = activeHabits().filter((h) => h.remind).length;
  return head + `<div class="group">
      <button class="set-row" data-action="push-off"><span class="ic">${ico('bell')}</span><span class="lbl">Уведомления</span><span class="switch on" aria-label="Включены"></span></button>
      <label class="cell">Вечерняя сводка<input id="p-summary" type="time" value="${p.summary}"></label>
      <button class="set-row" data-action="push-quiet"><span class="ic">${ico('moon')}</span><span class="lbl">Тихие часы</span><span class="switch ${p.quiet.on ? 'on' : ''}"></span></button>
      ${p.quiet.on ? `<label class="cell">С<input id="p-qfrom" type="time" value="${p.quiet.from}"></label>
        <label class="cell">До<input id="p-qto" type="time" value="${p.quiet.to}"></label>` : ''}
      <div class="cell" style="min-height:40px;padding-top:8px">Повторить, если не отмечено</div>
      <div class="seg inset">${repeat}</div>
      <button class="set-row accent" data-action="push-test"><span class="ic">${ico('send')}</span><span class="lbl">Проверить уведомление</span></button>
    </div>
    <div class="hint push-status"><span class="dot ${st.cls}"></span><span>${esc(st.text)}</span></div>
    <div class="hint">Напоминания приходят для дел, у которых указано время (сейчас таких ${withTime}). Время меняется на экране «Сегодня»: нажмите на дело → «Напоминание». Чтобы сводку не присылать — сотрите её время.</div>`;
}

/* =========================================================
   УВЕДОМЛЕНИЯ: связь с сервером
   ========================================================= */
function b64uToBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
const randomId = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-'[b & 63]).join('');

function setPushMsg(cls, text) {
  ui.pushMsg = { cls, text };
  if (ui.tab === 'settings') {
    const el = document.querySelector('.push-status');
    if (el) el.innerHTML = `<span class="dot ${cls}"></span><span>${esc(text)}</span>`;
  }
}

async function pushSubscription() {
  const reg = await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription())
    || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(VAPID_PUBLIC) });
}

// Что отправляем на сервер: дела (название, значок, дни, время), что закрыто сегодня, настройки
function pushPayload(sub) {
  const p = S.settings.push, t = todayKey();
  const closed = activeHabits().filter((h) => { const e = entry(t, h.id) || {}; return e.done || e.skip; }).map((h) => h.id);
  const habits = activeHabits().map((h) => ({ id: h.id, name: h.name, emoji: '', days: h.days, remind: h.remind || '', points: h.points }));
  if (S.settings.bp.remind) {
    habits.push({ id: 'bp', name: 'Измерить давление', emoji: '', days: [1, 2, 3, 4, 5, 6, 7], remind: S.settings.bp.remind, points: BP_POINTS });
    if (bpMeasuredToday()) closed.push('bp');
  }
  const ws = S.settings.weight;
  if (ws.rTime) {
    habits.push({ id: 'w', name: 'Взвеситься', emoji: '', days: [ws.rDay], remind: ws.rTime, points: W_POINTS });
    if (weighedToday()) closed.push('w');
  }
  const sr = S.settings.sport;
  if (sr.rTime && sr.rDays.length) {
    habits.push({ id: 'sp', name: 'Тренировка', emoji: '', days: sr.rDays, remind: sr.rTime, points: WORKOUT_POINTS });
    if (S.workouts.some((w) => dkey(new Date(w.ts)) === t)) closed.push('sp');
  }
  return {
    id: p.id, token: p.token, sub: sub.toJSON ? sub.toJSON() : sub,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Moscow',
    summary: p.summary, repeat: p.repeat, quiet: p.quiet,
    habits,
    done: { date: t, ids: closed },
  };
}

async function pushPost(path, body) {
  const res = await fetch(PUSH_SERVER + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
  return data;
}

let pushTimer = null, pushBusy = false, pushAgain = false;
function schedulePushSync() {
  if (!S || !S.settings.push.on) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(pushSync, 1500);
}
// Отправить данные на сервер (только если что-то поменялось)
async function pushSync(force = false) {
  const p = S.settings.push;
  if (!p.on || !PUSH_SERVER) return;
  if (pushBusy) { pushAgain = true; return; }
  pushBusy = true;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) { setPushMsg('warn', 'Подписка потерялась — выключите и снова включите уведомления'); return; }
    const body = JSON.stringify(pushPayload(sub));
    if (!force && localStorage.getItem(PUSH_SENT_KEY) === body) { setPushMsg('ok', 'Работают. Сервер знает актуальное расписание'); return; }
    await pushPost('/sync', JSON.parse(body));
    localStorage.setItem(PUSH_SENT_KEY, body);
    setPushMsg('ok', 'Работают. Сервер знает актуальное расписание');
  } catch (e) {
    setPushMsg('warn', 'Нет связи с сервером. Повторю, когда появится интернет');
  } finally {
    pushBusy = false;
    if (pushAgain) { pushAgain = false; schedulePushSync(); }
  }
}

async function pushEnable() {
  if (!PUSH_SERVER) { toast('Сервер уведомлений ещё не подключён'); return; }
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { render(); toast('Уведомления не разрешены'); return; }
    const p = S.settings.push;
    if (!p.id) { p.id = 'dev_' + randomId(24); p.token = randomId(40); }
    await pushSubscription();
    p.on = true;
    localStorage.removeItem(PUSH_SENT_KEY);
    save(); render();
    await pushSync(true);
    if (ui.pushMsg && ui.pushMsg.cls === 'ok') toast('🔔 Уведомления включены');
  } catch (e) {
    toast('Не получилось включить уведомления');
    setPushMsg('warn', 'Ошибка: ' + (e && e.message ? e.message : e));
  }
}

async function pushDisable() {
  const p = S.settings.push;
  try { await pushPost('/off', { id: p.id, token: p.token }); } catch (e) { /* сервер сам забудет телефон */ }
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) { /* ничего */ }
  p.on = false; ui.pushMsg = null;
  localStorage.removeItem(PUSH_SENT_KEY);
  save(); render(); toast('Уведомления выключены');
}

async function pushTest() {
  const p = S.settings.push;
  setPushMsg('', 'Отправляю проверочное уведомление…');
  try {
    await pushSync(true);
    const r = await pushPost('/test', { id: p.id, token: p.token });
    if (r.ok) setPushMsg('ok', 'Отправлено. Если не пришло — проверьте режим «Не беспокоить»');
    else setPushMsg('warn', 'Apple не принял уведомление (код ' + r.status + ')');
  } catch (e) {
    setPushMsg('warn', 'Нет связи с сервером');
  }
}

/* =========================================================
   ДНЕВНИК ДАВЛЕНИЯ (часть 3)
   Записи хранятся только в телефоне: S.bp = [{ id, ts, sys, dia, pulse }]
   ========================================================= */
const BP_POINTS = 5;        // очки за измерение…
const BP_POINTS_PER_DAY = 2; // …но не больше двух раз в день
// Оценка по общепринятым границам (ВОЗ / Российское кардиологическое общество). Это не диагноз.
const BP_LEVELS = [
  { id: 'low', name: 'Пониженное', icon: '↓' },
  { id: 'ok', name: 'Норма', icon: '✓' },
  { id: 'warn', name: 'Повышенное', icon: '!' },
  { id: 'high', name: 'Высокое', icon: '!!' },
  { id: 'vhigh', name: 'Очень высокое', icon: '!!!' },
];
function bpLevel(sys, dia) {
  if (sys >= 160 || dia >= 100) return BP_LEVELS[4];
  if (sys >= 140 || dia >= 90) return BP_LEVELS[3];
  if (sys >= 130 || dia >= 85) return BP_LEVELS[2];
  if (sys < 90 || dia < 60) return BP_LEVELS[0];
  return BP_LEVELS[1];
}
const bpBadge = (lv) => `<span class="bp-badge lv-${lv.id}"><i>${lv.icon}</i>${lv.name}</span>`;
const bpSorted = () => S.bp.slice().sort((a, b) => b.ts - a.ts);
const bpInRange = () => { const from = Date.now() - ui.bpRange * 86400000; return bpSorted().filter((e) => e.ts >= from); };
const avg = (arr) => (arr.length ? Math.round(arr.reduce((s, x) => s + x, 0) / arr.length) : 0);
const fmtBpTime = (ts) => { const d = new Date(ts); return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const bpMeasuredToday = () => S.bp.some((e) => dkey(new Date(e.ts)) === todayKey());

function renderBp() {
  const all = bpSorted(), list = bpInRange(), last = all[0];
  const head = `<header class="sub-header"><button class="link back" data-action="health-view" data-v="main">‹ Здоровье</button></header>
    <h1 class="sub-title">Давление</h1>`;
  const remind = `<div class="section-title">Напоминание</div>
    <div class="group"><label class="cell">Напомнить измерить<input id="bp-remind" type="time" value="${S.settings.bp.remind}"></label></div>
    <div class="hint">${S.settings.bp.remind ? 'Если в этот день давление уже записано — напоминание не придёт. Чтобы выключить, сотрите время.' : 'Сейчас выключено. Выберите время, если хотите напоминание каждый день.'}
      ${S.settings.push.on ? '' : ' Нужны включённые уведомления: профиль (кружок вверху справа) → «Напоминания».'}</div>`;
  if (!last) {
    return head + `<div class="card empty"><div class="e">${ico('stethoscope')}</div>Здесь будет дневник давления.<br>Измерьте давление и запишите три числа с экрана тонометра.
      <button class="btn primary" data-action="bp-new">Записать давление</button></div>` + remind;
  }
  const lv = bpLevel(last.sys, last.dia);
  const ranges = [[7, 'Неделя'], [30, 'Месяц'], [90, '3 месяца']]
    .map(([v, l]) => `<button class="${ui.bpRange === v ? 'on' : ''}" data-action="bp-range" data-v="${v}">${l}</button>`).join('');
  const sys = list.map((e) => e.sys), dia = list.map((e) => e.dia), pul = list.map((e) => e.pulse).filter(Boolean);
  const okPct = list.length ? Math.round(list.filter((e) => bpLevel(e.sys, e.dia).id === 'ok').length / list.length * 100) : 0;
  return head + `
    <div class="card bp-last" data-action="bp-edit" data-id="${last.id}">
      <div class="eyebrow">Последнее · ${fmtStamp(last.ts)}</div>
      <div class="bp-big"><b>${last.sys}/${last.dia}</b>${last.pulse ? `<span>пульс ${last.pulse}</span>` : ''}</div>
      ${bpBadge(lv)}
    </div>
    <button class="btn primary" data-action="bp-new">Записать давление</button>

    <div class="seg" style="margin-top:22px">${ranges}</div>
    ${list.length ? `
    <div class="card bp-chart-card">
      <div class="bp-legend"><span><i class="sw sys"></i>Верхнее</span><span><i class="sw dia"></i>Нижнее</span><span class="ref">- - граница 140 / 90</span></div>
      ${bpChart(list)}
      <div class="bp-tip" id="bp-tip">Нажмите на точку, чтобы увидеть измерение</div>
    </div>
    <div class="stats3" style="margin-top:10px">
      <div class="stat"><b>${avg(sys)}/${avg(dia)}</b><span>в среднем</span></div>
      <div class="stat"><b>${pul.length ? avg(pul) : '—'}</b><span>средний пульс</span></div>
      <div class="stat"><b>${okPct}%</b><span>в норме</span></div>
    </div>
    <div class="stats3" style="margin-top:10px">
      <div class="stat"><b>${Math.max(...sys)}/${Math.max(...dia)}</b><span>самое высокое</span></div>
      <div class="stat"><b>${Math.min(...sys)}/${Math.min(...dia)}</b><span>самое низкое</span></div>
      <div class="stat"><b>${list.length}</b><span>${plural(list.length, 'измерение', 'измерения', 'измерений')}</span></div>
    </div>` : '<div class="card empty" style="margin-top:10px">За этот период измерений нет</div>'}

    <div class="section-title">Для врача</div>
    <div class="group">
      <button class="set-row" data-action="bp-pdf"><span class="ic">${ico('doc')}</span><span class="lbl">Отчёт PDF</span><span class="chev">›</span></button>
      <button class="set-row" data-action="bp-csv"><span class="ic">${ico('table')}</span><span class="lbl">Таблица для Excel</span><span class="chev">›</span></button>
    </div>
    <div class="hint">В отчёт попадает выбранный период (${ui.bpRange} дней). Для PDF откроется окно печати: нажмите «Поделиться» → «Сохранить в Файлы» или отправьте врачу.</div>

    ${remind}

    <div class="section-title">Записи</div>
    <div class="hint" style="margin-top:0;margin-bottom:10px">Чтобы удалить запись, сдвиньте её влево.</div>
    <div class="list hist-list">${(list.length ? list : all.slice(0, 10)).slice(0, 100).map((e) => {
      const l = bpLevel(e.sys, e.dia);
      return `<div class="sw"><button class="sw-del" data-action="bp-delete" data-id="${e.id}" aria-label="Удалить измерение ${e.sys}/${e.dia}">${ico('trash')}<span>Удалить</span></button>
      <div class="row" data-action="bp-edit" data-id="${e.id}">
        <div class="row-main"><div class="row-title"><span class="t bp-val">${e.sys}/${e.dia}</span>${e.pulse ? `<span class="bp-pulse">${ico('heart', 'sm')} ${e.pulse}</span>` : ''}</div>
          <div class="row-sub">${fmtBpTime(e.ts)}</div></div>${bpBadge(l)}</div></div>`;
    }).join('')}</div>
    <div class="hint">Цвет — по общепринятым границам: норма до 130/85, повышенное до 140/90, высокое от 140/90, очень высокое от 160/100. Это подсказка, а не диагноз — решения принимает врач.</div>`;
}

// График: две линии (верхнее и нижнее), одна ось, пунктир — граница 140/90
function bpChart(list) {
  const W = 340, H = 200, L = 30, R = 8, T = 10, B = 22;
  const pts = list.slice().sort((a, b) => a.ts - b.ts);
  const t1 = Date.now(), t0 = t1 - ui.bpRange * 86400000;
  let lo = Math.min(60, ...pts.map((e) => e.dia)) - 5, hi = Math.max(160, ...pts.map((e) => e.sys)) + 5;
  lo = Math.floor(lo / 20) * 20; hi = Math.ceil(hi / 20) * 20;
  const x = (t) => L + (t - t0) / (t1 - t0) * (W - L - R);
  const y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  let grid = '';
  for (let v = lo; v <= hi; v += 20) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="g"/><text x="${L - 5}" y="${y(v) + 4}" class="ax" text-anchor="end">${v}</text>`;
  const ref = [140, 90].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="ref"/>`).join('');
  const line = (key, cls) => pts.length > 1 ? `<polyline class="ln ${cls}" points="${pts.map((e) => `${x(e.ts).toFixed(1)},${y(e[key]).toFixed(1)}`).join(' ')}"/>` : '';
  const dots = (key, cls) => pts.map((e) => `<circle class="dt ${cls}" cx="${x(e.ts).toFixed(1)}" cy="${y(e[key]).toFixed(1)}" r="4"/>`).join('');
  const hits = pts.map((e) => `<rect class="hit" data-action="bp-point" data-id="${e.id}" x="${(x(e.ts) - 9).toFixed(1)}" y="${T}" width="18" height="${H - T - B}"/>`).join('');
  const startLbl = (() => { const d = new Date(t0); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; })();
  return `<svg class="bp-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="График давления за ${ui.bpRange} дней">
    ${grid}${ref}${line('sys', 'sys')}${line('dia', 'dia')}${dots('sys', 'sys')}${dots('dia', 'dia')}
    <text x="${L}" y="${H - 5}" class="ax">${startLbl}</text><text x="${W - R}" y="${H - 5}" class="ax" text-anchor="end">сегодня</text>
    ${hits}</svg>`;
}

function bpEditorHtml() {
  const e = ui.bpEdit, d = new Date(e.ts);
  const when = `${dkey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return `
    <div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button>
      <div class="sheet-title">${e.id ? 'Измерение' : 'Новое измерение'}</div>
      <button class="link strong" data-action="bp-save">Готово</button></div>
    <div class="bp-inputs">
      <label><span>Верхнее</span><input id="b-sys" type="number" inputmode="numeric" min="50" max="280" placeholder="120" value="${e.sys || ''}"></label>
      <div class="slash">/</div>
      <label><span>Нижнее</span><input id="b-dia" type="number" inputmode="numeric" min="30" max="180" placeholder="80" value="${e.dia || ''}"></label>
      <label class="pulse"><span>Пульс</span><input id="b-pulse" type="number" inputmode="numeric" min="30" max="220" placeholder="70" value="${e.pulse || ''}"></label>
    </div>
    <div class="hint">Числа — как на экране тонометра: SYS (верхнее), DIA (нижнее), PUL (пульс). Пульс можно не заполнять.</div>
    <div class="group" style="margin-top:18px"><label class="cell">Когда<input id="b-when" type="datetime-local" value="${when}"></label></div>
    ${e.id ? '<button class="danger-btn" data-action="bp-delete">Удалить измерение</button>' : ''}`;
}

function openBpEditor(id) {
  const e = id ? S.bp.find((x) => x.id === id) : null;
  ui.bpEdit = e ? { ...e } : { id: '', ts: Date.now(), sys: '', dia: '', pulse: '' };
  openSheet(bpEditorHtml());
  if (!e) setTimeout(() => { const f = $('#b-sys'); if (f) f.focus(); }, 350);
}

/* Быстрый ввод: верхнее → нижнее → пульс. Только для нового измерения и один раз на каждое поле,
   чтобы при исправлении курсор никуда не прыгал. */
const BP_NEXT = { 'b-sys': 'b-dia', 'b-dia': 'b-pulse' };
// сколько цифр ждать: верхнее 50–99 и нижнее 30–99 — две, остальные — три
const bpDigits = (id, v) => (/^[5-9]/.test(v) || (id === 'b-dia' && /^[34]/.test(v)) ? 2 : 3);
document.addEventListener('input', (ev) => {
  const f = ev.target, nextId = BP_NEXT[f.id];
  if (!nextId || !ui.bpEdit || ui.bpEdit.id || f.dataset.done) return;
  if (/^delete/.test(ev.inputType || '') || f.value.length < bpDigits(f.id, f.value)) return;
  f.dataset.done = '1';
  const next = $('#' + nextId);
  if (next && !next.value) next.focus();
});
document.addEventListener('focusout', (ev) => { if (BP_NEXT[ev.target.id] && ev.target.value) ev.target.dataset.done = '1'; });

function saveBp(lvBefore) {
  const num = (id) => Number(($(id) || {}).value || 0);
  const sys = num('#b-sys'), dia = num('#b-dia'), pulse = num('#b-pulse');
  const whenVal = ($('#b-when') || {}).value;
  if (!(sys >= 50 && sys <= 280)) { toast('Верхнее давление: от 50 до 280'); return; }
  if (!(dia >= 30 && dia <= 180)) { toast('Нижнее давление: от 30 до 180'); return; }
  if (dia >= sys) { toast('Нижнее должно быть меньше верхнего'); return; }
  if (pulse && !(pulse >= 30 && pulse <= 220)) { toast('Пульс: от 30 до 220'); return; }
  let ts = ui.bpEdit.ts;
  if (whenVal) { const [dd, tt] = whenVal.split('T'); const p = parseKey(dd); const [hh, mm] = tt.split(':').map(Number); p.setHours(hh, mm, 0, 0); ts = p.getTime(); }
  if (ts > Date.now() + 5 * 60000) { toast('Время измерения ещё не наступило'); return; }
  const rec = { id: ui.bpEdit.id || uid(), ts, sys, dia, pulse: pulse || 0 };
  const isNew = !ui.bpEdit.id;
  if (isNew) {
    S.bp.push(rec);
    const day = dkey(new Date(ts));
    const paid = S.ledger.filter((l) => l.kind === 'bp' && l.date === day).length;
    if (paid < BP_POINTS_PER_DAY) addLedger({ kind: 'bp', ref: 'bp|' + rec.id, date: day, amount: BP_POINTS, note: '🩺 Измерение давления' });
  } else {
    Object.assign(S.bp.find((x) => x.id === rec.id), rec);
  }
  ui.bpEdit = null; closeSheet(); commit(lvBefore);
  const lv = bpLevel(sys, dia);
  toast(`${sys}/${dia} — ${lv.name.toLowerCase()}`);
}

/* ----- Выгрузка для врача ----- */
async function shareFile(blob, name, title) {
  try {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function bpCsv() {
  const list = bpInRange().slice().reverse();
  if (!list.length) { toast('За этот период измерений нет'); return; }
  const rows = [['Дата', 'Время', 'Верхнее (SYS)', 'Нижнее (DIA)', 'Пульс', 'Оценка']];
  list.forEach((e) => { const d = new Date(e.ts); rows.push([`${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`, `${pad(d.getHours())}:${pad(d.getMinutes())}`, e.sys, e.dia, e.pulse || '', bpLevel(e.sys, e.dia).name]); });
  // «;» и метка BOM — чтобы русский Excel сразу открыл по столбцам и с кириллицей
  const csv = '﻿' + rows.map((r) => r.join(';')).join('\r\n');
  shareFile(new Blob([csv], { type: 'text/csv' }), `davlenie-${todayKey()}.csv`, 'Давление — таблица');
}

function bpPdf() {
  const list = bpInRange();
  if (!list.length) { toast('За этот период измерений нет'); return; }
  const sys = list.map((e) => e.sys), dia = list.map((e) => e.dia), pul = list.map((e) => e.pulse).filter(Boolean);
  const from = new Date(Math.min(...list.map((e) => e.ts))), to = new Date(Math.max(...list.map((e) => e.ts)));
  const fd = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
  const pr = $('#print');
  pr.innerHTML = `<h1>Дневник артериального давления</h1>
    <p class="meta">${S.settings.name ? esc(S.settings.name) + ' · ' : ''}период: ${fd(from)} — ${fd(to)} · измерений: ${list.length}</p>
    <table class="sum"><tr><th>Среднее</th><th>Самое высокое</th><th>Самое низкое</th><th>Средний пульс</th></tr>
      <tr><td>${avg(sys)}/${avg(dia)}</td><td>${Math.max(...sys)}/${Math.max(...dia)}</td><td>${Math.min(...sys)}/${Math.min(...dia)}</td><td>${pul.length ? avg(pul) : '—'}</td></tr></table>
    <div class="pchart">${bpChart(list)}</div>
    <table class="rows"><tr><th>Дата</th><th>Время</th><th>Верхнее</th><th>Нижнее</th><th>Пульс</th><th>Оценка</th></tr>
      ${list.map((e) => { const d = new Date(e.ts), l = bpLevel(e.sys, e.dia);
        return `<tr class="lv-${l.id}"><td>${fd(d)}</td><td>${pad(d.getHours())}:${pad(d.getMinutes())}</td><td>${e.sys}</td><td>${e.dia}</td><td>${e.pulse || ''}</td><td>${l.icon} ${l.name}</td></tr>`; }).join('')}</table>
    <p class="foot">Оценка — по общепринятым границам (норма до 130/85, высокое от 140/90). Составлено в приложении «Ежедневник».</p>`;
  setTimeout(() => { window.print(); }, 50);
}

/* =========================================================
   ЦЕЛИ И ВЕС (часть 5)
   S.weight = [{ id, ts, kg }]
   S.goals  = [{ id, name, emoji, deadline, steps: [{ id, name, done }], created, doneAt }]
   ========================================================= */
const W_POINTS = 5;          // за взвешивание (не больше раза в день)
const STEP_POINTS = 10;      // за шаг цели
const GOAL_BONUS = 50;       // за всю цель
const fmtKg = (n) => Number(n).toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const parseKg = (s) => Number(String(s || '').replace(',', '.').trim());
const wSorted = () => S.weight.slice().sort((a, b) => b.ts - a.ts);
const weighedToday = () => S.weight.some((e) => dkey(new Date(e.ts)) === todayKey());
/* Виды целей (g.kind):
   steps  — шаги с галочками (как раньше)
   count  — число: «Прочитать 12 книг». g.target, g.unit, g.value; g.source='workouts' — считать тренировки само
   streak — дни, когда сделано дело g.habitId, начиная с даты создания цели; g.target дней
   clean  — без перерыва: дни с даты g.since, g.target дней; после срыва g.since = сегодня
   monthly — каждый месяц: g.target и g.unit на месяц, g.months месяцев, g.byMonth = { '2026-11': 3 }
   weight — вес: g.start → g.target кг, берётся из записей веса
   g.main — «Цель года» (закреплена сверху) */
const GOAL_KINDS = { steps: 'шаги', count: 'число', streak: 'дни', weight: 'вес', clean: 'без перерыва', monthly: 'по месяцам' };
const GOAL_KIND_NAMES = { steps: 'Шаги', count: 'Число', streak: 'Дни', weight: 'Вес', clean: 'Без перерыва', monthly: 'Каждый месяц' };
const GOAL_KIND_HELP = { steps: 'Большая цель из шагов: отмечайте каждый шаг галочкой.', count: 'Нужно набрать число: книги, километры, рубли, тренировки.',
  streak: 'Сколько дней сделать дело из «Сегодня». Дни считаются сами.', weight: 'Дойти до нужного веса. Считается само по записям веса.',
  clean: 'Сколько дней прожить без вредной привычки. Счёт идёт сам, после срыва его можно начать заново.',
  monthly: 'Один и тот же план на каждый месяц, например 1 книга или 10 000 ₽.' };
const selfTimed = (kind) => kind === 'clean' || kind === 'monthly'; // срок уже задан числом дней или месяцев
const MONTHS_IN = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);
const isDay = (k) => /^\d{4}-\d\d-\d\d$/.test(k || '');
function goalProg(g) {
  const kind = g.kind || 'steps';
  if (kind === 'steps') {
    const n = g.steps.filter((x) => x.done).length, t = g.steps.length;
    return { cur: n, target: t, pct: t ? n / t : 0, text: `${n} из ${t} ${plural(t, 'шага', 'шагов', 'шагов')}`, left: t - n, unitW: 'шаг' };
  }
  if (kind === 'count') {
    const cur = g.source === 'workouts' ? S.workouts.filter((w) => dkey(new Date(w.ts)) >= g.created).length : (g.value || 0);
    const t = g.target || 1;
    return { cur, target: t, pct: Math.min(1, cur / t), text: `${fmtNum(cur)} из ${fmtNum(t)}${g.unit ? ' ' + esc(g.unit) : ''}`, left: Math.max(0, t - cur), unitW: g.unit || '' };
  }
  if (kind === 'streak') {
    const h = findHabit(g.habitId);
    let cur = 0;
    for (const [k, day] of Object.entries(S.log)) if (k >= g.created && day[g.habitId] && day[g.habitId].done) cur++;
    const t = g.target || 1;
    return { cur, target: t, pct: Math.min(1, cur / t), text: `${cur} из ${t} ${plural(t, 'дня', 'дней', 'дней')}${h ? ' · «' + esc(h.name) + '»' : ' · дело удалено'}`, left: Math.max(0, t - cur), unitW: 'дн.' };
  }
  if (kind === 'clean') {
    const t = g.target || 1, cur = Math.max(0, daysBetween(g.since || g.created, todayKey()));
    return { cur, target: t, pct: Math.min(1, cur / t), text: `${fmtNum(cur)} из ${fmtNum(t)} ${plural(t, 'дня', 'дней', 'дней')}`, left: Math.max(0, t - cur), noPace: true };
  }
  if (kind === 'monthly') {
    const bm = g.byMonth || {}, mk = todayKey().slice(0, 7), t = g.target || 1, months = g.months || 1, cur = bm[mk] || 0;
    const full = Object.values(bm).filter((v) => v >= t).length;
    const pct = full >= months ? 1 : Math.min(0.99, (full + (cur < t ? cur / t : 0)) / months);
    return { cur, target: t, full, months, pct, noPace: true, left: Math.max(0, months - full),
      text: `${MONTH_TITLES[new Date().getMonth()]}: ${fmtNum(cur)} из ${fmtNum(t)}${g.unit ? ' ' + esc(g.unit) : ''} · выполнено месяцев: ${full} из ${months}` };
  }
  // weight
  const w = wSorted()[0], start = g.start || (w ? w.kg : 0), cur = w ? w.kg : start, t = g.target || start;
  const total = start - t, done = start - cur;
  const pct = total === 0 ? 1 : Math.max(0, Math.min(1, done / total));
  return { cur, target: t, pct, text: w ? `${fmtKg(cur)} → ${fmtKg(t)} кг · осталось ${fmtKg(Math.max(0, Math.abs(cur - t)))} кг` : 'нет записей веса', left: Math.abs(cur - t), unitW: 'кг', weight: true, noData: !w };
}
const goalPct = (g) => goalProg(g).pct;
// Подсказка по сроку: сколько нужно в неделю, чтобы успеть
function goalPace(g, pr) {
  if (!g.deadline || g.doneAt || pr.pct >= 1) return '';
  const days = Math.round((parseKey(g.deadline) - parseKey(todayKey())) / 86400000);
  if (days < 0) return '<span class="minus">срок прошёл</span>';
  if (days === 0) return 'срок сегодня';
  const tail = `осталось ${days} ${plural(days, 'день', 'дня', 'дней')}`;
  if (pr.noData || pr.noPace || !pr.left) return tail;
  const perW = pr.left / Math.max(days / 7, 1 / 7);
  const v = pr.weight ? fmtKg(Math.round(perW * 10) / 10) : (perW >= 10 ? Math.ceil(perW) : Math.round(perW * 10) / 10).toString().replace('.', ',');
  return `${tail} · нужно ${v} ${pr.unitW} в неделю`;
}
// Готовые шаблоны по разделам. habit — какое дело создать для цели-серии, если подходящего ещё нет
const GOAL_CATS = ['Здоровье', 'Спорт', 'Учёба', 'Деньги', 'Дом и жизнь', 'Отношения'];
const GOAL_TPL = [
  { cat: 'Здоровье', name: 'Бросить курить', emoji: 'nosmoke', kind: 'steps', desc: '8 шагов: от даты отказа до года без сигарет',
    steps: ['Назначить дату отказа', 'Убрать сигареты, зажигалки и пепельницы', '1 день без сигарет', '1 неделя без сигарет', '1 месяц без сигарет', '3 месяца без сигарет', 'Полгода без сигарет', 'Год без сигарет'] },
  { cat: 'Здоровье', name: 'Целевой вес', emoji: 'scale', kind: 'weight', desc: 'Считается само по записям веса' },
  { cat: 'Здоровье', name: 'Пить воду 30 дней', emoji: 'glass', kind: 'streak', target: 30, desc: 'Дни считаются по делу «Выпить воды»',
    habit: { name: 'Выпить воды', emoji: 'glass', part: 'any', match: 'вод' } },
  { cat: 'Здоровье', name: 'Ложиться до 23:00', emoji: 'moon', kind: 'streak', target: 21, desc: '21 день ложиться вовремя',
    habit: { name: 'Лечь спать до 23:00', emoji: 'moon', part: 'evening', match: 'спать' } },
  { cat: 'Спорт', name: '100 тренировок', emoji: 'dumbbell', kind: 'count', target: 100, unit: 'тренировок', source: 'workouts', desc: 'Считается само по тренировкам из «Спорта»' },
  { cat: 'Спорт', name: '60 дней зарядки', emoji: 'sun', kind: 'streak', target: 60, desc: 'Дни считаются по делу «Зарядка»',
    habit: { name: 'Зарядка', emoji: 'run', part: 'morning', match: 'заряд' } },
  { cat: 'Спорт', name: 'Отжаться 30 раз подряд', emoji: 'pushup', kind: 'steps', desc: 'От 5 до 30 отжиманий без остановки',
    steps: ['5 раз подряд', '10 раз подряд', '15 раз подряд', '20 раз подряд', '25 раз подряд', '30 раз подряд'] },
  { cat: 'Спорт', name: 'Пробежать 5 км', emoji: 'run', kind: 'steps', desc: 'От 1 до 5 км без остановки',
    steps: ['1 км без остановки', '2 км без остановки', '3 км без остановки', '4 км без остановки', '5 км без остановки'] },
  { cat: 'Учёба', name: 'Английский A1', emoji: 'book', kind: 'steps', desc: '10 шагов от алфавита до теста на уровень A1',
    steps: ['Алфавит и правила чтения', 'Выучить 100 самых частых слов', 'Глаголы to be и to have', 'Время Present Simple', 'Выучить 300 слов', 'Время Present Continuous', 'Время Past Simple', 'Посмотреть 5 серий мультфильма на английском с субтитрами', 'Прочитать адаптированную книгу уровня A1', 'Пройти онлайн-тест на уровень A1'] },
  { cat: 'Учёба', name: 'Прочитать 12 книг', emoji: 'book', kind: 'count', target: 12, unit: 'книг', desc: 'Книга в месяц — +1 после каждой' },
  { cat: 'Учёба', name: 'Научиться готовить 10 блюд', emoji: 'forkknife', kind: 'count', target: 10, unit: 'блюд', desc: '+1 за каждое новое блюдо' },
  { cat: 'Деньги', name: 'Накопить сумму', emoji: 'gem', kind: 'count', target: 100000, unit: '₽', desc: 'Прибавляйте, сколько отложили' },
  { cat: 'Деньги', name: 'Закрыть долг', emoji: 'flag', kind: 'count', target: 50000, unit: '₽', desc: 'Прибавляйте каждый платёж' },
  { cat: 'Деньги', name: 'Учёт расходов месяц', emoji: 'pencil', kind: 'streak', target: 30, desc: '30 дней записывать траты',
    habit: { name: 'Записать расходы', emoji: 'pencil', part: 'evening', match: 'расход' } },
  { cat: 'Дом и жизнь', name: 'Разобрать вещи', emoji: 'bag', kind: 'steps', desc: 'По комнатам, без спешки',
    steps: ['Прихожая', 'Кухня', 'Ванная', 'Спальня', 'Гостиная', 'Балкон', 'Отдать или продать ненужное'] },
  { cat: 'Дом и жизнь', name: 'Ремонт комнаты', emoji: 'sparkles', kind: 'steps', desc: 'От плана до уборки',
    steps: ['Составить план и бюджет', 'Купить материалы', 'Подготовить стены', 'Пол', 'Стены или обои', 'Свет и розетки', 'Мебель', 'Финальная уборка'] },
  { cat: 'Дом и жизнь', name: 'Путешествие', emoji: 'plane', kind: 'steps', desc: 'Подготовка к поездке по шагам',
    steps: ['Выбрать место и даты', 'Отложить деньги', 'Купить билеты', 'Забронировать жильё', 'Документы и страховка', 'Собрать вещи', 'Поехать!'] },
  { cat: 'Здоровье', name: '30 дней без сладкого', emoji: 'leaf', kind: 'streak', target: 30, desc: 'Дни считаются по делу «День без сладкого»',
    habit: { name: 'День без сладкого', emoji: 'leaf', part: 'evening', match: 'сладк' } },
  { cat: 'Здоровье', name: 'Пройти обследование', emoji: 'stethoscope', kind: 'steps', desc: 'Список обследований согласуйте с врачом',
    steps: ['Записаться к терапевту', 'Обсудить с врачом, что нужно проверить', 'Записать назначения врача', 'Пройти назначенные обследования', 'Показать результаты врачу'] },
  { cat: 'Здоровье', name: '30 дней прогулок', emoji: 'walk', kind: 'streak', target: 30, desc: 'Дни считаются по делу «Прогулка»',
    habit: { name: 'Прогулка', emoji: 'walk', part: 'day', match: 'прогул' } },
  { cat: 'Спорт', name: 'Простоять в планке 2 минуты', emoji: 'plank', kind: 'steps', desc: 'От 20 секунд до 2 минут',
    steps: ['20 секунд', '30 секунд', '45 секунд', '1 минута', '1 минута 30 секунд', '2 минуты'] },
  { cat: 'Спорт', name: 'Пройти 500 км пешком', emoji: 'shoe', kind: 'count', target: 500, unit: 'км', desc: 'Прибавляйте километры после прогулок' },
  { cat: 'Спорт', name: 'Научиться плавать', emoji: 'swim', kind: 'steps', desc: 'С тренером, от первого занятия до 50 метров',
    steps: ['Выбрать бассейн и тренера', 'Сходить на первое занятие', 'Научиться дышать и лежать на воде', 'Проплыть 10 метров', 'Проплыть 25 метров', 'Проплыть 50 метров'] },
  { cat: 'Учёба', name: 'Прочитать 5000 страниц', emoji: 'book', kind: 'count', target: 5000, unit: 'страниц', desc: 'Прибавляйте страницы после чтения' },
  { cat: 'Учёба', name: 'Изучить основы Python', emoji: 'bulb', kind: 'steps', desc: '8 шагов от первой программы до своего проекта',
    steps: ['Установить Python и запустить первую программу', 'Переменные, input и print', 'Условия if, elif, else', 'Циклы for и while', 'Списки и словари', 'Функции', 'Чтение и запись файлов', 'Сделать свой маленький проект'] },
  { cat: 'Учёба', name: 'Пройти онлайн-курс', emoji: 'headphones', kind: 'steps', desc: 'От выбора курса до итоговой работы',
    steps: ['Выбрать курс', 'Выбрать дни для занятий', 'Пройти четверть курса', 'Пройти половину курса', 'Закончить все уроки', 'Сделать итоговую работу'] },
  { cat: 'Деньги', name: 'Финансовая подушка', emoji: 'umbrella', kind: 'count', target: 150000, unit: '₽', desc: 'Запас денег на непредвиденный случай' },
  { cat: 'Деньги', name: 'Первый доход от нового дела', emoji: 'rocket', kind: 'steps', desc: 'От идеи до первой оплаты',
    steps: ['Выбрать, что предлагать', 'Узнать, кому это нужно', 'Сделать пример работы', 'Назначить цену', 'Рассказать о предложении', 'Найти первого клиента', 'Выполнить заказ и получить оплату'] },
  { cat: 'Деньги', name: 'Месяц без лишних покупок', emoji: 'bag', kind: 'streak', target: 30, desc: 'Дни считаются по делу «Без лишних покупок»',
    habit: { name: 'Без лишних покупок', emoji: 'bag', part: 'evening', match: 'лишних покуп' } },
  { cat: 'Дом и жизнь', name: 'Посетить 10 новых мест', emoji: 'flag', kind: 'count', target: 10, unit: 'мест', desc: '+1 за каждое новое место' },
  { cat: 'Дом и жизнь', name: 'Посмотреть 20 хороших фильмов', emoji: 'film', kind: 'count', target: 20, unit: 'фильмов', desc: '+1 за каждый фильм' },
  { cat: 'Дом и жизнь', name: 'Собрать семейный фотоальбом', emoji: 'camera', kind: 'steps', desc: 'От старых снимков до готового альбома',
    steps: ['Собрать фотографии в одном месте', 'Спросить снимки у родных', 'Выбрать лучшие', 'Подписать даты и имена', 'Разложить по порядку', 'Напечатать или оформить альбом'] },
  { cat: 'Отношения', name: '12 встреч с близкими за год', emoji: 'heart', kind: 'count', target: 12, unit: 'встреч', desc: '+1 после каждой встречи' },
];
function goalGalleryHtml() {
  return `<div class="sheet-head"><span style="width:70px"></span><div class="sheet-title">Шаблоны</div><button class="link" data-action="close-sheet" style="width:70px;text-align:right">Закрыть</button></div>
    <div class="hint" style="margin-top:0">Выберите шаблон — шаги, число и срок можно поправить перед тем, как поставить цель.</div>
    ${GOAL_CATS.map((c) => `<div class="group-title">${c}</div><div class="gal">${GOAL_TPL.map((t, i) => [t, i]).filter(([t]) => t.cat === c).map(([t, i]) =>
      `<button class="gal-item" data-action="g-tpl" data-v="${i}"><span class="t-ic">${ico(t.emoji)}</span><span class="gal-t"><b>${t.name}</b><span>${t.desc}</span></span><span class="chev">›</span></button>`).join('')}</div>`).join('')}
    <button class="btn plain" data-action="g-new" style="margin-top:18px">Своя цель с нуля</button>`;
}
const addMonths = (n) => { const x = new Date(); x.setMonth(x.getMonth() + n); return dkey(x); };
// Конструктор новой цели: и для шаблона, и для своей цели
function openGoalBuilder(t) {
  const hs = activeHabits();
  let habitId = '';
  if (t && t.kind === 'streak') {
    const m = t.habit && hs.find((h) => h.name.toLowerCase().includes(t.habit.match));
    habitId = m ? m.id : t.habit ? '__new' : (hs[0] ? hs[0].id : '');
  } else if (hs[0]) habitId = hs[0].id;
  ui.gb = {
    tpl: !!t, kind: t ? t.kind : 'steps', name: t ? t.name : '', emoji: t ? t.emoji : 'target', desc: t ? t.desc : '',
    steps: (t && t.steps ? t.steps : ['', '', '']).map((n) => ({ name: n, on: true })),
    target: t && t.target ? String(t.target) : '', unit: t ? t.unit || '' : '', source: t ? t.source || '' : '',
    since: todayKey(), months: '12',
    habitId, newHabit: t && t.habit ? t.habit : null, dl: 0, main: !S.goals.some((x) => x.main && !x.doneAt), pick: false,
  };
  if ($('#sheet-root.open')) updateSheet(goalBuilderHtml()); else openSheet(goalBuilderHtml());
}
function syncGB() {
  const b = ui.gb; if (!b) return;
  const v = (q) => { const e = $(q); return e ? e.value : null; };
  if (v('#gb-name') != null) b.name = v('#gb-name');
  document.querySelectorAll('.gb-in').forEach((inp) => { const st = b.steps[Number(inp.dataset.i)]; if (st) st.name = inp.value; });
  if (v('#gb-target') != null) b.target = v('#gb-target');
  if (v('#gb-unit') != null) b.unit = v('#gb-unit');
  if (v('#gb-habit') != null) b.habitId = v('#gb-habit');
  if (v('#gb-since') != null) b.since = v('#gb-since');
  if (v('#gb-months') != null) b.months = v('#gb-months');
}
// Поля для видов «Без перерыва» и «Каждый месяц» — общие для новой цели и изменения
function selfTimedFields(pre, kind, b) {
  const val = esc(String(b.target || '').replace('.', ','));
  return kind === 'clean' ? `<div class="group" style="margin-top:14px">
      <label class="cell">Сколько дней<input id="${pre}-target" inputmode="numeric" placeholder="30" value="${val}"></label>
      <label class="cell">С какого дня<input id="${pre}-since" type="date" max="${todayKey()}" value="${esc(b.since)}"></label></div>
    <div class="hint">День начала не считается: первый день засчитается на следующие сутки.</div>`
    : `<div class="group" style="margin-top:14px">
      <label class="cell">Сколько в месяц<input id="${pre}-target" inputmode="decimal" placeholder="1" value="${val}"></label>
      <label class="cell">Чего<input id="${pre}-unit" placeholder="книг" maxlength="15" value="${esc(b.unit || '')}"></label>
      <label class="cell">Сколько месяцев<input id="${pre}-months" inputmode="numeric" placeholder="12" value="${esc(b.months)}"></label></div>
    <div class="hint">Новый месяц начинается с нуля. Пропущенный месяц не сбрасывает выполненные.</div>`;
}
// Проверяет поля и возвращает данные цели или null (и подсказывает, что не так)
function readSelfTimed(kind, b) {
  const num = parseKg(String(b.target || ''));
  if (kind === 'clean') {
    const t = Math.round(num);
    if (!(t >= 1)) { toast('Укажите, сколько дней'); return null; }
    if (!isDay(b.since)) { toast('Выберите, с какого дня считать'); return null; }
    if (b.since > todayKey()) { toast('Этот день ещё не наступил'); return null; }
    const gone = daysBetween(b.since, todayKey());
    if (gone >= t) { toast(`Уже прошло ${gone} дн. Укажите больше`); return null; }
    return { target: t, since: b.since };
  }
  const months = Math.round(parseKg(b.months));
  if (!(num > 0)) { toast('Укажите, сколько нужно в месяц'); return null; }
  if (!(months >= 1 && months <= 120)) { toast('Месяцев: от 1 до 120'); return null; }
  return { target: num, unit: (b.unit || '').trim().slice(0, 15), months };
}
function goalBuilderHtml() {
  const b = ui.gb, kind = b.kind, hs = activeHabits();
  const kinds = Object.entries(GOAL_KIND_NAMES)
    .map(([v, l]) => `<button class="chip ${kind === v ? 'on' : ''}" data-action="gb-kind" data-v="${v}">${l}</button>`).join('');
  let body = '';
  if (kind === 'steps') {
    body = `<div class="group-title">Шаги</div>
      <div class="gb-steps">${b.steps.map((st, i) => `<div class="gb-step ${st.on ? '' : 'off'}">
        ${b.tpl ? `<button class="check ${st.on ? 'on' : ''}" data-action="gb-step-on" data-i="${i}" aria-label="Брать шаг">${ICON_CHECK}</button>` : `<span class="gb-num">${i + 1}</span>`}
        <input class="gb-in" data-i="${i}" value="${esc(st.name)}" placeholder="Шаг ${i + 1}" maxlength="60">
        <button class="x" data-action="gb-step-del" data-i="${i}" aria-label="Убрать шаг">✕</button></div>`).join('')}</div>
      <button class="link gb-add" data-action="gb-step-add">+ Добавить шаг</button>
      <div class="hint">${b.tpl ? 'Снимите галочку, чтобы не брать шаг. Нажмите на текст, чтобы изменить его.' : 'Разбейте цель на шаги. Пустые строки не сохранятся.'}</div>`;
  } else if (kind === 'count') {
    body = `<div class="group" style="margin-top:14px">
        <label class="cell">Сколько нужно<input id="gb-target" inputmode="decimal" placeholder="12" value="${esc(b.target)}"></label>
        <label class="cell">Чего<input id="gb-unit" placeholder="книг" maxlength="15" value="${esc(b.unit)}"></label></div>
      <div class="seg" style="margin-top:10px"><button class="${b.source !== 'workouts' ? 'on' : ''}" data-action="gb-source" data-v="">Отмечаю сам</button>
        <button class="${b.source === 'workouts' ? 'on' : ''}" data-action="gb-source" data-v="workouts">Тренировки</button></div>`;
  } else if (kind === 'streak') {
    const opts = hs.map((h) => `<option value="${h.id}" ${b.habitId === h.id ? 'selected' : ''}>${esc(h.name)}</option>`).join('')
      + (b.newHabit ? `<option value="__new" ${b.habitId === '__new' ? 'selected' : ''}>+ Создать «${esc(b.newHabit.name)}»</option>` : '');
    body = `<div class="group" style="margin-top:14px">
        <label class="cell">Дело<select id="gb-habit">${opts}</select></label>
        <label class="cell">Сколько дней<input id="gb-target" inputmode="numeric" placeholder="30" value="${esc(b.target)}"></label></div>
      <div class="hint">${b.habitId === '__new' ? `Дело «${esc(b.newHabit.name)}» появится на экране «Сегодня».` : opts ? 'Каждый день, когда дело отмечено, засчитывается сам.' : 'Сначала добавьте дело на экране «Сегодня» (кнопка «+»).'}</div>`;
  } else if (selfTimed(kind)) {
    body = selfTimedFields('gb', kind, b);
  } else {
    const w = wSorted()[0];
    body = `<div class="group" style="margin-top:14px"><label class="cell">Целевой вес, кг<input id="gb-target" inputmode="decimal" placeholder="80" value="${esc(b.target)}"></label></div>
      <div class="hint">${w ? `Сейчас ${fmtKg(w.kg)} кг (последняя запись).` : 'Записей веса пока нет — добавьте во вкладке «Здоровье».'}</div>`;
  }
  const dls = [[1, '1 месяц'], [3, '3 месяца'], [6, 'Полгода'], [12, 'Год'], [0, 'Без срока']]
    .map(([v, l]) => `<button class="chip ${b.dl === v ? 'on' : ''}" data-action="gb-dl" data-v="${v}">${l}</button>`).join('');
  return `<div class="sheet-head">${b.tpl ? '<button class="link" data-action="g-gallery">‹ Шаблоны</button>' : '<button class="link" data-action="close-sheet">Отмена</button>'}
      <div class="sheet-title">${b.tpl ? 'Шаблон' : 'Новая цель'}</div><span style="width:70px"></span></div>
    <button class="emoji-big gb-emo" data-action="gb-pick" aria-label="Сменить значок">${glyph(b.emoji)}</button>
    ${b.pick ? `<div class="emoji-grid">${EMOJIS.map((e) => `<button class="em ${e === b.emoji ? 'sel' : ''}" data-action="gb-emoji" data-e="${e}">${glyph(e)}</button>`).join('')}</div>` : ''}
    ${b.tpl ? `<div class="hint" style="text-align:center;margin-top:0">${esc(b.desc)}</div>` : `<div class="chips">${kinds}</div><div class="hint" style="margin-bottom:12px">${GOAL_KIND_HELP[kind]}</div>`}
    <div class="group"><input id="gb-name" class="field" placeholder="Например: Прочитать 12 книг" value="${esc(b.name)}" maxlength="50"></div>
    ${body}
    ${selfTimed(kind) ? '' : `<div class="group-title">Срок</div>
    <div class="chips">${dls}</div>
    <div class="hint">${b.dl ? 'До ' + fmtDeadline(addMonths(b.dl)) + '. Приложение подскажет, сколько нужно делать в неделю.' : 'Без срока — тоже можно.'}</div>`}
    <div class="group" style="margin-top:12px"><button class="set-row" data-action="gb-main"><span class="ic">${ico('star')}</span><span class="lbl">Цель года</span><span class="switch ${b.main ? 'on' : ''}"></span></button></div>
    <button class="btn primary" data-action="gb-save" style="margin-top:18px">Поставить цель</button>`;
}
function saveGoalBuilder() {
  syncGB();
  const b = ui.gb, name = b.name.trim(), kind = b.kind, num = parseKg(String(b.target || ''));
  if (!name) { toast('Напишите, какая цель'); return; }
  const g = { id: uid(), name: name.slice(0, 50), emoji: b.emoji, deadline: b.dl && !selfTimed(kind) ? addMonths(b.dl) : '', steps: [], created: todayKey(), doneAt: null, kind, value: 0, main: !!b.main };
  if (kind === 'steps') {
    g.steps = b.steps.filter((x) => x.on && x.name.trim()).slice(0, 30).map((x) => ({ id: uid(), name: x.name.trim().slice(0, 60), done: false }));
  } else if (kind === 'count') {
    if (!(num > 0)) { toast('Укажите, сколько нужно набрать'); return; }
    Object.assign(g, { target: num, unit: (b.unit || '').trim().slice(0, 15), source: b.source || '' });
  } else if (kind === 'streak') {
    if (!(num >= 1)) { toast('Укажите, сколько дней'); return; }
    let hid = b.habitId;
    if (hid === '__new' && b.newHabit) {
      const nh = b.newHabit;
      hid = uid();
      S.habits.push({ id: hid, name: nh.name, emoji: nh.emoji, type: 'check', target: 1, unit: '', days: [1, 2, 3, 4, 5, 6, 7], part: partOr(nh.part || 'any'), points: 5, remind: '', created: todayKey(), archived: false });
    }
    if (!findHabit(hid)) { toast('Выберите дело'); return; }
    Object.assign(g, { target: Math.round(num), habitId: hid });
  } else if (selfTimed(kind)) {
    const x = readSelfTimed(kind, b); if (!x) return;
    Object.assign(g, x);
    if (kind === 'monthly') g.byMonth = {};
  } else {
    if (!(num >= 30 && num <= 300)) { toast('Целевой вес: от 30 до 300 кг'); return; }
    const w = wSorted()[0];
    if (!w) { toast('Сначала запишите вес во вкладке «Здоровье»'); return; }
    Object.assign(g, { target: Math.round(num * 10) / 10, start: w.kg });
  }
  if (g.main) S.goals.forEach((x) => { x.main = false; });
  S.goals.push(g); ui.gb = null; closeSheet(); commit(); toast('🎯 Цель поставлена');
}
// Проверка целей, которые считаются сами: дошли до конца — поздравить и дать бонус
function checkGoals() {
  for (const g of S.goals) {
    if ((g.kind || 'steps') === 'steps' || g.doneAt) continue;
    const pr = goalProg(g);
    if (pr.pct >= 1 && !pr.noData) {
      g.doneAt = Date.now();
      addLedger({ kind: 'goal', ref: 'goal|' + g.id, date: todayKey(), amount: GOAL_BONUS, note: `🏆 Цель: ${g.name}` });
      setTimeout(() => celebrate('trophy', 'Цель достигнута!', `«${g.name}» — сделано! +${GOAL_BONUS} ★ бонус`), 600);
    }
  }
}
const findGoal = (id) => S.goals.find((g) => g.id === id);
const fmtDeadline = (k) => { const d = parseKey(k); return d.getDate() + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };

// Три кольца дня (как в Apple Fitness)
function rings3(vals) {
  const R = [42, 30, 18], C = ['var(--accent)', 'var(--green)', 'var(--ring3)'];
  return `<svg class="rings3" viewBox="0 0 100 100" aria-hidden="true">${vals.map((v, i) => {
    const r = R[i], c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, v));
    return `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${C[i]}" stroke-opacity=".2" stroke-width="10"/>
      <circle cx="50" cy="50" r="${r}" fill="none" stroke="${C[i]}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 50 50)" style="opacity:${p > 0 ? 1 : 0}"/>`;
  }).join('')}</svg>`;
}
const SPORT_GOAL_MIN = 30; // цель по спорту на день, минут
function sparkline(vals) {
  if (vals.length < 2) return '';
  const lo = Math.min(...vals), hi = Math.max(...vals), sp = hi - lo || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * 100).toFixed(1)},${(26 - (v - lo) / sp * 22).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--bp-sys)" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}

function goalCardHtml(g, big) {
  const pr = goalProg(g), pace = goalPace(g, pr), kind = g.kind || 'steps';
  const plus = (kind === 'monthly' || (kind === 'count' && g.source !== 'workouts')) && !g.doneAt
    ? `<button class="g-plus" data-action="g-inc" data-id="${g.id}" aria-label="Прибавить один">+1</button>` : '';
  return `<div class="sw" data-id="${g.id}"><button class="sw-del" data-action="g-del-id" data-id="${g.id}" aria-label="Удалить">${ico('trash')}<span>Удалить</span></button>
    <div class="gl-card ${big ? 'main' : ''} ${g.doneAt ? 'done' : ''}" data-action="g-open" data-id="${g.id}">
      ${big ? '<div class="gl-eyebrow">Цель года</div>' : ''}
      <div class="gl-top"><span class="t-ic">${glyph(g.emoji)}</span><span class="gl-name">${esc(g.name)}</span>
        ${big ? '' : `<span class="gl-tag">${GOAL_KINDS[kind]}</span>`}${plus}</div>
      ${g.doneAt ? `<div class="gl-sub">Достигнута ${fmtStamp(g.doneAt).split(',')[0]}</div>`
        : `<div class="bar"><i style="width:${Math.round(pr.pct * 100)}%"></i></div>
      <div class="gl-sub">${pr.text}${pace ? ' · ' + pace : g.deadline ? ' · до ' + fmtDeadline(g.deadline) : ''}</div>`}</div></div>`;
}
function renderGoals() {
  const active = S.goals.filter((g) => !g.doneAt), done = S.goals.filter((g) => g.doneAt).sort((a, b) => b.doneAt - a.doneAt);
  const main = active.find((g) => g.main), rest = active.filter((g) => g !== main);
  return `<header class="lg-header"><div><div class="eyebrow">${new Date().getFullYear()} год</div><h1>Глобальные цели</h1></div>
      <div class="hdr-actions"><button class="icon-btn" data-action="g-new" aria-label="Новая цель">${ICON_PLUS}</button></div></header>
    ${main ? goalCardHtml(main, true) : active.length ? `<button class="gl-card main gl-empty" data-action="g-pick-main">
        <div class="gl-eyebrow">Цель года</div>
        <div class="gl-top"><span class="t-ic">${ico('star')}</span><span class="gl-name">Выберите цель года</span><span class="chev">›</span></div>
        <div class="gl-sub">Главная цель будет крупно здесь, сверху.</div></button>` : ''}
    ${rest.length ? `<div class="section-title">Мои цели <span class="sec-count">${rest.length}</span></div><div class="gl-list">${rest.map((g) => goalCardHtml(g)).join('')}</div>`
      : !main ? `<div class="card empty"><div class="e">${ico('target')}</div>Поставьте большую цель: выучить язык, прочитать 12 книг, сбросить вес.<br>За выполненную цель +${GOAL_BONUS} ★.
        <button class="btn primary" data-action="g-new">Новая цель</button></div>` : ''}
    <button class="gal-open" data-action="g-gallery"><span class="t-ic">${ico('list')}</span><span class="gal-t"><b>Выбрать из шаблонов</b><span>${GOAL_TPL.length} ${plural(GOAL_TPL.length, 'готовая цель', 'готовые цели', 'готовых целей')}: здоровье, спорт, учёба, деньги, дом, отношения</span></span><span class="chev">›</span></button>
    ${done.length ? `<button class="done-toggle" data-action="g-done-toggle">${ico('trophy', 'sm')} Достигнуто · ${done.length}<span class="chev">${ui.showDoneGoals ? '⌃' : '⌄'}</span></button>
      ${ui.showDoneGoals ? `<div class="gl-list">${done.map((g) => goalCardHtml(g)).join('')}</div>` : ''}` : ''}`;
}

/* ----- Здоровье: давление и вес ----- */
function renderHealth() {
  const v = ui.healthView || 'main';
  if (v === 'bp') return renderBp();
  if (v === 'weight') {
    return `<header class="sub-header"><button class="link back" data-action="health-view" data-v="main">‹ Здоровье</button></header>
      <h1 class="sub-title">Вес</h1>${goalsHtml('weight')}`;
  }
  const d = new Date();
  // давление
  const bAll = bpSorted(), b = bAll[0];
  const b30 = bAll.filter((e) => e.ts >= Date.now() - 30 * 86400000).reverse();
  const bpCard = `<div class="h-card" data-action="health-view" data-v="bp">
      <div class="h-top"><span class="h-ic red">${ico('heartpulse')}</span><span class="h-name">Давление</span><span class="h-when">${b ? fmtStamp(b.ts) : ''}</span><span class="chev">›</span></div>
      ${b ? `<div class="h-val"><b>${b.sys}/${b.dia}</b>${b.pulse ? `<span>пульс ${b.pulse}</span>` : ''}</div>
        <div class="h-foot">${bpBadge(bpLevel(b.sys, b.dia))}${sparkline(b30.map((e) => e.sys))}</div>`
        : '<div class="h-val"><b class="dim">—</b><span>записей пока нет</span></div>'}
      <button class="btn primary h-add" data-action="bp-new">Записать давление</button></div>`;
  // вес
  const wAll = wSorted(), w = wAll[0];
  const w90 = wAll.filter((e) => e.ts >= Date.now() - 90 * 86400000).reverse();
  const wd = w90.length > 1 ? w.kg - w90[0].kg : 0, goal = S.settings.weight.goal;
  const wCard = `<div class="h-card" data-action="health-view" data-v="weight">
      <div class="h-top"><span class="h-ic blue">${ico('scale')}</span><span class="h-name">Вес</span><span class="h-when">${w ? fmtStamp(w.ts) : ''}</span><span class="chev">›</span></div>
      ${w ? `<div class="h-val"><b>${fmtKg(w.kg)}</b><span>кг</span></div>
        <div class="h-foot"><span class="h-sub">${w90.length > 1 ? `${wd > 0 ? '+' : wd < 0 ? '−' : ''}${fmtKg(Math.abs(wd))} кг за 3 мес.` : 'первая запись'}${goal ? ` · цель ${fmtKg(goal)}` : ''}</span>${sparkline(w90.map((e) => e.kg))}</div>`
        : '<div class="h-val"><b class="dim">—</b><span>записей пока нет</span></div>'}
      <button class="btn primary h-add" data-action="w-new">Записать вес</button></div>`;
  return `<header class="lg-header"><div><div class="eyebrow">${WEEKDAYS[weekday(todayKey()) - 1]}, ${d.getDate()} ${MONTHS[d.getMonth()]}</div><h1>Здоровье</h1></div></header>
    ${bpCard}${wCard}
    <div class="hint">Нажмите на карточку — откроются график, все записи, напоминание и отчёт для врача.</div>`;
}

/* ----- Вес ----- */
function weightCardHtml() {
  const all = wSorted(), cur = all[0], ws = S.settings.weight;
  if (!cur) {
    return `<div class="card empty"><div class="e">${ico('scale')}</div>Записывайте вес — здесь появятся график и путь к цели.
      <button class="btn primary" data-action="w-new">Записать вес</button></div>`;
  }
  const from = Date.now() - ui.wRange * 86400000;
  const list = all.filter((e) => e.ts >= from);
  const first = list.length ? list[list.length - 1] : cur;
  const diff = cur.kg - first.kg;
  const diffTxt = list.length > 1 ? `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${fmtKg(Math.abs(diff))} кг за ${{ 30: 'месяц', 90: '3 месяца', 365: 'год' }[ui.wRange]}` : 'первая запись за период';
  // путь к цели: от веса в момент постановки цели до целевого
  let goal = '';
  if (ws.goal) {
    const start = ws.goalStart || cur.kg;
    const total = start - ws.goal, done = start - cur.kg;
    const pct = total === 0 ? 1 : Math.max(0, Math.min(1, done / total));
    const left = cur.kg - ws.goal;
    // темп за последние 4 недели
    const m = all.filter((e) => e.ts >= Date.now() - 28 * 86400000);
    let pace = '';
    if (m.length >= 2) {
      const o = m[m.length - 1], weeks = (cur.ts - o.ts) / (7 * 86400000);
      if (weeks >= 1) { const p = (cur.kg - o.kg) / weeks; pace = ` · темп ${p > 0 ? '+' : p < 0 ? '−' : ''}${fmtKg(Math.abs(p))} кг в неделю`; }
    }
    goal = `<div class="w-goal"><div class="row-sub">${Math.abs(left) < 0.05 || (total > 0 ? left <= 0 : left >= 0) ? 'Цель по весу достигнута!' : `Цель ${fmtKg(ws.goal)} кг · осталось ${fmtKg(Math.abs(left))} кг${pace}`}</div>
      <div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div></div>`;
  }
  const ranges = [[30, 'Месяц'], [90, '3 месяца'], [365, 'Год']]
    .map(([v, l]) => `<button class="${ui.wRange === v ? 'on' : ''}" data-action="w-range" data-v="${v}">${l}</button>`).join('');
  return `<div class="card">
      <div class="w-head" data-action="w-edit" data-id="${cur.id}">
        <div><div class="eyebrow">Вес · ${fmtStamp(cur.ts)}</div><div class="bp-big"><b>${fmtKg(cur.kg)}</b><span>кг</span></div></div>
        <div class="w-diff">${diffTxt}</div></div>
      ${goal}
    </div>
    <button class="btn primary" data-action="w-new">Записать вес</button>
    <div class="seg" style="margin-top:14px">${ranges}</div>
    ${list.length ? `<div class="card bp-chart-card">${wChart(list)}<div class="bp-tip" id="w-tip">Нажмите на точку, чтобы увидеть запись</div></div>` : ''}`;
}

function wChart(list) {
  const W = 340, H = 170, L = 34, R = 8, T = 10, B = 22;
  const pts = list.slice().sort((a, b) => a.ts - b.ts), goal = S.settings.weight.goal;
  const t1 = Date.now(), t0 = t1 - ui.wRange * 86400000;
  const vals = pts.map((e) => e.kg).concat(goal ? [goal] : []);
  let lo = Math.floor(Math.min(...vals) - 1), hi = Math.ceil(Math.max(...vals) + 1);
  const step = hi - lo > 20 ? 5 : hi - lo > 8 ? 2 : 1;
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const x = (t) => L + (t - t0) / (t1 - t0) * (W - L - R);
  const y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  let grid = '';
  for (let v = lo; v <= hi; v += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="g"/><text x="${L - 5}" y="${y(v) + 4}" class="ax" text-anchor="end">${v}</text>`;
  const gl = goal ? `<line x1="${L}" x2="${W - R}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/><text x="${W - R}" y="${y(goal) - 4}" class="ax" text-anchor="end">цель ${fmtKg(goal)}</text>` : '';
  const line = pts.length > 1 ? `<polyline class="ln sys" points="${pts.map((e) => `${x(e.ts).toFixed(1)},${y(e.kg).toFixed(1)}`).join(' ')}"/>` : '';
  const dots = pts.map((e) => `<circle class="dt sys" cx="${x(e.ts).toFixed(1)}" cy="${y(e.kg).toFixed(1)}" r="4"/>`).join('');
  const hits = pts.map((e) => `<rect class="hit" data-action="w-point" data-id="${e.id}" x="${(x(e.ts) - 9).toFixed(1)}" y="${T}" width="18" height="${H - T - B}"/>`).join('');
  const d0 = new Date(t0);
  return `<svg class="bp-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="График веса">${grid}${gl}${line}${dots}
    <text x="${L}" y="${H - 5}" class="ax">${d0.getDate()} ${MONTHS[d0.getMonth()]}</text><text x="${W - R}" y="${H - 5}" class="ax" text-anchor="end">сегодня</text>${hits}</svg>`;
}

// Все записи веса: дата, вес, изменение к прошлой записи. Нажатие — изменить или удалить.
function weightHistoryHtml() {
  const all = wSorted();
  if (!all.length) return '';
  return `<div class="section-title">История · ${all.length}</div>
    <div class="list">${all.map((e, i) => {
      const prev = all[i + 1], d = prev ? Math.round((e.kg - prev.kg) * 10) / 10 : 0;
      const dt = new Date(e.ts);
      return `<div class="row w-row" data-action="w-edit" data-id="${e.id}">
        <div class="row-main"><div class="row-title"><span class="t">${fmtKg(e.kg)} кг</span></div>
          <div class="row-sub">${WEEKDAYS[(dt.getDay() + 6) % 7]}, ${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()} · ${pad(dt.getHours())}:${pad(dt.getMinutes())}</div></div>
        ${prev && d ? `<span class="w-diff ${d < 0 ? 'down' : 'up'}">${d > 0 ? '+' : '−'}${fmtKg(Math.abs(d))}</span>` : ''}
        <span class="chev">›</span></div>`;
    }).join('')}</div>
    <div class="hint">Нажмите на запись, чтобы исправить вес или дату, или удалить её.</div>`;
}
function weightSettingsHtml() {
  const ws = S.settings.weight;
  const days = DAY_NAMES.map((n, i) => `<button class="day ${ws.rDay === i + 1 ? 'on' : ''}" data-action="w-rday" data-d="${i + 1}">${n}</button>`).join('');
  return `<div class="group" style="margin-top:12px">
      <label class="cell">Целевой вес, кг<input id="w-goal" type="text" inputmode="decimal" placeholder="не задан" value="${ws.goal ? fmtKg(ws.goal) : ''}"></label>
      <label class="cell">Напомнить взвеситься<input id="w-rtime" type="time" value="${ws.rTime}"></label>
    </div>
    ${ws.rTime ? `<div class="days" style="margin-top:8px">${days}</div>` : ''}
    <div class="hint">${ws.rTime ? `Напоминание придёт в ${ws.rTime} (${WEEKDAYS[ws.rDay - 1]}), если в этот день вес ещё не записан. Чтобы выключить — сотрите время.` : 'Напоминание взвеситься выключено. Укажите время, чтобы включить (раз в неделю).'}</div>`;
}

function weightEditorHtml() {
  const e = ui.wEdit, d = new Date(e.ts);
  return `<div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button>
      <div class="sheet-title">${e.id ? 'Вес' : 'Новая запись'}</div>
      <button class="link strong" data-action="w-save">Готово</button></div>
    <div class="bp-inputs w-input"><label><span>Вес, кг</span><input id="w-kg" type="text" inputmode="decimal" placeholder="80,0" value="${e.kg ? fmtKg(e.kg) : ''}"></label></div>
    <div class="group" style="margin-top:18px"><label class="cell">Когда<input id="w-when" type="datetime-local" value="${dkey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}"></label></div>
    ${e.id ? '<button class="danger-btn" data-action="w-delete">Удалить запись</button>' : ''}`;
}
function openWeightEditor(id) {
  const e = id ? S.weight.find((x) => x.id === id) : null;
  ui.wEdit = e ? { ...e } : { id: '', ts: Date.now(), kg: '' };
  openSheet(weightEditorHtml());
  if (!e) setTimeout(() => { const f = $('#w-kg'); if (f) f.focus(); }, 350);
}
function readWhen(id, fallback) {
  const v = ($(id) || {}).value;
  if (!v) return fallback;
  const [dd, tt] = v.split('T'); const p = parseKey(dd); const [hh, mm] = tt.split(':').map(Number); p.setHours(hh, mm, 0, 0);
  return p.getTime();
}
function saveWeight(lvBefore) {
  const kg = Math.round(parseKg(($('#w-kg') || {}).value) * 10) / 10;
  if (!(kg >= 30 && kg <= 300)) { toast('Вес: от 30 до 300 кг'); return; }
  const ts = readWhen('#w-when', ui.wEdit.ts);
  if (ts > Date.now() + 5 * 60000) { toast('Это время ещё не наступило'); return; }
  const rec = { id: ui.wEdit.id || uid(), ts, kg };
  if (!ui.wEdit.id) {
    S.weight.push(rec);
    const day = dkey(new Date(ts));
    if (!S.ledger.some((l) => l.kind === 'weight' && l.date === day)) addLedger({ kind: 'weight', ref: 'w|' + rec.id, date: day, amount: W_POINTS, note: '⚖️ Взвешивание' });
    if (S.settings.weight.goal && !S.settings.weight.goalStart) S.settings.weight.goalStart = kg;
  } else Object.assign(S.weight.find((x) => x.id === rec.id), rec);
  ui.wEdit = null; closeSheet(); commit(lvBefore); toast(`⚖️ ${fmtKg(kg)} кг записано`);
}
function setWeightGoal(raw) {
  const ws = S.settings.weight, g = Math.round(parseKg(raw) * 10) / 10;
  if (!raw.trim()) { ws.goal = 0; ws.goalStart = 0; save(); render(); return; }
  if (!(g >= 30 && g <= 300)) { toast('Целевой вес: от 30 до 300 кг'); render(); return; }
  ws.goal = g; ws.goalStart = wSorted()[0] ? wSorted()[0].kg : 0;
  save(); render(); toast(`🎯 Цель: ${fmtKg(g)} кг`);
}

/* ----- Цели ----- */
function goalsHtml(part = 'all') {
  const active = S.goals.filter((g) => !g.doneAt), done = S.goals.filter((g) => g.doneAt).sort((a, b) => b.doneAt - a.doneAt);
  const card = (g) => {
    const n = g.steps.filter((s) => s.done).length, pct = goalPct(g);
    let dl = '';
    if (g.deadline && !g.doneAt) {
      const left = Math.round((parseKey(g.deadline) - parseKey(todayKey())) / 86400000);
      dl = left < 0 ? ` · <span class="minus">срок прошёл</span>` : left === 0 ? ' · срок сегодня' : ` · осталось ${left} ${plural(left, 'день', 'дня', 'дней')}`;
    }
    return `<div class="row goal-row" data-action="g-open" data-id="${g.id}">
      <div class="row-emoji">${glyph(g.emoji)}</div>
      <div class="row-main"><div class="row-title"><span class="t">${esc(g.name)}</span></div>
        <div class="row-sub">${g.doneAt ? 'Достигнута ' + fmtStamp(g.doneAt).split(',')[0] : `${n} из ${g.steps.length} ${plural(g.steps.length, 'шага', 'шагов', 'шагов')}${dl}`}</div>
        ${g.doneAt ? '' : `<div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div>`}</div>
      <span class="chev">›</span></div>`;
  };
  if (part === 'weight') return `${weightCardHtml()}${weightSettingsHtml()}${weightHistoryHtml()}`;
  return `
    ${part === 'all' ? `<div class="section-title">Вес</div>${weightCardHtml()}${weightSettingsHtml()}` : ''}
    <div class="section-title">${part === 'goals' ? 'Активные' : 'Цели'} <span class="more"><button class="link" data-action="g-new">+ Новая</button></span></div>
    <div class="list">${active.length ? active.map(card).join('') : `<div class="empty"><div class="e">${ico('target')}</div>Поставьте большую цель и разбейте её на шаги.<br>За каждый шаг +${STEP_POINTS} ★, за всю цель +${GOAL_BONUS} ★.</div>`}</div>
    ${active.length ? '' : '<button class="btn plain" data-action="g-new">Новая цель</button>'}
    ${done.length ? `<div class="section-title">Достигнуто · ${done.length}</div><div class="list">${done.map(card).join('')}</div>` : ''}`;
}

function goalViewHtml() {
  const g = findGoal(ui.gOpen);
  if (!g) return '';
  const pr = goalProg(g), kind = g.kind || 'steps', pace = goalPace(g, pr);
  const head = `<div class="sheet-head"><button class="link" data-action="close-sheet">Закрыть</button>
      <div class="sheet-title">Цель</div>
      <button class="link" data-action="g-edit" data-id="${g.id}">Изменить</button></div>
    <div class="emoji-big">${glyph(g.emoji)}</div>
    <div class="sheet-title big" style="text-align:center">${esc(g.name)}</div>
    <div class="hint" style="text-align:center">${g.doneAt ? 'Цель достигнута!' : pr.text}${g.deadline ? ' · до ' + fmtDeadline(g.deadline) : ''}</div>
    ${pace ? `<div class="hint" style="text-align:center;margin-top:0">${pace}</div>` : ''}
    <div class="bar" style="margin:10px 16px 0"><i style="width:${Math.round(pr.pct * 100)}%"></i></div>
    ${g.doneAt ? '' : g.main
      ? `<button class="g-mainbtn on" data-action="g-main" data-id="${g.id}">${ico('star')} Это цель года · снять</button>`
      : `<button class="g-mainbtn" data-action="g-main" data-id="${g.id}">${ico('star')} Сделать целью года</button>`}`;
  if (kind === 'count') {
    return head + (g.source === 'workouts'
      ? `<div class="hint">Считается само: каждая тренировка в разделе «Спорт» после ${fmtDeadline(g.created)} прибавляет единицу.</div>`
      : `<div class="g-count"><button class="g-btn" data-action="g-inc" data-id="${g.id}" data-n="-1" aria-label="Минус один">−1</button>
          <div class="g-big">${fmtNum(pr.cur)}<span>из ${fmtNum(pr.target)} ${esc(g.unit || '')}</span></div>
          <button class="g-btn on" data-action="g-inc" data-id="${g.id}" data-n="1" aria-label="Плюс один">+1</button></div>
        <div class="group" style="margin-top:10px;display:flex;align-items:center">
          <input id="g-addn" class="field" inputmode="decimal" placeholder="Например, 500" style="flex:1">
          <button class="link strong" data-action="g-inc-n" data-id="${g.id}" style="padding:0 16px">Прибавить</button></div>
        <div class="hint">Когда дойдёте до ${fmtNum(pr.target)} — цель будет достигнута, +${GOAL_BONUS} ★.</div>`);
  }
  if (kind === 'clean') {
    return head + (g.doneAt ? '' : `<div class="g-days"><b>${fmtNum(pr.cur)}</b><span>${plural(pr.cur, 'день', 'дня', 'дней')} без перерыва</span></div>
      <div class="hint" style="text-align:center">Счёт идёт сам с ${fmtDeadline(g.since || g.created)}. Когда дойдёте до ${fmtNum(pr.target)}, цель будет достигнута, +${GOAL_BONUS} ★.</div>
      <button class="btn plain" data-action="g-reset" data-id="${g.id}">Начать заново</button>`);
  }
  if (kind === 'monthly') {
    const bm = Object.entries(g.byMonth || {}).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
    return head + (g.doneAt ? '' : `<div class="g-count"><button class="g-btn" data-action="g-inc" data-id="${g.id}" data-n="-1" aria-label="Минус один">−1</button>
        <div class="g-big">${fmtNum(pr.cur)}<span>из ${fmtNum(pr.target)} ${esc(g.unit || '')} в ${MONTHS_IN[new Date().getMonth()]}</span></div>
        <button class="g-btn on" data-action="g-inc" data-id="${g.id}" data-n="1" aria-label="Плюс один">+1</button></div>
      <div class="group" style="margin-top:10px;display:flex;align-items:center">
        <input id="g-addn" class="field" inputmode="decimal" placeholder="Например, 500" style="flex:1">
        <button class="link strong" data-action="g-inc-n" data-id="${g.id}" style="padding:0 16px">Прибавить</button></div>`)
      + (bm.length ? `<div class="group-title">По месяцам</div><div class="group">${bm.map(([m, v]) => `<div class="cell">${MONTH_TITLES[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}<span class="${v >= pr.target ? 'plus' : 'g-mv'}">${v >= pr.target ? '✓ ' : ''}${fmtNum(v)} из ${fmtNum(pr.target)}</span></div>`).join('')}</div>` : '')
      + `<div class="hint">Когда выполните план за ${pr.months} мес., цель будет достигнута, +${GOAL_BONUS} ★. Месяцы могут идти не подряд.</div>`;
  }
  if (kind === 'streak') {
    const h = findHabit(g.habitId);
    return head + `<div class="hint">${h ? `Считается само: каждый день, когда вы отмечаете дело «${esc(h.name)}» на экране «Сегодня», прибавляет один день.` : 'Дело, к которому была привязана цель, удалено. Привяжите другое в «Изменить».'}</div>`;
  }
  if (kind === 'weight') {
    return head + `<div class="hint">Считается само по записям веса во вкладке «Здоровье». Начальный вес ${fmtKg(g.start || 0)} кг, цель ${fmtKg(g.target || 0)} кг.</div>
      <button class="btn primary" data-action="w-new" style="margin:12px 0 0">Записать вес</button>`;
  }
  return head + `
    <div class="group-title">Шаги</div>
    <div class="list">${g.steps.map((s) => `<div class="row step-row">
        <button class="check ${s.done ? 'on' : ''}" data-action="g-step" data-id="${g.id}" data-s="${s.id}" aria-label="Отметить шаг">${ICON_CHECK}</button>
        <div class="row-main"><div class="row-title"><span class="t">${esc(s.name)}</span></div></div>
        <div class="row-pts">+${STEP_POINTS}</div>
        <button class="x step-del" data-action="g-step-del" data-id="${g.id}" data-s="${s.id}" aria-label="Удалить шаг">✕</button></div>`).join('')
      || '<div class="empty">Шагов пока нет — добавьте первый</div>'}</div>
    <div class="group" style="margin-top:10px;display:flex;align-items:center">
      <input id="g-newstep" class="field" placeholder="Новый шаг" maxlength="60" style="flex:1">
      <button class="link strong" data-action="g-step-add" data-id="${g.id}" style="padding:0 16px">Добавить</button></div>
    <div class="hint">Нажмите на кружок, когда шаг сделан. Когда будут сделаны все шаги — цель достигнута, +${GOAL_BONUS} ★.</div>`;
}
function openGoal(id) { ui.gOpen = id; openSheet(goalViewHtml()); }

function goalEditorHtml() {
  const g = ui.gEdit, kind = g.kind || 'steps';
  const kinds = Object.entries({ steps: 'Шаги', count: 'Число', streak: 'Серия', weight: 'Вес' })
    .map(([v, l]) => `<button class="${kind === v ? 'on' : ''}" data-action="g-kind" data-v="${v}">${l}</button>`).join('');
  const kindHelp = { steps: 'Большая цель из шагов: отмечайте каждый шаг галочкой.', count: 'Нужно набрать число: книги, километры, рубли, тренировки.',
    streak: 'Сколько дней сделать дело из «Сегодня». Дни считаются сами.', weight: 'Дойти до нужного веса. Считается само по записям веса.' }[kind];
  let fields = '';
  if (kind === 'count') {
    fields = `<div class="group" style="margin-top:12px">
        <label class="cell">Сколько нужно<input id="g-target" inputmode="decimal" placeholder="12" value="${g.target || ''}"></label>
        <label class="cell">Чего<input id="g-unit" placeholder="книг" maxlength="15" value="${esc(g.unit || '')}"></label></div>
      <div class="seg" style="margin-top:10px"><button class="${g.source !== 'workouts' ? 'on' : ''}" data-action="g-source" data-v="">Отмечаю сам</button>
        <button class="${g.source === 'workouts' ? 'on' : ''}" data-action="g-source" data-v="workouts">Тренировки</button></div>`;
  } else if (kind === 'streak') {
    const hs = activeHabits();
    fields = `<div class="group" style="margin-top:12px">
        <label class="cell">Дело<select id="g-habit">${hs.map((h) => `<option value="${h.id}" ${g.habitId === h.id ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select></label>
        <label class="cell">Сколько дней<input id="g-target" inputmode="numeric" placeholder="60" value="${g.target || ''}"></label></div>
      ${hs.length ? '' : '<div class="hint">Сначала добавьте дело на экране «Сегодня» (кнопка «+»).</div>'}`;
  } else if (kind === 'weight') {
    const w = wSorted()[0];
    fields = `<div class="group" style="margin-top:12px"><label class="cell">Целевой вес, кг<input id="g-target" inputmode="decimal" placeholder="80" value="${g.target ? fmtKg(g.target) : ''}"></label></div>
      <div class="hint">${w ? `Сейчас ${fmtKg(w.kg)} кг (последняя запись).` : 'Записей веса пока нет — добавьте во вкладке «Здоровье».'}</div>`;
  } else if (selfTimed(kind)) fields = selfTimedFields('g', kind, g);
  return `<div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button>
      <div class="sheet-title">${g.id ? 'Изменить цель' : 'Новая цель'}</div>
      <button class="link strong" data-action="g-save">Готово</button></div>
    <div class="emoji-big">${glyph(g.emoji)}</div>
    ${g.id ? '' : `<div class="seg" style="margin-bottom:6px">${kinds}</div><div class="hint" style="margin-top:4px">${kindHelp}</div>`}
    <div class="group"><input id="g-name" class="field" placeholder="Например: Прочитать 12 книг" value="${esc(g.name)}" maxlength="50"></div>
    ${fields}
    <div class="group" style="margin-top:12px"><button class="set-row" data-action="g-edit-main"><span class="ic">${ico('star')}</span><span class="lbl">Цель года</span><span class="switch ${g.main ? 'on' : ''}"></span></button></div>
    <div class="group-title">Значок</div>
    <div class="emoji-grid">${EMOJIS.map((e) => `<button class="em ${e === g.emoji ? 'sel' : ''}" data-action="g-emoji" data-e="${e}">${glyph(e)}</button>`).join('')}</div>
    ${selfTimed(kind) ? '' : `<div class="group" style="margin-top:18px"><label class="cell">Срок<input id="g-deadline" type="date" value="${g.deadline || ''}"></label></div>
    <div class="hint">Срок можно не ставить.</div>`}
    ${g.id || kind !== 'steps' ? '' : `<div class="group-title">Шаги — каждый с новой строки</div>
      <div class="group"><textarea id="g-steps" class="field" rows="5" placeholder="Пробежать 1 км&#10;Пробежать 2 км&#10;Пробежать 3 км">${esc(g.stepsText || '')}</textarea></div>
      <div class="hint">Шаги можно добавить и потом.</div>`}
    ${g.id ? '<button class="danger-btn" data-action="g-delete">Удалить цель</button>' : ''}`;
}
function syncGoalFields() {
  const g = ui.gEdit; if (!g) return;
  const v = (id) => ($(id) || {}).value;
  if (v('#g-name') != null) g.name = v('#g-name');
  if (v('#g-deadline') != null) g.deadline = v('#g-deadline');
  if (v('#g-steps') != null) g.stepsText = v('#g-steps');
  if (v('#g-target') != null) g.target = v('#g-target');
  if (v('#g-unit') != null) g.unit = v('#g-unit');
  if (v('#g-habit') != null) g.habitId = v('#g-habit');
  if (v('#g-since') != null) g.since = v('#g-since');
  if (v('#g-months') != null) g.months = v('#g-months');
}
function openGoalEditor(id) {
  const g = id ? findGoal(id) : null;
  ui.gEdit = g ? { id: g.id, main: !!g.main, name: g.name, emoji: g.emoji, deadline: g.deadline, kind: g.kind || 'steps', target: g.target || '', unit: g.unit || '', habitId: g.habitId || '', source: g.source || '', since: g.since || g.created, months: String(g.months || 12), doneAt: g.doneAt }
    : { id: '', main: !S.goals.some((x) => x.main && !x.doneAt), name: '', emoji: 'target', deadline: '', stepsText: '', kind: 'steps', target: '', unit: '', habitId: '', source: '' };
  if (g) updateSheet(goalEditorHtml()); else openSheet(goalEditorHtml());
}
function saveGoal() {
  syncGoalFields();
  const e = ui.gEdit, name = e.name.trim();
  if (!name) { toast('Напишите, какая цель'); return; }
  const kind = e.kind || 'steps', num = parseKg(String(e.target || ''));
  const extra = {};
  if (kind === 'count') {
    if (!(num > 0)) { toast('Укажите, сколько нужно набрать'); return; }
    Object.assign(extra, { target: num, unit: (e.unit || '').trim().slice(0, 15), source: e.source || '' });
  } else if (kind === 'streak') {
    if (!findHabit(e.habitId)) { toast('Выберите дело'); return; }
    if (!(num >= 1)) { toast('Укажите, сколько дней'); return; }
    Object.assign(extra, { target: Math.round(num), habitId: e.habitId });
  } else if (kind === 'weight') {
    if (!(num >= 30 && num <= 300)) { toast('Целевой вес: от 30 до 300 кг'); return; }
    const w = wSorted()[0];
    if (!w) { toast('Сначала запишите вес во вкладке «Здоровье»'); return; }
    Object.assign(extra, { target: Math.round(num * 10) / 10 });
    if (!e.id) extra.start = w.kg;
  } else if (selfTimed(kind) && !(e.doneAt && kind === 'clean')) { // у достигнутой цели «Без перерыва» числа не меняем
    const x = readSelfTimed(kind, e); if (!x) return;
    Object.assign(extra, x);
  }
  if (e.main) S.goals.forEach((x) => { if (x.id !== e.id) x.main = false; });
  extra.main = !!e.main;
  if (e.id) {
    Object.assign(findGoal(e.id), { name, emoji: e.emoji, deadline: e.deadline || '' }, extra);
    ui.gEdit = null; commit(); ui.gOpen = e.id; updateSheet(goalViewHtml());
  } else {
    const steps = (e.stepsText || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 30).map((s) => ({ id: uid(), name: s.slice(0, 60), done: false }));
    const g = { id: uid(), name, emoji: e.emoji, deadline: e.deadline || '', steps: kind === 'steps' ? steps : [], created: todayKey(), doneAt: null, kind, value: 0, ...extra };
    S.goals.push(g); ui.gEdit = null; commit(); ui.gOpen = g.id; updateSheet(goalViewHtml()); toast('🎯 Цель поставлена');
  }
}
function toggleStep(g, sid, lvBefore) {
  const s = g.steps.find((x) => x.id === sid); if (!s) return;
  s.done = !s.done;
  if (s.done) addLedger({ kind: 'goal', ref: 'gstep|' + g.id + '|' + s.id, date: todayKey(), amount: STEP_POINTS, note: s.name });
  else removeLedger('gstep|' + g.id + '|' + s.id);
  const all = g.steps.length && g.steps.every((x) => x.done);
  if (all && !g.doneAt) {
    g.doneAt = Date.now();
    addLedger({ kind: 'goal', ref: 'goal|' + g.id, date: todayKey(), amount: GOAL_BONUS, note: `🏆 Цель: ${g.name}` });
    commit(lvBefore); closeSheet();
    celebrate('trophy', 'Цель достигнута!', `«${g.name}» — сделано! +${GOAL_BONUS} ★ бонус`);
    return;
  }
  if (!all && g.doneAt) { g.doneAt = null; removeLedger('goal|' + g.id); }
  commit(lvBefore); updateSheet(goalViewHtml());
  if (s.done) toast(`+${STEP_POINTS} ★  ${s.name}`);
}

/* =========================================================
   СПОРТ ДОМА (часть 6)
   S.workouts = [{ id, ts, prog, title, sec, steps }]  — журнал тренировок
   S.sport    = { prog: id программы или '', done: сколько тренировок программы сделано, started }
   ========================================================= */
const WORKOUT_POINTS = 30;      // за тренировку (не больше 2 в день)
const PROGRAM_BONUS = 200;      // за всю программу
const EQUIP = { none: 'Без инвентаря', mat: 'На полу, коврик по желанию' };

// Библиотека упражнений. t: 'reps' — на повторения, 'time' — на время. side: делать на каждую сторону
const EX = {
  march: { n: 'Ходьба на месте', eq: 'none', m: 'Разминка', t: 'time', d: 'Шагайте на месте, высоко поднимая колени и работая руками. Дышите спокойно.' },
  armcircle: { n: 'Круги руками', eq: 'none', m: 'Разминка', t: 'time', d: 'Руки в стороны, делайте круги: половину времени вперёд, половину назад.' },
  hiphinge: { n: 'Наклоны с прямой спиной', eq: 'none', m: 'Разминка', t: 'time', d: 'Руки на поясе, ноги на ширине плеч. Отводите таз назад и наклоняйтесь, спина прямая. Без рывков.' },
  squat: { n: 'Приседания', eq: 'none', m: 'Ноги', t: 'reps', d: 'Ноги на ширине плеч, носки чуть врозь. Отводите таз назад, будто садитесь на стул. Колени смотрят туда же, куда носки, пятки не отрываются.' },
  lunge: { n: 'Выпады назад', eq: 'none', m: 'Ноги', t: 'reps', side: true, d: 'Шагните одной ногой назад и опуститесь, пока оба колена не согнутся примерно под прямым углом. Вернитесь. Если тяжело — держитесь за стену.' },
  bridge: { n: 'Ягодичный мостик', eq: 'mat', m: 'Ягодицы', t: 'reps', d: 'Лёжа на спине, колени согнуты, стопы на полу. Поднимайте таз вверх, сжимая ягодицы, на секунду задержитесь и опуститесь.' },
  calf: { n: 'Подъёмы на носки', eq: 'none', m: 'Икры', t: 'reps', d: 'Встаньте ровно, можно держаться за стену. Медленно поднимитесь на носки и так же медленно опуститесь.' },
  wallpush: { n: 'Отжимания от стены', eq: 'none', m: 'Грудь, руки', t: 'reps', d: 'Руки на стене на уровне груди. Тело прямое. Сгибайте руки, приближая грудь к стене, и выпрямляйте.' },
  kneepush: { n: 'Отжимания с колен', eq: 'mat', m: 'Грудь, руки', t: 'reps', d: 'Упор на ладони и колени, тело от колен до головы — прямая линия. Опускайтесь грудью к полу и выжимайте себя вверх.' },
  plank: { n: 'Планка', eq: 'mat', m: 'Пресс', t: 'time', d: 'Упор на предплечья и носки (новичкам можно на колени). Тело прямое, живот подтянут. Дышите ровно.' },
  sideplank: { n: 'Боковая планка с колен', eq: 'mat', m: 'Пресс', t: 'time', side: true, d: 'Лёжа на боку, упор на предплечье и колено. Поднимите таз, чтобы тело стало прямым. Сначала одна сторона, потом другая.' },
  climber: { n: 'Скалолаз медленно', eq: 'mat', m: 'Всё тело', t: 'time', d: 'Упор лёжа на прямых руках. По очереди подтягивайте колени к груди. Медленно и под контролем, без прыжков.' },
  sidestep: { n: 'Шаги в сторону с руками', eq: 'none', m: 'Кардио', t: 'time', d: 'Шаг вправо — руки вверх, приставили ногу — руки вниз. Затем влево. Лёгкая замена прыжкам «звёздочка».' },
  crunch: { n: 'Скручивания', eq: 'mat', m: 'Пресс', t: 'reps', d: 'Лёжа на спине, колени согнуты. Руки у висков, не тяните голову. Поднимайте плечи от пола за счёт пресса.' },
  superman: { n: 'Супермен', eq: 'mat', m: 'Спина', t: 'reps', d: 'Лёжа на животе, руки вперёд. Одновременно приподнимите руки и ноги на пару сантиметров, задержитесь на секунду.' },
  birddog: { n: 'Птица-собака', eq: 'mat', m: 'Спина', t: 'reps', side: true, d: 'На четвереньках вытяните вперёд правую руку и назад левую ногу. Задержитесь на 2 секунды, смените сторону. Спина ровная.' },
  pushup: { n: 'Отжимания от пола', eq: 'mat', m: 'Грудь, руки', t: 'reps', d: 'Упор лёжа, ладони чуть шире плеч, тело — прямая линия от пяток до головы. Опускайтесь грудью к полу, локти под углом 45° к телу. Если тяжело — вернитесь к отжиманиям с колен.' },
  sumo: { n: 'Присед «сумо»', eq: 'none', m: 'Ягодицы', t: 'reps', d: 'Ноги широко, носки развёрнуты наружу. Опускайтесь, разводя колени в стороны по линии носков. Спина прямая, пятки на полу.' },
  torsotwist: { n: 'Повороты корпуса', eq: 'none', m: 'Разминка', t: 'time', d: 'Ноги на ширине плеч, руки согнуты перед грудью. Плавно поворачивайте корпус вправо и влево, таз смотрит вперёд. Без рывков.' },
  sidebend: { n: 'Наклоны в стороны', eq: 'none', m: 'Разминка', t: 'time', d: 'Одну руку поднимите вверх, другую опустите вдоль тела. Тянитесь рукой над головой в сторону, корпус не заваливается вперёд. Меняйте стороны.' },
  reach: { n: 'Потягивания вверх', eq: 'none', m: 'Разминка', t: 'time', d: 'Поднимите руки вверх и потянитесь всем телом, поднимаясь на носки. Задержитесь на 2 секунды и опуститесь. Вдох — вверх, выдох — вниз.' },
  balance: { n: 'Баланс на одной ноге', eq: 'none', m: 'Баланс', t: 'time', side: true, d: 'Встаньте на одну ногу, другую поднимите коленом вперёд, руки в стороны. Держите равновесие, взгляд в одну точку. Смените ногу на середине. Рядом — стена для подстраховки.' },
  catcow: { n: 'Кошка-корова', eq: 'mat', m: 'Спина', t: 'time', d: 'На четвереньках. На вдохе прогните спину, на выдохе округлите. Медленно, в ритме дыхания.' },
  child: { n: 'Поза ребёнка', eq: 'mat', m: 'Растяжка', t: 'time', d: 'Сядьте на пятки, наклонитесь вперёд и вытяните руки по полу. Расслабьтесь и дышите.' },
  chest: { n: 'Растяжка груди у стены', eq: 'none', m: 'Растяжка', t: 'time', side: true, d: 'Ладонь и предплечье на стене, разворачивайте корпус от стены до лёгкого натяжения в груди. Смените сторону на середине.' },
  quad: { n: 'Растяжка передней поверхности бедра', eq: 'none', m: 'Растяжка', t: 'time', side: true, d: 'Стоя, держась за стену, возьмите стопу рукой и подтяните пятку к ягодице. Колени рядом. Смените ногу на середине.' },
  twist: { n: 'Скручивание лёжа', eq: 'mat', m: 'Растяжка', t: 'time', side: true, d: 'Лёжа на спине, согнутые колени опустите вбок, плечи на полу. Смените сторону на середине.' },
  deadbug: { n: 'Мёртвый жук', eq: 'mat', m: 'Пресс', t: 'reps', side: true, d: 'Лёжа на спине, руки вверх, колени согнуты над тазом. Медленно опустите правую руку за голову и вытяните левую ногу, вернитесь и смените сторону. Поясница прижата к полу. Если она отрывается — опускайте ногу не так низко.' },
};

// Программы. Каждая тренировка: разминка (warm), основная часть (main), заминка (cool).
// type 'circuit' — круги на время; 'sets' — подходы на повторения.
const PROGRAMS = [
  // Зарядка: только стоя, без пола и снарядов — можно утром перед работой
  {
    id: 'z5', sec: 'morning', name: 'Проснуться · 5 минут', e: 'sunrise', per: 7, weeks: 0, eq: ['none'], noWarm: true,
    desc: 'Самая короткая зарядка: разогнать кровь и проснуться. Можно в домашней одежде.',
    type: 'circuit', days: [['march', 'armcircle', 'reach', 'torsotwist', 'sidebend', 'calf', 'march']],
    load: [{ work: 35, rest: 5, rounds: 1 }],
  },
  {
    id: 'z10', sec: 'morning', name: 'Бодрое утро · 10 минут', e: 'sun', per: 7, weeks: 0, eq: ['none'], noWarm: true,
    desc: 'Разминка всего тела: суставы, ноги, руки, лёгкий пульс. Без пота — можно сразу на работу.',
    type: 'circuit', days: [['march', 'armcircle', 'reach', 'torsotwist', 'sidebend', 'squat', 'wallpush', 'hiphinge', 'calf', 'balance', 'sidestep', 'quad', 'chest', 'march']],
    load: [{ work: 37, rest: 5, rounds: 1 }],
  },
  {
    id: 'z15', sec: 'morning', name: 'Зарядка и растяжка · 15 минут', e: 'yoga', per: 7, weeks: 0, eq: ['none'], noWarm: true,
    desc: 'Полная зарядка: разминка, лёгкая силовая часть и растяжка в конце. Всё стоя.',
    type: 'circuit', days: [['march', 'armcircle', 'reach', 'torsotwist', 'sidebend', 'hiphinge', 'squat', 'wallpush', 'calf', 'sidestep', 'march', 'balance', 'squat', 'wallpush', 'torsotwist', 'quad', 'chest', 'reach', 'march']],
    load: [{ work: 42, rest: 5, rounds: 1 }],
  },
  // Дома: без инвентаря
  {
    id: 'full', sec: 'home', name: 'Всё тело дома', e: 'pushup', per: 3, weeks: 4, eq: ['mat'],
    desc: 'Для начинающих: ноги, грудь, спина и пресс. 3 раза в неделю, между тренировками — хотя бы день отдыха. Тренировки A, Б и В идут по очереди.',
    type: 'sets',
    days: [
      [['squat', 10], ['kneepush', 6], ['bridge', 12], ['birddog', 6], ['plank', 15]],
      [['lunge', 6], ['wallpush', 10], ['superman', 8], ['deadbug', 6], ['calf', 12]],
      [['sumo', 10], ['kneepush', 6], ['bridge', 12], ['birddog', 6], ['sideplank', 10]],
    ],
    load: [{ sets: 2, plus: 0, rest: 60 }, { sets: 2, plus: 2, rest: 60 }, { sets: 3, plus: 0, rest: 60 }, { sets: 3, plus: 2, rest: 60 }],
  },
  {
    id: 'fat', sec: 'home', name: 'Похудение · старт', e: 'flame', per: 3, weeks: 4, eq: ['none', 'mat'],
    desc: 'Лёгкие круговые тренировки без прыжков: пульс повышается, суставы целы. 3 раза в неделю, около 20 минут.',
    type: 'circuit',
    days: [
      ['squat', 'kneepush', 'march', 'bridge', 'plank', 'sidestep'],
      ['lunge', 'wallpush', 'climber', 'calf', 'crunch', 'sumo'],
    ],
    // по неделям: работа / отдых (сек) и число кругов
    load: [{ work: 30, rest: 30, rounds: 2 }, { work: 30, rest: 30, rounds: 3 }, { work: 35, rest: 25, rounds: 3 }, { work: 40, rest: 20, rounds: 3 }],
  },
  {
    id: 'back', sec: 'home', name: 'Здоровая спина', e: 'back', per: 3, weeks: 4, eq: ['mat'],
    desc: 'Укрепление спины и пресса, осанка и мягкая растяжка. Спокойный темп, около 15 минут.',
    type: 'circuit',
    days: [['catcow', 'birddog', 'bridge', 'superman', 'plank', 'child', 'twist']],
    load: [{ work: 30, rest: 15, rounds: 2 }, { work: 35, rest: 15, rounds: 2 }, { work: 40, rest: 15, rounds: 2 }, { work: 45, rest: 15, rounds: 2 }],
  },
];
const SECTIONS = [['morning', 'Зарядка'], ['home', 'Дома']];
// Отжимания от лёгких к трудным: кнопки «Легче» и «Сложнее». Выбор хранится в S.sport.push
const PUSH = ['wallpush', 'kneepush', 'pushup'];
const pushPick = (ex) => (PUSH.includes(ex) && PUSH.includes((S.sport.push || {})[ex]) ? S.sport.push[ex] : ex);
const findProg = (id) => PROGRAMS.find((p) => p.id === id);
// Значок упражнения по группе мышц
const EX_IC = { 'Разминка': 'walk', 'Ноги': 'squat', 'Ягодицы': 'squat', 'Икры': 'walk', 'Грудь, руки': 'pushup', 'Грудь': 'pushup', 'Руки': 'dumbbell',
  'Пресс': 'plank', 'Всё тело': 'run', 'Кардио': 'run', 'Спина': 'back', 'Плечи': 'dumbbell', 'Плечи, осанка': 'stretch',
  'Задняя поверхность бедра': 'stretch', 'Растяжка': 'yoga', 'Грудь, трицепс': 'pushup', 'Баланс': 'yoga' };
const exIc = (id) => EX_IC[EX[id].m] || 'dumbbell';
const WARM = ['march', 'armcircle', 'hiphinge'];
const COOL = ['quad', 'chest', 'child'];

const TIPS = [
  'Пейте воду во время тренировки маленькими глотками — особенно если жарко.',
  'Не задерживайте дыхание на усилии: выдох — когда тяжело, вдох — когда легко. Это важно и для давления.',
  'Лучше сделать 10 минут сегодня, чем час «когда-нибудь». Регулярность важнее рекордов.',
  'Мышечная боль на 1–2 день после тренировки — нормально. Острая боль в суставе — повод остановиться.',
  'Сон 7–8 часов — тоже часть тренировки: мышцы восстанавливаются именно ночью.',
  'Медленное движение вниз нагружает мышцы сильнее и бережёт суставы. Считайте про себя «раз-два» на опускание.',
  'Белок помогает мышцам восстанавливаться: яйца, творог, курица, рыба, бобовые — в каждый приём пищи.',
  'Если давление сегодня выше обычного — выберите спокойную тренировку или растяжку.',
  'Разминка 3–5 минут снижает риск травмы. Не пропускайте её.',
  'Хотите худеть — следите за едой: тренировки помогают, но питание решает больше.',
  'Ходьба — отличное кардио. 7–10 тысяч шагов в день заметно помогают сердцу и весу.',
  'Не сравнивайте себя с другими. Сравнивайте с собой месяц назад.',
  'Чувствуете, что стало легко? Добавьте пару повторений, но не торопитесь.',
  'Правильная техника важнее количества. Лучше 8 аккуратных повторений, чем 15 кое-как.',
  'Перерыв между силовыми тренировками на одни и те же мышцы — 48 часов.',
  'Растяжка лучше всего после тренировки, когда мышцы тёплые.',
  'Включите любимую музыку — с ней тренировка проходит быстрее.',
  'Отметьте тренировку в Ежедневнике — серии и очки мотивируют не бросать.',
  'Перед тренировкой не ешьте плотно: лучше за 1,5–2 часа до неё.',
  'Головокружение, боль в груди, сильная одышка — сразу прекращайте тренировку и отдыхайте.',
];
const tipOfDay = () => { const d = new Date(), start = new Date(d.getFullYear(), 0, 0); return TIPS[Math.floor((d - start) / 86400000) % TIPS.length]; };

/* ----- Сборка тренировки в список шагов ----- */
// Шаг: { k: 'ex', ex, mode: 'time'|'reps', v, label } или { k: 'rest', sec, label }
function buildWorkout(p, index) {
  const week = p.weeks ? Math.min(p.weeks - 1, Math.floor(index / p.per)) : 0;
  const L = p.load[Math.min(week, p.load.length - 1)];
  const dayN = index % p.days.length, day = p.days[dayN];
  const steps = [];
  const pick = (ex) => (p.sec === 'home' ? pushPick(ex) : ex);
  const timed = (ex, sec) => steps.push({ k: 'ex', ex: pick(ex), base: ex, mode: 'time', v: sec });
  if (!p.noWarm) { WARM.forEach((ex) => timed(ex, 40)); steps.push({ k: 'rest', sec: 15, label: 'Переход к основной части' }); }
  if (p.type === 'circuit') {
    for (let r = 1; r <= L.rounds; r++) {
      day.forEach((ex, i) => {
        timed(ex, L.work);
        Object.assign(steps[steps.length - 1], { label: L.rounds > 1 ? `Круг ${r} из ${L.rounds}` : '', rest: L.rest, n: r, of: L.rounds, round: true });
        const last = i === day.length - 1;
        if (L.rest && !(last && r === L.rounds)) steps.push({ k: 'rest', sec: last ? Math.max(60, L.rest) : L.rest, label: last ? 'Отдых между кругами' : 'Отдых' });
      });
    }
  } else {
    day.forEach(([ex, reps], i) => {
      for (let s = 1; s <= L.sets; s++) {
        const isTime = EX[ex].t === 'time', v = isTime ? reps + Math.round(L.plus * 2.5) : reps + L.plus;
        const one = (label, quiet) => steps.push({ k: 'ex', ex: pick(ex), base: ex, mode: isTime ? 'time' : 'reps', v, label, rest: L.rest, n: s, of: L.sets, half: quiet });
        if (isTime && EX[ex].side) { // на время и на обе стороны — два отрезка подряд
          one(`Подход ${s} из ${L.sets} · первая сторона`, true);
          steps.push({ k: 'rest', sec: 8, label: 'Смените сторону' });
          one(`Подход ${s} из ${L.sets} · вторая сторона`);
        } else one(`Подход ${s} из ${L.sets}`);
        if (!(i === day.length - 1 && s === L.sets)) steps.push({ k: 'rest', sec: L.rest, label: 'Отдых' });
      }
    });
  }
  if (!p.noWarm) { steps.push({ k: 'rest', sec: 15, label: 'Переход к заминке' }); COOL.forEach((ex) => timed(ex, 40)); }
  const letter = p.days.length > 1 ? ' · ' + 'АБВГ'[dayN] : '';
  const title = p.weeks ? `${p.name}: неделя ${week + 1}${letter}` : p.name;
  const sec = steps.reduce((s, x) => s + (x.k === 'rest' ? x.sec : x.mode === 'time' ? x.v : x.v * 4 * (EX[x.ex].side ? 2 : 1)), 0);
  return { steps, title, week: week + 1, sec };
}
const progTotal = (p) => p.per * p.weeks;

/* ----- Экран «Спорт» ----- */
// Картинка для плитки: кадр из ролика упражнения
const PROG_POSE = { full: 'pushup', fat: 'climber', back: 'birddog', z5: 'reach', z10: 'armcircle', z15: 'sidebend' };
const MEDIA_V = 1;               // поменять, если ролики обновились
const mediaImg = (id) => `./exercises/${id}.jpg?v=${MEDIA_V}`;
const thumbImg = (exId, cls = '') => `<div class="thumb ready ${cls}"><img src="${mediaImg(exId)}" alt="" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'"></div>`;
// Группы мышц для фильтра упражнений
const EX_GROUPS = [
  ['all', 'Все'], ['legs', 'Ноги'], ['upper', 'Грудь и руки'], ['core', 'Пресс'], ['back', 'Спина'],
  ['warm', 'Разминка'], ['stretch', 'Растяжка'],
];
function exGroup(x) {
  return ({ 'Ноги': 'legs', 'Ягодицы': 'legs', 'Икры': 'legs', 'Задняя поверхность бедра': 'legs', 'Грудь, руки': 'upper', 'Грудь': 'upper',
    'Руки': 'upper', 'Грудь, трицепс': 'upper', 'Плечи': 'upper', 'Пресс': 'core', 'Спина': 'back', 'Кардио': 'warm', 'Всё тело': 'core',
    'Разминка': 'warm', 'Баланс': 'legs', 'Растяжка': 'stretch' })[x.m] || 'all';
}
// Серия: сколько дней подряд (до сегодня или вчера) была хоть одна тренировка или зарядка
function sportStreak() {
  const days = new Set(S.workouts.map((w) => dkey(new Date(w.ts))));
  let d = todayKey(); if (!days.has(d)) d = addDays(d, -1);
  let n = 0; while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

function renderSport() {
  if (ui.sportView === 'ex') return renderExercises();
  const lastBp = bpSorted()[0];
  const bpWarn = lastBp && dkey(new Date(lastBp.ts)) === todayKey() && bpLevel(lastBp.sys, lastBp.dia).id === 'vhigh'
    ? `<div class="card banner warn-card"><div class="b-ico">${ico('stethoscope')}</div><div style="flex:1"><b>Давление сегодня ${lastBp.sys}/${lastBp.dia}</b>
       <div class="row-sub">При таком давлении нагрузку лучше отложить. Выберите отдых или спокойную растяжку и посоветуйтесь с врачом.</div></div></div>` : '';
  const weekAgo = Date.now() - 7 * 86400000;
  const wk = S.workouts.filter((w) => w.ts >= weekAgo);
  const wkMin = Math.round(wk.reduce((s, w) => s + w.sec, 0) / 60);
  const d = new Date();

  // главная карточка: следующая тренировка выбранной программы
  const slot = S.sport.home, p = findProg(slot.prog);
  let hero;
  if (p) {
    const total = progTotal(p), next = buildWorkout(p, slot.done);
    const ex = [...new Set(next.steps.filter((x) => x.k === 'ex').map((x) => x.ex))];
    const face = next.steps.find((x) => x.k === 'ex' && x.n);
    hero = `<div class="sp-hero" data-action="sp-plan" data-p="${p.id}">
      ${thumbImg(face ? face.ex : ex[0], 'sp-hero-img')}
      <div class="sp-hero-b"><div class="hero-eyebrow">Тренировка ${Math.min(slot.done + 1, total)} из ${total}</div>
        <div class="sp-hero-t">${esc(next.title)}</div>
        <div class="hero-sub">≈ ${Math.round(next.sec / 60)} мин · ${ex.length} ${plural(ex.length, 'упражнение', 'упражнения', 'упражнений')}</div>
        <div class="hero-bar"><i style="width:${Math.round(slot.done / total * 100)}%"></i></div>
        <button class="btn primary sp-go" data-action="sp-start" data-p="${p.id}">Начать</button></div></div>`;
  } else {
    hero = `<div class="sp-hero" data-action="sp-prog" data-p="full">
      ${thumbImg('pushup', 'sp-hero-img')}
      <div class="sp-hero-b"><div class="hero-eyebrow">Для начинающих</div><div class="sp-hero-t">Всё тело дома</div>
        <div class="hero-sub">3 раза в неделю, без инвентаря</div>
        <button class="btn primary sp-go" data-action="sp-prog" data-p="full">Посмотреть программу</button></div></div>`;
  }

  const zCards = PROGRAMS.filter((x) => x.sec === 'morning').map((x) => {
    const min = Math.round(buildWorkout(x, 0).sec / 60);
    return `<button class="z-tile" data-action="sp-plan" data-p="${x.id}"><b>${min}</b><span>мин</span><small>${esc(x.name.split(' · ')[0])}</small></button>`;
  }).join('');

  const progTiles = PROGRAMS.filter((x) => x.sec !== 'morning').map((x) => `<button class="sp-prow" data-action="sp-prog" data-p="${x.id}">
      ${thumbImg(PROG_POSE[x.id] || 'squat', 'sp-pimg')}
      <span class="sp-pt"><b>${esc(x.name.split(' · ')[0])}</b><span>${x.weeks} нед. · ${x.per} раза в неделю</span></span>
      ${slot.prog === x.id ? '<span class="sp-cur">Текущая</span>' : ''}<span class="chev">›</span></button>`).join('');

  return `<header class="lg-header"><div><div class="eyebrow">${WEEKDAYS[weekday(todayKey()) - 1]}, ${d.getDate()} ${MONTHS[d.getMonth()]}</div><h1>Спорт</h1></div>
      <div class="hdr-actions"><button class="icon-btn gray" data-action="sp-settings" aria-label="Напоминание">${ico('bell')}</button></div></header>
    ${bpWarn}
    ${hero}
    <div class="section-title">Зарядка <span class="more" style="color:var(--text2)">всё стоя</span></div>
    <div class="z-row">${zCards}</div>
    <div class="section-title">Программы</div>
    <div class="sp-progs">${progTiles}</div>
    <div class="group" style="margin-top:22px">
      <button class="set-row" data-action="sp-exlist"><span class="ic">${ico('list')}</span><span class="lbl">Все упражнения</span><span class="val">${Object.keys(EX).length}</span><span class="chev">›</span></button>
      <button class="set-row" data-action="sp-journal"><span class="ic">${ico('calcheck')}</span><span class="lbl">История тренировок</span><span class="val">${wk.length ? `${wk.length} за неделю · ${wkMin} мин` : ''}</span><span class="chev">›</span></button>
    </div>
    <div class="sp-tip">${ico('bulb', 'sm')} ${esc(tipOfDay())}</div>
    <div class="hint">При болезнях сердца, повышенном давлении или боли в суставах согласуйте нагрузку с врачом.</div>`;
}

// Отдельный экран: все упражнения с поиском и фильтром
function renderExercises() {
  const f = ui.exFilter || 'all';
  const list = Object.entries(EX).filter(([, x]) => f === 'all' || exGroup(x) === f);
  return `<header class="sub-header"><button class="link back" data-action="sp-back">‹ Спорт</button></header>
    <h1 class="sub-title">Упражнения</h1>
    <div class="search">${ico('search', 'sm')}<input id="ex-search" type="search" placeholder="Найти упражнение" autocomplete="off" value="${esc(ui.exQuery || '')}"></div>
    <div class="chips-row">${EX_GROUPS.map(([v, l]) => `<button class="chip ${f === v ? 'on' : ''}" data-action="sp-group" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="ex-grid">${list.map(([id, x]) => `<button class="ex-tile" data-action="sp-ex" data-id="${id}" data-name="${esc(x.n.toLowerCase())}">
        ${thumbImg(id, 'ex-thumb')}
        <span class="p-name">${esc(x.n)}</span><span class="p-sub">${esc(x.m)}</span></button>`).join('')}</div>
    <div class="empty" id="ex-none" style="display:none">Ничего не нашлось</div>`;
}
function filterExSearch() {
  const q = (ui.exQuery || '').trim().toLowerCase();
  let shown = 0;
  document.querySelectorAll('.ex-tile').forEach((t) => { const ok = !q || t.dataset.name.includes(q); t.style.display = ok ? '' : 'none'; if (ok) shown++; });
  const n = $('#ex-none'); if (n) n.style.display = shown ? 'none' : '';
}

function sportSettingsHtml() {
  const sr = S.settings.sport;
  return `<div class="sheet-head"><span></span><div class="sheet-title">Напоминание</div><button class="link strong" data-action="close-sheet">Готово</button></div>
    <div class="group" style="margin-top:8px"><label class="cell">Напомнить о тренировке<input id="sp-rtime" type="time" value="${sr.rTime}"></label></div>
    ${sr.rTime ? `<div class="days" style="margin-top:8px">${DAY_NAMES.map((n, i) => `<button class="day ${sr.rDays.includes(i + 1) ? 'on' : ''}" data-action="sp-rday" data-d="${i + 1}">${n}</button>`).join('')}</div>` : ''}
    <div class="hint">${sr.rTime ? 'Если в этот день тренировка или зарядка уже сделана — напоминание не придёт. Чтобы выключить, сотрите время.' : 'Выключено. Укажите время и дни, чтобы Ежедневник напоминал о тренировке.'}
    ${S.settings.push.on ? '' : ' Нужны включённые уведомления: профиль (кружок вверху справа) → «Напоминания».'}</div>`;
}
function journalHtml() {
  const list = S.workouts.slice().sort((a, b) => b.ts - a.ts).slice(0, 40);
  return `<div class="sheet-head"><span></span><div class="sheet-title">Журнал тренировок</div><button class="link strong" data-action="close-sheet">Готово</button></div>
    <div class="list" style="margin-top:8px">${list.length ? list.map((w) => `
      <div class="row"><div class="row-emoji">${ico((findProg(w.prog) || {}).e || 'dumbbell')}</div>
        <div class="row-main"><div class="row-title"><span class="t">${esc(w.title)}</span></div>
          <div class="row-sub">${fmtStamp(w.ts)} · ${Math.max(1, Math.round(w.sec / 60))} мин</div></div></div>`).join('')
      : '<div class="empty">Здесь появятся ваши тренировки</div>'}</div>
    <div class="hint">Всего тренировок: ${S.workouts.length}.</div>`;
}

/* ----- Ролики упражнений -----
   Ролик скачивается целиком и хранится в телефоне (кэш kachalka-media), поэтому потом работает без интернета.
   Фигура: Z-Anatomy и BodyParts3D, лицензия CC BY-SA 4.0 (подробно — в exercises/README.md). */
const MEDIA_CACHE = 'kachalka-media';
const mediaUrl = {}, mediaWait = {};
function loadMedia(id) {
  if (mediaUrl[id]) return Promise.resolve(mediaUrl[id]);
  if (mediaWait[id]) return mediaWait[id];
  mediaWait[id] = (async () => {
    const url = `./exercises/${id}.mp4?v=${MEDIA_V}`;
    let cache = null, res = null;
    try { cache = await caches.open(MEDIA_CACHE); res = await cache.match(url); } catch (e) { /* без кэша */ }
    if (!res) {
      res = await fetch(url);
      if (!res.ok) throw new Error('нет ролика');
      if (cache) {
        try {
          await cache.put(url, res.clone());
          // старые версии этого ролика больше не нужны
          for (const k of await cache.keys()) if (k.url.includes(`/exercises/${id}.mp4`) && !k.url.endsWith(`?v=${MEDIA_V}`)) await cache.delete(k);
        } catch (e) { /* мало места — покажем без сохранения */ }
      }
    }
    const blob = await res.blob();
    mediaUrl[id] = URL.createObjectURL(blob.type === 'video/mp4' ? blob : new Blob([blob], { type: 'video/mp4' }));
    return mediaUrl[id];
  })().finally(() => { delete mediaWait[id]; });
  return mediaWait[id];
}
// заранее скачать ролики тренировки — по одному, чтобы не мешать первому
async function preloadMedia(ids) {
  for (const id of ids) { try { await loadMedia(id); } catch (e) { return; } }
}

function exSheetHtml(id, from) {
  const x = EX[id];
  return `<div class="sheet-head">${from ? `<button class="link" data-action="sp-plan" data-p="${from}">‹ Тренировка</button>` : '<span></span>'}<div class="sheet-title">Упражнение</div><button class="link" data-action="close-sheet">Закрыть</button></div>
    <div class="mq-box" id="mq-sheet"></div>
    <div class="mq-legend"><i></i>работают больше<i class="soft"></i>помогают</div>
    <div class="sheet-title big" style="text-align:center">${esc(x.n)}</div>
    <div class="hint" style="text-align:center">${esc(x.m)} · ${EQUIP[x.eq].toLowerCase()} · ${x.t === 'time' ? 'на время' : 'на повторения'}${x.side ? ' · на обе стороны' : ''}</div>
    <div class="card" style="margin-top:14px;line-height:1.45">${esc(x.d)}</div>`;
}
function progSheetHtml(id) {
  const p = findProg(id), w = buildWorkout(p, 0);
  const days = p.days.map((d, i) => `<div class="group-title">${p.days.length > 1 ? 'Тренировка ' + 'АБВГ'[i] : 'Упражнения'}</div>
    <div class="pl-list">${d.map((x) => { const ex = Array.isArray(x) ? x[0] : x; return `<div class="pl-row">${thumbImg(ex, 'pl-img')}<span class="sp-pt"><b>${EX[ex].n}</b>${Array.isArray(x) ? `<span>${x[1]}${EX[ex].t === 'time' ? ' сек' : ''}${EX[ex].side ? ' на каждую сторону' : ''}</span>` : ''}</span></div>`; }).join('')}</div>`).join('');
  const load = p.weeks ? `<div class="group-title">Как растёт нагрузка</div><div class="card" style="line-height:1.5">${p.load.map((L, i) => `Неделя ${i + 1}: ${p.type === 'circuit' ? `${L.rounds} ${plural(L.rounds, 'круг', 'круга', 'кругов')}, ${L.work} сек работа / ${L.rest} сек отдых` : `${L.sets} подхода${L.plus ? `, +${L.plus} повторения (планки +${Math.round(L.plus * 2.5)} сек)` : ''}, отдых ${L.rest} сек`}`).join('<br>')}</div>` : '';
  return `<div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button><div class="sheet-title">Программа</div><span></span></div>
    <div class="emoji-big">${ico(p.e)}</div><div class="sheet-title big" style="text-align:center">${esc(p.name)}</div>
    <div class="hint" style="text-align:center">${esc(p.desc)}</div>
    <div class="hint" style="text-align:center">Первая тренировка ≈ ${Math.round(w.sec / 60)} мин · ${p.eq.includes('mat') ? 'часть упражнений на полу' : 'без инвентаря'}</div>
    ${days}${load}
    ${(S.sport[p.sec] || {}).prog === p.id
      ? `<button class="btn primary" data-action="sp-start" data-p="${p.id}">Начать тренировку</button><div class="hint" style="text-align:center">Это ваша текущая программа</div>`
      : `<button class="btn primary" data-action="sp-choose" data-p="${p.id}">Выбрать эту программу</button>`}`;
}

const mqLive = {};
function mqStop(slot) {
  const v = mqLive[slot]; if (!v) return;
  mqLive[slot] = null; v.pause(); v.removeAttribute('src'); v.load();
}
async function mqShow(slot, el, exId) {
  mqStop(slot);
  if (!el) return;
  el.innerHTML = `<img class="mq-img" src="${mediaImg(exId)}" alt="" onerror="this.style.visibility='hidden'"><button class="mq-play" data-action="mq-play" data-slot="${slot}" aria-label="Запустить видео" hidden>${ICON_PLAY}</button><div class="mq-note" hidden>Видео загрузится, когда появится интернет</div>`;
  try {
    const url = await loadMedia(exId);
    if (!el.isConnected) return;
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-label', EX[exId].n);
    v.onplaying = () => { v.classList.add('on'); const b = el.querySelector('.mq-play'); if (b) b.hidden = true; };
    v.src = url;
    mqStop(slot); mqLive[slot] = v;
    el.querySelector('.mq-img').after(v);
    mqPlay(slot);
  } catch (e) { const n = el.isConnected && el.querySelector('.mq-note'); if (n) n.hidden = false; }
}
// в режиме энергосбережения айфон не запускает видео сам — тогда показываем кнопку
function mqPlay(slot) {
  const v = mqLive[slot]; if (!v) return;
  const r = v.play();
  if (r) r.catch(() => { const b = mqLive[slot] === v && v.parentNode && v.parentNode.querySelector('.mq-play'); if (b) b.hidden = false; });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) Object.keys(mqLive).forEach(mqPlay); });

/* ----- Список упражнений перед тренировкой ----- */
function planHtml(pid) {
  const p = findProg(pid), slot = S.sport[p.sec], mine = !!(slot && slot.prog === pid && p.weeks);
  const w = buildWorkout(p, mine ? slot.done : 0);
  const rows = [];
  w.steps.forEach((x) => {
    if (x.k !== 'ex') return;
    const main = !!x.n, r = rows.find((y) => y.ex === x.ex && y.main === main && y.v === x.v);
    if (r) r.c++; else rows.push({ ex: x.ex, main, v: x.v, mode: x.mode, of: x.of, round: x.round, c: 1 });
  });
  const line = (r) => {
    const side = EX[r.ex].side, t = r.mode === 'time';
    const one = t ? `${r.v} сек` : `${r.v}`;
    if (!r.main) return one;
    if (r.round) return `${one}${r.of > 1 ? ` · ${r.of} ${plural(r.of, 'круг', 'круга', 'кругов')}` : r.c > 1 ? ` · ${r.c} ${plural(r.c, 'раз', 'раза', 'раз')}` : ''}`;
    return `${r.of} ${plural(r.of, 'подход', 'подхода', 'подходов')} по ${one}${side ? ' на сторону' : ''}`;
  };
  const row = (r) => `<button class="pl-row" data-action="sp-ex" data-id="${r.ex}" data-from="${pid}">${thumbImg(r.ex, 'pl-img')}
      <span class="sp-pt"><b>${esc(EX[r.ex].n)}</b><span>${line(r)}</span></span><span class="chev">›</span></button>`;
  // до основной части — разминка, после — растяжка
  const first = rows.findIndex((r) => r.main), last = rows.map((r) => r.main).lastIndexOf(true);
  const parts = first < 0 || p.noWarm ? [['Упражнения', rows]] : [['Разминка', rows.slice(0, first)], ['Основная часть', rows.slice(first, last + 1)], ['Растяжка', rows.slice(last + 1)]];
  return `<div class="sheet-head"><button class="link" data-action="close-sheet">Закрыть</button><div class="sheet-title">Тренировка</div>
      ${p.weeks ? `<button class="link" data-action="sp-prog" data-p="${pid}">О программе</button>` : '<span style="width:70px"></span>'}</div>
    <div class="sheet-title big" style="text-align:center">${esc(w.title)}</div>
    <div class="hint" style="text-align:center">≈ ${Math.round(w.sec / 60)} мин</div>
    ${parts.filter(([, l]) => l.length).map(([t, l]) => `${parts.length > 1 ? `<div class="group-title">${t}</div>` : ''}<div class="pl-list">${l.map(row).join('')}</div>`).join('')}
    <div class="hint">Не задерживайте дыхание. При боли или давлении в груди, сильной одышке или головокружении сразу остановитесь. Если не проходит или вам плохо, звоните 112.</div>
    <button class="btn primary pl-go" data-action="sp-start" data-p="${pid}">Начать</button>`;
}

/* ----- Плеер тренировки ----- */
function startWorkout(pid) {
  const p = findProg(pid);
  const slot = S.sport[p.sec];
  const isProg = !!(slot && slot.prog === pid && p.weeks);
  const w = buildWorkout(p, isProg ? slot.done : 0);
  unlockAudio();
  ui.wk = { pid, isProg, title: w.title, steps: w.steps, i: 0, running: true, left: 0, endAt: 0, started: Date.now(), iv: null };
  const o = $('#workout');
  o.classList.add('show'); document.body.classList.add('noscroll');
  keepAwake(true);
  wkEnterStep();
  ui.wk.iv = setInterval(wkTick, 200);
  preloadMedia([...new Set(w.steps.filter((x) => x.k === 'ex').map((x) => x.ex))]);
}
function wkStepMs(st) { return (st.k === 'rest' ? st.sec : st.mode === 'time' ? st.v : 0) * 1000; }
function wkEnterStep() {
  const W = ui.wk, st = W.steps[W.i];
  W.total = wkStepMs(st); W.left = W.total; W.endAt = Date.now() + W.left; W.lastSec = null;
  wkRender();
}
function wkRender() {
  const W = ui.wk, st = W.steps[W.i], o = $('#workout');
  const next = W.steps.slice(W.i + 1).find((s) => s.k === 'ex');
  const exCount = W.steps.filter((s) => s.k === 'ex').length, exDone = W.steps.slice(0, W.i).filter((s) => s.k === 'ex').length;
  const top = `<div class="timer-top wk-top"><button class="link" data-action="wk-close">Закончить</button>
      <div class="wk-progress">${exDone + (st.k === 'ex' ? 1 : 0)} / ${exCount}</div></div>
      <div class="wk-bar"><i style="width:${Math.round(exDone / exCount * 100)}%"></i></div>`;
  let body;
  if (st.k === 'rest') {
    body = `<div class="timer-emoji">${ico('wind')}</div><div class="timer-name">${esc(st.label || 'Отдых')}</div>
      <div class="timer-ring">${ring(1, 240, 14, 'big rest')}<div class="timer-time" id="wk-time"></div></div>
      ${next ? `<div class="wk-next">Дальше: ${EX[next.ex].n}${next.mode === 'reps' ? ` — ${next.v}${EX[next.ex].side ? ' на каждую сторону' : ''}` : ''}</div>` : ''}
      <div class="timer-btns"><button class="round-lg gray" data-action="wk-plus">+15 сек</button>
        <button class="round-lg accent" data-action="wk-next">Пропуск</button></div>`;
  } else {
    const x = EX[st.ex];
    const isTime = st.mode === 'time';
    const cir = (b, l, cls = '') => `<div class="wk-c ${cls}"><b>${b}</b><span>${l}</span></div>`;
    const mmss = (t) => `${Math.floor(t / 60)}:${pad(t % 60)}`;
    const center = isTime ? `<div class="wk-time" id="wk-time"></div><div class="wk-tbar"><i id="wk-tfill"></i></div>`
      : `<div class="wk-cs">${cir(st.v, `${plural(st.v, 'повторение', 'повторения', 'повторений')}${x.side ? '<br>на сторону' : ''}`)}${cir(mmss(st.rest || 60), 'отдых', 'big')}${cir(`${st.n - 1}/${st.of}`, 'подходов<br>сделано', 'soft')}</div>`;
    const lv = st.n && findProg(W.pid).sec === 'home' ? PUSH.indexOf(st.ex) : -1;
    const level = lv < 0 ? '' : `<div class="wk-lv"><button data-action="wk-level" data-d="-1" ${lv === 0 ? 'disabled' : ''}>Легче</button><button data-action="wk-level" data-d="1" ${lv === PUSH.length - 1 ? 'disabled' : ''}>Сложнее</button></div>`;
    body = `<div class="mq-box wk-mq" id="mq-wk"></div>
      <div class="timer-name wk-name">${esc(x.n)}</div>
      <div class="wk-label">${esc(x.m)}${st.label ? ' · ' + esc(st.label) : ''}</div>
      ${center}
      ${level}
      <div class="wk-desc">${esc(x.d)}</div>
      <div class="timer-btns ${st.mode === 'time' ? '' : 'wk-wide'}">${st.mode === 'time'
        ? `<button class="round-lg gray" id="wk-pause" data-action="wk-pause">${W.running ? 'Пауза' : 'Дальше'}</button><button class="round-lg accent" data-action="wk-next">Готово</button>`
        : `<button class="wk-back" data-action="wk-prev" aria-label="Назад">‹</button><button class="btn primary wk-done" data-action="wk-next">Подход сделан</button>`}</div>`;
  }
  mqStop('wk');
  o.innerHTML = `<div class="timer-box">${top}${body}</div>`;
  if (st.k === 'ex') mqShow('wk', $('#mq-wk'), st.ex);
  wkTick();
}
// «Легче» и «Сложнее»: меняем все оставшиеся подходы этих отжиманий и запоминаем выбор
function wkLevel(dir) {
  const W = ui.wk, st = W && W.steps[W.i];
  if (!st || st.k !== 'ex') return;
  const to = PUSH[PUSH.indexOf(st.ex) + dir];
  if (!PUSH.includes(st.ex) || !to) return;
  const base = st.base;
  W.steps.forEach((x, i) => { if (i >= W.i && x.k === 'ex' && x.base === base) x.ex = to; });
  S.sport.push = { ...(S.sport.push || {}), [base]: to };
  save();
  if (W.total) { if (W.running) W.left = Math.max(0, W.endAt - Date.now()); } // время упражнения не сбрасываем
  wkRender();
  preloadMedia([to]);
}
function wkTick() {
  const W = ui.wk; if (!W) return;
  const st = W.steps[W.i];
  if (!W.total) return; // упражнение на повторения — ждём «Готово»
  let left = W.running ? W.endAt - Date.now() : W.left;
  if (left < 0) left = 0;
  const s = Math.ceil(left / 1000);
  const t = $('#wk-time'); if (t) t.textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  const tf = $('#wk-tfill'); if (tf) tf.style.width = (100 * (1 - left / W.total)).toFixed(1) + '%';
  const fg = $('#workout .ring-fg');
  if (fg) { const c = parseFloat(fg.getAttribute('stroke-dasharray')); fg.setAttribute('stroke-dashoffset', c * (1 - left / W.total)); fg.style.opacity = left > 0 ? 1 : 0; }
  if (W.running && s !== W.lastSec) { W.lastSec = s; if (s > 0 && s <= 3) blip(st.k === 'rest' ? 660 : 990); }
  if (W.running && left <= 0) { beep(); wkNext(); }
}
function wkNext() {
  const W = ui.wk; if (!W) return;
  if (W.i >= W.steps.length - 1) { wkFinish(); return; }
  W.i++; W.running = true; wkEnterStep();
}
function wkPrev() {
  const W = ui.wk; if (!W) return;
  let j = W.i - 1;
  while (j > 0 && W.steps[j].k !== 'ex') j--;
  W.i = Math.max(0, j); W.running = true; wkEnterStep();
}
function wkPause() {
  const W = ui.wk; if (!W || !W.total) return;
  if (W.running) { W.left = Math.max(0, W.endAt - Date.now()); W.running = false; }
  else { W.endAt = Date.now() + W.left; W.running = true; }
  const b = $('#wk-pause'); if (b) b.textContent = W.running ? 'Пауза' : 'Дальше';
}
function wkCloseUi() {
  mqStop('wk');
  const W = ui.wk; if (W) clearInterval(W.iv);
  ui.wk = null; keepAwake(false);
  const o = $('#workout'); o.classList.remove('show'); o.innerHTML = '';
  document.body.classList.remove('noscroll');
}
function wkFinish() {
  const W = ui.wk; if (!W) return;
  const lv = levelInfo().i, p = findProg(W.pid);
  const sec = Math.round((Date.now() - W.started) / 1000);
  const rec = { id: uid(), ts: Date.now(), prog: W.pid, title: W.title, sec, steps: W.steps.filter((s) => s.k === 'ex').length };
  S.workouts.push(rec);
  const day = todayKey();
  const paid = S.ledger.filter((l) => l.kind === 'workout' && l.date === day).length;
  if (paid < 2) addLedger({ kind: 'workout', ref: 'wk|' + rec.id, date: day, amount: WORKOUT_POINTS, note: W.title });
  let bonusText = '';
  if (W.isProg && p.weeks) {
    const slot = S.sport[p.sec];
    slot.done++;
    if (slot.done >= progTotal(p)) {
      addLedger({ kind: 'workout', ref: 'prog|' + p.id + '|' + rec.id, date: day, amount: PROGRAM_BONUS, note: `🏆 Программа «${p.name}» пройдена` });
      bonusText = ` Программа пройдена целиком: +${PROGRAM_BONUS} ★!`;
      S.sport.finished = (S.sport.finished || 0) + 1;
      slot.done = 0; // можно пройти ещё раз
    }
  }
  // зарядка сама отмечает дело «Зарядка» на сегодня
  if (p.sec === 'morning') {
    const h = activeHabits().find((x) => /заряд/i.test(x.name) && isScheduled(x, day));
    if (h && !isDone(h, day)) markDone(h, day, true);
  }
  wkCloseUi();
  commit(lv);
  celebrate(bonusText ? 'trophy' : 'dumbbell', bonusText ? 'Программа пройдена!' : 'Тренировка сделана!',
    `${Math.max(1, Math.round(sec / 60))} мин. ${paid < 2 ? `+${WORKOUT_POINTS} ★.` : ''}${bonusText}`);
}

// Короткий сигнал для обратного отсчёта 3-2-1
function blip(freq) {
  try {
    const ac = ui.ac; if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime;
    o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.25, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.12);
    o.start(s); o.stop(s + 0.14);
  } catch (e) { /* без звука */ }
}
// Не давать экрану гаснуть во время тренировки (если телефон умеет)
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) ui.wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && ui.wakeLock) { await ui.wakeLock.release(); ui.wakeLock = null; }
  } catch (e) { /* не поддерживается — не страшно */ }
}

/* =========================================================
   ВЫЕЗЖАЮЩИЕ ПАНЕЛИ
   ========================================================= */
function openSheet(html) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="backdrop" data-action="close-sheet"></div>
    <div class="sheet" role="dialog" aria-modal="true"><div class="grabber"></div><div class="sheet-content">${html}</div></div>`;
  root.classList.add('open');
  void root.offsetHeight; // запускаем анимацию
  root.classList.add('show');
  document.body.classList.add('noscroll');
}
function updateSheet(html) { const c = $('#sheet-root .sheet-content'); if (c) c.innerHTML = html; }
function closeSheet() {
  mqStop('sheet');
  const root = $('#sheet-root');
  if (!root.classList.contains('open')) return;
  root.classList.remove('show');
  document.body.classList.remove('noscroll');
  setTimeout(() => { if (!root.classList.contains('show')) { root.classList.remove('open'); root.innerHTML = ''; } }, 300);
}
function confirmSheet({ emoji = '', title, text = '', ok = 'OK', danger = false }, onOk) {
  ui.confirmCb = onOk;
  openSheet(`<div class="alert">${emoji ? `<div class="alert-emoji">${glyph(emoji)}</div>` : ''}<div class="alert-title">${title}</div>
    ${text ? `<div class="alert-text">${text}</div>` : ''}
    <button class="btn ${danger ? 'danger' : 'primary'}" data-action="confirm-ok">${ok}</button>
    <button class="btn plain" data-action="close-sheet">Отмена</button></div>`);
}

/* ----- Меню дела ----- */
function habitMenuHtml(h) {
  const k = ui.day, e = entry(k, h.id) || {}, done = !!e.done, skip = !!e.skip;
  const item = (a, label, cls = '') => `<button class="menu-item ${cls}" data-action="${a}" data-id="${h.id}">${label}</button>`;
  return `
    <div class="menu-head"><div class="menu-emoji">${glyph(h.emoji)}</div><div class="menu-title">${esc(h.name)}</div>
      <div class="menu-sub">${fmtDayFull(k)} · +${h.points} ★</div>
      <div class="menu-stats"><div><b>${streak(h, k)}</b><span>серия</span></div><div><b>${bestStreak(h)}</b><span>рекорд</span></div><div><b>${rate(h)}%</b><span>за 4 недели</span></div></div>
    </div>
    ${h.type === 'count' && !skip ? `<div class="counter">
      <button class="round" data-action="menu-count" data-d="-1" data-id="${h.id}" aria-label="Минус">−</button>
      <div><b>${e.v || 0}</b><span class="of"> / ${h.target}</span><div class="unit">${esc(h.unit)}</div></div>
      <button class="round" data-action="menu-count" data-d="1" data-id="${h.id}" aria-label="Плюс">+</button></div>` : ''}
    <div class="menu-list">
      ${h.type === 'timer' && !done && !skip ? item('timer', '▶︎  Запустить таймер') : ''}
      ${skip ? item('unskip', 'Снять пропуск') : done ? item('menu-undo', 'Снять отметку') : item('menu-done', 'Отметить выполненным')}
      ${!skip && !done ? item('menu-skip', 'Пропустить…') : ''}
      ${item('edit-habit', 'Изменить дело')}
      ${item('menu-delete', 'Удалить дело', 'red')}
    </div>
    <button class="btn plain" data-action="close-sheet">Закрыть</button>`;
}
function skipHtml(h) {
  return `<div class="sheet-title big" style="text-align:center">Пропустить «${esc(h.name)}»?</div>
    <div class="hint" style="text-align:center">Серия не прервётся, но очков за этот день не будет.</div>
    <div class="menu-list">${SKIP_REASONS.map((r) => `<button class="menu-item" data-action="skip-reason" data-id="${h.id}" data-r="${r}">${r}</button>`).join('')}</div>
    <div class="group"><input id="f-skip" class="field" placeholder="Своя причина" maxlength="40"></div>
    <button class="btn primary" data-action="skip-custom" data-id="${h.id}">Пропустить</button>
    <button class="btn plain" data-action="close-sheet">Отмена</button>`;
}

/* ----- Редактор дела ----- */
function openHabitEditor(id, part) {
  const h = id ? findHabit(id) : null;
  ui.edit = h ? JSON.parse(JSON.stringify(h)) : {
    id: null, name: '', emoji: 'star', type: 'check', target: 1, unit: '', days: [1, 2, 3, 4, 5, 6, 7],
    part: partOr(part || 'any'), points: 5, remind: '',
  };
  openSheet(habitEditorHtml());
}
function seg(name, opts, cur) {
  return `<div class="seg">${opts.map(([v, l]) => `<button class="${v === cur ? 'on' : ''}" data-action="seg" data-name="${name}" data-v="${v}">${l}</button>`).join('')}</div>`;
}
function habitEditorHtml() {
  const h = ui.edit;
  return `
    <div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button>
      <div class="sheet-title">${h.id ? 'Изменить дело' : 'Новое дело'}</div>
      <button class="link strong" data-action="save-habit">Готово</button></div>
    <div class="emoji-big">${glyph(h.emoji)}</div>
    <div class="group"><input id="f-name" class="field" placeholder="Например: Выпить таблетки" value="${esc(h.name)}" maxlength="40"></div>

    <div class="group-title">Значок</div>
    <div class="emoji-grid">${EMOJIS.map((e) => `<button class="em ${e === h.emoji ? 'sel' : ''}" data-action="pick-emoji" data-e="${e}">${glyph(e)}</button>`).join('')}</div>

    <div class="group-title">Как отмечать</div>
    ${seg('type', [['check', 'Галочка'], ['count', 'Счётчик'], ['timer', 'Таймер']], h.type)}
    ${h.type === 'count' ? `<div class="group">
      <label class="cell">Сколько раз<input id="f-target" type="number" inputmode="numeric" min="1" max="999" value="${h.target}"></label>
      <label class="cell">Чего<input id="f-unit" placeholder="стаканов" value="${esc(h.unit)}" maxlength="15"></label></div>
      <div class="hint">Например: 8 стаканов воды. Нажимаете +1, и когда наберётся 8 — дело выполнено.</div>` : ''}
    ${h.type === 'timer' ? `<div class="group"><label class="cell">Сколько минут<input id="f-min" type="number" inputmode="numeric" min="1" max="240" value="${Math.max(1, Math.round(h.target / 60))}"></label></div>
      <div class="hint">Запускаете таймер — когда время выйдет, дело отметится само.</div>` : ''}

    <div class="group-title">Плитка</div>
    <div class="chips">${S.parts.map((p) => `<button class="chip ${h.part === p.id ? 'on' : ''}" data-action="seg" data-name="part" data-v="${p.id}">${esc(p.name)}</button>`).join('')}</div>

    <div class="group-title">Дни недели</div>
    <div class="days">${DAY_NAMES.map((n, i) => `<button class="day ${h.days.includes(i + 1) ? 'on' : ''}" data-action="toggle-day" data-d="${i + 1}">${n}</button>`).join('')}</div>
    <div class="presets">
      <button class="chip" data-action="days-preset" data-p="all">Каждый день</button>
      <button class="chip" data-action="days-preset" data-p="work">Будни</button>
      <button class="chip" data-action="days-preset" data-p="weekend">Выходные</button>
    </div>

    <div class="group" style="margin-top:22px">
      <div class="cell">Очки за выполнение<div class="stepper"><button data-action="pts" data-d="-5" aria-label="Меньше">−</button><b>${h.points}</b><button data-action="pts" data-d="5" aria-label="Больше">+</button></div></div>
      <label class="cell">Напоминание<input id="f-remind" type="time" value="${h.remind || ''}"></label>
    </div>
    <div class="hint">В это время придёт уведомление, если дело ещё не отмечено. Чтобы не напоминать — сотрите время.</div>
    ${h.id ? '<button class="danger-btn" data-action="delete-habit">Удалить дело</button>' : ''}`;
}
function syncHabitFields() {
  const h = ui.edit; if (!h) return;
  const v = (id) => { const el = document.getElementById(id); return el ? el.value : null; };
  if (v('f-name') !== null) h.name = v('f-name');
  if (v('f-target') !== null) h.target = Math.max(1, Math.min(999, parseInt(v('f-target'), 10) || 1));
  if (v('f-unit') !== null) h.unit = v('f-unit').trim();
  if (v('f-min') !== null) h.target = Math.max(1, Math.min(240, parseInt(v('f-min'), 10) || 1)) * 60;
  if (v('f-remind') !== null) h.remind = v('f-remind');
}
function saveHabit() {
  syncHabitFields();
  const h = ui.edit;
  h.name = h.name.trim();
  if (!h.name) { toast('Напишите название дела'); return; }
  if (!h.days.length) { toast('Выберите хотя бы один день'); return; }
  if (h.type === 'check') h.target = 1;
  if (h.id) {
    const orig = findHabit(h.id);
    Object.assign(orig, h);
  } else {
    S.habits.push({ ...h, id: uid(), created: todayKey(), archived: false });
  }
  ui.edit = null;
  ui.part = h.part;
  closeSheet();
  commit();
  toast('Сохранено');
}

/* ----- Редактор награды ----- */
function openRewardEditor(id) {
  const r = id ? S.rewards.find((x) => x.id === id) : null;
  ui.redit = r ? { ...r } : { id: null, name: '', emoji: 'gift', price: 500 };
  openSheet(rewardEditorHtml());
}
function rewardEditorHtml() {
  const r = ui.redit;
  return `
    <div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button>
      <div class="sheet-title">${r.id ? 'Награда' : 'Новая награда'}</div>
      <button class="link strong" data-action="reward-save">Готово</button></div>
    <div class="emoji-big">${glyph(r.emoji)}</div>
    <div class="group"><input id="r-name" class="field" placeholder="Например: Новые наушники" value="${esc(r.name)}" maxlength="40"></div>
    <div class="group-title">Значок</div>
    <div class="emoji-grid">${REWARD_EMOJIS.map((e) => `<button class="em ${e === r.emoji ? 'sel' : ''}" data-action="pick-remoji" data-e="${e}">${glyph(e)}</button>`).join('')}</div>
    <div class="group-title">Цена</div>
    <div class="group"><label class="cell">Сколько очков<input id="r-price" type="number" inputmode="numeric" min="1" max="1000000" value="${r.price}"></label></div>
    <div class="hint">Подсказка: обычный день со всеми делами — это примерно ${fmtNum(activeHabits().reduce((s, h) => s + h.points, 0))} ★.</div>
    ${r.id ? '<button class="danger-btn" data-action="reward-delete">Удалить награду</button>' : ''}`;
}
function syncRewardFields() {
  const r = ui.redit; if (!r) return;
  const n = document.getElementById('r-name'), p = document.getElementById('r-price');
  if (n) r.name = n.value;
  if (p) r.price = Math.max(1, Math.min(1000000, parseInt(p.value, 10) || 1));
}

/* =========================================================
   ТАЙМЕР
   ========================================================= */
function openTimer(h) {
  closeSheet();
  ui.timer = { hid: h.id, day: ui.day, total: h.target * 1000, left: h.target * 1000, running: false, endAt: 0, iv: null };
  const o = $('#timer');
  o.innerHTML = `<div class="timer-box">
      <div class="timer-top"><button class="link" data-action="timer-close">Закрыть</button></div>
      <div class="timer-emoji">${glyph(h.emoji)}</div><div class="timer-name">${esc(h.name)}</div>
      <div class="timer-ring">${ring(1, 270, 16, 'big')}<div class="timer-time" id="t-time"></div></div>
      <div class="timer-btns"><button class="round-lg gray" data-action="timer-reset">Сброс</button>
        <button class="round-lg accent" id="t-main" data-action="timer-toggle">Старт</button></div>
      <button class="link" data-action="timer-finish">Уже сделал — отметить</button></div>`;
  o.classList.add('show');
  document.body.classList.add('noscroll');
  timerTick();
}
function timerTick() {
  const T = ui.timer; if (!T) return;
  let left = T.running ? T.endAt - Date.now() : T.left;
  if (left < 0) left = 0;
  const s = Math.ceil(left / 1000);
  $('#t-time').textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  const fg = $('#timer .ring-fg');
  const c = parseFloat(fg.getAttribute('stroke-dasharray'));
  fg.setAttribute('stroke-dashoffset', c * (1 - left / T.total));
  fg.style.opacity = left > 0 ? 1 : 0;
  if (T.running && left <= 0) { clearInterval(T.iv); T.running = false; beep(); finishTimer(); }
}
function timerToggle() {
  const T = ui.timer; if (!T) return;
  unlockAudio();
  if (T.running) {
    T.left = Math.max(0, T.endAt - Date.now()); T.running = false; clearInterval(T.iv);
    $('#t-main').textContent = 'Дальше';
  } else {
    T.endAt = Date.now() + T.left; T.running = true; T.iv = setInterval(timerTick, 200);
    $('#t-main').textContent = 'Пауза';
  }
  timerTick();
}
function timerReset() {
  const T = ui.timer; if (!T) return;
  clearInterval(T.iv); T.running = false; T.left = T.total; $('#t-main').textContent = 'Старт'; timerTick();
}
function closeTimer() {
  if (ui.timer) clearInterval(ui.timer.iv);
  ui.timer = null;
  $('#timer').classList.remove('show');
  $('#timer').innerHTML = '';
  document.body.classList.remove('noscroll');
}
function finishTimer() {
  const T = ui.timer; if (!T) return;
  const h = findHabit(T.hid), lv = levelInfo().i;
  closeTimer();
  if (h) { markDone(h, T.day, true); commit(lv); }
}
function unlockAudio() {
  try {
    if (!ui.ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) ui.ac = new C(); }
    if (ui.ac && ui.ac.state === 'suspended') ui.ac.resume();
  } catch (e) { /* без звука */ }
}
function beep() {
  try {
    const ac = ui.ac; if (!ac) return;
    [0, 0.28, 0.56].forEach((t) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ac.destination);
      const s = ac.currentTime + t;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.3, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.22);
      o.start(s); o.stop(s + 0.24);
    });
  } catch (e) { /* без звука */ }
}

/* =========================================================
   ВСПЛЫВАШКИ И ПРАЗДНИК
   ========================================================= */
let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = noEmoji(text);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
}
function celebrate(emoji, title, text) {
  const c = $('#celebrate');
  c.innerHTML = `<div class="cel-box"><div class="cel-emoji">${glyph(emoji)}</div><div class="cel-title">${esc(noEmoji(title))}</div>
    <div class="cel-text">${esc(text)}</div><button class="btn primary" data-action="celebrate-close">Отлично</button></div>`;
  c.classList.add('show');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#FF9F0A', '#FF375F', '#30D158', '#0A84FF', '#FFD60A', '#BF5AF2'];
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colors[i % colors.length];
    p.style.animationDuration = 1.6 + Math.random() * 1.6 + 's';
    p.style.animationDelay = Math.random() * 0.4 + 's';
    c.appendChild(p);
  }
}

/* =========================================================
   ТЕМА
   ========================================================= */
let themeNow = ''; // что уже применено: без перемен цвета заново не записываем
function applyTheme() {
  const s = S.settings, root = document.documentElement;
  const sk = THEMES[s.skin] ? s.skin : 'night';
  const ac = ACCENTS[s.accent] || ACCENTS.aqua;
  if (themeNow === sk + ac) return;
  themeNow = sk + ac;
  root.dataset.theme = 'night';
  root.dataset.skin = sk;
  root.style.setProperty('--accent', ac);
  // текст на кнопке цвета акцента: тёмный на светлых цветах, белый на тёмных
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(ac.slice(i, i + 2), 16) / 255);
  root.style.setProperty('--on-accent', 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? '#0B1020' : '#FFFFFF');
  $('#meta-theme').setAttribute('content', THEMES[sk].bg);
}

/* =========================================================
   УЧЁТНАЯ ЗАПИСЬ И КОПИЯ НА СЕРВЕРЕ (версия 29)
   Данные шифруются в телефоне случайным ключом. Сам ключ хранится на сервере
   только зашифрованным: отдельно паролем и отдельно кодом восстановления.
   Пароль и код телефон никуда не отправляет.

   acc (хранится отдельно от данных и в копии не попадает):
     login, token — вход; key — ключ данных;
     rev, at — какую копию сервера мы видели последней; sent — отпечаток данных из неё;
     ops — отправки, на которые ещё не пришёл ответ (он мог потеряться);
     dirty — есть несохранённое; keepNext — перед следующей записью отложить прежнюю копию;
     need — нужно решение: 'choose' | 'conflict' | 'lost' | 'login'
   ========================================================= */
const ACC_KEY = 'kachalka.acc';
const ACC_SERVER = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:8787' : PUSH_SERVER; // на компьютере — только тестовый сервер
const ACC_ITER = 600000;
const ACC_MAX = 1500000;
const CODE_ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
let acc = null, accTimer = null, accBusy = false, accAgain = false, accErr = '', accChecked = 0;

function accLoad() {
  try { const a = JSON.parse(localStorage.getItem(ACC_KEY) || 'null'); if (a && a.login && a.key) acc = { ops: [], need: '', ...a }; } catch (e) { acc = null; }
}
// Данных в телефоне нет или они испорчены, а вход сохранился: ничего не отправляем, предлагаем копию
function accDataLost() {
  if (!acc) return;
  Object.assign(acc, { rev: 0, at: 0, sent: '', ops: [], dirty: true, dirtyAt: Date.now() });
  if (acc.need === 'login') acc.prev = 'lost'; else acc.need = 'lost';
  accStore();
}
function accStore() {
  try { if (acc) localStorage.setItem(ACC_KEY, JSON.stringify(acc)); else localStorage.removeItem(ACC_KEY); } catch (e) { accErr = 'store'; }
}

/* ----- Шифрование ----- */
const accEnc = (s) => new TextEncoder().encode(s);
function toB64u(buf) {
  const b = new Uint8Array(buf); let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function accHash(text) { return toB64u(await crypto.subtle.digest('SHA-256', accEnc(text))); }
async function accHkdf(bytes, info) {
  const k = await crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: accEnc(info) }, k, 256));
}
// из пароля: kek — чем зашифрован ключ данных, auth — чем подтверждаем вход
async function pwKeys(password, salt, iter) {
  const k = await crypto.subtle.importKey('raw', accEnc(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const m = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64uToBytes(salt), iterations: iter }, k, 256));
  return { kek: await accHkdf(m, 'ezh|kek|pw'), auth: toB64u(await accHkdf(m, 'ezh|auth|pw')) };
}
const normCode = (s) => String(s).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
async function codeKeys(code) {
  const m = accEnc(normCode(code));
  return { kek: await accHkdf(m, 'ezh|kek|rc'), auth: toB64u(await accHkdf(m, 'ezh|auth|rc')) };
}
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => CODE_ABC[b & 31]).join('').match(/.{4}/g).join('-');
async function seal(key, bytes, label) {
  const k = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: accEnc(label) }, k, bytes));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return toB64u(out);
}
async function unseal(key, text, label) {
  const b = b64uToBytes(text);
  const k = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: accEnc(label) }, k, b.slice(12)));
}
async function accPack(text) {
  let bytes = accEnc(text), v = 'r1';
  if (typeof CompressionStream === 'function') {
    bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); v = 'g1';
  }
  return v + '.' + await seal(b64uToBytes(acc.key), bytes, 'ezh|data|' + v);
}
async function accUnpack(data) {
  const v = data.slice(0, 2);
  if (data[2] !== '.' || !['g1', 'r1'].includes(v)) throw new Error('формат');
  const bytes = await unseal(b64uToBytes(acc.key), data.slice(3), 'ezh|data|' + v);
  const text = v === 'r1' ? new TextDecoder().decode(bytes) : await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const d = JSON.parse(text);
  if (!d || !Array.isArray(d.habits) || !d.log) throw new Error('формат');
  return d;
}

/* ----- Связь с сервером ----- */
async function accPost(path, body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
  let res, data;
  try {
    res = await fetch(ACC_SERVER + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
    data = await res.json();
  } catch (e) { throw Object.assign(new Error('net'), { status: 0 }); } finally { clearTimeout(t); }
  if (!res.ok) throw Object.assign(new Error(data.error || 'server'), { status: res.status, data });
  return data;
}
const accSay = (e) => ({ wrong: 'Неверный логин или пароль', closed: 'Учётная запись уже создана. Нажмите «Войти»', 'too many': 'Слишком много попыток. Подождите 15 минут',
  net: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз', 'bad data': 'Проверьте логин: от 3 до 40 букв или цифр, без пробелов' })[e.message] || 'Не получилось. Попробуйте ещё раз';

/* ----- Данные для копии ----- */
// Ключи уведомлений этого телефона в копию не попадают
function accText() {
  const { id, token, on, ...push } = S.settings.push;
  return JSON.stringify({ ...S, settings: { ...S.settings, push } });
}
// Заменить данные, а уведомления этого телефона оставить как есть
function replaceState(data) {
  const { id, token, on } = S.settings.push;
  S = normalize(data);
  Object.assign(S.settings.push, { id, token, on });
  ui.day = todayKey(); ui.part = null; ui.gOpen = null; ui.edit = null;
  applyTheme();
}
// В приложении ещё ничего не делали? Сравниваем с тем, что бывает при первом запуске
function accEmpty() {
  const d = defaultState(), names = (a) => JSON.stringify(a.map((x) => [x.name, x.points, x.price, x.part, x.remind]));
  return !S.ledger.length && !S.bp.length && !S.weight.length && !S.workouts.length && !S.goals.length && !Object.keys(S.log).length
    && names(S.habits) === names(d.habits) && names(S.rewards) === names(d.rewards);
}

/* ----- Автоматическое сохранение ----- */
function accTouch() {
  if (!acc) return;
  if (!acc.dirty) { acc.dirty = true; acc.dirtyAt = Date.now(); accStore(); }
  if (acc.need) return;
  clearTimeout(accTimer);
  accTimer = setTimeout(accSync, 3000);
}
// Ответ на прошлую запись мог потеряться: если последняя запись наша — всё в порядке
function accFound(head) {
  const mine = head.op && acc.ops.find((o) => o.id === head.op);
  if (!mine || head.rev === acc.rev) return false;
  Object.assign(acc, { rev: head.rev, at: head.at, sent: mine.hash, ops: [], keepNext: acc.keepNext && !mine.keep });
  accStore();
  return true;
}
// Записать данные поверх копии base. Прежняя копия при keep откладывается
async function accPut(base, text, hash, keep) {
  const me = acc, data = await accPack(text);
  if (data.length > ACC_MAX) throw new Error('big');
  if (acc !== me) return;
  const id = randomId(24);
  me.ops = [...me.ops.slice(-4), { id, hash, keep: !!keep }]; accStore();
  const r = await accPost('/acc/put', { token: me.token, base, op: id, data, keep: !!keep });
  if (acc !== me) return;
  Object.assign(me, { rev: r.rev, at: r.at, sent: hash, ops: [], need: '', keepNext: me.keepNext && !keep, dirty: accText() !== text });
  accStore();
}
async function accSync() {
  if (!acc || acc.need) return;
  if (accBusy) { accAgain = true; return; }
  const me = acc;
  clearTimeout(accTimer); accBusy = true; accAgain = false; accPaint();
  try {
    const head = await accPost('/acc/head', { token: me.token });
    if (acc !== me || me.need) return;
    accFound(head);
    const text = accText(), hash = await accHash(text);
    if (acc !== me) return;
    if (head.rev !== me.rev) {
      if (hash !== me.sent) { me.need = 'conflict'; accStore(); }        // менялись и здесь, и на сервере — спросим
      else if (!ui.wk && !ui.timer && !$('#sheet-root.open')) {          // здесь ничего не меняли — берём новое
        const got = await accPost('/acc/get', { token: me.token });
        const d = await accUnpack(got.data);
        if (acc !== me) return;
        if (accText() !== text || ui.wk || ui.timer || $('#sheet-root.open')) accAgain = true;
        else await accApply(d, got);
      }
    } else if (hash !== me.sent) await accPut(me.rev, text, hash, me.keepNext);
    else if (accText() === text && me.dirty) { me.dirty = false; accStore(); }
    accErr = ''; accChecked = Date.now();
    if (acc === me && accText() !== text) accAgain = true;
  } catch (e) {
    if (acc !== me) return;
    if (e.status === 401) accExpired(); else if (e.status === 409) accAgain = true;
    else accErr = e.message === 'big' ? 'big' : e.status === 0 ? 'net' : 'server';
  } finally {
    accBusy = false;
    if (accAgain && acc && !acc.need) { accAgain = false; clearTimeout(accTimer); accTimer = setTimeout(accSync, 3000); }
    accPaint();
  }
}
// Поставить данные с сервера и запомнить, что они совпадают с копией
async function accApply(d, got) {
  const me = acc;
  replaceState(d);
  localStorage.setItem(STORE_KEY, JSON.stringify(S));
  Object.assign(me, { rev: got.rev, at: got.at, ops: [], need: '', dirty: false, keepNext: false });
  const hash = accHash(accText());
  me.sent = '';            // пока отпечаток считается, данные считаются изменёнными — так безопаснее
  accStore(); render(); schedulePushSync();
  me.sent = await hash;
  if (acc === me) accStore();
}

/* ----- Выбор: копия с сервера или данные телефона ----- */
async function accChoose() {
  if (!acc) return;
  if (acc.need === 'login') { accForm('in'); return; }
  openSheet('<div class="alert"><div class="alert-text">Проверяю копию на сервере…</div></div>');
  const me = acc;
  try {
    const head = await accPost('/acc/head', { token: me.token });
    if (acc !== me) return;
    if (accFound(head) || head.rev === 0) { // выбирать не нужно: последняя запись наша или копии ещё нет
      if (head.rev === 0) Object.assign(me, { rev: 0, at: 0, sent: '' });
      me.need = ''; accStore(); closeSheet(); accSync(); return;
    }
    ui.accHead = head;
    openSheet(accChooseHtml(head));
  } catch (e) { accFail(e); }
}
function accExpired() { if (acc.need !== 'login') { acc.prev = acc.need; acc.need = 'login'; } accStore(); }
function accFail(e) {
  if (acc && e.status === 401) { accExpired(); accPaint(); accForm('in'); return; }
  closeSheet(); toast(e.message === 'big' ? 'Данных слишком много для копии' : accSay(e));
}
function accChooseHtml(head) {
  const empty = accEmpty();
  return `<div class="alert"><div class="alert-emoji">${ico('download')}</div>
    <div class="alert-title">${acc.need === 'conflict' ? 'Данные менялись в двух местах' : 'На сервере есть копия'}</div>
    <div class="alert-text">Последняя копия сохранена: <b>${fmtStamp(head.at)}</b>. ${empty
      ? 'В этом приложении пока пусто, поэтому лучше вернуть копию.'
      : 'На этом телефоне тоже есть данные. Выберите, какие оставить. Вторые не пропадут: они появятся в «Прошлых копиях».'}</div>
    <button class="btn primary" data-action="acc-take">Вернуть копию с сервера</button>
    <button class="btn plain" data-action="acc-mine">Оставить данные телефона</button>
    <button class="btn plain" data-action="close-sheet">Решить позже</button></div>`;
}
// отложить нынешние данные телефона на сервер, чтобы их можно было вернуть
async function accKeepLocal() {
  const text = accText();
  if (!accEmpty()) await accPost('/acc/keep', { token: acc.token, data: await accPack(text) });
  return text;
}
async function accTake() {
  if (!acc || accBusy) { toast('Подождите пару секунд'); return; }
  const me = acc; accBusy = true;
  try {
    const got = await accPost('/acc/get', { token: me.token });
    const d = await accUnpack(got.data);
    const text = await accKeepLocal();
    if (acc !== me) return;
    if (accText() !== text) { toast('Данные только что изменились. Повторите'); return; }
    await accApply(d, got);
    closeSheet(); accErr = ''; toast('Данные восстановлены');
  } catch (e) { accFail(e); } finally { accBusy = false; accPaint(); }
}
async function accMine() {
  if (!acc || accBusy) { toast('Подождите пару секунд'); return; }
  accBusy = true;
  try {
    const text = accText();
    await accPut(ui.accHead.rev, text, await accHash(text), true);
    closeSheet(); accErr = ''; toast('Данные телефона сохранены');
  } catch (e) {
    if (e.status === 409) { toast('Копия на сервере изменилась. Выберите ещё раз'); accBusy = false; accChoose(); return; }
    accFail(e);
  } finally { accBusy = false; accPaint(); if (acc && acc.dirty) accTouch(); }
}

/* ----- Прошлые копии ----- */
async function accHistory() {
  if (!acc) return;
  if (acc.need) { accChoose(); return; }
  openSheet('<div class="alert"><div class="alert-text">Загружаю список…</div></div>');
  try {
    const { list } = await accPost('/acc/list', { token: acc.token });
    const day = (k) => { const [y, m, d] = k.slice(2).split('-').map(Number); return `${d} ${MONTHS[m - 1]}${y === new Date().getFullYear() ? '' : ' ' + y}`; };
    openSheet(`<div class="sheet-head"><span></span><div class="sheet-title">Прошлые копии</div><button class="link strong" data-action="close-sheet">Готово</button></div>
      <div class="group" style="margin-top:8px">${list.map((s) => `<button class="set-row" data-action="acc-snap" data-k="${esc(s.k)}" data-name="${esc(s.k[0] === 'd' ? day(s.k) : fmtStamp(s.at))}">
        <span class="lbl">${esc(s.k[0] === 'd' ? day(s.k) : 'Перед заменой')}</span><span class="val">${esc(s.k[0] === 'd' ? 'в ' + fmtStamp(s.at).split(', ')[1] : fmtStamp(s.at))}</span><span class="chev">›</span></button>`).join('')
        || '<div class="empty">Копий пока нет</div>'}</div>
      <div class="hint">Хранятся копии за 30 последних дней, когда были изменения, и до 20 копий, сделанных перед заменой данных.</div>`);
  } catch (e) { accFail(e); }
}
async function accRestore(k) {
  if (!acc || acc.need || accBusy) { toast('Подождите пару секунд'); return; }
  const me = acc; accBusy = true;
  try {
    const got = await accPost('/acc/snap', { token: me.token, k });
    const d = await accUnpack(got.data);
    const text = await accKeepLocal();
    if (acc !== me) return;
    if (accText() !== text) { toast('Данные только что изменились. Повторите'); return; }
    replaceState(d); me.keepNext = true; accStore(); save(); render(); toast('Копия восстановлена');
  } catch (e) { accFail(e); } finally { accBusy = false; accPaint(); }
}

/* ----- Создание, вход, новый пароль ----- */
// mode: new — создать, code — показать код восстановления, in — войти, reset — забыли пароль
function accForm(mode) {
  if (mode === 'new' && ui.accPend && ui.accPend.tried) mode = 'code';
  if (mode === 'new') ui.accPend = null;
  ui.accMode = mode;
  openSheet(accFormHtml(mode));
}
function accFormHtml(mode) {
  const head = (t) => `<div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button><div class="sheet-title">${t}</div><span style="width:70px"></span></div>`;
  if (mode === 'code') return `${head('Код восстановления')}
    <div class="acc-code" id="acc-code">${ui.accPend.code}</div>
    <button class="btn plain" data-action="acc-copy">Скопировать код</button>
    <div class="hint">Этот код показывается только сейчас. Сохраните его в приложении «Пароли» или запишите на бумаге. Он поможет, если забудете пароль.</div>
    <div class="hint"><b>Если потерять и пароль, и код, копию с сервера не сможет открыть никто.</b></div>
    <div class="acc-err" id="acc-err" role="alert"></div>
    <button class="btn primary" id="acc-go" data-action="acc-create">Код сохранён, создать</button>`;
  const field = (id, label, type, auto, val = '') => `<label class="acc-f"><span>${label}</span><input id="${id}" name="${id}" type="${type}" autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(val)}" required></label>`;
  const login = field('a-login', 'Логин', 'text', 'username', acc ? acc.login : '');
  const np = `${field('a-pw', mode === 'new' ? 'Пароль' : 'Новый пароль', 'password', 'new-password')}${field('a-pw2', 'Пароль ещё раз', 'password', 'new-password')}`;
  const T = { new: ['Новая учётная запись', 'Дальше'], in: ['Вход', 'Войти'], reset: ['Новый пароль', 'Сменить пароль и войти'] }[mode];
  return `${head(T[0])}
    <form id="acc-form" novalidate>
      ${login}
      ${mode === 'new' ? np : mode === 'in' ? field('a-pw', 'Пароль', 'password', 'current-password') : field('a-code', 'Код восстановления', 'text', 'off') + np}
      <div class="acc-err" id="acc-err" role="alert"></div>
      <button class="btn primary" id="acc-go" type="submit">${T[1]}</button>
    </form>
    ${mode === 'in' ? '<button class="btn plain" data-action="acc-form" data-v="reset">Забыли пароль?</button>' : ''}
    <div class="hint">${mode === 'new' ? 'Пароль — от 6 знаков, можно только цифры. Почта и телефон не нужны.'
      : mode === 'reset' ? 'Пароль — от 6 знаков, можно только цифры. После смены пароля на других устройствах нужно будет войти заново.' : 'Данные расшифруются только на этом телефоне.'}</div>`;
}
function accMsg(text, busy) {
  const e = $('#acc-err'), b = $('#acc-go');
  if (e) e.textContent = text || '';
  if (b) { b.disabled = !!busy; if (busy) { b.dataset.t = b.dataset.t || b.textContent; b.textContent = busy; } else if (b.dataset.t) { b.textContent = b.dataset.t; delete b.dataset.t; } }
}
function accBadPw(pw, pw2) {
  if (pw.length < 6) return 'Пароль слишком короткий: нужно не меньше 6 знаков';
  return pw !== pw2 ? 'Пароли не совпадают' : '';
}
async function accPwPart(pw, key) {
  const salt = toB64u(crypto.getRandomValues(new Uint8Array(16)));
  const k = await pwKeys(pw, salt, ACC_ITER);
  return { salt, iter: ACC_ITER, auth: k.auth, wrapPw: await seal(k.kek, key, 'ezh|wrap|pw') };
}
async function accSubmit() {
  const val = (id) => ($('#' + id) || {}).value || '', mode = ui.accMode;
  const login = val('a-login').trim().toLowerCase(), pw = val('a-pw');
  if (ui.accWork) return;
  if (!/^[a-zа-яё0-9][a-zа-яё0-9._@-]{2,39}$/.test(login)) { accMsg('Логин: от 3 до 40 букв или цифр, без пробелов'); return; }
  const bad = mode === 'in' ? (pw ? '' : 'Введите пароль') : accBadPw(pw, val('a-pw2'));
  if (bad) { accMsg(bad); return; }
  if (mode === 'reset' && normCode(val('a-code')).length !== 32) { accMsg('В коде восстановления должно быть 32 знака'); return; }
  const code = val('a-code');
  ui.accWork = true; accMsg('', 'Подождите…');
  try {
    if (mode === 'new') {
      if (!(await accPost('/acc/status', {})).open) throw new Error('closed');
      const key = crypto.getRandomValues(new Uint8Array(32)), rc = newCode(), ck = await codeKeys(rc);
      const body = { login, ...(await accPwPart(pw, key)), rcAuth: ck.auth, wrapRc: await seal(ck.kek, key, 'ezh|wrap|rc') };
      ui.accPend = { body, code: rc, key: toB64u(key), tried: false };
      if ($('#acc-form')) { ui.accMode = 'code'; openSheet(accFormHtml('code')); }
      return;
    }
    let r, key;
    if (mode === 'in') {
      const s = await accPost('/acc/salt', { login });
      if (!(s.iter >= 300000)) throw new Error('server');
      const k = await pwKeys(pw, s.salt, s.iter);
      r = await accPost('/acc/login', { login, auth: k.auth });
      key = await unseal(k.kek, r.wrapPw, 'ezh|wrap|pw');
      if (!$('#acc-form')) return; // окно закрыли, не дождавшись входа
    } else {
      const ck = await codeKeys(code);
      const w = await accPost('/acc/recover', { login, rcAuth: ck.auth });
      key = await unseal(ck.kek, w.wrapRc, 'ezh|wrap|rc');
      r = await accPost('/acc/reset', { login, rcAuth: ck.auth, ...(await accPwPart(pw, key)) });
    }
    accMsg(''); accEnter(login, toB64u(key), r);
  } catch (e) {
    accMsg(mode === 'reset' && e.message === 'wrong' ? 'Неверный логин или код восстановления' : accSay(e));
  } finally { ui.accWork = false; if ($('#acc-go') && $('#acc-go').disabled) accMsg(($('#acc-err') || {}).textContent); }
}
async function accCreate() {
  const p = ui.accPend;
  if (!p || ui.accWork) return;
  ui.accWork = true; p.tried = true; accMsg('', 'Создаю…');
  try {
    const r = await accPost('/acc/register', p.body);
    ui.accPend = null;
    accEnter(p.body.login, p.key, r);
  } catch (e) {
    // точный отказ — код уже не пригодится; обрыв связи — повторяем с тем же кодом
    if (e.message === 'closed') { ui.accPend = null; accMsg(accSay(e)); } else accMsg(e.message === 'net' ? 'Нет связи. Код не меняется: нажмите ещё раз, когда появится интернет' : accSay(e));
  } finally { ui.accWork = false; if ($('#acc-go') && $('#acc-go').disabled) accMsg(($('#acc-err') || {}).textContent); }
}
function accEnter(login, key, r) {
  // вход заново в ту же учётную запись: помним, какую копию уже видели
  const same = acc && acc.login === login && acc.key === key;
  acc = same ? { ...acc, token: r.token, need: acc.need === 'login' ? acc.prev || '' : acc.need, prev: '' }
    : { login, key, token: r.token, rev: 0, at: 0, sent: '', ops: [], dirty: true, dirtyAt: Date.now(), keepNext: false, need: r.rev > 0 ? 'choose' : '' };
  accErr = ''; accStore(); accPaint();
  if (acc.need) accChoose(); else { closeSheet(); toast('Вы вошли'); accSync(); }
}
function accLogout() {
  const unsaved = acc.dirty || acc.need;
  confirmSheet({ emoji: 'person', title: 'Выйти из учётной записи?', text: `Данные останутся на телефоне, но перестанут сохраняться на сервер.${unsaved ? ' Последние изменения ещё не сохранены на сервере!' : ''}`, ok: 'Выйти', danger: true }, () => {
    if (!acc) return;
    const token = acc.token;
    acc = null; accErr = ''; clearTimeout(accTimer); accStore(); accPaint();
    accPost('/acc/logout', { token }).catch(() => {});
    toast('Вы вышли');
  });
}

/* ----- Что показываем ----- */
function accState() {
  if (acc.need === 'login') return ['warn', 'Нужно войти снова. Изменения не сохраняются на сервер'];
  if (acc.need) return ['warn', 'Выберите, какие данные оставить. Пока изменения не сохраняются на сервер'];
  if (accErr === 'big') return ['warn', 'Данных слишком много для сервера. Сохраните копию вручную'];
  if (accErr === 'store') return ['warn', 'В телефоне не хватает места. Освободите место'];
  if (accErr === 'server') return ['warn', 'Сервер не принял копию. Попробую ещё раз'];
  if (accErr === 'net' && acc.dirty) return ['warn', 'Нет связи. Сохраню, когда появится интернет'];
  if (accBusy || acc.dirty) return ['', 'Сохраняю…'];
  return acc.at ? ['ok', 'Сохранено ' + fmtStamp(acc.at).replace(', ', ' в ')] : ['', 'Копии пока нет'];
}
function accBoxHtml() {
  if (!acc) return `<div class="group">
      <button class="set-row accent" data-action="acc-form" data-v="new"><span class="ic">${ico('person')}</span><span class="lbl">Создать учётную запись</span><span class="chev">›</span></button>
      <button class="set-row" data-action="acc-form" data-v="in"><span class="ic">${ico('download')}</span><span class="lbl">Войти</span><span class="chev">›</span></button>
    </div>
    <div class="hint">Данные будут сами сохраняться на сервер в зашифрованном виде. Если удалите иконку или смените телефон, войдите — и вернёте сохранённую копию.</div>`;
  const [cls, text] = accState();
  return `<div class="group">
      <div class="set-row"><span class="ic">${ico('person')}</span><span class="lbl">${esc(acc.login)}</span></div>
      ${acc.need ? `<button class="set-row accent" data-action="acc-fix"><span class="ic">${ico('warn')}</span><span class="lbl">${acc.need === 'login' ? 'Войти снова' : 'Выбрать данные'}</span><span class="chev">›</span></button>`
        : `<button class="set-row" data-action="acc-now"><span class="ic">${ico('send')}</span><span class="lbl">Сохранить сейчас</span></button>`}
      ${acc.need ? '' : `<button class="set-row" data-action="acc-history"><span class="ic">${ico('clock')}</span><span class="lbl">Прошлые копии</span><span class="chev">›</span></button>`}
      <button class="set-row" data-action="acc-logout"><span class="ic">${ico('phoneoff')}</span><span class="lbl">Выйти</span></button>
    </div>
    <div class="hint push-status"><span class="dot ${cls}"></span><span>${esc(text)}</span></div>`;
}
// Предупреждение на «Сегодня»: нужно решение или давно не получается сохранить
function accBannerHtml() {
  if (!acc || !(acc.need || (acc.dirty && accErr && Date.now() - (acc.dirtyAt || 0) > 86400000))) return '';
  return `<button class="card banner warn-card acc-banner" data-action="acc-fix"><span class="b-ico">${ico('warn')}</span><span style="flex:1"><b>${acc.need ? 'Данные не сохраняются на сервер' : 'Копия давно не обновлялась'}</b>
    <span class="row-sub">${esc(accState()[1])}</span></span><span class="chev">›</span></button>`;
}
function accPaint() {
  const a = $('#acc-box'), b = $('#acc-slot'), h = $('#hello-t');
  if (h) h.innerHTML = helloHtml();
  if (a) a.innerHTML = accBoxHtml();
  if (b) b.innerHTML = accBannerHtml();
}
document.addEventListener('submit', (ev) => { if (ev.target.id === 'acc-form') { ev.preventDefault(); accSubmit(); } });

/* =========================================================
   КОПИЯ ДАННЫХ
   ========================================================= */
async function exportData() {
  const name = `ezhednevnik-${todayKey()}.json`;
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
  try {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Копия Ежедневника' });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try { data = JSON.parse(reader.result); } catch (e) { toast('Это не файл копии Ежедневника'); return; }
    if (!data || !Array.isArray(data.habits) || !data.log) { toast('Это не файл копии Ежедневника'); return; }
    confirmSheet({ emoji: 'download', title: 'Загрузить копию?', text: 'Текущие данные в приложении заменятся данными из файла.', ok: 'Загрузить' }, () => {
      replaceState(data); if (acc) { acc.keepNext = true; accStore(); }
      save(); render(); toast('Копия загружена');
    });
  };
  reader.readAsText(file);
}

/* =========================================================
   НАЖАТИЯ
   ========================================================= */
/* Свайп влево по делу или цели: справа выезжает красная кнопка «Удалить».
   Протянуть до конца — сразу спросить об удалении. Отпустить на полпути — строка вернётся. */
(function swipeToDelete() {
  const OPEN = 96;
  let st = null, opened = null, block = 0;
  const setX = (w, x) => {
    const r = w.lastElementChild;
    r.style.transform = x ? `translateX(${x}px)` : '';
    w.style.setProperty('--sw', Math.max(0, -x - 8) + 'px');
  };
  const close = (w) => { if (!w) return; w.classList.remove('open'); setX(w, 0); if (opened === w) opened = null; };
  document.addEventListener('touchstart', (e) => {
    const w = e.target.closest('.sw');
    if (opened && opened !== w) { close(opened); block = Date.now(); }
    if (!w || !w.querySelector('.sw-del') || e.target.closest('.sw-del')) { st = null; return; }
    const t = e.touches[0];
    st = { w, x0: t.clientX, y0: t.clientY, base: w.classList.contains('open') ? -OPEN : 0, dx: 0, mode: null };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!st) return;
    const t = e.touches[0], dx = t.clientX - st.x0, dy = t.clientY - st.y0;
    if (!st.mode) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      st.mode = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'h' : 'v';
      if (st.mode === 'h') st.w.classList.add('drag');
    }
    if (st.mode !== 'h') return;
    e.preventDefault();
    st.dx = Math.min(0, st.base + dx);
    setX(st.w, st.dx);
  }, { passive: false });
  document.addEventListener('touchend', () => {
    if (!st || st.mode !== 'h') { st = null; return; }
    const w = st.w, x = st.dx;
    w.classList.remove('drag'); block = Date.now();
    if (-x > w.offsetWidth * 0.6) { close(w); w.querySelector('.sw-del').click(); }
    else if (-x > 50) { w.classList.add('open'); setX(w, -OPEN); opened = w; }
    else close(w);
    st = null;
  });
  // сразу после свайпа нажатие на строку не открывает её
  document.addEventListener('click', (e) => {
    if (Date.now() - block < 350 && !e.target.closest('.sw-del')) { e.stopPropagation(); e.preventDefault(); }
  }, true);
})();

/* Удержали плитку полсекунды — она приподнимается.
   Повели пальцем — плитка едет за ним, остальные расступаются; отпустили — порядок сохраняется.
   Отпустили, не двигая, — открывается настройка. До подъёма движение пальца — обычная прокрутка. */
(function holdTile() {
  const HOLD = 500, SLOP = 10, START = 6;
  let timer = null, tile = null, x0 = 0, y0 = 0, block = 0;
  let drag = null; // { tiles, slots, from, to, moved }
  const clear = () => { clearTimeout(timer); timer = null; if (tile) tile.classList.remove('press'); };
  const shift = (el, a, b, extra = '') => { el.style.transform = `translate(${b.x - a.x}px,${b.y - a.y}px)${extra}`; };
  // вернуть плитки на места без изменений
  const reset = () => {
    clear();
    if (drag) { drag.tiles.forEach((t) => { t.style.transform = ''; t.classList.remove('lift'); }); drag.box.classList.remove('sorting'); }
    drag = null; tile = null;
  };
  const lift = () => {
    clear();
    if (!tile || !tile.isConnected) { tile = null; return; }
    const box = tile.parentElement, tiles = [...box.querySelectorAll('.pt')], from = tiles.indexOf(tile);
    const slots = tiles.map((t) => ({ x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight }));
    drag = { box, tiles, slots, from, to: from, moved: false };
    box.classList.add('sorting'); tile.classList.add('lift');
    tile.style.transform = 'scale(1.08)';
  };
  const move = (dx, dy) => {
    const { tiles, slots, from } = drag, me = slots[from];
    tile.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`;
    // ближайшее место к середине плитки
    const cx = me.x + dx + me.w / 2, cy = me.y + dy + me.h / 2;
    let to = drag.to, best = Infinity;
    slots.forEach((q, n) => { const r = Math.hypot(q.x + q.w / 2 - cx, q.y + q.h / 2 - cy); if (r < best) { best = r; to = n; } });
    if (to === drag.to) return;
    drag.to = to;
    const order = tiles.map((t, n) => n).filter((n) => n !== from);
    order.splice(to, 0, from);
    order.forEach((n, place) => { if (n !== from) shift(tiles[n], slots[n], slots[place]); });
    drag.order = order;
  };
  const drop = () => {
    const { tiles, slots, from, to, order } = drag, el = tile, ids = order && to !== from ? order.map((n) => tiles[n].dataset.v) : null;
    el.classList.remove('lift'); // плитка плавно встаёт на место
    shift(el, slots[from], slots[to]);
    const box = drag.box;
    if (ids) { // порядок сохраняем сразу, а экран перерисовываем, когда плитка встанет
      S.parts.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      save();
    }
    drag = null; tile = null;
    setTimeout(() => {
      if (!box.isConnected || drag) return;
      if (ids) render(); else { el.style.transform = ''; box.classList.remove('sorting'); }
    }, 220);
  };
  document.addEventListener('touchstart', (e) => {
    reset();
    const el = e.target.closest('.pt');
    if (!el || e.touches.length > 1) return;
    if (el.parentElement.classList.contains('sorting')) { render(); return; } // прошлая плитка ещё встаёт на место
    tile = el; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    el.classList.add('press');
    timer = setTimeout(lift, HOLD);
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!tile) return;
    const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
    if (!drag) { if (Math.hypot(dx, dy) > SLOP) { clear(); tile = null; } return; }
    if (e.cancelable) e.preventDefault(); // экран не прокручивается, пока держим плитку
    if (!tile.isConnected) { reset(); return; }
    if (!drag.moved && Math.hypot(dx, dy) < START) return;
    drag.moved = true;
    move(dx, dy);
  }, { passive: false });
  document.addEventListener('touchend', (e) => {
    clear();
    if (!drag) { tile = null; return; }
    if (e.cancelable) e.preventDefault(); // это не обычное нажатие
    block = Date.now();
    if (!tile.isConnected) { reset(); return; }
    if (drag.moved) { drop(); return; }
    const id = tile.dataset.v;
    reset();
    openPartMenu(id);
  }, { passive: false });
  document.addEventListener('touchcancel', reset);
  // на компьютере — правая кнопка мыши
  document.addEventListener('contextmenu', (e) => {
    const el = e.target.closest('.pt');
    if (!el && !drag) return;
    e.preventDefault();
    if (el && !drag && !tile) openPartMenu(el.dataset.v);
  });
  document.addEventListener('click', (e) => {
    if (drag && !tile.isConnected) reset(); // экран обновился, пока держали плитку
    if ((drag || Date.now() - block < 350) && e.isTrusted) { e.stopPropagation(); e.preventDefault(); }
  }, true);
})();

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const a = el.dataset.action, id = el.dataset.id;
  const h = id ? findHabit(id) : null;
  const lv = levelInfo().i;
  const k = ui.day;

  switch (a) {
    /* навигация */
    case 'tab': ui.tab = el.dataset.tab; if (ui.tab === 'progress') ui.tab = 'goals';
      if (ui.tab === 'bp') { ui.tab = 'health'; ui.healthView = 'bp'; } else if (ui.tab === 'health') ui.healthView = 'main'; if (ui.tab === 'today') { ui.day = todayKey(); ui.part = null; } ui.spPicking = false; ui.sportView = 'main'; showPage(); break;
    case 'pick-day': ui.day = el.dataset.day; ui.part = null; closeSheet(); render(); break;
    case 'part-pick': ui.part = el.dataset.v; render(); break;
    case 'pt-add': openHabitEditor(null, ui.pm); break;
    case 'pt-rename': openPartForm('name'); break;
    case 'pt-time': openPartForm('time'); break;
    case 'pt-new': openPartForm('new'); break;
    case 'pt-timed': syncPartForm(); ui.pe.timed = !ui.pe.timed; updateSheet(partFormHtml()); break;
    case 'pt-save': savePartForm(); break;
    case 'pt-move': {
      const i = S.parts.findIndex((x) => x.id === ui.pm), j = i + Number(el.dataset.dir);
      if (i < 0 || j < 0 || j >= S.parts.length) break;
      [S.parts[i], S.parts[j]] = [S.parts[j], S.parts[i]];
      commit(); updateSheet(partMenuHtml()); break;
    }
    case 'pt-all': {
      const p = findPart(ui.pm), list = partChecks(ui.pm, k); if (!p || !list.length) break;
      confirmSheet({ emoji: 'checkcircle', title: `Отметить ${nDel(list.length)}?`,
        text: `«${esc(partFull(p))}», ${fmtDayFull(k)}. За дела: +${fmtNum(list.reduce((x, y) => x + y.points, 0))} ★. Счётчики и таймеры не изменятся.`, ok: 'Отметить' }, () => {
        list.forEach((x) => markDone(x, k, true)); commit(lv); toast(`Отмечено: ${nDel(list.length)}`);
      });
      break;
    }
    case 'pt-del': {
      const p = findPart(ui.pm); if (!p) break;
      const n = activeHabits().filter((x) => x.part === p.id).length;
      if (!n) { deletePart(p.id); break; }
      openSheet(`<div class="sheet-title big" style="text-align:center">Куда перенести ${nDel(n)}?</div>
        <div class="hint" style="text-align:center">Дела из плитки «${esc(p.name)}» не удалятся.</div>
        <div class="menu-list">${S.parts.filter((x) => x.id !== p.id).map((x) => `<button class="menu-item" data-action="pt-del-to" data-v="${x.id}">${esc(partFull(x))}</button>`).join('')}</div>
        <button class="btn plain" data-action="close-sheet">Отмена</button>`);
      break;
    }
    case 'pt-del-to': deletePart(ui.pm, el.dataset.v); break;
    case 'day-open': ui.cal = ui.day.slice(0, 8) + '01'; openSheet(dayPickHtml()); break;
    case 'cal-month': {
      const m = parseKey(ui.cal);
      ui.cal = dkey(new Date(m.getFullYear(), m.getMonth() + Number(el.dataset.dir), 1));
      updateSheet(dayPickHtml()); break;
    }
    case 'go-today': ui.day = todayKey(); ui.part = null; render(); break;
    case 'week': {
      const d = addDays(ui.day, 7 * Number(el.dataset.dir));
      ui.day = d > todayKey() ? todayKey() : d; render(); break;
    }
    case 'install-hide': S.settings.hideInstall = true; save(); render(); break;

    /* отметки */
    case 'toggle': if (h) { markDone(h, k, !isDone(h, k)); commit(lv); } break;
    case 'inc': if (h) { changeCount(h, k, 1); if (!isDone(h, k)) toast(`${h.emoji} ${(entry(k, h.id) || {}).v || 0} из ${h.target}`); commit(lv); } break;
    case 'timer': if (h) openTimer(h); break;
    case 'unskip': if (h) { setSkip(h, k, null); commit(lv); if ($('#sheet-root.open')) updateSheet(habitMenuHtml(h)); } break;

    /* меню дела */
    case 'habit-menu': if (h) openSheet(habitMenuHtml(h)); break;
    case 'menu-done': if (h) { markDone(h, k, true); commit(lv); closeSheet(); } break;
    case 'menu-delete': if (h) {
      confirmSheet({ emoji: 'trash', title: `Удалить «${esc(h.name)}»?`, text: 'Дело пропадёт из списка. Заработанные очки и история останутся.', ok: 'Удалить', danger: true }, () => {
        h.archived = true; commit(); toast('Дело удалено');
      });
    } break;
    case 'today-done-toggle': ui.showDone = !ui.showDone; render(); break;
    case 'part-toggle': { const c = S.settings.collapsed || (S.settings.collapsed = {}); c[el.dataset.v] = !c[el.dataset.v]; save(); render(); break; }
    case 'menu-undo': if (h) { markDone(h, k, false); commit(lv); updateSheet(habitMenuHtml(h)); } break;
    case 'menu-count': if (h) { changeCount(h, k, Number(el.dataset.d)); commit(lv); updateSheet(habitMenuHtml(h)); } break;
    case 'menu-skip': if (h) updateSheet(skipHtml(h)); break;
    case 'skip-reason': if (h) { setSkip(h, k, el.dataset.r); commit(lv); closeSheet(); toast('Пропуск записан'); } break;
    case 'skip-custom': if (h) {
      const r = ($('#f-skip') || {}).value || '';
      setSkip(h, k, r.trim() || 'Без причины'); commit(lv); closeSheet(); toast('Пропуск записан'); } break;

    /* редактор дела */
    case 'new-habit': openHabitEditor(null); break;
    case 'edit-habit': openHabitEditor(id); break;
    case 'seg': {
      syncHabitFields();
      const e = ui.edit, name = el.dataset.name, v = el.dataset.v;
      if (name === 'type' && e.type !== v) {
        e.type = v;
        e.target = v === 'count' ? 8 : v === 'timer' ? 300 : 1;
        if (v === 'count' && !e.unit) e.unit = 'раз';
      } else e[name] = v;
      updateSheet(habitEditorHtml()); break;
    }
    case 'pick-emoji': syncHabitFields(); ui.edit.emoji = el.dataset.e; updateSheet(habitEditorHtml()); break;
    case 'toggle-day': {
      syncHabitFields();
      const d = Number(el.dataset.d), days = ui.edit.days;
      ui.edit.days = days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort();
      updateSheet(habitEditorHtml()); break;
    }
    case 'days-preset': {
      syncHabitFields();
      ui.edit.days = { all: [1, 2, 3, 4, 5, 6, 7], work: [1, 2, 3, 4, 5], weekend: [6, 7] }[el.dataset.p];
      updateSheet(habitEditorHtml()); break;
    }
    case 'pts': syncHabitFields(); ui.edit.points = Math.max(0, Math.min(500, ui.edit.points + Number(el.dataset.d))); updateSheet(habitEditorHtml()); break;
    case 'save-habit': saveHabit(); break;
    case 'delete-habit': {
      const hid = ui.edit && ui.edit.id; if (!hid) break;
      const name = ui.edit.name;
      confirmSheet({ emoji: 'trash', title: `Удалить «${esc(name)}»?`, text: 'Дело пропадёт из списка. Заработанные очки и история останутся.', ok: 'Удалить', danger: true }, () => {
        findHabit(hid).archived = true; ui.edit = null; commit(); toast('Дело удалено');
      });
      break;
    }

    /* награды */
    case 'reward-new': openRewardEditor(null); break;
    case 'reward-edit': openRewardEditor(id); break;
    case 'pick-remoji': syncRewardFields(); ui.redit.emoji = el.dataset.e; updateSheet(rewardEditorHtml()); break;
    case 'reward-save': {
      syncRewardFields();
      const r = ui.redit; r.name = r.name.trim();
      if (!r.name) { toast('Напишите, что это за награда'); break; }
      if (r.id) Object.assign(S.rewards.find((x) => x.id === r.id), r);
      else S.rewards.push({ ...r, id: uid() });
      ui.redit = null; closeSheet(); commit(); toast('Сохранено'); break;
    }
    case 'reward-delete': {
      const rid = id || (ui.redit && ui.redit.id); // из строки по свайпу или из открытого окна
      const r = S.rewards.find((x) => x.id === rid); if (!r) break;
      confirmSheet({ emoji: 'trash', title: `Удалить «${esc(r.name)}»?`, text: 'Награда пропадёт из магазина. Очки и история покупок останутся.', ok: 'Удалить', danger: true }, () => {
        S.rewards = S.rewards.filter((x) => x.id !== rid); ui.redit = null; commit(); toast('Награда удалена');
      });
      break;
    }
    case 'led-more': ui.histN = (ui.histN || 40) + 40; render(); break;
    case 'led-del': {
      const l = S.ledger.find((x) => x.id === id); if (!l) break;
      const spend = l.kind === 'spend', after = balance() - l.amount, name = esc(noEmoji(l.note)), sum = fmtNum(Math.abs(l.amount));
      confirmSheet({ emoji: 'trash', title: spend ? `Удалить покупку «${name}»?` : `Удалить ${l.amount < 0 ? '−' : '+'}${sum} ★?`,
        text: `${spend ? `На счёт вернётся ★ ${sum}.` : `«${name}». Удалятся только очки, сама отметка или запись останется.`} На счету будет ★ ${fmtNum(after)}.${after < 0 ? ' Счёт уйдёт в минус: часть очков уже потрачена.' : ''}`,
        ok: 'Удалить', danger: true }, () => {
        S.ledger = S.ledger.filter((x) => x.id !== id); commit(); toast(spend ? 'Покупка удалена, очки вернулись' : 'Начисление удалено');
      });
      break;
    }
    case 'reward-get': {
      const r = S.rewards.find((x) => x.id === id); if (!r) break;
      if (balance() < r.price) { toast('Пока не хватает очков'); break; }
      confirmSheet({ emoji: r.emoji, title: `Получить «${esc(r.name)}»?`, text: `С вашего счёта спишется ★ ${fmtNum(r.price)}. Останется ★ ${fmtNum(balance() - r.price)}.`, ok: `Получить за ★ ${fmtNum(r.price)}` }, () => {
        addLedger({ kind: 'spend', ref: 'spend|' + uid(), date: todayKey(), amount: -r.price, note: r.name });
        commit();
        celebrate(r.emoji, `«${r.name}» — ваше!`, 'Вы это честно заработали. Наслаждайтесь!');
      });
      break;
    }

    /* настройки */
    case 'theme': S.settings.theme = el.dataset.v; save(); render(); break;
    case 'accent': S.settings.accent = el.dataset.v; save(); render(); break;
    case 'skin': S.settings.skin = el.dataset.v; S.settings.accent = THEMES[el.dataset.v].accent; save(); render(); break;
    case 'acc-form': accForm(el.dataset.v); break;
    case 'acc-enter':
      if (acc) { accForm('in'); break; } // вход закончился — сразу просим пароль
      openSheet(`<div class="alert"><div class="alert-emoji">${ico('person')}</div><div class="alert-title">Вы не авторизованы</div>
        <div class="alert-text">После входа данные будут сами сохраняться на сервер, и вы не потеряете их, если удалите приложение или смените телефон.</div>
        <button class="btn primary" data-action="acc-form" data-v="in">Войти</button>
        <button class="btn plain" data-action="acc-form" data-v="new">Создать учётную запись</button>
        <button class="btn plain" data-action="close-sheet">Не сейчас</button></div>`);
      break;
    case 'acc-create': accCreate(); break;
    case 'acc-copy': navigator.clipboard.writeText($('#acc-code').textContent).then(() => toast('Код скопирован'), () => toast('Не получилось. Запишите код')); break;
    case 'acc-fix': if (acc && acc.need) accChoose(); else accSync(); break;
    case 'acc-now': accSync(); break;
    case 'acc-take': accTake(); break;
    case 'acc-mine':
      if (!accEmpty()) { accMine(); break; }
      confirmSheet({ emoji: 'warn', title: 'Оставить пустые данные?', text: 'В этом приложении пока пусто. Прежняя копия уйдёт в «Прошлые копии», а последней станет пустая. Обычно это не нужно.', ok: 'Всё равно оставить', danger: true }, accMine);
      break;
    case 'acc-history': accHistory(); break;
    case 'acc-snap': {
      const k = el.dataset.k;
      confirmSheet({ emoji: 'clock', title: `Вернуть копию: ${esc(el.dataset.name)}?`, text: 'Данные станут такими, как в этой копии. Нынешние можно будет вернуть через «Прошлые копии».', ok: 'Вернуть' }, () => accRestore(k));
      break;
    }
    case 'acc-logout': accLogout(); break;
    case 'export': exportData(); break;
    case 'import': $('#import-file').click(); break;
    case 'prog-view': ui.progView = el.dataset.v; showPage(); break;
    case 'health-view': ui.tab = 'health'; ui.healthView = el.dataset.v; showPage(); break;
    case 'quick-add': openSheet(`<div class="sheet-head"><span style="width:60px"></span><div class="sheet-title">Добавить</div><button class="link" data-action="close-sheet" style="width:60px;text-align:right">Закрыть</button></div>
      <div class="qa-grid">
        <button class="qa" data-action="qa-go" data-v="new-habit"><span class="t-ic">${ico('plussquare')}</span>Новое дело</button>
        <button class="qa" data-action="qa-go" data-v="pt-new"><span class="t-ic">${ico('table')}</span>Новая плитка</button>
        <button class="qa" data-action="qa-go" data-v="bp-new"><span class="t-ic red">${ico('heartpulse')}</span>Давление</button>
        <button class="qa" data-action="qa-go" data-v="w-new"><span class="t-ic blue">${ico('scale')}</span>Вес</button>
        <button class="qa" data-action="qa-go" data-v="z5"><span class="t-ic">${ico('sun')}</span>Зарядка 5 мин</button>
      </div>`); break;
    case 'qa-go': {
      const v = el.dataset.v; closeSheet();
      setTimeout(() => { if (v === 'new-habit') openHabitEditor(null); else if (v === 'pt-new') openPartForm('new'); else if (v === 'bp-new') openBpEditor(null); else if (v === 'w-new') openWeightEditor(null); else startWorkout('z5'); }, 330);
      break;
    }
    case 'open-settings': ui.prevTab = ui.tab; ui.tab = 'settings'; showPage(); break;
    case 'close-settings': ui.tab = ui.prevTab || 'today'; showPage(); break;
    case 'sp-start': closeSheet(); startWorkout(el.dataset.p); break;
    case 'sp-change': ui.spPicking = true; render(); break;
    case 'sp-change-cancel': ui.spPicking = false; render(); break;
    case 'sp-prog': openSheet(progSheetHtml(el.dataset.p)); break;
    case 'sp-exlist': ui.sportView = 'ex'; showPage(); break;
    case 'sp-back': ui.sportView = 'main'; showPage(); break;
    case 'sp-group': ui.exFilter = el.dataset.v; render(); filterExSearch(); break;
    case 'sp-settings': openSheet(sportSettingsHtml()); break;
    case 'sp-journal': openSheet(journalHtml()); break;
    case 'sp-scroll-progs': { const t = $('#sp-progs'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
    case 'sp-choose': {
      const pid = el.dataset.p, slot = S.sport[findProg(pid).sec];
      if (slot.prog !== pid) { // прогресс прежней программы запоминаем: к ней можно вернуться
        const was = S.sport.was || (S.sport.was = {}), back = was[pid];
        if (slot.prog) was[slot.prog] = { done: slot.done, started: slot.started };
        slot.prog = pid; slot.done = back ? back.done : 0; slot.started = back ? back.started : todayKey();
      }
      ui.spPicking = false; ui.sportView = 'main'; closeSheet(); save(); showPage();
      toast('Программа выбрана'); break;
    }
    case 'sp-ex': mqStop('sheet'); openSheet(exSheetHtml(id, el.dataset.from)); mqShow('sheet', $('#mq-sheet'), id); break;
    case 'sp-plan': mqStop('sheet'); openSheet(planHtml(el.dataset.p)); break;
    case 'mq-play': mqPlay(el.dataset.slot); break;
    case 'wk-level': wkLevel(Number(el.dataset.d)); break;
    case 'sp-rday': {
      const d = Number(el.dataset.d), r = S.settings.sport.rDays;
      S.settings.sport.rDays = r.includes(d) ? r.filter((x) => x !== d) : [...r, d].sort();
      save(); render(); if ($('#sheet-root.open')) updateSheet(sportSettingsHtml()); break;
    }
    case 'wk-next': wkNext(); break;
    case 'wk-prev': wkPrev(); break;
    case 'wk-pause': wkPause(); break;
    case 'wk-plus': if (ui.wk) { ui.wk.total += 15000; if (ui.wk.running) ui.wk.endAt += 15000; else ui.wk.left += 15000; wkTick(); } break;
    case 'wk-close': {
      if (ui.wk) ui.wk.running && wkPause();
      confirmSheet({ emoji: 'flag', title: 'Закончить тренировку?', text: 'Незаконченная тренировка не попадёт в журнал. Можно продолжить с того же места.', ok: 'Закончить', danger: true }, wkCloseUi);
      break;
    }
    case 'w-new': openWeightEditor(null); break;
    case 'w-edit': openWeightEditor(id); break;
    case 'w-save': saveWeight(lv); break;
    case 'w-delete': {
      const wid = ui.wEdit && ui.wEdit.id; if (!wid) break;
      confirmSheet({ emoji: 'trash', title: 'Удалить запись веса?', text: 'Запись пропадёт, очки за неё спишутся.', ok: 'Удалить', danger: true }, () => {
        S.weight = S.weight.filter((x) => x.id !== wid); removeLedger('w|' + wid); ui.wEdit = null; commit(); toast('Запись удалена');
      });
      break;
    }
    case 'w-range': ui.wRange = Number(el.dataset.v); render(); break;
    case 'w-point': {
      const e = S.weight.find((x) => x.id === id); const tip = $('#w-tip');
      if (e && tip) tip.innerHTML = `<b>${fmtKg(e.kg)} кг</b> · ${fmtBpTime(e.ts)}`;
      break;
    }
    case 'w-rday': S.settings.weight.rDay = Number(el.dataset.d); save(); render(); break;
    case 'g-new': openGoalBuilder(null); break;
    case 'g-kind': syncGoalFields(); ui.gEdit.kind = el.dataset.v; if (el.dataset.v === 'streak' && !ui.gEdit.habitId && activeHabits()[0]) ui.gEdit.habitId = activeHabits()[0].id; updateSheet(goalEditorHtml()); break;
    case 'g-source': syncGoalFields(); ui.gEdit.source = el.dataset.v; updateSheet(goalEditorHtml()); break;
    case 'g-gallery': if ($('#sheet-root.open')) updateSheet(goalGalleryHtml()); else openSheet(goalGalleryHtml()); break;
    case 'g-tpl': openGoalBuilder(GOAL_TPL[Number(el.dataset.v)]); break;
    case 'gb-kind': syncGB(); ui.gb.kind = el.dataset.v; updateSheet(goalBuilderHtml()); break;
    case 'gb-source': syncGB(); ui.gb.source = el.dataset.v; updateSheet(goalBuilderHtml()); break;
    case 'gb-step-on': { syncGB(); const st = ui.gb.steps[Number(el.dataset.i)]; st.on = !st.on; updateSheet(goalBuilderHtml()); break; }
    case 'gb-step-del': syncGB(); ui.gb.steps.splice(Number(el.dataset.i), 1); updateSheet(goalBuilderHtml()); break;
    case 'gb-step-add': {
      syncGB(); ui.gb.steps.push({ name: '', on: true }); updateSheet(goalBuilderHtml());
      const ins = document.querySelectorAll('.gb-in'); if (ins.length) ins[ins.length - 1].focus();
      break;
    }
    case 'gb-dl': syncGB(); ui.gb.dl = Number(el.dataset.v); updateSheet(goalBuilderHtml()); break;
    case 'gb-main': syncGB(); ui.gb.main = !ui.gb.main; updateSheet(goalBuilderHtml()); break;
    case 'gb-pick': syncGB(); ui.gb.pick = !ui.gb.pick; updateSheet(goalBuilderHtml()); break;
    case 'gb-emoji': syncGB(); ui.gb.emoji = el.dataset.e; ui.gb.pick = false; updateSheet(goalBuilderHtml()); break;
    case 'gb-save': saveGoalBuilder(); break;
    case 'g-inc': case 'g-inc-n': {
      const g = findGoal(id); if (!g) break;
      const n = a === 'g-inc' ? Number(el.dataset.n || 1) : parseKg(($('#g-addn') || {}).value || '');
      if (!n || isNaN(n)) { toast('Введите число'); break; }
      const add = (v) => Math.max(0, Math.round(((v || 0) + n) * 100) / 100);
      if (g.kind === 'monthly') {
        const mk = todayKey().slice(0, 7), bm = g.byMonth || (g.byMonth = {});
        bm[mk] = add(bm[mk]);
        if (!bm[mk]) delete bm[mk];
      } else g.value = add(g.value);
      commit(lv);
      if (g.doneAt) closeSheet(); else if ($('#sheet-root.open')) updateSheet(goalViewHtml());
      if (!g.doneAt) toast(`${n > 0 ? '+' : ''}${fmtNum(n)} · ${goalProg(g).text}`);
      break;
    }
    case 'g-reset': {
      const g = findGoal(id); if (!g || g.doneAt) break;
      confirmSheet({ emoji: 'timer', title: 'Начать заново?', text: `Счёт цели «${esc(g.name)}» начнётся с нуля, с сегодняшнего дня. Очки не изменятся.`, ok: 'Начать заново' }, () => {
        g.since = todayKey(); commit(); toast('Счёт начат заново');
      });
      break;
    }
    case 'g-main': { const g = findGoal(id); if (!g) break; const on = !g.main; S.goals.forEach((x) => { x.main = false; }); g.main = on; commit(); updateSheet(goalViewHtml()); break; }
    case 'g-edit-main': syncGoalFields(); ui.gEdit.main = !ui.gEdit.main; updateSheet(goalEditorHtml()); break;
    case 'g-pick-main': {
      const list = S.goals.filter((x) => !x.doneAt);
      openSheet(`<div class="sheet-head"><span style="width:60px"></span><div class="sheet-title">Цель года</div><button class="link" data-action="close-sheet" style="width:60px;text-align:right">Закрыть</button></div>
        <div class="hint">Выберите главную цель — она будет крупно сверху.</div>
        <div class="gl-list" style="margin-top:8px">${list.map((x) => `<button class="gl-card pick" data-action="g-set-main" data-id="${x.id}"><div class="gl-top"><span class="t-ic">${glyph(x.emoji)}</span><span class="gl-name">${esc(x.name)}</span><span class="chev">›</span></div></button>`).join('')}</div>`);
      break;
    }
    case 'g-set-main': { S.goals.forEach((x) => { x.main = x.id === id; }); commit(); closeSheet(); toast('★ Цель года выбрана'); break; }
    case 'g-done-toggle': ui.showDoneGoals = !ui.showDoneGoals; render(); break;
    case 'g-open': openGoal(id); break;
    case 'g-edit': openGoalEditor(id); break;
    case 'g-emoji': syncGoalFields(); ui.gEdit.emoji = el.dataset.e; updateSheet(goalEditorHtml()); break;
    case 'g-save': saveGoal(); break;
    case 'g-del-id': {
      const g = findGoal(id); if (!g) break;
      confirmSheet({ emoji: 'trash', title: `Удалить «${esc(g.name)}»?`, text: 'Цель и её шаги пропадут. Заработанные очки останутся.', ok: 'Удалить', danger: true }, () => {
        S.goals = S.goals.filter((x) => x.id !== g.id); commit(); toast('Цель удалена');
      });
      break;
    }
    case 'g-delete': {
      const gid = ui.gEdit && ui.gEdit.id; if (!gid) break;
      const g = findGoal(gid);
      confirmSheet({ emoji: 'trash', title: `Удалить «${esc(g.name)}»?`, text: 'Цель и её шаги пропадут. Заработанные очки останутся.', ok: 'Удалить', danger: true }, () => {
        S.goals = S.goals.filter((x) => x.id !== gid); ui.gEdit = null; ui.gOpen = null; commit(); toast('Цель удалена');
      });
      break;
    }
    case 'g-step': { const g = findGoal(id); if (g) toggleStep(g, el.dataset.s, lv); break; }
    case 'g-step-add': {
      const g = findGoal(id), inp = $('#g-newstep'), name = inp ? inp.value.trim() : '';
      if (!g || !name) { toast('Напишите шаг'); break; }
      g.steps.push({ id: uid(), name: name.slice(0, 60), done: false });
      if (g.doneAt) { g.doneAt = null; removeLedger('goal|' + g.id); }
      commit(); updateSheet(goalViewHtml()); setTimeout(() => { const f = $('#g-newstep'); if (f) f.focus(); }, 50);
      break;
    }
    case 'g-step-del': {
      const g = findGoal(id); if (!g) break;
      g.steps = g.steps.filter((x) => x.id !== el.dataset.s);
      commit(); updateSheet(goalViewHtml()); break;
    }
    case 'bp-new': openBpEditor(null); break;
    case 'bp-edit': openBpEditor(id); break;
    case 'bp-save': saveBp(lv); break;
    case 'bp-delete': {
      // id есть у кнопки в строке (свайп); в окне измерения берём открытую запись
      const bid = id || (ui.bpEdit && ui.bpEdit.id), be = S.bp.find((x) => x.id === bid); if (!be) break;
      confirmSheet({ emoji: 'trash', title: `Удалить измерение ${be.sys}/${be.dia}?`, text: 'Запись пропадёт из дневника, очки за неё спишутся.', ok: 'Удалить', danger: true }, () => {
        S.bp = S.bp.filter((x) => x.id !== bid); removeLedger('bp|' + bid); ui.bpEdit = null; commit(); toast('Измерение удалено');
      });
      break;
    }
    case 'bp-range': ui.bpRange = Number(el.dataset.v); render(); break;
    case 'bp-point': {
      const e = S.bp.find((x) => x.id === id); const tip = $('#bp-tip');
      if (e && tip) tip.innerHTML = `<b>${e.sys}/${e.dia}</b>${e.pulse ? ' · пульс ' + e.pulse : ''} · ${fmtBpTime(e.ts)} · ${bpLevel(e.sys, e.dia).name}`;
      break;
    }
    case 'bp-pdf': bpPdf(); break;
    case 'bp-csv': bpCsv(); break;
    case 'push-on': pushEnable(); break;
    case 'push-off':
      confirmSheet({ emoji: 'bellslash', title: 'Выключить уведомления?', text: 'Напоминания и вечерняя сводка перестанут приходить. Включить снова можно в любой момент.', ok: 'Выключить', danger: true }, pushDisable);
      break;
    case 'push-test': pushTest(); break;
    case 'push-quiet': S.settings.push.quiet.on = !S.settings.push.quiet.on; save(); render(); break;
    case 'push-repeat': S.settings.push.repeat = Number(el.dataset.v); save(); render(); break;

    /* общее */
    case 'close-sheet': closeSheet(); break;
    case 'confirm-ok': { const cb = ui.confirmCb; ui.confirmCb = null; closeSheet(); if (cb) cb(); break; }
    case 'celebrate-close': $('#celebrate').classList.remove('show'); $('#celebrate').innerHTML = ''; break;

    /* таймер */
    case 'timer-toggle': timerToggle(); break;
    case 'timer-reset': timerReset(); break;
    case 'timer-close': closeTimer(); break;
    case 'timer-finish': finishTimer(); break;
  }
});

document.addEventListener('input', (ev) => { if (ev.target.id === 'ex-search') { ui.exQuery = ev.target.value; filterExSearch(); } });

document.addEventListener('change', (ev) => {
  if (ev.target.id === 's-name') { S.settings.name = ev.target.value.trim().slice(0, 20); save(); }
  if (ev.target.id === 'import-file' && ev.target.files[0]) { importData(ev.target.files[0]); ev.target.value = ''; }
  const pp = S.settings.push;
  if (ev.target.id === 'p-summary') { pp.summary = ev.target.value || ''; save(); }
  if (ev.target.id === 'w-goal') setWeightGoal(ev.target.value || '');
  if (ev.target.id === 'sp-rtime') { S.settings.sport.rTime = ev.target.value || ''; save(); render(); if ($('#sheet-root.open')) updateSheet(sportSettingsHtml()); }
  if (ev.target.id === 'w-rtime') { S.settings.weight.rTime = ev.target.value || ''; save(); render(); }
  if (ev.target.id === 'bp-remind') { S.settings.bp.remind = ev.target.value || ''; save(); render(); }
  if (ev.target.id === 'p-qfrom' && ev.target.value) { pp.quiet.from = ev.target.value; save(); }
  if (ev.target.id === 'p-qto' && ev.target.value) { pp.quiet.to = ev.target.value; save(); }
});

// Enter в поле названия = «Готово»
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter') return;
  if (ev.target.id === 'f-name') { ev.preventDefault(); saveHabit(); }
  if (ev.target.id === 'g-newstep') { ev.preventDefault(); const b = $('[data-action="g-step-add"]'); if (b) b.click(); }
  if (ev.target.id === 'g-name') { ev.preventDefault(); saveGoal(); }
  if (ev.target.id === 'w-kg') { ev.preventDefault(); $('[data-action="w-save"]').click(); }
  if (ev.target.id === 'w-goal') { ev.preventDefault(); ev.target.blur(); }
  if (ev.target.id === 'r-name' || ev.target.id === 'r-price') { ev.preventDefault(); $('[data-action="reward-save"]').click(); }
});

// Наступил новый день, пока приложение было открыто
function checkNewDay() {
  const t = todayKey();
  if (t !== ui.lastToday) {
    if (ui.day === ui.lastToday) { ui.day = t; ui.part = null; }
    ui.lastToday = t;
    commit();
  }
  if (ui.timer) timerTick();
  if (ui.wk) wkTick();
  if (acc && !acc.need && !document.hidden && (acc.dirty || accErr || Date.now() - accChecked > 300000)) accSync();
}
// сворачивают приложение — сразу отправляем несохранённое
document.addEventListener('visibilitychange', () => { if (document.hidden && acc && acc.dirty) accSync(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkNewDay(); if (ui.part && ui.day === todayKey() && ui.partClock !== partNow()) { ui.part = null; if (ui.tab === 'today') render(); } pushSync(); checkUpdate(); if (ui.wk) keepAwake(true); } });
window.addEventListener('online', () => { pushSync(); accSync(); });
setInterval(checkNewDay, 60000);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ---------- Без увеличения экрана ----------
   Айфон иногда игнорирует запрет в настройках страницы, поэтому дополнительно
   гасим жест «щипок» двумя пальцами. Прокрутка и поворот манекена работают. */
['gesturestart', 'gesturechange'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

/* ---------- Запуск ---------- */
accLoad();
load();
{ const n = S.ledger.length; checkGoals(); if (S.ledger.length !== n) save(); }
render();
accSync();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
/* ---------- Обновление приложения ----------
   При каждом открытии проверяем, нет ли новой версии на GitHub.
   Если есть — она ставится и страница перезагружается сама
   (но не посреди тренировки или открытой панели — тогда в следующий раз). */
let swReg = null;
function checkUpdate() { if (swReg) swReg.update().catch(() => {}); }
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    if (ui.wk || ui.timer || $('#sheet-root.open')) return;
    reloading = true;
    location.reload();
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then((reg) => { swReg = reg; pushSync(); })
    .catch(() => {}));
}
