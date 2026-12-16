const APP_VER = 'v79';
const nowTime12 = () => { const n = new Date(), h = n.getHours(); return ((h % 12) || 12) + ':' + String(n.getMinutes()).padStart(2, '0') + ' ' + (h >= 12 ? 'PM' : 'AM'); };
const $ = s => document.querySelector(s),
      RM = matchMedia('(prefers-reduced-motion:reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
      rb = (o, d) => (1 - 1 / (o * 0.55 / d + 1)) * d;
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const WK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WKF = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const f1 = (v, d) => (+v).toFixed(d).replace(/\.0$/, '');

/* Custom Cute Confirm Dialog (never uses native confirm()) */
let cfmCb = null;
function askConfirm(msg, onYes) {
  const el = $('#cfm');
  if (!el) return;
  $('#cfm-msg').textContent = msg;
  cfmCb = onYes;
  el.inert = false;
  el.classList.add('on');
  el.setAttribute('aria-hidden', 'false');
}
function closeCfm() {
  const el = $('#cfm');
  if (!el) return;
  el.classList.remove('on');
  el.setAttribute('aria-hidden', 'true');
  el.inert = true;
  cfmCb = null;
}
$('#cfm-no').onclick = closeCfm;
$('#cfm-yes').onclick = () => { const fn = cfmCb; closeCfm(); if (fn) fn(); };
$('#cfm').addEventListener('click', e => { if (e.target === $('#cfm')) closeCfm(); });

/* Press-and-Hold Edit / Delete Menu */
let ctxEdCb = null, ctxDelCb = null, lpFired = false;
function openCtx(title, onEdit, onDel) {
  const el = $('#ctx');
  if (!el) return;
  $('#ctx-t').textContent = title || 'Options';
  ctxEdCb = onEdit;
  ctxDelCb = onDel;
  el.inert = false;
  el.classList.add('on');
  el.setAttribute('aria-hidden', 'false');
}
function closeCtx() {
  const el = $('#ctx');
  if (!el) return;
  el.classList.remove('on');
  el.setAttribute('aria-hidden', 'true');
  el.inert = true;
  ctxEdCb = ctxDelCb = null;
}
$('#ctx-no').onclick = closeCtx;
$('#ctx-ed').onclick = () => { const fn = ctxEdCb; closeCtx(); if (fn) fn(); };
$('#ctx-del').onclick = () => { const fn = ctxDelCb; closeCtx(); if (fn) fn(); };
$('#ctx').addEventListener('click', e => { if (e.target === $('#ctx')) closeCtx(); });

/* Spring physics helper */
function Spring(x, fn) {
  return {
    x, v: 0, raf: 0,
    stop() { cancelAnimationFrame(this.raf); this.raf = 0; },
    set(n) { this.stop(); this.x = n; fn(n); },
    to(t, d = 1, r = 0.4) {
      this.stop();
      if (RM.matches) { this.x = t; this.v = 0; fn(t); return; }
      const k = (2 * Math.PI / r) ** 2, c = 4 * Math.PI * d / r;
      let last = performance.now();
      const step = now => {
        const dt = Math.min((now - last) / 1e3, 0.032);
        last = now;
        const m = Math.ceil(dt / 0.004) || 1, h = dt / m;
        for (let i = 0; i < m; i++) {
          this.v += (-k * (this.x - t) - c * this.v) * h;
          this.x += this.v * h;
        }
        if (Math.abs(this.x - t) < 0.15 && Math.abs(this.v) < 2) {
          this.x = t; this.v = 0; fn(t); this.raf = 0;
        } else {
          fn(this.x);
          this.raf = requestAnimationFrame(step);
        }
      };
      this.raf = requestAnimationFrame(step);
    }
  };
}

let hist = [];
const push = (p, t) => { hist.push([p, t]); while (hist.length > 2 && t - hist[0][1] > 100) hist.shift(); };
const vel = () => { const a = hist[0], b = hist[hist.length - 1], dt = b[1] - a[1]; return dt > 8 ? (b[0] - a[0]) / dt * 1e3 : 0; };
const PROJ = 0.099;

let toastUndoCb = null;
function showToast(msg, undoFn = null) {
  const t = $('#toast');
  if (!t) return;
  toastUndoCb = typeof undoFn === 'function' ? undoFn : null;
  if (toastUndoCb) {
    t.classList.add('has-undo');
    t.innerHTML = `<span>${esc(msg)}</span><button type="button" class="toast-undo" data-a="toastUndo">Undo</button>`;
  } else {
    t.classList.remove('has-undo');
    t.textContent = msg;
  }
  t.classList.add('on');
  clearTimeout(t._tm);
  const dur = toastUndoCb ? 3600 : (1900 + Math.min(1800, String(msg).length * 30));
  t._tm = setTimeout(() => { t.classList.remove('on'); toastUndoCb = null; }, dur);
}

/* ---------- ISO Week & State Persistence ('fitday2') ---------- */
const K = 'fitday2';
const wd = () => (new Date().getDay() + 6) % 7;
function isoWeekKey(d = new Date()) {
  const dt = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (dt.getDay() + 6) % 7;
  dt.setDate(dt.getDate() - day + 3);
  const firstThu = new Date(dt.getFullYear(), 0, 4);
  const wk = 1 + Math.round(((dt - firstThu) / 86400000 - 3 + ((firstThu.getDay() + 6) % 7)) / 7);
  return dt.getFullYear() + '-W' + (wk < 10 ? '0' + wk : wk);
}

let S;
try { S = JSON.parse(localStorage.getItem(K)); } catch (e) { try { localStorage.setItem(K + '.corrupt', localStorage.getItem(K) || ''); } catch (e2) {} }
if (!S || typeof S !== 'object' || Array.isArray(S)) S = {};

function sanitizeData(d) {
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  ['done', 'doneAt', 'waters', 'archive', 'rdone', 'rdoneAt', 'skdone', 'cl', 'log', 'workouts', 'gentle', 'moods'].forEach(k => d[k] = obj(d[k]));
  const okNum = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  Object.keys(d.log).forEach(k => { d.log[k] = Array.isArray(d.log[k]) ? d.log[k].filter(e => e && Array.isArray(e.b) && e.b.length === 4 && e.b.every(okNum) && okNum(e.g) && e.g > 0 && typeof e.n === 'string') : []; });
  Object.keys(d.workouts).forEach(k => {
    const w = d.workouts[k];
    if (!w || typeof w !== 'object' || !Array.isArray(w.e)) delete d.workouts[k];
    else w.e = w.e.filter(e => Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'number' && e[1] >= 1);
  });
  const okF = x => x && typeof x.n === 'string' && Array.isArray(x.b) && x.b.length === 4 && x.b.every(okNum);
  d.sm = (Array.isArray(d.sm) ? d.sm : []).filter(m => m && typeof m.n === 'string' && Array.isArray(m.items) && m.items.every(e => okF(e) && okNum(e.g) && e.g > 0));
  if (d.cyc && typeof d.cyc === 'object') {
    const days = d.cyc.days && typeof d.cyc.days === 'object' && !Array.isArray(d.cyc.days) ? d.cyc.days : {};
    const cleanDays = {};
    Object.keys(days).forEach(k => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !days[k] || typeof days[k] !== 'object') return;
      const v = days[k], o = {};
      if (v.p) o.p = 1;
      if (Object.keys(o).length) cleanDays[k] = o;
    });
    const starts = (Array.isArray(d.cyc.starts) ? d.cyc.starts : []).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x));
    d.cyc = { on: d.cyc.on ? 1 : 0, starts, mig: d.cyc.mig ? 1 : 0, days: cleanDays, baseLen: clamp(Math.round(+d.cyc.baseLen || 28), 21, 40), basePer: clamp(Math.round(+d.cyc.basePer || 5), 2, 10) };
  } else {
    d.cyc = { on: 0, starts: [], days: {}, baseLen: 28, basePer: 5 };
  }
  d.cf = (Array.isArray(d.cf) ? d.cf : []).filter(okF); d.rf = (Array.isArray(d.rf) ? d.rf : []).filter(okF); d.pf = (Array.isArray(d.pf) ? d.pf : []).filter(okF).slice(0, 6);
  d.meas = (Array.isArray(d.meas) ? d.meas : []).filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.d)).map(x => { const o = { d: x.d }; ['waist', 'hips', 'chest', 'thigh', 'arm'].forEach(k => { if (typeof x[k] === 'number' && isFinite(x[k])) o[k] = x[k]; }); return o; });
  d.weights = (Array.isArray(d.weights) ? d.weights : []).filter(x => x && typeof x.w === 'number' && Number.isFinite(x.w) && /^\d{4}-\d{2}-\d{2}$/.test(x.d)).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  return d;
}
function initOrMigrate() {
  sanitizeData(S);
  if (S.measU !== 'in') {
    S.meas.forEach(x => ['waist', 'hips', 'chest', 'thigh', 'arm'].forEach(k => { if (typeof x[k] === 'number') x[k] = Math.round(x[k] / 2.54 * 10) / 10; }));
    S.measU = 'in';
  }
  const curWk = isoWeekKey(), curDay = new Date().toDateString(), todayIdx = wd();
  S.goal = S.goal === 1800 && S.v !== 4 ? 0 : (S.goal || 0);
  S.done = S.done || {};
  S.doneAt = S.doneAt || {};
  S.waters = S.waters || {};
  S.workouts = S.workouts || {};
  S.weights = Array.isArray(S.weights) ? S.weights : [];
  S.prof = S.prof && typeof S.prof === 'object' ? S.prof : {};
  S.archive = S.archive || {};
  if (!S.wk) S.wk = isoWeekKey();

  if (S.v !== 4) {
    if (typeof S.water === 'number' && S.water > 0) S.waters[todayIdx] = S.water;
    S.v = 4;
    S.wk = curWk;
    S.day = curDay;
    S.pd = todayIdx;
    S.mp = todayIdx;
  }
  const okIdx = v => Number.isInteger(v) && v >= 0 && v <= 6;
  const sharedDay = okIdx(S.rp) ? S.rp : todayIdx;
  S.rp = S.sp = S.pd = S.mp = sharedDay;
  if (!Array.isArray(S.routine) || (!S.routine.length && !S.rtDefSeeded)) {
    const all = [0, 1, 2, 3, 4, 5, 6];
    S.routine = [
      { id: 201, ic: '🧴', n: 'Morning Skincare', note: '', s: '07:30', e: '07:45', d: [...all], link: 'sk_am' },
      { id: 202, ic: '💪', n: 'Daily Workout', note: '', s: '18:00', e: '18:30', d: [...all], link: 'ex' },
      { id: 203, ic: '🌙', n: 'Night Skincare', note: '', s: '22:00', e: '22:15', d: [...all], link: 'sk_pm' }
    ];
    S.rtDefSeeded = 1;
  } else if (!S.rtDefSeeded) {
    S.rtDefSeeded = 1;
  }
  S.rdone = S.rdone && typeof S.rdone === 'object' && !Array.isArray(S.rdone) ? S.rdone : {};
  S.rdoneAt = S.rdoneAt && typeof S.rdoneAt === 'object' && !Array.isArray(S.rdoneAt) ? S.rdoneAt : {};
  if (!Array.isArray(S.skin)) {
    const all = [0, 1, 2, 3, 4, 5, 6];
    S.skin = [
      { id: 101, ic: '🧼', n: 'Cleanser', t: 'am', d: all }, { id: 102, ic: '💧', n: 'Serum', t: 'am', d: all },
      { id: 103, ic: '🧴', n: 'Moisturizer', t: 'am', d: all }, { id: 104, ic: '☀️', n: 'Sunscreen', t: 'am', d: all },
      { id: 105, ic: '🧼', n: 'Cleanser', t: 'pm', d: all }, { id: 106, ic: '💧', n: 'Serum / treatment', t: 'pm', d: all },
      { id: 107, ic: '🧴', n: 'Moisturizer', t: 'pm', d: all }, { id: 108, ic: '🫧', n: 'Gentle exfoliation', t: 'wk', d: [6] },
      { id: 109, ic: '🎭', n: 'Face mask', t: 'wk', d: [2] }
    ];
  }
  S.skdone = S.skdone && typeof S.skdone === 'object' && !Array.isArray(S.skdone) ? S.skdone : {};
  if (S.goal !== 0 && !(S.goal >= 1200 && S.goal <= 4000)) S.goal = 0;
  if (!S.gm) S.gm = 'keep';
  if (!S.pet || typeof S.pet !== 'object') S.pet = { happy: 76, treats: 3, xp: 0, hide: 0, gear: 'auto', pos: null };
  if (typeof S.pet.happy !== 'number') S.pet.happy = 76;
  if (typeof S.pet.treats !== 'number') S.pet.treats = 3;
  if (typeof S.pet.xp !== 'number') S.pet.xp = 0;
  if (!S.pet.gear || S.pet.gear === 'headband') S.pet.gear = 'auto';
}
initOrMigrate();

function roll() {
  const curWk = isoWeekKey(), curDay = new Date().toDateString(), todayIdx = wd();
  let changed = 0;
  if (S.wk && S.wk !== curWk) {
    S.lw = weekSummary(S.wk); S.lw.wk = S.wk; setTimeout(() => showToast('Your weekly summary is ready 📊'), 2500);
    S.archive[S.wk] = { done: { ...S.done }, doneAt: { ...S.doneAt }, log: { ...S.log }, waters: { ...S.waters }, rdone: { ...S.rdone }, rdoneAt: { ...S.rdoneAt }, skdone: { ...S.skdone }, moods: { ...S.moods }, gentle: { ...S.gentle } };
    const archKeys = Object.keys(S.archive).sort();
    while (archKeys.length > 2) delete S.archive[archKeys.shift()];
    S.done = {}; S.doneAt = {}; S.waters = {}; S.log = {}; S.rdone = {}; S.rdoneAt = {}; S.skdone = {}; S.moods = {}; S.gentle = {};
    S.wk = curWk;
    changed = 1;
  }
  if (S.day !== curDay) {
    S.day = curDay;
    S.pd = todayIdx; S.mp = todayIdx; S.rp = todayIdx; S.sp = todayIdx;
    changed = 1;
  }
  if (typeof petDailyTick === 'function' && petDailyTick()) changed = 1;
  return changed;
}

/* 2 Switchable Kawaii Pastel Palettes */
const PALS = [
  ['strawberry', '🍓 Strawberry Milk'],
  ['lavender', '💜 Lavender Cloud']
];

function applyPalette(p) {
  if (!p || p === 'strawberry' || !PALS.some(x => x[0] === p)) {
    S.palette = 'strawberry';
    document.documentElement.removeAttribute('data-palette');
  } else {
    S.palette = p;
    document.documentElement.setAttribute('data-palette', p);
  }
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = S.palette === 'lavender' ? '#f8f4ff' : '#fff3f7';
}
applyPalette(S.palette);

const save = () => { try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) { showToast('Couldn’t save: storage is full or blocked'); } };

/* ---------- Workout & Women-Only Video Data ---------- */
const KCAL = {
  'Incline Push-ups': 6, 'Doorframe Rows': 7, 'Pike Push-ups': 7, 'Chair Tricep Dips': 6,
  'Superman W-Pulls': 5, 'Plank Shoulder Taps': 8,
  'Bodyweight Squats': 8, 'Reverse Lunges': 10, 'Single-Leg Glute Bridges': 6,
  'Glute Bridge Walkouts': 7, 'Wall Sit': 5, 'Calf Raises': 4,
  'Forearm Plank': 4, 'Dead-Bug': 5, 'Side Plank': 4,
  'Step Jacks': 7, 'High Knees (or Marching)': 6, 'Russian Twists': 5,
  'Leisurely walk': 130, 'Plank to Downward Dog': 7, 'Gentle stretching': 25
};
const kps = (name, custom) => (typeof custom === 'number' && isFinite(custom) && custom >= 0) ? custom : (KCAL[name] || 6);
/* Exercise-specific rep pacer: [targetReps, secPerRep] */
const PACE = {
  'Incline Push-ups': [12, 4.5],
  'Doorframe Rows': [12, 3.5],
  'Pike Push-ups': [10, 4.0],
  'Chair Tricep Dips': [12, 3.5],
  'Superman W-Pulls': [12, 4.0],
  'Plank Shoulder Taps': [14, 2.5],
  'Bodyweight Squats': [16, 4.0],
  'Reverse Lunges': [20, 3.0],
  'Single-Leg Glute Bridges': [12, 3.5],
  'Glute Bridge Walkouts': [10, 5.5],
  'Calf Raises': [16, 3.5],
  'Dead-Bug': [20, 3.5],
  'Russian Twists': [18, 2.0],
  'Plank to Downward Dog': [10, 5.0]
};
function paceFor(e) {
  if (PACE[e[0]]) return PACE[e[0]];
  const m = String(e[2] || '').match(/\d+/);
  const reps = clamp(m ? +m[0] : 12, 4, 60);
  const s = /slow/i.test(e[2] || '') ? 5.0 : /tap|twist|fast/i.test((e[0] || '') + ' ' + (e[2] || '')) ? 2.5 : 3.5;
  return [reps, s];
}
function parseYtId(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : '';
}

/* Verified women-only exercise demo videos */
const YT = {
  'Incline Push-ups': 'eauFgFu-zAs',
  'Doorframe Rows': '7uSfUJ89wck',
  'Pike Push-ups': '3tV4UxacqoQ',
  'Chair Tricep Dips': 'N3hB8rDErZI',
  'Superman W-Pulls': '7vtfGaNSsPw',
  'Plank Shoulder Taps': 'HN6zDgjoKGc',
  'Bodyweight Squats': '3fl7uYmiMVw',
  'Reverse Lunges': 'cPCLYMxjqwA',
  'Single-Leg Glute Bridges': '2sg3vqnE8qE',
  'Glute Bridge Walkouts': '4u1rpuxDYd8',
  'Wall Sit': 'lwi8mLQ3v3o',
  'Calf Raises': 'fZYTVO9-Ggk',
  'Forearm Plank': 'VWPXqX17lOo',
  'Dead-Bug': 'Q-p4VAxWy08',
  'Side Plank': 'BFOyHDlY2UE',
  'Step Jacks': '7Pxr4xOrhNk',
  'High Knees (or Marching)': '82pdtHaANGk',
  'Russian Twists': '3Sa67AQb62Y',
  'Leisurely walk': '1Ps02EDPwUM',
  'Plank to Downward Dog': '59al36qfnU4',
  'Gentle stretching': '1-p3_lgQ8k0'
};

function openVid(name, customYt) {
  const id = customYt || YT[name];
  if (!id) { showToast('No video for this one yet — tap ✎ Edit to add a YouTube link'); return; }
  $('#vid-t').textContent = name;
  const local = !/^https?:$/.test(location.protocol);
  $('#vid').classList.toggle('local', local);
  $('#vid-f').src = local
    ? 'about:blank'
    : 'https://www.youtube-nocookie.com/embed/' + id +
      '?autoplay=1&rel=0&playsinline=1&modestbranding=1&iv_load_policy=3&loop=1&playlist=' + id +
      '&origin=' + encodeURIComponent(location.origin);
  $('#vid-l').href = $('#vid-l2').href = (customYt ? 'https://www.youtube.com/watch?v=' : 'https://www.youtube.com/shorts/') + id;
  $('#vid').inert = false;
  $('#vid').classList.add('on');
  $('#vid').setAttribute('aria-hidden', 'false');
}
function closeVid() {
  const v = $('#vid');
  if (!v) return;
  v.classList.remove('on');
  v.setAttribute('aria-hidden', 'true');
  v.inert = true;
  $('#vid-f').src = 'about:blank';
}

const UP_EX = [
  ['Incline Push-ups', 4, '10–15 reps', 'Hands on a sturdy counter, chair, or bed edge. Lower for 3 s, push up smoothly.'],
  ['Doorframe Rows', 4, '10–14 reps', 'Hold both sides of a doorframe, lean back with a straight body, and pull your chest toward the frame.'],
  ['Pike Push-ups', 3, '8–12 reps', 'Hips high in an inverted V, bend elbows to lower the top of your head toward the floor, then press back up.'],
  ['Chair Tricep Dips', 3, '10–14 reps', 'Hands on a sturdy chair or bed edge, knees bent, keep your back close to the edge.'],
  ['Superman W-Pulls', 3, '12–15 reps', 'Lie face down, lift chest slightly, and pull elbows back into a “W”, squeezing shoulder blades for 1 s.'],
  ['Plank Shoulder Taps', 3, '12–16 taps', 'High plank with feet slightly wider; tap opposite shoulder slowly while keeping hips steady.']
];
const LO_EX = [
  ['Bodyweight Squats', 4, '15–20 reps', 'Chest tall, hips back, take 3 seconds to lower and 1 second to stand.'],
  ['Reverse Lunges', 4, '10–12 reps per leg', 'Step backward gently to keep pressure off your knees; hold a wall or chair lightly if needed.'],
  ['Single-Leg Glute Bridges', 3, '10–12 reps per leg', 'One heel planted, other knee lifted; drive through your heel and squeeze glutes at the top.'],
  ['Glute Bridge Walkouts', 3, '8–12 reps', 'Lift into a glute bridge, take 2–3 small heel steps forward, walk back in, and lower.'],
  ['Wall Sit', 3, '35–45 s hold', 'Back flat against a wall, thighs near parallel, weight evenly through heels.', 40],
  ['Calf Raises', 3, '15–20 reps', 'Rise slowly onto your toes, pause 1 second at the top, and lower with control.']
];
const AB_EX = [
  ['Forearm Plank', 3, '40–60 s hold', 'Elbows under shoulders, squeeze glutes, keep hips level. Drop to knees anytime form dips.', 45],
  ['Dead-Bug', 3, '10–12 reps per side', 'On your back with knees at 90°, slowly extend opposite arm and leg while keeping lower back pressed down.'],
  ['Side Plank', 3, '25–35 s per side', 'Stack knees (easier) or feet (harder) and lift your hips into a straight line.', 30],
  ['Step Jacks', 4, '45–60 s', 'Steady, brisk low-impact rhythm to raise your heart rate without jumping.', 50],
  ['High Knees (or Marching)', 4, '45–60 s', 'Lift knees toward hip height while pumping arms; march briskly for low impact.', 45],
  ['Russian Twists', 4, '16–20 reps', 'Sit tall with knees bent, lean back slightly with a neutral spine, and twist your torso side to side under control.']
];
const PR = [
  { t: 'Mon · Upper Body', n: 'Rest 45–60 s', r: '45–60 s', rs: 50, e: UP_EX },
  { t: 'Tue · Lower Body', n: 'Rest 45–60 s', r: '45–60 s', rs: 50, e: LO_EX },
  { t: 'Wed · Abs & Cardio', n: 'Rest 30–45 s', r: '30–45 s', rs: 40, e: AB_EX },
  { t: 'Thu · Upper Body (Repeat)', n: 'Rest 45–60 s', r: '45–60 s', rs: 50, e: UP_EX },
  { t: 'Fri · Lower Body (Repeat)', n: 'Rest 45–60 s', r: '45–60 s', rs: 50, e: LO_EX },
  { t: 'Sat · Abs & Cardio (Repeat)', n: 'Rest 30–45 s', r: '30–45 s', rs: 40, e: AB_EX },
  { t: 'Sun · Active Recovery', n: 'No resistance training', r: 'None', rs: 30, nr: 1, e: [['Leisurely walk', 1, '30–40 min', 'Outdoors at an easy, conversational pace.', 1800], ['Plank to Downward Dog', 2, '8–10 slow reps', 'Flow smoothly from high plank into downward dog, pressing heels gently toward the floor.'], ['Gentle stretching', 1, '10 min', 'Chest doorway stretch, hip flexor lunge, seated hamstring, and cat-cow.', 600]] }
];
const gKey = (day = wd(), wk = isoWeekKey()) => wk + '-' + day;
const isGentle = (day = wd(), wk = isoWeekKey()) => !!(S.gentle && S.gentle[gKey(day, wk)]);
const GENTLE_PLAN = {
  t: 'Gentle Day · Rest & Flow',
  n: 'No pressure today',
  r: 'None',
  rs: 30,
  nr: 1,
  gentle: 1,
  e: [
    ['Leisurely walk', 1, '10–20 min (optional)', 'Step outside for fresh air at whatever pace feels comforting.'],
    ['Gentle stretching', 1, '5–10 min (optional)', 'Neck rolls, child’s pose, cat-cow, and slow deep breaths.']
  ]
};
const EX_PAIR = { 0: 3, 1: 4, 2: 5, 3: 0, 4: 1, 5: 2 };
const getRawPlan = i => (S.workouts && S.workouts[i]) ? S.workouts[i] : PR[i];
const getPlan = (i, wk = isoWeekKey()) => isGentle(i, wk) ? GENTLE_PLAN : getRawPlan(i);
const exKey = (day, j, plan = getPlan(day)) => (plan && plan.gentle ? 'g' : '') + day + '-' + j;
const ensurePlan = i => {
  S.workouts = S.workouts || {};
  if (!S.workouts[i]) S.workouts[i] = { ...PR[i], e: PR[i].e.map(x => [...x]) };
  return S.workouts[i];
};

