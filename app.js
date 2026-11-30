'use strict';

/* =====================================================================
   Study Studio — shared logic for ALL pages.
   Every page (index.html, tasks.html, ...) loads this one file.
   Each page only has its own HTML; this script fills in the header,
   the navigation bar, and whatever elements exist on that page.
   ===================================================================== */

/* ---------- Config ---------- */
var SUPABASE_URL = 'https://lpbnluwrjcoxfgsolydx.supabase.co';
var SUPABASE_ANON_KEY = 'sb_publishable_Ka9-29EDHJOwNmYYgBxRAA_Uop1r9Uz';
var STATE_KEY = 'study-studio-state-v1';
var SESSION_KEY = 'study-studio-session-v1';
var DIRTY_KEY = 'study-studio-dirty-v1';
var TIMER_KEY = 'study-studio-timer-v1';

var PAGE = (document.body && document.body.getAttribute('data-page')) || '';

var NAV = [
  ['index.html', 'overview', 'Overview'],
  ['tasks.html', 'tasks', 'Tasks'],
  ['timer.html', 'timer', 'Focus Timer'],
  ['affirmations.html', 'affirm', 'Affirmations'],
  ['journal.html', 'journal', 'Journal'],
  ['fitness.html', 'fitness', 'Fitness 💪'],
  ['stats.html', 'stats', 'Stats'],
  ['profile.html', 'profile', 'Profile']
];

/* Change badge names / emojis / day counts here if you want */
var BADGES = [
  { days: 7,  id: 'b7',  emoji: '⚡', name: 'Bijli Beast',   line: '7 din lagataar. Tu ruka nahi!' },
  { days: 15, id: 'b15', emoji: '🦾', name: 'Mega Machine',  line: '15 din! Discipline ab habit ban raha hai.' },
  { days: 21, id: 'b21', emoji: '👑', name: 'Habit Hokage',  line: '21 din. Ab ye teri aadat hai. Legend!' }
];

var AFFIRMATIONS = {
  focused: [
    'One focused hour today beats five distracted ones.',
    'I do not need to finish everything. I need to do the next right thing.',
    'Deep work is a skill, and I am training it right now.',
    'Small, consistent effort compounds into real mastery.'
  ],
  steady: [
    'Steady progress is still progress. I am moving forward.',
    'I trust the process and keep showing up.',
    'Calm and consistent wins over rushed and scattered.',
    'Today I will keep a pace I can sustain.'
  ],
  tired: [
    'Rest is part of studying. A short break is not a failure.',
    'Even a 10-minute session counts on a low-energy day.',
    'I am allowed to go slow. I am not allowed to quit on myself.',
    'Be kind to yourself, then do one small task.'
  ]
};

/* ---------- Small helpers ---------- */
/* $(id) returns the element if this page has it. If the page does not have
   it, we hand back a throw-away <div>, so shared code can run on every page
   without checking each element. */
