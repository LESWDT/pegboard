/* Pegboard Memory Trainer. Plain JS, no build step. Content lives in js/data.js. */
(() => {
'use strict';
const C = window.PB_DATA, KEY = 'pegboard.v1';
const main = document.getElementById('main'), nav = document.getElementById('nav'), streakEl = document.getElementById('streak');

/* ---------- helpers ---------- */
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sample = (a, n) => shuffle(a).slice(0, n);
const range = (n, from = 1) => Array.from({ length: n }, (_, i) => i + from);
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
function lev(a, b) {
  const d = range(b.length + 1, 0);
  for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
  return d[b.length];
}
// A typed answer counts if it matches, allowing a small typo in longer words.
const near = (a, b) => { a = norm(a); b = norm(b); if (!a || !b) return false; if (a === b) return true; const L = Math.max(a.length, b.length); return L >= 5 && lev(a, b) <= (L >= 9 ? 2 : 1); };
const hit = (typed, answers) => answers.some(x => near(typed, x));
// Which answers were recalled in the right order (longest common subsequence), so one gap does not sink the rest.
function lcsMatch(typed, answers, eq) {
  const n = typed.length, m = answers.length, T = range(n + 1, 0).map(() => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = eq(typed[i], answers[j]) ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const ok = new Array(m).fill(false); let i = 0, j = 0;
  while (i < n && j < m) { if (eq(typed[i], answers[j]) && T[i][j] === T[i + 1][j + 1] + 1) { ok[j] = true; i++; j++; } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
  return ok;
}
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k]; if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'html') el.innerHTML = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(9)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}
// Like append, but skips the false/null left by `cond && node`.
const add = (root, ...kids) => root.append(...kids.flat(9).filter(k => k != null && k !== false));
const btn = (label, onclick, cls, type) => h('button', { type: type || 'button', class: 'btn ' + (cls || ''), onclick }, label);

/* ---------- state ---------- */
const fresh = () => ({ v: 1, t: 0, lessons: {}, range: 10, srs: {}, drills: {}, log: [], daily: null, streak: { n: 0, last: 0 }, pegs: {}, cards: {}, lang: 'es', baseline: null, secs: 0, bk: 0 });
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return Object.assign(fresh(), s); } catch (e) { /* no storage */ } return fresh(); }
let S = load();
const loadedT = S.t;
function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* no storage */ } }
let askedToKeep = false;
function save() {
  S.t = Date.now(); saveLocal(); cloudPush();
  // Ask the browser not to clear this site's storage when the phone runs low on space.
  if (!askedToKeep) { askedToKeep = true; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* not supported */ } }
}

/* One-time import: a link ending in #import=<base64url of the saved state> carries progress from another copy of the app. */
let incoming = null, notice = '';
(function readImport() {
  const m = /^#import=([\w-]+)/.exec(location.hash); if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search + '#today'); } catch (e) { /* the link stays as it is */ }
  try {
    const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), R = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    if (!R || R.v !== 1) throw 0;
    if (!S.t) { S = Object.assign(fresh(), R); saveLocal(); notice = 'Your progress has been brought across to this device.'; }
    else if (R.t !== S.t) incoming = R;
  } catch (e) { notice = 'That import link was not valid, so nothing was changed.'; }
})();

/* Cloud copy: only inside a published Claude artifact, where window.claude exists. Everywhere else this is a no-op. */
let cloudRef = null, cloudBusy = false, cloudDirty = false, cloudTimer = 0;
async function cloudInit() {
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return;
    const uid = await user.id(); if (!uid) return;
    const ref = db.doc('data/users/' + uid + '/progress'), snap = await ref.get();
    cloudRef = ref;
    const R = snap.exists ? JSON.parse((snap.data() || {}).json || 'null') : null;
    if (R && R.v === 1 && (R.t || 0) > (S.t || 0) && S.t === loadedT) { S = Object.assign(fresh(), R); saveLocal(); if (!act) render(); }
    else if (S.t && (!R || (R.t || 0) < S.t)) cloudPush();
    if (!act && tab === 'pegs') render();
  } catch (e) { cloudRef = null; }
}
function cloudPush() { if (!cloudRef) return; cloudDirty = true; if (cloudBusy) return; clearTimeout(cloudTimer); cloudTimer = setTimeout(cloudFlush, 1200); }
async function cloudFlush() {
  if (!cloudRef || cloudBusy || !cloudDirty) return;
  cloudBusy = true; cloudDirty = false;
  try { await cloudRef.set({ t: S.t, json: JSON.stringify(S) }); } catch (e) { if (!e || e.code !== 'unavailable') cloudRef = null; }
  cloudBusy = false; if (cloudDirty) cloudPush();
}

/* ---------- pegs, cards, faces ---------- */
const SND = ['s/z', 't/d', 'n', 'm', 'r', 'l', 'j/sh/ch', 'k/g', 'f/v', 'p/b'];
const peg = k => S.pegs[k] || (typeof k === 'string' ? C.zeroPegs[+k] : C.pegs[k - 1]) || '';
const pegFor = p => p.length === 2 && p[0] === '0' ? peg(p) : peg(+p);
const sounds = n => String(n).split('').map(d => SND[d]).join(' + ');
const SUITS = [['C', '♣'], ['H', '♥'], ['S', '♠'], ['D', '♦']], SYM = { C: '♣', H: '♥', S: '♠', D: '♦' };
const DECK = SUITS.flatMap(([k]) => C.ranks.map(r => r + k));
const cardWord = c => S.cards[c] || C.cardWords[c];
const cardEl = c => { const k = c.slice(-1); return h('span', { class: 'pcard' + (k === 'H' || k === 'D' ? ' red' : ''), 'aria-label': c }, c.slice(0, -1), SYM[k]); };