/* ---------- Rest & Hold Timer (Web Audio Chime) ---------- */
let TMR = { mode: 'timer', rem: 0, lbl: '', run: 0, iv: 0, end: 0, rep: 0, tot: 0, pace: 3.5, prep: 0, next: 0, left: 0 };
let AC = null;
function unlockAudio() {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
  } catch (e) {}
}
document.addEventListener('pointerdown', unlockAudio, { passive: true });
function beep() {
  if (S.mute) return;
  try {
    unlockAudio();
    if (!AC) return;
    const t0 = AC.currentTime;
    [587.33, 880].forEach((f, idx) => {
      const o = AC.createOscillator(), g = AC.createGain(), t = t0 + idx * 0.14;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.connect(g); g.connect(AC.destination);
      o.start(t); o.stop(t + 0.26);
    });
    vib([120, 60, 120]);
  } catch (e) {}
}
function fmtS(s) { const m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
function syncTbarBtns() {
  const btns = document.querySelectorAll('#tbar [data-a="tadj"]');
  if (btns.length >= 2) {
    const p = TMR.mode === 'pace';
    btns[0].textContent = p ? '-0.5s' : '-15s';
    btns[1].textContent = p ? '+0.5s' : '+15s';
  }
}
function tickTmr() {
  if (!TMR.run) return;
  if (TMR.mode === 'pace') {
    const now = Date.now();
    if (now < TMR.next) return;
    let tone = 0, done = false;
    while (now >= TMR.next) {
      if (TMR.prep > 0) {
        TMR.prep--;
        if (TMR.prep > 0) { TMR.next += 1000; tone = 520; }
        else { TMR.rep = 1; TMR.next += TMR.pace * 1000; tone = 740; }
      } else if (TMR.rep < TMR.tot) {
        TMR.rep++;
        TMR.next += TMR.pace * 1000;
        tone = 740;
      } else {
        done = true;
        break;
      }
    }
    if (done) {
      clearInterval(TMR.iv);
      TMR.run = 0; TMR.rem = 0; TMR.left = 0; wakeOff();
      updTmr();
      $('#tlbl').textContent = '✨ Set complete!';
      beep();
    } else {
      updTmr();
      if (tone) tick(tone);
    }
    return;
  }
  const r = Math.max(0, Math.ceil((TMR.end - Date.now()) / 1000));
  if (r !== TMR.rem) { TMR.rem = r; updTmr(); if (r > 0 && r <= 3) tick(); }
  if (r <= 0) {
    clearInterval(TMR.iv);
    TMR.run = 0; wakeOff();
    updTmr();
    $('#tlbl').textContent = '✨ Time is up!';
    beep();
  }
}
function startTmr(sec, lbl) {
  clearInterval(TMR.iv);
  TMR.mode = 'timer';
  TMR.rem = Math.max(5, sec);
  TMR.lbl = lbl || 'Rest Timer';
  TMR.run = 1;
  TMR.end = Date.now() + TMR.rem * 1000;
  syncTbarBtns();
  $('#tbar').classList.add('on'); if ($('#pet-dock')) $('#pet-dock').classList.add('lift'); if (typeof petSyncPos === 'function') petSyncPos(); wakeOn();
  updTmr();
  TMR.iv = setInterval(tickTmr, 250);
}
function startPace(reps, secPerRep, lbl) {
  clearInterval(TMR.iv);
  TMR.mode = 'pace';
  TMR.tot = clamp(+reps || 12, 1, 100);
  TMR.pace = clamp(+secPerRep || 3.5, 1.5, 8);
  TMR.rep = 0;
  TMR.prep = 3;
  TMR.rem = 1;
  TMR.left = 0;
  TMR.lbl = lbl || 'Rep Counter';
  TMR.run = 1;
  TMR.next = Date.now() + 1000;
  syncTbarBtns();
  $('#tbar').classList.add('on'); if ($('#pet-dock')) $('#pet-dock').classList.add('lift'); if (typeof petSyncPos === 'function') petSyncPos(); wakeOn();
  updTmr();
  tick(520);
  TMR.iv = setInterval(tickTmr, 100);
}
function updTmr() {
  if (TMR.mode === 'pace') {
    $('#tclk').textContent = TMR.rem <= 0 ? '✓ ' + TMR.tot + '/' + TMR.tot : (TMR.prep > 0 ? 'Ready · ' + TMR.prep : 'Rep ' + TMR.rep + '/' + TMR.tot);
    $('#tlbl').textContent = TMR.lbl + ' · ' + TMR.pace + 's/rep';
    $('#tpause').textContent = TMR.rem <= 0 ? 'Done' : (TMR.run ? 'Pause' : 'Resume');
    return;
  }
  $('#tclk').textContent = fmtS(TMR.rem);
  $('#tlbl').textContent = TMR.lbl;
  $('#tpause').textContent = TMR.rem <= 0 ? 'Done' : (TMR.run ? 'Pause' : 'Resume');
  const gc = $('#gw_clk');
  if (gc) {
    if (TMR.rem > 0 && TMR.run) gc.textContent = '⏱ ' + fmtS(TMR.rem) + ' rest';
    else if (isOpen && cfg === SH.guide) renderGuided();
  }
}
function stopTmr() {
  clearInterval(TMR.iv);
  TMR.run = 0; TMR.rem = 0; TMR.left = 0; TMR.mode = 'timer'; wakeOff();
  $('#tbar').classList.remove('on'); if ($('#pet-dock')) $('#pet-dock').classList.remove('lift'); if (typeof petSyncPos === 'function') petSyncPos();
}

/* ---------- Progress Rings ---------- */
const ring = id => { const c = $('#' + id); return Spring(0, p => { if (c) c.style.strokeDashoffset = 327 * (1 - clamp(p, 0, 100) / 100); }); };
const R1 = ring('r1'), R2 = ring('r2');

let cur = 0, activeExIdx = -1, exSyncOn = false;

function updateStatsOnly() {
  const D = getPlan(S.pd),
        tot = D.e.reduce((t, e) => t + e[1], 0),
        dn = D.e.reduce((t, e, j) => t + Math.min(e[1], S.done[exKey(S.pd, j, D)] || 0), 0),
        burn = Math.round(D.e.reduce((a, e, j) => a + Math.min(e[1], S.done[exKey(S.pd, j, D)] || 0) * kps(e[0], e[6]), 0));

  if ($('#c1')) {
    const perOpt = isPeriodDay(S.pd) && dn === 0;
    $('#c1').textContent = perOpt ? '💗' : (dn + '/' + tot);
    $('#c1').nextElementSibling.textContent = perOpt ? 'optional today' : (tot && dn === tot ? 'all done 🎉' : 'sets done');
  }
  if ($('#g1')) $('#g1').textContent = WK[S.pd] + (S.pd === wd() ? ' · Today' : '');
  if ($('#b1')) $('#b1').textContent = '⏱ ' + (S.rest > 0 && !D.nr ? S.rest + ' s ✎' : D.r + ' ✎');
  if ($('#d1')) $('#d1').textContent = '🔥 ' + burn + ' kcal';

  const FL = (S.log && S.log[S.mp]) || [], tk = calGoal();
  let eK = 0, eP = 0, eC = 0, eF = 0;
  FL.forEach(e => { const n = fdN(e.b, e.g); eK += n.k; eP += n.p; eC += n.c; eF += n.f; });
  eK = Math.round(eK); eP = Math.round(eP); eC = Math.round(eC); eF = Math.round(eF);
  const tp = Math.round(tk * .25 / 4), tc = Math.round(tk * .45 / 4), tf = Math.round(tk * .30 / 9), pct = clamp(eK / tk * 100, 0, 100);
  if ($('#c2')) { $('#c2').textContent = eK.toLocaleString(); $('#c2').nextElementSibling.textContent = 'kcal eaten'; }
  if ($('#g2')) { $('#g2').textContent = tk.toLocaleString() + ' ✎'; $('#g2').previousElementSibling.textContent = S.goal >= 1200 ? 'Daily goal' : 'Daily goal · auto'; }
  if ($('#b2')) $('#b2').textContent = eK > tk ? '+' + (eK - tk).toLocaleString() + ' over' : (tk - eK).toLocaleString();
  if ($('#l2')) $('#l2').textContent = FL.length;
  const mb = (nm, v, t, g) => `<div class="m-item"><div class="m-top"><span>${nm}</span><b>${v}/${t}g</b></div><div class="m-bar"><i style="width:${clamp(Math.round(v / t * 100), 0, 100)}%;background:${g}"></i></div></div>`;
  if ($('#mbars')) $('#mbars').innerHTML = mb('Protein', eP, tp, 'linear-gradient(90deg,#ff94b8,#ff5c93)') + mb('Carbs', eC, tc, 'linear-gradient(90deg,#cfb3ff,#a876ff)') + mb('Fat', eF, tf, 'linear-gradient(90deg,#ffc5a1,#ff9466)');

  renderDays();
  updateGlowRing();
  const gwBtn = $('#gw-cta');
  if (gwBtn) {
    gwBtn.textContent = tot && dn >= tot ? 'Workout Complete · Review' : (dn > 0 ? `▶ Resume Guided Workout (${dn}/${tot})` : '▶ Start Guided Workout');
  }
  R1.to(tot ? dn / tot * 100 : 0);
  R2.to(pct);
}



/* Header text: small line "Good morning · Mon, Dec 7", big line = name. Both always stay on ONE line (font shrinks, then trims). */
function fitGreeting(force = false) {
  const now = new Date(), hr = now.getHours();
  const g = hr < 5 ? 'Sweet dreams' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const dStr = now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const nm = S.prof && S.prof.name ? String(S.prof.name).trim() : '';
  const baseKey = g + '|' + dStr + '|' + nm;
  document.querySelectorAll('.date-lbl').forEach(el => {
    const k = baseKey + '|' + el.clientWidth;
    if (!force && el._fg === k) return;
    el._fg = k;
    el.textContent = nm ? g + ' · ' + dStr : dStr;
    if (el.clientWidth && el.scrollWidth > el.clientWidth + 0.5) el.textContent = nm ? g : dStr;
  });
  document.querySelectorAll('.hi-lbl').forEach(el => {
    const k = baseKey + '|' + el.clientWidth;
    if (!force && el._fg === k) return;
    el._fg = k;
    el.style.fontSize = '';
    const tries = nm ? [nm + ' ✨', nm] : [g + ' ✨', g];
    if (!el.clientWidth) { el.textContent = tries[0]; return; }
    const max = parseFloat(getComputedStyle(el).fontSize) || 21;
    let ok = false;
    for (const t of tries) {
      el.textContent = t;
      for (let f = max; f >= 14; f -= 0.5) { el.style.fontSize = f + 'px'; if (el.scrollWidth <= el.clientWidth + 0.5) { ok = true; break; } }
      if (ok) break;
    }
    if (!ok) el.style.fontSize = '13px';
  });
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitGreeting(true));
function render() {
  const D = getPlan(S.pd);
  fitGreeting();
  syncHeader();

  renderHydr(clamp(S.waters[S.mp] || 0, 0, 8));

  renderFoodLog();

  const gentleOn = isGentle(S.pd), perOn = isPeriodDay(S.pd);
  const exBan = $('#ex-banner');
  if (exBan) {
    const ci = cyInfo(weekDateStr(S.pd));
    if (gentleOn) {
      exBan.innerHTML = `<div class="ctx-bar gentle"><div class="nm"><b>☁️ Gentle Day active</b><small>Your streak is protected. Move softly or simply rest.</small></div><button type="button" class="note-pill" data-a="gentleToggle" data-d="${S.pd}">Turn off</button></div>`;
    } else if (perOn) {
      exBan.innerHTML = `<div class="ctx-bar"><div class="nm"><b>💗 Period${ci ? ' · Day ' + ci.day : ''} — Workout is optional</b><small>Your streak is safe today. Rest, or switch to gentle stretches.</small></div><button type="button" class="note-pill has" data-a="gentleToggle" data-d="${S.pd}">☁️ Stretches</button></div>`;
    } else if (ci && S.pd === wd()) {
      const hint = ci.day < ci.ovDay - 5 ? 'Great day to push' : ci.day <= ci.ovDay ? 'Strong energy window' : 'Steady & kind pace';
      exBan.innerHTML = `<div class="ctx-bar"><div class="nm"><b>🌸 Cycle Day ${ci.day} · ${ci.ph[0]}</b><small>${hint}</small></div><button type="button" class="note-pill" data-a="cyOpen">Calendar</button></div>`;
    } else {
      exBan.innerHTML = '';
    }
  }
  const dtEl = $('#dt');
  if (dtEl) {
    dtEl.textContent = D.t;
    dtEl.classList.toggle('ed', !gentleOn);
    if (!gentleOn) { dtEl.dataset.a = 'exDayEdit'; dtEl.setAttribute('role', 'button'); dtEl.setAttribute('tabindex', '0'); dtEl.setAttribute('aria-label', 'Rename workout day'); }
    else { delete dtEl.dataset.a; dtEl.removeAttribute('role'); dtEl.removeAttribute('tabindex'); dtEl.removeAttribute('aria-label'); }
  }
  const isCustomDay = !gentleOn && !!(S.workouts && S.workouts[S.pd]);
  if ($('#dr')) $('#dr').innerHTML = `<span>${esc(D.n)}</span>${isCustomDay ? '<button type="button" class="note-pill" data-a="exReset" style="height:24px;min-height:24px;padding:0 8px;font-size:11px" aria-label="Reset workout day to default">↺</button>' : ''}`;
  const exAddBtn = document.querySelector('[data-a="exAdd"]');
  if (exAddBtn) exAddBtn.style.display = gentleOn ? 'none' : '';
  if ($('#exl')) {
    $('#exl').innerHTML = D.e.length ? D.e.map((e, j) => {
      const k = exKey(S.pd, j, D),
            c = Math.min(e[1], S.done[k] || 0),
            all = c === e[1],
            hold = e[4] || 0,
            kc = kps(e[0], e[6]),
            doneAt = (all && S.doneAt && S.doneAt[k]) || '';
      const donePill = `<span class="note-pill has ex-done-at"${doneAt ? '' : ' hidden'}>🕒 ${esc(doneAt)}</span>`;
      return `<div class="row" data-ex-row="${j}"${gentleOn ? '' : ` data-lp="ex" data-k="${j}"`}>
        <div class="ex-top">
          <button class="chk ${all ? 'on' : ''}" data-a="exAll" data-k="${j}" aria-label="Toggle all sets">${all ? '✓' : ''}</button>
          <div class="nm">
            ${gentleOn
              ? `<div class="ex-head"><span class="ex-title ${all ? 'fin' : ''}" style="font-weight:700">${esc(e[0])}</span>${donePill}</div>`
              : `<div class="ex-head" data-a="exEdit" data-k="${j}" role="button" tabindex="0" aria-label="Edit ${esc(e[0])}"><span class="ex-title ${all ? 'fin' : ''}" style="font-weight:700">${esc(e[0])}</span><span class="ex-head-r">${donePill}<span class="ex-ed">✎</span></span></div>`}
            <small class="ex-meta">${esc(e[2])} · <b>🔥 ~${kc * e[1]} kcal</b></small>
            ${e[3] ? `<small class="tp">${esc(e[3])}</small>` : ''}
          </div>
        </div>
        <div class="sets-wrap">
          <div class="sets">${Array.from({ length: e[1] }, (_, i) => `<button data-a="s" data-k="${j}" data-i="${i}" class="${i < c ? 'on' : ''}" aria-label="Set ${i + 1}">${i + 1}</button>`).join('')}</div>
          <div class="ex-acts">
            <button class="note-pill has" data-a="vid" data-k="${j}" aria-label="Watch demo video">▶ Watch</button>
            ${hold
              ? `<button class="tmr-btn" data-a="holdTmr" data-s="${hold}" data-l="${esc(e[0])}">⏱ ${hold >= 60 && hold % 60 === 0 ? (hold / 60) + 'm' : hold + 's'}</button>`
              : (() => { const pc = paceFor(e); return `<button class="tmr-btn" data-a="paceTmr" data-r="${pc[0]}" data-p="${pc[1]}" data-l="${esc(e[0])}" aria-label="Start rep counter">${pc[0]} Reps</button>`; })()}
          </div>
        </div>
      </div>`;
    }).join('') : '<p class="hint" style="text-align:center;margin:12px 0">No exercises for this day yet. Tap below to add one 💪</p>';
  }

  renderSkin(true);
  renderRoutine(true);
  if (cur === 4) renderProfile();
  updateStatsOnly();
}

function wcmp(a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }
const lastWeight = () => S.weights && S.weights.length ? S.weights[S.weights.length - 1].w : null;
let BMV = {}, BMC = 'waist', BMQ = 0;
const bmLast = k => { const l = [...(S.meas || [])].sort(wcmp).filter(x => typeof x[k] === 'number'); return l.length ? l[l.length - 1][k] : null; };
const bmChips = () => BM.map(([k, l]) => `<button type="button" class="bm-chip ${k === BMC ? 'on' : ''} ${BMV[k] != null ? 'set' : ''}" data-a="bmc" data-k="${k}">${l}<b>${BMV[k] != null ? BMV[k] : '—'}</b></button>`).join('');
function bmGo() { BMQ = Date.now() + 300; const l = bmLast(BMC); wlSet('bm_v', BMV[BMC] != null ? BMV[BMC] : (l != null ? l : 30)); $('#bm_last').textContent = l != null ? 'Last time: ' + l + ' in · tap or scroll to set' : 'Scroll to set · tap to confirm'; }
const BM = [['waist', 'Waist'], ['hips', 'Hips'], ['chest', 'Chest'], ['thigh', 'Thigh'], ['arm', 'Upper arm']];
function renderMeas() {
  const el = $('#bm-tiles'); if (!el) return;
  const arr = [...(S.meas || [])].sort(wcmp);
  const has = (x, k) => typeof x[k] === 'number';
  el.innerHTML = BM.map(([k, l]) => {
    const list = arr.filter(x => has(x, k)), v = list.length ? list[list.length - 1][k] : null;
    const dd = list.length > 1 ? v - list[0][k] : null;
    return `<div class="nt"><small>${l}</small><b>${v != null ? v : '--'}</b><em>${dd != null ? (dd > 0 ? '+' : '') + dd.toFixed(1) + ' in' : 'in'}</em></div>`;
  }).join('');
  $('#bm-list').innerHTML = [...arr].reverse().map(x => `<div class="row"><div class="nm"><span>${new Date(x.d + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span><small>${BM.filter(([k]) => has(x, k)).map(([k, l]) => l + ' ' + x[k]).join(' · ')}</small></div><button class="x" data-a="bmdel" data-d="${x.d}" aria-label="Delete measurements">✕</button></div>`).join('');
}
function isCardShut(c) {
  const k = c.dataset.k;
  if (S.cl && k in S.cl) return !!S.cl[k];
  return c.dataset.shut === '1';
}
function applyCl() {
  document.querySelectorAll('.card.collapsible').forEach(c => {
    const shut = isCardShut(c); c.classList.toggle('shut', shut);
    const h = c.querySelector('.cl-hd'); if (h) h.setAttribute('aria-expanded', String(!shut));
  });
}
function gwRange(cm) { const m = cm / 100; return [Math.ceil(18.5 * m * m), Math.floor(24.9 * m * m)]; }
function ftIn(cm) { const t = Math.round(cm / 2.54); return Math.floor(t / 12) + '′' + (t % 12) + '″'; }
function renderProfile() {
  if (!$('#prof')) return;
  renderMeas(); applyCl(); renderExtras();
  const pr = S.prof || {}, wts = S.weights || [];
  const last = wts[wts.length - 1], first = wts[0];
  const tile = (l, v, u) => `<div class="nt"><small>${l}</small><b>${v}</b><em>${u || '&nbsp;'}</em></div>`;
  const bmi = pr.h && last ? last.w / Math.pow(pr.h / 100, 2) : null;
  const gr = pr.h ? gwRange(pr.h) : null;
  $('#prof').innerHTML = `
    <div class="prof-hd">
      <div class="prof-av"><svg width="52" height="52"><use href="#blushy-mascot"/></svg></div>
      <div>
        <div style="font-family:'Fredoka',sans-serif;font-size:21px;font-weight:600;color:var(--tx)">${pr.name ? esc(pr.name) : 'Add your details'}</div>
      </div>
    </div>
    <div class="nt-g" style="margin-bottom:8px">${tile('Height', pr.h ? ftIn(pr.h) : '--', '')}${tile('Weight', last ? last.w : '--', 'kg')}${tile('BMI', bmi ? bmi.toFixed(1) : '--', '')}${tile('Healthy weight', gr ? gr[0] + '–' + gr[1] : '--', 'kg')}</div>
    <button type="button" class="chip" data-a="g" style="width:100%;padding:10px 12px;margin:2px 0 4px;display:flex;justify-content:space-between;align-items:center">
      <span>🎯 Daily calorie goal · <b>${calGoal().toLocaleString()} kcal</b> (${S.goal >= 1200 ? 'Custom' : 'Auto · ' + (GMS.find(x => x[0] === (S.gm || 'keep')) || GMS[1])[1]})</span>
      <span style="color:var(--ac);flex:none;margin-left:6px">Edit ✎</span>
    </button>
    ${gr && last ? `<p class="nt-note" style="margin:6px 0 0">${last.w >= gr[0] && last.w <= gr[1] ? 'You’re in your healthy weight range 🎉' : last.w > gr[1] ? f1(last.w - gr[1], 1) + ' kg above your healthy weight range' : f1(gr[0] - last.w, 1) + ' kg below your healthy weight range'}</p>` : ''}`;
  const chg = last ? last.w - first.w : 0;
  $('#wh-stats').innerHTML = tile('Start', first ? first.w : '--', 'kg') + tile('Now', last ? last.w : '--', 'kg') + tile('Change', last ? (chg > 0 ? '+' : '') + chg.toFixed(1) : '--', 'kg') + tile('Entries', wts.length, '');
  const dl = (d, o) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, o);
  const pts = wts.slice(-60);
  if (!pts.length) {
    $('#wh-chart').innerHTML = `<text x="160" y="68" text-anchor="middle" font-size="12" fill="var(--mu)">Log your weight to see the trend 🌸</text>`;
    $('#wh-list').innerHTML = '';
    return;
  }
  const ws = pts.map(x => x.w).concat(gr ? gr : []);
  const lo = Math.min(...ws) - 0.5, hi = Math.max(...ws) + 0.5, rg = Math.max(1, hi - lo);
  const X = i => pts.length === 1 ? 175 : 40 + i / (pts.length - 1) * 270, Y = w => 108 - (w - lo) / rg * 90;
  const grid = [lo + 0.5, (lo + hi) / 2, hi - 0.5].map(v => `<line x1="40" x2="310" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--sep)" stroke-width="1"/><text x="34" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="var(--mu)">${v.toFixed(1)}</text>`).join('');
  const line = pts.map((x, i) => X(i).toFixed(1) + ',' + Y(x.w).toFixed(1)).join(' ');
  const maSvg = pts.length > 2 ? `<polyline fill="none" stroke="#a876ff" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round" points="${pts.map((x, i) => { const w = pts.filter(y => { const dd = dDiff(y.d, x.d); return dd >= 0 && dd < 7; }); return X(i).toFixed(1) + ',' + Y(w.reduce((a, y) => a + y.w, 0) / w.length).toFixed(1); }).join(' ')}"/><text x="310" y="12" text-anchor="end" font-size="9" fill="#a876ff">7-day trend</text>` : '';
  const area = pts.length > 1 ? `<polygon fill="url(#gArea)" points="${X(0).toFixed(1)},108 ${line} ${X(pts.length - 1).toFixed(1)},108"/>` : '';
  const goal = gr ? `<rect x="40" y="${Y(gr[1]).toFixed(1)}" width="270" height="${(Y(gr[0]) - Y(gr[1])).toFixed(1)}" rx="4" fill="var(--ok)" opacity=".13"/><text x="310" y="${(Y(gr[1]) + 10).toFixed(1)}" text-anchor="end" font-size="9.5" fill="var(--ok)">healthy ${gr[0]}–${gr[1]}</text>` : '';
  $('#wh-chart').innerHTML = grid + goal + area + maSvg + (pts.length > 1 ? `<polyline fill="none" stroke="var(--ac)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${line}"/>` : '') +
    pts.map((x, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(x.w).toFixed(1)}" r="3.4" fill="var(--ac)" stroke="#fff" stroke-width="1.2"/>`).join('') +
    `<text x="40" y="124" font-size="9.5" fill="var(--mu)">${dl(pts[0].d, { day: 'numeric', month: 'short' })}</text><text x="310" y="124" text-anchor="end" font-size="9.5" fill="var(--mu)">${dl(pts[pts.length - 1].d, { day: 'numeric', month: 'short' })}</text>`;
  $('#wh-list').innerHTML = [...wts].reverse().map((x, i, arr) => {
    const prev = arr[i + 1], dd = prev ? x.w - prev.w : null;
    return `<div class="row"><div class="nm"><span>${x.w} kg</span><small>${dl(x.d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</small></div>${dd != null ? `<small style="font-weight:800;color:var(--mu)">${dd > 0 ? '+' : ''}${dd.toFixed(1)}</small>` : ''}<button class="x" data-a="wtdel" data-d="${x.d}" aria-label="Delete entry">✕</button></div>`;
  }).join('');
}

/* ---------- 5-Tab Spring Pager ---------- */
const pg = $('#pager'), track = $('#track'), ind = $('#ind');
const PGS = [...document.querySelectorAll('.pg')], SEGS = [...document.querySelectorAll('.seg button')];
let W = pg.clientWidth, d = null, lastIndOp = -1;
const P = Spring(0, x => {
  track.style.transform = `translate3d(${x}px,0,0)`;
  const q = W > 0 ? -x / W : 0;
  ind.style.transform = `translate3d(${Math.min(q, 3) * 100}%,0,0)`;
  const op = clamp(4 - q, 0, 1);
  if (op !== lastIndOp) { lastIndOp = op; ind.style.opacity = op; }
});
function renderDays() {
  const bar = $('#daybar');
  if (!bar) return;
  if (cur === 4) { bar.hidden = true; return; }
  bar.hidden = false;
  if (!bar.children.length) {
    bar.innerHTML = WK.map((w, i) => `<button data-a="daySel" data-i="${i}" aria-label="${WKF[i]}">${w}</button>`).join('');
  }
  const today = wd(), sel = S.rp;
  const wk = isoWeekKey();
  [...bar.children].forEach((b, i) => {
    let ok = false;
    if (cur === 0) {
      const l = rtList(i), dd = S.rdone[wk + '-' + i] || [];
      ok = !!(l.length && l.every(r => rtIsDone(r, i, dd)));
    } else if (cur === 1) {
      const l = skFor(i), dd = S.skdone[skKey(i)] || [];
      ok = !!(l.length && l.every(r => dd.includes(r.id)));
    } else if (cur === 2) {
      const p = getPlan(i), t = p.e.reduce((a, e) => a + e[1], 0), c = p.e.reduce((a, e, j) => a + Math.min(e[1], S.done[exKey(i, j, p)] || 0), 0);
      ok = isGentle(i) || isPeriodDay(i) || (t > 0 && c === t);
    } else if (cur === 3) {
      ok = ((S.log && S.log[i]) || []).length > 0;
    }
    b.classList.toggle('on', i === sel);
    b.classList.toggle('ok', ok);
    b.classList.toggle('td', i === today);
  });
}
function setDay(i) {
  S.rp = S.sp = S.pd = S.mp = i;
  save();
  if (cur === 0) renderRoutine();
  else if (cur === 1) renderSkin();
  else render();
}
function syncHeader() {
  const isProf = cur === 4, t = wd();
  const showTd = !isProf && S.rp !== t;
  if ($('#td-btn')) $('#td-btn').classList.toggle('on', showTd);
  if ($('#hd-back')) $('#hd-back').classList.toggle('on', isProf);
  if ($('#hd-prof')) $('#hd-prof').hidden = isProf;
  if ($('#hd-cfg')) $('#hd-cfg').hidden = false;
  syncCycleBtn();
}
/* Header cycle button: drop icon, phase-coloured progress ring, day / countdown badge, live aria-label */
function syncCycleBtn() {
  const b = $('#hd-cyc'); if (!b) return;
  const prg = b.querySelector('.cy-prg'), bd = $('#cy-bdg');
  const ci = cyInfo(localDay());
  let st = 'none', txt = '+', pct = 0, label = 'Cycle tracker. Log your first period';
  if (ci) {
    pct = clamp(ci.day / ci.len, 0, 1);
    if (ci.onPeriod) { st = 'per'; txt = 'D' + ci.day; label = `Cycle day ${ci.day}, on your period. Open cycle tracker`; }
    else if (ci.next <= 0) { st = 'late'; txt = '!'; label = ci.next === 0 ? 'Period due today. Open cycle tracker' : `Period is ${-ci.next} day${ci.next === -1 ? '' : 's'} late. Open cycle tracker`; }
    else {
      st = ({ Follicular: 'fol', Ovulation: 'ovu', Luteal: 'lut' })[ci.ph[0]] || 'fol';
      txt = ci.next + 'd';
      label = `${ci.ph[0]} phase. Next period in ${ci.next} day${ci.next === 1 ? '' : 's'}. Open cycle tracker`;
    }
  }
  const sig = st + txt;
  b.classList.remove('cy-none', 'cy-fol', 'cy-ovu', 'cy-lut', 'cy-late');
  b.classList.toggle('on-per', st === 'per');
  if (st !== 'per') b.classList.add('cy-' + st);
  prg.style.strokeDasharray = (pct * 87.96).toFixed(2) + ' 87.96';
  bd.textContent = txt;
  b.setAttribute('aria-label', label);
  if (b.dataset.sig && b.dataset.sig !== sig) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); setTimeout(() => b.classList.remove('pop'), 600); }
  b.dataset.sig = sig;
}
const sync = () => {
  PGS.forEach((p, i) => {
    const inactive = i !== cur;
    p.inert = inactive;
    p.classList.toggle('off', inactive);
  });
  SEGS.forEach((b, i) => b.classList.toggle('on', i === cur));
  syncHeader();
  renderDays();
};
let lastCur = 0, prevTab = 0;
const tabChanged = (keepDay = false) => {
  const changed = cur !== lastCur;
  if (cur !== 4) prevTab = cur;
  lastCur = cur;
  let rendered = false;
  if (changed && !keepDay) {
    const t = wd();
    if (S.rp !== t || S.sp !== t || S.pd !== t || S.mp !== t) {
      S.rp = S.sp = S.pd = S.mp = t;
      save();
      render();
      rendered = true;
    }
  }
  if (changed && cur === 4 && !rendered) renderProfile();
  if (changed && typeof petPulseAnim === 'function' && S.pet && !S.pet.hide) petPulseAnim(cur === 2 ? 'p-hop' : 'p-nod', 650, cur === 2);
};
const settlePg = (r = 0.28, damp = 1) => {
  const target = -cur * W;
  if (Math.abs(P.x - target) > 0.5 || Math.abs(P.v) > 2) P.to(target, damp, r);
};
const go = (i, keepDay = false) => {
  if (i === cur) {
    if (i === 0) jumpNow(false);
    return;
  }
  cur = i;
  tabChanged(keepDay);
  sync();
  P.to(-i * W, 1, 0.28);
};

pg.addEventListener('pointerdown', e => {
  if (P.raf) P.stop();
  d = { id: e.pointerId, x: e.clientX, y: e.clientY, s: P.x, l: 0 };
  hist = [[e.clientX, e.timeStamp]];
});
pg.addEventListener('pointermove', e => {
  if (!d || e.pointerId !== d.id) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.l) {
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      d.l = 1; pg.setPointerCapture(e.pointerId); d.x = e.clientX; d.s = P.x;
    } else if (Math.abs(dy) > 10) {
      d = null; settlePg(0.28);
    }
    return;
  }
  let x = d.s + e.clientX - d.x;
  x = x > 0 ? rb(x, W) : x < -4 * W ? -4 * W - rb(-4 * W - x, W) : x;
  push(e.clientX, e.timeStamp);
  P.set(x);
});
const endPg = () => {
  if (!d) return;
  const l = d.l; d = null;
  if (!l) { settlePg(0.28); return; }
  const v = vel();
  cur = clamp(Math.round(-(P.x + v * PROJ) / W), 0, 4);
  P.v = v;
  tabChanged();
  sync();
  P.to(-cur * W, Math.abs(v) > 600 ? 0.9 : 1, 0.28);
};
pg.addEventListener('pointerup', endPg);
pg.addEventListener('pointercancel', endPg);

/* ---------- Bottom Sheet ---------- */
const sh = $('#sheet'), scrim = $('#scrim'), grab = $('#grab');
let H = 460, isOpen = 0, cfg, sd = null;
const SS = Spring(460, y => {
  sh.style.transform = `translate3d(0,${y}px,0)`;
  scrim.style.opacity = clamp(1 - y / H, 0, 1);
  sh.style.visibility = y >= H - 0.5 ? 'hidden' : 'visible';
});