var dummies = {};
function $(id) {
  var e = document.getElementById(id);
  if (e) return e;
  if (!dummies[id]) dummies[id] = document.createElement('div');
  return dummies[id];
}
function pad(n) { return n < 10 ? '0' + n : '' + n; }
function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function todayStr() { return dateStr(new Date()); }
function parseDate(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
function addDays(s, n) { var d = parseDate(s); d.setDate(d.getDate() + n); return dateStr(d); }
function prettyDate(s) {
  return parseDate(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/* ---------- State ---------- */
function defaultState() {
  return {
    tasks: [], mood: 'focused', affirmation: '',
    favs: [], custom: [],
    journal: {}, focus: {}, workouts: {}, badges: {},
    profileName: ''
  };
}

function strList(a, max) {
  return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x.trim(); }).slice(0, max) : [];
}

function normalizeState(s) {
  var d = defaultState();
  if (!s || typeof s !== 'object') return d;

  d.tasks = (Array.isArray(s.tasks) ? s.tasks : []).filter(function (t) {
    return t && typeof t.text === 'string';
  }).map(function (t) {
    return {
      id: typeof t.id === 'string' && t.id ? t.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      text: t.text,
      done: !!t.done,
      doneAt: (t.done && typeof t.doneAt === 'string' && DATE_RE.test(t.doneAt)) ? t.doneAt : null
    };
  });

  d.mood = AFFIRMATIONS[s.mood] ? s.mood : 'focused';
  d.affirmation = typeof s.affirmation === 'string' ? s.affirmation : '';
  d.favs = strList(s.favs, 60);
  d.custom = strList(s.custom, 60);
  d.profileName = typeof s.profileName === 'string' ? s.profileName.slice(0, 40) : '';

  if (s.journal && typeof s.journal === 'object') {
    Object.keys(s.journal).forEach(function (k) {
      if (DATE_RE.test(k) && typeof s.journal[k] === 'string' && s.journal[k].trim()) d.journal[k] = s.journal[k];
    });
  }
  // migrate the old single "note" field into today's journal entry
  if (typeof s.note === 'string' && s.note.trim() && !d.journal[todayStr()]) {
    d.journal[todayStr()] = s.note;
  }

  if (s.focus && typeof s.focus === 'object') {
    Object.keys(s.focus).forEach(function (k) {
      var f = s.focus[k];
      if (DATE_RE.test(k) && f && typeof f === 'object') {
        d.focus[k] = { mins: Math.max(0, Number(f.mins) || 0), sessions: Math.max(0, Number(f.sessions) || 0) };
      }
    });
  }

  if (s.workouts && typeof s.workouts === 'object') {
    Object.keys(s.workouts).forEach(function (k) {
      var w = s.workouts[k];
      if (DATE_RE.test(k) && w && typeof w === 'object') {
        d.workouts[k] = { type: typeof w.type === 'string' ? w.type : 'Workout', mins: Math.max(0, Number(w.mins) || 0) };
      }
    });
  }

  if (s.badges && typeof s.badges === 'object') {
    BADGES.forEach(function (b) {
      if (typeof s.badges[b.id] === 'string') d.badges[b.id] = s.badges[b.id];
    });
  }
  return d;
}

function isEmptyState(s) {
  return !s ||
    ((!s.tasks || s.tasks.length === 0) &&
     !s.note && !s.affirmation && !s.profileName &&
     (!s.journal || Object.keys(s.journal).length === 0) &&
     (!s.workouts || Object.keys(s.workouts).length === 0) &&
     (!s.focus || Object.keys(s.focus).length === 0));
}

function loadLocal() {
  try { return normalizeState(JSON.parse(localStorage.getItem(STATE_KEY))); }
  catch (e) { return defaultState(); }
}

var state = loadLocal();
var session = null;
var saveTimer = null;
var journalDate = todayStr();

function setStatus(msg) { $('sync-status').textContent = msg; }

function pool() { return AFFIRMATIONS[state.mood].concat(state.custom); }

function pickAffirmation() {
  var list = pool();
  var next = list[Math.floor(Math.random() * list.length)];
  if (list.length > 1) {
    var guard = 0;
    while (next === state.affirmation && guard < 12) {
      next = list[Math.floor(Math.random() * list.length)];
      guard++;
    }
  }
  state.affirmation = next;
}

/* ---------- Header + navigation (built on every page) ---------- */
function buildShell() {
  var host = document.getElementById('shell');
  if (!host) return;
  var navHtml = NAV.map(function (n) {
    return '<a class="nav-btn' + (n[1] === PAGE ? ' active' : '') + '" href="' + n[0] + '">' + n[2] + '</a>';
  }).join('');
  host.innerHTML =
    '<header class="card topbar">' +
      '<div><h1>Study Studio</h1><p class="muted" id="sync-status">Local mode ready</p></div>' +
      '<div id="auth-logged-out" class="row">' +
        '<input type="email" id="auth-email" placeholder="Email" autocomplete="email" />' +
        '<input type="password" id="auth-password" placeholder="Password (min 6 chars)" autocomplete="current-password" />' +
        '<button id="btn-login">Log In</button>' +
        '<button id="btn-signup" class="secondary">Sign Up</button>' +
        '<button id="btn-forgot" class="secondary" type="button">Forgot?</button>' +
      '</div>' +
      '<div id="auth-logged-in" class="row hidden">' +
        '<span class="pill" id="user-label"></span>' +
        '<button id="btn-sync-now" class="secondary">Sync Now</button>' +
        '<button id="btn-logout" class="danger">Log Out</button>' +
      '</div>' +
    '</header>' +
    '<nav class="nav-bar" aria-label="Dashboard pages">' + navHtml + '</nav>';
}

/* ---------- Fitness logic ---------- */
function currentStreak() {
  var w = state.workouts, t = todayStr();
  var cur = w[t] ? t : addDays(t, -1);
  var n = 0;
  while (w[cur]) { n++; cur = addDays(cur, -1); }
  return n;
}

function longestStreak() {
  var keys = Object.keys(state.workouts).sort();
  var best = 0, run = 0, prev = null;
  keys.forEach(function (k) {
    if (prev && addDays(prev, 1) === k) run++; else run = 1;
    if (run > best) best = run;
    prev = k;
  });
  return best;
}

function currentNick() {
  var nick = null;
  BADGES.forEach(function (b) { if (state.badges[b.id]) nick = b; });
  return nick;
}

function markWorkout() {
  var t = todayStr();
  if (state.workouts[t]) return;
  var mins = parseInt($('wk-mins').value, 10);
  state.workouts[t] = {
    type: $('wk-type').value || 'Workout',
    mins: (isNaN(mins) || mins < 0) ? 0 : Math.min(mins, 600)
  };
  var streak = currentStreak();
  var newly = [];
  BADGES.forEach(function (b) {
    if (streak >= b.days && !state.badges[b.id]) { state.badges[b.id] = t; newly.push(b); }
  });
  $('wk-mins').value = '';
  persist();
  render();
  if (newly.length) celebrate(newly[newly.length - 1]);
  else { playTones([523.25, 659.25, 783.99], 0.12); }
}

function undoWorkout() {
  var t = todayStr();
  if (!state.workouts[t]) return;
  delete state.workouts[t];
  var streak = currentStreak();
  BADGES.forEach(function (b) {
    if (state.badges[b.id] === t && streak < b.days) delete state.badges[b.id];
  });
  persist();
  render();
}

/* ---------- Rendering ---------- */
function makeTaskItem(task) {
  var li = el('li', 'task' + (task.done ? ' done' : ''));
  var label = document.createElement('label');
  var cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = !!task.done;
  cb.addEventListener('change', function () { toggleTask(task.id); });
  label.appendChild(cb);
  label.appendChild(el('span', '', task.text));

  var del = el('button', 'danger', 'Delete');
  del.type = 'button';
  del.addEventListener('click', function () { deleteTask(task.id); });

  li.appendChild(label);
  li.appendChild(del);
  return li;
}

function renderTaskList(ul, tasks, emptyMsg) {
  ul.innerHTML = '';
  if (!tasks.length) { ul.appendChild(el('li', 'empty', emptyMsg)); return; }
  tasks.forEach(function (t) { ul.appendChild(makeTaskItem(t)); });
}

function renderStringList(ul, items, emptyMsg, onRemove) {
  ul.innerHTML = '';
  if (!items.length) { ul.appendChild(el('li', 'empty', emptyMsg)); return; }
  items.forEach(function (txt, i) {
    var li = document.createElement('li');
    li.appendChild(el('span', '', txt));
    var b = el('button', 'danger', '✕');
    b.type = 'button';
    b.setAttribute('aria-label', 'Remove');
    b.addEventListener('click', function () { onRemove(i); });
    li.appendChild(b);
    ul.appendChild(li);
  });
}

function renderOverview() {
  var total = state.tasks.length;
  var done = state.tasks.filter(function (t) { return t.done; }).length;
  var pct = total ? Math.round((done / total) * 100) : 0;
  $('progress-fill').style.width = pct + '%';
  $('progress-text').textContent = done + ' / ' + total + ' (' + pct + '%)';
  $('tasks-page-badge').textContent = pct + '% done';
  $('stat-remaining').textContent = String(total - done);
  $('stat-done').textContent = String(done);
  $('stat-mood').textContent = state.mood;
  $('stat-streak').textContent = currentStreak() + ' 🔥';
  $('greeting').textContent = state.profileName ? ('Hi ' + state.profileName + ' — Task Completion') : 'Overall Task Completion';

  renderTaskList($('task-list'), state.tasks, 'No tasks yet. Add your first one above.');
  var pending = state.tasks.filter(function (t) { return !t.done; }).slice(0, 4);
  renderTaskList($('overview-preview-list'), pending, 'Nothing pending. Nice work!');

  $('overview-quote').textContent = state.affirmation;
  var entry = (state.journal[todayStr()] || '').trim();
  $('overview-note-preview').textContent = entry
    ? (entry.length > 160 ? entry.slice(0, 160) + '…' : entry)
    : 'Aaj ki journal entry abhi khaali hai.';
}

function renderAffirm() {
  $('affirmation-text').textContent = state.affirmation;
  $('mood-select').value = state.mood;
  var isFav = state.favs.indexOf(state.affirmation) !== -1;
  $('btn-fav-quote').textContent = isFav ? '♥ Saved' : '♡ Save';
  renderStringList($('fav-list'), state.favs, 'Abhi koi favorite nahi.', function (i) {
    state.favs.splice(i, 1); persist(); render();
  });
  renderStringList($('custom-list'), state.custom, 'Abhi apni koi affirmation nahi.', function (i) {
    state.custom.splice(i, 1); persist(); render();
  });
}

function wordCount(t) { t = (t || '').trim(); return t ? t.split(/\s+/).length : 0; }

function renderJournal() {
  var isToday = journalDate === todayStr();
  $('journal-heading').textContent = isToday ? "Today's Journal" : 'Journal — ' + prettyDate(journalDate);
  $('journal-date').max = todayStr();
  $('journal-date').value = journalDate;
  var text = state.journal[journalDate] || '';
  if (document.activeElement !== $('journal-text')) $('journal-text').value = text;
  $('journal-count').textContent = wordCount($('journal-text').value) + ' words';
  $('btn-journal-delete').disabled = !state.journal[journalDate];

  var ul = $('journal-list');
  ul.innerHTML = '';
  var keys = Object.keys(state.journal).sort().reverse();
  if (!keys.length) { ul.appendChild(el('li', 'empty', 'Abhi koi entry nahi. Upar likhna shuru karo.')); return; }
  keys.forEach(function (k) {
    var li = el('li', 'journal-item' + (k === journalDate ? ' selected' : ''));
    li.appendChild(el('div', 'jd', prettyDate(k) + '  ·  ' + wordCount(state.journal[k]) + ' words'));
    var p = state.journal[k].trim().replace(/\s+/g, ' ');
    li.appendChild(el('div', 'jp', p.length > 110 ? p.slice(0, 110) + '…' : p));
    li.addEventListener('click', function () {
      journalDate = k;
      $('journal-text').blur();
      renderJournal();
      window.scrollTo(0, 0);
    });
    ul.appendChild(li);
  });
}

function renderFitness() {
  var t = todayStr();
  var streak = currentStreak();
  var doneToday = !!state.workouts[t];
  var nick = currentNick();

  $('fit-streak').textContent = String(streak);
  $('fit-flame').classList.toggle('lit', streak > 0);
  $('fit-nick').textContent = nick ? (nick.emoji + ' ' + nick.name) : 'No badge yet. Pehle 7 din poore karo!';

  var next = null;
  for (var i = 0; i < BADGES.length; i++) {
    if (!state.badges[BADGES[i].id]) { next = BADGES[i]; break; }
  }
  if (next) {
    $('fit-progress').style.width = Math.min(100, Math.round(streak / next.days * 100)) + '%';
    var left = Math.max(0, next.days - streak);
    $('fit-next').textContent = left + ' din aur → ' + next.emoji + ' ' + next.name;
  } else {
    $('fit-progress').style.width = '100%';
    $('fit-next').textContent = 'Saare badges unlock ho gaye! 🏆';
  }

  var btn = $('btn-workout');
  btn.disabled = doneToday;
  btn.textContent = doneToday ? '✅ Aaj ka workout done!' : '💪 Workout Done!';
  $('btn-undo-workout').classList.toggle('hidden', !doneToday);

  var msg;
  if (doneToday) msg = 'Shabaash! Kal fir milte hain 🔥';
  else if (streak > 0) msg = 'Streak bachane ke liye aaj workout karo!';
  else if (longestStreak() > 0) msg = 'Streak toot gaya. Koi baat nahi, aaj se naya start!';
  else msg = 'Pehla workout karo aur streak shuru karo!';
  $('fit-msg').textContent = msg;

  var grid = $('badge-grid');
  grid.innerHTML = '';
  BADGES.forEach(function (b) {
    var earned = state.badges[b.id];
    var card = el('div', 'badge' + (earned ? ' earned' : ''));
    card.appendChild(el('div', 'be', b.emoji));
    card.appendChild(el('div', 'bn', b.name));
    card.appendChild(el('div', 'bd', b.days + '-day streak'));
    card.appendChild(el('div', 'bd', earned ? ('Earned ' + prettyDate(earned)) : 'Locked 🔒'));
    grid.appendChild(card);
  });

  var heat = $('heat-grid');
  heat.innerHTML = '';
  for (var n = 27; n >= 0; n--) {
    var ds = addDays(t, -n);
    var cls = 'day' + (state.workouts[ds] ? ' done' : '') + (ds === t ? ' today' : '');
    var cell = el('div', cls, String(parseDate(ds).getDate()));
    var w = state.workouts[ds];
    cell.title = prettyDate(ds) + (w ? ' — ' + w.type + (w.mins ? ' ' + w.mins + ' min' : '') : '');
    heat.appendChild(cell);
  }
  var totalW = Object.keys(state.workouts).length;
  $('fit-total-pill').textContent = totalW + (totalW === 1 ? ' workout' : ' workouts');
}

function last7() {
  var t = todayStr(), out = [];
  for (var i = 6; i >= 0; i--) out.push(addDays(t, -i));
  return out;
}

function drawBars(container, days, values) {
  container.innerHTML = '';
  var max = 1;
  values.forEach(function (v) { if (v > max) max = v; });
  days.forEach(function (d, i) {
    var col = el('div', 'bar-col');
    col.appendChild(el('div', 'bar-val', values[i] ? String(values[i]) : ''));
    var track = el('div', 'bar-track');
    var fill = el('div', 'bar-fill');
    var h = values[i] ? Math.max(4, Math.round(values[i] / max * 100)) : 0;
    fill.style.height = h + '%';
    track.appendChild(fill);
    col.appendChild(track);
    col.appendChild(el('div', 'bar-lab', parseDate(d).toLocaleDateString(undefined, { weekday: 'short' })));
    container.appendChild(col);
  });
}

function statCard(label, value, sub) {
  var c = el('div', 'card');
  c.appendChild(el('span', 'muted', label));
  c.appendChild(el('div', 'stat-num', String(value)));
  c.appendChild(el('div', 'muted', sub));
  return c;
}

function renderStats() {
  var total = state.tasks.length;
  var done = state.tasks.filter(function (t) { return t.done; }).length;
  var pct = total ? Math.round(done / total * 100) : 0;

  var days = last7();
  var focusVals = days.map(function (d) { return state.focus[d] ? Math.round(state.focus[d].mins) : 0; });
  var taskVals = days.map(function (d) {
    return state.tasks.filter(function (t) { return t.done && t.doneAt === d; }).length;
  });
  var workVals = days.map(function (d) {
    var w = state.workouts[d];
    return w ? (w.mins || 1) : 0;
  });

  var focusTotal = 0, sessions = 0;
  Object.keys(state.focus).forEach(function (k) { focusTotal += state.focus[k].mins; sessions += state.focus[k].sessions; });
  var focusToday = state.focus[todayStr()] ? Math.round(state.focus[todayStr()].mins) : 0;
  var focusWeek = focusVals.reduce(function (a, b) { return a + b; }, 0);

  var jKeys = Object.keys(state.journal);
  var words = 0;
  jKeys.forEach(function (k) { words += wordCount(state.journal[k]); });

  var earned = BADGES.filter(function (b) { return state.badges[b.id]; }).length;
  var nick = currentNick();

  var box = $('stats-cards');
  box.innerHTML = '';
  box.appendChild(statCard('Task completion', pct + '%', done + ' of ' + total + ' tasks done'));
  box.appendChild(statCard('Focus today', focusToday + ' min', focusWeek + ' min this week'));
  box.appendChild(statCard('Total focus', Math.round(focusTotal) + ' min', sessions + ' sessions completed'));
  box.appendChild(statCard('Journal', jKeys.length + ' entries', words + ' words written'));
  box.appendChild(statCard('Workout streak', currentStreak() + ' days', 'Best: ' + longestStreak() + ' days'));
  box.appendChild(statCard('Workouts', Object.keys(state.workouts).length, 'Badges: ' + earned + ' / ' + BADGES.length + (nick ? ' · ' + nick.emoji + ' ' + nick.name : '')));

  drawBars($('chart-focus'), days, focusVals);
  drawBars($('chart-tasks'), days, taskVals);
  drawBars($('chart-workout'), days, workVals);
}

function renderProfile() {
  var nick = currentNick();
  $('profile-nick').textContent = nick ? (nick.emoji + ' ' + nick.name) : '';
  if (document.activeElement !== $('profile-name')) $('profile-name').value = state.profileName;
  $('profile-email').textContent = session && session.user && session.user.email
    ? 'Logged in as ' + session.user.email
    : 'Not logged in (local mode)';
  $('pw-hint').textContent = session
    ? 'Naya password daalo aur confirm karo.'
    : 'Password badalne ke liye pehle login karo.';
  $('btn-change-pw').disabled = !session;
}

function render() {
  if (!state.affirmation) pickAffirmation();
  renderOverview();
  renderAffirm();
  renderJournal();
  renderFitness();
  renderStats();
  renderProfile();
  updateAuthUI();
}

/* ---------- State changes ---------- */
function persist() {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  if (session) {
    try { localStorage.setItem(DIRTY_KEY, '1'); } catch (e) { /* ignore */ }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { pushRemote(); }, 800);
  }
}