const SKIN = ['#f7dcc9', '#efc4a4', '#dba67e', '#b9805a', '#8c5a3c', '#5e3a27'], HAIR = ['#1b1a1e', '#4b2e1f', '#8b4a22', '#d4ab5c', '#a3a8b0'], SHIRT = ['#2b47d9', '#16794a', '#b26a00', '#8a3ea6', '#c23b31', '#3d4a63'];
function makeFace(g) {
  return { sk: rnd(6), sh: rnd(3), hr: g === 'f' ? [2, 3, 3, 4, 5][rnd(5)] : [0, 1, 1, 2, 4][rnd(5)], hc: rnd(5), gl: rnd(4) ? 0 : 1 + rnd(2), bd: g === 'm' && !rnd(3) ? 1 + rnd(3) : 0, br: rnd(2), ns: rnd(3), er: !rnd(3), ml: !rnd(5), fr: !rnd(6), mo: rnd(3), rg: g === 'f' && !rnd(3), bg: rnd(6) };
}
function faceEl(f) {
  const s = SKIN[f.sk], k = HAIR[f.hc], rx = [31, 26, 29][f.sh], ry = [33, 35, 32][f.sh], ink = f.sk >= 4 ? '#22140d' : '#3a2a22', L = 50 - rx, R = 50 + rx, chin = 54 + ry;
  let o = `<svg viewBox="0 0 100 110" role="img" aria-label="Face"><path d="M12 110c2-17 18-23 38-23s36 6 38 23z" fill="${SHIRT[f.bg]}"/>`;
  if (f.hr === 3) o += `<path d="M${L - 6} 54c0-52 ${2 * rx + 12}-52 ${2 * rx + 12} 0v40h-${2 * rx + 12}z" fill="${k}"/>`;
  if (f.hr === 4) o += [[26, 32], [37, 21], [50, 17], [63, 21], [74, 32], [21, 46], [79, 46]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="${k}"/>`).join('');
  if (f.hr === 5) o += `<circle cx="50" cy="13" r="10" fill="${k}"/>`;
  o += `<circle cx="${L}" cy="56" r="${f.er ? 8 : 5}" fill="${s}"/><circle cx="${R}" cy="56" r="${f.er ? 8 : 5}" fill="${s}"/>`;
  if (f.rg) o += `<circle cx="${L}" cy="67" r="2.6" fill="#e0b030"/><circle cx="${R}" cy="67" r="2.6" fill="#e0b030"/>`;
  o += f.sh === 2 ? `<rect x="${L}" y="${54 - ry}" width="${2 * rx}" height="${2 * ry}" rx="17" fill="${s}"/>` : `<ellipse cx="50" cy="54" rx="${rx}" ry="${ry}" fill="${s}"/>`;
  if (f.hr && f.hr !== 4) o += `<path d="M${L} 47c-2-${ry + 9} ${2 * rx + 2}-${ry + 9} ${2 * rx} 0c-${rx * 0.5}-${f.hr === 2 ? 3 : 13}-${rx * 1.5}-${f.hr === 2 ? 18 : 13}-${2 * rx} 0z" fill="${k}"/>`;
  if (f.bd === 1) o += `<path d="M${L + 1} 62Q50 ${chin + 18} ${R - 1} 62Q${R - 6} ${chin - 12} 50 ${chin - 14}Q${L + 6} ${chin - 12} ${L + 1} 62z" fill="${k}"/>`;
  if (f.bd === 3) o += `<ellipse cx="50" cy="${chin - 5}" rx="8" ry="6" fill="${k}"/>`;
  o += `<path d="M33 45q6-${f.br ? 4 : 2} 12 0M55 45q6-${f.br ? 4 : 2} 12 0" stroke="${f.hc === 4 ? '#6d7178' : ink}" stroke-width="${f.br ? 3.2 : 1.4}" fill="none" stroke-linecap="round"/>`;
  o += `<circle cx="39" cy="52" r="2.6" fill="#1c1c22"/><circle cx="61" cy="52" r="2.6" fill="#1c1c22"/>`;
  o += `<path d="M50 56v${[6, 9, 13][f.ns]}h${[3, 6, 4][f.ns]}" stroke="${ink}" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".65"/>`;
  if (f.fr) o += [[33, 61], [37, 64], [31, 65], [67, 61], [63, 64], [69, 65]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="${ink}" opacity=".45"/>`).join('');
  if (f.ml) o += `<circle cx="65" cy="70" r="1.6" fill="${ink}"/>`;
  o += [`<path d="M41 75q9 7 18 0" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`, `<path d="M42 77h16" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`, `<path d="M40 74q10 12 20 0z" fill="#7a1f24"/>`][f.mo];
  if (f.bd === 2) o += `<path d="M39 73q11-8 22 0q-11 3-22 0z" fill="${k}"/>`;
  if (f.gl === 1) o += `<g fill="none" stroke="#1c1c22" stroke-width="1.8"><circle cx="39" cy="52" r="8"/><circle cx="61" cy="52" r="8"/><path d="M47 52h6"/></g>`;
  if (f.gl === 2) o += `<g fill="none" stroke="#1c1c22" stroke-width="2"><rect x="30" y="46" width="17" height="12" rx="2"/><rect x="53" y="46" width="17" height="12" rx="2"/><path d="M47 51h6"/></g>`;
  return h('span', { class: 'face', html: o + '</svg>' });
}