const WL = {}, WIH = 32;
const wlCol = (id, vals, labs, cls) => { WL[id] = vals; return `<div class="wl-col ${cls || ''}" id="${id}" tabindex="0" role="listbox">${(labs || vals).map(x => `<div class="wl-i" role="option">${x == null ? '—' : x}</div>`).join('')}</div>`; };
const wlGet = id => { const c = $('#' + id), n = WL[id].length; return WL[id][Math.max(0, Math.min(n - 1, Math.round(c.scrollTop / WIH)))]; };
const wlSet = (id, val) => {
  const c = $('#' + id); let i = 0, best = 1e9;
  if (val != null) WL[id].forEach((v, j) => { if (v == null) return; const d = Math.abs(v - val); if (d < best) { best = d; i = j; } });
  c.scrollTop = i * WIH;
  const mark = () => { const k = clamp(Math.round(c.scrollTop / WIH), 0, c.children.length - 1); if (c._k === k) return; if (c._k != null && c.children[c._k]) c.children[c._k].classList.remove('on'); if (c.children[k]) c.children[k].classList.add('on'); c._k = k; };
  c._mk = mark;
  if (!c._wl) {
    c._wl = 1;
    c.addEventListener('scroll', () => c._mk(), { passive: true });
    c.addEventListener('click', ev => {
      const it = ev.target.closest('.wl-i');
      if (!it || it.parentElement !== c) return;
      const idx = [...c.children].indexOf(it);
      if (idx >= 0) c.scrollTo({ top: idx * WIH, behavior: RM.matches ? 'auto' : 'smooth' });
    });
  }
  mark();
};
const wlRange = (a, b, st = 1) => { const r = []; for (let v = a; v <= b + 1e-9; v += st) r.push(Math.round(v * 100) / 100); return r; };
const wlRow = (...p) => `<div class="wl">${p.join('')}</div>`, wlU = t => `<b>${t}</b>`;
const localDay = () => { const n = new Date(), p = x => String(x).padStart(2, '0'); return n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()); };
function logWeight(d, kg) { S.weights = S.weights.filter(x => x.d !== d); S.weights.push({ d, w: kg }); S.weights.sort(wcmp); }
const calcGoal = (hcm, kg, age) => clamp(Math.round((10 * kg + 6.25 * hcm - 5 * (age || 25) - 161) * 1.55 * ({ cut: .85, keep: 1, gain: 1.1 }[S.gm] || 1) / 25) * 25, 1200, 3000);
function autoGoal() {
  const h = S.prof && S.prof.h, lw = lastWeight();
  return h && lw ? calcGoal(h, lw, S.prof.age) : 1700;
}
const calGoal = () => S.goal >= 1200 ? S.goal : autoGoal();
let HY_D = '0s';
function renderHydr(w) {
  const row = $('#wrow'); if (!row) return;
  if (!$('#hyg')) {
    const P = 'M10 6 H70 L62 96 Q61 100 57 100 H23 Q19 100 18 96 Z', wave = 'M-40 6 q10 -6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V120 H-40 Z';
    row.innerHTML = `<div id="hyg"><svg viewBox="0 0 80 104" width="40" height="50" aria-hidden="true">
        <defs><clipPath id="hyc"><path d="${P}"/></clipPath><linearGradient id="hyw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9be7ff"/><stop offset="1" stop-color="#3aa6f0"/></linearGradient></defs>
        <g clip-path="url(#hyc)"><rect width="80" height="104" fill="#fff" fill-opacity=".65"/>
          <g class="hy-water"><path class="hy-wave2" d="${wave}" fill="#9be7ff" fill-opacity=".55" transform="translate(-14 -3)"/><path class="hy-wave" d="${wave}" fill="url(#hyw)"/>
            <circle class="hy-b" cx="26" cy="90" r="2.6" fill="#fff" fill-opacity=".75"/><circle class="hy-b" style="animation-delay:1s" cx="48" cy="96" r="2" fill="#fff" fill-opacity=".75"/></g></g>
        <path d="${P}" fill="none" stroke="#6ec2f5" stroke-width="3.2" stroke-linejoin="round"/><path d="M18 16 L22 72" stroke="#fff" stroke-opacity=".85" stroke-width="3.5" stroke-linecap="round"/></svg></div>
      <div class="hy-mid">
        <div class="hy-top"><b id="hy_n">💧 0 / 8</b><small id="hy_ml">0 / 2 L</small></div>
        <div class="hy-dots">${'<i class="hy-dot"></i>'.repeat(8)}</div>
      </div>
      <div class="hy-btns">
        <button type="button" class="hy-minus" data-a="watSub" aria-label="Remove a glass">−</button>
        <button type="button" class="hy-add" id="hy_add" data-a="watAdd">+1 💧</button>
      </div>`;
  }
  const lv = w / 8, wt = $('.hy-water');
  wt.style.transitionDelay = HY_D;
  HY_D = '0s';
  wt.style.transform = `translateY(${lv ? 100 - lv * 92 - 6 : 101}px)`;
  $('#hy_n').textContent = `💧 ${w} / 8`;
  $('#hy_ml').textContent = `${(w * 0.25).toFixed(2).replace(/\.?0+$/, '')} / 2 L`;
  document.querySelectorAll('.hy-dot').forEach((d, i) => d.classList.toggle('on', i < w));
  $('#hy_add').textContent = w >= 8 ? 'Done 💙' : '+1 💧';
}
function waterFx(f) {
  const g = $('#hyg');
  if (!g || RM.matches) { if (f.done) showToast('Hydration goal reached 💙'); return; }
  vib(14);
  const lv = f.b / 8, y = (lv ? 100 - lv * 92 : 100) * 50 / 104, x = 20;
  const mk = (txt, cls, px, py) => { const e = document.createElement('span'); e.className = 'wfx ' + cls; e.textContent = txt; e.style.left = px + 'px'; e.style.top = py + 'px'; g.appendChild(e); return e; };
  const go = (e, kf, o) => { const an = e.animate(kf, { fill: 'both', ...o }); an.onfinish = () => e.remove(); };
  go(mk('💧', '', x, 0), [{ transform: 'translate(-50%,-24px) scale(.7,1.3)', opacity: 0 }, { opacity: 1, offset: .25 }, { transform: `translate(-50%,${y - 6}px) scale(.85,1.2)`, opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.5,0,1,.65)' });
  go(mk('', 'wring', x, y), [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(1.9)', opacity: 0 }], { duration: 640, delay: 330, easing: 'ease-out' });
  for (let k = 0; k < 8; k++) {
    const an = (-165 + k * 19) * Math.PI / 180, d = 12 + Math.random() * 14;
    go(mk('', 'wsp', x, y), [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(an) * d}px),calc(-50% + ${Math.sin(an) * d - 6}px))`, opacity: 1, offset: .55 }, { transform: `translate(calc(-50% + ${Math.cos(an) * d * 1.2}px),calc(-50% + ${Math.sin(an) * d + 12}px)) scale(.3)`, opacity: 0 }], { duration: 580, delay: 330, easing: 'cubic-bezier(.2,.7,.4,1)' });
  }
  g.firstElementChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06,.94)', offset: .3 }, { transform: 'scale(.97,1.05)', offset: .65 }, { transform: 'scale(1)' }], { duration: 520, delay: 330, easing: 'ease-out' });
  if (f.done) {
    setTimeout(() => {
      for (let k = 0; k < 10; k++) go(mk(k % 3 ? '🫧' : '💙', '', 6 + Math.random() * 28, 42), [{ transform: 'translate(-50%,0) scale(.5)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: `translate(calc(-50% + ${(Math.random() - .5) * 44}px),-${36 + Math.random() * 42}px) scale(1.05)`, opacity: 0 }], { duration: 1100 + Math.random() * 600, delay: k * 70, easing: 'ease-out' });
      showToast('Hydration goal reached 💙');
    }, 650);
  }
}
const vibOK = () => !S.mute && navigator.vibrate;
function vib(p) { if (vibOK()) navigator.vibrate(p); }
function tick(freq = 660) { try { unlockAudio(); if (!AC || S.mute) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = freq; g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.001, t + .12); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .13); vib(20); } catch (e) {} }
let WLK = null;
async function wakeOn() { try { if ('wakeLock' in navigator && !WLK) { WLK = await navigator.wakeLock.request('screen'); WLK.addEventListener('release', () => { WLK = null; }); } } catch (e) {} }
function wakeOff() { if (WLK) { WLK.release().catch(() => {}); WLK = null; } }
const MOODS = [['😊', 'Happy'], ['😌', 'Calm'], ['😴', 'Tired'], ['😣', 'Stressed'], ['🥺', 'Low']];
const mKey = (day = wd()) => isoWeekKey() + '-' + day;
const getMood = (day = wd()) => (S.moods && S.moods[mKey(day)]) || null;
function moodWeekHtml() {
  const td = wd();
  return `<div class="mood-wk">${WK.map((w, i) => {
    const md = getMood(i), ic = md && MOODS[md.m] ? MOODS[md.m][0] : '·';
    return `<div class="mood-wk-c ${i === td ? 'td' : ''}"><span>${w}</span><b>${ic}</b></div>`;
  }).join('')}</div>`;
}
function moodPickerHtml(day = wd()) {
  const curM = getMood(day), sel = curM ? curM.m : -1, note = curM ? (curM.note || '') : '';
  const lowMood = sel >= 2 && !isGentle(day);
  return `<div class="mood-box">
    <div class="swp-l" style="margin-bottom:6px">How are you feeling today?</div>
    <div class="mood-row">${MOODS.map(([ic, lb], idx) => `<button type="button" class="mood-btn ${idx === sel ? 'sel' : ''}" data-a="setMood" data-i="${idx}" data-d="${day}"><span>${ic}</span>${lb}</button>`).join('')}</div>
    <input class="mood-note" id="md_note" data-d="${day}" placeholder="One-line note (optional)…" maxlength="80" value="${esc(note)}">
    ${lowMood ? `<button type="button" class="note-pill has" data-a="gentleToggle" data-d="${day}" style="margin-top:8px;width:100%;justify-content:center">☁️ Take a Gentle Day (streak protected)</button>` : ''}
    ${moodWeekHtml()}
  </div>`;
}
function dailyGlow(day = wd()) {
  const wk = isoWeekKey(), gentle = isGentle(day);
  const rtL = rtList(day), rtD = S.rdone[wk + '-' + day] || [];
  const rtDn = rtL.filter(r => rtIsDone(r, day, rtD)).length;
  const rtPct = rtL.length ? rtDn / rtL.length : null;
  const skL = skFor(day), skD = S.skdone[skKey(day)] || [];
  const skPct = skL.length ? skL.filter(r => skD.includes(r.id)).length / skL.length : null;
  const p = getPlan(day), exTot = p.e.reduce((a, e) => a + e[1], 0), exDn = p.e.reduce((a, e, j) => a + Math.min(e[1], S.done[exKey(day, j, p)] || 0), 0);
  const perDay = isPeriodDay(day);
  const exPct = (gentle || perDay) ? 1 : (exTot ? exDn / exTot : null);
  const watPct = clamp((S.waters[day] || 0) / 8, 0, 1);
  const foodOn = ((S.log && S.log[day]) || []).length > 0 ? 1 : 0;
  const dietPct = watPct * 0.6 + foodOn * 0.4;
  const parts = [rtPct, skPct, exPct, dietPct].filter(x => x !== null);
  const total = parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length * 100) : 0;
  return {
    total, gentle,
    rt: { dn: rtDn, tot: rtL.length, pct: rtPct == null ? 100 : Math.round(rtPct * 100) },
    sk: { dn: skL.filter(r => skD.includes(r.id)).length, tot: skL.length, pct: skPct == null ? 100 : Math.round(skPct * 100) },
    ex: { dn: exDn, tot: exTot, pct: exPct == null ? 100 : Math.round(exPct * 100) },
    wat: S.waters[day] || 0,
    food: ((S.log && S.log[day]) || []).length
  };
}
function updateGlowRing() {
  const ringEl = $('#glow-ring'), pctEl = $('#glow-pct');
  if (!ringEl || !pctEl) return;
  const g = dailyGlow(wd());
  ringEl.style.strokeDashoffset = (100.53 * (1 - g.total / 100)).toFixed(2);
  pctEl.textContent = g.gentle ? '☁️' : (g.total >= 100 ? '✨' : g.total + '%');
}
function weekDateFor(wkey, dayIdx) {
  const m = String(wkey || '').match(/^(\d{4})-W(\d{2})$/);
  if (!m) return weekDateStr(dayIdx);
  const jan4 = new Date(+m[1], 0, 4, 12);
  const mon = new Date(jan4);
  mon.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (+m[2] - 1) * 7 + dayIdx);
  const p = x => String(x).padStart(2, '0');
  return mon.getFullYear() + '-' + p(mon.getMonth() + 1) + '-' + p(mon.getDate());
}
function wkStats(wkey = isoWeekKey()) {
  let wk = 0, wa = 0, lg = 0, sk = 0, rt = 0, strk = 0; const t = wd();
  for (let i = 0; i < 7; i++) {
    const P_i = getPlan(i, wkey), tot = P_i.e.reduce((a, e) => a + e[1], 0), dn = P_i.e.reduce((a, e, j) => a + Math.min(e[1], S.done[exKey(i, j, P_i)] || 0), 0);
    if (isGentle(i, wkey) || isPeriodDate(weekDateFor(wkey, i)) || (tot && dn >= (P_i.nr ? 1 : tot))) wk++;
    if ((S.waters[i] || 0) >= 8) wa++;
    if (((S.log && S.log[i]) || []).length) lg++;
    const skL = skFor(i), skD = S.skdone[skKey(i, wkey)] || [];
    if (skL.length && skL.every(r => skD.includes(r.id))) sk++;
    const rtL = rtList(i), rtD = S.rdone[wkey + '-' + i] || [];
    if (rtL.length && rtL.every(r => rtIsDone(r, i, rtD, wkey))) rt++;
  }
  for (let i = t; i >= 0 && (S.waters[i] || 0) >= 8; i--) strk++;
  return { wk, wa, lg, sk, rt, strk };
}
function weekSummary(wkey = isoWeekKey()) {
  const st = wkStats(wkey); let kc = 0, pr = 0, nd = 0;
  for (let i = 0; i < 7; i++) { const L = (S.log && S.log[i]) || []; if (!L.length) continue; nd++; L.forEach(e => { kc += e.b[0] * e.g / 100; pr += e.b[1] * e.g / 100; }); }
  const cut = dAdd(localDay(), -8), ws = (S.weights || []).filter(x => x.d >= cut);
  return { workouts: st.wk, waterDays: st.wa, logDays: st.lg, skinDays: st.sk, rtDays: st.rt, avgK: nd ? Math.round(kc / nd) : 0, avgP: nd ? Math.round(pr / nd) : 0, dW: ws.length > 1 ? Math.round((ws[ws.length - 1].w - ws[0].w) * 10) / 10 : null };
}
const GMS = [['cut', 'Lose gently'], ['keep', 'Maintain'], ['gain', 'Build']];
const gmChips = () => GMS.map(([v, l]) => `<button type="button" class="bm-chip ${(S.gm || 'keep') === v ? 'on' : ''}" data-a="gm" data-v="${v}">${l}</button>`).join('');
const gmNote = () => `Auto goal: <b>${autoGoal().toLocaleString()} kcal</b>, an estimate from your height, weight, age and workouts. For bigger changes, talk to a doctor or dietitian.`;
let cyViewYr = new Date().getFullYear(), cyViewMo = new Date().getMonth();

const dAdd = (dStr, n) => {
  const dt = new Date(dStr + 'T12:00:00');
  dt.setDate(dt.getDate() + n);
  const p = x => String(x).padStart(2, '0');
  return dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate());
};
const dDiff = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const weekDateStr = dayIdx => dAdd(localDay(), dayIdx - wd());

/* Migrate legacy S.cyc.starts into S.cyc.days if needed and cluster consecutive period days into episodes */
function cyEnsureDays() {
  S.cyc = S.cyc || { on: 0, starts: [], days: {}, baseLen: 28, basePer: 5 };
  S.cyc.days = S.cyc.days || {};
  if (!S.cyc.mig) {
    S.cyc.mig = 1;
    if (Array.isArray(S.cyc.starts) && S.cyc.starts.length && !Object.values(S.cyc.days).some(x => x && x.p)) {
    const per = S.cyc.basePer || 5, td = localDay();
    S.cyc.starts.forEach(st => {
      for (let k = 0; k < per; k++) {
        const ds = dAdd(st, k);
        if (ds <= td) S.cyc.days[ds] = Object.assign(S.cyc.days[ds] || {}, { p: 1 });
      }
    });
    }
  }
}
function cySyncStarts() { S.cyc.starts = cyEpisodes().map(e => e.start); }
function cyEpisodes() {
  cyEnsureDays();
  const pDays = Object.keys(S.cyc.days).filter(k => S.cyc.days[k] && S.cyc.days[k].p).sort();
  if (!pDays.length) return [];
  const eps = [];
  let curEp = { start: pDays[0], end: pDays[0], days: [pDays[0]] };
  for (let i = 1; i < pDays.length; i++) {
    if (dDiff(curEp.end, pDays[i]) <= 2) {
      curEp.end = pDays[i];
      curEp.days.push(pDays[i]);
    } else {
      eps.push(curEp);
      curEp = { start: pDays[i], end: pDays[i], days: [pDays[i]] };
    }
  }
  eps.push(curEp);
  return eps;
}
/* Real-world Recency-Weighted Rolling Average + Luteal/Ovulation Model */
const cyOvOff = L => clamp(L - 13, 10, L - 6); /* days after period start that ovulation is expected (0-based) */
function cyInfo(refDate = localDay()) {
  const c = S.cyc;
  if (!c) return null;
  const eps = cyEpisodes();
  if (!eps.length) return null;
  const starts = eps.map(e => e.start);
  const gaps = [];
  for (let i = 1; i < starts.length; i++) {
    const g = dDiff(starts[i - 1], starts[i]);
    if (g >= 21 && g <= 45) gaps.push(g);
  }
  const recentGaps = gaps.slice(-6);
  let len = c.baseLen || 28, sd = 0;
  if (recentGaps.length) {
    let wSum = 0, wTot = 0;
    recentGaps.forEach((g, idx) => { const w = idx + 1; wSum += g * w; wTot += w; });
    len = clamp(Math.round(wSum / wTot), 21, 45);
    const mean = recentGaps.reduce((a, b) => a + b, 0) / recentGaps.length;
    sd = Math.round(Math.sqrt(recentGaps.reduce((a, g) => a + (g - mean) ** 2, 0) / recentGaps.length) * 10) / 10;
  }
  const tdNow = localDay();
  const compEps = eps.filter((e, idx) => idx < eps.length - 1 || dDiff(e.end, tdNow) > 1);
  const perLens = compEps.map(e => clamp(dDiff(e.start, e.end) + 1, 2, 10)).slice(-6);
  let perLen = c.basePer || 5;
  if (perLens.length) {
    let wSum = 0, wTot = 0;
    perLens.forEach((p, idx) => { const w = idx + 1; wSum += p * w; wTot += w; });
    perLen = clamp(Math.round(wSum / wTot), 2, 10);
  }
  const activeEps = eps.filter(e => e.start <= refDate);
  if (!activeEps.length) return null;
  const lastEp = activeEps[activeEps.length - 1], lastStart = lastEp.start;
  const diff = dDiff(lastStart, refDate), day = diff + 1;
  const nextStart = dAdd(lastStart, len);
  const ovOff = cyOvOff(len), ovDay = ovOff + 1;
  const fertStart = dAdd(lastStart, ovOff - 5), fertEnd = dAdd(lastStart, ovOff);
  const ovDate = dAdd(lastStart, ovOff);
  const regLbl = recentGaps.length < 2 ? 'Learning' : sd <= 2.5 ? 'Regular' : sd <= 5 ? 'Slightly variable' : 'Variable';
  const onPeriod = !!(c.days && c.days[refDate] && c.days[refDate].p);
  const ph = onPeriod
    ? ['Menstrual', 'Workout is optional today. Rest, stretch gently, or walk if it feels good 💗']
    : day < ovDay - 5
      ? ['Follicular', 'Energy often rises now — a great window for strength workouts 💪']
      : day <= ovDay
        ? ['Ovulation', 'Estimated fertile window & peak energy. Warm up well 🌸']
        : ['Luteal', 'Energy can dip and cravings are normal. Keep it steady and be kind to yourself 💧'];
  return { day, len, perLen, sd, regLbl, next: len - diff, late: diff >= len, nextStart, ovDay, ovDate, fertStart, fertEnd, onPeriod, ph, eps };
}
const isPeriodDate = dStr => !!(S.cyc && S.cyc.days && S.cyc.days[dStr] && S.cyc.days[dStr].p);
function isPeriodDay(dayIdx = wd()) {
  return isPeriodDate(weekDateStr(dayIdx));
}
function renderExtras() {
  updateGlowRing();
  const q = id => document.getElementById(id); if (!q('st_c')) return;
  const st = wkStats(), bar = (n, t) => `<div class="st-bar">${Array.from({ length: t }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;
  const bd = [
    [st.rt >= 5, '🎀', 'Routine queen'],
    [st.sk >= 5, '✨', 'Glow goddess'],
    [st.wk === 7, '🏆', 'Iron queen'],
    [st.wa === 7, '💧', 'Hydro hero'],
    [st.lg === 7, '📒', 'Logging star'],
    [st.strk >= 3, '🔥', st.strk + '-day water streak']
  ];
  const hasMoods = WK.some((_, i) => !!getMood(i));
  q('st_c').innerHTML = `<div class="st-row"><span>🎀 Routines</span><b>${st.rt}/7</b></div>${bar(st.rt, 7)}<div class="st-row"><span>✨ Skincare</span><b>${st.sk}/7</b></div>${bar(st.sk, 7)}<div class="st-row"><span>🏋️ Workouts</span><b>${st.wk}/7</b></div>${bar(st.wk, 7)}<div class="st-row"><span>💧 Water goal</span><b>${st.wa}/7</b></div>${bar(st.wa, 7)}<div class="st-row"><span>🍓 Meals logged</span><b>${st.lg}/7</b></div>${bar(st.lg, 7)}${hasMoods ? `<div class="st-row" style="margin-top:12px"><span>💭 Mood this week</span></div>${moodWeekHtml()}` : ''}<div class="st-bd">${bd.map(([on, e, n]) => `<span class="${on ? 'on' : ''}">${e} ${n}</span>`).join('')}</div>`;
  const lw = S.lw, tile = (l, v, u) => `<div class="nt"><small>${l}</small><b>${v}</b><em>${u}</em></div>`;
  q('lw_c').innerHTML = lw ? `<div class="nt-g" style="grid-template-columns:repeat(3,1fr)">${tile('Workouts', lw.workouts + '/7', 'days')}${tile('Water goal', lw.waterDays + '/7', 'days')}${tile('Logged', lw.logDays + '/7', 'days')}${tile('Avg calories', lw.avgK ? lw.avgK.toLocaleString() : '--', 'kcal')}${tile('Avg protein', lw.avgP || '--', 'g')}${tile('Weight', lw.dW == null ? '--' : (lw.dW > 0 ? '+' : '') + lw.dW, 'kg')}</div><p class="nt-note" style="margin:8px 0 0">${lw.workouts >= 5 ? 'Amazing consistency last week 💖' : lw.workouts >= 3 ? 'A solid week. Small steps add up 🌸' : 'Every week is a fresh start. You’ve got this 💪'}</p>` : '<p class="nt-note" style="margin:0">Your first weekly summary appears after your first full week 🌸</p>';

}
let pendingSw = null, swReloading = false;
function showUpdate(worker) {
  if (worker) pendingSw = worker;
  if (document.getElementById('upd')) return;
  const b = document.createElement('button');
  b.id = 'upd';
  b.className = 'upd';
  b.textContent = 'Update ready ✨ Tap to refresh';
  b.onclick = () => {
    b.disabled = true;
    b.textContent = 'Updating… ✨';
    if (pendingSw) pendingSw.postMessage({ type: 'SKIP_WAITING' });
    else location.reload();
  };
  document.body.appendChild(b);
}
const KGW = wlRange(25, 200), KGD = wlRange(0, 9);
const FSL = [['🥣', 'Breakfast'], ['🍛', 'Lunch'], ['🍎', 'Snack'], ['🌙', 'Dinner']];
let FD = { slot: 0, sel: null, edit: null, g: 0, list: [], qlist: [] };
const fdN = (b, g) => ({ k: b[0] * g / 100, p: b[1] * g / 100, c: b[2] * g / 100, f: b[3] * g / 100 });
function yesterdayLog(dayIdx) {
  if (dayIdx > 0) return (S.log && S.log[dayIdx - 1]) || [];
  const prevWk = isoWeekKey(new Date(Date.now() - 7 * 864e5));
  const arch = S.archive && S.archive[prevWk];
  return (arch && arch.log && arch.log[6]) || [];
}
function renderFoodLog() {
  const qf = $('#qfoods');
  if (qf) {
    const pinned = (S.pf || []).map(f => ({ ...f, _pin: 1 }));
    const pinNames = new Set(pinned.map(f => f.n));
    const rec = (S.rf || []).filter(f => !pinNames.has(f.n));
    FD.qlist = [...pinned, ...rec].slice(0, 8);
    qf.innerHTML = FD.qlist.length ? FD.qlist.map((f, idx) => `<button type="button" class="qchip${f._pin ? ' pin' : ''}" data-a="fquick" data-i="${idx}">${f._pin ? '📌' : '⚡'} ${esc(f.n.split(' (')[0])} <small>+${f.sv || 100}g</small></button>`).join('') : '';
  }
  const el = $('#plan'); if (!el) return;
  const L = (S.log && S.log[S.mp]) || [];
  const yL = yesterdayLog(S.mp);
  el.innerHTML = FSL.map(([ic, nm], s) => {
    const items = L.filter(e => e.s === s), kc = Math.round(items.reduce((a, e) => a + fdN(e.b, e.g).k, 0));
    if (!items.length) {
      const hasY = yL.some(e => e.s === s);
      return `<div class="card meal-empty"><h3><span>${ic} ${nm}</span><span style="color:var(--mu);font-size:12.5px;margin-left:6px">0 kcal</span></h3><div style="display:flex;gap:6px;align-items:center">${hasY ? `<button class="note-pill" data-a="fcopy" data-s="${s}" title="Copy yesterday's ${nm}">📋 Yesterday</button>` : ''}<button class="note-pill has" data-a="fadd" data-s="${s}">＋ Add</button></div></div>`;
    }
    return `<div class="card"><h3><span>${ic} ${nm}</span><span>${kc} kcal</span></h3>${items.map(e => { const n = fdN(e.b, e.g); return `<div class="row"><div class="nm" data-a="fedit" data-id="${e.id}" style="cursor:pointer"><span>${esc(e.n)} · ${e.g} g</span><small>${Math.round(n.k)} kcal · P ${n.p.toFixed(1)} · C ${n.c.toFixed(1)} · F ${n.f.toFixed(1)}</small></div><button class="x" data-a="fdel" data-id="${e.id}" aria-label="Remove">✕</button></div>`; }).join('')}<div class="fd-act"><button class="add alt" data-a="fadd" data-s="${s}">＋ Add food</button><button class="add alt" data-a="msave" data-s="${s}">⭐ Save meal</button></div></div>`;
  }).join('');
}
function fdSearch() {
  const q = ($('#fd_q').value || '').toLowerCase().trim().split(/\s+/).filter(Boolean), seen = new Set();
  const lo = x => x.q || (x.q = x.n.toLowerCase());
  let all = [...(S.sm || []).map((m, i) => ({ n: m.n, t: '🍱', meal: m, mi: i, b: [0, 0, 0, 0] })), ...(S.rf || []).map(x => ({ ...x, t: '🕘' })), ...(S.cf || []).map(x => ({ ...x, t: '⭐' })), ...FOODS].filter(x => { const k = lo(x); if (seen.has(k)) return false; seen.add(k); return true; });
  if (q.length) all = all.filter(x => { const k = lo(x); return q.every(w => k.includes(w)); });
  if (q.length) all.sort((x, y) => (lo(y).startsWith(q[0]) ? 1 : 0) - (lo(x).startsWith(q[0]) ? 1 : 0));
  FD.list = all.slice(0, 60);
  $('#fd_res').innerHTML = FD.list.length ? FD.list.map((x, i) => {
    if (x.meal) {
      const mk = Math.round(x.meal.items.reduce((a, e) => a + fdN(e.b, e.g).k, 0));
      const mp = Math.round(x.meal.items.reduce((a, e) => a + fdN(e.b, e.g).p, 0));
      return `<div class="fd-row"><button type="button" class="fd-it" data-a="fpick" data-i="${i}"><span>🍱 ${esc(x.n)}</span><small>${mk} kcal · ${mp}g P</small></button><button type="button" class="x" data-a="msdel" data-i="${x.mi}" aria-label="Delete saved meal">✕</button></div>`;
    }
    return `<button type="button" class="fd-it" data-a="fpick" data-i="${i}"><span>${x.t || ''} ${esc(x.n)}</span><small>${Math.round(x.b[0])} kcal · ${Math.round(x.b[1])}g P</small></button>`;
  }).join('') : '<p class="hint" style="margin:8px 0">No match. Tap “Create my own food” 💕</p>';
}
function fdPinBtnSync() {
  const pb = $('#fd_pin'); if (!pb || !FD.sel) return;
  const on = (S.pf || []).some(x => x.n === FD.sel.n);
  pb.classList.toggle('has', on);
  pb.textContent = on ? '📌 Pinned' : '📌 Pin';
}
function fdShow() {
  $('#fd_q').style.display = 'none'; $('#fd_res').style.display = 'none'; $('#fd_acts').style.display = 'none'; $('#fd_new').style.display = 'none'; $('#fd_sel').style.display = 'block';
  $('#sv').style.display = 'block';
  $('#fd_n').textContent = FD.sel.n; wlSet('fd_g', FD.g || FD.sel.sv || 100); fdPinBtnSync(); fdPv(true);
}
function fdPv(force = false) { const g = wlGet('fd_g'); if (!force && FD._pg === g && FD._pn === FD.sel.n) return; FD._pg = g; FD._pn = FD.sel.n; const n = fdN(FD.sel.b, g); $('#fd_pv').innerHTML = `<b>${Math.round(n.k)}</b> kcal · P ${n.p.toFixed(1)} · C ${n.c.toFixed(1)} · F ${n.f.toFixed(1)} g`; }
const SH = {
  goal: {
    t: 'Daily calorie goal 🎯',
    customHtml: () => `<div class="swp-l">Calories per day</div>${wlRow(wlCol('cg_k', [0, ...wlRange(1200, 4000, 50)], ['Auto (profile)', ...wlRange(1200, 4000, 50)], 'w2'), wlU('kcal'))}<div class="swp-l" style="margin-top:6px">Auto goal style</div><div class="bm-chips" id="gm_ch">${gmChips()}</div><p class="nt-note" id="gm_n" style="margin:2px 0 0">${gmNote()}</p>`,
    after: () => wlSet('cg_k', S.goal || 0),
    ok: () => { const g = wlGet('cg_k'); S.goal = g; showToast(g ? 'Goal updated 🎯' : 'Using your auto goal 🎯'); }
  },
  ex: {
    t: 'Edit Exercise 💪',
    customHtml: () => {
      const D = getRawPlan(S.pd), e = activeExIdx >= 0 ? D.e[activeExIdx] : null;
      const ytVal = e ? (e[5] || '') : '';
      const kcVal = e ? (e[6] != null ? e[6] : kps(e[0])) : 6;
      const pair = EX_PAIR[S.pd];
      return `<label>Exercise name<input id="ex_n" placeholder="e.g. Bulgarian Split Squats" maxlength="50" value="${e ? esc(e[0]) : ''}"></label>
        <div class="form-grid" style="grid-template-columns:1fr 1.6fr">
          <label>Sets<input id="ex_s" inputmode="numeric" placeholder="3" value="${e ? e[1] : 3}"></label>
          <label>Reps / duration<input id="ex_r" placeholder="e.g. 12 reps per leg" maxlength="40" value="${e ? esc(e[2]) : '15 reps'}"></label>
        </div>
        <label>Form tip (optional)<input id="ex_t" placeholder="e.g. Keep chest tall and core braced" maxlength="100" value="${e && e[3] ? esc(e[3]) : ''}"></label>
        <div class="form-grid" style="grid-template-columns:1fr 1fr">
          <label>Hold timer (sec, optional)<input id="ex_h" inputmode="numeric" placeholder="e.g. 40" value="${e && e[4] ? e[4] : ''}"></label>
          <label>Burned kcal / set<input id="ex_k" inputmode="numeric" placeholder="6" value="${kcVal}"></label>
        </div>
        <label>Custom YouTube link or ID (optional)<input id="ex_yt" placeholder="https://youtu.be/..." value="${esc(ytVal)}"></label>
        ${pair != null ? `<button type="button" class="chip ${exSyncOn ? 'sel' : ''}" id="ex_sync" data-a="exSyncTog" style="width:100%;padding:10px 12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center"><span>🔁 Also update ${WKF[pair]} repeat</span><b>${exSyncOn ? 'On' : 'Off'}</b></button>` : ''}
        ${e ? '<div style="display:flex;gap:8px;margin-bottom:10px"><button type="button" class="chip" style="flex:1;padding:9px" data-a="exMove" data-d="-1">↑ Move up</button><button type="button" class="chip" style="flex:1;padding:9px" data-a="exMove" data-d="1">↓ Move down</button></div><button type="button" class="chip" style="width:100%;padding:10px;margin-bottom:12px;color:#e0457b" data-a="exDel">🗑 Delete exercise</button>' : ''}`;
    },
    ok: () => {
      const n = $('#ex_n').value.trim().slice(0, 50);
      if (!n) { showToast('Give the exercise a name'); return false; }
      const sets = clamp(Math.round(+$('#ex_s').value || 3), 1, 12);
      const reps = ($('#ex_r').value.trim() || '15 reps').slice(0, 40);
      const tip = $('#ex_t').value.trim().slice(0, 100);
      const hold = Math.max(0, Math.round(+$('#ex_h').value || 0));
      const rawYt = $('#ex_yt').value.trim();
      const ytId = parseYtId(rawYt);
      if (rawYt && !ytId) { showToast('Enter a valid YouTube link or 11-char video ID'); return false; }
      const rawKc = $('#ex_k').value.trim();
      const kc = rawKc === '' ? kps(n) : clamp(Math.round(+rawKc || 0), 0, 500);
      const D = ensurePlan(S.pd);
      const item = [n, sets, reps, tip, hold, ytId, kc];
      const pair = exSyncOn ? EX_PAIR[S.pd] : null;
      const applyTo = (dayIdx, plan) => {
        if (activeExIdx >= 0 && plan.e[activeExIdx]) {
          plan.e[activeExIdx] = [...item];
          const k = dayIdx + '-' + activeExIdx;
          if ((S.done[k] || 0) > sets) S.done[k] = sets;
          if ((S.done[k] || 0) < sets) delete S.doneAt[k];
          else if (!S.doneAt[k]) S.doneAt[k] = nowTime12();
        } else {
          plan.e.push([...item]);
        }
        syncLinkDoneAt(dayIdx);
      };
      applyTo(S.pd, D);
      if (pair != null) applyTo(pair, ensurePlan(pair));
      showToast((activeExIdx >= 0 ? 'Exercise updated' : 'Exercise added') + (pair != null ? ' (+ ' + WK[pair] + ')' : '') + ' 💪');
    }
  },
  exDay: {
    t: 'Rename Workout Day ✎',
    customHtml: () => `<label>Day title<input id="exd_t" placeholder="e.g. Mon · Upper Body" maxlength="40" value="${esc(getRawPlan(S.pd).t)}"></label>`,
    ok: () => {
      const t = $('#exd_t').value.trim().slice(0, 40);
      if (!t) { showToast('Enter a workout title'); return false; }
      ensurePlan(S.pd).t = t;
      showToast('Workout title updated 💪');
    }
  },
  wt: {
    t: 'Log Body Weight ⚖️',
    customHtml: () => {
      const d = localDay();
      return `${wlRow(wlCol('wt_w', KGW), wlU('.'), wlCol('wt_x', KGD), wlU('kg'))}
        <div class="form-grid" style="grid-template-columns:1fr">
          <label>Date<input id="wt_d" type="date" max="${d}" value="${d}"></label>
        </div>`;
    },
    after: () => { const last = lastWeight() ?? 55, tenths = Math.round(last * 10); wlSet('wt_w', Math.floor(tenths / 10)); wlSet('wt_x', tenths % 10); },
    ok: () => {
      const val = Math.round((wlGet('wt_w') + wlGet('wt_x') / 10) * 10) / 10, d = $('#wt_d').value;
      if (!d) { showToast('Pick a date'); return false; }
      if (d > localDay()) { showToast('That date is in the future'); return false; }
      logWeight(d, val);
      showToast('Weight logged 📈');
    }
  },
  food: {
    t: 'Add food 🍓',
    hideSave: true,
    customHtml: () => `<input id="fd_q" type="search" placeholder="Search food (chicken, rice, egg…)" autocomplete="off">
      <div id="fd_res" class="fd-res"></div>
      <div id="fd_acts" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px"><button type="button" id="fd_cr" class="note-pill has" data-a="fnew">＋ Create my own food</button></div>
      <div id="fd_new" class="fd-new" style="display:none">
        <input id="fn_n" placeholder="Food name (e.g. Restaurant biryani)">
        <div class="fd-4"><input id="fn_s" inputmode="decimal" placeholder="Per … g (100)"><input id="fn_k" inputmode="decimal" placeholder="kcal"><input id="fn_p" inputmode="decimal" placeholder="Protein g"><input id="fn_c" inputmode="decimal" placeholder="Carbs g"><input id="fn_f" inputmode="decimal" placeholder="Fat g"></div>
        <button type="button" class="add alt" data-a="fnewok" style="width:100%;margin:8px 0 0">Save food</button>
      </div>
      <div id="fd_sel" class="fd-sel" style="display:none">
        <div class="fd-hd"><b id="fd_n"></b><span style="display:flex;gap:6px;flex:none"><button type="button" class="note-pill" id="fd_pin" data-a="fpin">📌 Pin</button><button type="button" class="note-pill" data-a="fchg">Change</button></span></div>
        <div class="wl">${wlCol('fd_g', wlRange(5, 1500, 5))}${wlU('g')}</div>
        <div class="fd-ch">${[50, 100, 150, 200, 250, 300].map(g => `<button type="button" class="note-pill" data-a="fg" data-g="${g}">${g} g</button>`).join('')}</div>
        <div class="fd-pv" id="fd_pv"></div>
      </div>`,
    after: () => {
      fdSearch(); $('#fd_q').addEventListener('input', fdSearch);
      $('#fd_g').addEventListener('scroll', () => { if (FD.sel) fdPv(); }, { passive: true });
      if (FD.sel) fdShow();
    },
    ok: () => {
      if (!FD.sel) { showToast('Pick a food first'); return false; }
      const g = wlGet('fd_g'); S.log = S.log || {}; const L = S.log[S.mp] = S.log[S.mp] || [];
      if (FD.edit) {
        const e = L.find(x => x.id === FD.edit);
        if (e) { e.n = FD.sel.n; e.b = FD.sel.b; e.g = g; }
      } else {
        L.push({ id: Date.now() + Math.floor(Math.random() * 1000), s: FD.slot, n: FD.sel.n, g, b: FD.sel.b });
      }
      S.rf = [{ n: FD.sel.n, b: FD.sel.b, sv: g }, ...(S.rf || []).filter(x => x.n !== FD.sel.n)].slice(0, 8);
      showToast(FD.edit ? 'Updated ✨' : 'Added 🍓');
      if (!FD.edit) petReact('food');
    }
  },
  meas: {
    t: 'Body Measurements 📏',
    customHtml: () => {
      BMV = {}; BMC = 'waist';
      return `<div class="bm-chips" id="bm_ch">${bmChips()}</div>
        <div class="wl">${wlCol('bm_v', [null, ...wlRange(4, 100, 0.5)])}${wlU('in')}</div>
        <div class="bm-last" id="bm_last"></div>
        <label>Date<input id="bm_d" type="date" max="${localDay()}" value="${localDay()}"></label>`;
    },
    after: () => {
      const c = $('#bm_v');
      const take = () => { if (Date.now() < BMQ) return; const v = wlGet('bm_v'); if (v === BMV[BMC]) return; BMV[BMC] = v; $('#bm_ch').innerHTML = bmChips(); };
      c.addEventListener('scroll', take, { passive: true }); c.addEventListener('pointerdown', () => { BMQ = 0; take(); });
      bmGo();
    },
    ok: () => {
      const d = $('#bm_d').value; if (!d) { showToast('Pick a date'); return false; }
      if (d > localDay()) { showToast('That date is in the future'); return false; }
      const vals = {}; BM.forEach(([k]) => { if (BMV[k] != null) vals[k] = BMV[k]; });
      if (!Object.keys(vals).length) {
        const curV = wlGet('bm_v');
        if (curV != null) vals[BMC] = curV;
      }
      if (!Object.keys(vals).length) { showToast('Tap a measurement and scroll to its value'); return false; }
      S.meas = S.meas || [];
      const ex = S.meas.find(x => x.d === d);
      if (ex) Object.assign(ex, vals); else S.meas.push(Object.assign({ d }, vals));
      showToast('Measurements saved 📏');
    }
  },
  rest: {
    t: 'Rest timer ⏱',
    customHtml: () => `<div class="swp-l">Rest between sets</div>${wlRow(wlCol('rs_k', [0, ...wlRange(5, 300, 5)], ['Plan default', ...wlRange(5, 300, 5)], 'w2'), wlU('s'))}`,
    after: () => wlSet('rs_k', S.rest > 0 ? S.rest : 0),
    ok: () => { const n = wlGet('rs_k'); S.rest = n; showToast(S.rest ? 'Timers set to ' + S.rest + ' s ⏱' : 'Back to plan timers'); }
  },
  prof: {
    t: 'Your profile 🎀',
    customHtml: () => `<label>Your name<input id="pf_n" placeholder="Your name" value="${esc(S.prof.name || '')}"></label>
      <div class="swp-l">Age</div>${wlRow(wlCol('pf_age', [null, ...wlRange(12, 80)]), wlU('years'))}
      <div class="swp-l">Height</div>${wlRow(wlCol('pf_ft', [null, 3, 4, 5, 6, 7]), wlU('ft'), wlCol('pf_in', wlRange(0, 11)), wlU('in'))}
      <div class="swp-l">Weight</div>${wlRow(wlCol('pf_w', [null, ...wlRange(25, 200)]), wlU('.'), wlCol('pf_wd', KGD), wlU('kg'))}
      <div class="swp-l">BMI</div>
      <div class="bmi"><div class="bmi-top"><b id="bmi_v">--</b><span id="bmi_c">Pick height &amp; weight</span></div>
        <div class="bmi-bar"><i style="width:17.5%;background:#8ec5ff"></i><i style="width:32.5%;background:#7fdcb0"></i><i style="width:25%;background:#ffc27a"></i><i style="width:25%;background:#ff8fa8"></i><em id="bmi_m"></em></div>
        <div class="bmi-ticks"><span style="left:17.5%">18.5</span><span style="left:50%">25</span><span style="left:75%">30</span></div>
        <div class="bmi-g">🌿 Healthy weight range <b id="bmi_gr">--</b></div>
        <div class="bmi-g">🔥 Daily calories (auto) <b id="bmi_cal" style="color:var(--ac)">--</b></div>
        <div class="bmi-n">Auto-calculated from your height (healthy BMI range). A general guide only.</div></div>`,
    after: () => {
      const t = S.prof.h ? Math.round(S.prof.h / 2.54) : null;
      const lw = lastWeight();
      wlSet('pf_age', S.prof.age || null);
      wlSet('pf_ft', t == null ? null : Math.floor(t / 12)); wlSet('pf_in', t == null ? 0 : t % 12);
      const wt10 = lw == null ? null : Math.round(lw * 10); wlSet('pf_w', wt10 == null ? null : Math.floor(wt10 / 10)); wlSet('pf_wd', wt10 == null ? 0 : wt10 % 10);
      const upd = () => {
        const ft = wlGet('pf_ft'), w = wlGet('pf_w'), v = $('#bmi_v'), c = $('#bmi_c'), m = $('#bmi_m'), gR = $('#bmi_gr');
        if (ft != null) { const r = gwRange((ft * 12 + wlGet('pf_in')) * 2.54); gR.textContent = r[0] + '–' + r[1] + ' kg'; } else gR.textContent = '--';
        const calEl = $('#bmi_cal');
        if (ft != null && w != null) calEl.textContent = calcGoal((ft * 12 + wlGet('pf_in')) * 2.54, w + wlGet('pf_wd') / 10, wlGet('pf_age')).toLocaleString() + ' kcal'; else calEl.textContent = '--';
        if (ft == null || w == null) { v.textContent = '--'; c.textContent = 'Pick height & weight'; m.style.opacity = 0; return; }
        const kg = w + wlGet('pf_wd') / 10, hm = (ft * 12 + wlGet('pf_in')) * 0.0254, bmi = kg / (hm * hm);
        v.textContent = bmi.toFixed(1);
        c.textContent = bmi < 18.5 ? 'Underweight range' : bmi < 25 ? 'Healthy range 🌿' : bmi < 30 ? 'Overweight range' : 'Obese range';
        m.style.opacity = 1; m.style.left = Math.max(0, Math.min(1, (bmi - 15) / 20)) * 100 + '%';
      };
      ['pf_age', 'pf_ft', 'pf_in', 'pf_w', 'pf_wd'].forEach(id => $('#' + id).addEventListener('scroll', upd, { passive: true }));
      upd();
    },
    ok: () => {
      const name = $('#pf_n').value.trim().slice(0, 24), ft = wlGet('pf_ft'), w = wlGet('pf_w');
      let h = null;
      if (ft != null) { h = Math.round((ft * 12 + wlGet('pf_in')) * 2.54); if (!(h >= 100 && h <= 230)) { showToast('Height should be between 3′4″ and 7′6″'); return false; } }
      if (w != null) {
        const kg = Math.round((w + wlGet('pf_wd') / 10) * 10) / 10, lw = lastWeight();
        if (kg !== lw) logWeight(localDay(), kg);
      }
      S.prof = { name, h, age: wlGet('pf_age') };
      showToast('Profile saved 🌸');
    }
  },
  cfg: {
    t: 'Settings ⚙️',
    btn: 'Done',
    customHtml: () => `<div class="swp-l">Pastel Theme Palette</div>
      <div class="chips" id="cfg_pal">${PALS.map(([id, lbl]) => `<button type="button" class="chip ${(S.palette || 'strawberry') === id ? 'sel' : ''}" data-a="setPal" data-v="${id}">${lbl}</button>`).join('')}</div>
      <div class="swp-l">Preferences</div>
      <button type="button" class="chip" style="width:100%;padding:11px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center" data-a="petToggle">
        <span>🎀 Blushy Kitty companion</span>
        <span style="color:var(--ac)" id="cfg_pet_lbl">${S.pet && S.pet.hide ? 'Hidden' : 'Visible ✨'}</span>
      </button>
      <button type="button" class="chip" style="width:100%;padding:11px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center" data-a="snd">
        <span>🔔 Sounds &amp; haptics</span>
        <span style="color:var(--ac)" id="cfg_snd_lbl">${S.mute ? 'Off' : 'On'}</span>
      </button>
      <div class="swp-l">Backup &amp; Restore</div>
      <div style="display:flex;gap:8px;margin-bottom:8px">
        <button type="button" class="add alt" data-a="expFile" style="flex:1;margin:0">⬇ Export</button>
        <button type="button" class="add alt" data-a="impFile" style="flex:1;margin:0">⬆ Import</button>
      </div>
      <div class="ver-badge"><span>🎀 App Version</span><b>${APP_VER}</b></div>`,
    ok: () => {}
  },
  glow: {
    t: 'Today’s Glow ✨',
    btn: 'Close',
    customHtml: () => {
      const td = wd(), g = dailyGlow(td), ci = cyInfo();
      const row = (ic, nm, sub, tab) => `<div class="gl-row" data-a="glowGo" data-i="${tab}"><span class="rt-ic">${ic}</span><div class="nm"><b>${nm}</b><small>${sub}</small></div><span style="color:var(--ac);font-weight:800;font-size:13px">Go ›</span></div>`;
      const gSub = g.gentle ? 'Active · workout swapped to gentle rest & streak protected' : (ci && ci.onPeriod ? `Period day ${ci.day} · soften today without breaking streaks` : 'Tired or low energy? Swap workout to rest & keep your streak');
      return `<div style="text-align:center;margin-bottom:12px"><div style="font:700 32px 'Fredoka',sans-serif;color:var(--ac)">${g.gentle ? '☁️ ' : ''}${g.total}%</div><div style="font-size:12.5px;font-weight:700;color:var(--mu)">${g.gentle ? 'Gentle Day mode · taking it easy counts too 🤍' : (g.total >= 100 ? 'Full daily glow achieved! 🎉' : 'Tap any habit below to jump right in')}</div></div>
        <button type="button" class="gentle-tog ${g.gentle ? 'on' : ''}" data-a="gentleToggle" data-d="${td}">
          <div><b>☁️ Gentle Day Mode</b><small>${gSub}</small></div>
          <span class="gentle-pill">${g.gentle ? 'On' : 'Off'}</span>
        </button>
        ${moodPickerHtml(td)}
        ${row('🎀', 'Daily Routine', g.rt.tot ? `${g.rt.dn} / ${g.rt.tot} done` : 'No routines set yet', 0)}
        ${row('✨', 'Skincare', g.sk.tot ? `${g.sk.dn} / ${g.sk.tot} steps done` : 'No daily steps set', 1)}
        ${row('💪', 'Exercise', g.gentle ? 'Gentle Day · rest & optional stretch' : (g.ex.tot ? `${g.ex.dn} / ${g.ex.tot} sets done` : 'Rest day'), 2)}
        ${row('💧', 'Hydration & Diet', `${g.wat}/8 glasses · ${g.food} food${g.food === 1 ? '' : 's'} logged`, 3)}`;
    },
    ok: () => {}
  },
  guide: {
    t: 'Guided Workout 💪',
    hideSave: true,
    customHtml: () => `<div id="gw_body"></div>`,
    after: () => renderGuided(),
    ok: () => {}
  }
};


/* ---------- Guided Workout Mode ---------- */
function renderGuided() {
  const el = $('#gw_body'); if (!el) return;
  const D = getPlan(S.pd);
  const tot = D.e.reduce((a, e) => a + e[1], 0);
  const dn = D.e.reduce((a, e, j) => a + Math.min(e[1], S.done[exKey(S.pd, j, D)] || 0), 0);
  const nextIdx = D.e.findIndex((e, j) => (S.done[exKey(S.pd, j, D)] || 0) < e[1]);
  if (nextIdx === -1) {
    el.innerHTML = `<div class="gw-box"><span class="gw-step">All ${tot} sets complete 🎉</span><div class="gw-name">You crushed today’s workout! 💖</div><p class="gw-tip">Blushy Kitty is so proud of you. Hydrate and stretch gently!</p><button type="button" class="add" data-a="gwClose" style="width:100%;margin:6px 0 0">Done ✨</button></div>`;
    return;
  }
  const ex = D.e[nextIdx], curSet = (S.done[exKey(S.pd, nextIdx, D)] || 0) + 1, hold = ex[4] || 0;
  const resting = TMR.run && TMR.mode !== 'pace' && TMR.rem > 0;
  el.innerHTML = `<div class="m-bar" style="margin-bottom:10px"><i style="width:${Math.round(dn / Math.max(1, tot) * 100)}%;background:linear-gradient(90deg,var(--ac2),var(--ok))"></i></div>
    <div class="gw-box">
      <span class="gw-step">Exercise ${nextIdx + 1}/${D.e.length} · Set ${curSet} of ${ex[1]}</span>
      <div class="gw-name">${esc(ex[0])}</div>
      <div class="gw-reps">${esc(ex[2])}</div>
      ${ex[3] ? `<p class="gw-tip">${esc(ex[3])}</p>` : ''}
      ${resting ? `<div class="gw-rest" id="gw_clk">⏱ ${fmtS(TMR.rem)} rest</div>` : ''}
      <div class="gw-sub">
        <button type="button" class="note-pill has" data-a="vid" data-k="${nextIdx}">▶ Watch demo</button>
        ${hold ? `<button type="button" class="note-pill" data-a="holdTmr" data-s="${hold}" data-l="${esc(ex[0])}">⏱ ${hold >= 60 && hold % 60 === 0 ? (hold / 60) + 'm' : hold + 's'}</button>` : ''}
        ${resting ? `<button type="button" class="note-pill" data-a="gwSkipRest">Skip rest ›</button>` : ''}
      </div>
    </div>
    <button type="button" class="add" data-a="gwDone" data-k="${nextIdx}" style="width:100%;margin:0 0 8px">✓ Complete Set ${curSet}/${ex[1]} 💪</button>
    <button type="button" class="add alt" data-a="gwClose" style="width:100%;margin:0">Exit guided mode</button>`;
}

/* ---------- Living Hello Kitty Digital Pet ---------- */
let petBubTm = 0, petEmoTm = 0, petBubTab = -1, petLastLine = '', petTempMood = '', petAutoGear = '', petRubbed = false;
const petLvl = () => Math.floor((S.pet.xp || 0) / 10) + 1;
const petTitle = lv => lv >= 10 ? 'Soulmate 👑' : lv >= 6 ? 'Glow Twin ✨' : lv >= 3 ? 'Bestie 💖' : 'New Friend 🎀';
const PET_GEARS = [
  ['auto', '✨ Auto', () => true],
  ['none', '🎀 Classic', () => true],
  ['bottle', '💧 Bottle', () => petLvl() >= 2 || Object.values(S.waters || {}).some(v => v > 0)],
  ['dumbbell', '💪 Dumbbell', () => petLvl() >= 3 || Object.values(S.done || {}).some(v => v > 0)],
  ['mask', '🌙 Sleep mask', () => petLvl() >= 4 || new Date().getHours() >= 21 || new Date().getHours() < 6]
];
function petActiveGear() {
  const g = (S.pet && S.pet.gear) || 'auto';
  if (g !== 'auto') return g;
  if (petAutoGear) return petAutoGear;
  const hr = new Date().getHours();
  if (hr >= 22 || hr < 5) return 'mask';
  return 'none';
}

function petDailyTick() {
  if (!S.pet) return false;
  const today = localDay();
  if (!S.pet.lastDay) {
    S.pet.lastDay = today;
    S.pet.lastAct = Date.now();
    return true;
  }
  if (S.pet.lastDay !== today) {
    const diffDays = Math.max(1, dDiff(S.pet.lastDay, today));
    if (diffDays === 1) S.pet.happy = clamp(Math.min(S.pet.happy, 76), 58, 76);
    else if (diffDays === 2) S.pet.happy = Math.min(S.pet.happy, 50);
    else S.pet.happy = Math.min(S.pet.happy, 34);
    petAutoGear = '';
    S.pet.lastDay = today;
    return true;
  }
  return false;
}
function petEmotionState() {
  if (petTempMood) return petTempMood;
  const hr = new Date().getHours();
  if (hr >= 22 || hr < 5) return 'sleepy';
  if ((S.pet && typeof S.pet.happy === 'number' ? S.pet.happy : 76) < 42) return 'sad';
  if ((S.pet && typeof S.pet.happy === 'number' ? S.pet.happy : 76) >= 90) return 'happy';
  return 'idle';
}
function petMoodLabel(m) {
  if (isGentle(wd()) && m !== 'excited') return '☁️ Cozy & Gentle';
  return ({ excited: '🎉 Super Happy!', happy: '💖 Happy & Proud', sleepy: '💤 Sleepy', sad: '🥺 Missed you', idle: '🎀 Cheering you on' })[m] || '🎀 Cheering you on';
}

function petNudge() {
  const hr = new Date().getHours(), t = wd();
  const name = S.prof && S.prof.name ? S.prof.name : 'bestie';
  const ci = cyInfo(), md = getMood(t);
  if (hr >= 22 || hr < 5) return { msg: `Soft goodnight, ${name}… you did enough today 🌙💤`, tab: -1, mood: 'sleepy' };
  if (isGentle(t)) {
    const gentleLines = [
      `Gentle Day mode ☁️ Rest is productive too, ${name}`,
      `No pressure today — just water and soft breaths 🤍`,
      `I’m right here with you today, ${name} ☁️💖`
    ];
    return { msg: gentleLines[Math.floor(Math.random() * gentleLines.length)], tab: -1, mood: 'happy' };
  }
  if (md && md.m >= 2 && hr < 21) {
    return { msg: `Be extra gentle with yourself today, ${name} — tap me if you want Gentle Day ☁️`, tab: -1, mood: 'cheer' };
  }
  if (S.pet && S.pet.happy < 42) {
    return { msg: `I missed you, ${name} 🥺 Tap me for a hug or tick off a small win!`, tab: -1, mood: 'sad' };
  }

  const w = S.waters[t] || 0;
  if (w >= 6 && w < 8 && hr >= 11) {
    const left = 8 - w;
    return { msg: `So close! Just ${left} glass${left === 1 ? '' : 'es'} of water left today 💧`, tab: 3, mood: 'cheer' };
  }
  const st = rtState();
  if (st.cur) {
    const done = S.rdone[isoWeekKey() + '-' + t] || [];
    if (!rtIsDone(st.cur, t, done)) {
      const li = rtLinkInfo(st.cur, t);
      return { msg: `Time for ${st.cur.n}! I believe in you 🎀`, tab: li ? li.tab : 0, mood: 'cheer' };
    }
  }
  if (hr >= 10 && w < Math.min(8, Math.floor((hr - 7) / 2))) {
    return { msg: `Psst ${name}~ let’s sip some water together (${w}/8) 💧`, tab: 3, mood: 'cheer' };
  }
  const sk = skFor(t), skD = S.skdone[skKey(t)] || [];
  const amLeft = sk.filter(r => r.t === 'am' && !skD.includes(r.id)).length;
  const pmLeft = sk.filter(r => r.t === 'pm' && !skD.includes(r.id)).length;
  if (hr < 13 && amLeft) return { msg: `Morning glow time! ${amLeft} skincare step${amLeft > 1 ? 's' : ''} left 🧴`, tab: 1, mood: 'cheer' };
  if (hr >= 19 && pmLeft) return { msg: `Wind down with your night skincare, ${name} 🌙🧴`, tab: 1, mood: 'cheer' };

  const p = getPlan(t), tot = p.e.reduce((a, e) => a + e[1], 0), dn = p.e.reduce((a, e, j) => a + Math.min(e[1], S.done[exKey(t, j, p)] || 0), 0);
  if (tot && dn < tot && !p.nr && hr >= 8 && hr <= 21) {
    if (ci && ci.onPeriod) return { msg: `Period day ${ci.day} — move softly or switch on Gentle Day anytime 💗`, tab: 2, mood: 'cheer' };
    const nextEx = p.e.find((e, j) => (S.done[exKey(t, j, p)] || 0) < e[1]);
    return { msg: dn === 0 ? `Ready for ${nextEx ? nextEx[0] : 'today’s workout'}? Even 1 set counts! 💪` : `You’re ${dn}/${tot} sets in — keep going, ${name} 💪`, tab: 2, mood: 'cheer' };
  }
  const ws = wkStats();
  if (ws.strk >= 3) return { msg: `${ws.strk}-day water streak!! Your skin is glowing, ${name} 💧✨`, tab: -1, mood: 'happy' };
  if (!((S.log && S.log[t]) || []).length && hr >= 11) {
    return { msg: `Don’t forget to log your meals today 🍓`, tab: 3, mood: 'cheer' };
  }
  const cheers = [
    `You’re doing amazing today, ${name} 💖`,
    `Tap me anytime for a mood check-in or pep talk 🎀`,
    `So proud of how steady you are 🌸`,
    `Taking care of yourself looks good on you 🍓`
  ];
  return { msg: cheers[Math.floor(Math.random() * cheers.length)], tab: -1, mood: 'happy' };
}

function petApplyEmotion(el, mood) {
  if (!el) return;
  el.classList.remove('happy', 'excited', 'sleepy', 'sad');
  if (mood === 'happy' || mood === 'excited' || mood === 'sleepy' || mood === 'sad') el.classList.add(mood);
  el.dataset.gear = petActiveGear();
}

function petChime(kind) {
  if (S.mute) return;
  try {
    unlockAudio();
    if (!AC) return;
    const t0 = AC.currentTime;
    const notes = kind === 'treat' ? [523.25, 659.25, 880] : kind === 'drop' ? [440, 587.33] : [659.25, 783.99];
    notes.forEach((f, idx) => {
      const o = AC.createOscillator(), g = AC.createGain(), t = t0 + idx * 0.08;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(g); g.connect(AC.destination);
      o.start(t); o.stop(t + 0.17);
    });
  } catch (e) {}
}
function petFloat(x, y, txt, toX, toY) {
  if (RM.matches || !document.body.animate) return;
  const s = document.createElement('span');
  s.className = 'pet-float'; s.textContent = txt;
  document.body.appendChild(s);
  const dx = toX != null ? toX - x : (Math.random() - 0.5) * 34;
  const dy = toY != null ? toY - y : -(34 + Math.random() * 26);
  const an = s.animate([
    { transform: `translate(${x - 9}px,${y - 9}px) scale(0.5)`, opacity: 0 },
    { transform: `translate(${x - 9 + dx * 0.45}px,${y - 9 + dy * 0.55 - 12}px) scale(1.15)`, opacity: 1, offset: 0.45 },
    { transform: `translate(${x - 9 + dx}px,${y - 9 + dy}px) scale(0.75)`, opacity: 0 }
  ], { duration: toX != null ? 480 : 850, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
  an.onfinish = () => s.remove();
}
function petPulseAnim(cls, ms = 1100, onBtn = false) {
  if (RM.matches) return;
  const targets = onBtn ? [$('#pet-btn')].filter(Boolean) : [$('#pet-svg'), $('#pet_big_svg')].filter(Boolean);
  targets.forEach(el => {
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    clearTimeout(el['_tm_' + cls]);
    el['_tm_' + cls] = setTimeout(() => el.classList.remove(cls), ms);
  });
}
let petGazeTm = 0, petGazeRaf = 0;
function petGazeAt(cx, cy) {
  if (RM.matches || !S.pet || S.pet.hide) return;
  const svgs = [$('#pet-svg'), $('#pet_big_svg')].filter(Boolean);
  svgs.forEach(svg => {
    const r = svg.getBoundingClientRect();
    if (!r.width) return;
    const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height * 0.4);
    const dist = Math.hypot(dx, dy) || 1, f = Math.min(1, dist / 140);
    svg.style.setProperty('--px', (dx / dist * 2.2 * f).toFixed(2) + 'px');
    svg.style.setProperty('--py', (dy / dist * 1.4 * f).toFixed(2) + 'px');
  });
  clearTimeout(petGazeTm);
  petGazeTm = setTimeout(() => {
    [$('#pet-svg'), $('#pet_big_svg')].forEach(svg => { if (svg) { svg.style.setProperty('--px', '0px'); svg.style.setProperty('--py', '0px'); } });
  }, 2600);
}
function petScheduleLife() {
  clearTimeout(petScheduleLife._tm);
  petScheduleLife._tm = setTimeout(() => {
    petScheduleLife();
    if (document.hidden || RM.matches || !S.pet || S.pet.hide || petTempMood) return;
    const btn = $('#pet-btn'), svg = $('#pet-svg');
    if (!btn || !svg || btn.classList.contains('drag')) return;
    const mood = petEmotionState();
    if (mood === 'sleepy') return;
    const pick = Math.random();
    if (pick < 0.28) {
      const gx = (Math.random() < 0.5 ? -2 : 2) + 'px', gy = (Math.random() * 1.2 - 0.6).toFixed(1) + 'px';
      svg.style.setProperty('--px', gx); svg.style.setProperty('--py', gy);
      clearTimeout(petGazeTm);
      petGazeTm = setTimeout(() => { svg.style.setProperty('--px', '0px'); svg.style.setProperty('--py', '0px'); }, 1500);
    } else if (pick < 0.52) {
      petPulseAnim('p-tilt', 1550);
    } else if (pick < 0.72) {
      petPulseAnim('p-dblink', 500);
    } else if (pick < 0.88) {
      petPulseAnim('p-wave', 1400);
    } else {
      petPulseAnim('p-hop', 560, true);
    }
  }, 5500 + Math.random() * 6000);
}
document.addEventListener('pointerdown', e => petGazeAt(e.clientX, e.clientY), { passive: true });
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || petGazeRaf) return;
  const cx = e.clientX, cy = e.clientY;
  petGazeRaf = requestAnimationFrame(() => { petGazeRaf = 0; petGazeAt(cx, cy); });
}, { passive: true });

function petRenderDock() {
  const dock = $('#pet-dock');
  if (!dock) return;
  dock.hidden = !!(S.pet && S.pet.hide);
  const svg = $('#pet-svg'), tag = $('#pet-tag'), btn = $('#pet-btn');
  if (!svg || !tag) return;
  const mood = petEmotionState();
  petApplyEmotion(svg, mood);
  if (btn) btn.classList.toggle('sleepy', mood === 'sleepy');
  tag.textContent = isGentle(wd()) && mood !== 'excited' ? '☁️' : (({ excited: '🎉', happy: '💖', sleepy: '💤', sad: '🥺', idle: '' })[mood] || '');
}

function petSay(msg, tab = -1, emo = '') {
  if (!S.pet || S.pet.hide) return;
  const bub = $('#pet-bub'), btn = $('#pet-btn');
  if (!bub || !btn) return;
  petBubTab = tab;
  petLastLine = msg;
  bub.textContent = msg;
  bub.classList.add('on');
  clearTimeout(petBubTm);
  petBubTm = setTimeout(() => bub.classList.remove('on'), 5000);
  if (emo) {
    petTempMood = emo;
    petRenderDock();
    clearTimeout(petEmoTm);
    petEmoTm = setTimeout(() => { petTempMood = ''; petRenderDock(); }, emo === 'excited' ? 4200 : 3200);
    if (!btn.classList.contains('drag')) {
      btn.classList.remove('joy'); void btn.offsetWidth; btn.classList.add('joy');
      const r = btn.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + 8);
    }
  }
}

function petReact(kind, bigWin = false) {
  S.pet = S.pet || { happy: 80, treats: 3, xp: 0, hide: 0 };
  S.pet.happy = clamp((S.pet.happy || 70) + (bigWin ? 14 : 7), 0, 100);
  S.pet.xp = (S.pet.xp || 0) + (bigWin ? 3 : 1);
  S.pet.treats = clamp((S.pet.treats || 0) + (bigWin ? 2 : 1), 0, 99);
  S.pet.lastAct = Date.now(); S.pet.lastDay = localDay();
  const lines = {
    rt: bigWin ? ['ALL routines finished!! I’m SO proud of you!! 🎉💖'] : ['Yay!! One more routine ticked off! 🎀✨', 'Look at you staying on track! 💖', 'So organized, bestie! +1 treat 🍓'],
    sk: bigWin ? ['Full skincare glow complete!! Sparkling queen!! ✨💖'] : ['Glow-up queen!! ✨🧴💖', 'Your skin is thanking you right now 🌸', 'Radiant & glowing! +1 treat 🍓'],
    ex: bigWin ? ['WORKOUT COMPLETE!! You crushed it!! 💪🎉💖'] : ['Strong & unstoppable!! 💪🎀', 'That set was fire! Keep shining ✨', 'So proud of you! +1 treat 🍓'],
    wat: bigWin ? ['8/8 water glasses!! Hydration queen!! 💧🎉💙'] : ['Hydration queen! 💧💙', 'Refreshing sip! Your skin loves this ✨', 'Splashy glow! +1 treat 🍓'],
    food: ['Yummy! Logged like a pro 🍓✨', 'Fueling your body right! 💖', 'Great job tracking! +1 treat 🍓']
  };
  petAutoGear = ({ ex: 'dumbbell', wat: 'bottle' })[kind] || '';
  const arr = lines[kind] || ['So proud of you! 💖'];
  petSay(arr[Math.floor(Math.random() * arr.length)], -1, bigWin ? 'excited' : 'happy');
}

function petUpdateSheet() {
  const lv = petLvl(), mood = petEmotionState();
  if ($('#pet_h')) $('#pet_h').textContent = Math.round(S.pet.happy) + '%';
  if ($('#pet_t')) $('#pet_t').textContent = S.pet.treats;
  if ($('#pet_lv')) $('#pet_lv').textContent = 'Lv. ' + lv;
  if ($('#pet_ttl')) $('#pet_ttl').textContent = petTitle(lv);
  if ($('#pet_hbar')) $('#pet_hbar').style.width = clamp(S.pet.happy, 0, 100) + '%';
  if ($('#pet_mood')) $('#pet_mood').textContent = petMoodLabel(mood);
  petApplyEmotion($('#pet_big_svg'), mood);
}

SH.pet = {
  t: 'Blushy Kitty 🎀',
  btn: 'Close',
  customHtml: () => {
    const lv = petLvl(), nudge = petNudge(), mood = petEmotionState();
    const say = petLastLine || nudge.msg;
    return `<div class="pet-stage">
        <div class="pet-mood-pill" id="pet_mood">${petMoodLabel(mood)}</div>
        <button type="button" class="pet-avatar-btn" id="pet_big" data-a="petPat" aria-label="Pet Blushy Kitty">
          <svg class="pet-svg ${mood !== 'idle' ? mood : ''}" id="pet_big_svg" viewBox="0 0 80 96" width="110" height="132">${$("#pet-svg") ? $("#pet-svg").innerHTML : ""}</svg>
        </button>
        <div class="pet-say" id="pet_say">${esc(say)}</div>
      </div>
      <div class="nt-g" style="grid-template-columns:repeat(3,1fr);margin-bottom:10px">
        <div class="nt"><small>Happiness</small><b id="pet_h">${Math.round(S.pet.happy)}%</b><em>mood</em></div>
        <div class="nt"><small>Treats</small><b id="pet_t">${S.pet.treats}</b><em>🍓 earned</em></div>
        <div class="nt"><small>Bond</small><b id="pet_lv">Lv. ${lv}</b><em id="pet_ttl">${petTitle(lv)}</em></div>
      </div>
      <div class="m-bar" style="margin-bottom:12px"><i id="pet_hbar" style="width:${clamp(S.pet.happy, 0, 100)}%;background:linear-gradient(90deg,var(--ac2),var(--ac))"></i></div>
      <div class="pet-acts">
        <button type="button" data-a="petPat"><span>🤍</span>Pet</button>
        <button type="button" data-a="petFeed"><span>🍓</span>Feed treat</button>
        <button type="button" data-a="petCheer"><span>✨</span>Cheer me</button>
      </div>
      ${moodPickerHtml(wd())}
      <div class="swp-l" style="text-align:center">Cute Gear (unlock via habits)</div>
      <div class="pet-gears" id="pet_gears">${PET_GEARS.map(([id, lb, fn]) => { const ok = fn(); return `<button type="button" class="${(S.pet.gear || 'auto') === id ? 'sel' : ''} ${ok ? '' : 'lk'}" data-a="petGear" data-v="${id}">${ok ? lb : '🔒 ' + lb.replace(/^\S+\s/, '')}</button>`; }).join('')}</div>
      <p class="nt-note" style="margin:0 0 8px;text-align:center">Tip: rub Kitty’s head to make her purr, or drag her anywhere on screen 🎀</p>`;
  },
  after: () => {
    petUpdateSheet();
    const big = $('#pet_big');
    if (!big) return;
    let rub = null;
    big.addEventListener('pointerdown', e => { rub = { id: e.pointerId, x: e.clientX, y: e.clientY, dist: 0, ticks: 0 }; try { big.setPointerCapture(e.pointerId); } catch (_) {} });
    big.addEventListener('pointermove', e => {
      if (!rub || e.pointerId !== rub.id) return;
      rub.dist += Math.hypot(e.clientX - rub.x, e.clientY - rub.y);
      rub.x = e.clientX; rub.y = e.clientY;
      if (rub.dist >= 36) {
        rub.dist = 0; rub.ticks++;
        const svg = $('#pet_big_svg'), say = $('#pet_say');
        if (svg) svg.classList.add('p-nuzzle', 'happy');
        petFloat(e.clientX, e.clientY, rub.ticks % 2 ? '💖' : '✨');
        if (rub.ticks === 1 || rub.ticks % 3 === 0) {
          petChime('pat'); vib(10);
          if (rub.ticks <= 6) {
            S.pet.happy = clamp((S.pet.happy || 70) + 2, 0, 100);
            S.pet.lastAct = Date.now(); S.pet.lastDay = localDay();
            save(); petUpdateSheet(); petRenderDock();
          }
          if (say) say.textContent = ['Purrrrr~ 💖', 'Hehe, right behind the ears! 🎀', 'So cozy~ ✨'][rub.ticks % 3];
        }
      }
    });
    const endRub = e => {
      if (!rub || e.pointerId !== rub.id) return;
      const svg = $('#pet_big_svg');
      if (svg) svg.classList.remove('p-nuzzle');
      if (rub.ticks > 0) {
        petRubbed = true; setTimeout(() => { petRubbed = false; }, 160);
        petTempMood = 'happy'; clearTimeout(petEmoTm);
        petEmoTm = setTimeout(() => { petTempMood = ''; petRenderDock(); petUpdateSheet(); }, 1800);
        petUpdateSheet(); petRenderDock();
      }
      rub = null;
    };
    big.addEventListener('pointerup', endRub);
    big.addEventListener('pointercancel', endRub);
  },
  ok: () => {}
};

/* ---------- Daily Routine ---------- */
const RT_EMO = ['🌅', '🛏️', '🪥', '🚿', '🧴', '💄', '💧', '☕', '🍵', '🥣', '🍳', '🥗', '💊', '🧘‍♀️', '💪', '🚶‍♀️', '📚', '💻', '💼', '📝', '🧹', '🧺', '🍎', '🛁', '💅', '🎧', '📱', '🌙', '😴', '🌸', '🎀', '✨'];
const RT_LINKS = [
  ['', 'None', '', ''],
  ['sk_am', '☀️ Morning Skincare', 'Morning Skincare', '🧴'],
  ['sk_pm', '🌙 Night Skincare', 'Night Skincare', '🌙'],
  ['sk', '✨ All Skincare', 'Daily Skincare', '✨'],
  ['ex', '💪 Exercise', 'Daily Workout', '💪']
];
const RT_STARTERS = [
  { ic: '🧴', n: 'Morning Skincare', s: '07:30', e: '07:45', link: 'sk_am' },
  { ic: '💧', n: 'Morning water', s: '08:00', e: '08:15' },
  { ic: '💪', n: 'Daily Workout', s: '18:00', e: '18:30', link: 'ex' },
  { ic: '🌙', n: 'Night Skincare', s: '22:00', e: '22:15', link: 'sk_pm' }
];
let activeRt = null, rtEmo = '🌸', rtDays = [0, 1, 2, 3, 4, 5, 6], rtLink = '', RTBUSY = false;
const RTSEC = $('#rtpg');
const RS = Spring(0, y => { if (RTSEC) RTSEC.scrollTop = y; });
RTSEC.addEventListener('pointerdown', () => RS.stop(), { passive: true });
RTSEC.addEventListener('wheel', () => RS.stop(), { passive: true });

const TM = /^\d{1,2}:\d{2}$/;
const toMin = t => { const p = String(t || '').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); };
const minStr = m => { m = clamp(m, 0, 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const fmt12 = t => { const m = toMin(t), h = Math.floor(m / 60) % 24; return { t: ((h % 12) || 12) + ':' + String(m % 60).padStart(2, '0'), ap: h >= 12 ? 'PM' : 'AM' }; };
const t12 = t => { const f = fmt12(t); return f.t + ' ' + f.ap; };
const durTxt = m => { m = Math.max(1, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? h + 'h' + (r ? ' ' + r + 'm' : '') : m + ' min'; };
const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
const rdKey = () => isoWeekKey() + '-' + S.rp;
const rtOk = r => r && r.id != null && typeof r.n === 'string' && Array.isArray(r.d) && TM.test(r.s || '');

function rtList(day) {
  const L = S.routine.filter(r => rtOk(r) && r.d.includes(day)).sort((a, b) => toMin(a.s) - toMin(b.s));
  const own = L.map((r, i) => {
    const s = toMin(r.s);
    let e = r.e && TM.test(r.e) ? toMin(r.e) : (i < L.length - 1 ? toMin(L[i + 1].s) : s + 60);
    if (e <= s) e = r.e && TM.test(r.e) ? 1440 : s + 30;
    return { ...r, _s: s, _e: Math.min(e, 1440), _chkId: String(r.id), _carry: false };
  });
  const pv = (day + 6) % 7, carry = S.routine.filter(r => rtOk(r) && r.d.includes(pv) && r.e && TM.test(r.e) && toMin(r.e) > 0 && toMin(r.e) < toMin(r.s)).map(r => ({ ...r, s: '00:00', _s: 0, _e: toMin(r.e), _chkId: r.id + '-c', _carry: true }));
  return own.concat(carry).sort((a, b) => a._s - b._s);
}
function rtState() {
  const list = rtList(S.rp), now = nowMin(), isToday = S.rp === wd();
  let c = null, nx = null;
  if (isToday) {
    list.forEach(r => { if (r._s <= now && now < r._e) c = r; });
    nx = list.find(r => r._s > now) || null;
  }
  return { list, cur: c, next: nx, now, isToday };
}
function rtDayLbl(dl) {
  const k = dl.join();
  if (dl.length === 7) return '';
  if (k === '0,1,2,3,4') return 'Weekdays';
  if (k === '5,6') return 'Weekends';
  return dl.map(i => WK[i]).join(', ');
}

function setHTML(el, h) { if (el._h !== h) { el._h = h; el.innerHTML = h; } }
const firstEmoji = s => { s = s.trim(); if (!s) return ''; if (window.Intl && Intl.Segmenter) { for (const g of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)) return g.segment; } return Array.from(s)[0]; };
const rtHas = (arr, chkId) => arr.some(x => String(x) === String(chkId));
function syncLinkDoneAt(day, wk = isoWeekKey()) {
  S.rdoneAt = S.rdoneAt || {};
  const setOrDel = (tag, isDone) => {
    const lk = wk + '-' + day + '-link-' + tag;
    if (isDone) { if (!S.rdoneAt[lk]) S.rdoneAt[lk] = nowTime12(); }
    else delete S.rdoneAt[lk];
  };
  const p = getPlan(day, wk), exTot = p.e.reduce((a, e) => a + e[1], 0);
  const exDn = p.e.reduce((a, e, j) => a + Math.min(e[1], S.done[exKey(day, j, p)] || 0), 0);
  setOrDel('ex', exTot > 0 && exDn >= exTot);
  const allSk = skFor(day), skD = S.skdone[skKey(day, wk)] || [];
  [['sk_am', allSk.filter(x => x.t === 'am')], ['sk_pm', allSk.filter(x => x.t === 'pm')], ['sk', allSk]].forEach(([tag, items]) => {
    setOrDel(tag, items.length > 0 && items.every(x => skD.includes(x.id)));
  });
}
function syncAllLinkDoneAt() { for (let d = 0; d < 7; d++) syncLinkDoneAt(d); }
function prevIsoWeekKey(wk) {
  const m = String(wk || '').match(/^(\d{4})-W(\d{2})$/);
  if (!m) return isoWeekKey(new Date(Date.now() - 7 * 864e5));
  const jan4 = new Date(+m[1], 0, 4);
  const mon = new Date(jan4.getFullYear(), 0, 4 - ((jan4.getDay() + 6) % 7) + (+m[2] - 2) * 7);
  return isoWeekKey(mon);
}
function rtLinkInfo(r, day, wk = isoWeekKey()) {
  if (!r || !r.link) return null;
  const fromPrevWk = !!(r._carry && day === 0);
  const d = r._carry ? (day + 6) % 7 : day;
  const srcWk = fromPrevWk ? prevIsoWeekKey(wk) : wk;
  const arch = fromPrevWk ? (S.archive && S.archive[srcWk]) : null;
  const doneSrc = fromPrevWk ? ((arch && arch.done) || {}) : S.done;
  const skSrc = fromPrevWk ? ((arch && arch.skdone) || {}) : S.skdone;
  const atSrc = fromPrevWk ? ((arch && arch.rdoneAt) || {}) : S.rdoneAt;
  const genSrc = fromPrevWk ? ((arch && arch.gentle) || {}) : S.gentle;
  const lk = srcWk + '-' + d + '-link-' + r.link;
  if (r.link === 'ex') {
    const p = (genSrc && genSrc[gKey(d, srcWk)]) ? GENTLE_PLAN : getRawPlan(d);
    const tot = p.e.reduce((a, e) => a + e[1], 0);
    const dn = p.e.reduce((a, e, j) => a + Math.min(e[1], doneSrc[exKey(d, j, p)] || 0), 0);
    const done = tot > 0 && dn >= tot;
    return { done, doneAt: done ? ((atSrc && atSrc[lk]) || '') : '', tab: 2, lbl: 'Exercise', status: done ? '🔗 Complete ✓' : `🔗 ${dn}/${tot} sets` };
  }
  if (r.link === 'sk_am' || r.link === 'sk_pm' || r.link === 'sk') {
    const allSk = skFor(d);
    const items = r.link === 'sk' ? allSk : allSk.filter(x => x.t === (r.link === 'sk_am' ? 'am' : 'pm'));
    const skD = skSrc[skKey(d, srcWk)] || [], tot = items.length, dn = items.filter(x => skD.includes(x.id)).length;
    const done = tot > 0 && dn >= tot;
    const lbl = r.link === 'sk_am' ? 'Morning Skincare' : r.link === 'sk_pm' ? 'Night Skincare' : 'Skincare';
    return { done, doneAt: done ? ((atSrc && atSrc[lk]) || '') : '', tab: 1, lbl, status: !tot ? '🔗 No steps' : (done ? '🔗 Complete ✓' : `🔗 ${dn}/${tot} steps`) };
  }
  return null;
}
function rtIsDone(r, day, doneArr, wk = isoWeekKey()) {
  const li = rtLinkInfo(r, day, wk);
  return li ? li.done : rtHas(doneArr || [], r._chkId);
}
function renderRoutine(fromRender = false) {
  const st = rtState(), L = st.list, done = S.rdone[rdKey()] || [];
  const total = L.length, dn = L.filter(r => rtIsDone(r, S.rp, done)).length;
  if (!fromRender) {
    syncHeader();
    if (cur === 0) renderDays();
  }

  let lab = '🎀 Daily routine', ic = '🌸', ttl = 'Plan your day', sub = 'Add your routines and see what’s happening right now.';
  if (S.routine.length && !total) { lab = WKF[S.rp]; ic = '🌿'; ttl = 'Nothing planned'; sub = 'This day is free. Add a routine if you like.'; }
  else if (total && !st.isToday) { lab = WKF[S.rp]; ic = '📅'; ttl = total + ' routine' + (total > 1 ? 's' : ''); sub = 'Tap ↩ Today to see what’s on right now.'; }
  else if (st.cur) {
    lab = '🎀 Right now'; ic = st.cur.ic || '🌸'; ttl = st.cur.n;
    const wraps = !st.cur._carry && st.cur.e && TM.test(st.cur.e) && toMin(st.cur.e) > 0 && toMin(st.cur.e) < st.cur._s;
    sub = 'until ' + (wraps ? t12(st.cur.e) : t12(minStr(st.cur._e))) + ' · ' + durTxt(wraps ? (1440 - st.now) + toMin(st.cur.e) : (st.cur._e - st.now)) + ' left';
  }
  else if (st.next) { lab = '✨ Up next'; ic = st.next.ic || '🌸'; ttl = st.next.n; sub = 'at ' + t12(st.next.s) + ' · in ' + durTxt(st.next._s - st.now); }
  else if (total) { lab = '🌙 Today'; ic = '🌙'; if (dn === total) { ttl = 'All done for today'; sub = 'Rest well, you did great ✨'; } else { ttl = 'Day is wrapping up'; sub = (total - dn) + ' not ticked yet'; } }
  if ($('#rthero')) {
    $('#rthero').style.display = S.routine.length ? '' : 'none';
    if (S.routine.length) {
      const curLi = st.cur ? rtLinkInfo(st.cur, S.rp) : null;
      const curChk = st.cur ? rtIsDone(st.cur, S.rp, done) : false;
      const heroChk = st.cur ? (curLi
        ? `<button class="chk lnk ${curChk ? 'on' : ''}" data-a="rtGoLink" data-i="${curLi.tab}" data-l="${esc(curLi.lbl)}" aria-label="Open ${esc(curLi.lbl)}">${curChk ? '✓' : '↗'}</button>`
        : `<button class="chk ${curChk ? 'on' : ''}" data-a="rtChk" data-chk="${st.cur._chkId}" aria-label="Mark current routine done">${curChk ? '✓' : ''}</button>`) : '';
      $('#rthero').innerHTML = `<h3><span>${lab}</span><span>${total ? dn + ' / ' + total + ' done' : ''}</span></h3>
        <div class="rt-big"><div class="rt-bic">${esc(ic)}</div><div class="nm"><b>${esc(ttl)}</b><small>${esc(sub)}</small></div>${heroChk}</div>
        ${total ? `<div class="m-bar" style="margin-top:12px"><i style="width:${Math.round(dn / total * 100)}%;background:linear-gradient(90deg,var(--ac2),var(--ok))"></i></div>` : ''}`;
    }
  }

  const row = r => {
    const li = rtLinkInfo(r, S.rp), isDone = li ? li.done : rtHas(done, r._chkId);
    const doneAt = li ? li.doneAt : ((isDone && S.rdoneAt && S.rdoneAt[rdKey() + '-' + r._chkId]) || '');
    const isCur = !!(st.cur && st.cur._chkId === r._chkId), past = st.isToday && r._e <= st.now;
    const f = fmt12(r.s), parts = [], dl = rtDayLbl(r.d);
    if (r.e) parts.push('until ' + t12(r.e));
    if (dl && !r._carry) parts.push(dl);
    const pct = isCur ? clamp(Math.round((st.now - r._s) / (r._e - r._s) * 100), 3, 100) : 0;
    const chkBtn = li
      ? `<button class="chk lnk ${isDone ? 'on' : ''}" data-a="rtGoLink" data-i="${li.tab}" data-l="${esc(li.lbl)}" aria-label="Open ${esc(li.lbl)}">${isDone ? '✓' : '↗'}</button>`
      : `<button class="chk ${isDone ? 'on' : ''}" data-a="rtChk" data-chk="${r._chkId}" aria-label="Mark done">${isDone ? '✓' : ''}</button>`;
    const metaBits = [
      li ? `<span class="rt-lnk-meta">${esc(li.status)}</span>` : '',
      parts.length ? `<span>${esc(parts.join(' · '))}</span>` : '',
      doneAt ? `<span class="note-pill has ex-done-at rt-done-at">🕒 ${esc(doneAt)}</span>` : ''
    ].filter(Boolean).join('');
    return `<div class="rt-row ${isCur ? 'cur' : ''} ${past ? 'past' : ''}" data-rt="${r._chkId}">
      <div class="rt-time"><b>${f.t}</b><small>${f.ap}</small></div>
      <div class="rt-rail"><i></i></div>
      <div class="rt-body" data-lp="rt" data-id="${r.id}" data-carry="${r._carry ? '1' : ''}">
        ${isCur ? '<span class="rt-flag">🎀 Now</span>' : ''}
        <span class="rt-ic">${esc(r.ic || '🌸')}</span>
        <div class="nm" data-a="rtEdit" data-id="${r.id}"><span class="${isDone ? 'fin' : ''}">${esc(r.n)}</span>${r.note ? `<small class="tp">${esc(r.note)}</small>` : ''}${metaBits ? `<div class="rt-meta-row">${metaBits}</div>` : ''}${isCur ? `<div class="rt-prog"><i style="width:${pct}%"></i></div>` : ''}</div>
        ${chkBtn}
      </div>
    </div>`;
  };

  let html = '';
  const remSt = RT_STARTERS.map((s, idx) => ({ ...s, _idx: idx })).filter(s => !S.routine.some(r => r.n.toLowerCase() === s.n.toLowerCase()));
  if (!S.routine.length) {
    html = `<div class="card rt-empty">
      <div class="rt-emp-hd">
        <div class="rt-emp-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div>
        <div><b>No routines yet</b><small>Add habits to see what’s next on your timeline.</small></div>
      </div>
      <div class="rt-emp-lbl">Quick add</div>
      <div class="rt-starters">${remSt.map(st => `<button type="button" class="rt-st" data-a="rtStarter" data-i="${st._idx}"><span class="st-tm">${t12(st.s)}</span><span class="st-ic">${st.ic}</span><span class="st-nm">${esc(st.n)}</span><span class="st-add">＋ Add</span></button>`).join('')}</div>
      <button type="button" class="add" data-a="rtAdd" style="width:100%;margin:0">＋ Add custom routine</button>
    </div>`;
  } else {
    if (total) html += `<div class="rt-tl">${L.map(row).join('')}</div>`;
    html += `<button class="add" data-a="rtAdd">＋ Add routine</button>`;
  }
  if ($('#rtlist')) setHTML($('#rtlist'), html);
}

function flyBuddy(from, to, ms, done) {
  if (RM.matches || !document.body.animate) { done(); return; }
  const b = document.createElement('div');
  b.className = 'rt-buddy'; b.textContent = '💖'; document.body.appendChild(b);
  const k = (x, y, sc, rot) => ({ transform: `translate(${x - 14}px,${y - 14}px) scale(${sc}) rotate(${rot}deg)` });
  const mx = (from.x + to.x) / 2 + 46, my = Math.max(24, Math.min(from.y, to.y) - 70);
  const an = b.animate([
    { ...k(from.x, from.y, 0.3, -20), opacity: 0 },
    { ...k(mx, my, 1.3, 12), opacity: 1, offset: 0.45 },
    { ...k(to.x, to.y, 0.95, 0), opacity: 1, offset: 0.9 },
    { ...k(to.x, to.y, 0.2, 0), opacity: 0 }
  ], { duration: ms + 250, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'forwards' });
  an.onfinish = () => { b.remove(); done(); };
}
function burst(x, y) {
  if (RM.matches || !document.body.animate) return;
  const em = ['✨', '💖', '🌸', '✨', '💗', '🎀', '✨', '🌷'];
  em.forEach((c, i) => {
    const s = document.createElement('span');
    s.className = 'rt-sp'; s.textContent = c; document.body.appendChild(s);
    const ang = i / em.length * Math.PI * 2, r = 34 + Math.random() * 22, cx = Math.cos(ang), cy = Math.sin(ang);
    const an = s.animate([
      { transform: `translate(${x - 7}px,${y - 7}px) scale(.4)`, opacity: 1 },
      { transform: `translate(${x - 7 + cx * r}px,${y - 7 + cy * r}px) scale(1.2) rotate(${(Math.random() - 0.5) * 80}deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${x - 7 + cx * r * 1.25}px,${y - 7 + cy * r * 1.25 + 10}px) scale(.6)`, opacity: 0 }
    ], { duration: 800, easing: 'ease-out', fill: 'forwards' });
    an.onfinish = () => s.remove();
  });
}

function jumpNow(auto) {
  const today = wd();
  if (S.rp !== today) {
    if (auto) return;
    setDay(today);
  }
  const st = rtState(), t = st.cur || st.next;
  if (!t) {
    if (!auto) showToast(S.routine.length ? 'All done for today 🌙' : 'Add your first routine 🌸');
    return;
  }
  const el = RTSEC.querySelector(`[data-rt="${t._chkId}"]`), btn = document.querySelector('.seg button[data-i="0"]');
  if (!el || !btn) return;
  const sr = RTSEC.getBoundingClientRect(), start = RTSEC.scrollTop, max = Math.max(0, RTSEC.scrollHeight - RTSEC.clientHeight);
  const top = clamp(start + el.getBoundingClientRect().top - sr.top - 150, 0, max);
  const dr = el.querySelector('.rt-rail i').getBoundingClientRect(), br = btn.getBoundingClientRect();
  const to = { x: dr.left + dr.width / 2, y: dr.top + dr.height / 2 - (top - start) };
  const from = { x: br.left + br.width / 2, y: br.top + 10 };
  const ms = RM.matches ? 0 : Math.min(900, 420 + Math.abs(top - start) * 0.35);

  RTBUSY = true;
  RS.set(start);
  RS.to(top, 0.82, 0.7);
  flyBuddy(from, to, ms, () => {
    const live = RTSEC.querySelector(`[data-rt="${t._chkId}"]`) || el;
    live.classList.add('arrive');
    burst(to.x, to.y);
    setTimeout(() => { live.classList.remove('arrive'); RTBUSY = false; }, 1900);
  });
}

/* ===== Cycle tracking page (full screen, Samsung-style) ===== */
let cypOn = 0, enOpen = 0, cyEnSel = new Set(), cyEnInit = '', cyEnYr = 0, cyEnMo = 0, enDrag = null;
const cyDs = dt => { const p = x => String(x).padStart(2, '0'); return dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate()); };
const cyFmt = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, o);
const cyDM = { day: 'numeric', month: 'short' }, cyWDM = { weekday: 'short', day: 'numeric', month: 'short' };
const cyRange = (a, b) => { if (a === b) return cyFmt(a, cyDM); if (a.slice(5, 7) !== b.slice(5, 7)) return cyFmt(a, cyDM) + '–' + cyFmt(b, cyDM); const fb = cyFmt(b, cyDM), da = +a.slice(8), db = +b.slice(8); return /^\d/.test(fb) ? da + '–' + fb : cyFmt(a, cyDM) + '–' + db; };
function cyGrid(yr, mo) {
  const lead = new Date(yr, mo, 1).getDay(), dim = new Date(yr, mo + 1, 0).getDate(), rows = Math.ceil((lead + dim) / 7), cells = [];
  for (let i = 0; i < rows * 7; i++) { const dt = new Date(yr, mo, 1 - lead + i); cells.push({ ds: cyDs(dt), n: dt.getDate(), pad: dt.getMonth() !== mo }); }
  return cells;
}
/* Period days to colour red from a start day: never fewer than the usual 5 (or the user's own setting), so one short past period can't shrink it */
const cyUsualPer = ci => Math.max(2, Math.min(8, Math.max((ci && ci.perLen) || 0, (S.cyc && S.cyc.basePer) || 5)));
function cyMaps(ci) {
  const pred = new Set(), fert = new Set(), ovu = new Set(), predStart = new Set(), wins = [];
  if (ci) {
    const stale = ci.day > 90, usual = cyUsualPer(ci), last = ci.eps[ci.eps.length - 1].start, eps6 = ci.eps.slice(-6);
    const starts = eps6.map((e, i) => { const g = eps6[i + 1] ? dDiff(e.start, eps6[i + 1].start) : 0; return [e.start, g >= 21 && g <= 45 ? g : ci.len]; });
    if (!stale) for (let k = 1; k <= 6; k++) starts.push([dAdd(last, k * ci.len), ci.len]);
    starts.forEach(([s, L]) => {
      const o = cyOvOff(L);
      for (let j = o - 5; j <= o; j++) fert.add(dAdd(s, j));
      ovu.add(dAdd(s, o));
      wins.push({ fs: dAdd(s, o - 5), fe: dAdd(s, o), ov: dAdd(s, o) });
    });
    if (!stale) {
      const le = ci.eps[ci.eps.length - 1];
      if (le.end >= dAdd(localDay(), -1)) for (let j = 0; j < usual; j++) { const ds = dAdd(le.start, j); if (ds > le.end) pred.add(ds); }
      for (let k = 1; k <= 6; k++) { const s = dAdd(last, k * ci.len); predStart.add(s); for (let j = 0; j < usual; j++) pred.add(dAdd(s, j)); }
    }
  }
  return { pred, fert, ovu, predStart, wins };
}
function cypMascot(k) {
  const face = col => `<path d="M23 33q3 3 6 0M35 33q3 3 6 0M29 39q3 3 6 0" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round"/><circle cx="19" cy="38" r="3" fill="#ff7aa6" opacity=".55"/><circle cx="45" cy="38" r="3" fill="#ff7aa6" opacity=".55"/>`;
  if (k === 'per' || k === 'pred' || k === 'late') return `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="cmP" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb3cf"/><stop offset="1" stop-color="#ff5c93"/></linearGradient></defs><path d="M32 7c4 0 6 3 8 7 9 3 17 9 17 20 0 12-10 21-25 21S7 46 7 34c0-11 8-17 17-20 2-4 4-7 8-7z" fill="url(#cmP)"/>${face('#8a2b52')}</svg>`;
  if (k === 'fert') { let pt = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; pt += `<circle cx="${(32 + 17 * Math.cos(a)).toFixed(1)}" cy="${(32 + 17 * Math.sin(a)).toFixed(1)}" r="10.5"/>`; } return `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="cmF" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c7a6ff"/><stop offset="1" stop-color="#8a55ff"/></linearGradient></defs><g fill="url(#cmF)">${pt}<circle cx="32" cy="32" r="19"/></g>${face('#3d1f8a')}</svg>`; }
  let pe = ''; for (let i = 0; i < 5; i++) pe += `<ellipse cx="32" cy="21" rx="5.5" ry="9" transform="rotate(${i * 72} 32 32)"/>`;
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#cdbfd6"/><g fill="#fff">${pe}</g><circle cx="32" cy="32" r="4" fill="#cdbfd6"/></svg>`;
}
function cypRenderMain() {
  cyEnsureDays();
  const td = localDay(), ci = cyInfo(td), c = S.cyc, m = cyMaps(ci);
  let k = 'none', title = 'Track your cycle', sub = '<span>Log your period to see predictions</span>';
  if (ci) {
    const dayT = `Cycle day ${ci.day}`, dt = cyFmt(td, cyWDM);
    sub = `<span>${dt}</span><i></i>${dayT}`;
    if (ci.onPeriod) { k = 'per'; title = 'On your period'; }
    else if (ci.day > 90) { k = 'old'; title = 'Log your latest period'; sub = `<span>${dt}</span><i></i>Last period ${cyFmt(ci.eps[ci.eps.length - 1].start, cyDM)}`; }
    else if (m.pred.has(td)) { k = 'pred'; title = 'Predicted period'; }
    else if (ci.next <= 0) { k = 'late'; title = `Period is ${-ci.next} day${ci.next === -1 ? '' : 's'} late`; }
    else if (m.fert.has(td)) { k = 'fert'; title = 'Predicted fertile window'; sub = `<span>Today</span><i></i>${dayT}`; }
    else { k = 'nxt'; title = `Next period in ${ci.next} day${ci.next === 1 ? '' : 's'}`; }
  }
  const p = $('#cyp'); p.className = p.className.replace(/\bk-\w+/g, '').trim() + ' k-' + k;
  const cells = cyGrid(cyViewYr, cyViewMo);
  const bandOf = ds => (c.days[ds] && c.days[ds].p) ? 'per' : m.pred.has(ds) ? 'pred' : m.fert.has(ds) ? 'fert' : '';
  const grpOf = b => b === 'pred' ? 'per' : b;
  const bands = cells.map(x => x.pad ? '' : grpOf(bandOf(x.ds)));
  const fadeOf = ds => { let j = 0; while (j < 10 && grpOf(bandOf(dAdd(ds, -(j + 1)))) === 'per') j++; let n = j + 1; while (n < 12 && grpOf(bandOf(dAdd(ds, n - j))) === 'per') n++; const t = n <= 1 ? 0 : j / (n - 1); return [1 - 0.5 * t, t]; };
  const grid = cells.map((x, i) => {
    if (x.pad) return `<span class="cm-c pad"><span class="n">${x.n}</span></span>`;
    const raw = bandOf(x.ds), b = bands[i];
    let st = '', fc = '';
    if (b === 'per') { const [f, t] = fadeOf(x.ds); st = ` style="--f:${(f * (raw === 'pred' ? 0.85 : 1)).toFixed(2)}"`; fc = t > 0.55 ? ' fd' : ''; }
    const nc = ['n', b === 'fert' && m.ovu.has(x.ds) ? 'ovu' : '', raw === 'pred' && m.predStart.has(x.ds) ? 'pst' : '', x.ds === td ? 'td' : ''].filter(Boolean).join(' ');
    return `<span class="cm-c${b ? ' b-' + b : ''}${fc}${b && bands[i - 1] !== b ? ' bs' : ''}${b && bands[i + 1] !== b ? ' be' : ''}"${st}><span class="${nc}">${x.n}</span></span>`;
  }).join('');
  const moT = cyFmt(cyViewYr + '-' + String(cyViewMo + 1).padStart(2, '0') + '-15', { month: 'long', year: cyViewYr === new Date().getFullYear() ? undefined : 'numeric' });
  const pl = (ok, txt) => `<span class="pl${ok ? '' : ' x'}">${txt || (ok ? 'Typical' : 'Atypical')}</span>`;
  const li = (lc, lb, v) => `<div class="cm-li" style="--lc:${lc}"><small>${lb}</small><b>${v}</b></div>`;
  let leg, reg, hist = '';
  if (ci) {
    const lastEp = ci.eps[ci.eps.length - 1], stale = ci.day > 90;
    const win = !stale ? (m.wins.find(w => w.fe >= td) || m.wins[m.wins.length - 1]) : null;
    leg = `<div class="cm-leg">${li('#ff4d7d', 'Period', cyRange(lastEp.start, lastEp.end))}${li('#4b3fa8', 'Predicted fertile window', win ? cyRange(win.fs, win.fe) : '–')}${li('#7c5cff', 'Predicted ovulation', win ? cyFmt(win.ov, cyWDM) : '–')}${li('#8a2b4d', 'Predicted next period', stale ? '–' : cyFmt(ci.nextStart, cyWDM))}</div>`;
    const gaps = []; for (let i = 1; i < ci.eps.length; i++) gaps.push(dDiff(ci.eps[i - 1].start, ci.eps[i].start));
    const hasGap = gaps.length > 0, shift = hasGap ? gaps[gaps.length - 1] - ci.len : 0;
    reg = `<div class="cyp-card cyp-reg"><h3>Cycle regularity</h3><div class="rg3"><div><small>Avg. cycle</small><b>${ci.len}<em>days</em></b>${pl(ci.len >= 21 && ci.len <= 35)}</div><div><small>Avg. period</small><b>${ci.perLen}<em>days</em></b>${pl(ci.perLen >= 2 && ci.perLen <= 7)}</div><div><small>Latest shift</small><b>${hasGap ? (shift > 0 ? '+' : '') + shift : '–'}<em>days</em></b>${hasGap ? pl(Math.abs(shift) <= 2) : pl(true, 'Learning')}</div></div></div>`;
    const allRev = [...ci.eps].reverse();
    hist = `<div class="cyp-card"><h3 class="hh">Past periods</h3><div class="cy-hist">${allRev.slice(0, 6).map((ep, idx) => { const prev = allRev[idx + 1], cLen = prev ? dDiff(prev.start, ep.start) : null, pLen = dDiff(ep.start, ep.end) + 1; return `<div class="cy-hrow"><span><b>${cyFmt(ep.start, { day: 'numeric', month: 'short', year: 'numeric' })}</b> · ${pLen}d period</span><span style="display:flex;align-items:center;gap:6px"><small style="color:var(--mu);font-weight:700">${cLen ? cLen + 'd cycle' : 'First logged'}</small><button type="button" class="x" data-a="cyDelEp" data-s="${ep.start}" data-e="${ep.end}" aria-label="Delete this period" style="padding:2px 6px;font-size:13px">✕</button></span></div>`; }).join('')}</div></div>`;
  } else {
    leg = `<div class="cm-leg">${li('#ff4d7d', 'Period', '–')}${li('#4b3fa8', 'Predicted fertile window', '–')}${li('#7c5cff', 'Predicted ovulation', '–')}${li('#8a2b4d', 'Predicted next period', '–')}</div>`;
    reg = `<div class="cyp-card cyp-reg"><h3>Cycle regularity</h3><div class="rg3"><div><small>Avg. cycle</small><b>–<em>days</em></b>${pl(true, 'Learning')}</div><div><small>Avg. period</small><b>–<em>days</em></b>${pl(true, 'Learning')}</div><div><small>Latest shift</small><b>–<em>days</em></b>${pl(true, 'Learning')}</div></div></div>`;
  }
  const wds = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, i) => `<span${i === 0 ? ' class="su"' : ''}>${w}</span>`).join('');
  $('#cyp-main').innerHTML = `<div class="cyp-hero"><div><h2>${title}</h2><div class="cyp-sub">${sub}</div></div><div class="cyp-mas">${cypMascot(k)}</div></div>
    <div class="cyp-card"><div class="cm-hd"><button type="button" data-a="cyMo" data-d="-1" aria-label="Previous month">‹</button><b>${moT}</b><button type="button" data-a="cyMo" data-d="1" aria-label="Next month">›</button></div><div class="en-wd">${wds}</div><div class="cm-g">${grid}</div>${leg}</div>
    ${reg}${hist}<p class="cyp-note">Stored privately on this device. Estimates only, not medical advice.</p>`;
}
function cyRefresh() { if (cypOn) cypRenderMain(); }
function cypOpen() {
  if (cypOn) return;
  const n = new Date(); cyViewYr = n.getFullYear(); cyViewMo = n.getMonth();
  cypOn = 1; cypRenderMain();
  const p = $('#cyp'); p.removeAttribute('inert'); p.setAttribute('aria-hidden', 'false');
  $('#cyp-main').scrollTop = 0; void p.offsetWidth; p.classList.add('on');
  try { history.pushState({ cyp: 1 }, ''); } catch (_) {}
  const bk = p.querySelector('.cyp-ib'); if (bk) bk.focus({ preventScroll: true });
}
function cypClose(fromPop) {
  if (!cypOn) return;
  const steps = enOpen ? 2 : 1;
  if (enOpen) cyEnClose(true);
  cypOn = 0; const p = $('#cyp'); p.classList.remove('on'); p.setAttribute('inert', ''); p.setAttribute('aria-hidden', 'true');
  if (!fromPop) { if (history.state && history.state.cyp) { try { history.go(-steps); } catch (_) {} } const hb = $('#hd-cyc'); if (hb) hb.focus({ preventScroll: true }); }
}
function cyEnOpen() {
  if (enOpen) return;
  cyEnsureDays();
  cyEnSel = new Set(Object.keys(S.cyc.days).filter(k => S.cyc.days[k] && S.cyc.days[k].p));
  cyEnInit = [...cyEnSel].sort().join();
  const n = new Date(); cyEnYr = n.getFullYear(); cyEnMo = n.getMonth();
  enOpen = 1; cypRenderEnter();
  const e = $('#cyp-en'); e.removeAttribute('inert'); void e.offsetWidth; e.classList.add('on');
  try { history.pushState({ cyp: 2 }, ''); } catch (_) {}
}
function cyEnClose(fromPop) {
  const was = enOpen; enOpen = 0; enDrag = null; const e = $('#cyp-en'); e.classList.remove('on'); e.setAttribute('inert', '');
  if (was && !fromPop && history.state && history.state.cyp === 2) { try { history.back(); } catch (_) {} }
}
addEventListener('popstate', () => { const st = history.state; if (enOpen && !(st && st.cyp === 2)) cyEnClose(true); if (cypOn && !(st && st.cyp)) cypClose(true); });
function cypRenderEnter() {
  const first = new Date(cyEnYr, cyEnMo, 1);
  const ttl = first.toLocaleDateString(undefined, { month: 'long', year: cyEnYr === new Date().getFullYear() ? undefined : 'numeric' });
  const wds = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, i) => `<span${i === 0 ? ' class="su"' : ''}>${w}</span>`).join('');
  $('#cyp-en').innerHTML = `<h2 class="en-t">Enter period</h2><div class="cyp-card en-card"><div class="cm-hd"><button type="button" data-a="cyEnMo" data-d="-1" aria-label="Previous month">‹</button><b>${ttl}</b><button type="button" data-a="cyEnMo" data-d="1" aria-label="Next month"${cyEnYr * 12 + cyEnMo >= new Date().getFullYear() * 12 + new Date().getMonth() ? ' disabled style="opacity:.3"' : ''}>›</button></div><div class="en-wd">${wds}</div><div class="en-grid" id="en-grid"></div></div><div class="en-act"><button type="button" data-a="cyEnCancel">Cancel</button><i></i><button type="button" id="en-save" data-a="cyEnSave">Save</button></div>`;
  cypPaintEnter();
}
function cypPaintEnter() {
  const td = localDay(), g = $('#en-grid'); if (!g) return;
  const usual = cyUsualPer(cyInfo(td)), sorted = [...cyEnSel].sort(), info = {}, pv = {};
  for (let i = 0; i < sorted.length;) {
    let e = i; while (e + 1 < sorted.length && dAdd(sorted[e], 1) === sorted[e + 1]) e++;
    const len = e - i + 1, ongoing = sorted[e] >= dAdd(td, -1), N = ongoing ? Math.max(len, usual) : len;
    for (let k = 0; k < len; k++) info[sorted[i + k]] = [k, N];
    if (ongoing) for (let k = len; k < N; k++) pv[dAdd(sorted[i], k)] = [k, N];
    i = e + 1;
  }
  const fade = (k, N) => { const t = N <= 1 ? 0 : k / (N - 1); return [(1 - 0.5 * t).toFixed(2), t > 0.55 ? ' fd' : '']; };
  g.innerHTML = cyGrid(cyEnYr, cyEnMo).map(x => {
    const fut = !x.pad && x.ds > td, sel = !x.pad && cyEnSel.has(x.ds), prev = !x.pad && !sel && pv[x.ds], dis = x.pad || fut;
    let st = '', fc = '';
    if (sel) { const [f, c] = fade(info[x.ds][0], info[x.ds][1]); st = ` style="--f:${f}"`; fc = c; }
    else if (prev) { const [f, c] = fade(prev[0], prev[1]); st = ` style="--f:${f}"`; fc = c; }
    return `<button type="button" class="en-d${x.pad ? ' pad' : ''}${fut && !prev ? ' fut' : ''}${sel ? (info[x.ds][0] === 0 ? ' s1' : ' s2') : ''}${prev ? ' pv' : ''}${fc}${x.ds === td ? ' td' : ''}"${st} data-d="${x.ds}"${dis ? ' disabled' : ''} aria-pressed="${sel}"><span class="n">${x.n}</span></button>`;
  }).join('');
  const dirty = [...cyEnSel].sort().join() !== cyEnInit, sv = $('#en-save');
  if (sv) { sv.classList.toggle('dis', !dirty); sv.disabled = !dirty; }
}
function cyEnApply(ds, mode) { if (mode === 'add') cyEnSel.add(ds); else cyEnSel.delete(ds); vib(6); cypPaintEnter(); }
function cyEnSave() {
  cyEnsureDays();
  const snap = JSON.stringify(S.cyc), days = S.cyc.days;
  Object.keys(days).forEach(k => { if (days[k] && days[k].p && !cyEnSel.has(k)) { delete days[k].p; if (!Object.keys(days[k]).length) delete days[k]; } });
  cyEnSel.forEach(k => { const r = days[k] || {}; r.p = 1; days[k] = r; });
  S.cyc.on = 1; cySyncStarts();
  save(); render(); cyEnClose(); cypRenderMain();
  showToast('Period saved 💗', () => { S.cyc = JSON.parse(snap); save(); render(); cyRefresh(); });
}
document.addEventListener('pointerdown', e => {
  const d = e.target.closest && e.target.closest('#cyp-en .en-d:not([disabled])'); if (!d) return;
  const ds = d.dataset.d; enDrag = { mode: cyEnSel.has(ds) ? 'del' : 'add', last: ds, start: ds, moved: false, iso: !cyEnSel.has(ds) && !cyEnSel.has(dAdd(ds, -1)) && !cyEnSel.has(dAdd(ds, 1)) };
  try { $('#en-grid').setPointerCapture(e.pointerId); } catch (_) {}
  cyEnApply(ds, enDrag.mode);
});
document.addEventListener('pointermove', e => {
  if (!enDrag) return;
  const el = document.elementFromPoint(e.clientX, e.clientY), d = el && el.closest && el.closest('#cyp-en .en-d:not([disabled])');
  if (d && d.dataset.d !== enDrag.last) { enDrag.moved = true; enDrag.last = d.dataset.d; cyEnApply(d.dataset.d, enDrag.mode); }
});
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => {
  const g = enDrag; enDrag = null;
  if (g && t === 'pointerup' && !g.moved && g.mode === 'add' && g.iso) {
    const ci = cyInfo(localDay()), n = cyUsualPer(ci), td = localDay();
    for (let k = 1; k < n; k++) { const ds = dAdd(g.start, k); if (ds > td) break; cyEnSel.add(ds); }
    cypPaintEnter();
  }
}));
document.addEventListener('click', e => {
  const d = e.target.closest && e.target.closest('#cyp-en .en-d:not([disabled])');
  if (d && e.detail === 0) cyEnApply(d.dataset.d, cyEnSel.has(d.dataset.d) ? 'del' : 'add');
});
addEventListener('keydown', e => { if (e.key === 'Escape' && cypOn && !$('#cfm').classList.contains('on') && !$('#ctx').classList.contains('on') && !$('#vid').classList.contains('on')) { if (enOpen) cyEnClose(); else cypClose(); } });