function addTask(text) {
  text = (text || '').trim();
  if (!text) return false;
  state.tasks.unshift({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    text: text, done: false, doneAt: null
  });
  persist(); render();
  return true;
}

function toggleTask(id) {
  state.tasks.forEach(function (t) {
    if (t.id === id) { t.done = !t.done; t.doneAt = t.done ? todayStr() : null; }
  });
  persist(); render();
}

function deleteTask(id) {
  state.tasks = state.tasks.filter(function (t) { return t.id !== id; });
  persist(); render();
}

/* ---------- Supabase ---------- */
function authHeaders(token) {
  var h = { 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = 'Bearer ' + token;
  return h;
}

function saveSession(data) {
  session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (data.expires_in || 3600)),
    user: data.user
  };
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) { /* ignore */ }
}

function clearSession() {
  session = null;
  try { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(DIRTY_KEY); } catch (e) { /* ignore */ }
}

function errMsg(data, fallback) {
  return (data && (data.msg || data.error_description || data.message || data.error)) || fallback;
}

function refreshSession() {
  if (!session || !session.refresh_token) return Promise.reject(new Error('No session'));
  return fetch(SUPABASE_URL + '/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ refresh_token: session.refresh_token })
  }).then(function (r) {
    return r.json().then(function (data) {
      if (!r.ok) throw new Error(errMsg(data, 'Session expired'));
      saveSession(data);
    });
  });
}