/* ---------- drills ---------- */
const stat = id => S.drills[id] || (S.drills[id] = { l: 1, best: 0, pass: 0, runs: 0, last: 0 });
const lessonDone = id => !!S.lessons[id];
const unlocked = id => C.lessons.some(L => L.unlocks === id && lessonDone(L.id));
const wordsNoPegs = () => { const p = new Set(range(100).map(n => norm(peg(n)))); return C.words.filter(w => !p.has(norm(w))); };
const DRILLS = {
  baseline: { name: 'Baseline test', est: 2, hidden: true, unit: 'words', size: () => 12, make: n => ({ kind: 'ordered', items: sample(C.words, n).map(w => ({ ans: [w] })), how: 'Memorise these words in order, any way you like. This is your "before" score.' }) },
  pairs: { name: 'Image pairs', est: 3, blurb: 'Join two things in one impossible picture.', unit: 'pairs', size: l => 3 + l, max: 14,
    make: n => { const w = sample(C.words, n * 2); return { kind: 'cued', items: range(n, 0).map(i => ({ cue: w[2 * i], ans: [w[2 * i + 1]] })), how: 'Join each pair in one picture: wrong size, too many, action, swapped roles.' }; } },
  link: { name: 'Link list', est: 4, blurb: 'A list in order, each item linked to the next.', unit: 'words', size: l => 6 + 2 * l, max: 40,
    make: n => ({ kind: 'ordered', items: sample(C.words, n).map(w => ({ ans: [w] })), how: 'Link each word to the next one only. Make every picture absurd.' }) },
  code: { name: 'Sound code', est: 2, blurb: 'Digits to sounds and back, until it is instant.', quiz: true },
  pegs: { name: 'Peg flashcards', est: 2, blurb: 'Number to picture in under two seconds.', flash: true },
  peglist: { name: 'Peg list', est: 4, blurb: 'Items by position, recalled in any order.', unit: 'items', size: l => Math.min(S.range, 4 + 2 * l), max: 100,
    make: n => { const w = sample(wordsNoPegs(), n); return { kind: 'cued', items: range(n).map((k, i) => ({ cue: '#' + k, sub: peg(k), ans: [w[i]] })), how: 'Link each item to the peg for its number, not to its neighbours.' }; } },
  vocab: { name: 'New words', est: 3, blurb: 'Sound-alike pictures for foreign words.', unit: 'words', size: l => 3 + l, max: 12,
    make: n => { const set = C.vocab[S.lang] || C.vocab.es; return { kind: 'cued', items: sample(set.words, n).map(([w, ...m]) => ({ cue: w, ans: m })), how: set.name + ' words. Find a sound-alike picture, then link it to the meaning.' }; } },
  names: { name: 'Names and faces', est: 3, blurb: 'One feature, one picture, one name.', unit: 'people', size: l => 2 + l, max: 10,
    make: n => { const full = stat('names').l >= 4, last = sample(C.lastNames, n); return { kind: 'cued', items: sample(C.firstNames, n).map(([nm, g], i) => ({ face: makeFace(g), cue: '', ans: [full ? nm + ' ' + last[i] : nm] })), how: 'Pick one feature on each face. Turn the name into a picture and link it to that feature.' }; } },
  numbers: { name: 'Long numbers', est: 3, blurb: 'Pairs of digits become pegs, pegs become a chain.', unit: 'digits', size: l => 6 + 2 * l, max: 80,
    make: n => ({ kind: 'digits', digits: range(n).map(() => rnd(10)).join(''), how: 'Cut the number into pairs, see each peg, link the pegs.' }) },
  cards: { name: 'Card run', est: 4, blurb: 'A run of playing cards, in order.', unit: 'cards', size: l => 4 + 2 * l, max: 52,
    make: n => ({ kind: 'cards', cards: sample(DECK, n), how: 'See each card as its card word and link the words in order.' }) },
};
const startDrill = (id, done) => (DRILLS[id].quiz ? quiz : DRILLS[id].flash ? flash : memorize)(id, done);

// Record a result, move the level, log the time.
function finish(id, score, total, secs) {
  const D = DRILLS[id], st = stat(id), pct = total ? score / total : 0, r = { score, total, pct, pass: pct >= 0.8, msg: '' };
  st.runs++; st.last = Date.now(); if (r.pass) st.pass++;
  st.best = Math.max(st.best, D.size ? (r.pass ? total : 0) : Math.round(pct * 100));
  if (D.size && !D.hidden) {
    const cur = D.size(st.l);
    if (pct >= 0.9 && cur < D.max && D.size(st.l + 1) > cur) { st.l++; r.msg = `Level up. Next time: ${D.size(st.l)} ${D.unit}.`; }
    else if (pct < 0.5 && st.l > 1) { st.l--; r.msg = `Stepping back to ${D.size(st.l)} ${D.unit} to rebuild.`; }
  }
  if (id === 'baseline') S.baseline = { score, total };
  S.secs += secs; S.log.push([today(), id, score, total, Math.round(secs)]);
  if (S.log.length > 400) S.log.splice(0, S.log.length - 400);
  save(); return r;
}
const resultCard = (res, sub) => h('section', { class: 'card center' }, h('p', { class: 'eyebrow' }, res.pass ? 'Solid' : 'Keep at it'), h('p', { class: 'bignum' }, res.score, h('small', null, ' / ' + res.total)), sub && h('p', { class: 'muted' }, sub), res.msg && h('p', { class: 'note' }, res.msg));