SH.rt = {
  t: 'New routine',
  customHtml: () => {
    const r = activeRt != null ? S.routine.find(x => String(x.id) === String(activeRt)) : null;
    const customIc = r && r.ic && !RT_EMO.includes(r.ic) ? r.ic : '';
    const isWkd = rtDays.length === 5 && rtDays.join() === '0,1,2,3,4';
    const isWke = rtDays.length === 2 && rtDays.join() === '5,6';
    return `<label>Routine name<input id="rt_n" placeholder="e.g. Morning stretch" maxlength="40" value="${r ? esc(r.n) : ''}"></label>
      <label>Note / description (optional)<input id="rt_note" placeholder="e.g. 10 min yoga + warm lemon water" maxlength="80" value="${r && r.note ? esc(r.note) : ''}"></label>
      <div class="form-grid" style="grid-template-columns:1fr 1fr">
        <label>Starts<input id="rt_s" type="time" value="${r ? esc(r.s) : ''}"></label>
        <label>Ends (optional)<input id="rt_e" type="time" value="${r && r.e ? esc(r.e) : ''}"></label>
      </div>
      <div class="swp-l">Auto-sync with (no double logging ✨)</div>
      <div class="chips" id="rt_link">${RT_LINKS.map(([v, lb]) => `<button type="button" class="chip ${rtLink === v ? 'sel' : ''}" data-a="rtLink" data-v="${v}">${lb}</button>`).join('')}</div>
      <div class="swp-l">Icon (pick one or type any emoji)</div>
      <div class="chips" id="rt_emo">${RT_EMO.map(e => `<button type="button" class="chip ${e === rtEmo && !customIc ? 'sel' : ''}" data-a="rtEmo" data-v="${e}" style="font-size:18px;padding:5px 9px">${e}</button>`).join('')}</div>
      <label>Custom emoji (optional)<input id="rt_cemo" placeholder="e.g. 🎀 or 🍓" maxlength="12" value="${esc(customIc)}"></label>
      <div class="swp-l">Repeat</div>
      <div class="chips" id="rt_days">
        <button type="button" class="chip ${rtDays.length === 7 ? 'sel' : ''}" id="rt_all" data-a="rtAll">Every day</button>
        <button type="button" class="chip ${isWkd ? 'sel' : ''}" id="rt_wkd" data-a="rtWkd">Weekdays</button>
        <button type="button" class="chip ${isWke ? 'sel' : ''}" id="rt_wke" data-a="rtWke">Weekends</button>
        ${WK.map((w, i) => `<button type="button" class="chip ${rtDays.includes(i) ? 'sel' : ''}" data-a="rtDayChip" data-i="${i}">${w}</button>`).join('')}
      </div>
      ${r ? '<button type="button" class="chip" style="width:100%;padding:10px;margin-bottom:12px;color:#e0457b" data-a="rtDel">🗑 Delete routine</button>' : ''}`;
  },
  ok: () => {
    const n = $('#rt_n').value.trim(), note = $('#rt_note').value.trim(), s = $('#rt_s').value, e = $('#rt_e').value;
    const cemo = firstEmoji($('#rt_cemo').value);
    if (!n) { showToast('Give your routine a name'); return false; }
    if (!s) { showToast('Pick a start time'); return false; }
    if (e && toMin(e) === toMin(s)) { showToast('End time must differ from the start'); return false; }
    if (!rtDays.length) { showToast('Pick at least one day'); return false; }
    const obj = { n: n.slice(0, 40), note: note.slice(0, 80), ic: cemo || rtEmo, s, e: e || '', d: [...rtDays].sort((a, b) => a - b), link: rtLink || '' };
    const r = activeRt != null ? S.routine.find(x => String(x.id) === String(activeRt)) : null;
    if (r) Object.assign(r, obj); else S.routine.push({ id: Date.now(), ...obj });
    if (obj.link) syncAllLinkDoneAt();
    showToast(r ? 'Routine updated 🌸' : 'Routine added ✨');
  }
};