function ensureFreshToken() {
  if (!session) return Promise.reject(new Error('Not logged in'));
  if (session.expires_at - 60 > Math.floor(Date.now() / 1000)) return Promise.resolve();
  return refreshSession();
}

function pullRemote() {
  return ensureFreshToken().then(function () {
    var url = SUPABASE_URL + '/rest/v1/study_state?select=state,updated_at&user_id=eq.' + encodeURIComponent(session.user.id);
    return fetch(url, { headers: authHeaders(session.access_token) });
  }).then(function (r) {
    return r.json().then(function (data) {
      if (!r.ok) throw new Error(errMsg(data, 'Could not load cloud data'));
      return Array.isArray(data) && data.length ? data[0].state : null;
    });
  });
}

function pushRemote() {
  if (!session) return Promise.resolve();
  setStatus('Saving to cloud…');
  return ensureFreshToken().then(function () {
    var h = authHeaders(session.access_token);
    h['Prefer'] = 'resolution=merge-duplicates,return=minimal';
    return fetch(SUPABASE_URL + '/rest/v1/study_state', {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ user_id: session.user.id, state: state, updated_at: new Date().toISOString() })
    });
  }).then(function (r) {
    if (!r.ok) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        throw new Error(errMsg(data, 'Save failed (' + r.status + ')'));
      });
    }
    try { localStorage.removeItem(DIRTY_KEY); } catch (e) { /* ignore */ }
    setStatus('Synced ' + new Date().toLocaleTimeString());
  }).catch(function (e) {
    setStatus('Sync error: ' + e.message + ' (saved locally)');
  });
}