/* Memorise, hide, recall: used by lists, pairs, names, numbers and cards. */
function memorize(id, done) {
  const D = DRILLS[id], st = stat(id), task = D.make(D.size(st.l));
  const total = task.kind === 'digits' ? task.digits.length : task.kind === 'cards' ? task.cards.length : task.items.length;
  const order = task.kind === 'cued' ? shuffle(range(total, 0)) : range(total, 0);
  const pairsOf = s => s.match(/.{1,2}/g), hasHints = id === 'peglist' || task.kind === 'digits' || task.kind === 'cards';
  let phase = 'intro', t0 = 0, secs = 0, hints = st.l <= 2, typed = [], picked = [], ok = [], res = null;

  function studyView() {
    if (task.kind === 'ordered') return h('ol', { class: 'study' }, task.items.map(it => h('li', null, it.ans[0])));
    if (task.kind === 'digits') return h('div', { class: 'digits' }, pairsOf(task.digits).map(p => h('span', { class: 'pair' }, h('b', null, p), hints && h('small', null, pegFor(p)))));
    if (task.kind === 'cards') return h('div', { class: 'cardrow' }, task.cards.map((c, i) => h('span', { class: 'cardcell' }, h('i', null, i + 1), cardEl(c), hints && h('small', null, cardWord(c)))));
    if (id === 'names') return h('div', { class: 'faces' }, task.items.map(it => h('figure', null, faceEl(it.face), h('figcaption', null, it.ans[0]))));
    return h('ul', { class: 'study pairs' }, task.items.map(it => h('li', null, h('span', { class: 'cue' }, it.cue, hints && it.sub && h('small', null, ' ' + it.sub)), h('span', { class: 'arrow' }, '→'), h('b', null, it.ans[0]))));
  }
  function cardPicker() {
    let rank = null; const box = h('div', { class: 'picker' });
    const draw = () => box.replaceChildren(
      h('div', { class: 'cardrow' }, picked.map(c => cardEl(c)), h('span', { class: 'muted' }, `${picked.length} of ${total}`)),
      h('div', { class: 'ranks' }, C.ranks.map(r => h('button', { type: 'button', class: 'key' + (rank === r ? ' on' : ''), onclick: () => { rank = r; draw(); } }, r))),
      h('div', { class: 'suits' }, SUITS.map(([k, sym]) => h('button', { type: 'button', class: 'key' + (k === 'H' || k === 'D' ? ' red' : ''), disabled: !rank, 'aria-label': 'Suit ' + k, onclick: () => { picked.push(rank + k); rank = null; draw(); } }, sym)),
        h('button', { type: 'button', class: 'key', disabled: !picked.length, onclick: () => { picked.pop(); draw(); } }, 'Undo')));
    draw(); return box;
  }
  const inp = i => h('input', { id: 'r' + i, type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'next', 'aria-label': 'Answer ' + (i + 1),
    onkeydown: e => { if (e.key !== 'Enter') return; const all = [...e.target.form.querySelectorAll('input')], k = all.indexOf(e.target); if (k < all.length - 1) { e.preventDefault(); all[k + 1].focus(); } } });
  function submit(form) {
    typed = []; form.querySelectorAll('input').forEach(el => { typed[+el.id.slice(1)] = el.value; });
    if (task.kind === 'ordered') ok = lcsMatch(typed.filter(x => norm(x)), task.items.map(i => i.ans), hit);
    else if (task.kind === 'cued') ok = task.items.map((it, i) => hit(typed[i] || '', it.ans));
    else if (task.kind === 'digits') ok = lcsMatch((typed[0] || '').replace(/\D/g, '').split(''), task.digits.split(''), (x, y) => x === y);
    else ok = lcsMatch(picked, task.cards, (x, y) => x === y);
    res = finish(id, ok.filter(Boolean).length, total, (Date.now() - t0) / 1000);
    phase = 'result'; render();
  }
  function reviewView() {
    if (task.kind === 'digits') return h('div', { class: 'digits' }, pairsOf(task.digits).map((p, k) => h('span', { class: 'pair' }, h('b', null, p.split('').map((c, j) => h('span', { class: ok[2 * k + j] ? '' : 'miss' }, c))), h('small', null, pegFor(p)))));
    if (task.kind === 'cards') return h('div', { class: 'cardrow' }, task.cards.map((c, i) => { const e = cardEl(c); if (!ok[i]) e.classList.add('miss'); return h('span', { class: 'cardcell' }, h('i', null, i + 1), e, h('small', null, cardWord(c))); }));
    return h('ul', { class: 'review' }, task.items.map((it, i) => h('li', { class: ok[i] ? 'ok' : 'no' }, h('span', { class: 'mk' }, ok[i] ? '✓' : '✗'), it.face && faceEl(it.face),
      h('span', { class: 'what' }, h('b', null, (it.cue ? it.cue + ' → ' : task.kind === 'ordered' ? (i + 1) + '. ' : '') + it.ans[0]), !ok[i] && task.kind === 'cued' && norm(typed[i]) && h('small', null, 'You wrote: ' + typed[i])))));
  }
  return { id, title: D.name, debug: () => task, render(root) {
    if (phase === 'intro') add(root, h('section', { class: 'card center' }, h('p', { class: 'eyebrow' }, D.name), h('p', { class: 'bignum' }, total), h('p', { class: 'muted' }, D.unit + ' to memorise'), h('p', null, task.how)), btn('Start', () => { t0 = Date.now(); phase = 'study'; render(); }, 'primary'));
    else if (phase === 'study') {
      const tm = h('span', { class: 'timer' }, clock((Date.now() - t0) / 1000)); ticker = setInterval(() => { tm.textContent = clock((Date.now() - t0) / 1000); }, 500);
      add(root, h('div', { class: 'row between' }, h('span', { class: 'eyebrow' }, 'Memorise'), tm), studyView(),
        hasHints && btn(hints ? 'Hide peg words' : 'Show peg words', () => { hints = !hints; render(); }, 'ghost'),
        btn('Hide it and recall', () => { secs = (Date.now() - t0) / 1000; phase = 'recall'; render(); }, 'primary'));
    } else if (phase === 'recall') {
      const form = h('form', { class: 'recall', autocomplete: 'off', onsubmit: e => { e.preventDefault(); submit(form); } });
      if (task.kind === 'ordered') form.append(h('ol', { class: 'inputs' }, order.map(i => h('li', null, inp(i)))));
      else if (task.kind === 'cued') form.append(h('ul', { class: 'inputs cued' }, order.map(i => { const it = task.items[i]; return h('li', null, it.face ? faceEl(it.face) : h('label', { class: 'cue', for: 'r' + i }, it.cue), inp(i)); })));
      else if (task.kind === 'digits') form.append(h('input', { id: 'r0', class: 'bigin', type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: 'Type the number', 'aria-label': 'The number' }));
      else form.append(cardPicker());
      form.append(btn('Check my recall', null, 'primary', 'submit'));
      add(root, h('p', { class: 'eyebrow' }, task.kind === 'cued' ? 'Recall. The order is shuffled.' : 'Recall in order'), form);
    } else add(root, resultCard(res, 'Memorised in ' + clock(secs)), reviewView(), btn('Continue', () => done(res), 'primary'));
  } };
}