/* ---------- Skincare (Morning, Night & Weekly Care) ---------- */
const SK_EMO = ['🧼', '💧', '🧴', '☀️', '🧪', '🫧', '🎭', '👁️', '💋', '🌸', '🌙', '✨'];
let activeSk = null, skEmo = '🧴', skWhen = 'am', skDays = [0, 1, 2, 3, 4, 5, 6];
const skOk = r => r && r.id != null && typeof r.n === 'string' && Array.isArray(r.d) && (r.t === 'am' || r.t === 'pm' || r.t === 'wk');
const skKey = (day, wk = isoWeekKey()) => wk + '-' + day;
const skWkKey = () => isoWeekKey() + '-wk';
const skFor = day => S.skin.filter(r => skOk(r) && (r.t === 'am' || r.t === 'pm') && r.d.includes(day));
const skWeekly = () => S.skin.filter(r => skOk(r) && r.t === 'wk');

function syncSkinOrder() {
  const amEl = $('#skam'), pmEl = $('#skpm'), dailyWrap = $('#sk-daily');
  if (!dailyWrap || !amEl || !pmEl) return;
  if (new Date().getHours() >= 17) {
    if (dailyWrap.firstElementChild !== pmEl) dailyWrap.append(pmEl, amEl);
  } else {
    if (dailyWrap.firstElementChild !== amEl) dailyWrap.append(amEl, pmEl);
  }
}
function renderSkin(fromRender = false) {
  const td = wd(), sel = S.sp, isToday = sel === td;
  const L = skFor(sel), done = S.skdone[skKey(sel)] || [];
  const dn = L.filter(r => done.includes(r.id)).length, total = L.length;
  const wkL = skWeekly(), wkDone = S.skdone[skWkKey()] || [];
  const wkDn = wkL.filter(r => wkDone.includes(r.id)).length, wkTot = wkL.length;
  const pct = total ? Math.round(dn / total * 100) : 0;
  const msg = !total ? 'No daily steps scheduled. Add one below!' : dn === total ? (isToday ? 'Glowing! All done for today ✨' : `Glowing! ${WKF[sel]} complete ✨`) : dn ? 'Looking good, keep going 💖' : 'Time to pamper your skin 🌸';
  const subTxt = WKF[sel] + (isToday ? ' · Today' : '') + (wkTot ? ` · Weekly ${wkDn}/${wkTot} 🌸` : '');
  if (!fromRender) {
    syncHeader();
    if (cur === 1) renderDays();
  }
  $('#skhero').innerHTML = `<h3><span>✨ Skincare${isToday ? ' today' : ' · ' + WK[sel]}</span><span>${total ? dn + ' / ' + total + ' done' : ''}</span></h3>
    <div class="rt-big"><div class="rt-bic">${dn === total && total ? '✨' : '🧴'}</div><div class="nm"><b>${esc(msg)}</b><small>${esc(subTxt)}</small></div></div>
    ${total ? `<div class="m-bar" style="margin-top:12px"><i style="width:${pct}%;background:linear-gradient(90deg,var(--ac2),var(--ok))"></i></div>` : ''}`;

  const rows = r => {
    const on = done.includes(r.id), dl = rtDayLbl(r.d);
    const sub = [r.note, dl].filter(Boolean).join(' · ');
    return `<div class="row" data-lp="sk" data-id="${r.id}"><span class="rt-ic">${esc(r.ic || '🧴')}</span>
      <div class="nm" data-a="skEdit" data-id="${r.id}" style="cursor:pointer"><span class="${on ? 'fin' : ''}" style="font-weight:700">${esc(r.n)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
      <button class="chk ${on ? 'on' : ''}" data-a="skChk" data-id="${r.id}" aria-label="Mark done">${on ? '✓' : ''}</button></div>`;
  };
  const card = (t, title) => {
    const l = L.filter(r => r.t === t), doneCnt = l.filter(r => done.includes(r.id)).length;
    const allBtn = l.length && doneCnt < l.length ? `<button type="button" class="sk-done-all" data-a="skAllDone" data-v="${t}">✓ All</button>` : '';
    return `<h3><span>${title}</span><span style="display:flex;align-items:center;gap:6px">${allBtn}<span>${doneCnt} / ${l.length}</span></span></h3>` + (l.length ? l.map(rows).join('') : '<p class="hint">Nothing scheduled today.</p>');
  };
  const amEl = $('#skam'), pmEl = $('#skpm'), dailyWrap = $('#sk-daily');
  amEl.innerHTML = card('am', '☀️ Morning Glow');
  pmEl.innerHTML = card('pm', '🌙 Night Care');
  syncSkinOrder();

  /* Weekly Skincare Treatments Card */
  const wkRows = wkL.map(r => {
    const on = wkDone.includes(r.id), dl = rtDayLbl(r.d);
    const isDue = r.d.length < 7 && r.d.includes(sel);
    const pref = [r.note, dl ? 'Preferred: ' + dl : 'Any day this week'].filter(Boolean).join(' · ');
    return `<div class="row" data-lp="sk" data-id="${r.id}"><span class="rt-ic">${esc(r.ic || '🎭')}</span>
      <div class="nm" data-a="skEdit" data-id="${r.id}" style="cursor:pointer"><span class="${on ? 'fin' : ''}" style="font-weight:700">${esc(r.n)}${isDue && !on ? `<span class="today-tag">${isToday ? 'Today' : WK[sel]}</span>` : ''}</span><small>${esc(pref)}</small></div>
      <button class="chk ${on ? 'on' : ''}" data-a="skWkChk" data-id="${r.id}" aria-label="Mark weekly step done">${on ? '✓' : ''}</button></div>`;
  }).join('');
  $('#skweekly').innerHTML = `<h3><span>🌸 Weekly Care</span><span>${wkTot ? wkDn + ' / ' + wkTot : ''}</span></h3>` +
    (wkTot ? `<div class="m-bar" style="margin:4px 0 6px"><i style="width:${Math.round(wkDn / wkTot * 100)}%;background:linear-gradient(90deg,#6cd9bc,var(--ac))"></i></div>` + wkRows
      : '<p class="hint">Add weekly pamper steps like face masks, exfoliation, or lip scrubs below ✨</p>');
}