/* When you leave a page quickly, send any unsaved change right away */
function flushNow() {
  try {
    if (!session || localStorage.getItem(DIRTY_KEY) !== '1') return;
    if (session.expires_at - 10 <= Math.floor(Date.now() / 1000)) return;
    var h = authHeaders(session.access_token);
    h['Prefer'] = 'resolution=merge-duplicates,return=minimal';
    fetch(SUPABASE_URL + '/rest/v1/study_state', {
      method: 'POST',
      headers: h,
      keepalive: true,
      body: JSON.stringify({ user_id: session.user.id, state: state, updated_at: new Date().toISOString() })
    }).catch(function () {});
  } catch (e) { /* ignore */ }
}

function syncFromCloud() {
  setStatus('Syncing…');
  return pullRemote().then(function (remote) {
    if (remote && !isEmptyState(remote)) {
      state = normalizeState(remote);
      try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); localStorage.removeItem(DIRTY_KEY); } catch (e) { /* ignore */ }
      render();
      setStatus('Synced ' + new Date().toLocaleTimeString());
    } else {
      return pushRemote();
    }
  }).catch(function (e) {
    setStatus('Sync error: ' + e.message + ' (using local data)');
  });
}

/* On every page load: if this device has unsaved changes, send them first;
   otherwise fetch the latest from the cloud. */
