'use strict';
/* =========================================================
   Качалка — часть 1: ежедневные дела, очки, награды, настройки.
   Все данные хранятся только в этом телефоне (localStorage).
   ========================================================= */

const STORE_KEY = 'kachalka.v1';
const DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const WEEKDAYS = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const PARTS = [
  { id: 'morning', name: 'Утро', short: 'Утро', icon: '🌅' },
  { id: 'day', name: 'День', short: 'День', icon: '☀️' },
  { id: 'evening', name: 'Вечер', short: 'Вечер', icon: '🌙' },
  { id: 'any', name: 'В течение дня', short: 'Любое', icon: '🕒' },
];
const ACCENTS = {
  orange: '#FF9500', pink: '#FF2D55', red: '#FF3B30', green: '#34C759',
  teal: '#30B0C7', blue: '#007AFF', indigo: '#5856D6', purple: '#AF52DE',
};
const LEVELS = [
  { name: 'Новичок', min: 0 }, { name: 'Любитель', min: 200 }, { name: 'Боец', min: 600 },
  { name: 'Атлет', min: 1500 }, { name: 'Чемпион', min: 3000 }, { name: 'Легенда', min: 6000 },
  { name: 'Титан', min: 10000 },
];
const STREAK_STEP = 7;     // каждые 7 дней серии…
const STREAK_BONUS = 50;   // …дают бонус
const EMOJIS = ['🪥', '💊', '💧', '🍎', '🍌', '🥦', '🥗', '🥛', '🍵', '🐟', '🤸', '🏃', '🚶', '💪', '🏋️', '🧘',
  '🚴', '🏊', '👟', '🛌', '😴', '📖', '🧠', '📝', '🩺', '🫀', '🧴', '🚿', '☀️', '🌙', '🎯', '⭐️',
  '🙏', '🚭', '🍬', '📵', '🌿', '🧹', '🐕', '❤️'];
const REWARD_EMOJIS = ['🍕', '🍔', '🍣', '🍰', '🍦', '☕️', '🎮', '🎬', '🎧', '📱', '📚', '👟', '🛍️', '🎁', '💆',
  '🎣', '🚗', '✈️', '🏖️', '🎟️', '🧸', '⌚️', '🍷', '🎳'];
const SKIP_REASONS = ['Болею', 'Нет возможности', 'Выходной', 'В дороге'];

// Сервер уведомлений (Cloudflare Worker) и его открытый ключ
const PUSH_SERVER = 'https://kachalka-push.kachalka-push.workers.dev';
const VAPID_PUBLIC = 'BDLE6K5dQj_NFQlCJH4bvjAVGj8zwN5pZ5CTU9yGAtN_wBQWd-IASq7SPfOUvDaz7V3ZX2aUxGO83icvndFDd6w';
const PUSH_SENT_KEY = 'kachalka.pushSent';

const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 12.5l4 4 9-9.5"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.5v15a1 1 0 001.5.86l12.5-7.5a1 1 0 000-1.72L7.5 3.64A1 1 0 006 4.5z"/></svg>';
const ICON_PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';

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
const ui = { tab: 'today', day: todayKey(), lastToday: todayKey(), edit: null, redit: null, timer: null, confirmCb: null, bpRange: 30, bpEdit: null, progView: 'goals', wRange: 90, wEdit: null, gOpen: null, gEdit: null, exFilter: 'all', spPicking: false, wk: null };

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
      h('Почистить зубы', '🪥', 'morning', { remind: '08:00' }),
      h('Утренние таблетки', '💊', 'morning', { points: 10, remind: '08:30' }),
      h('Зарядка', '🤸', 'morning', { type: 'timer', target: 600, points: 15 }),
      h('Выпить воды', '💧', 'any', { type: 'count', target: 8, unit: 'стаканов', points: 10 }),
      h('Съесть фрукты', '🍎', 'day', { type: 'count', target: 2, unit: 'шт.', points: 5 }),
      h('Вечерние таблетки', '💊', 'evening', { points: 10, remind: '21:00' }),
      h('Почистить зубы', '🪥', 'evening', { remind: '22:30' }),
    ],
    log: {},
    ledger: [],
    bp: [],
    weight: [],
    goals: [],
    workouts: [],
    sport: { prog: '', done: 0, finished: 0 },
    rewards: [
      { id: uid(), name: 'Пицца', emoji: '🍕', price: 300 },
      { id: uid(), name: 'Поход в кино', emoji: '🎬', price: 600 },
      { id: uid(), name: 'Новая игра', emoji: '🎮', price: 1500 },
    ],
    ach: [],
    settings: { theme: 'auto', accent: 'orange', name: 'Босс', hideInstall: false, push: defaultPush(), bp: { remind: '' }, weight: defaultWeight(), sport: { rTime: '', rDays: [1, 3, 5] } },
  };
}
function defaultWeight() { return { goal: 0, goalStart: 0, rTime: '', rDay: 7 }; }
function defaultPush() {
  return { on: false, id: '', token: '', summary: '21:30', repeat: 0, quiet: { on: false, from: '23:00', to: '07:00' } };
}

function normalize(data) {
  const d = defaultState();
  data.habits = Array.isArray(data.habits) ? data.habits : [];
  data.log = data.log && typeof data.log === 'object' ? data.log : {};
  data.ledger = Array.isArray(data.ledger) ? data.ledger : [];
  data.rewards = Array.isArray(data.rewards) ? data.rewards : [];
  data.ach = Array.isArray(data.ach) ? data.ach : [];
  data.bp = Array.isArray(data.bp) ? data.bp : [];
  data.weight = Array.isArray(data.weight) ? data.weight : [];
  data.goals = Array.isArray(data.goals) ? data.goals : [];
  data.workouts = Array.isArray(data.workouts) ? data.workouts : [];
  data.sport = { prog: '', done: 0, finished: 0, ...(data.sport || {}) };
  data.settings = { ...d.settings, ...(data.settings || {}) };
  const p = data.settings.push || {};
  data.settings.push = { ...defaultPush(), ...p, quiet: { ...defaultPush().quiet, ...(p.quiet || {}) } };
  data.settings.bp = { remind: '', ...(data.settings.bp || {}) };
  data.settings.weight = { ...defaultWeight(), ...(data.settings.weight || {}) };
  data.settings.sport = { rTime: '', rDays: [1, 3, 5], ...(data.settings.sport || {}) };
  return data;
}

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) { S = normalize(JSON.parse(raw)); return; }
  } catch (e) { /* испорченные данные — начнём заново */ }
  S = defaultState();
  save();
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
  catch (e) { toast('⚠️ Не удалось сохранить'); }
  schedulePushSync();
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
    addLedger({ kind: 'habit', ref: h.id + '|' + k, date: k, amount: h.points, note: h.emoji + ' ' + h.name });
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
    { id: 'first', e: '👣', n: 'Первый шаг', d: 'Первое дело', ok: anyDone },
    { id: 'perfect1', e: '⭐️', n: 'Идеальный день', d: 'Все дела за день', ok: perfect >= 1 },
    { id: 'streak7', e: '🔥', n: 'Неделя огня', d: 'Серия 7 дней', ok: best >= 7 },
    { id: 'gift', e: '🎁', n: 'Заслужил', d: 'Первая награда', ok: spent },
    { id: 'pts1000', e: '💎', n: 'Тысячник', d: '1000 очков', ok: earned >= 1000 },
    { id: 'perfect10', e: '🗓️', n: 'Железный', d: '10 идеальных дней', ok: perfect >= 10 },
    { id: 'streak30', e: '🏅', n: 'Месяц силы', d: 'Серия 30 дней', ok: best >= 30 },
    { id: 'legend', e: '👑', n: 'Легенда', d: 'Уровень «Легенда»', ok: earned >= 6000 },
    { id: 'wk1', e: '👟', n: 'Разминулся', d: 'Первая тренировка', ok: wkN >= 1 },
    { id: 'wk20', e: '🏃', n: 'Спортсмен', d: '20 тренировок', ok: wkN >= 20 },
    { id: 'prog1', e: '🏅', n: 'От и до', d: 'Пройти программу', ok: (S.sport.finished || 0) >= 1 },
    { id: 'goal1', e: '🎯', n: 'В яблочко', d: 'Первая цель', ok: goalsDone >= 1 },
    { id: 'goal5', e: '🚀', n: 'Целеустремлённый', d: '5 целей', ok: goalsDone >= 5 },
    { id: 'minus5', e: '⚖️', n: 'Минус 5', d: 'Сбросить 5 кг', ok: lost >= 5 },
    { id: 'wgoal', e: '🥇', n: 'Вес взят', d: 'Целевой вес', ok: wGoalOk },
  ];
}
function checkAchievements() {
  achievements().forEach((a) => {
    if (a.ok && !S.ach.includes(a.id)) {
      S.ach.push(a.id);
      setTimeout(() => toast(`🏅 Достижение: ${a.n}`), 1400);
    }
  });
}

/* После любого изменения: сохранить, проверить уровень и достижения, перерисовать */
function commit(lvBefore) {
  checkAchievements();
  save();
  const L = levelInfo();
  if (lvBefore != null && L.i > lvBefore) {
    setTimeout(() => celebrate('🏆', `Новый уровень: ${L.cur.name}!`, `Уровень ${L.i + 1}. Так держать${S.settings.name ? ', ' + S.settings.name : ''}!`), 500);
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
  v.innerHTML = { today: renderToday, progress: renderProgress, sport: renderSport, bp: renderBp, rewards: renderRewards, settings: renderSettings }[ui.tab]();
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.tab));
}

function greeting() {
  const h = new Date().getHours();
  const g = h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
  return g + (S.settings.name ? ', ' + S.settings.name : '');
}
const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