/* Sound code quiz: digit to sound, sound to digit, and peg word to number. */
function quiz(id, done) {
  const st = stat(id), N = 10, t0 = Date.now(), labels = C.code.map(c => c.s);
  let i = 0, score = 0, q = null, picked = null, right = false, res = null;
  function makeQ() {
    const d = rnd(10);
    if (st.l >= 2 && Math.random() < (st.l >= 3 ? 0.6 : 0.4)) { const n = 1 + rnd(100); return { type: 'word', ask: peg(n), sub: 'What number is this word?', ans: String(n), why: `${peg(n)} is ${sounds(n)}.` }; }
    if (rnd(2)) return { type: 'mc', big: true, ask: String(d), sub: 'Which sound?', opts: shuffle([labels[d], ...sample(labels.filter((_, k) => k !== d), 3)]), ans: labels[d], why: C.code[d].aid };
    return { type: 'mc', ask: C.code[d].each[rnd(C.code[d].each.length)], sub: 'Which digit?', opts: shuffle([d, ...sample(range(10, 0).filter(k => k !== d), 3)]).map(String), ans: String(d), why: C.code[d].aid };
  }
  const a = { id, title: DRILLS[id].name, debug: () => q, render(root) {
    if (res) { add(root, resultCard(res, 'Sound code, level ' + st.l), btn('Continue', () => done(res), 'primary')); return; }
    if (!q) q = makeQ();
    const next = () => {
      q = null; picked = null; i++;
      if (i >= N) { res = finish(id, score, N, (Date.now() - t0) / 1000); if (res.pct >= 0.9 && st.l < 3) { st.l++; save(); res.msg = 'Level up. More peg words to decode next time.'; } }
      render();
    };
    const answer = v => {
      if (picked != null) return;
      picked = v; right = q.type === 'word' ? parseInt(v, 10) === +q.ans : v === q.ans; if (right) score++;
      render(); if (right) { const cur = q; setTimeout(() => { if (act === a && q === cur) next(); }, 600); }
    };
    add(root, h('div', { class: 'row between' }, h('span', { class: 'eyebrow' }, `Question ${i + 1} of ${N}`), h('span', { class: 'timer' }, score + ' right')),
      h('section', { class: 'card center' }, h('p', { class: 'muted' }, q.sub), h('p', { class: q.big ? 'bignum' : 'bigword' }, q.ask)),
      q.type === 'mc' ? h('div', { class: 'opts' }, q.opts.map(o => h('button', { type: 'button', class: 'opt' + (picked != null ? (o === q.ans ? ' good' : o === picked ? ' bad' : '') : ''), disabled: picked != null, onclick: () => answer(o) }, o)))
        : picked == null && h('form', { class: 'recall', onsubmit: e => { e.preventDefault(); answer(e.target.querySelector('input').value || '?'); } }, h('input', { id: 'qn', class: 'bigin', type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'Number' }), btn('Check', null, 'primary', 'submit')),
      picked != null && h('p', { class: 'note ' + (right ? 'good' : 'bad') }, right ? 'Right. ' : `It is ${q.ans}. `, q.why),
      picked != null && !right && btn('Next', next, 'primary'));
  } };
  return a;
}

/* Peg flashcards on a simple spaced schedule: boxes 0-5, longer gaps as a peg gets faster. */
function maybeGrow() {
  if (!lessonDone('grow') || S.range >= 100) return '';
  const known = range(S.range).filter(n => (S.srs[n] || [0])[0] >= 2).length;
  if (known / S.range < 0.8) return '';
  const from = S.range + 1; S.range = Math.min(100, S.range + 10);
  return `Pegs ${from} to ${S.range} added. They join your next flashcard round.`;
}
function flash(id, done) {
  const d = today(), IV = [0, 1, 2, 4, 8, 16], t0 = Date.now(), box = n => (S.srs[n] || [0, 0])[0], byBox = (a, b) => box(a) - box(b) || a - b;
  let pool = range(S.range).filter(n => !S.srs[n] || S.srs[n][1] <= d).sort(byBox);
  if (!pool.length) pool = range(S.range).sort(byBox).slice(0, 8);
  const newOnes = pool.filter(n => !S.srs[n]).slice(0, 10), old = pool.filter(n => S.srs[n]).slice(0, 15 - newOnes.length);
  const queue = [...newOnes.map(n => ({ n, intro: true })), ...shuffle([...newOnes, ...old]).map(n => ({ n, rev: box(n) >= 2 && rnd(5) < 2, again: 0 }))];
  let i = 0, shown = false, tFront = Date.now(), tShow = 0, got = 0, tot = 0, res = null;
  const adv = () => {
    i++; shown = false; tFront = Date.now();
    if (i >= queue.length) { const grew = maybeGrow(); res = finish(id, got, tot, (Date.now() - t0) / 1000); if (grew) res.msg = grew; }
    render();
  };
  const mark = good => {
    const q = queue[i], c = S.srs[q.n] || (S.srs[q.n] = [0, d]), fast = (tShow - tFront) / 1000 <= 4;
    if (!q.again) { tot++; if (good) got++; }
    if (!good) { c[0] = 0; c[1] = d; if (q.again < 2) queue.push({ n: q.n, rev: q.rev, again: q.again + 1 }); }
    else if (q.again) { c[0] = 1; c[1] = d + 1; }
    else { c[0] = fast ? Math.min(5, c[0] + 1) : Math.max(1, c[0]); c[1] = d + IV[c[0]]; }
    adv();
  };
  return { id, title: DRILLS[id].name, debug: () => queue[i], render(root) {
    if (res) { add(root, resultCard(res, 'Right first time, pegs 1 to ' + S.range), btn('Continue', () => done(res), 'primary')); return; }
    const q = queue[i], head = h('div', { class: 'row between' }, h('span', { class: 'eyebrow' }, q.intro ? 'New peg' : `Card ${i + 1} of ${queue.length}`), h('span', { class: 'timer' }, '1–' + S.range));
    if (q.intro) add(root, head, h('section', { class: 'card center flash' }, h('p', { class: 'bignum' }, q.n), h('p', { class: 'bigword' }, peg(q.n)), h('p', { class: 'muted' }, sounds(q.n))), btn('I can see it', () => { S.srs[q.n] = [0, d]; adv(); }, 'primary'));
    else if (!shown) add(root, head, h('section', { class: 'card center flash' }, q.rev ? h('p', { class: 'bigword' }, peg(q.n)) : h('p', { class: 'bignum' }, q.n), h('p', { class: 'muted' }, q.rev ? 'Which number?' : 'See the picture, then check.')), btn('Show', () => { shown = true; tShow = Date.now(); render(); }, 'primary'));
    else add(root, head, h('section', { class: 'card center flash' }, h('p', { class: 'bignum' }, q.n), h('p', { class: 'bigword' }, peg(q.n)), h('p', { class: 'muted' }, sounds(q.n))), h('div', { class: 'two' }, btn('Missed', () => mark(false), 'danger'), btn('Got it', () => mark(true), 'primary')));
  } };
}