function syncOnLoad() {
  if (!session) return Promise.resolve();
  var dirty = false;
  try { dirty = localStorage.getItem(DIRTY_KEY) === '1'; } catch (e) { /* ignore */ }
  return dirty ? pushRemote() : syncFromCloud();
}

function updateAuthUI() {
  var loggedIn = !!session;
  $('auth-logged-out').classList.toggle('hidden', loggedIn);
  $('auth-logged-in').classList.toggle('hidden', !loggedIn);
  if (loggedIn) {
    $('user-label').textContent = state.profileName || (session.user && session.user.email) || 'Signed in';
  }
}

function doAuth(mode) {
  var email = $('auth-email').value.trim();
  var password = $('auth-password').value;
  if (!email || !password) { setStatus('Enter email and password first.'); return; }
  if (password.length < 6) { setStatus('Password must be at least 6 characters.'); return; }

  var btnL = $('btn-login'), btnS = $('btn-signup');
  btnL.disabled = btnS.disabled = true;
  setStatus(mode === 'signup' ? 'Creating account…' : 'Logging in…');

  var url = mode === 'signup'
    ? SUPABASE_URL + '/auth/v1/signup'
    : SUPABASE_URL + '/auth/v1/token?grant_type=password';

  fetch(url, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email: email, password: password })
  }).then(function (r) {
    return r.json().then(function (data) {
      if (!r.ok) throw new Error(errMsg(data, 'Authentication failed'));
      if (!data.access_token) {
        throw new Error('Account created but no session returned. Check that email confirmation is OFF in Supabase, then log in.');
      }
      saveSession(data);
      $('auth-password').value = '';
      render();
      return syncFromCloud();
    });
  }).catch(function (e) {
    setStatus('Auth error: ' + e.message);
  }).then(function () {
    btnL.disabled = btnS.disabled = false;
  });
}

function siteFolderUrl() {
  return location.href.split('#')[0].split('?')[0].replace(/[^\/]*$/, '');
}

function forgotPassword() {
  var email = $('auth-email').value.trim();
  if (!email) { setStatus('Pehle upar email likho, phir Forgot? dabao.'); return; }
  setStatus('Sending reset link…');
  fetch(SUPABASE_URL + '/auth/v1/recover?redirect_to=' + encodeURIComponent(siteFolderUrl()), {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email: email })
  }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (data) {
      if (!r.ok) throw new Error(errMsg(data, 'Could not send reset email'));
      setStatus('Reset link bhej diya. Email check karo (spam folder bhi).');
    });
  }).catch(function (e) {
    setStatus('Reset error: ' + e.message);
  });
}

function handleRecoveryHash() {
  var h = location.hash || '';
  if (h.indexOf('access_token=') === -1) return Promise.resolve(false);
  var params = {};
  h.replace(/^#/, '').split('&').forEach(function (kv) {
    var i = kv.indexOf('=');
    if (i > 0) {
      try { params[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { /* ignore */ }
    }
  });
  if (params.type !== 'recovery' || !params.access_token) return Promise.resolve(false);
  history.replaceState(null, '', location.pathname + location.search);
  return fetch(SUPABASE_URL + '/auth/v1/user', { headers: authHeaders(params.access_token) })
    .then(function (r) {
      return r.json().then(function (user) {
        if (!r.ok) throw new Error(errMsg(user, 'Reset link expired'));
        saveSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
          expires_in: parseInt(params.expires_in, 10) || 3600,
          user: user
        });
        return true;
      });
    })
    .catch(function () {
      setStatus('Reset link expire ho gaya. Dobara Forgot? dabao.');
      return false;
    });
}

function logout() {
  var token = session && session.access_token;
  clearTimeout(saveTimer);
  if (token) {
    fetch(SUPABASE_URL + '/auth/v1/logout', { method: 'POST', headers: authHeaders(token) }).catch(function () {});
  }
  clearSession();
  render();
  setStatus('Logged out. Local mode ready');
}

function setMsg(id, text, isErr) {
  var m = $(id);
  m.textContent = text;
  m.classList.toggle('err', !!isErr);
}

function saveName() {
  state.profileName = $('profile-name').value.trim().slice(0, 40);
  persist();
  render();
  setMsg('profile-name-msg', state.profileName ? 'Naam save ho gaya ✅' : 'Naam hata diya.', false);
}