/* ----- Сегодня ----- */
function renderToday() {
  const k = ui.day, t = todayKey(), st = dayStats(k);
  const dayPts = S.ledger.filter((l) => l.date === k && l.amount > 0).reduce((s, l) => s + l.amount, 0);
  const monday = addDays(k, -(weekday(k) - 1));
  let week = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i), fut = d > t, ds = dayStats(d);
    week += `<button class="wd ${d === k ? 'sel' : ''} ${d === t ? 'today' : ''}" data-action="pick-day" data-day="${d}" ${fut ? 'disabled' : ''}>
      <span class="wd-name">${DAY_NAMES[i]}</span>
      <span class="wd-ring">${ring(fut ? 0 : ds.pct, 34, 4)}<span class="wd-num">${parseKey(d).getDate()}</span></span></button>`;
  }
  const install = !isStandalone() && !S.settings.hideInstall ? `
    <div class="card banner"><div class="b-ico">📲</div><div style="flex:1"><b>Установите на экран «Домой»</b>
      <div class="row-sub">В Safari нажмите «Поделиться» (квадрат со стрелкой), затем «На экран "Домой"». Качалка откроется как обычное приложение.</div></div>
      <button class="x" data-action="install-hide" aria-label="Скрыть">✕</button></div>` : '';

  const pctTxt = Math.round(st.pct * 100) + '%';
  const sumTitle = st.all === 0 ? 'Дел нет' : st.total > 0 && st.done === st.total ? 'Всё сделано! 🎉' : `Сделано ${st.done} из ${st.total}`;
  const sumSub = `Заработано <b>+${fmtNum(dayPts)}</b> ★` + (st.skip ? ` · пропущено ${st.skip}` : '');

  let sections = '';
  PARTS.forEach((p) => {
    const list = activeHabits().filter((h) => h.part === p.id && isScheduled(h, k));
    list.sort((a, b) => (a.remind || '99').localeCompare(b.remind || '99'));
    if (list.length) sections += `<div class="section-title">${p.icon} ${p.name}</div><div class="list">${list.map((h) => habitRow(h, k)).join('')}</div>`;
  });
  if (!sections) {
    sections = `<div class="card empty" style="margin-top:20px"><div class="e">🌤️</div>${activeHabits().length ? 'На этот день дел нет' : 'Пока нет ни одного дела'}
      <button class="btn primary" data-action="new-habit">Добавить дело</button></div>`;
  }

  return `
    <header class="lg-header">
      <div style="min-width:0"><div class="eyebrow">${k === t ? esc(greeting()) : fmtDayFull(k)}</div><h1>${fmtDayTitle(k)}</h1></div>
      <div class="hdr-actions">
        <button class="pill" data-action="tab" data-tab="rewards"><span class="star">★</span>${fmtNum(balance())}</button>
        <button class="icon-btn" data-action="new-habit" aria-label="Новое дело">${ICON_PLUS}</button>
      </div>
    </header>
    ${install}
    <div class="weekbar">
      <button class="arrow" data-action="week" data-dir="-1" aria-label="Прошлая неделя">‹</button>
      <div class="week">${week}</div>
      <button class="arrow" data-action="week" data-dir="1" aria-label="Следующая неделя" ${addDays(monday, 7) > t ? 'disabled' : ''}>›</button>
    </div>
    <div class="card summary">
      <div class="sum-ring">${ring(st.pct, 92, 12)}<div class="sum-pct">${pctTxt}</div></div>
      <div><div class="sum-title">${sumTitle}</div><div class="sum-sub">${sumSub}</div></div>
    </div>
    ${k !== t ? '<button class="link today-link" data-action="go-today">Вернуться к сегодня</button>' : ''}
    ${sections}`;
}

function habitRow(h, k) {
  const e = entry(k, h.id) || {}, done = !!e.done, skip = !!e.skip, s = streak(h, k);
  let sub = [];
  if (h.type === 'count') sub.push(`${e.v || 0} из ${h.target}${h.unit ? ' ' + esc(h.unit) : ''}`);
  if (h.type === 'timer') sub.push('⏱ ' + fmtDur(h.target));
  if (h.remind) sub.push('⏰ ' + h.remind);
  if (skip) sub = ['Пропущено · ' + esc(e.skip)];
  let ctrl;
  if (skip) ctrl = `<button class="ghost" data-action="unskip" data-id="${h.id}">Вернуть</button>`;
  else if (done || h.type === 'check') ctrl = `<button class="check ${done ? 'on' : ''}" data-action="toggle" data-id="${h.id}" aria-label="Отметить">${ICON_CHECK}</button>`;
  else if (h.type === 'count') ctrl = `<button class="count-btn" data-action="inc" data-id="${h.id}" aria-label="Плюс один">${ring((e.v || 0) / h.target, 40, 4)}<span>+1</span></button>`;
  else ctrl = `<button class="play" data-action="timer" data-id="${h.id}" aria-label="Запустить таймер">${ICON_PLAY}</button>`;
  return `<div class="row ${done ? 'done' : ''} ${skip ? 'skipped' : ''}" data-action="habit-menu" data-id="${h.id}">
    <div class="row-emoji">${esc(h.emoji)}</div>
    <div class="row-main"><div class="row-title"><span class="t">${esc(h.name)}</span>${s >= 2 ? `<span class="streak">🔥 ${s}</span>` : ''}</div>
      ${sub.length ? `<div class="row-sub">${sub.join(' · ')}</div>` : ''}</div>
    <div class="row-pts">+${h.points}</div>${ctrl}</div>`;
}

/* ----- Прогресс: статистика ----- */
function statsHtml() {
  const L = levelInfo(), t = todayKey();
  let cols = '', sum7 = 0, n7 = 0, sum28 = 0, n28 = 0;
  for (let i = 27; i >= 0; i--) {
    const k = addDays(t, -i), s = dayStats(k);
    const off = s.total === 0;
    cols += `<div class="col ${off ? 'off' : ''}" title="${fmtDayTitle(k)}"><i style="height:${off ? 0 : Math.max(4, s.pct * 100)}%"></i></div>`;
    if (!off && !(k === t && s.done < s.total)) { sum28 += s.pct; n28++; if (i < 7) { sum7 += s.pct; n7++; } }
  }
  const avg7 = n7 ? Math.round(sum7 / n7 * 100) : 0, avg28 = n28 ? Math.round(sum28 / n28 * 100) : 0;
  const habits = activeHabits().map((h) => ({ h, s: streak(h, t), b: bestStreak(h), r: rate(h) }));
  const ach = achievements();
  return `
    <div class="card level-card" style="margin-top:14px">
      <div class="lvl-badge">${L.i + 1}</div>
      <div class="lvl-info"><div class="eyebrow">Уровень ${L.i + 1}</div><div class="lvl-name">${L.cur.name}</div>
        <div class="bar"><i style="width:${Math.round(L.pct * 100)}%"></i></div>
        <div class="lvl-sub">${L.next ? `${fmtNum(L.earned)} из ${fmtNum(L.next.min)} ★ до уровня «${L.next.name}»` : 'Максимальный уровень. Вы — титан!'}</div></div>
    </div>
    <div class="section-title">Последние 4 недели</div>
    <div class="card">
      <div class="chart">${cols}</div>
      <div class="chart-axis"><span>${fmtDayTitle(addDays(t, -27))}</span><span>сегодня</span></div>
    </div>
    <div class="stats3" style="margin-top:10px">
      <div class="stat"><b>${avg7}%</b><span>за неделю</span></div>
      <div class="stat"><b>${avg28}%</b><span>за 4 недели</span></div>
      <div class="stat"><b>${perfectDays()}</b><span>${plural(perfectDays(), 'идеальный день', 'идеальных дня', 'идеальных дней')}</span></div>
    </div>
    <div class="section-title">Серии</div>
    <div class="list">${habits.length ? habits.map(({ h, s, b, r }) => `
      <div class="row" data-action="habit-menu" data-id="${h.id}">
        <div class="row-emoji">${esc(h.emoji)}</div>
        <div class="row-main"><div class="row-title"><span class="t">${esc(h.name)}</span></div>
          <div class="row-sub">🔥 ${s} сейчас · рекорд ${b} · выполнено ${r}%</div></div></div>`).join('') : '<div class="empty">Дел пока нет</div>'}
    </div>
    <div class="section-title">Достижения <span class="more" style="color:var(--text2)">${ach.filter((a) => a.ok).length} из ${ach.length}</span></div>
    <div class="ach-grid">${ach.map((a) => `<div class="ach ${a.ok ? '' : 'locked'}"><div class="e">${a.e}</div><div class="n">${a.n}</div><div class="d">${a.d}</div></div>`).join('')}</div>`;
}

/* ----- Награды ----- */
function renderRewards(embedded) {
  const bal = balance(), L = levelInfo();
  const rewards = S.rewards.slice().sort((a, b) => a.price - b.price);
  const hist = S.ledger.slice().sort((a, b) => b.ts - a.ts).slice(0, 40);
  return `
    ${embedded ? '' : `<header class="lg-header"><div><div class="eyebrow">Копите и тратьте</div><h1>Награды</h1></div>
      <div class="hdr-actions"><button class="icon-btn" data-action="reward-new" aria-label="Новая награда">${ICON_PLUS}</button></div></header>`}
    <div class="balance"${embedded ? ' style="margin-top:14px"' : ''}>
      <div class="big">★ ${fmtNum(bal)}</div>
      <div class="lbl">${plural(bal, 'очко', 'очка', 'очков')} на счету</div>
      <div class="lvl">Уровень ${L.i + 1} · ${L.cur.name}</div>
    </div>
    <div class="section-title">Магазин наград</div>
    <div class="list">${rewards.length ? rewards.map((r) => {
      const can = bal >= r.price;
      return `<div class="reward" data-action="reward-edit" data-id="${r.id}">
        <div class="re">${esc(r.emoji)}</div>
        <div class="rm"><div class="rn">${esc(r.name)}</div><div class="rp">★ ${fmtNum(r.price)}</div>
          <div class="bar"><i style="width:${Math.min(100, Math.round(bal / r.price * 100))}%"></i></div></div>
        ${can ? `<button class="get" data-action="reward-get" data-id="${r.id}">Получить</button>`
              : `<button class="get wait" data-action="reward-edit" data-id="${r.id}">ещё ${fmtNum(r.price - bal)}</button>`}
      </div>`;
    }).join('') : '<div class="empty"><div class="e">🎁</div>Придумайте себе награду — и копите на неё очки</div>'}
    </div>
    <button class="btn plain" data-action="reward-new">Добавить награду</button>
    <div class="section-title">История</div>
    <div class="list">${hist.length ? hist.map((l) => `
      <div class="hist"><div class="hm"><div class="hn">${esc(l.note)}</div><div class="hd">${l.kind === 'spend' ? fmtStamp(l.ts) : fmtDayTitle(l.date)}</div></div>
        <div class="ha ${l.amount >= 0 ? 'plus' : 'minus'}">${l.amount >= 0 ? '+' : '−'}${fmtNum(Math.abs(l.amount))}</div></div>`).join('')
      : '<div class="empty">Здесь появятся заработанные и потраченные очки</div>'}
    </div>`;
}