/* ---------- lessons and the daily plan ---------- */
function fill(html) {
  return html.replace(/\{peg:(\d+)\}/g, (_, n) => esc(peg(+n)))
    .replace('{code}', () => '<table class="code"><tbody>' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => `<tr><th scope="row">${d}</th><td><b>${C.code[d].s}</b></td><td>${C.code[d].aid}</td></tr>`).join('') + '</tbody></table>')
    .replace(/\{pegs:(\d+)-(\d+)\}/g, (_, a, b) => '<ul class="peglist">' + range(b - a + 1, +a).map(n => `<li><i>${n}</i><b>${esc(peg(n))}</b><small>${sounds(n)}</small></li>`).join('') + '</ul>');
}
function lesson(id, done) {
  const idx = C.lessons.findIndex(x => x.id === id), L = C.lessons[idx];
  return { id, title: 'Lesson ' + (idx + 1), render(root) {
    add(root, h('article', { class: 'lesson' }, h('p', { class: 'eyebrow' }, `Lesson ${idx + 1} of ${C.lessons.length} · ${L.stage}`), h('h1', null, L.title), h('div', { class: 'body', html: fill(L.body) })),
      btn(lessonDone(id) ? 'Close' : L.unlocks ? 'Done. Unlock the drill' : 'Done', () => { if (!lessonDone(id)) { S.lessons[id] = today(); save(); } done(); }, 'primary'));
  } };
}
const nextLesson = () => C.lessons.find(L => !lessonDone(L.id));
// A lesson is offered once the drill from the one before it has been passed twice.
function lessonReady(L) {
  const i = C.lessons.indexOf(L); if (!i) return true;
  const prev = C.lessons[i - 1]; if (!lessonDone(prev.id)) return false;
  if (!prev.unlocks) return true;
  return prev.unlocks === 'baseline' ? !!S.baseline : stat(prev.unlocks).pass >= 2;
}
const rotation = () => Object.keys(DRILLS).filter(id => id !== 'pegs' && !DRILLS[id].hidden && unlocked(id)).sort((a, b) => { const x = stat(a), y = stat(b); return (x.pass >= 2) - (y.pass >= 2) || x.last - y.last; });
function extendPlan() {
  const P = S.daily; if (P.done) return;
  const has = (type, id) => P.steps.some(s => s.type === type && s.id === id);
  P.steps.forEach(s => { if (s.type === 'lesson' && lessonDone(s.id)) s.done = true; });
  if (!P.steps.length && unlocked('pegs')) P.steps.push({ type: 'drill', id: 'pegs' });
  for (let guard = 0; P.steps.length < 3 && guard < 8; guard++) {
    const L = nextLesson();
    if (L && !has('lesson', L.id) && lessonReady(L) && P.steps.filter(s => s.type === 'lesson').length < 2) { P.steps.push({ type: 'lesson', id: L.id }); if (L.unlocks) P.steps.push({ type: 'drill', id: L.unlocks }); continue; }
    const next = rotation().find(id => !has('drill', id)); if (!next) break;
    P.steps.push({ type: 'drill', id: next });
  }
}
function ensureDaily() { const d = today(); if (!S.daily || S.daily.day !== d) S.daily = { day: d, steps: [], done: false }; extendPlan(); }
function runStep(i) {
  const s = S.daily.steps[i];
  const fin = r => {
    ensureDaily(); const P = S.daily, st = P.steps[i];
    if (st && st.id === s.id && st.type === s.type) { st.done = true; if (r) st.res = [r.score, r.total]; }
    extendPlan();
    if (P.steps.length && P.steps.every(x => x.done) && !P.done) { P.done = true; const d = today(); S.streak = { n: S.streak.last === d - 1 ? S.streak.n + 1 : S.streak.last === d ? S.streak.n : 1, last: d }; }
    save(); closeAct('today');
  };
  openAct(s.type === 'lesson' ? lesson(s.id, () => fin()) : startDrill(s.id, fin));
}
const stepEst = s => s.type === 'lesson' ? 2 : DRILLS[s.id].est;
const stepName = s => s.type === 'lesson' ? 'Lesson: ' + C.lessons.find(L => L.id === s.id).title : DRILLS[s.id].name;
const drillNow = id => { const D = DRILLS[id]; return D.size ? D.size(stat(id).l) + ' ' + D.unit : id === 'pegs' ? 'Pegs 1–' + S.range : 'Level ' + stat(id).l; };
const stepSub = s => s.type === 'lesson' ? C.lessons.find(L => L.id === s.id).sub : drillNow(s.id);

/* ---------- views ---------- */
let tab = 'today', act = null, ticker = 0;
const TABS = [['today', 'Today'], ['learn', 'Learn'], ['practice', 'Practise'], ['progress', 'Progress'], ['pegs', 'Pegs']];
const VIEWS = {};
function render() {
  clearInterval(ticker); main.replaceChildren();
  nav.replaceChildren(...TABS.map(([id, label]) => h('button', { class: 'tab' + (!act && tab === id ? ' on' : ''), type: 'button', 'aria-current': !act && tab === id ? 'page' : null, onclick: () => { act = null; go(id); } }, label)));
  const live = S.streak.last >= today() - 1 ? S.streak.n : 0;
  streakEl.textContent = live ? live + '-day streak' : 'No streak yet';
  if (act) { main.append(h('div', { class: 'actbar' }, h('button', { class: 'link', type: 'button', onclick: () => closeAct() }, '‹ Back'), h('span', null, act.title))); act.render(main); }
  else VIEWS[tab](main);
  main.scrollTop = 0;
  const f = act && main.querySelector('form input'); if (f) f.focus({ preventScroll: true });
}
function go(id) { tab = id; try { location.hash = id; } catch (e) { /* sandboxed */ } render(); }
function openAct(a) { act = a; render(); }
function closeAct(t) { act = null; if (t) tab = t; render(); }