SH.sk = {
  t: 'New skincare step 🌸',
  customHtml: () => {
    const r = activeSk != null ? S.skin.find(x => String(x.id) === String(activeSk)) : null;
    const customIc = r && r.ic && !SK_EMO.includes(r.ic) ? r.ic : '';
    const isWk = skWhen === 'wk';
    return `<label>Step name<input id="sk_n" placeholder="${isWk ? 'e.g. Clay face mask or Exfoliation' : 'e.g. Vitamin C serum'}" maxlength="40" value="${r ? esc(r.n) : ''}"></label>
      <label>Product / note (optional)<input id="sk_note" placeholder="e.g. Cetaphil, 5% niacinamide, wait 2 min" maxlength="60" value="${r && r.note ? esc(r.note) : ''}"></label>
      <div class="swp-l">When</div>
      <div class="chips" id="sk_when">
        <button type="button" class="chip ${skWhen === 'am' ? 'sel' : ''}" data-a="skWhen" data-v="am">☀️ Morning</button>
        <button type="button" class="chip ${skWhen === 'pm' ? 'sel' : ''}" data-a="skWhen" data-v="pm">🌙 Night</button>
        <button type="button" class="chip ${skWhen === 'wk' ? 'sel' : ''}" data-a="skWhen" data-v="wk">🌸 Weekly</button>
      </div>
      <div class="swp-l">Icon (pick one or type any emoji)</div>
      <div class="chips" id="sk_emo">${SK_EMO.map(e => `<button type="button" class="chip ${e === skEmo && !customIc ? 'sel' : ''}" data-a="skEmo" data-v="${e}" style="font-size:18px;padding:5px 9px">${e}</button>`).join('')}</div>
      <label>Custom emoji (optional)<input id="sk_cemo" placeholder="e.g. 🎀 or 🍓" maxlength="12" value="${esc(customIc)}"></label>
      <div class="swp-l" id="sk_rep_lbl">${isWk ? 'Preferred day (optional)' : 'Repeat'}</div>
      <div class="chips" id="sk_days">
        <button type="button" class="chip ${skDays.length === 7 ? 'sel' : ''}" id="sk_all" data-a="skAll">${isWk ? 'Any day' : 'Every day'}</button>
        ${WK.map((w, i) => `<button type="button" class="chip ${skDays.includes(i) ? 'sel' : ''}" data-a="skDayChip" data-i="${i}">${w}</button>`).join('')}
      </div>
      ${r ? '<div style="display:flex;gap:8px;margin-bottom:10px"><button type="button" class="chip" style="flex:1;padding:9px" data-a="skMove" data-d="-1">↑ Move up</button><button type="button" class="chip" style="flex:1;padding:9px" data-a="skMove" data-d="1">↓ Move down</button></div><button type="button" class="chip" style="width:100%;padding:10px;margin-bottom:12px;color:#e0457b" data-a="skDel">🗑 Delete step</button>' : ''}`;
  },
  ok: () => {
    const n = $('#sk_n').value.trim(), note = ($('#sk_note') ? $('#sk_note').value.trim() : ''), cemo = firstEmoji($('#sk_cemo').value);
    if (!n) { showToast('Give this step a name'); return false; }
    if (!skDays.length) { showToast('Pick at least one day'); return false; }
    const obj = { n: n.slice(0, 40), note: note.slice(0, 60), ic: cemo || skEmo, t: skWhen, d: [...skDays].sort((a, b) => a - b) };
    const r = activeSk != null ? S.skin.find(x => String(x.id) === String(activeSk)) : null;
    if (r) Object.assign(r, obj); else S.skin.push({ id: Date.now(), ...obj });
    syncAllLinkDoneAt();
    showToast(r ? 'Step updated 🌸' : 'Step added ✨');
  }
};

function openSheet(m) {
  cfg = SH[m];
  $('#st').textContent = cfg.t;
  $('#sv').textContent = cfg.btn || 'Save';
  $('#sv').style.display = cfg.hideSave ? 'none' : 'block';
  $('#sf').innerHTML = cfg.customHtml();
  if (cfg.after) cfg.after();
  fitSheet();
  H = sh.offsetHeight || 460;
  if (!isOpen) SS.set(H);
  isOpen = 1;
  sh.inert = false;
  sh.setAttribute('aria-hidden', 'false');
  scrim.style.pointerEvents = 'auto';
  SS.to(0, 1, 0.36);
  setTimeout(() => {
    const inp = sh.querySelector('input:not([type="hidden"]):not([type="file"])');
    if (inp && window.innerWidth > 480) inp.focus();
  }, 180);
}
function closeSheet(d = 1, v = 0) {
  H = Math.max(sh.offsetHeight || 0, 420);
  isOpen = 0;
  sh.inert = true;
  sh.setAttribute('aria-hidden', 'true');
  sh.style.bottom = '0px';
  scrim.style.pointerEvents = 'none';
  if (document.activeElement && sh.contains(document.activeElement)) document.activeElement.blur();
  SS.v = v;
  SS.to(H, d, 0.32);
}
$('#sv').onclick = () => {
  const r = cfg.ok();
  if (r === false) return;
  save(); render(); closeSheet();
};
scrim.onclick = () => closeSheet();
$('#vid').addEventListener('click', e => { if (e.target === $('#vid')) closeVid(); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#cfm').classList.contains('on')) closeCfm(); else if ($('#ctx').classList.contains('on')) closeCtx(); else if ($('#vid').classList.contains('on')) closeVid(); else if (isOpen) closeSheet(); }
  if (e.key === 'Enter' && isOpen && document.activeElement && document.activeElement.tagName === 'INPUT' && document.activeElement.id !== 'fd_q' && !/^fn_/.test(document.activeElement.id)) $('#sv').click();
});
grab.addEventListener('pointerdown', e => {
  H = Math.max(sh.offsetHeight || 0, 420);
  SS.stop();
  sd = { id: e.pointerId, y: e.clientY, s: SS.x, l: 0 };
  hist = [[e.clientY, e.timeStamp]];
});
grab.addEventListener('pointermove', e => {
  if (!sd || e.pointerId !== sd.id) return;
  if (!sd.l) {
    if (Math.abs(e.clientY - sd.y) < 10) return;
    sd.l = 1; grab.setPointerCapture(e.pointerId); sd.y = e.clientY; sd.s = SS.x;
  }
  let y = sd.s + e.clientY - sd.y;
  if (y < 0) y = -rb(-y, 140);
  push(e.clientY, e.timeStamp);
  SS.set(y);
});
const endSh = () => {
  if (!sd) return;
  const l = sd.l; sd = null;
  if (!l) { SS.to(isOpen ? 0 : H, 1, 0.3); return; }
  const v = vel(), dmp = Math.abs(v) > 500 ? 0.85 : 1;
  if (SS.x + v * PROJ > H / 2) closeSheet(dmp, v);
  else { isOpen = 1; scrim.style.pointerEvents = 'auto'; SS.v = v; SS.to(0, dmp, 0.3); }
};
grab.addEventListener('pointerup', endSh);
grab.addEventListener('pointercancel', endSh);