/* ----- Настройки ----- */
function renderSettings() {
  const s = S.settings;
  const themeSeg = [['auto', 'Авто'], ['light', 'Светлая'], ['dark', 'Тёмная']]
    .map(([v, l]) => `<button class="${s.theme === v ? 'on' : ''}" data-action="theme" data-v="${v}">${l}</button>`).join('');
  const habits = activeHabits();
  return `
    <header class="lg-header"><div><div class="eyebrow">Под себя</div><h1>Настройки</h1></div></header>
    <div class="group-title">Профиль</div>
    <div class="group"><label class="cell">Обращение<input id="s-name" class="name-input" value="${esc(s.name)}" maxlength="20" placeholder="Имя"></label></div>

    <div class="group-title">Оформление</div>
    <div class="seg">${themeSeg}</div>
    <div class="group"><div class="swatches">${Object.entries(ACCENTS).map(([k, c]) =>
      `<button class="swatch ${s.accent === k ? 'on' : ''}" style="background:${c}" data-action="accent" data-v="${k}" aria-label="Цвет"></button>`).join('')}</div></div>

    ${pushSettingsHtml()}

    <div class="group-title">Мои дела · ${habits.length}</div>
    <div class="group">${habits.map((h) => `
      <button class="set-row" data-action="edit-habit" data-id="${h.id}"><span class="ic">${esc(h.emoji)}</span>
        <span class="lbl">${esc(h.name)}</span><span class="val">${PARTS.find((p) => p.id === h.part).short}</span><span class="chev">›</span></button>`).join('')}
      <button class="set-row accent" data-action="new-habit"><span class="ic">＋</span><span class="lbl">Новое дело</span></button>
    </div>

    <div class="group-title">Данные</div>
    <div class="group">
      <button class="set-row" data-action="export"><span class="ic">📤</span><span class="lbl">Сохранить копию данных</span><span class="chev">›</span></button>
      <button class="set-row" data-action="import"><span class="ic">📥</span><span class="lbl">Загрузить копию</span><span class="chev">›</span></button>
    </div>
    <div class="hint">Все данные хранятся только в этом телефоне. Время от времени сохраняйте копию — например, в «Файлы» или себе в Telegram.</div>

    <div class="group-title">Скоро в Качалке</div>
    <div class="group">
      ${[['📷', 'Фото тонометра', 'цифры заполнятся сами по фото экрана']]
        .map(([i, n, d]) => `<div class="soon"><span class="ic">${i}</span><div><div>${n}</div><div class="st">${d}</div></div></div>`).join('')}
    </div>
    <div class="about"><img src="icons/icon-180.png" alt="">Качалка · версия 5</div>`;
}