function changePassword() {
  var p1 = $('pw-new').value, p2 = $('pw-confirm').value;
  if (!session) { setMsg('pw-msg', 'Pehle login karo.', true); return; }
  if (p1.length < 6) { setMsg('pw-msg', 'Password kam se kam 6 characters ka hona chahiye.', true); return; }
  if (p1 !== p2) { setMsg('pw-msg', 'Dono passwords match nahi kar rahe.', true); return; }
  var btn = $('btn-change-pw');
  btn.disabled = true;
  setMsg('pw-msg', 'Updating…', false);
  ensureFreshToken().then(function () {
    return fetch(SUPABASE_URL + '/auth/v1/user', {
      method: 'PUT',
      headers: authHeaders(session.access_token),
      body: JSON.stringify({ password: p1 })
    });
  }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (data) {
      if (!r.ok) throw new Error(errMsg(data, 'Password change failed'));
      $('pw-new').value = '';
      $('pw-confirm').value = '';
      setMsg('pw-msg', 'Password change ho gaya ✅ Ab naye password se login karna.', false);
    });
  }).catch(function (e) {
    setMsg('pw-msg', 'Error: ' + e.message, true);
  }).then(function () {
    btn.disabled = !session;
  });
}

/* ---------- Audio ---------- */
var audioCtx = null;

function getAudio() {
  try {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { /* ignore */ }
  return audioCtx;
}

function playTones(notes, step) {
  var ctx = getAudio();
  if (!ctx) return;
  notes.forEach(function (freq, i) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    var t0 = ctx.currentTime + i * step;
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 1);
  });
}

function chime() { playTones([659.25, 783.99, 987.77], 0.28); }

/* ---------- Celebration ---------- */
function confetti() {
  var colors = ['#7ea37f', '#96be97', '#d47f5a', '#f2c46d', '#eef0ec'];
  for (var i = 0; i < 70; i++) {
    var s = document.createElement('span');
    s.className = 'confetti';
    s.style.left = (Math.random() * 100) + 'vw';
    s.style.background = colors[i % colors.length];
    s.style.animationDelay = (Math.random() * 0.8) + 's';
    s.style.animationDuration = (2 + Math.random() * 2) + 's';
    document.body.appendChild(s);
    (function (node) { setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 5200); })(s);
  }
}

function celebrate(badge) {
  $('cel-emoji').textContent = badge.emoji;
  $('cel-title').textContent = badge.name;
  $('cel-line').textContent = badge.line;
  $('celebrate').classList.remove('hidden');
  confetti();
  playTones([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.16);
}

/* ---------- Focus timer (keeps running if you change page) ---------- */
var timer = { total: 25 * 60, left: 25 * 60, running: false, endAt: 0, tick: null, kind: 'focus' };

function fmt(sec) {
  var m = Math.floor(sec / 60), s = sec % 60;
  return pad(m) + ':' + pad(s);
}

function drawTimer() {
  $('timer-display').textContent = fmt(timer.left);
  $('timer-display').classList.toggle('pulsing', timer.running);
  if (PAGE === 'timer') {
    document.title = timer.running ? fmt(timer.left) + ' — Study Studio' : 'Study Studio — Focus Timer';
  }
}

function storeTimer() {
  try {
    localStorage.setItem(TIMER_KEY, JSON.stringify({
      kind: timer.kind, total: timer.total, left: timer.left, running: timer.running, endAt: timer.endAt
    }));
  } catch (e) { /* ignore */ }
}

function clearStoredTimer() {
  try { localStorage.removeItem(TIMER_KEY); } catch (e) { /* ignore */ }
}

function stopTick() {
  if (timer.tick) { clearInterval(timer.tick); timer.tick = null; }
}

function logFocus(mins) {
  var t = todayStr();
  var e = state.focus[t] || { mins: 0, sessions: 0 };
  e.mins += mins;
  e.sessions += 1;
  state.focus[t] = e;
  persist();
  render();
}

function finishTimer() {
  stopTick();
  timer.running = false;
  timer.left = 0;
  clearStoredTimer();
  chime();
  if (timer.kind === 'focus') { logFocus(timer.total / 60); setStatus('Focus session complete. Nice work!'); }
  else setStatus('Break over. Back to it!');
  drawTimer();
}

function runTick() {
  stopTick();
  timer.tick = setInterval(function () {
    timer.left = Math.max(0, Math.round((timer.endAt - Date.now()) / 1000));
    if (timer.left <= 0) { finishTimer(); return; }
    drawTimer();
  }, 250);
}

function timerStart() {
  if (timer.running) return;
  getAudio();
  if (timer.left <= 0) timer.left = timer.total;
  timer.running = true;
  timer.endAt = Date.now() + timer.left * 1000;
  storeTimer();
  runTick();
  drawTimer();
}

function timerPause() {
  if (!timer.running) return;
  timer.left = Math.max(0, Math.round((timer.endAt - Date.now()) / 1000));
  timer.running = false;
  stopTick();
  storeTimer();
  drawTimer();
}

function timerReset() {
  stopTick();
  timer.running = false;
  timer.left = timer.total;
  clearStoredTimer();
  drawTimer();
}

function markModeButton() {
  var all = document.querySelectorAll('.mode-btn');
  for (var i = 0; i < all.length; i++) {
    var same = parseInt(all[i].getAttribute('data-mins'), 10) * 60 === timer.total;
    all[i].classList.toggle('active', same);
  }
}

function setMode(mins, kind) {
  stopTick();
  timer.running = false;
  timer.total = mins * 60;
  timer.left = timer.total;
  timer.kind = kind;
  clearStoredTimer();
  markModeButton();
  drawTimer();
}

/* Pick the timer up again after a page change */
function restoreTimer() {
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(TIMER_KEY)); } catch (e) { saved = null; }
  if (!saved || typeof saved.total !== 'number' || saved.total <= 0) return;
  timer.kind = saved.kind === 'break' ? 'break' : 'focus';
  timer.total = saved.total;
  timer.left = Math.max(0, Math.min(saved.total, Number(saved.left) || saved.total));
  if (saved.running) {
    var remaining = Math.round((Number(saved.endAt) - Date.now()) / 1000);
    if (remaining <= 0) {
      // it finished while you were on another page: give credit once
      timer.left = 0;
      clearStoredTimer();
      if (timer.kind === 'focus') logFocus(timer.total / 60);
      timer.left = timer.total;
    } else {
      timer.left = remaining;
      timer.endAt = Number(saved.endAt);
      if (PAGE === 'timer') { timer.running = true; runTick(); }
    }
  }
  markModeButton();
}