/* ---------- Global Click Actions ---------- */
document.addEventListener('click', e => {
  if (lpFired) { lpFired = false; e.preventDefault(); return; }
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const a = b.dataset.a, i = +b.dataset.i;

  if (a === 'toastUndo') {
    const fn = toastUndoCb;
    toastUndoCb = null;
    $('#toast').classList.remove('on');
    if (fn) fn();
    return;
  }
  if (a === 'gentleToggle') {
    const day = b.dataset.d != null ? +b.dataset.d : wd();
    const k = gKey(day);
    S.gentle = S.gentle || {};
    if (S.gentle[k]) delete S.gentle[k]; else S.gentle[k] = 1;
    syncLinkDoneAt(day);
    save(); render(); petRenderDock();
    if (isOpen && cfg === SH.glow) openSheet('glow');
    if (isOpen && cfg === SH.pet) openSheet('pet');
    if (S.gentle[k]) {
      petSay('Gentle Day on ☁️ Rest is productive too — your streak is safe 🤍', -1, 'happy');
      showToast('Gentle Day on ☁️');
    } else {
      showToast('Back to regular plan 💪');
    }
    return;
  }
  if (a === 'setMood') {
    const day = b.dataset.d != null ? +b.dataset.d : wd();
    const k = mKey(day);
    S.moods = S.moods || {};
    const prev = S.moods[k] || {};
    S.moods[k] = { m: i, note: prev.note || '' };
    save(); renderExtras();
    if (isOpen && cfg === SH.glow) openSheet('glow');
    if (isOpen && cfg === SH.pet) openSheet('pet');
    const replies = [
      'Love seeing you happy today! 💖',
      'Calm & grounded energy suits you 🌿',
      'Sounds like a tired day — take it easy, okay? ☁️',
      'Deep breath… one small thing at a time 🤍',
      'Sending you the biggest Kitty hug right now 🥺💖'
    ];
    petSay(replies[i] || 'Thanks for checking in 💖', -1, i <= 1 ? 'happy' : '');
    beep();
    return;
  }
  if (a === 'glow') return openSheet('glow');
  if (a === 'glowGo') { closeSheet(); go(i); return; }
  if (a === 'gwOpen') return openSheet('guide');
  if (a === 'gwClose') return closeSheet();
  if (a === 'gwSkipRest') { stopTmr(); renderGuided(); return; }
  if (a === 'gwDone') {
    const D = getPlan(S.pd), exIdx = +b.dataset.k, k = exKey(S.pd, exIdx, D);
    const prev = S.done[k] || 0, maxS = D.e[exIdx][1];
    if (prev < maxS) {
      S.done[k] = prev + 1;
      if (S.done[k] >= maxS) S.doneAt[k] = nowTime12();
      syncLinkDoneAt(S.pd);
      const allWkDone = D.e.every((e, j) => (S.done[exKey(S.pd, j, D)] || 0) >= e[1]);
      petReact('ex', allWkDone);
      if (!D.nr && !allWkDone) startTmr(S.rest > 0 ? S.rest : (D.rs || 45), 'Rest · ' + D.e[exIdx][0]);
      else if (allWkDone) stopTmr();
      save(); render(); renderGuided();
    }
    return;
  }
  if (a === 'petGear') {
    const gDef = PET_GEARS.find(x => x[0] === b.dataset.v);
    if (!gDef) return;
    if (!gDef[2]()) { showToast('Complete more habits to unlock this gear! 🎀'); return; }
    S.pet.gear = gDef[0];
    if (gDef[0] === 'auto') petAutoGear = '';
    save(); petRenderDock(); petUpdateSheet();
    document.querySelectorAll('#pet_gears button').forEach(x => x.classList.toggle('sel', x === b));
    beep();
    return;
  }
  if (a === 'petOpen') { if (petDragged) { petDragged = false; return; } return openSheet('pet'); }
  if (a === 'petBub') {
    if (petBubTab >= 0 && petBubTab !== cur) go(petBubTab);
    else openSheet('pet');
    return;
  }
  if (a === 'petToggle') {
    S.pet = S.pet || { happy: 80, treats: 3, xp: 0, hide: 0 };
    S.pet.hide = S.pet.hide ? 0 : 1;
    save();
    petRenderDock();
    if ($('#cfg_pet_lbl')) $('#cfg_pet_lbl').textContent = S.pet.hide ? 'Hidden' : 'Visible ✨';
    showToast(S.pet.hide ? 'Kitty is taking a nap 🌙' : 'Kitty is back! 🎀');
    return;
  }
  if (a === 'petPat') {
    if (petRubbed) { petRubbed = false; return; }
    S.pet.happy = clamp((S.pet.happy || 70) + 5, 0, 100);
    S.pet.xp = (S.pet.xp || 0) + 1;
    S.pet.lastAct = Date.now(); S.pet.lastDay = localDay();
    save(); petUpdateSheet(); petRenderDock(); petChime('pat'); vib(12);
    const big = $('#pet_big'), say = $('#pet_say');
    if (big) { big.classList.remove('joy'); void big.offsetWidth; big.classList.add('joy'); const r = big.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2); petPulseAnim('p-nod', 700); }
    petTempMood = 'happy'; clearTimeout(petEmoTm); petEmoTm = setTimeout(() => { petTempMood = ''; petRenderDock(); petUpdateSheet(); }, 2200); petUpdateSheet(); petRenderDock();
    const purrs = ['Purrr~ that feels so nice! 💖', 'Hehe~ love you, bestie! 🎀✨', 'Best head pats ever! 🌸💕', 'You always make me smile! ✨'];
    if (say) say.textContent = purrs[Math.floor(Math.random() * purrs.length)];
    return;
  }
  if (a === 'petFeed') {
    if ((S.pet.treats || 0) <= 0) {
      if ($('#pet_say')) $('#pet_say').textContent = 'No treats left! Complete a habit to earn 🍓 treats!';
      return;
    }
    S.pet.treats -= 1;
    S.pet.happy = clamp((S.pet.happy || 70) + 14, 0, 100);
    S.pet.xp = (S.pet.xp || 0) + 3;
    S.pet.lastAct = Date.now(); S.pet.lastDay = localDay();
    save(); petUpdateSheet(); petRenderDock(); petChime('treat'); vib([14, 40, 18]);
    const big = $('#pet_big'), say = $('#pet_say');
    if (big) {
      const br = b.getBoundingClientRect(), pr = big.getBoundingClientRect();
      petFloat(br.left + br.width / 2, br.top, '🍓', pr.left + pr.width / 2, pr.top + pr.height * 0.45);
      setTimeout(() => { big.classList.remove('joy'); void big.offsetWidth; big.classList.add('joy'); burst(pr.left + pr.width / 2, pr.top + pr.height / 2); }, 280);
    }
    petTempMood = 'excited'; clearTimeout(petEmoTm); petEmoTm = setTimeout(() => { petTempMood = ''; petRenderDock(); petUpdateSheet(); }, 2600); petUpdateSheet(); petRenderDock();
    const yums = ['Yummy strawberry milk!! 🍓💖', 'Nom nom~ best treat ever! 🍰✨', 'So sweet! Thank you, bestie! 🎀💕'];
    if (say) say.textContent = yums[Math.floor(Math.random() * yums.length)];
    return;
  }
  if (a === 'petCheer') {
    const n = petNudge();
    petLastLine = n.msg;
    if ($('#pet_say')) $('#pet_say').textContent = n.msg;
    const big = $('#pet_big');
    if (big) { big.classList.remove('joy'); void big.offsetWidth; big.classList.add('joy'); }
    beep();
    return;
  }

  if (a === 'setPal') {
    S.palette = b.dataset.v;
    applyPalette(S.palette);
    document.querySelectorAll('#cfg_pal .chip').forEach(x => x.classList.toggle('sel', x === b));
    save();
    const found = PALS.find(p => p[0] === S.palette);
    if (found) showToast(found[1]);
    return;
  }
  if (a === 'prof') return openSheet('prof');
  if (a === 'wtdel') {
    askConfirm('Delete this weight entry?', () => {
      S.weights = S.weights.filter(x => x.d !== b.dataset.d);
      save(); renderProfile(); updateStatsOnly();
    });
    return;
  }
  if (a === 'fadd') { Object.assign(FD, { slot: +b.dataset.s, sel: null, edit: null, g: 0, list: [] }); return openSheet('food'); }
  if (a === 'fedit') { const e = ((S.log && S.log[S.mp]) || []).find(x => String(x.id) === b.dataset.id); if (!e) return; Object.assign(FD, { slot: e.s, sel: { n: e.n, b: e.b }, edit: e.id, g: e.g, list: [] }); return openSheet('food'); }
  if (a === 'fdel') {
    const L = S.log[S.mp] || [], idx = L.findIndex(x => String(x.id) === b.dataset.id);
    if (idx < 0) return;
    const removed = L.splice(idx, 1)[0];
    const daySnap = S.mp;
    save(); renderFoodLog(); updateStatsOnly();
    showToast('Removed ' + removed.n.split(' (')[0], () => {
      S.log[daySnap] = S.log[daySnap] || [];
      S.log[daySnap].splice(Math.min(idx, S.log[daySnap].length), 0, removed);
      save(); renderFoodLog(); updateStatsOnly();
    });
    return;
  }
  if (a === 'fcopy') {
    const sl = +b.dataset.s;
    const srcItems = yesterdayLog(S.mp).filter(e => e.s === sl);
    if (!srcItems.length) return;
    S.log = S.log || {};
    const L = S.log[S.mp] = S.log[S.mp] || [];
    srcItems.forEach(e => L.push({ id: Date.now() + Math.floor(Math.random() * 1e6), s: sl, n: e.n, g: e.g, b: [...e.b] }));
    save(); renderFoodLog(); updateStatsOnly(); petReact('food');
    showToast('Copied yesterday’s ' + FSL[sl][1] + ' 📋');
    return;
  }
  if (a === 'fquick') {
    const f = (FD.qlist || [])[i];
    if (!f) return;
    const hr = new Date().getHours();
    const sl = hr < 11 ? 0 : hr < 15 ? 1 : hr < 19 ? 2 : 3;
    S.log = S.log || {};
    const L = S.log[S.mp] = S.log[S.mp] || [];
    const entry = { id: Date.now() + Math.floor(Math.random() * 1e6), s: sl, n: f.n, g: f.sv || 100, b: [...f.b] };
    const daySnap = S.mp;
    L.push(entry);
    save(); renderFoodLog(); updateStatsOnly(); petReact('food');
    showToast(`Added ${f.n.split(' (')[0]} to ${FSL[sl][1]} ⚡`, () => {
      S.log[daySnap] = (S.log[daySnap] || []).filter(x => x.id !== entry.id);
      save(); renderFoodLog(); updateStatsOnly();
    });
    return;
  }
  if (a === 'fpick') {
    const x = FD.list[+b.dataset.i];
    if (x && x.meal) {
      S.log = S.log || {};
      let L = S.log[S.mp] = S.log[S.mp] || [];
      if (FD.edit) L = S.log[S.mp] = L.filter(it => it.id !== FD.edit);
      x.meal.items.forEach(e => L.push({ id: Date.now() + Math.floor(Math.random() * 1e6), s: FD.slot, n: e.n, g: e.g, b: e.b }));
      closeSheet(); save(); renderFoodLog(); updateStatsOnly(); showToast('Meal added 🍱'); return;
    }
    FD.sel = x; FD.g = 0; fdShow(); return;
  }
  if (a === 'fpin') {
    if (!FD.sel) return;
    S.pf = S.pf || [];
    const ix = S.pf.findIndex(x => x.n === FD.sel.n);
    if (ix >= 0) { S.pf.splice(ix, 1); showToast('Unpinned'); }
    else { S.pf = [{ n: FD.sel.n, b: [...FD.sel.b], sv: wlGet('fd_g') || FD.sel.sv || 100 }, ...S.pf].slice(0, 6); showToast('Pinned to quick add 📌'); }
    save(); fdPinBtnSync(); renderFoodLog();
    return;
  }
  if (a === 'fchg') { FD.sel = null; $('#fd_sel').style.display = 'none'; $('#fd_q').style.display = ''; $('#fd_res').style.display = 'block'; $('#fd_acts').style.display = 'flex'; $('#sv').style.display = 'none'; H = sh.offsetHeight || 460; return; }
  if (a === 'fg') { wlSet('fd_g', +b.dataset.g); if (FD.sel) fdPv(); return; }
  if (a === 'fnew') { const on = $('#fd_new').style.display === 'none'; $('#fd_new').style.display = on ? 'block' : 'none'; H = sh.offsetHeight || 460; return; }
  if (a === 'fnewok') {
    const n = $('#fn_n').value.trim().slice(0, 40), num = id => { const v = parseFloat(($('#' + id).value || '').replace(',', '.')); return Number.isFinite(v) ? v : null; };
    const svRaw = num('fn_s'), sv = svRaw === null ? 100 : svRaw, k = num('fn_k'), p = num('fn_p') ?? 0, c = num('fn_c') ?? 0, f = num('fn_f') ?? 0;
    if (!n) return showToast('Give the food a name');
    if (k == null || k < 0 || p < 0 || c < 0 || f < 0 || sv <= 0 || sv > 3000) return showToast('Enter valid non-negative nutrition values');
    const r1 = v => Math.round(v * 100 / sv * 10) / 10, food = { n, b: [r1(k), r1(p), r1(c), r1(f)], sv: Math.min(1500, Math.max(5, Math.round(sv / 5) * 5)) };
    S.cf = [food, ...(S.cf || []).filter(x => x.n !== n)].slice(0, 60); save();
    FD.sel = food; FD.g = food.sv; fdShow(); return;
  }
  if (a === 'msave') { const sl = +b.dataset.s, items = ((S.log && S.log[S.mp]) || []).filter(e => e.s === sl); if (!items.length) return; const name = FSL[sl][1] + ': ' + items.slice(0, 2).map(e => e.n.split(' (')[0]).join(' + ') + (items.length > 2 ? ' +' + (items.length - 2) : ''); S.sm = [{ n: name, items: items.map(e => ({ n: e.n, g: e.g, b: e.b })) }, ...(S.sm || []).filter(m => m.n !== name)].slice(0, 20); save(); showToast('Meal saved ⭐ Find it when adding food'); return; }
  if (a === 'msdel') { S.sm.splice(+b.dataset.i, 1); save(); fdSearch(); return; }
  if (a === 'snd') { S.mute = S.mute ? 0 : 1; save(); if ($('#cfg_snd_lbl')) $('#cfg_snd_lbl').textContent = S.mute ? 'Off' : 'On'; showToast(S.mute ? 'Sounds muted 🔕' : 'Sounds & haptics on 🔔'); if (!S.mute) { beep(); } return; }
  if (a === 'gm') { S.gm = b.dataset.v; save(); $('#gm_ch').innerHTML = gmChips(); $('#gm_n').innerHTML = gmNote(); render(); return; }
  if (a === 'cypClose') return cypClose();
  if (a === 'cypToday') { const n = new Date(); cyViewYr = n.getFullYear(); cyViewMo = n.getMonth(); return cypRenderMain(); }
  if (a === 'cyEnter') return cyEnOpen();
  if (a === 'cyEnCancel') return cyEnClose();
  if (a === 'cyEnSave') return cyEnSave();
  if (a === 'cyEnMo') { const dt = new Date(cyEnYr, cyEnMo + (+b.dataset.d), 1); cyEnYr = dt.getFullYear(); cyEnMo = dt.getMonth(); return cypRenderEnter(); }
  if (a === 'cyOpen') return cypOpen();
  if (a === 'cyMo') {
    const dt = new Date(cyViewYr, cyViewMo + (+b.dataset.d), 1);
    cyViewYr = dt.getFullYear(); cyViewMo = dt.getMonth();
    cyRefresh();
    return;
  }
  if (a === 'cyDelEp') {
    cyEnsureDays();
    const st = b.dataset.s, en = b.dataset.e;
    askConfirm(`Remove period (${cyRange(st, en)}) from your history?`, () => {
      const snap = JSON.stringify(S.cyc);
      Object.keys(S.cyc.days).forEach(k => {
        if (k >= st && k <= en && S.cyc.days[k]) {
          delete S.cyc.days[k].p;
          if (!Object.keys(S.cyc.days[k]).length) delete S.cyc.days[k];
        }
      });
      cySyncStarts();
      save(); render();
      cyRefresh();
      showToast('Removed period entry', () => {
        S.cyc = JSON.parse(snap); save(); render();
        cyRefresh();
      });
    });
    return;
  }

  if (a === 'bmc') { BMC = b.dataset.k; $('#bm_ch').innerHTML = bmChips(); bmGo(); return; }
  if (a === 'cl') { const c = b.closest('.card'); S.cl = S.cl || {}; S.cl[c.dataset.k] = isCardShut(c) ? 0 : 1; save(); applyCl(); return; }
  if (a === 'bmdel') {
    askConfirm('Delete these measurements?', () => { S.meas = (S.meas || []).filter(x => x.d !== b.dataset.d); save(); renderMeas(); });
    return;
  }
  if (a === 'bm') return openSheet('meas');
  if (a === 'vid') { const ex = getPlan(S.pd).e[+b.dataset.k]; return ex ? openVid(ex[0], ex[5]) : null; }
  if (a === 'vidx') return closeVid();
  if (a === 'exDayEdit') return openSheet('exDay');
  if (a === 'exAdd') { activeExIdx = -1; exSyncOn = S.pd < 3; SH.ex.t = 'Add Exercise 💪'; return openSheet('ex'); }
  if (a === 'exEdit') { activeExIdx = +b.dataset.k; exSyncOn = S.pd < 3; SH.ex.t = 'Edit Exercise 💪'; return openSheet('ex'); }
  if (a === 'exSyncTog') {
    exSyncOn = !exSyncOn;
    b.classList.toggle('sel', exSyncOn);
    const lb = b.querySelector('b'); if (lb) lb.textContent = exSyncOn ? 'On' : 'Off';
    return;
  }
  if (a === 'exMove') {
    const dir = +b.dataset.d, D = ensurePlan(S.pd), target = activeExIdx + dir;
    if (target < 0 || target >= D.e.length) { showToast(dir < 0 ? 'Already at the top ✨' : 'Already at the bottom ✨'); return; }
    const swapDay = (dayIdx, plan) => {
      if (target < 0 || target >= plan.e.length || activeExIdx >= plan.e.length) return;
      const tmp = plan.e[activeExIdx]; plan.e[activeExIdx] = plan.e[target]; plan.e[target] = tmp;
      const k1 = dayIdx + '-' + activeExIdx, k2 = dayIdx + '-' + target;
      const d1 = S.done[k1], d2 = S.done[k2], t1 = S.doneAt[k1], t2 = S.doneAt[k2];
      if (d2 != null) S.done[k1] = d2; else delete S.done[k1];
      if (d1 != null) S.done[k2] = d1; else delete S.done[k2];
      if (t2 != null) S.doneAt[k1] = t2; else delete S.doneAt[k1];
      if (t1 != null) S.doneAt[k2] = t1; else delete S.doneAt[k2];
    };
    swapDay(S.pd, D);
    const pair = exSyncOn ? EX_PAIR[S.pd] : null;
    if (pair != null) swapDay(pair, ensurePlan(pair));
    activeExIdx = target;
    save(); render(); showToast(dir < 0 ? 'Moved up ↑' : 'Moved down ↓');
    return;
  }
  if (a === 'exDel') {
    const pair = exSyncOn ? EX_PAIR[S.pd] : null;
    askConfirm('Delete this exercise from ' + WK[S.pd] + (pair != null ? ' & ' + WK[pair] : '') + '?', () => {
      const delDay = (dayIdx, plan) => {
        if (activeExIdx < 0 || activeExIdx >= plan.e.length) return;
        plan.e.splice(activeExIdx, 1);
        const newDone = {}, newDoneAt = {};
        plan.e.forEach((_, idx) => {
          const oldIdx = idx >= activeExIdx ? idx + 1 : idx;
          if (S.done[dayIdx + '-' + oldIdx]) newDone[idx] = S.done[dayIdx + '-' + oldIdx];
          if (S.doneAt[dayIdx + '-' + oldIdx]) newDoneAt[idx] = S.doneAt[dayIdx + '-' + oldIdx];
        });
        Object.keys(S.done).forEach(k => { if (k.startsWith(dayIdx + '-')) delete S.done[k]; });
        Object.keys(S.doneAt).forEach(k => { if (k.startsWith(dayIdx + '-')) delete S.doneAt[k]; });
        Object.keys(newDone).forEach(idx => S.done[dayIdx + '-' + idx] = newDone[idx]);
        Object.keys(newDoneAt).forEach(idx => S.doneAt[dayIdx + '-' + idx] = newDoneAt[idx]);
      };
      delDay(S.pd, ensurePlan(S.pd));
      syncLinkDoneAt(S.pd);
      if (pair != null) { delDay(pair, ensurePlan(pair)); syncLinkDoneAt(pair); }
      save(); render(); closeSheet(); showToast('Exercise removed 🗑️');
    });
    return;
  }
  if (a === 'exReset') {
    askConfirm('Reset ' + WK[S.pd] + '’s workout back to the default plan?', () => {
      if (S.workouts) delete S.workouts[S.pd];
      Object.keys(S.done).forEach(k => { if (k.startsWith(S.pd + '-')) delete S.done[k]; });
      Object.keys(S.doneAt).forEach(k => { if (k.startsWith(S.pd + '-')) delete S.doneAt[k]; });
      syncLinkDoneAt(S.pd);
      save(); render(); showToast('Workout reset ↺');
    });
    return;
  }
  if (a === 'skAdd') { activeSk = null; skEmo = '🧴'; skWhen = 'am'; skDays = [0, 1, 2, 3, 4, 5, 6]; SH.sk.t = 'New skincare step 🌸'; return openSheet('sk'); }
  if (a === 'skEdit') {
    const r = S.skin.find(x => String(x.id) === b.dataset.id);
    if (!r) return;
    activeSk = r.id; skEmo = r.ic || '🧴'; skWhen = r.t; skDays = [...r.d]; SH.sk.t = 'Edit skincare step 🌸';
    return openSheet('sk');
  }
  if (a === 'skAllDone') {
    const tGrp = b.dataset.v, k = skKey(S.sp), L = S.skdone[k] = S.skdone[k] || [];
    const items = skFor(S.sp).filter(r => r.t === tGrp);
    let added = 0;
    items.forEach(r => { if (!L.includes(r.id)) { L.push(r.id); added++; } });
    if (added) {
      const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2);
      const skAllDone = skFor(S.sp).every(x => L.includes(x.id));
      petReact('sk', skAllDone);
      showToast(tGrp === 'am' ? 'Morning skincare done ✨' : 'Night skincare done 🌙');
    }
    syncLinkDoneAt(S.sp); save(); renderSkin(); renderRoutine(); updateGlowRing();
    return;
  }
  if (a === 'skChk') {
    const id = +b.dataset.id, k = skKey(S.sp), L = S.skdone[k] = S.skdone[k] || [], ix = L.indexOf(id);
    if (ix >= 0) L.splice(ix, 1); else {
      L.push(id); showToast('Glow up 💖');
      const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2);
      const skAllDone = skFor(S.sp).every(x => L.includes(x.id));
      petReact('sk', skAllDone);
    }
    syncLinkDoneAt(S.sp); save(); renderSkin(); renderRoutine(); updateGlowRing();
    return;
  }
  if (a === 'skWkChk') {
    const id = +b.dataset.id, k = skWkKey(), L = S.skdone[k] = S.skdone[k] || [], ix = L.indexOf(id);
    if (ix >= 0) L.splice(ix, 1); else {
      L.push(id); showToast('Weekly glow up ✨💖');
      const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2);
      petReact('sk');
    }
    save(); renderSkin();
    return;
  }
  if (a === 'skWhen') {
    skWhen = b.dataset.v;
    document.querySelectorAll('#sk_when .chip').forEach(x => x.classList.toggle('sel', x === b));
    const isWk = skWhen === 'wk';
    if ($('#sk_rep_lbl')) $('#sk_rep_lbl').textContent = isWk ? 'Preferred day (optional)' : 'Repeat';
    if ($('#sk_all')) $('#sk_all').textContent = isWk ? 'Any day' : 'Every day';
    if ($('#sk_n')) $('#sk_n').placeholder = isWk ? 'e.g. Clay face mask or Exfoliation' : 'e.g. Vitamin C serum';
    return;
  }
  if (a === 'skEmo') { skEmo = b.dataset.v; if ($('#sk_cemo')) $('#sk_cemo').value = ''; document.querySelectorAll('#sk_emo .chip').forEach(x => x.classList.toggle('sel', x === b)); return; }
  if (a === 'skDayChip') {
    const ix = skDays.indexOf(i);
    if (ix >= 0) skDays.splice(ix, 1); else skDays.push(i);
    b.classList.toggle('sel', ix < 0);
    $('#sk_all').classList.toggle('sel', skDays.length === 7);
    return;
  }
  if (a === 'skAll') { skDays = [0, 1, 2, 3, 4, 5, 6]; document.querySelectorAll('#sk_days .chip').forEach(x => x.classList.add('sel')); return; }
  if (a === 'skDel') {
    askConfirm('Delete this skincare step?', () => {
      S.skin = S.skin.filter(x => String(x.id) !== String(activeSk));
      Object.keys(S.skdone).forEach(k => { S.skdone[k] = (S.skdone[k] || []).filter(x => String(x) !== String(activeSk)); });
      syncAllLinkDoneAt(); save(); renderSkin(); renderRoutine(); updateGlowRing(); closeSheet(); showToast('Step deleted');
    });
    return;
  }
  if (a === 'skMove') {
    const dir = +b.dataset.d, curIdx = S.skin.findIndex(x => String(x.id) === String(activeSk));
    if (curIdx < 0) return;
    const grp = S.skin[curIdx].t;
    let targetIdx = -1;
    for (let k = curIdx + dir; k >= 0 && k < S.skin.length; k += dir) {
      if (S.skin[k].t === grp) { targetIdx = k; break; }
    }
    if (targetIdx < 0) { showToast(dir < 0 ? 'Already at the top ✨' : 'Already at the bottom ✨'); return; }
    const tmp = S.skin[curIdx]; S.skin[curIdx] = S.skin[targetIdx]; S.skin[targetIdx] = tmp;
    save(); renderSkin(); showToast(dir < 0 ? 'Moved up ↑' : 'Moved down ↓');
    return;
  }
  if (a === 'rtStarter') {
    const st = RT_STARTERS[i];
    if (!st) return;
    const item = { id: Date.now(), n: st.n, note: '', ic: st.ic, s: st.s, e: st.e, d: [0, 1, 2, 3, 4, 5, 6], link: st.link || '' };
    S.routine.push(item);
    if (item.link) syncAllLinkDoneAt();
    save(); renderRoutine(); updateGlowRing();
    showToast('Added ' + st.n + (st.link ? ' 🔗' : ''), () => {
      S.routine = S.routine.filter(x => x.id !== item.id);
      save(); renderRoutine(); updateGlowRing();
    });
    return;
  }
  if (a === 'rtAdd') { activeRt = null; rtEmo = '🌸'; rtDays = [0, 1, 2, 3, 4, 5, 6]; rtLink = ''; SH.rt.t = 'New routine'; return openSheet('rt'); }
  if (a === 'rtEdit') {
    const r = S.routine.find(x => String(x.id) === b.dataset.id);
    if (!r) return;
    activeRt = r.id; rtEmo = r.ic || '🌸'; rtDays = [...r.d]; rtLink = r.link || ''; SH.rt.t = 'Edit routine';
    return openSheet('rt');
  }
  if (a === 'rtLink') {
    rtLink = b.dataset.v || '';
    document.querySelectorAll('#rt_link .chip').forEach(x => x.classList.toggle('sel', x === b));
    const def = RT_LINKS.find(x => x[0] === rtLink);
    if (def && def[2]) {
      const ni = $('#rt_n');
      if (ni && !ni.value.trim()) ni.value = def[2];
      if (def[3]) {
        rtEmo = def[3];
        if ($('#rt_cemo')) $('#rt_cemo').value = '';
        document.querySelectorAll('#rt_emo .chip').forEach(x => x.classList.toggle('sel', x.dataset.v === rtEmo));
      }
    }
    return;
  }
  if (a === 'rtGoLink') {
    go(i, true);
    render();
    if (b.dataset.l) showToast('Synced with ' + b.dataset.l + ' 🔗');
    return;
  }
  if (a === 'profBack') return go(prevTab);
  if (a === 'rtChk') {
    const cid = b.dataset.chk, k = rdKey(), L = S.rdone[k] = S.rdone[k] || [], ix = L.findIndex(x => String(x) === String(cid));
    S.rdoneAt = S.rdoneAt || {};
    if (ix >= 0) {
      L.splice(ix, 1);
      delete S.rdoneAt[k + '-' + cid];
    } else {
      L.push(cid);
      S.rdoneAt[k + '-' + cid] = nowTime12();
      showToast('Lovely, done 💖');
      const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2);
      const rtAllDone = rtList(S.rp).every(x => rtIsDone(x, S.rp, L));
      petReact('rt', rtAllDone);
    }
    save(); renderRoutine(); updateGlowRing();
    return;
  }
  if (a === 'rtEmo') { rtEmo = b.dataset.v; if ($('#rt_cemo')) $('#rt_cemo').value = ''; document.querySelectorAll('#rt_emo .chip').forEach(x => x.classList.toggle('sel', x === b)); return; }
  if (a === 'rtDayChip') {
    const ix = rtDays.indexOf(i);
    if (ix >= 0) rtDays.splice(ix, 1); else rtDays.push(i);
    b.classList.toggle('sel', ix < 0);
    const s = [...rtDays].sort((x, y) => x - y).join();
    $('#rt_all').classList.toggle('sel', rtDays.length === 7);
    if ($('#rt_wkd')) $('#rt_wkd').classList.toggle('sel', s === '0,1,2,3,4');
    if ($('#rt_wke')) $('#rt_wke').classList.toggle('sel', s === '5,6');
    return;
  }
  if (a === 'rtAll') {
    rtDays = [0, 1, 2, 3, 4, 5, 6];
    document.querySelectorAll('#rt_days .chip[data-i]').forEach(x => x.classList.add('sel'));
    $('#rt_all').classList.add('sel');
    if ($('#rt_wkd')) $('#rt_wkd').classList.remove('sel');
    if ($('#rt_wke')) $('#rt_wke').classList.remove('sel');
    return;
  }
  if (a === 'rtWkd') {
    rtDays = [0, 1, 2, 3, 4];
    document.querySelectorAll('#rt_days .chip[data-i]').forEach(x => x.classList.toggle('sel', +x.dataset.i < 5));
    $('#rt_all').classList.remove('sel');
    $('#rt_wkd').classList.add('sel');
    $('#rt_wke').classList.remove('sel');
    return;
  }
  if (a === 'rtWke') {
    rtDays = [5, 6];
    document.querySelectorAll('#rt_days .chip[data-i]').forEach(x => x.classList.toggle('sel', +x.dataset.i >= 5));
    $('#rt_all').classList.remove('sel');
    $('#rt_wkd').classList.remove('sel');
    $('#rt_wke').classList.add('sel');
    return;
  }
  if (a === 'rtDel') {
    const target = S.routine.find(x => String(x.id) === String(activeRt));
    const msg = target ? `Delete "${target.n}" from your routines?` : 'Delete this routine?';
    askConfirm(msg, () => {
      S.routine = S.routine.filter(x => String(x.id) !== String(activeRt));
      Object.keys(S.rdone).forEach(k => { S.rdone[k] = (S.rdone[k] || []).filter(x => String(x) !== String(activeRt) && String(x) !== activeRt + '-c'); });
      Object.keys(S.rdoneAt || {}).forEach(k => { if (k.endsWith('-' + activeRt) || k.endsWith('-' + activeRt + '-c')) delete S.rdoneAt[k]; });
      save(); renderRoutine(); updateGlowRing(); closeSheet(); showToast('Routine deleted');
    });
    return;
  }
  if (a === 'tab') return go(i);
  if (a === 'g') return openSheet('goal');
  if (a === 'wt') return openSheet('wt');
  if (a === 'cfg') return openSheet('cfg');
  if (a === 'expFile') {
    S.lastBackup = Date.now(); save();
    const n = new Date(), pad = x => String(x).padStart(2, '0');
    const name = `blushy-backup-${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}.json`;
    const file = new File([JSON.stringify({ app: 'blushy', format: 1, exported: n.toISOString(), data: S }, null, 2)], name, { type: 'application/json' });
    const download = () => {
      const url = URL.createObjectURL(file), link = document.createElement('a');
      link.href = url; link.download = name;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('Backup saved ⬇');
    };
    if (/iphone|ipad|ipod/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Blushy backup' }).catch(err => { if (err && err.name !== 'AbortError') download(); });
    } else download();
    return;
  }
  if (a === 'impFile') { $('#data_file').click(); return; }
  if (a === 'td') { setDay(wd()); return; }
  if (a === 'restTmr') {
    const D = getPlan(S.pd);
    if (D.nr) { showToast('No rest needed today 🌿'); return; }
    return openSheet('rest');
  }
  if (a === 'holdTmr') { startTmr(+b.dataset.s || 30, b.dataset.l || 'Hold Timer'); return; }
  if (a === 'paceTmr') { startPace(+b.dataset.r || 12, +b.dataset.p || 3.5, b.dataset.l || 'Rep Counter'); return; }
  if (a === 'tadj') {
    tickTmr();
    if (TMR.rem <= 0) return;
    if (TMR.mode === 'pace') {
      const step = (+b.dataset.d) > 0 ? 0.5 : -0.5;
      TMR.pace = clamp(Math.round((TMR.pace + step) * 10) / 10, 1.5, 8);
      if (TMR.prep === 0) { if (TMR.run) TMR.next = Math.min(TMR.next, Date.now() + TMR.pace * 1000); else if (TMR.left > 0) TMR.left = Math.min(TMR.left, TMR.pace * 1000); }
      updTmr();
      return;
    }
    TMR.rem = Math.max(5, TMR.rem + (+b.dataset.d));
    if (TMR.run) TMR.end = Date.now() + TMR.rem * 1000;
    updTmr();
    return;
  }
  if (a === 'tpause') {
    tickTmr();
    if (TMR.rem <= 0) { stopTmr(); return; }
    if (TMR.mode === 'pace') {
      if (TMR.run) { clearInterval(TMR.iv); TMR.left = Math.max(100, TMR.next - Date.now()); TMR.run = 0; wakeOff(); }
      else { clearInterval(TMR.iv); TMR.run = 1; TMR.next = Date.now() + (TMR.left || (TMR.prep > 0 ? 1000 : TMR.pace * 1000)); TMR.iv = setInterval(tickTmr, 100); wakeOn(); }
      updTmr();
      return;
    }
    if (TMR.run) { clearInterval(TMR.iv); TMR.run = 0; wakeOff(); }
    else { clearInterval(TMR.iv); TMR.run = 1; TMR.end = Date.now() + TMR.rem * 1000; TMR.iv = setInterval(tickTmr, 250); wakeOn(); }
    updTmr();
    return;
  }
  if (a === 'tstop') { stopTmr(); return; }
  if (a === 'daySel') { setDay(i); return; }
  if (a === 'watAdd' || a === 'watSub') {
    const cw = S.waters[S.mp] || 0, nw = clamp(cw + (a === 'watAdd' ? 1 : -1), 0, 8);
    if (nw === cw) { if (a === 'watAdd') showToast('Daily water goal reached 💙'); return; }
    S.waters[S.mp] = nw; HY_D = a === 'watAdd' ? '.3s' : '0s'; save(); renderHydr(nw); updateStatsOnly();
    if (a === 'watAdd') { waterFx({ a: cw, b: nw, done: nw === 8 }); petReact('wat', nw === 8); }
    return;
  }

  if (a === 'exAll') {
    const D = getPlan(S.pd), k = exKey(S.pd, +b.dataset.k, D), max = D.e[+b.dataset.k][1];
    const markingDone = (S.done[k] || 0) < max;
    S.done[k] = markingDone ? max : 0;
    if (markingDone) {
      S.doneAt[k] = nowTime12();
      const allWkDone = D.e.every((e, j) => (S.done[exKey(S.pd, j, D)] || 0) >= e[1]);
      petReact('ex', allWkDone);
    } else {
      delete S.doneAt[k];
    }
    syncLinkDoneAt(S.pd);
    save(); render();
    return;
  }
  if (a === 's' || a === 'nextSet') {
    const D = getPlan(S.pd);
    let exIdx = +b.dataset.k, setIdx = i;
    if (a === 'nextSet') {
      exIdx = D.e.findIndex((e, j) => (S.done[exKey(S.pd, j, D)] || 0) < e[1]);
      if (exIdx === -1) return;
      setIdx = S.done[exKey(S.pd, exIdx, D)] || 0;
    }
    const k = exKey(S.pd, exIdx, D), prev = S.done[k] || 0;
    if (setIdx + 1 <= prev) {
      S.done[k] = setIdx;
    } else {
      S.done[k] = setIdx + 1;
      const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2);
      const allWkDone = D.e.every((e, j) => (S.done[exKey(S.pd, j, D)] || 0) >= e[1]);
      petReact('ex', allWkDone);
      if (!D.nr && !allWkDone) startTmr(S.rest > 0 ? S.rest : (D.rs || 45), 'Rest · ' + D.e[exIdx][0]);
      else if (allWkDone) stopTmr();
    }
    const nowC = S.done[k] || 0, maxS = D.e[exIdx][1], all = nowC === maxS;
    if (all) { if (!S.doneAt[k]) S.doneAt[k] = nowTime12(); }
    else delete S.doneAt[k];
    syncLinkDoneAt(S.pd);
    const row = document.querySelector(`[data-ex-row="${exIdx}"]`);
    if (row) {
      const chk = row.querySelector('.chk'), title = row.querySelector('.ex-title'), tmEl = row.querySelector('.ex-done-at');
      if (chk) { chk.classList.toggle('on', all); chk.textContent = all ? '✓' : ''; }
      if (title) title.classList.toggle('fin', all);
      if (tmEl) { tmEl.hidden = !(all && S.doneAt[k]); if (all && S.doneAt[k]) tmEl.textContent = '🕒 ' + S.doneAt[k]; }
      row.querySelectorAll('.sets button').forEach((sb, idx) => sb.classList.toggle('on', idx < nowC));
      save(); renderRoutine(); updateStatsOnly(); renderExtras();
      return;
    }
  }
  save();
  render();
});