VIEWS.today = root => {
  ensureDaily();
  const P = S.daily, nxt = P.steps.findIndex(s => !s.done), mins = P.steps.reduce((m, s) => m + stepEst(s), 0), started = P.steps.some(s => s.done);
  add(root, h('p', { class: 'eyebrow' }, new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })),
    h('h1', null, P.done ? 'Done for today' : started ? 'Keep going' : "Today's session"),
    h('p', { class: 'muted' }, P.done ? 'Come back tomorrow. Short and daily beats long and rare.' : `About ${mins} minutes in ${P.steps.length} step${P.steps.length === 1 ? '' : 's'}.`));
  if (notice) { add(root, h('p', { class: 'note good' }, notice)); notice = ''; }
  if (incoming) add(root, h('section', { class: 'card' }, h('h2', null, 'Bring in saved progress?'), h('p', { class: 'muted' }, `This link carries progress saved on ${new Date(incoming.t).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}. This device already has progress of its own.`),
    h('div', { class: 'two' }, btn('Keep this device', () => { incoming = null; render(); }, 'ghost'), btn('Replace with saved', () => { S = Object.assign(fresh(), incoming); incoming = null; save(); notice = 'Saved progress loaded.'; render(); }, 'primary'))));
  const sinceBackup = S.bk ? Math.floor((Date.now() - S.bk) / 864e5) : S.log.length ? today() - S.log[0][0] : 0;
  if (!cloudRef && sinceBackup >= 14) add(root, h('p', { class: 'note' }, `Your progress lives on this device only, and it has been ${sinceBackup} days since a backup. `, h('button', { class: 'link', type: 'button', onclick: () => go('pegs') }, 'Back up now')));
  if (!S.log.length && !Object.keys(S.lessons).length) add(root, h('p', { class: 'note' }, 'Twelve short lessons, ten minutes a day. Your own 100 peg words are already loaded.'));
  add(root, h('ol', { class: 'steps' }, P.steps.map((s, i) => h('li', { class: s.done ? 'done' : i === nxt ? 'next' : '' }, h('span', { class: 'dot' }, s.done ? '✓' : i + 1), h('span', { class: 'what' }, h('b', null, stepName(s)), h('small', null, stepSub(s))),
    s.done ? s.res && h('span', { class: 'chip' }, s.res[0] + '/' + s.res[1]) : h('span', { class: 'muted small' }, stepEst(s) + ' min')))),
    nxt >= 0 ? btn(started ? 'Continue' : 'Start', () => runStep(nxt), 'primary') : btn('Extra practice', () => go('practice'), 'ghost'));
};

VIEWS.learn = root => {
  const nl = nextLesson(); let stage = '';
  add(root, h('h1', null, 'The course'), h('p', { class: 'muted' }, `${Object.keys(S.lessons).length} of ${C.lessons.length} lessons done. Open any lesson. Finishing one unlocks its drill.`));
  C.lessons.forEach((L, i) => {
    if (L.stage !== stage) { stage = L.stage; add(root, h('h2', null, stage)); }
    add(root, h('button', { class: 'rowbtn' + (lessonDone(L.id) ? ' done' : ''), type: 'button', onclick: () => openAct(lesson(L.id, () => closeAct('learn'))) }, h('span', { class: 'dot' }, lessonDone(L.id) ? '✓' : i + 1), h('span', { class: 'what' }, h('b', null, L.title), h('small', null, L.sub)), nl === L && h('span', { class: 'chip' }, 'Next')));
  });
};

VIEWS.practice = root => {
  add(root, h('h1', null, 'Practise'), h('p', { class: 'muted' }, 'Extra rounds on anything you have unlocked.'));
  Object.keys(DRILLS).filter(id => !DRILLS[id].hidden).forEach(id => {
    const D = DRILLS[id], on = unlocked(id), L = C.lessons.findIndex(x => x.unlocks === id);
    add(root, h('button', { class: 'rowbtn' + (on ? '' : ' locked'), type: 'button', disabled: !on, 'data-drill': id, onclick: () => openAct(startDrill(id, () => closeAct('practice'))) }, h('span', { class: 'what' }, h('b', null, D.name), h('small', null, on ? D.blurb : 'Unlocks with lesson ' + (L + 1))), on && h('span', { class: 'chip' }, drillNow(id))));
  });
};

VIEWS.progress = root => {
  const d = today(), live = S.streak.last >= d - 1 ? S.streak.n : 0, tile = (v, label) => h('div', { class: 'tile' }, h('b', null, v), h('span', null, label));
  add(root, h('h1', null, 'Progress'), h('div', { class: 'tiles' }, tile(live, 'day streak'), tile(new Set(S.log.map(x => x[0])).size, 'days trained'), tile(Math.round(S.secs / 60), 'minutes')));
  if (S.baseline) { const b = (S.drills.link || {}).best; add(root, h('section', { class: 'card' }, h('h2', null, 'Before and after'), h('p', null, `Baseline: ${S.baseline.score} of ${S.baseline.total} words in order. `, b ? `Longest linked list so far: ${b} words.` : 'Finish the link lesson to beat it.'))); }
  const per = range(14, 0).map(k => S.log.filter(x => x[0] === d - 13 + k).reduce((m, x) => m + x[4], 0) / 60), mx = Math.max(...per);
  add(root, h('section', { class: 'card' }, h('h2', null, 'Last 14 days'), h('div', { class: 'bars', role: 'img', 'aria-label': 'Minutes trained per day over the last 14 days' }, per.map((m, k) => h('span', { class: 'bar' + (k === 13 ? ' now' : '') + (m ? '' : ' zero'), style: `height:${mx ? Math.max(4, m / mx * 100) : 4}%` }))),
    h('p', { class: 'muted small' }, mx ? `Minutes per day. The tallest bar is ${Math.max(1, Math.round(mx))} min; today is on the right.` : 'No sessions logged yet.')));
  const rows = Object.keys(DRILLS).filter(id => !DRILLS[id].hidden && S.drills[id] && S.drills[id].runs);
  if (rows.length) add(root, h('section', { class: 'card' }, h('h2', null, 'Drills'), h('table', { class: 'stats' }, h('thead', null, h('tr', null, h('th', null, 'Drill'), h('th', null, 'Now'), h('th', null, 'Best'), h('th', null, 'Passes'))),
    h('tbody', null, rows.map(id => { const D = DRILLS[id], st = S.drills[id]; return h('tr', null, h('td', null, D.name), h('td', null, drillNow(id)), h('td', null, D.size ? (st.best || '–') : st.best + '%'), h('td', null, st.pass + ' of ' + st.runs)); })))));
  add(root, h('section', { class: 'card' }, h('h2', null, 'Your 100 pegs'), h('div', { class: 'grid100' }, range(100).map(n => h('span', { class: 'g' + (S.srs[n] ? Math.max(1, S.srs[n][0]) : 0) + (n > S.range ? ' off' : ''), title: peg(n) }, n))),
    h('p', { class: 'muted small' }, 'Pale: not started. Amber: learning. Green: fast and reliable. Faded numbers are not in practice yet.')));
};