/* ---------- Wire up events ---------- */
function init() {
  buildShell();

  // tasks
  $('btn-quick-add').addEventListener('click', function () {
    if (addTask($('quick-task-input').value)) $('quick-task-input').value = '';
  });
  $('quick-task-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('btn-quick-add').click(); });
  $('btn-add-task').addEventListener('click', function () {
    if (addTask($('task-input').value)) $('task-input').value = '';
  });
  $('task-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('btn-add-task').click(); });

  // timer
  Array.prototype.forEach.call(document.querySelectorAll('.mode-btn'), function (b) {
    b.addEventListener('click', function () {
      setMode(parseInt(b.getAttribute('data-mins'), 10), b.getAttribute('data-kind') || 'focus');
    });
  });
  $('btn-start').addEventListener('click', timerStart);
  $('btn-pause').addEventListener('click', timerPause);
  $('btn-reset').addEventListener('click', timerReset);

  // affirmations
  $('mood-select').addEventListener('change', function () {
    state.mood = $('mood-select').value;
    pickAffirmation();
    persist(); render();
  });
  $('btn-new-quote').addEventListener('click', function () { pickAffirmation(); persist(); render(); });
  $('btn-fav-quote').addEventListener('click', function () {
    var i = state.favs.indexOf(state.affirmation);
    if (i === -1) state.favs.unshift(state.affirmation); else state.favs.splice(i, 1);
    state.favs = state.favs.slice(0, 60);
    persist(); render();
  });
  function addCustom() {
    var v = $('custom-aff-input').value.trim();
    if (!v || state.custom.indexOf(v) !== -1) return;
    state.custom.unshift(v.slice(0, 200));
    state.custom = state.custom.slice(0, 60);
    $('custom-aff-input').value = '';
    persist(); render();
  }
  $('btn-add-custom').addEventListener('click', addCustom);
  $('custom-aff-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') addCustom(); });

  // journal
  $('journal-text').addEventListener('input', function () {
    var v = $('journal-text').value;
    if (v.trim()) state.journal[journalDate] = v; else delete state.journal[journalDate];
    persist();
    renderJournal();
  });
  $('journal-date').addEventListener('change', function () {
    var v = $('journal-date').value;
    journalDate = (v && DATE_RE.test(v) && v <= todayStr()) ? v : todayStr();
    renderJournal();
  });
  $('btn-journal-delete').addEventListener('click', function () {
    if (!state.journal[journalDate]) return;
    if (!window.confirm('Is din ki journal entry delete karni hai?')) return;
    delete state.journal[journalDate];
    $('journal-text').value = '';
    persist(); render();
  });

  // fitness
  $('btn-workout').addEventListener('click', markWorkout);
  $('btn-undo-workout').addEventListener('click', undoWorkout);
  $('cel-close').addEventListener('click', function () { $('celebrate').classList.add('hidden'); });

  // profile
  $('btn-save-name').addEventListener('click', saveName);
  $('profile-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') saveName(); });
  $('btn-change-pw').addEventListener('click', changePassword);

  // auth (header)
  $('btn-login').addEventListener('click', function () { doAuth('login'); });
  $('btn-signup').addEventListener('click', function () { doAuth('signup'); });
  $('btn-forgot').addEventListener('click', forgotPassword);
  $('auth-password').addEventListener('keydown', function (e) { if (e.key === 'Enter') doAuth('login'); });
  $('btn-logout').addEventListener('click', logout);
  $('btn-sync-now').addEventListener('click', function () { pushRemote().then(syncFromCloud); });

  window.addEventListener('pagehide', flushNow);

  // restore session
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { session = null; }
  if (session && !(session.user && session.user.id && session.access_token)) session = null;

  restoreTimer();
  render();
  drawTimer();

  handleRecoveryHash().then(function (recovered) {
    if (recovered) {
      try { sessionStorage.setItem('ss-recovered', '1'); } catch (e) { /* ignore */ }
      if (PAGE !== 'profile') { location.replace('profile.html'); return; }
    }
    render();
    try {
      if (PAGE === 'profile' && sessionStorage.getItem('ss-recovered')) {
        sessionStorage.removeItem('ss-recovered');
        setMsg('pw-msg', 'Reset link verified. Neeche naya password set karo.', false);
      }
    } catch (e) { /* ignore */ }
    syncOnLoad();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