/* Press-and-Hold Edit/Delete Menu on Routine, Skincare & Exercise Tiles */
(function () {
  const triggerLp = tile => {
    const kind = tile.dataset.lp;
    if (kind === 'rt') {
      const delId = tile.dataset.id, r = S.routine.find(x => String(x.id) === String(delId));
      if (!r) return;
      openCtx(r.n,
        () => { activeRt = r.id; rtEmo = r.ic || '🌸'; rtDays = [...r.d]; rtLink = r.link || ''; SH.rt.t = 'Edit routine'; openSheet('rt'); },
        () => {
          const msg = tile.dataset.carry === '1'
            ? `"${r.n}" carries over from yesterday. Remove it from your schedule?`
            : `Remove "${r.n}" from your routines?`;
          askConfirm(msg, () => {
            const curIdx = S.routine.findIndex(x => String(x.id) === String(delId));
            if (curIdx < 0) return;
            const removed = S.routine.splice(curIdx, 1)[0];
            const doneBackup = JSON.parse(JSON.stringify(S.rdone || {})), atBackup = JSON.parse(JSON.stringify(S.rdoneAt || {}));
            Object.keys(S.rdone).forEach(k => { S.rdone[k] = (S.rdone[k] || []).filter(x => String(x) !== String(delId) && String(x) !== delId + '-c'); });
            Object.keys(S.rdoneAt || {}).forEach(k => { if (k.endsWith('-' + delId) || k.endsWith('-' + delId + '-c')) delete S.rdoneAt[k]; });
            save(); renderRoutine(); updateGlowRing();
            showToast('Removed ' + removed.n, () => {
              S.routine.splice(Math.min(curIdx, S.routine.length), 0, removed);
              S.rdone = doneBackup; S.rdoneAt = atBackup;
              save(); renderRoutine(); updateGlowRing();
            });
          });
        }
      );
    } else if (kind === 'sk') {
      const delId = tile.dataset.id, r = S.skin.find(x => String(x.id) === String(delId));
      if (!r) return;
      openCtx(r.n,
        () => { activeSk = r.id; skEmo = r.ic || '🧴'; skWhen = r.t; skDays = [...r.d]; SH.sk.t = 'Edit skincare step 🌸'; openSheet('sk'); },
        () => {
          askConfirm(`Remove "${r.n}" from skincare?`, () => {
            const idx = S.skin.findIndex(x => String(x.id) === String(delId));
            if (idx < 0) return;
            const removed = S.skin.splice(idx, 1)[0];
            const doneBackup = JSON.parse(JSON.stringify(S.skdone || {}));
            Object.keys(S.skdone).forEach(k => { S.skdone[k] = (S.skdone[k] || []).filter(x => String(x) !== String(delId)); });
            syncAllLinkDoneAt(); save(); renderSkin(); renderRoutine(); updateGlowRing();
            showToast('Removed ' + removed.n, () => {
              S.skin.splice(Math.min(idx, S.skin.length), 0, removed);
              S.skdone = doneBackup;
              syncAllLinkDoneAt(); save(); renderSkin(); renderRoutine(); updateGlowRing();
            });
          });
        }
      );
    } else if (kind === 'ex') {
      const exIdx = +tile.dataset.k, D = getRawPlan(S.pd), ex = D.e[exIdx];
      if (!ex) return;
      openCtx(ex[0],
        () => { activeExIdx = exIdx; exSyncOn = S.pd < 3; SH.ex.t = 'Edit Exercise 💪'; openSheet('ex'); },
        () => {
          const pair = S.pd < 3 ? EX_PAIR[S.pd] : null;
          askConfirm('Delete "' + ex[0] + '" from ' + WK[S.pd] + (pair != null ? ' & ' + WK[pair] : '') + '?', () => {
            const delDay = (dayIdx, plan) => {
              if (exIdx < 0 || exIdx >= plan.e.length) return;
              plan.e.splice(exIdx, 1);
              const newDone = {}, newDoneAt = {};
              plan.e.forEach((_, idx) => {
                const oldIdx = idx >= exIdx ? idx + 1 : idx;
                if (S.done[dayIdx + '-' + oldIdx]) newDone[idx] = S.done[dayIdx + '-' + oldIdx];
                if (S.doneAt[dayIdx + '-' + oldIdx]) newDoneAt[idx] = S.doneAt[dayIdx + '-' + oldIdx];
              });
              Object.keys(S.done).forEach(k => { if (k.startsWith(dayIdx + '-')) delete S.done[k]; });
              Object.keys(S.doneAt).forEach(k => { if (k.startsWith(dayIdx + '-')) delete S.doneAt[k]; });
              Object.keys(newDone).forEach(idx => S.done[dayIdx + '-' + idx] = newDone[idx]);
              Object.keys(newDoneAt).forEach(idx => S.doneAt[dayIdx + '-' + idx] = newDoneAt[idx]);
            };
            delDay(S.pd, ensurePlan(S.pd));
            syncLinkDoneAt(S.pd);
            if (pair != null) { delDay(pair, ensurePlan(pair)); syncLinkDoneAt(pair); }
            save(); render(); showToast('Exercise removed 🗑️');
          });
        }
      );
    }
  };
  let lp = null, lpClearTm = 0;
  const cancelLp = () => { if (lp) { clearTimeout(lp.tm); lp = null; } };
  const releaseLp = () => {
    cancelLp();
    if (lpFired) { clearTimeout(lpClearTm); lpClearTm = setTimeout(() => { lpFired = false; }, 250); }
  };
  document.addEventListener('pointerdown', e => {
    if (e.button && e.button !== 0) return;
    if (e.target.closest('.chk,.sets button,.note-pill,.tmr-btn')) return;
    const tile = e.target.closest('[data-lp]');
    if (!tile) return;
    cancelLp();
    lp = {
      id: e.pointerId, x: e.clientX, y: e.clientY,
      tm: setTimeout(() => {
        lp = null;
        clearTimeout(lpClearTm);
        lpFired = true;
        vib(18);
        triggerLp(tile);
      }, 450)
    };
  }, { passive: true });
  document.addEventListener('pointermove', e => {
    if (!lp || e.pointerId !== lp.id) return;
    if (Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) cancelLp();
  }, { passive: true });
  document.addEventListener('pointerup', releaseLp, { passive: true });
  document.addEventListener('pointercancel', releaseLp, { passive: true });
  document.addEventListener('contextmenu', e => {
    const tile = e.target.closest('[data-lp]');
    if (!tile || e.target.closest('.chk,.sets button,.note-pill,.tmr-btn')) return;
    e.preventDefault();
    cancelLp();
    triggerLp(tile);
  });
})();

/* Squishy Press Feedback */
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.add,.chk,.x,.seg button,.days button,.sets button,.tmr-btn,.chip,.thm-btn,.pill-btn,.rw,.note-pill,#glow-btn,.qchip,.vid-card button,.cfm-btns button,.hy-add,.hy-minus');
  if (!b) return;
  b.classList.add('pd');
  const u = () => { b.classList.remove('pd'); removeEventListener('pointerup', u); removeEventListener('pointercancel', u); };
  addEventListener('pointerup', u);
  addEventListener('pointercancel', u);
});

function fitSheet() {
  const vv = window.visualViewport;
  if (!vv) return;
  const kb = isOpen ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
  sh.style.bottom = kb + 'px';
  sh.style.maxHeight = Math.max(240, vv.height - 16) + 'px';
}
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', fitSheet);
  window.visualViewport.addEventListener('scroll', fitSheet);
}

addEventListener('resize', () => {
  W = pg.clientWidth;
  P.set(-cur * W);
  H = sh.offsetHeight || 420;
  if (!isOpen) SS.set(H);
  fitGreeting();
  petSyncPos();
});

let mdSaveTm = 0;
function flushMdSave() { if (mdSaveTm) { clearTimeout(mdSaveTm); mdSaveTm = 0; save(); } }
document.addEventListener('focusout', e => {
  if (e.target && e.target.id === 'md_note') flushMdSave();
});
addEventListener('pagehide', flushMdSave);
document.addEventListener('input', e => {
  if (e.target && e.target.id === 'md_note') {
    const day = e.target.dataset.d != null ? +e.target.dataset.d : wd();
    const k = mKey(day);
    S.moods = S.moods || {};
    if (!S.moods[k]) S.moods[k] = { m: 1, note: '' };
    S.moods[k].note = e.target.value.slice(0, 80);
    clearTimeout(mdSaveTm);
    mdSaveTm = setTimeout(() => { mdSaveTm = 0; save(); }, 350);
    return;
  }
  if (e.target && e.target.id === 'rt_cemo' && e.target.value.trim()) {
    document.querySelectorAll('#rt_emo .chip').forEach(x => x.classList.remove('sel'));
  }
  if (e.target && e.target.id === 'sk_cemo' && e.target.value.trim()) {
    document.querySelectorAll('#sk_emo .chip').forEach(x => x.classList.remove('sel'));
  }
});

if (roll()) save();
syncAllLinkDoneAt();
H = sh.offsetHeight || 420;
SS.set(H);
render();
const startTabMap = { routine: 0, skincare: 1, exercise: 2, diet: 3, profile: 4 };
const startParam = new URLSearchParams(location.search).get('tab');
if (startParam && startParam in startTabMap) {
  cur = lastCur = startTabMap[startParam];
  if (cur !== 4) prevTab = cur;
  P.set(-cur * W);
}
sync();
if (cur === 0) {
  const st0 = rtState(), t0 = st0.cur || st0.next;
  if (t0) {
    const el0 = RTSEC.querySelector(`[data-rt="${t0._chkId}"]`);
    if (el0) RTSEC.scrollTop = clamp(el0.offsetTop - 150, 0, Math.max(0, RTSEC.scrollHeight - RTSEC.clientHeight));
  }
}
let splashDone = false;
const onSplashDone = [];
(function () {
  const sp = $('#splash');
  const finish = () => {
    if (splashDone) return;
    splashDone = true;
    while (onSplashDone.length) { try { onSplashDone.shift()(); } catch (_) {} }
  };
  if (!sp) { finish(); return; }
  let closed = false;
  const hide = () => {
    if (closed) return;
    closed = true;
    sp.classList.add('out');
    setTimeout(() => { sp.classList.add('gone'); finish(); }, RM.matches ? 40 : 440);
  };
  const minWait = new Promise(r => setTimeout(r, RM.matches ? 60 : 950));
  const fontsWait = (document.fonts && document.fonts.ready)
    ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1100))])
    : Promise.resolve();
  Promise.all([minWait, fontsWait]).then(hide);
  setTimeout(hide, 1800);
})();
/* Start living Hello Kitty pet */
if (petDailyTick()) save();
petRenderDock();
petScheduleLife();
setTimeout(() => { if (!document.hidden) { const n = petNudge(); petSay(n.msg, n.tab, false); } }, 2200);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { flushMdSave(); return; }
  tickTmr();
  if (TMR.run) wakeOn();
  if (roll()) { save(); render(); }
  else { syncSkinOrder(); fitGreeting(); if (!RTBUSY) renderRoutine(); }
});
let bgTicks = 0;
setInterval(() => {
  bgTicks++;
  if (bgTicks % 2 === 0) {
    if (roll()) { save(); render(); }
    else { syncSkinOrder(); fitGreeting(); }
  }
  if (!document.hidden && !RTBUSY) renderRoutine();
  if (bgTicks % 6 === 0 && !document.hidden && !isOpen) {
    petRenderDock();
    const n = petNudge();
    petSay(n.msg, n.tab, false);
  }
}, 30000);

document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && (e.target.classList.contains('cl-hd') || e.target.classList.contains('ex-head') || e.target.id === 'dt')) { e.preventDefault(); e.target.click(); } });

document.addEventListener('change', async e => {
  if (!e.target || e.target.id !== 'data_file') return;
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (f.size > 5e6) { showToast('That file is too big to be a backup'); return; }
  let parsed;
  try { parsed = JSON.parse(await f.text()); } catch (err) { showToast('That file isn’t a valid backup'); return; }
  const data = parsed && parsed.app === 'blushy' && parsed.data ? parsed.data : parsed;
  if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.v !== 'number') { showToast('That file isn’t a Blushy backup'); return; }
  const when = parsed.exported ? ' from ' + new Date(parsed.exported).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  askConfirm('Replace everything in the app with this backup' + when + '?', () => {
    try { localStorage.setItem(K + '.bak', JSON.stringify(S)); } catch (e) {}
    S = data;
    initOrMigrate();
    roll();
    const tIdx = wd();
    S.rp = S.sp = S.pd = S.mp = tIdx;
    applyPalette(S.palette);
    save(); render(); petRenderDock(); petSyncPos(); closeSheet();
    showToast('Backup restored 🎉');
  });
});

/* ---------- PWA Service Worker & Install Button ---------- */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swReloading) return;
    swReloading = true;
    location.reload();
  });
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
    const watch = w => {
      if (!w) return;
      if (w.state === 'installed' && navigator.serviceWorker.controller) { showUpdate(w); return; }
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w);
      });
    };
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    let lastChk = Date.now();
    const checkUpd = () => {
      if (document.hidden || !navigator.onLine) return;
      if (Date.now() - lastChk < 300000) return;
      lastChk = Date.now();
      reg.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', checkUpd);
    setInterval(checkUpd, 1800000);
  }).catch(() => {}));
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
setTimeout(() => {
  const now = Date.now(), day = 864e5;
  if (!S.created) { S.created = now; save(); return; }
  if (now - (S.lastBackup || S.created) > 30 * day && now - (S.bkNag || 0) > 7 * day) { S.bkNag = now; save(); showToast('💾 Time for a backup! Settings ⚙️ → Export'); }
}, 4000);

/* Draggable Hello Kitty Pet (never blocks a button or the rest timer!) */
let petDragged = false, petSyncPos = () => {};
(function () {
  const dock = $('#pet-dock'), btn = $('#pet-btn');
  if (!dock || !btn) return;
  function applyPetPos(pos) {
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return null;
    const vw = window.innerWidth, vh = window.innerHeight;
    const tbarOn = $('#tbar') && $('#tbar').classList.contains('on');
    const maxY = tbarOn ? Math.max(70, vh - 236) : Math.max(70, vh - 160);
    const cx = clamp(pos.x, 8, Math.max(8, vw - 72)), cy = clamp(pos.y, 70, maxY);
    dock.classList.toggle('left', cx < vw / 2 - 32);
    dock.style.left = '0px';
    dock.style.top = '0px';
    dock.style.right = 'auto';
    dock.style.bottom = 'auto';
    dock.style.transform = `translate3d(${cx}px,${cy}px,0)`;
    return { x: Math.round(cx), y: Math.round(cy) };
  }
  petSyncPos = () => {
    if (S.pet && S.pet.pos) applyPetPos(S.pet.pos);
    else { dock.classList.remove('left'); dock.style.top = dock.style.left = dock.style.right = dock.style.bottom = dock.style.transform = ''; }
  };
  petSyncPos();
  let pd = null, petDragTm = 0;
  const blockTouch = e => { if (pd) e.preventDefault(); };
  const onMove = e => {
    if (!pd || e.pointerId !== pd.id) return;
    const dx = e.clientX - pd.sx, dy = e.clientY - pd.sy;
    if (!pd.moved && Math.hypot(dx, dy) > 5) {
      pd.moved = true;
      dock.classList.add('dragging');
      btn.classList.remove('joy', 'p-hop', 'p-land');
      btn.classList.add('drag');
    }
    if (!pd.moved) return;
    if (e.cancelable) e.preventDefault();
    const vx = clamp((e.clientX - pd.lx) * 1.4, -18, 18);
    pd.lx = e.clientX;
    btn.style.setProperty('--tilt', vx.toFixed(1) + 'deg');
    pd.pos = applyPetPos({ x: pd.ox + dx, y: pd.oy + dy });
  };
  const endDrag = e => {
    if (!pd || (e && e.pointerId != null && e.pointerId !== pd.id)) return;
    const was = pd; pd = null;
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', endDrag);
    removeEventListener('pointercancel', endDrag);
    removeEventListener('touchmove', blockTouch);
    dock.classList.remove('dragging');
    btn.classList.remove('drag');
    btn.style.removeProperty('--tilt');
    if (was.moved) {
      petDragged = true;
      clearTimeout(petDragTm);
      petDragTm = setTimeout(() => { petDragged = false; }, 220);
      if (was.pos) { S.pet = S.pet || {}; S.pet.pos = was.pos; save(); }
      petPulseAnim('p-land', 500, true);
      petChime('drop'); vib(10);
      if (Math.random() < 0.45) {
        const drops = ['Comfy spot! 🎀', 'Wheee! 💖', 'Nice view up here ✨', 'Ready to cheer from here 🌸'];
        petSay(drops[Math.floor(Math.random() * drops.length)], -1, 'happy');
      }
    }
  };
  btn.addEventListener('dragstart', e => e.preventDefault());
  btn.addEventListener('contextmenu', e => e.preventDefault());
  btn.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (pd) endDrag();
    e.stopPropagation();
    const r = dock.getBoundingClientRect();
    pd = { id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ox: r.left, oy: r.top, pos: null, moved: false };
    addEventListener('pointermove', onMove, { passive: false });
    addEventListener('pointerup', endDrag);
    addEventListener('pointercancel', endDrag);
    addEventListener('touchmove', blockTouch, { passive: false });
  });
  addEventListener('blur', () => endDrag());
})();
(function () { /* install popup + top install button (shows on every open until installed) */
  const RM2 = matchMedia('(prefers-reduced-motion: reduce)');
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (isStandalone()) return;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const INST = 'blushy.installed';
  const isInstalled = () => { try { return localStorage.getItem(INST) === '1'; } catch (e) { return false; } };
  const setInstalled = v => { try { if (v) localStorage.setItem(INST, '1'); else localStorage.removeItem(INST); } catch (e) {} };
  const card = $('#inst-card'), pbtn = $('#inst');
  let deferred = null, pop = null, opener = null, timer = null;
  const tops = [];
  document.querySelectorAll('.hd-r').forEach(r => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'inst-top'; b.hidden = true; b.setAttribute('aria-label', 'Install Blushy'); b.textContent = '⬇';
    b.addEventListener('click', ask); r.insertBefore(b, r.firstChild); tops.push(b);
  });
  function refresh() {
    const ok = !isInstalled() && (!!deferred || ios);
    tops.forEach(b => b.hidden = !ok);
    if (card) { card.style.display = ok ? 'block' : 'none'; if (pbtn) pbtn.style.display = deferred ? 'block' : 'none'; const n = $('#inst-ios'); if (n) n.style.display = !deferred && ios ? 'block' : 'none'; }
  }
  async function doInstall() {
    if (!deferred) return;
    const d = deferred; d.prompt();
    try { await d.userChoice; } catch (e) {}
    deferred = null; refresh();
  }
  function ask() { if (deferred) doInstall(); else openPop(); }
  function confetti() {
    if (RM2.matches) return;
    const em = ['💖', '✨', '🌸', '💕', '🎀'];
    for (let i = 0; i < 24; i++) {
      const e = document.createElement('span'); e.textContent = em[i % 5];
      e.style.cssText = 'position:fixed;left:50%;top:55%;z-index:30;pointer-events:none;font-size:' + (14 + Math.random() * 14) + 'px';
      document.body.appendChild(e);
      const an = Math.random() * 6.283, d = 90 + Math.random() * 170, x = Math.cos(an) * d, y = Math.sin(an) * d;
      e.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y - 60}px)) scale(1) rotate(${Math.random() * 80 - 40}deg)`, opacity: 1, offset: .6 }, { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y + 80}px)) scale(.8)`, opacity: 0 }], { duration: 1400 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => e.remove();
    }
  }
  function build() {
    pop = document.createElement('div'); pop.id = 'inst-pop'; pop.setAttribute('aria-hidden', 'true');
    const hearts = Array.from({ length: 9 }, (_, i) => `<span style="--x:${6 + i * 11}%;--d:${(i * 0.45).toFixed(2)}s">${['💗', '✨', '🌸'][i % 3]}</span>`).join('');
    const steps = deferred ? '' : (ios
      ? '<ol class="ip-steps"><li>Tap the <b>Share</b> button <span class="ip-arrow">⬆️</span></li><li>Choose <b>Add to Home Screen</b></li><li>Tap <b>Add</b> ✨</li></ol>'
      : '<ol class="ip-steps"><li>Tap your browser menu (<b>⋮</b>)</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b></li><li>Tap <b>Install</b> ✨</li></ol>');
    pop.innerHTML = `<div class="ip-scrim"></div><div class="ip-card" role="dialog" aria-modal="true" aria-labelledby="ip-t"><div class="ip-hearts" aria-hidden="true">${hearts}</div><svg class="ip-mas" width="76" height="76" aria-hidden="true"><use href="#blushy-mascot"/></svg><h2 id="ip-t">Keep Blushy on your home screen 💖</h2><p>Opens full-screen like a real app, works offline, and keeps your day one tap away.</p>${steps}<button type="button" class="ip-go">${deferred ? 'Install Blushy ✨' : 'Okay, got it 💕'}</button><button type="button" class="ip-later">Maybe later</button></div>`;
    document.body.appendChild(pop);
    pop.querySelector('.ip-scrim').addEventListener('click', closePop);
    pop.querySelector('.ip-later').addEventListener('click', () => { closePop(); showToast('See you soon 💕'); });
    pop.querySelector('.ip-go').addEventListener('click', () => { const had = !!deferred; closePop(); if (had) doInstall(); });
  }
  function openPop() {
    if (isStandalone() || isInstalled()) return;
    if (pop) pop.remove();
    build(); opener = document.activeElement;
    pop.getBoundingClientRect(); pop.classList.add('on'); pop.setAttribute('aria-hidden', 'false');
    setTimeout(() => { const g = pop && pop.querySelector('.ip-go'); if (g) g.focus({ preventScroll: true }); }, 400);
  }
  function closePop() {
    if (!pop) return;
    const p = pop; pop = null; p.classList.remove('on'); p.setAttribute('aria-hidden', 'true');
    setTimeout(() => p.remove(), 500);
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }
  function schedule() {
    if (isStandalone() || isInstalled() || timer || pop) return;
    if (!splashDone) { onSplashDone.push(schedule); return; }
    timer = setTimeout(() => { timer = null; if (!pop && !isStandalone() && !isInstalled()) openPop(); }, 350);
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && pop && !$('#cfm').classList.contains('on') && !$('#ctx').classList.contains('on')) closePop(); });
  if (pbtn) pbtn.addEventListener('click', doInstall);
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferred = e; setInstalled(false); refresh();
    if (pop) { const s = pop.querySelector('.ip-steps'); if (s) s.remove(); const g = pop.querySelector('.ip-go'); if (g) g.textContent = 'Install Blushy ✨'; }
    else schedule();
  });
  addEventListener('appinstalled', () => { setInstalled(true); deferred = null; closePop(); refresh(); confetti(); showToast('Installed 🎉 Blushy is on your home screen'); });
  matchMedia('(display-mode: standalone)').addEventListener && matchMedia('(display-mode: standalone)').addEventListener('change', e => { if (e.matches) { setInstalled(true); closePop(); refresh(); } });
  refresh();
  schedule();
})();