/* ----- Настройки: напоминания ----- */
function pushSettingsHtml() {
  const p = S.settings.push;
  const head = '<div class="group-title">Напоминания</div>';
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!isStandalone() || !supported) {
    return head + `<div class="group"><div class="set-row"><span class="ic">🔔</span><span class="lbl">Уведомления</span><span class="val">недоступны</span></div></div>
      <div class="hint">${!isStandalone()
        ? 'Уведомления на айфоне работают, только когда Качалка открыта с иконки на экране «Домой».'
        : 'Этот телефон не поддерживает уведомления от веб-приложений. Нужна iOS 16.4 или новее.'}</div>`;
  }
  if (Notification.permission === 'denied') {
    return head + `<div class="group"><div class="set-row"><span class="ic">🔕</span><span class="lbl">Уведомления</span><span class="val">запрещены</span></div></div>
      <div class="hint">Разрешите их в «Настройки» айфона → «Уведомления» → «Качалка», затем вернитесь сюда.</div>`;
  }
  if (!p.on) {
    return head + `<div class="group"><button class="set-row accent" data-action="push-on"><span class="ic">🔔</span><span class="lbl">Включить уведомления</span></button></div>
      <div class="hint">Качалка напомнит о делах в то время, которое указано у дела, и пришлёт вечернюю сводку. Уже отмеченные дела не напоминаются.</div>`;
  }
  const st = ui.pushMsg || { cls: '', text: 'Соединяюсь с сервером…' };
  const repeat = [[0, 'Нет'], [15, '15 мин'], [30, '30 мин'], [60, '1 час']]
    .map(([v, l]) => `<button class="${p.repeat === v ? 'on' : ''}" data-action="push-repeat" data-v="${v}">${l}</button>`).join('');
  const withTime = activeHabits().filter((h) => h.remind).length;
  return head + `<div class="group">
      <button class="set-row" data-action="push-off"><span class="ic">🔔</span><span class="lbl">Уведомления</span><span class="switch on" aria-label="Включены"></span></button>
      <label class="cell">Вечерняя сводка<input id="p-summary" type="time" value="${p.summary}"></label>
      <button class="set-row" data-action="push-quiet"><span class="ic">🌙</span><span class="lbl">Тихие часы</span><span class="switch ${p.quiet.on ? 'on' : ''}"></span></button>
      ${p.quiet.on ? `<label class="cell">С<input id="p-qfrom" type="time" value="${p.quiet.from}"></label>
        <label class="cell">До<input id="p-qto" type="time" value="${p.quiet.to}"></label>` : ''}
      <div class="cell" style="min-height:40px;padding-top:8px">Повторить, если не отмечено</div>
      <div class="seg inset">${repeat}</div>
      <button class="set-row accent" data-action="push-test"><span class="ic">📨</span><span class="lbl">Проверить уведомление</span></button>
    </div>
    <div class="hint push-status"><span class="dot ${st.cls}"></span><span>${esc(st.text)}</span></div>
    <div class="hint">Напоминания приходят для дел, у которых указано время (сейчас таких ${withTime}). Время меняется в «Мои дела» → дело → «Напоминание». Чтобы сводку не присылать — сотрите её время.</div>`;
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
  const habits = activeHabits().map((h) => ({ id: h.id, name: h.name, emoji: h.emoji, days: h.days, remind: h.remind || '', points: h.points }));
  if (S.settings.bp.remind) {
    habits.push({ id: 'bp', name: 'Измерить давление', emoji: '🩺', days: [1, 2, 3, 4, 5, 6, 7], remind: S.settings.bp.remind, points: BP_POINTS });
    if (bpMeasuredToday()) closed.push('bp');
  }
  const ws = S.settings.weight;
  if (ws.rTime) {
    habits.push({ id: 'w', name: 'Взвеситься', emoji: '⚖️', days: [ws.rDay], remind: ws.rTime, points: W_POINTS });
    if (weighedToday()) closed.push('w');
  }
  const sr = S.settings.sport;
  if (sr.rTime && sr.rDays.length) {
    habits.push({ id: 'sp', name: 'Тренировка', emoji: '🏋️', days: sr.rDays, remind: sr.rTime, points: WORKOUT_POINTS });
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
  const head = `<header class="lg-header"><div><div class="eyebrow">Дневник</div><h1>Давление</h1></div>
    <div class="hdr-actions"><button class="icon-btn" data-action="bp-new" aria-label="Записать давление">${ICON_PLUS}</button></div></header>`;
  const remind = `<div class="section-title">Напоминание</div>
    <div class="group"><label class="cell">Напомнить измерить<input id="bp-remind" type="time" value="${S.settings.bp.remind}"></label></div>
    <div class="hint">${S.settings.bp.remind ? 'Если в этот день давление уже записано — напоминание не придёт. Чтобы выключить, сотрите время.' : 'Сейчас выключено. Выберите время, если хотите напоминание каждый день.'}
      ${S.settings.push.on ? '' : ' Нужны включённые уведомления: «Настройки» → «Напоминания».'}</div>`;
  if (!last) {
    return head + `<div class="card empty"><div class="e">🩺</div>Здесь будет дневник давления.<br>Измерьте давление и запишите три числа с экрана тонометра.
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
      <button class="set-row" data-action="bp-pdf"><span class="ic">📄</span><span class="lbl">Отчёт PDF</span><span class="chev">›</span></button>
      <button class="set-row" data-action="bp-csv"><span class="ic">📊</span><span class="lbl">Таблица для Excel</span><span class="chev">›</span></button>
    </div>
    <div class="hint">В отчёт попадает выбранный период (${ui.bpRange} дней). Для PDF откроется окно печати: нажмите «Поделиться» → «Сохранить в Файлы» или отправьте врачу.</div>

    ${remind}

    <div class="section-title">Записи</div>
    <div class="list">${(list.length ? list : all.slice(0, 10)).slice(0, 100).map((e) => {
      const l = bpLevel(e.sys, e.dia);
      return `<div class="row" data-action="bp-edit" data-id="${e.id}">
        <div class="row-main"><div class="row-title"><span class="t bp-val">${e.sys}/${e.dia}</span>${e.pulse ? `<span class="bp-pulse">♥ ${e.pulse}</span>` : ''}</div>
          <div class="row-sub">${fmtBpTime(e.ts)}</div></div>${bpBadge(l)}</div>`;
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
    <p class="foot">Оценка — по общепринятым границам (норма до 130/85, высокое от 140/90). Составлено в приложении «Качалка».</p>`;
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
const goalPct = (g) => (g.steps.length ? g.steps.filter((s) => s.done).length / g.steps.length : 0);
const findGoal = (id) => S.goals.find((g) => g.id === id);
const fmtDeadline = (k) => { const d = parseKey(k); return d.getDate() + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };

function renderProgress() {
  const tabs = [['goals', 'Цели и вес'], ['stats', 'Статистика'], ['rewards', 'Награды']]
    .map(([v, l]) => `<button class="${ui.progView === v ? 'on' : ''}" data-action="prog-view" data-v="${v}">${l}</button>`).join('');
  return `<header class="lg-header"><div><div class="eyebrow">Ваши успехи</div><h1>Прогресс</h1></div></header>
    <div class="seg" style="margin-bottom:6px">${tabs}</div>
    ${ui.progView === 'goals' ? goalsHtml() : ui.progView === 'rewards' ? renderRewards(true) : statsHtml()}`;
}

/* ----- Вес ----- */
function weightCardHtml() {
  const all = wSorted(), cur = all[0], ws = S.settings.weight;
  if (!cur) {
    return `<div class="card empty"><div class="e">⚖️</div>Записывайте вес — здесь появятся график и путь к цели.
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
    goal = `<div class="w-goal"><div class="row-sub">${Math.abs(left) < 0.05 || (total > 0 ? left <= 0 : left >= 0) ? '🎉 Цель по весу достигнута!' : `Цель ${fmtKg(ws.goal)} кг · осталось ${fmtKg(Math.abs(left))} кг${pace}`}</div>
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
function goalsHtml() {
  const active = S.goals.filter((g) => !g.doneAt), done = S.goals.filter((g) => g.doneAt).sort((a, b) => b.doneAt - a.doneAt);
  const card = (g) => {
    const n = g.steps.filter((s) => s.done).length, pct = goalPct(g);
    let dl = '';
    if (g.deadline && !g.doneAt) {
      const left = Math.round((parseKey(g.deadline) - parseKey(todayKey())) / 86400000);
      dl = left < 0 ? ` · <span class="minus">срок прошёл</span>` : left === 0 ? ' · срок сегодня' : ` · осталось ${left} ${plural(left, 'день', 'дня', 'дней')}`;
    }
    return `<div class="row goal-row" data-action="g-open" data-id="${g.id}">
      <div class="row-emoji">${esc(g.emoji)}</div>
      <div class="row-main"><div class="row-title"><span class="t">${esc(g.name)}</span></div>
        <div class="row-sub">${g.doneAt ? '🏆 Достигнута ' + fmtStamp(g.doneAt).split(',')[0] : `${n} из ${g.steps.length} ${plural(g.steps.length, 'шага', 'шагов', 'шагов')}${dl}`}</div>
        ${g.doneAt ? '' : `<div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div>`}</div>
      <span class="chev">›</span></div>`;
  };
  return `
    <div class="section-title">⚖️ Вес</div>
    ${weightCardHtml()}
    ${weightSettingsHtml()}
    <div class="section-title">🎯 Цели <span class="more"><button class="link" data-action="g-new">+ Новая</button></span></div>
    <div class="list">${active.length ? active.map(card).join('') : `<div class="empty"><div class="e">🎯</div>Поставьте большую цель и разбейте её на шаги.<br>За каждый шаг +${STEP_POINTS} ★, за всю цель +${GOAL_BONUS} ★.</div>`}</div>
    ${active.length ? '' : '<button class="btn plain" data-action="g-new">Новая цель</button>'}
    ${done.length ? `<div class="section-title">🏆 Достигнуто · ${done.length}</div><div class="list">${done.map(card).join('')}</div>` : ''}`;
}

function goalViewHtml() {
  const g = findGoal(ui.gOpen);
  if (!g) return '';
  const n = g.steps.filter((s) => s.done).length;
  return `<div class="sheet-head"><button class="link" data-action="close-sheet">Закрыть</button>
      <div class="sheet-title">Цель</div>
      <button class="link" data-action="g-edit" data-id="${g.id}">Изменить</button></div>
    <div class="emoji-big">${esc(g.emoji)}</div>
    <div class="sheet-title big" style="text-align:center">${esc(g.name)}</div>
    <div class="hint" style="text-align:center">${n} из ${g.steps.length} ${plural(g.steps.length, 'шага', 'шагов', 'шагов')}${g.deadline ? ' · до ' + fmtDeadline(g.deadline) : ''}</div>
    <div class="bar" style="margin:10px 16px 0"><i style="width:${Math.round(goalPct(g) * 100)}%"></i></div>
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
  const g = ui.gEdit;
  return `<div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button>
      <div class="sheet-title">${g.id ? 'Изменить цель' : 'Новая цель'}</div>
      <button class="link strong" data-action="g-save">Готово</button></div>
    <div class="emoji-big">${esc(g.emoji)}</div>
    <div class="group"><input id="g-name" class="field" placeholder="Например: Пробежать 5 км" value="${esc(g.name)}" maxlength="50"></div>
    <div class="group-title">Значок</div>
    <div class="emoji-grid">${EMOJIS.map((e) => `<button class="em ${e === g.emoji ? 'sel' : ''}" data-action="g-emoji" data-e="${e}">${e}</button>`).join('')}</div>
    <div class="group" style="margin-top:18px"><label class="cell">Срок<input id="g-deadline" type="date" value="${g.deadline || ''}"></label></div>
    <div class="hint">Срок можно не ставить.</div>
    ${g.id ? '' : `<div class="group-title">Шаги — каждый с новой строки</div>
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
}
function openGoalEditor(id) {
  const g = id ? findGoal(id) : null;
  ui.gEdit = g ? { id: g.id, name: g.name, emoji: g.emoji, deadline: g.deadline } : { id: '', name: '', emoji: '🎯', deadline: '', stepsText: '' };
  if (g) updateSheet(goalEditorHtml()); else openSheet(goalEditorHtml());
}
function saveGoal() {
  syncGoalFields();
  const e = ui.gEdit, name = e.name.trim();
  if (!name) { toast('Напишите, какая цель'); return; }
  if (e.id) {
    Object.assign(findGoal(e.id), { name, emoji: e.emoji, deadline: e.deadline || '' });
    ui.gEdit = null; commit(); ui.gOpen = e.id; updateSheet(goalViewHtml());
  } else {
    const steps = (e.stepsText || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 30).map((s) => ({ id: uid(), name: s.slice(0, 60), done: false }));
    const g = { id: uid(), name, emoji: e.emoji, deadline: e.deadline || '', steps, created: todayKey(), doneAt: null };
    S.goals.push(g); ui.gEdit = null; commit(); ui.gOpen = g.id; updateSheet(goalViewHtml()); toast('🎯 Цель поставлена');
  }
}
function toggleStep(g, sid, lvBefore) {
  const s = g.steps.find((x) => x.id === sid); if (!s) return;
  s.done = !s.done;
  if (s.done) addLedger({ kind: 'goal', ref: 'gstep|' + g.id + '|' + s.id, date: todayKey(), amount: STEP_POINTS, note: `${g.emoji} ${s.name}` });
  else removeLedger('gstep|' + g.id + '|' + s.id);
  const all = g.steps.length && g.steps.every((x) => x.done);
  if (all && !g.doneAt) {
    g.doneAt = Date.now();
    addLedger({ kind: 'goal', ref: 'goal|' + g.id, date: todayKey(), amount: GOAL_BONUS, note: `🏆 Цель: ${g.name}` });
    commit(lvBefore); closeSheet();
    celebrate('🏆', 'Цель достигнута!', `«${g.name}» — сделано! +${GOAL_BONUS} ★ бонус`);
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
const EQUIP = { none: 'Без инвентаря', db: 'Гантели', band: 'Резинка', mat: 'Коврик' };

// Библиотека упражнений. t: 'reps' — на повторения, 'time' — на время. side: делать на каждую сторону
const EX = {
  march: { n: 'Ходьба на месте', e: '🚶', eq: 'none', m: 'Разминка', t: 'time', d: 'Шагайте на месте, высоко поднимая колени и работая руками. Дышите спокойно.' },
  armcircle: { n: 'Круги руками', e: '🔄', eq: 'none', m: 'Разминка', t: 'time', d: 'Руки в стороны, делайте круги: половину времени вперёд, половину назад.' },
  hiphinge: { n: 'Наклоны с прямой спиной', e: '🙇', eq: 'none', m: 'Разминка', t: 'time', d: 'Руки на поясе, ноги на ширине плеч. Отводите таз назад и наклоняйтесь, спина прямая. Без рывков.' },
  squat: { n: 'Приседания', e: '🏋️', eq: 'none', m: 'Ноги', t: 'reps', d: 'Ноги на ширине плеч, носки чуть врозь. Отводите таз назад, будто садитесь на стул. Колени смотрят туда же, куда носки, пятки не отрываются.' },
  lunge: { n: 'Выпады назад', e: '🦵', eq: 'none', m: 'Ноги', t: 'reps', side: true, d: 'Шагните одной ногой назад и опуститесь, пока оба колена не согнутся примерно под прямым углом. Вернитесь. Если тяжело — держитесь за стул.' },
  bridge: { n: 'Ягодичный мостик', e: '🌉', eq: 'mat', m: 'Ягодицы', t: 'reps', d: 'Лёжа на спине, колени согнуты, стопы на полу. Поднимайте таз вверх, сжимая ягодицы, на секунду задержитесь и опуститесь.' },
  calf: { n: 'Подъёмы на носки', e: '🦶', eq: 'none', m: 'Икры', t: 'reps', d: 'Встаньте ровно, можно держаться за стену. Медленно поднимитесь на носки и так же медленно опуститесь.' },
  wallsit: { n: 'Стульчик у стены', e: '🧱', eq: 'none', m: 'Ноги', t: 'time', d: 'Спиной к стене опуститесь, будто сидите на невидимом стуле. Колени не дальше носков. Дышите, не задерживайте дыхание.' },
  wallpush: { n: 'Отжимания от стены', e: '🧍', eq: 'none', m: 'Грудь, руки', t: 'reps', d: 'Руки на стене на уровне груди. Тело прямое. Сгибайте руки, приближая грудь к стене, и выпрямляйте.' },
  kneepush: { n: 'Отжимания с колен', e: '💪', eq: 'mat', m: 'Грудь, руки', t: 'reps', d: 'Упор на ладони и колени, тело от колен до головы — прямая линия. Опускайтесь грудью к полу и выжимайте себя вверх.' },
  plank: { n: 'Планка', e: '🪵', eq: 'mat', m: 'Пресс', t: 'time', d: 'Упор на предплечья и носки (новичкам можно на колени). Тело прямое, живот подтянут. Дышите ровно.' },
  sideplank: { n: 'Боковая планка с колен', e: '📐', eq: 'mat', m: 'Пресс', t: 'time', side: true, d: 'Лёжа на боку, упор на предплечье и колено. Поднимите таз, чтобы тело стало прямым. Половину времени на одну сторону, половину — на другую.' },
  climber: { n: 'Скалолаз медленно', e: '🧗', eq: 'mat', m: 'Всё тело', t: 'time', d: 'Упор лёжа на прямых руках. По очереди подтягивайте колени к груди. Медленно и под контролем, без прыжков.' },
  highknee: { n: 'Высокие колени', e: '🏃', eq: 'none', m: 'Кардио', t: 'time', d: 'Шаг на месте, поднимая колени как можно выше. Можно быстрее, если комфортно. Без прыжков — бережём суставы.' },
  sidestep: { n: 'Шаги в сторону с руками', e: '⭐️', eq: 'none', m: 'Кардио', t: 'time', d: 'Шаг вправо — руки вверх, приставили ногу — руки вниз. Затем влево. Лёгкая замена прыжкам «звёздочка».' },
  stepburpee: { n: 'Шаговое берпи', e: '🔥', eq: 'mat', m: 'Всё тело', t: 'time', d: 'Присядьте, руки на пол, по очереди отшагните ногами в упор лёжа, вернитесь шагами и встаньте. Без прыжков.' },
  crunch: { n: 'Скручивания', e: '🌀', eq: 'mat', m: 'Пресс', t: 'reps', d: 'Лёжа на спине, колени согнуты. Руки у висков, не тяните голову. Поднимайте плечи от пола за счёт пресса.' },
  superman: { n: 'Супермен', e: '🦸', eq: 'mat', m: 'Спина', t: 'reps', d: 'Лёжа на животе, руки вперёд. Одновременно приподнимите руки и ноги на пару сантиметров, задержитесь на секунду.' },
  birddog: { n: 'Птица-собака', e: '🐕', eq: 'mat', m: 'Спина', t: 'reps', side: true, d: 'На четвереньках вытяните вперёд правую руку и назад левую ногу. Задержитесь на 2 секунды, смените сторону. Спина ровная.' },
  goblet: { n: 'Гоблет-присед с гантелью', e: '🏋️', eq: 'db', m: 'Ноги', t: 'reps', d: 'Держите одну гантель вертикально у груди. Приседайте, как в обычном приседе, локти между коленями. Спина прямая.' },
  dbfloor: { n: 'Жим гантелей лёжа на полу', e: '🛏️', eq: 'db', m: 'Грудь', t: 'reps', d: 'Лёжа на спине, колени согнуты, гантели над грудью. Опускайте локти до пола и выжимайте гантели вверх. Выдох на усилии.' },
  dbrow: { n: 'Тяга гантели в наклоне', e: '🚣', eq: 'db', m: 'Спина', t: 'reps', side: true, d: 'Упритесь рукой и коленом в стул или диван. Свободной рукой тяните гантель к поясу, локоть вдоль тела. Спина ровная.' },
  dbpress: { n: 'Жим гантелей стоя', e: '🙌', eq: 'db', m: 'Плечи', t: 'reps', d: 'Гантели у плеч. Выжимайте их вверх, не прогибая поясницу, и медленно опускайте. Живот подтянут.' },
  rdl: { n: 'Румынская тяга с гантелями', e: '🧎', eq: 'db', m: 'Задняя поверхность бедра', t: 'reps', d: 'Гантели перед бёдрами. Колени чуть согнуты. Отводите таз назад, скользя гантелями вдоль ног до середины голени. Спина всё время прямая.' },
  curl: { n: 'Сгибания на бицепс', e: '💪', eq: 'db', m: 'Руки', t: 'reps', d: 'Стоя, гантели в опущенных руках. Сгибайте руки в локтях, не раскачиваясь корпусом, и медленно опускайте.' },
  lateral: { n: 'Разведения гантелей в стороны', e: '🕊️', eq: 'db', m: 'Плечи', t: 'reps', d: 'Лёгкие гантели. Поднимайте прямые руки в стороны до уровня плеч, локти чуть согнуты. Опускайте медленно.' },
  bandrow: { n: 'Тяга резинки к поясу', e: '🎗️', eq: 'band', m: 'Спина', t: 'reps', d: 'Закрепите резинку на уровне пояса (или зацепите за стопы сидя). Тяните к поясу, сводя лопатки.' },
  bandpull: { n: 'Разведение резинки перед грудью', e: '↔️', eq: 'band', m: 'Плечи, осанка', t: 'reps', d: 'Резинка в прямых руках перед грудью. Разводите руки в стороны, сводя лопатки, и медленно возвращайте.' },
  bandwalk: { n: 'Шаги в сторону с резинкой', e: '🦀', eq: 'band', m: 'Ягодицы', t: 'time', d: 'Резинка над коленями. Полуприсед, шагайте в сторону, не сводя колени. Половину времени вправо, половину влево.' },
  catcow: { n: 'Кошка-корова', e: '🐈', eq: 'mat', m: 'Растяжка', t: 'time', d: 'На четвереньках. На вдохе прогните спину, на выдохе округлите. Медленно, в ритме дыхания.' },
  child: { n: 'Поза ребёнка', e: '🧒', eq: 'mat', m: 'Растяжка', t: 'time', d: 'Сядьте на пятки, наклонитесь вперёд и вытяните руки по полу. Расслабьтесь и дышите.' },
  hamstr: { n: 'Растяжка задней поверхности бедра', e: '🦵', eq: 'mat', m: 'Растяжка', t: 'time', side: true, d: 'Сидя, одна нога вытянута. Тянитесь грудью к колену с прямой спиной до лёгкого натяжения. Половину времени на каждую ногу.' },
  chest: { n: 'Растяжка груди у стены', e: '🚪', eq: 'none', m: 'Растяжка', t: 'time', side: true, d: 'Ладонь и предплечье на стене, разворачивайте корпус от стены до лёгкого натяжения в груди. Смените сторону на середине.' },
  quad: { n: 'Растяжка передней поверхности бедра', e: '🦩', eq: 'none', m: 'Растяжка', t: 'time', side: true, d: 'Стоя, держась за стену, возьмите стопу рукой и подтяните пятку к ягодице. Колени рядом. Смените ногу на середине.' },
  twist: { n: 'Скручивание лёжа', e: '🌪️', eq: 'mat', m: 'Растяжка', t: 'time', side: true, d: 'Лёжа на спине, согнутые колени опустите вбок, плечи на полу. Смените сторону на середине.' },
};

// Программы. Каждая тренировка: разминка (warm), основная часть (main), заминка (cool).
// type 'circuit' — круги на время; 'sets' — подходы на повторения.
const PROGRAMS = [
  {
    id: 'fat', name: 'Похудение · старт', e: '🔥', per: 3, weeks: 4, eq: ['none', 'mat'],
    desc: 'Лёгкие круговые тренировки без прыжков: пульс повышается, суставы целы. 3 раза в неделю, около 20 минут.',
    type: 'circuit',
    days: [
      ['squat', 'kneepush', 'highknee', 'bridge', 'plank', 'sidestep'],
      ['lunge', 'wallpush', 'climber', 'calf', 'crunch', 'stepburpee'],
    ],
    // по неделям: работа / отдых (сек) и число кругов
    load: [{ work: 30, rest: 30, rounds: 2 }, { work: 30, rest: 30, rounds: 3 }, { work: 35, rest: 25, rounds: 3 }, { work: 40, rest: 20, rounds: 3 }],
    reps: 12,
  },
  {
    id: 'mass', name: 'Сила и масса · старт', e: '💪', per: 3, weeks: 4, eq: ['db', 'band', 'mat'],
    desc: 'Гантели и резинка, подходы на повторения с отдыхом. Тренировки А и Б по очереди, около 30 минут.',
    type: 'sets',
    days: [
      [['goblet', 10], ['dbfloor', 10], ['dbrow', 10], ['bridge', 12], ['plank', 20]],
      [['rdl', 10], ['dbpress', 8], ['bandrow', 12], ['lunge', 8], ['sideplank', 20]],
    ],
    load: [{ sets: 2, plus: 0, rest: 60 }, { sets: 2, plus: 2, rest: 60 }, { sets: 3, plus: 0, rest: 75 }, { sets: 3, plus: 2, rest: 75 }],
  },
  {
    id: 'back', name: 'Здоровая спина', e: '🧘', per: 3, weeks: 4, eq: ['mat', 'band'],
    desc: 'Укрепление спины и пресса, осанка и мягкая растяжка. Спокойный темп, около 15 минут.',
    type: 'circuit',
    days: [['catcow', 'birddog', 'bridge', 'superman', 'bandpull', 'child', 'twist']],
    load: [{ work: 30, rest: 15, rounds: 2 }, { work: 35, rest: 15, rounds: 2 }, { work: 40, rest: 15, rounds: 2 }, { work: 45, rest: 15, rounds: 2 }],
    reps: 10,
  },
  {
    id: 'morning', name: 'Зарядка 7 минут', e: '☀️', per: 7, weeks: 0, eq: ['none'],
    desc: 'Каждый день, без инвентаря. Разбудить тело и настроение.',
    type: 'circuit', noWarm: true,
    days: [['march', 'armcircle', 'squat', 'wallpush', 'hiphinge', 'calf', 'sidestep', 'quad', 'chest', 'march']],
    load: [{ work: 35, rest: 5, rounds: 1 }],
    reps: 10,
  },
];
const findProg = (id) => PROGRAMS.find((p) => p.id === id);
const WARM = ['march', 'armcircle', 'hiphinge'];
const COOL = ['quad', 'hamstr', 'chest'];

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
  'Чувствуете, что стало легко? Добавьте пару повторений или возьмите гантели потяжелее.',
  'Правильная техника важнее количества. Лучше 8 аккуратных повторений, чем 15 кое-как.',
  'Перерыв между силовыми тренировками на одни и те же мышцы — 48 часов.',
  'Растяжка лучше всего после тренировки, когда мышцы тёплые.',
  'Включите любимую музыку — с ней тренировка проходит быстрее.',
  'Отметьте тренировку в Качалке — серии и очки мотивируют не бросать.',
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
  const timed = (ex, sec) => steps.push({ k: 'ex', ex, mode: 'time', v: sec });
  if (!p.noWarm) { WARM.forEach((ex) => timed(ex, 40)); steps.push({ k: 'rest', sec: 15, label: 'Переход к основной части' }); }
  if (p.type === 'circuit') {
    for (let r = 1; r <= L.rounds; r++) {
      day.forEach((ex, i) => {
        timed(ex, L.work);
        steps[steps.length - 1].label = L.rounds > 1 ? `Круг ${r} из ${L.rounds}` : '';
        const last = i === day.length - 1;
        if (L.rest && !(last && r === L.rounds)) steps.push({ k: 'rest', sec: last ? Math.max(60, L.rest) : L.rest, label: last ? 'Отдых между кругами' : 'Отдых' });
      });
    }
  } else {
    day.forEach(([ex, reps], i) => {
      for (let s = 1; s <= L.sets; s++) {
        const isTime = EX[ex].t === 'time';
        steps.push({ k: 'ex', ex, mode: isTime ? 'time' : 'reps', v: isTime ? reps + L.plus * 5 : reps + L.plus, label: `Подход ${s} из ${L.sets}` });
        if (!(i === day.length - 1 && s === L.sets)) steps.push({ k: 'rest', sec: L.rest, label: 'Отдых' });
      }
    });
  }
  if (!p.noWarm) { steps.push({ k: 'rest', sec: 15, label: 'Переход к заминке' }); COOL.forEach((ex) => timed(ex, 40)); }
  const letter = p.days.length > 1 ? ' · ' + 'АБВГ'[dayN] : '';
  const title = p.weeks ? `${p.name}: неделя ${week + 1}${letter}` : p.name;
  const sec = steps.reduce((s, x) => s + (x.k === 'rest' ? x.sec : x.mode === 'time' ? x.v : x.v * 4), 0);
  return { steps, title, week: week + 1, sec };
}
const progTotal = (p) => p.per * p.weeks;

/* ----- Экран «Спорт» ----- */
function renderSport() {
  const sp = S.sport, p = findProg(sp.prog);
  const lastBp = bpSorted()[0];
  const bpWarn = lastBp && dkey(new Date(lastBp.ts)) === todayKey() && bpLevel(lastBp.sys, lastBp.dia).id === 'vhigh'
    ? `<div class="card banner warn-card"><div class="b-ico">🩺</div><div style="flex:1"><b>Давление сегодня ${lastBp.sys}/${lastBp.dia}</b>
       <div class="row-sub">При таком давлении нагрузку лучше отложить. Выберите отдых или спокойную растяжку и посоветуйтесь с врачом.</div></div></div>` : '';
  const weekAgo = Date.now() - 7 * 86400000;
  const wk = S.workouts.filter((w) => w.ts >= weekAgo);
  const wkMin = Math.round(wk.reduce((s, w) => s + w.sec, 0) / 60);
  let current = '';
  if (p) {
    const total = progTotal(p), next = buildWorkout(p, sp.done);
    const uniq = [...new Set(next.steps.filter((s) => s.k === 'ex').map((s) => s.ex))];
    current = `<div class="card">
        <div class="eyebrow">${p.e} Программа · ${p.weeks ? `тренировка ${Math.min(sp.done + 1, total)} из ${total}` : 'каждый день'}</div>
        <div class="sp-title">${esc(next.title)}</div>
        <div class="row-sub">≈ ${Math.round(next.sec / 60)} мин · ${uniq.length} ${plural(uniq.length, 'упражнение', 'упражнения', 'упражнений')} · +${WORKOUT_POINTS} ★</div>
        ${p.weeks ? `<div class="bar"><i style="width:${Math.round(sp.done / total * 100)}%"></i></div>` : ''}
        <div class="sp-chips">${uniq.map((ex) => `<span class="chip">${EX[ex].e} ${EX[ex].n}</span>`).join('')}</div>
        <button class="btn primary" data-action="sp-start" data-p="${p.id}">Начать тренировку</button>
        <button class="btn plain" data-action="sp-change">Сменить программу</button>
      </div>`;
  }
  const progCard = (x) => `<div class="row" data-action="sp-prog" data-p="${x.id}">
      <div class="row-emoji">${x.e}</div>
      <div class="row-main"><div class="row-title"><span class="t">${esc(x.name)}</span></div>
        <div class="row-sub">${x.weeks ? `${x.per} раза в неделю · ${x.weeks} недели` : 'каждый день'} · ${x.eq.map((q) => EQUIP[q].toLowerCase()).join(', ')}</div></div>
      <span class="chev">›</span></div>`;
  const filter = [['all', 'Все'], ['none', 'Без инвентаря'], ['db', 'Гантели'], ['band', 'Резинка'], ['mat', 'Коврик']]
    .map(([v, l]) => `<button class="chip ${ui.exFilter === v ? 'on' : ''}" data-action="sp-filter" data-v="${v}">${l}</button>`).join('');
  const exList = Object.entries(EX).filter(([, x]) => ui.exFilter === 'all' || x.eq === ui.exFilter);
  const sr = S.settings.sport;
  return `<header class="lg-header"><div><div class="eyebrow">Тренировки</div><h1>Спорт дома</h1></div></header>
    ${bpWarn}
    <div class="card tip-card"><div class="eyebrow">💡 Совет дня</div><div>${esc(tipOfDay())}</div></div>
    ${p && !ui.spPicking ? current : `<div class="section-title">${p ? 'Сменить программу' : 'Выберите программу'}</div>
      <div class="list">${PROGRAMS.map(progCard).join('')}</div>
      ${p ? '<button class="btn plain" data-action="sp-change-cancel">Оставить текущую</button>' : '<div class="hint">Для новичка хорошо начать с «Похудение · старт» или «Зарядка 7 минут». Программу можно сменить в любой момент.</div>'}`}
    ${!p || p.id !== 'morning' ? `<button class="set-row quick-row" data-action="sp-start" data-p="morning"><span class="ic">☀️</span><span class="lbl">Быстро: зарядка 7 минут</span><span class="chev">›</span></button>` : ''}

    <div class="section-title">📓 Журнал</div>
    <div class="stats3">
      <div class="stat"><b>${wk.length}</b><span>${plural(wk.length, 'тренировка', 'тренировки', 'тренировок')} за 7 дней</span></div>
      <div class="stat"><b>${wkMin}</b><span>минут за 7 дней</span></div>
      <div class="stat"><b>${S.workouts.length}</b><span>всего</span></div>
    </div>
    <div class="list" style="margin-top:10px">${S.workouts.length ? S.workouts.slice().sort((a, b) => b.ts - a.ts).slice(0, 10).map((w) => `
      <div class="row"><div class="row-emoji">${(findProg(w.prog) || {}).e || '🏋️'}</div>
        <div class="row-main"><div class="row-title"><span class="t">${esc(w.title)}</span></div>
          <div class="row-sub">${fmtStamp(w.ts)} · ${Math.max(1, Math.round(w.sec / 60))} мин</div></div></div>`).join('')
      : '<div class="empty">Здесь появятся ваши тренировки</div>'}</div>

    <div class="section-title">⏰ Напоминание</div>
    <div class="group"><label class="cell">Напомнить о тренировке<input id="sp-rtime" type="time" value="${sr.rTime}"></label></div>
    ${sr.rTime ? `<div class="days" style="margin-top:8px">${DAY_NAMES.map((n, i) => `<button class="day ${sr.rDays.includes(i + 1) ? 'on' : ''}" data-action="sp-rday" data-d="${i + 1}">${n}</button>`).join('')}</div>` : ''}
    <div class="hint">${sr.rTime ? 'Если в этот день тренировка уже сделана — напоминание не придёт. Чтобы выключить, сотрите время.' : 'Выключено. Укажите время и дни, чтобы Качалка напоминала о тренировке.'}</div>

    <div class="section-title">📚 Упражнения</div>
    <div class="presets" style="margin:0 0 10px">${filter}</div>
    <div class="list">${exList.map(([id, x]) => `<div class="row" data-action="sp-ex" data-id="${id}">
      <div class="row-emoji">${x.e}</div><div class="row-main"><div class="row-title"><span class="t">${esc(x.n)}</span></div>
      <div class="row-sub">${esc(x.m)} · ${EQUIP[x.eq].toLowerCase()}</div></div><span class="chev">›</span></div>`).join('')}</div>
    <div class="hint">Если есть хронические болезни, давление или боли в суставах — согласуйте нагрузку с врачом.</div>`;
}

function exSheetHtml(id) {
  const x = EX[id];
  return `<div class="sheet-head"><span></span><div class="sheet-title">Упражнение</div><button class="link" data-action="close-sheet">Закрыть</button></div>
    <div class="emoji-big">${x.e}</div><div class="sheet-title big" style="text-align:center">${esc(x.n)}</div>
    <div class="hint" style="text-align:center">${esc(x.m)} · ${EQUIP[x.eq].toLowerCase()} · ${x.t === 'time' ? 'на время' : 'на повторения'}${x.side ? ' · на обе стороны' : ''}</div>
    <div class="card" style="margin-top:14px;line-height:1.45">${esc(x.d)}</div>`;
}
function progSheetHtml(id) {
  const p = findProg(id), w = buildWorkout(p, 0);
  const days = p.days.map((d, i) => `<div class="group-title">${p.days.length > 1 ? 'Тренировка ' + 'АБВГ'[i] : 'Упражнения'}</div>
    <div class="list">${d.map((x) => { const ex = Array.isArray(x) ? x[0] : x; return `<div class="row" style="min-height:48px"><div class="row-emoji">${EX[ex].e}</div><div class="row-main"><div class="row-title"><span class="t">${EX[ex].n}</span></div></div></div>`; }).join('')}</div>`).join('');
  const load = p.weeks ? `<div class="group-title">Как растёт нагрузка</div><div class="card" style="line-height:1.5">${p.load.map((L, i) => `Неделя ${i + 1}: ${p.type === 'circuit' ? `${L.rounds} ${plural(L.rounds, 'круг', 'круга', 'кругов')}, ${L.work} сек работа / ${L.rest} сек отдых` : `${L.sets} подхода${L.plus ? `, +${L.plus} повторения` : ''}, отдых ${L.rest} сек`}`).join('<br>')}</div>` : '';
  return `<div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button><div class="sheet-title">Программа</div><span></span></div>
    <div class="emoji-big">${p.e}</div><div class="sheet-title big" style="text-align:center">${esc(p.name)}</div>
    <div class="hint" style="text-align:center">${esc(p.desc)}</div>
    <div class="hint" style="text-align:center">Первая тренировка ≈ ${Math.round(w.sec / 60)} мин · нужно: ${p.eq.map((q) => EQUIP[q].toLowerCase()).join(', ')}</div>
    ${days}${load}
    <button class="btn primary" data-action="sp-choose" data-p="${p.id}">${S.sport.prog === p.id ? 'Это текущая программа' : 'Выбрать эту программу'}</button>`;
}

/* ----- Плеер тренировки ----- */
function startWorkout(pid) {
  const p = findProg(pid);
  const isProg = S.sport.prog === pid;
  const w = buildWorkout(p, isProg ? S.sport.done : 0);
  unlockAudio();
  ui.wk = { pid, isProg, title: w.title, steps: w.steps, i: 0, running: true, left: 0, endAt: 0, started: Date.now(), iv: null };
  const o = $('#workout');
  o.classList.add('show'); document.body.classList.add('noscroll');
  keepAwake(true);
  wkEnterStep();
  ui.wk.iv = setInterval(wkTick, 200);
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
    body = `<div class="timer-emoji">😌</div><div class="timer-name">${esc(st.label || 'Отдых')}</div>
      <div class="timer-ring">${ring(1, 240, 14, 'big rest')}<div class="timer-time" id="wk-time"></div></div>
      ${next ? `<div class="wk-next">Дальше: ${EX[next.ex].e} ${EX[next.ex].n}${next.mode === 'reps' ? ` — ${next.v}${EX[next.ex].side ? ' на каждую сторону' : ''}` : ''}</div>` : ''}
      <div class="timer-btns"><button class="round-lg gray" data-action="wk-plus">+15 сек</button>
        <button class="round-lg accent" data-action="wk-next">Пропуск</button></div>`;
  } else {
    const x = EX[st.ex];
    const center = st.mode === 'time' ? `<div class="timer-ring">${ring(1, 240, 14, 'big')}<div class="timer-time" id="wk-time"></div></div>`
      : `<div class="wk-reps"><b>${st.v}</b><span>${plural(st.v, 'повторение', 'повторения', 'повторений')}${x.side ? '<br>на каждую сторону' : ''}</span></div>`;
    body = `<div class="timer-emoji">${x.e}</div><div class="timer-name">${esc(x.n)}</div>
      ${st.label ? `<div class="wk-label">${esc(st.label)}</div>` : ''}
      ${center}
      <div class="wk-desc">${esc(x.d)}</div>
      <div class="timer-btns">${st.mode === 'time'
        ? `<button class="round-lg gray" id="wk-pause" data-action="wk-pause">${W.running ? 'Пауза' : 'Дальше'}</button><button class="round-lg accent" data-action="wk-next">Готово</button>`
        : `<button class="round-lg gray" data-action="wk-prev">Назад</button><button class="round-lg accent" data-action="wk-next">Готово</button>`}</div>`;
  }
  o.innerHTML = `<div class="timer-box">${top}${body}</div>`;
  wkTick();
}
function wkTick() {
  const W = ui.wk; if (!W) return;
  const st = W.steps[W.i];
  if (!W.total) return; // упражнение на повторения — ждём «Готово»
  let left = W.running ? W.endAt - Date.now() : W.left;
  if (left < 0) left = 0;
  const s = Math.ceil(left / 1000);
  const t = $('#wk-time'); if (t) t.textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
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
  if (paid < 2) addLedger({ kind: 'workout', ref: 'wk|' + rec.id, date: day, amount: WORKOUT_POINTS, note: `${p.e} ${W.title}` });
  let bonusText = '';
  if (W.isProg && p.weeks) {
    S.sport.done++;
    if (S.sport.done >= progTotal(p)) {
      addLedger({ kind: 'workout', ref: 'prog|' + p.id + '|' + rec.id, date: day, amount: PROGRAM_BONUS, note: `🏆 Программа «${p.name}» пройдена` });
      bonusText = ` Программа пройдена целиком: +${PROGRAM_BONUS} ★!`;
      S.sport.finished = (S.sport.finished || 0) + 1;
      S.sport.done = 0; // можно пройти ещё раз
    }
  }
  wkCloseUi();
  commit(lv);
  celebrate(bonusText ? '🏆' : '💪', bonusText ? 'Программа пройдена!' : 'Тренировка сделана!',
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
  const root = $('#sheet-root');
  if (!root.classList.contains('open')) return;
  root.classList.remove('show');
  document.body.classList.remove('noscroll');
  setTimeout(() => { if (!root.classList.contains('show')) { root.classList.remove('open'); root.innerHTML = ''; } }, 300);
}
function confirmSheet({ emoji = '', title, text = '', ok = 'OK', danger = false }, onOk) {
  ui.confirmCb = onOk;
  openSheet(`<div class="alert">${emoji ? `<div class="alert-emoji">${emoji}</div>` : ''}<div class="alert-title">${title}</div>
    ${text ? `<div class="alert-text">${text}</div>` : ''}
    <button class="btn ${danger ? 'danger' : 'primary'}" data-action="confirm-ok">${ok}</button>
    <button class="btn plain" data-action="close-sheet">Отмена</button></div>`);
}

/* ----- Меню дела ----- */
function habitMenuHtml(h) {
  const k = ui.day, e = entry(k, h.id) || {}, done = !!e.done, skip = !!e.skip;
  const item = (a, label, cls = '') => `<button class="menu-item ${cls}" data-action="${a}" data-id="${h.id}">${label}</button>`;
  return `
    <div class="menu-head"><div class="menu-emoji">${esc(h.emoji)}</div><div class="menu-title">${esc(h.name)}</div>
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
function openHabitEditor(id) {
  const h = id ? findHabit(id) : null;
  ui.edit = h ? JSON.parse(JSON.stringify(h)) : {
    id: null, name: '', emoji: '⭐️', type: 'check', target: 1, unit: '', days: [1, 2, 3, 4, 5, 6, 7],
    part: 'any', points: 5, remind: '',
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
    <div class="emoji-big">${esc(h.emoji)}</div>
    <div class="group"><input id="f-name" class="field" placeholder="Например: Выпить таблетки" value="${esc(h.name)}" maxlength="40"></div>

    <div class="group-title">Значок</div>
    <div class="emoji-grid">${EMOJIS.map((e) => `<button class="em ${e === h.emoji ? 'sel' : ''}" data-action="pick-emoji" data-e="${e}">${e}</button>`).join('')}</div>

    <div class="group-title">Как отмечать</div>
    ${seg('type', [['check', 'Галочка'], ['count', 'Счётчик'], ['timer', 'Таймер']], h.type)}
    ${h.type === 'count' ? `<div class="group">
      <label class="cell">Сколько раз<input id="f-target" type="number" inputmode="numeric" min="1" max="999" value="${h.target}"></label>
      <label class="cell">Чего<input id="f-unit" placeholder="стаканов" value="${esc(h.unit)}" maxlength="15"></label></div>
      <div class="hint">Например: 8 стаканов воды. Нажимаете +1, и когда наберётся 8 — дело выполнено.</div>` : ''}
    ${h.type === 'timer' ? `<div class="group"><label class="cell">Сколько минут<input id="f-min" type="number" inputmode="numeric" min="1" max="240" value="${Math.max(1, Math.round(h.target / 60))}"></label></div>
      <div class="hint">Запускаете таймер — когда время выйдет, дело отметится само.</div>` : ''}

    <div class="group-title">Время суток</div>
    ${seg('part', PARTS.map((p) => [p.id, p.short]), h.part)}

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
  closeSheet();
  commit();
  toast('Сохранено');
}

/* ----- Редактор награды ----- */
function openRewardEditor(id) {
  const r = id ? S.rewards.find((x) => x.id === id) : null;
  ui.redit = r ? { ...r } : { id: null, name: '', emoji: '🎁', price: 500 };
  openSheet(rewardEditorHtml());
}
function rewardEditorHtml() {
  const r = ui.redit;
  return `
    <div class="sheet-head"><button class="link" data-action="close-sheet">Отмена</button>
      <div class="sheet-title">${r.id ? 'Награда' : 'Новая награда'}</div>
      <button class="link strong" data-action="reward-save">Готово</button></div>
    <div class="emoji-big">${esc(r.emoji)}</div>
    <div class="group"><input id="r-name" class="field" placeholder="Например: Новые наушники" value="${esc(r.name)}" maxlength="40"></div>
    <div class="group-title">Значок</div>
    <div class="emoji-grid">${REWARD_EMOJIS.map((e) => `<button class="em ${e === r.emoji ? 'sel' : ''}" data-action="pick-remoji" data-e="${e}">${e}</button>`).join('')}</div>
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
      <div class="timer-emoji">${esc(h.emoji)}</div><div class="timer-name">${esc(h.name)}</div>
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
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
}
function celebrate(emoji, title, text) {
  const c = $('#celebrate');
  c.innerHTML = `<div class="cel-box"><div class="cel-emoji">${emoji}</div><div class="cel-title">${esc(title)}</div>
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
function applyTheme() {
  const s = S.settings, root = document.documentElement;
  if (s.theme === 'auto') root.removeAttribute('data-theme'); else root.dataset.theme = s.theme;
  root.style.setProperty('--accent', ACCENTS[s.accent] || ACCENTS.orange);
  const dark = s.theme === 'dark' || (s.theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  $('#meta-theme').setAttribute('content', dark ? '#000000' : '#F2F2F7');
}

/* =========================================================
   КОПИЯ ДАННЫХ
   ========================================================= */
async function exportData() {
  const name = `kachalka-${todayKey()}.json`;
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
  try {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Копия Качалки' });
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
    try { data = JSON.parse(reader.result); } catch (e) { toast('Это не файл копии Качалки'); return; }
    if (!data || !Array.isArray(data.habits) || !data.log) { toast('Это не файл копии Качалки'); return; }
    confirmSheet({ emoji: '📥', title: 'Загрузить копию?', text: 'Текущие данные в приложении заменятся данными из файла.', ok: 'Загрузить' }, () => {
      S = normalize(data); save(); ui.day = todayKey(); render(); toast('Копия загружена');
    });
  };
  reader.readAsText(file);
}

/* =========================================================
   НАЖАТИЯ
   ========================================================= */
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const a = el.dataset.action, id = el.dataset.id;
  const h = id ? findHabit(id) : null;
  const lv = levelInfo().i;
  const k = ui.day;

  switch (a) {
    /* навигация */
    case 'tab': ui.tab = el.dataset.tab; if (ui.tab === 'rewards') { ui.tab = 'progress'; ui.progView = 'rewards'; } if (ui.tab === 'today') ui.day = todayKey(); ui.spPicking = false; render(); window.scrollTo(0, 0); break;
    case 'pick-day': ui.day = el.dataset.day; render(); break;
    case 'go-today': ui.day = todayKey(); render(); break;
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
      confirmSheet({ emoji: '🗑️', title: `Удалить «${esc(name)}»?`, text: 'Дело пропадёт из списка. Заработанные очки и история останутся.', ok: 'Удалить', danger: true }, () => {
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
      const r = ui.redit; if (!r || !r.id) break;
      confirmSheet({ emoji: '🗑️', title: `Удалить «${esc(r.name)}»?`, text: 'Награда пропадёт из магазина. Очки останутся на счету.', ok: 'Удалить', danger: true }, () => {
        S.rewards = S.rewards.filter((x) => x.id !== r.id); ui.redit = null; commit();
      });
      break;
    }
    case 'reward-get': {
      const r = S.rewards.find((x) => x.id === id); if (!r) break;
      if (balance() < r.price) { toast('Пока не хватает очков'); break; }
      confirmSheet({ emoji: r.emoji, title: `Получить «${esc(r.name)}»?`, text: `С вашего счёта спишется ★ ${fmtNum(r.price)}. Останется ★ ${fmtNum(balance() - r.price)}.`, ok: `Получить за ★ ${fmtNum(r.price)}` }, () => {
        addLedger({ kind: 'spend', ref: 'spend|' + uid(), date: todayKey(), amount: -r.price, note: r.emoji + ' ' + r.name });
        commit();
        celebrate(r.emoji, `«${r.name}» — ваше!`, 'Вы это честно заработали. Наслаждайтесь!');
      });
      break;
    }

    /* настройки */
    case 'theme': S.settings.theme = el.dataset.v; save(); render(); break;
    case 'accent': S.settings.accent = el.dataset.v; save(); render(); break;
    case 'export': exportData(); break;
    case 'import': $('#import-file').click(); break;
    case 'prog-view': ui.progView = el.dataset.v; render(); break;
    case 'sp-start': startWorkout(el.dataset.p); break;
    case 'sp-change': ui.spPicking = true; render(); break;
    case 'sp-change-cancel': ui.spPicking = false; render(); break;
    case 'sp-prog': openSheet(progSheetHtml(el.dataset.p)); break;
    case 'sp-choose': {
      const pid = el.dataset.p;
      if (S.sport.prog !== pid) { S.sport.prog = pid; S.sport.done = 0; S.sport.started = todayKey(); }
      ui.spPicking = false; closeSheet(); save(); render(); window.scrollTo(0, 0);
      toast(`${findProg(pid).e} Программа выбрана`); break;
    }
    case 'sp-filter': ui.exFilter = el.dataset.v; render(); break;
    case 'sp-ex': openSheet(exSheetHtml(id)); break;
    case 'sp-rday': {
      const d = Number(el.dataset.d), r = S.settings.sport.rDays;
      S.settings.sport.rDays = r.includes(d) ? r.filter((x) => x !== d) : [...r, d].sort();
      save(); render(); break;
    }
    case 'wk-next': wkNext(); break;
    case 'wk-prev': wkPrev(); break;
    case 'wk-pause': wkPause(); break;
    case 'wk-plus': if (ui.wk) { ui.wk.total += 15000; if (ui.wk.running) ui.wk.endAt += 15000; else ui.wk.left += 15000; wkTick(); } break;
    case 'wk-close': {
      if (ui.wk) ui.wk.running && wkPause();
      confirmSheet({ emoji: '🏁', title: 'Закончить тренировку?', text: 'Незаконченная тренировка не попадёт в журнал. Можно продолжить с того же места.', ok: 'Закончить', danger: true }, wkCloseUi);
      break;
    }
    case 'w-new': openWeightEditor(null); break;
    case 'w-edit': openWeightEditor(id); break;
    case 'w-save': saveWeight(lv); break;
    case 'w-delete': {
      const wid = ui.wEdit && ui.wEdit.id; if (!wid) break;
      confirmSheet({ emoji: '🗑️', title: 'Удалить запись веса?', text: 'Запись пропадёт, очки за неё спишутся.', ok: 'Удалить', danger: true }, () => {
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
    case 'g-new': openGoalEditor(null); break;
    case 'g-open': openGoal(id); break;
    case 'g-edit': openGoalEditor(id); break;
    case 'g-emoji': syncGoalFields(); ui.gEdit.emoji = el.dataset.e; updateSheet(goalEditorHtml()); break;
    case 'g-save': saveGoal(); break;
    case 'g-delete': {
      const gid = ui.gEdit && ui.gEdit.id; if (!gid) break;
      const g = findGoal(gid);
      confirmSheet({ emoji: '🗑️', title: `Удалить «${esc(g.name)}»?`, text: 'Цель и её шаги пропадут. Заработанные очки останутся.', ok: 'Удалить', danger: true }, () => {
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
      const bid = ui.bpEdit && ui.bpEdit.id; if (!bid) break;
      confirmSheet({ emoji: '🗑️', title: 'Удалить измерение?', text: 'Запись пропадёт из дневника, очки за неё спишутся.', ok: 'Удалить', danger: true }, () => {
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
      confirmSheet({ emoji: '🔕', title: 'Выключить уведомления?', text: 'Напоминания и вечерняя сводка перестанут приходить. Включить снова можно в любой момент.', ok: 'Выключить', danger: true }, pushDisable);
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

document.addEventListener('change', (ev) => {
  if (ev.target.id === 's-name') { S.settings.name = ev.target.value.trim().slice(0, 20); save(); }
  if (ev.target.id === 'import-file' && ev.target.files[0]) { importData(ev.target.files[0]); ev.target.value = ''; }
  const pp = S.settings.push;
  if (ev.target.id === 'p-summary') { pp.summary = ev.target.value || ''; save(); }
  if (ev.target.id === 'w-goal') setWeightGoal(ev.target.value || '');
  if (ev.target.id === 'sp-rtime') { S.settings.sport.rTime = ev.target.value || ''; save(); render(); }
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
    if (ui.day === ui.lastToday) ui.day = t;
    ui.lastToday = t;
    render();
  }
  if (ui.timer) timerTick();
  if (ui.wk) wkTick();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkNewDay(); pushSync(); checkUpdate(); if (ui.wk) keepAwake(true); } });
window.addEventListener('online', () => pushSync());
setInterval(checkNewDay, 60000);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ---------- Запуск ---------- */
load();
render();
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