VIEWS.pegs = root => {
  const setRange = by => { S.range = Math.max(10, Math.min(100, S.range + by)); save(); render(); };
  const setWord = (store, k, v, def) => { v = v.trim().slice(0, 30); if (!v || v === def) delete store[k]; else store[k] = v; save(); };
  const editor = (keys, id, get, store, def) => h('div', { class: 'pegedit' }, keys.map(k => h('label', null, h('i', null, k), h('input', { id: id + k, type: 'text', value: get(k), autocomplete: 'off', 'aria-label': 'Word for ' + k, onchange: e => setWord(store, k, e.target.value, def(k)) }))));
  const msg = h('p', { class: 'note', hidden: true }), say = t => { msg.textContent = t; msg.hidden = false; };
  const bk = h('textarea', { id: 'bk', rows: 3, placeholder: 'Paste a backup code here to restore', 'aria-label': 'Backup code' });
  const copy = () => { S.bk = Date.now(); save(); const text = JSON.stringify(S); const fallback = () => { bk.value = text; bk.select(); say('Copy the text in the box and keep it somewhere safe.'); }; try { navigator.clipboard.writeText(text).then(() => say('Backup code copied.'), fallback); } catch (e) { fallback(); } };
  const restore = () => { try { const R = JSON.parse(bk.value); if (!R || R.v !== 1) throw 0; S = Object.assign(fresh(), R); save(); render(); } catch (e) { say('That is not a valid backup code. Paste the whole code and try again.'); } };
  const standalone = window.self === window.top;
  const download = () => {
    S.bk = Date.now(); save();
    const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })), download: `pegboard-backup-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a); a.click(); a.remove(); say('Backup file saved to your downloads.');
  };
  const fromFile = e => { const f = e.target.files[0]; if (f) f.text().then(t => { bk.value = t; restore(); }); };
  const resetBox = h('div', { class: 'two', hidden: true }, btn('Cancel', () => { resetBox.hidden = true; }, 'ghost'), btn('Yes, erase everything', () => { S = fresh(); save(); go('today'); }, 'danger'));
  add(root, h('h1', null, 'Pegs and setup'),
    h('section', { class: 'card' }, h('h2', null, 'Pegs in practice'), h('p', { class: 'muted' }, 'Flashcards and peg lists use pegs 1 up to this number. It grows by ten as you master them.'), h('div', { class: 'row between' }, btn('−10', () => setRange(-10), 'ghost'), h('span', { class: 'bignum sm' }, '1–' + S.range), btn('+10', () => setRange(10), 'ghost'))),
    h('section', { class: 'card' }, h('h2', null, 'Your peg words'), h('p', { class: 'muted' }, 'Loaded from your own list. Change a word here and the whole app uses it.'),
      range(10, 0).map(t => h('details', { open: t === 0 }, h('summary', null, `${t * 10 + 1}–${t * 10 + 10}`), editor(range(10, t * 10 + 1), 'p', peg, S.pegs, k => C.pegs[k - 1]))),
      h('details', null, h('summary', null, '00–09'), editor(range(10, 0).map(k => '0' + k), 'p', peg, S.pegs, k => C.zeroPegs[+k]))),
    h('section', { class: 'card' }, h('h2', null, 'Card words'), h('p', { class: 'muted' }, 'Suit letter plus the sound of the number. Swap in your own.'),
      SUITS.map(([k, sym]) => h('details', null, h('summary', null, sym + ' ' + { C: 'Clubs', H: 'Hearts', S: 'Spades', D: 'Diamonds' }[k]), editor(C.ranks.map(r => r + k), 'c', cardWord, S.cards, c => C.cardWords[c])))),
    h('section', { class: 'card' }, h('h2', null, 'Language for new words'), h('div', { class: 'two' }, Object.keys(C.vocab).map(k => h('button', { type: 'button', class: 'btn ghost' + (S.lang === k ? ' on' : ''), 'aria-pressed': S.lang === k ? 'true' : 'false', onclick: () => { S.lang = k; save(); render(); } }, C.vocab[k].name)))),
    h('section', { class: 'card' }, h('h2', null, 'Backup'), h('p', { class: 'muted' }, cloudRef ? 'Progress is saved to your Claude account and on this device.' : 'Progress is saved on this device. Keep a backup code if you clear your browser data or switch phones.'), standalone && btn('Download backup file', download, 'ghost'), btn('Copy backup code', copy, 'ghost'), bk, btn('Restore from code', restore, 'ghost'),
      h('label', { class: 'filepick' }, 'Or restore from a backup file', h('input', { id: 'bkfile', type: 'file', accept: '.json,application/json', onchange: fromFile })), msg),
    h('section', { class: 'card' }, h('h2', null, 'Start over'), btn('Erase all progress', () => { resetBox.hidden = false; }, 'danger'), resetBox));
};

/* ---------- start ---------- */
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (VIEWS[id] && (id !== tab || act)) { act = null; tab = id; render(); } });
const first = location.hash.slice(1); if (VIEWS[first]) tab = first;
render();
(function waitForClaude(tries) { if (window.claude && typeof window.claude.use === 'function') cloudInit(); else if (tries) setTimeout(() => waitForClaude(tries - 1), 250); })(20);
try { if ('serviceWorker' in navigator && location.protocol === 'https:' && window.self === window.top) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* not available here */ }
window.PB = { get state() { return S; }, get act() { return act; } };
})();
