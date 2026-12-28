'use strict';
{
/* ---------- small helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = n => String(n).padStart(2, '0');
const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const Y = e => +e.date.slice(0, 4), M = e => +e.date.slice(5, 7) - 1, D = e => +e.date.slice(8) || 0;
const shortDate = s => { const e = { date: s }; return (D(e) ? D(e) + ' ' : '') + MON[M(e)].slice(0, 3); };
const fullDate = s => { const e = { date: s }; return (D(e) ? D(e) + ' ' : '') + MON[M(e)] + ' ' + Y(e); };
const span = e => fullDate(e.date) + (e.end ? ' to ' + fullDate(e.end) : '');
const title = e => e.text || (e.kind === 'sport' ? sesTitle(e) : 'A photo');
const NAME = { life: 'Life', work: 'Work', sport: 'Activity', thought: 'Words' }, INK = { life: '#E27F5C', work: '#4C97CC', sport: '#58AE7E' };
/* activities */
const ACT = { run: 'Run', tt: 'Table tennis', walk: 'Walk or hike' }, FAR = { run: 1, walk: 1 };
const num = (v, max) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.min(max, Math.round(n * 100) / 100) : 0; };
const mins = m => { m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
const big = n => (Math.round(n * 10) / 10).toLocaleString('en-IN');
const sesTitle = e => ACT[e.sport];
const sesSub = e => [e.mins && mins(e.mins), e.km && e.km + ' km'].filter(Boolean).join(', ') || ACT[e.sport];
const newId = () => iso().replaceAll('-', '') + '-' + Array.from(crypto.getRandomValues(new Uint8Array(5)), b => pad(b.toString(16))).join('');
const isDate = s => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/.test(s);
const okId = s => typeof s === 'string' && /^[\w-]{6,60}$/.test(s);
const ic = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekday = s => WD[new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8)).getDay()];
const cap = s => s && s[0].toUpperCase() + s.slice(1);
const dot = e => `<i class="dot ${e.kind}${e.sport ? ' a-' + e.sport : ''}"></i>`;
const byNew = (a, b) => b.date.localeCompare(a.date) || b.made - a.made;

/* ---------- storage on the phone ---------- */
let idb;
const openDb = () => new Promise((ok, no) => {
  const r = indexedDB.open('kept', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('entries', { keyPath: 'id' }); r.result.createObjectStore('photos', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const run = (store, mode, fn) => new Promise((ok, no) => {
  const t = idb.transaction(store, mode), q = fn(t.objectStore(store));
  t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error);
});
const put = (s, v, k) => run(s, 'readwrite', o => o.put(v, k));
const get = (s, k) => run(s, 'readonly', o => o.get(k));
const all = s => run(s, 'readonly', o => o.getAll());

let entries = new Map(), conf = null, last = 0;
const kept = () => [...entries.values()].filter(e => !e.deleted && e.kind !== 'year');
const dated = () => kept().filter(e => e.kind !== 'thought');
const sessions = () => kept().filter(e => e.kind === 'sport');
/* Life, Work, and only those sessions marked as a highlight, so training doesn't bury the year. */
const yearDocs = () => [...entries.values()].filter(e => e.kind === 'year' && !e.deleted);
const live = () => dated().filter(e => e.kind !== 'sport' || e.star);
/* Quotes and thoughts live on their own page, outside the years. The heading is whoever said it, or Thoughts for one's own. */
const words = () => kept().filter(e => e.kind === 'thought');
const isOwn = s => /^(my )?thoughts?$/i.test(String(s || '').trim()); // that word is the heading for one's own, never an author
const sayer = s => { s = str(s, 200).replace(/\s+/g, ' ').trim(); return isOwn(s) ? '' : s; };
const headOf = e => e.by || 'Thoughts';
const saveEntry = async e => { e.updated = Math.max(Date.now(), (e.updated || 0) + 1); e.dirty = true; await put('entries', e); entries.set(e.id, e); };

/* A saved or restored record is rebuilt field by field, so nothing unexpected gets in. */
const str = (v, n = 10000) => typeof v === 'string' ? v.slice(0, n) : '';
const names = v => { const known = new Map(); for (const e of entries.values()) for (const n of e.who || []) known.set(n.toLowerCase(), n); const out = [];
  for (let n of (Array.isArray(v) ? v : String(v || '').split(/,|&|\sand\s/i))) { n = str(n, 60).trim().replace(/\s+/g, ' '); if (n && !out.some(x => x.toLowerCase() === n.toLowerCase())) out.push(known.get(n.toLowerCase()) || n); } return out.slice(0, 20); };
const and = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1);
const clean = o => o && okId(o.id) && isDate(o.date) ? {
  id: o.id, kind: ['work', 'sport', 'year', 'thought'].includes(o.kind) ? o.kind : 'life', text: str(o.text, o.kind === 'thought' ? 100000 : 2000), date: o.date, end: isDate(o.end) ? o.end : '',
  note: str(o.note, 100000), star: !!o.star, ...(o.placed ? { placed: true } : {}), ...(o.fav ? { fav: true } : {}), ...(Array.isArray(o.words) && o.words.some(okId) ? { words: [...new Set(o.words.filter(okId))].slice(0, 50) } : {}), cas: !!o.cas, type: str(o.type, 80), role: str(o.role, 200), org: str(o.org, 200), level: str(o.level, 40),
  photos: (Array.isArray(o.photos) ? o.photos : []).filter(okId), made: +o.made || 0, updated: +o.updated || 0, deleted: !!o.deleted,
  who: names(Array.isArray(o.who) ? o.who : []), later: (Array.isArray(o.later) ? o.later : []).filter(l => l && isDate(l.at) && str(l.text)).slice(0, 50).map(l => ({ at: l.at, text: str(l.text, 4000) })),
  ...(o.kind === 'thought' ? { by: sayer(o.by) } : {}),
  ...(o.kind === 'year' ? { name: str(o.name, 120), letter: str(o.letter, 20000), five: (Array.isArray(o.five) ? o.five : []).filter(okId).slice(0, 5), done: !!o.done, read: !!o.read } : {}),
  ...(o.kind === 'sport' ? { sport: ACT[o.sport] ? o.sport : 'run', km: num(o.km, 1000), mins: num(o.mins, 6000), ...Object.fromEntries(['floors', 'gf', 'ga'].filter(k => num(o[k], 1e5)).map(k => [k, num(o[k], 1e5)])), ...(o.opp ? { opp: str(o.opp, 80) } : {}) } : {})
} : null;

/* ---------- if the app closes by itself ---------- */
/* An iPhone ends a page without warning when something goes wrong, and starts it again. A short trail of steps, with no
   words or pictures in it, is kept on the phone so the next start can tell, go back to the same place and say what it was doing. */
const VERSION = 19, RETRY = 17, began = Date.now();
const recall = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, jot = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const before = recall('kept-trail'), fell = before?.open === true && Array.isArray(before.lines) ? before : null;
const trail = { v: VERSION, at: new Date().toISOString(), open: !document.hidden, reading: '', tab: 'look', lines: [] };
const step = (what, more) => { trail.lines.push(`${((Date.now() - began) / 1000).toFixed(1)}s ${what}`); trail.lines = trail.lines.slice(-24); Object.assign(trail, more); jot('kept-trail', trail); };
if (!(recall('kept-v') >= RETRY)) { jot('kept-plain'); jot('kept-simple'); } jot('kept-v', VERSION); // a version that changes how posts open gets a fresh try
if (fell) { jot('kept-fell', fell); if (fell.reading && fell.v >= RETRY) jot(fell.tab === 'words' || fell.of === 'thought' ? 'kept-simple' : 'kept-plain', 1); }
let simple = !!recall('kept-simple'); // after a fall while reading in Words, they open on the edit page, which is built quite differently
let noPics = !!recall('kept-plain'); // after a fall in the reader, pictures wait there until asked for
const awake = on => { if (trail.open !== on) step(on ? 'back in front' : 'put away', { open: on }); };
addEventListener('pagehide', () => awake(false)); addEventListener('pageshow', () => awake(!document.hidden)); document.addEventListener('visibilitychange', () => awake(!document.hidden));
addEventListener('error', e => step('error: ' + String(e.message).slice(0, 140))); addEventListener('unhandledrejection', e => step('error: ' + String(e.reason?.message || e.reason).slice(0, 140)));
const fellText = f => [`Kept ${f.v}, started ${f.at}`, `Tab: ${f.tab}${f.reading ? ', reading a post' : ''}`, ...f.lines.map(String), navigator.userAgent].join('\n');
const showFell = () => { const f = recall('kept-fell'); if (!f) return; const d = $('ready'); d.innerHTML = `<h1>What Kept was doing</h1><p class="soft">These steps hold none of your words or pictures. Copy them to pass them on.</p><pre class="log">${esc(fellText(f))}</pre><div class="acts"><button class="go" data-copy>Copy</button><button data-x>Close</button></div>`;
  d.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if ('x' in b.dataset) return d.close(); try { await navigator.clipboard.writeText(fellText(f)); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(d.querySelector('pre')); } }; d.onclose = null; if (!d.open) d.showModal(); };
document.addEventListener('click', e => { if (e.target.closest('[data-fell]')) showFell(); else if (e.target.closest('[data-unfell]')) $('fell').innerHTML = ''; });

/* ---------- photos ---------- */
const urls = new Map();
const photoUrl = async id => {
  if (urls.has(id)) return urls.get(id);
  const p = await get('photos', id); if (!p) return ''; if (urls.has(id)) return urls.get(id);
  const u = URL.createObjectURL(new Blob([p.data], { type: 'image/jpeg' })); urls.set(id, u); return u;
};
const img = (id, alt = '') => `<img data-p="${esc(id)}" alt="${esc(alt)}">`;
/* A phone gives up, and shows a blank page, when too many full pictures are open at once. Pages use a copy
   instead of the full picture: 't' a thumbnail, 'm' one as wide as the page. Copies are made one at a time and kept
   in a cache of their own, which can be emptied at any time. The stored photo is never touched. */
const tiny = (id, alt = '') => `<img data-s="${esc(id)}" alt="${esc(alt)}">`;
const copies = caches.open('kept-copies').catch(() => null), copyKey = (id, size) => `copies/${size}/${encodeURIComponent(id)}`;
const makeCopy = async (id, size) => {
  const p = await get('photos', id); if (!p) return null;
  const u = URL.createObjectURL(new Blob([p.data], { type: 'image/jpeg' })), im = new Image(), c = document.createElement('canvas');
  try { im.src = u; await im.decode(); const W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, size === 't' ? 280 / Math.min(W, H) : 1000 / W);
    c.width = size === 't' ? Math.min(280, W) : Math.round(W * k); c.height = size === 't' ? Math.min(280, H) : Math.round(H * k);
    c.getContext('2d').drawImage(im, (c.width - W * k) / 2, (c.height - H * k) / 2, W * k, H * k);
    return new Blob([await jpeg(c, .8)], { type: 'image/jpeg' });
  } finally { im.removeAttribute('src'); c.width = 0; URL.revokeObjectURL(u); }
};
const jobs = []; let copying = false;
const nextJob = async () => { if (copying) return; copying = true; try { while (jobs.length) { const k = jobs.findIndex(j => j.size === 'm'), j = jobs.splice(Math.max(0, k), 1)[0]; try { const go = j.wanted(); if (go && $('show').open) step(`making a ${j.size === 'm' ? 'page' : 'small'} copy`); j.ok(go ? await makeCopy(j.id, j.size) : undefined); } catch (e) { j.no(e); } } } finally { copying = false; } };
/* The address of a copy, '' when the photo isn't here, or undefined when nobody is waiting for it any more. */
const copyUrl = async (id, size, wanted) => {
  const key = size + ' ' + id; if (urls.has(key)) return urls.get(key);
  const c = await copies; let b = c && await c.match(copyKey(id, size)).then(x => x && x.blob()).catch(() => null);
  if (!b) { try { b = await new Promise((ok, no) => { jobs.push({ id, size, wanted, ok, no }); nextJob(); }); } catch { return photoUrl(id); }
    if (b === undefined) return; if (!b) return ''; c?.put(copyKey(id, size), new Response(b, { headers: { 'content-type': 'image/jpeg' } })).catch(() => {}); }
  if (!urls.has(key)) urls.set(key, URL.createObjectURL(b)); return urls.get(key);
};
const forget = id => copies.then(c => c && Promise.all(['t', 'm'].map(z => c.delete(copyKey(id, z))))).catch(() => {});
const paintTiny = async i => { const u = await copyUrl(i.dataset.s, 't', () => i.isConnected); if (u) i.src = u; else if (u === '') i.remove(); };
/* Lets go of every full picture that nothing on the page shows any more. */
const sweep = () => setTimeout(() => { const used = new Set([...document.images].map(i => i.src)); urls.forEach((u, id) => { if (!used.has(u)) { urls.delete(id); URL.revokeObjectURL(u); } }); });
const paint = root => { root.querySelectorAll('img[data-s]').forEach(paintTiny); paintFull(root); };
const paintFull = root => root.querySelectorAll('img[data-p]').forEach(async i => { const u = await copyUrl(i.dataset.p, 'm', () => i.isConnected); if (u) { i.onload = () => { i.onload = null; step(`picture shown ${i.naturalWidth}x${i.naturalHeight}`); }; i.src = u; } else if (u === '') i.remove(); });
/* On a long page only the pictures near the screen are held in memory. */
const near = new IntersectionObserver(xs => xs.forEach(async ({ target: i, isIntersecting: on }) => {
  if (!i.isConnected) return near.unobserve(i); i.near = on;
  if (on) { const u = await copyUrl(i.dataset.p, 'm', () => i.isConnected && i.near); if (u === '') i.remove(); else if (u && i.near) i.src = u; }
  else if (i.src) { i.removeAttribute('src'); sweep(); }
}), { root: $('main'), rootMargin: '900px 0px' });
const paintNear = root => { root.querySelectorAll('img[data-s]').forEach(paintTiny); root.querySelectorAll('img[data-p]').forEach(i => near.observe(i)); };
/* toBlob may wait seconds for the browser to be idle; this encodes at once, with a breath between pictures. */
const jpeg = async (c, q) => { await new Promise(r => setTimeout(r)); const u = c.toDataURL('image/jpeg', q); if (!u.startsWith('data:image/jpeg')) throw new Error('encode'); return unb64(u.slice(u.indexOf(',') + 1)); };
const readPhoto = async f => {
  const u = URL.createObjectURL(f);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const s = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    const b = await jpeg(c, .84); c.width = 0; return b;
  } finally { URL.revokeObjectURL(u); }
};
const storePhoto = async b => { const id = newId(); await put('photos', { id, data: b.buffer, sent: false }); return id; };
const addPhotos = async files => {
  const ids = []; let bad = 0;
  for (const f of files) try { ids.push(await storePhoto(await readPhoto(f))); } catch { bad++; }
  if (bad) toast(bad === 1 ? 'One photo couldn’t be read' : `${bad} photos couldn’t be read`);
  return ids;
};
const thumbs = ids => ids.map((p, i) => `<div>${tiny(p)}<button type="button" data-rm="${i}" aria-label="Remove photo"></button></div>`).join('');

/* ---------- toast ---------- */
let tt; const toastEl = $('toast');
const toast = (msg, ...acts) => {
  const t = toastEl; t.textContent = msg; clearTimeout(tt);
  const host = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body; host.append(t);
  for (const [name, fn] of acts) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); }
  t.hidden = false; tt = setTimeout(() => t.hidden = true, acts.length ? 7000 : 3500);
};
const oops = () => toast('That couldn’t be saved. Your phone may be out of space.');
document.querySelectorAll('dialog').forEach(d => { d.addEventListener('close', () => { if (d.contains(toastEl)) document.body.append(toastEl); }); });

/* ---------- Add ---------- */
let tab = 'look', landed = null, year = new Date().getFullYear(), when = '', kind = 'life', chosen = false, fresh = [], picked = null, filter = '';
const WORK = /\b(papers?|publi\w+|seminars?|conferences?|workshops?|lectures?|class(es)?|students?|exams?|marking|marked|scripts?|syllabus|committees?|meetings?|college|university|department|semester|research|certificates?|courses?|faculty|webinars?|talks?|reports?|projects?|societ(y|ies)|refere\w+|review\w*|curriculum|notes|promotion|colleagues?|invigilat\w+|naac|swayam|fdp)\b/i;
const press = (sel, attr, v) => document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', b.dataset[attr] === v));
const draft = () => { try { localStorage.setItem('kept-draft', JSON.stringify({ text: $('line').value, who: $('who').value, by: $('by').value, when, kind, chosen, fresh })); } catch {} };
/* The one place where anything is added: a line for Life or Work, or time for an activity. */
const drawAdd = () => {
  const n = new Date(), sport = kind === 'sport'; if (sport && when.length === 7) when += '-01';
  $('dayText').textContent = !when ? 'Today, ' + n.getDate() + ' ' + MON[n.getMonth()].slice(0, 3) : when.length === 7 ? 'Some time in ' + MON[+when.slice(5) - 1] : shortDate(when) + ' ' + when.slice(0, 4);
  $('today').hidden = !when; $('day').max = iso(); $('day').value = when.length === 10 ? when : when ? when + '-01' : iso();
  press('#compose [data-kind]', 'kind', kind); $('compose').className = kind; $('words').hidden = sport; $('log').hidden = !sport;
  const own = kind === 'thought'; $('by').hidden = !own; $('who').hidden = own; $('line').maxLength = own ? 100000 : 2000; $('line').placeholder = own ? 'A quote, or a thought of your own' : 'What’s worth keeping?';
  $('sayers').innerHTML = [...new Set(words().sort(byNew).map(e => sayer(e.by)).filter(Boolean))].slice(0, 60).map(n => `<option value="${esc(n)}">`).join('');
  $('newPhotos').innerHTML = thumbs(fresh); paint($('newPhotos')); $('names').innerHTML = people().slice(0, 40).map(p => `<option value="${esc(p.name)}">`).join('');
};
$('who').oninput = $('by').oninput = () => draft();
/* everyone mentioned, most recent first: never ranked by how often */
const people = () => { const by = new Map(); live().sort(byNew).forEach(e => e.who?.forEach(n => { const k = n.toLowerCase(); if (!by.has(k)) by.set(k, { name: n, es: [] }); by.get(k).es.push(e); })); return [...by.values()]; };
const compose = k => { if (k) { kind = k; chosen = true; } else if (kind === 'sport' || (kind === 'thought' && !$('line').value && !fresh.length)) { kind = 'life'; chosen = false; } drawAdd(); if (kind === 'sport') drawLog(); if (!$('compose').open) $('compose').showModal(); $('compose').scrollTop = 0; if (kind !== 'sport') $('line').focus(); };
$('plus').onclick = () => compose({ sport: 'sport', words: 'thought' }[tab] || '');
$('cShut').onclick = () => $('compose').close();
const row = (e, month) => { const sub = [e.type, e.role, e.org].filter(Boolean).join(', ');
  return `<button class="row" data-open="${esc(e.id)}"><time><b>${D(e) || '–'}</b><span>${month || !D(e) ? MON[M(e)].slice(0, 3) : weekday(e.date)}</span></time><span><strong>${esc(title(e))}</strong><small>${dot(e)}<span>${e.kind === 'thought' ? esc(headOf(e)) : e.kind === 'sport' ? esc((e.text ? ACT[e.sport] + ', ' : '') + sesSub(e)) : NAME[e.kind]}${e.cas ? (sub ? ', ' + esc(sub) : ', CAS') + (e.photos.length ? '' : ' <span class="bad">Proof missing</span>') : ''}${e.star ? '\u00a0★' : ''}</span></small></span>${e.photos[0] ? tiny(e.photos[0]) : '<span></span>'}</button>`; };
const shot = e => `<button class="shot" data-open="${esc(e.id)}">${img(e.photos[0])}<span><small>${dot(e)}${D(e) ? weekday(e.date) + ' ' + shortDate(e.date) : MON[M(e)]}${e.star ? '\u00a0★' : ''}</small><strong>${esc(title(e))}</strong></span></button>`;
$('line').oninput = () => { if (!chosen) { kind = WORK.test($('line').value) ? 'work' : 'life'; press('#compose [data-kind]', 'kind', kind); $('compose').className = kind; } draft(); };
document.querySelectorAll('#compose [data-kind]').forEach(b => b.onclick = () => { kind = b.dataset.kind; chosen = true; drawAdd(); if (kind === 'sport') drawLog(); else $('line').focus(); draft(); });
$('day').onclick = () => { try { $('day').showPicker(); } catch {} };
$('day').onchange = () => { const v = $('day').value; when = !v || v === iso() ? '' : v; drawAdd(); draft(); };
$('today').onclick = () => { when = ''; drawAdd(); draft(); };
$('pics').onchange = async () => { const f = [...$('pics').files]; $('pics').value = ''; fresh.push(...await addPhotos(f)); drawAdd(); draft(); };
$('newPhotos').onclick = e => { const i = e.target.dataset.rm; if (i != null) { fresh.splice(+i, 1); drawAdd(); draft(); } };
let saving = false;
$('keep').onclick = async () => {
  if (kind === 'sport') return $('log').requestSubmit();
  const text = $('line').value.trim(); if (saving) return; if (!text && !fresh.length) { $('line').focus(); return; }
  saving = true;
  const e = clean({ id: newId(), kind, text, ...(kind === 'thought' ? { by: $('by').value } : { who: names($('who').value) }), date: when || iso(), photos: fresh, made: Date.now() });
  try { await saveEntry(e); } catch { saving = false; return oops(); }
  saving = false; $('line').value = $('who').value = $('by').value = ''; fresh = []; chosen = false; kind = 'life'; draft(); $('line').blur(); $('compose').close();
  if (e.kind === 'thought') { $('wFind').value = ''; onlyFav = false; if (tab === 'words') draw(); else go('words'); $('main').scrollTop = 0; }
  else { year = Y(e); month = null; only = ''; picked = landed = e.id; if (tab === 'words') go('look'); else draw(); if (tab === 'look') $('main').scrollTop = 0; }
  toast('Kept', [e.kind === 'thought' ? 'Edit' : 'Add details', () => openEntry(e.id)], ['Undo', async () => {
    try { await saveEntry({ ...entries.get(e.id), deleted: true }); } catch { return oops(); } $('line').value = e.text; $('who').value = e.who.join(', '); $('by').value = e.by || ''; fresh = e.photos; kind = e.kind; chosen = true; draw(); draft(); sync(); compose(e.kind); }]);
  navigator.storage?.persist?.().catch(() => {}); sync();
};

/* ---------- Timeline ---------- */
const inPeriod = e => { const d = e.date.length === 7 ? e.date + '-15' : e.date, f = $('from').value, t = $('to').value; return (!f || (e.end || d) >= f) && (!t || d <= t); };
const casItems = () => live().filter(e => e.cas && inPeriod(e)).sort((a, b) => -byNew(a, b));
/* Starts at the chosen year and carries on back through the earlier ones, adding months as you near the end. */
let spans = [], shownSpans = 0, listed = [], listKey = '';
const moreTimeline = least => { let h = '', n = 0; while (shownSpans < spans.length && (n < 30 || shownSpans < least)) { h += spans[shownSpans].h; n += spans[shownSpans++].n; } const box = document.createElement('div'); box.innerHTML = h; $('list').append(...box.childNodes); paintNear($('list')); };
const drawTimeline = () => {
  const q = $('find').value.trim().toLowerCase(), cas = filter === 'work' && $('casOnly').checked, wide = q || cas;
  $('casBar').hidden = filter !== 'work'; document.querySelectorAll('.casx').forEach(x => x.style.display = cas ? '' : 'none'); press('#filter button', 'f', filter); document.querySelector('#timeline .yr').hidden = !!wide;
  const es = live().filter(e => (wide || Y(e) <= year) && (cas ? e.cas && inPeriod(e) : !filter || e.kind === filter) &&
    (!q || [title(e), e.sport ? ACT[e.sport] : '', e.note, e.type, e.role, e.org, ...(e.who || []), ...(e.later || []).map(l => l.text)].join(' ').toLowerCase().includes(q))).sort(byNew);
  $('casPdf').disabled = $('casCopy').disabled = !casItems().length;
  spans = []; listed = es.map(e => e.id); let was = '', at = year;
  for (const e of es) { const k = e.date.slice(0, 7); if (k !== was) { was = k; const turn = !wide && Y(e) !== at; at = Y(e); spans.push({ n: 0, h: `${turn ? `<p class="yh">${at}</p>` : ''}<h2>${MON[M(e)]}${wide ? ' ' + at : ''}</h2><div class="group">` }); } const m = spans.at(-1); m.n++; m.h += e.photos[0] && !cas ? shot(e) : row(e); }
  spans.forEach(m => m.h += '</div>');
  const key = [q, cas, filter, wide || year].join('|'), least = key === listKey ? shownSpans : 0; listKey = key; shownSpans = 0; // after an edit the page keeps its length, so the place isn't lost
  $('list').innerHTML = es.length ? '' : `<div class="none"><b>${q ? 'No matches' : cas ? 'No CAS entries here' : `Nothing from ${year} or before`}</b>${q ? 'Try another word.' : cas ? 'Open a Work entry and switch on CAS to collect it here with its certificate.' : 'Entries you keep will appear here by month.'}</div>`;
  moreTimeline(least);
};
$('main').addEventListener('scroll', () => { const m = $('main'); if (tab === 'timeline' && shownSpans < spans.length && m.scrollHeight - m.scrollTop - m.clientHeight < 1600) moreTimeline(0); }, { passive: true });
$('find').oninput = drawTimeline; $('from').onchange = $('to').onchange = $('casOnly').onchange = drawTimeline;
$('filter').onclick = e => { const f = e.target.dataset.f; if (f != null) { filter = f; drawTimeline(); } };
$('casCopy').onclick = async () => {
  const s = casItems().map((e, i) => `${i + 1}. ${title(e)}\n   ${[span(e), e.type, e.role, e.org, e.level].filter(Boolean).join('; ')}`).join('\n');
  try { await navigator.clipboard.writeText(s); toast('Copied'); } catch { toast('Copying didn’t work'); }
};

/* ---------- Look back ---------- */
const daysAgo = s => { const d = new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8) || 15), n = new Date(); return Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - d) / 864e5); };
const since = s => { const d = daysAgo(s), n = new Date(), m = (n.getFullYear() - +s.slice(0, 4)) * 12 + n.getMonth() - (+s.slice(5, 7) - 1) - (+s.slice(8) > n.getDate() ? 1 : 0), many = (x, u) => (x === 1 ? 'a ' : x + ' ') + u + (x === 1 ? '' : 's') + ' ago';
  return d < 0 ? '' : d === 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? d + ' days ago' : m < 1 ? Math.round(d / 7) + ' weeks ago' : m < 12 ? many(m, 'month') : many(Math.floor(m / 12), 'year'); };
const chance = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return ((h >>> 0) % 1e6 + 1) / 1e6; };
/* Starred, pictured and written-up entries come round more often. */
const weight = e => 1 + (five(Y(e)).has(e.id) ? 2 : 0) + (e.star ? 2 : 0) + (e.photos.length ? 1 : 0) + (e.note ? 1 : 0);
const draws = (xs, seed, n) => xs.map(e => [chance(seed + e.id) ** (1 / weight(e)), e]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
/* The box at the top of Look back: a new random pick each time the page is opened. Three times in four a quote or a thought,
   otherwise an older entry, and nothing comes round again until many others have had a turn. */
let shown = '', turned = (recall('kept-looked') || []).filter(okId);
/* Two times in five a favourite, when there are any. The half of a pool seen most recently waits its turn. */
const drawOne = (pool, seen, now) => { const from = xs => { const ids = new Set(xs.map(e => e.id)), wait = new Set(seen.filter(i => ids.has(i)).slice(0, Math.min(40, Math.floor(xs.length / 2)))); return draws(xs.filter(e => !wait.has(e.id) && e.id !== now), Math.random() + 'l', 1)[0]; };
  const favs = pool.filter(e => e.fav); return (favs.length && Math.random() < .4 && from(favs)) || from(pool) || pool[0] || null; };
const older = xs => xs.filter(e => daysAgo(e.date) > 6);
const repick = () => { const ws = older(words()), ms = older(live()), e = drawOne(ws.length && (!ms.length || Math.random() < .75) ? ws : ms, turned, shown); shown = e?.id || '';
  if (shown) { turned = [shown, ...turned.filter(i => i !== shown)].slice(0, 120); jot('kept-looked', turned); } };
/* A year keeps its own page: a name, five defining moments, and a letter to open the next December. */
const yid = y => 'year-' + y, yearDoc = y => { const d = entries.get(yid(y)); return d && !d.deleted ? d : null; };
const five = y => new Set((yearDoc(y)?.five || []).filter(id => entries.get(id) && !entries.get(id).deleted && entries.get(id).kind !== 'thought'));
const fiveOf = y => [...five(y)].map(id => entries.get(id)).sort((a, b) => -byNew(a, b));
const saveYear = async (y, patch) => { const was = entries.get(yid(y)), next = clean({ made: Date.now(), ...was, ...patch, deleted: false, id: yid(y), kind: 'year', date: y + '-12-31' }); if (was?.sha) next.sha = was.sha; await saveEntry(next); };
const inWindow = y => iso() >= y + '-12-10' && iso() <= y + 1 + '-01-31', opened = y => iso() >= y + 1 + '-12-01';
/* How much room a moment takes: one of the five stands three tall, a highlight two. */
const size = (e, f) => f.has(e.id) ? 3 : e.star ? 2 : 1;
const stackOf = (b, f, two) => { let n = 0, half = false; for (const e of b) { const u = size(e, f); if (two && u === 1) { if (!half) n++; half = !half; } else { n += u; half = false; } } return n; };
let fall = true, month = null, only = '';
const TONE = { sport: ['#86D9A8', '#70CB96', '#9AE3B8'], life: ['#FF9674', '#F98560', '#FFA98C'], work: ['#78C2F7', '#5FB2EE', '#93D0FB'] };
const drawLook = () => {
  const now = new Date(), es = live().filter(e => Y(e) === year).sort((a, b) => -byNew(a, b)), by = MON.map((_, m) => es.filter(e => M(e) === m));
  const n = es.length, sp = es.some(e => e.kind === 'sport'), doc = yearDoc(year), f = five(year);
  if (only === 'sport' && !sp) only = '';
  const key = (k, t) => `<button class="${k}" data-only="${k}" aria-pressed="${only === k}"><i class="dot ${k}"></i>${t}</button>`;
  $('hero').innerHTML = n ? `<p class="name">${esc(doc?.name || 'Your ' + year)}</p><div class="key">${key('life', 'Life')}${key('work', 'Work')}${sp ? key('sport', 'Activity') : ''}</div>` : `<p class="start">What will you remember from ${year}?</p><p class="soft">Tap a month below, or the plus button, and keep the first thing that comes to mind.</p>`;
  if (month != null && !by[month].length) month = null;
  const mail = yearDoc(now.getFullYear() - 1), back = entries.get(shown), pick = back && !back.deleted ? back : null, word = pick?.kind === 'thought' ? pick : null, today = word ? null : pick;
  $('memo').innerHTML = mail?.letter && !mail.read && opened(mail && now.getFullYear() - 1) ? `<button class="memo glass" data-letter="${now.getFullYear() - 1}"><i class="seal">${ic('mail')}</i><span><small>From you, a year ago</small><strong>Your letter is ready to open</strong></span>${ic('right')}</button>`
    : word ? `<button class="memo glass thought" data-word="${esc(word.id)}"><i>${ic('quote')}</i><span><small>${esc(headOf(word))}</small><strong>${esc(title(word))}</strong></span>${ic('right')}</button>`
    : today ? `<button class="memo glass ${today.kind}" data-open="${esc(today.id)}">${today.photos[0] ? tiny(today.photos[0]) : '<i></i>'}<span><small>Remember this? ${cap(since(today.date))}</small><strong>${esc(title(today))}</strong>${saidWith(today)[0] ? `<q>${esc(gist(saidWith(today)[0]))}</q>` : ''}</span>${ic('right')}</button>` : ''; paint($('memo'));
  if (!es.some(e => e.id === picked)) picked = null;
  // Tiles are as large as the fullest month allows. A very full year goes two abreast.
  const room = Math.min(360, Math.max(210, innerHeight * .34)), two = Math.max(...by.map(b => stackOf(b, f))) > 17, rows = Math.max(1, ...by.map(b => stackOf(b, f, two))), gap = two ? 2 : 3;
  const h = Math.max(2, Math.min(two ? 20 : 30, room / rows - gap)), r = Math.min(two ? 5 : 9, h / 2.4);
  const p = $('pile'); p.className = [two ? 'two' : '', only && 'only-' + only, month != null ? 'bymonth' : '', fall ? 'fall' : ''].join(' '); fall = false;
  p.style.setProperty('--h', h + 'px'); p.style.setProperty('--r', r + 'px'); p.style.setProperty('--g', gap + 'px'); p.style.setProperty('--tall', Math.max(110, rows * (h + gap)) + 'px');
  p.innerHTML = by.map((b, m) => {
    const later = year === now.getFullYear() && m > now.getMonth(), here = year === now.getFullYear() && m === now.getMonth();
    return `<div class="mo${here ? ' now' : ''}${month === m ? ' on' : ''}"><div class="pl">${b.length ? b.map((e, i) => `<button class="st ${e.kind} u${size(e, f)}${e.id === landed ? ' land' : ''}" data-pick="${esc(e.id)}" aria-pressed="${month == null && e.id === picked}" aria-label="${esc(title(e))}, ${esc(fullDate(e.date))}" style="--u:${size(e, f)};--t:${TONE[e.kind][(i * 2 + m) % 3]};animation-delay:${Math.min(900, m * 28 + i * (two ? 16 : 45))}ms">${e.photos[0] && h * size(e, f) > 15 ? tiny(e.photos[0]) : ''}</button>`).join('') : later ? '' : `<button class="more" data-month="${m}" aria-label="Add something from ${MON[m]}">${ic('add')}</button>`}</div><button class="ml" data-m="${m}" ${b.length ? '' : 'disabled '}aria-label="${MON[m]}, ${b.length} kept" aria-pressed="${month === m}">${MON[m][0]}</button></div>`;
  }).join('');
  if (only === 'sport' && !sp) only = '';
  landed = null; paint(p); drawCard();
  $('lookActs').hidden = !live().length; $('hushed').hidden = !live().length && !words().length; $('replay').hidden = $('pdf').hidden = !n; $('replay').querySelector('span').textContent = 'Replay ' + year;
  const best = r => (r.es.find(e => five(Y(e)).has(e.id)) || r.es.find(e => e.star) || r.es.at(-1));
  const rs = periods(); $('recaps').innerHTML = rs.length ? `<h2>Look back on</h2><div class="shelf covers">${rs.map((r, i) => `<button data-recap="${i}">${r.pic ? img(r.pic) : heap(r.es, 18)}<span><strong>${r.name}</strong><small>${esc(title(best(r)))}</small></span></button>`).join('')}</div>` : ''; paintNear($('recaps'));
  const st = f.size ? fiveOf(year) : es.filter(e => e.star); $('stars').innerHTML = st.length ? `<h2>${f.size ? `The ${f.size === 5 ? 'five' : 'moments'} that made ${year}` : 'Highlights'}</h2><div class="shelf">` + st.map(e => `<button class="${e.kind}" data-open="${esc(e.id)}">${e.photos[0] ? img(e.photos[0]) : dot(e)}<span><strong>${esc(title(e))}</strong><small>${shortDate(e.date)}</small></span></button>`).join('') + '</div>' : ''; paintNear($('stars'));
  const pp = people().slice(0, 10); $('people').innerHTML = pp.length ? `<h2>People</h2><div class="folk">${pp.map((p, i) => `<button data-who="${i}"><span>${esc(p.name)}</span><i aria-hidden="true">${p.es.slice(0, 9).map(e => `<u class="${e.kind}"></u>`).join('')}</i></button>`).join('')}</div>` : '';
  drawClosing(es, doc); drawYears();
};
/* the invitation to close a year, and what comes of it */
const drawClosing = (es, doc) => {
  const now = new Date(), y = now.getMonth() ? now.getFullYear() : now.getFullYear() - 1, due = inWindow(y) && !yearDoc(y)?.done && live().filter(e => Y(e) === y).length > 2; let h = '';
  if (due) h = `<button class="due" data-ritual="${y}"><span><strong>Close your ${y}</strong><small>Choose five moments, write to your next self, and give the year a name.</small></span>${ic('right')}</button>`;
  else if (doc?.letter) h = opened(year) ? `<button class="glass wide" data-letter="${year}">${ic('mail')}Read your letter from ${year}</button>` : `<p class="sealed">${ic('mail')}<span>Your letter opens in December ${year + 1}</span></p>`;
  if (!(due && y === year) && (doc || (year < now.getFullYear() && es.length > 2))) h += `<button class="text" data-ritual="${year}">${doc ? `Change how you closed ${year}` : `Choose what made ${year}`}</button>`;
  $('closing').innerHTML = h;
};
/* every year you have kept, as its own small pile */
const mini = (es, y) => { const f = five(y), by = MON.map((_, m) => es.filter(e => M(e) === m).sort((a, b) => -byNew(a, b))), k = Math.min(9, 92 / Math.max(1, ...by.map(b => stackOf(b, f))) - 1); return `<div class="mini" aria-hidden="true">${by.map(b => `<i>${b.map(e => `<u class="${e.kind} u${size(e, f)}" style="height:${Math.max(1, k * size(e, f))}px"></u>`).join('')}</i>`).join('')}</div>`; };
const drawYears = () => {
  const ys = {}; live().forEach(e => (ys[Y(e)] ??= []).push(e)); const k = Object.keys(ys).map(Number).sort((a, b) => b - a), first = k.at(-1);
  $('yearsBox').innerHTML = k.length ? `<h2>Your years</h2><div class="years">${k.map(y => `<button data-year="${y}" aria-current="${y === year}">${mini(ys[y], y)}<strong>${y}</strong><small>${esc(yearDoc(y)?.name || '')}</small></button>`).join('')}<button class="ghost" data-year="${first - 1}">${ic('add')}<strong>${first - 1}</strong><small>Add what you remember</small></button></div>` : '';
};
$('closing').onclick = e => { const b = e.target.closest('[data-ritual]'); if (b) ritual(+b.dataset.ritual); };
$('people').onclick = e => { const b = e.target.closest('[data-who]'), p = b && people()[+b.dataset.who]; if (p) { const es = [...p.es].sort((a, b) => -byNew(a, b)); reel([cover('With ' + p.name, es), ...es.map(leaf)]); } };
document.addEventListener('click', e => { const b = e.target.closest('[data-letter]'); if (b) readLetter(+b.dataset.letter); });
const drawCard = () => {
  if (month != null) {
    const b = live().filter(e => Y(e) === year && M(e) === month && (!only || e.kind === only)).sort((a, b) => -byNew(a, b));
    $('card').innerHTML = `<h2>${MON[month]}</h2><div class="group">${b.map(e => row(e)).join('')}</div>`;
  } else {
    const e = entries.get(picked);
    $('card').innerHTML = e ? `<button class="card" data-open="${esc(e.id)}"><div><small>${dot(e)}${esc(span(e))}</small><strong>${esc(title(e))}</strong></div>${e.photos[0] ? tiny(e.photos[0]) : ic('right')}</button>` : '';
  }
  paint($('card'));
};
const pick = id => {
  if (month == null && picked === id) return; const had = month != null; month = null; picked = id;
  if (had) { $('pile').classList.remove('bymonth'); document.querySelectorAll('.mo.on').forEach(m => m.classList.remove('on')); document.querySelectorAll('.ml').forEach(b => b.setAttribute('aria-pressed', 'false')); }
  document.querySelectorAll('.st').forEach(s => s.setAttribute('aria-pressed', s.dataset.pick === id)); drawCard();
};
$('hero').onclick = e => { const b = e.target.closest('[data-only]'); if (b) { only = only === b.dataset.only ? '' : b.dataset.only; const f = entries.get(picked); if (only && f?.kind !== only) picked = null; drawLook(); } };

/* Slide a finger across the pile and each entry shows as you pass over it. */
let from = null, slid = false;
const nearest = (x, y) => {
  const cols = [...document.querySelectorAll('.mo')], c = cols.find(c => { const r = c.getBoundingClientRect(); return x >= r.left - 2 && x <= r.right + 2; }); if (!c) return null;
  let best = null, far = 1e9; c.querySelectorAll(only ? '.st.' + only : '.st').forEach(s => { const r = s.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < far) { far = d; best = s; } }); return best;
};
$('pile').onpointerdown = e => { from = e.target.closest('.st, .pl') && !e.target.closest('.more') ? { x: e.clientX, y: e.clientY } : null; slid = false; };
$('pile').onpointermove = e => {
  if (!from) return; if (!slid) { if (Math.abs(e.clientX - from.x) < 7) return; slid = true; $('pile').classList.add('slide-on'); try { $('pile').setPointerCapture(e.pointerId); } catch {} }
  const s = nearest(e.clientX, e.clientY); if (s) pick(s.dataset.pick);
};
$('pile').onpointerup = $('pile').onpointercancel = () => { from = null; $('pile').classList.remove('slide-on'); setTimeout(() => slid = false, 50); };
$('pile').onclick = e => {
  if (slid) return; const b = e.target.closest('button');
  if (b?.dataset.month) { when = `${year}-${pad(+b.dataset.month + 1)}`; compose(); draft(); }
  else if (b?.dataset.m) { month = month === +b.dataset.m ? null : +b.dataset.m; drawLook(); }
  else { const s = b || nearest(e.clientX, e.clientY); if (s) pick(s.dataset.pick); }
};

/* ---------- looking back, one memory at a time ---------- */
const COLD = [['Last 7 days', 7, 2], ['Last 30 days', 30, 3]];
const periods = () => {
  const all = live(), now = new Date(), out = [];
  for (const [name, d, least] of COLD) { const es = all.filter(e => D(e) && daysAgo(e.date) >= 0 && daysAgo(e.date) < d); if (es.length >= least) out.push({ name, es }); }
  const seen = {}; all.forEach(e => (seen[e.date.slice(0, 7)] ??= []).push(e));
  Object.keys(seen).filter(k => +k.slice(0, 4) === year && seen[k].length > 1).sort().reverse().forEach(k => out.push({ name: MON[+k.slice(5) - 1], es: seen[k] }));
  return out.map(r => { r.es.sort((a, b) => -byNew(a, b)); r.pic = (r.es.find(e => e.star && e.photos[0]) || r.es.find(e => e.photos[0]))?.photos[0]; return r; });
};
const heap = (es, n) => `<div class="heap" aria-hidden="true">${es.slice(0, n).map((e, i) => `<i style="--t:${TONE[e.kind][i % 3]};animation-delay:${200 + i * 28}ms"></i>`).join('')}</div>`;
const page = (cls, body) => ({ html: `<div class="slide say ${cls}">${body}</div>` });
/* Months later an entry can be asked what became of it. Not in the first two months, nor again within half a year. */
const askable = e => daysAgo(e.date) >= 60 && !(e.later?.length && daysAgo(e.later.at(-1).at) < 180);
const question = e => e.kind === 'work' ? 'What did this lead to?' : 'What do you remember most now?';
/* A memory can hold on to the words that belong with it. The memory keeps the list; the words look it up. */
const saidWith = e => (e.words || []).map(i => entries.get(i)).filter(w => w && !w.deleted && w.kind === 'thought');
const keptWith = w => dated().filter(e => e.words?.includes(w.id)).sort((a, b) => -byNew(a, b));
const gist = e => e.kind === 'thought' ? e.text || 'A photo' : title(e);
const ties = e => { const xs = e.kind === 'thought' ? keptWith(e) : saidWith(e); return xs.length ? `<div class="ties" tabindex="0">${xs.map(x => `<button class="tie ${x.kind}" data-tie="${esc(x.id)}">${x.kind === 'thought' ? ic('quote') : dot(x)}<span><b>${esc(gist(x))}</b><small>${x.kind === 'thought' ? esc(headOf(x)) : esc(fullDate(x.date))}</small></span></button>`).join('')}</div>` : ''; };
const tieBtn = e => `<button class="askb" data-link>${ic('link')}${(e.kind === 'thought' ? keptWith(e) : saidWith(e)).length ? e.kind === 'thought' ? 'Change memories' : 'Change words' : e.kind === 'thought' ? 'Connect to a memory' : 'Add words'}</button>`;
const leaf = e => ({ e, html: `<div class="slide ${e.kind}">${e.photos[0] ? img(e.photos[0], title(e)) : ''}<div><small>${dot(e)}${esc(span(e))}</small><strong>${esc(title(e))}</strong>${e.kind === 'sport' && sesSub(e) ? `<p>${esc(sesSub(e))}</p>` : ''}${[e.role, e.org].some(Boolean) ? `<p>${esc([e.role, e.org].filter(Boolean).join(', '))}</p>` : ''}${e.who?.length ? `<p>With ${esc(and(e.who))}</p>` : ''}${e.note || e.later?.length ? `<div class="story" tabindex="0">${e.note ? `<p>${esc(e.note)}</p>` : ''}${(e.later || []).map(l => `<p class="then"><b>${MON[+l.at.slice(5, 7) - 1]} ${l.at.slice(0, 4)}</b>${esc(l.text)}</p>`).join('')}</div>` : ''}<em>${cap(since(e.date))}</em>${e.photos.length > 1 ? `<div class="strip">${e.photos.map((p, i) => `<button data-shot="${esc(p)}" aria-label="Photo ${i + 1}">${tiny(p)}</button>`).join('')}</div>` : ''}${ties(e)}<div class="asks">${askable(e) ? `<button class="askb" data-ask>${question(e)}</button>` : ''}${words().length ? tieBtn(e) : ''}</div></div></div>` });
const wordLeaf = e => ({ e, html: `<div class="slide thought">${e.photos[0] ? img(e.photos[0], headOf(e)) : ''}<div><small>${dot(e)}${esc(fullDate(e.date))}</small><strong>${esc(headOf(e))}</strong><div class="story" tabindex="0"><p>${esc(e.text)}</p></div>${e.photos.length > 1 ? `<div class="strip">${e.photos.map((p, i) => `<button data-shot="${esc(p)}" aria-label="Photo ${i + 1}">${tiny(p)}</button>`).join('')}</div>` : ''}${ties(e)}<div class="asks">${dated().length ? tieBtn(e) : ''}</div></div></div>` });
/* Choosing what belongs together: words for a memory, or memories for a line. */
const connect = (e, then) => {
  const d = $('ties'), forWord = e.kind === 'thought', had = new Set((forWord ? keptWith(e) : saidWith(e)).map(x => x.id)), on = new Set(had), day = x => Math.abs(daysAgo(x.date) - daysAgo(e.date));
  const pool = (forWord ? dated() : words()).sort((a, b) => had.has(b.id) - had.has(a.id) || (day(b) < 4) - (day(a) < 4) || !!b.fav - !!a.fav || byNew(a, b));
  d.innerHTML = `<div class="chead"><button class="glass rnd" data-x aria-label="Close">${ic('x')}</button><button class="go" data-done>Done</button></div><p class="big">${forWord ? 'Which memories does this belong with?' : 'Which words belong with this?'}</p><p class="soft">${esc(gist(e).split('\n')[0].slice(0, 90))}</p>
    <div class="find"><svg><use href="#i-find"/></svg><input type="search" id="tFind" placeholder="${forWord ? 'Search memories' : 'Search words or names'}" aria-label="Search"></div><div class="tlist" id="tList"></div>`;
  const list = () => { const q = $('tFind').value.trim().toLowerCase(), xs = pool.filter(x => !q || (gist(x) + ' ' + (forWord ? x.note + ' ' + (x.who || []).join(' ') : headOf(x))).toLowerCase().includes(q));
    $('tList').innerHTML = xs.slice(0, 60).map(x => `<button data-t="${esc(x.id)}" aria-pressed="${on.has(x.id)}"><span><strong>${esc(gist(x))}</strong><small>${forWord ? dot(x) + esc(fullDate(x.date)) : esc(headOf(x))}</small></span><b>${ic('tick')}</b></button>`).join('') + (xs.length > 60 ? `<p class="note">${xs.length - 60} more. Search to find them.</p>` : xs.length ? '' : '<p class="note">No matches. Try another word.</p>'); };
  list(); $('tFind').oninput = list;
  d.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if ('x' in b.dataset) return d.close();
    if (b.dataset.t) { const i = b.dataset.t; on.has(i) ? on.delete(i) : on.add(i); return b.setAttribute('aria-pressed', on.has(i)); }
    b.disabled = true; try {
      if (!forWord) { const cur = entries.get(e.id), hidden = (cur.words || []).filter(i => !had.has(i)); await saveEntry({ ...cur, words: [...hidden, ...on].filter((x, i, a) => a.indexOf(x) === i).slice(0, 50) }); }
      else for (const i of new Set([...had, ...on])) if (had.has(i) !== on.has(i)) { const m = entries.get(i); await saveEntry({ ...m, words: on.has(i) ? [...(m.words || []), e.id] : m.words.filter(x => x !== e.id) }); }
    } catch { b.disabled = false; return oops(); } d.close(); then(); sync(); };
  d.showModal(); d.scrollTop = 0; step('connecting');
};
const ask = (e, then) => {
  const d = $('ask'); d.className = e.kind; d.innerHTML = `<div class="chead"><button class="glass rnd" data-x aria-label="Close">${ic('x')}</button><button class="go" id="aKeep">Keep</button></div><p class="soft">${esc(title(e))}, ${since(e.date)}</p><label for="aText" class="big">${question(e)}</label><textarea id="aText" rows="5" maxlength="4000" placeholder="A line is enough"></textarea>`;
  d.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if ('x' in b.dataset) return d.close(); const t = $('aText').value.trim(); if (!t) return $('aText').focus(); b.disabled = true;
    const cur = entries.get(e.id); try { await saveEntry({ ...cur, later: [...(cur.later || []), { at: iso(), text: t }] }); } catch { b.disabled = false; return oops(); } d.close(); then(); sync(); };
  d.showModal(); $('aText').focus();
};
const reel = (items, start = 0, other) => {
  const d = $('show'); let at = -1;
  d.innerHTML = `<div class="reel" tabindex="0">${items.map(() => '<div class="slide"></div>').join('')}</div>
    <div class="ticks" aria-hidden="true">${items.length > 1 && items.length <= 60 ? items.map(() => '<i></i>').join('') : ''}</div>
    <div class="over t"><button class="rnd" data-x aria-label="Close">${ic('x')}</button><span>${other ? `<button data-other>${other[0]}</button>` : ''}<button class="rnd" data-card aria-label="Share as a picture">${ic('share')}</button><button class="rnd" data-fav aria-label="Favourite">${ic('heart')}</button><button class="rnd" data-star aria-label="Highlight">${ic('star')}</button><button data-edit>Edit</button></span></div>
    <div class="over b"${items.length < 2 ? ' hidden' : ''}><button class="rnd" data-by="-1" aria-label="Previous">${ic('left')}</button><button class="rnd" data-by="1" aria-label="Next">${ic('right')}</button></div>`;
  const r = d.querySelector('.reel'), q = s => d.querySelector(s), here = () => entries.get(items[at]?.e?.id);
  /* Only the page being read and its neighbours are filled in, however many there are. */
  const fill = k => { const s = r.children[k], t = document.createElement('template'); t.innerHTML = items[k].html; const n = t.content.firstElementChild, pic = n.querySelector(':scope > img[data-p]');
    if (noPics && pic && !items[k].pic) { pic.remove(); n.querySelector('.strip')?.remove(); n.lastElementChild.insertAdjacentHTML('beforeend', `<button class="askb" data-pic>Show the picture</button>`); }
    s.className = n.className; s.replaceChildren(...n.childNodes); s.dataset.on = 1; paint(s); };
  const starred = () => { const e = here(); q('[data-edit]').hidden = !e; q('[data-star]').hidden = !e || e.kind === 'thought'; q('[data-card]').hidden = !(e?.kind === 'thought' && e.text); q('[data-fav]').hidden = e?.kind !== 'thought'; if (e) { q('[data-star]').setAttribute('aria-pressed', e.star); q('[data-fav]').setAttribute('aria-pressed', !!e.fav); } };
  const redo = id => { const e = entries.get(id); items[at].html = (e.kind === 'thought' ? wordLeaf : leaf)(e).html; fill(at); r.children[at].classList.add('seen'); };
  const settle = () => { const i = Math.round(r.scrollLeft / r.clientWidth); q('[data-by="-1"]').disabled = i < 1; q('[data-by="1"]').disabled = i >= items.length - 1; if (i === at) return; at = i;
    d.querySelectorAll('.ticks i').forEach((t, k) => t.classList.toggle('on', k <= i)); if (other) q('[data-other]').hidden = i > 0; r.querySelectorAll('[data-on]').forEach(s => { const k = [...r.children].indexOf(s); if (Math.abs(k - i) > 1) { s.querySelectorAll('img').forEach(x => x.removeAttribute('src')); s.replaceChildren(); s.className = 'slide'; delete s.dataset.on; } }); const e = items[i].e; step(`page ${i + 1} of ${items.length}${e ? `, ${e.kind}, ${count(e.photos.length, 'picture')}${noPics ? ' held back' : ''}, ${(e.text + (e.note || '')).length} letters` : ''}`, { reading: e?.id || 'page', of: e?.kind || '' }); for (const k of [i, i + 1, i - 1]) if (r.children[k] && !r.children[k].dataset.on) fill(k); r.children[i].classList.add('seen'); starred(); sweep(); };
  const move = n => r.scrollTo({ left: (at + n) * r.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  r.onscroll = settle; d.onkeydown = e => { const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n) { e.preventDefault(); move(n); } };
  /* The reader covers the whole screen, so the pictures behind it can wait until it closes. */
  const behind = [...$('main').querySelectorAll('img[data-p]')]; behind.forEach(i => { near.unobserve(i); i.near = false; i.removeAttribute('src'); });
  d.onclose = () => { d.querySelectorAll('img').forEach(x => x.removeAttribute('src')); d.innerHTML = ''; step('reader closed', { reading: '' }); draw(); behind.forEach(i => { if (i.isConnected) near.observe(i); }); sweep(); };
  d.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const e = here();
    if ('x' in b.dataset) d.close(); else if ('other' in b.dataset) other[1](); else if (b.dataset.by) move(+b.dataset.by);
    else if ('edit' in b.dataset) { d.close(); openEntry(e.id); } else if ('pdf' in b.dataset) { d.close(); $('pdf').click(); }
    else if (b.dataset.shot) { const i = r.children[at].querySelector('img[data-p]'), u = await copyUrl(b.dataset.shot, 'm', () => true); if (i && u) i.src = u; sweep(); }
    else if ('pic' in b.dataset) { const k = at; items[k].pic = true; step('asked for the picture'); fill(k); r.children[k].classList.add('seen'); setTimeout(() => { if (d.open && at === k) { noPics = false; jot('kept-plain'); step('picture held for 4s'); } }, 4000); }
    else if ('ask' in b.dataset) ask(e, () => { redo(e.id); toast('Added to this memory'); });
    else if ('link' in b.dataset) connect(e, () => redo(e.id));
    else if (b.dataset.tie) { const x = entries.get(b.dataset.tie); if (x) reel([(x.kind === 'thought' ? wordLeaf : leaf)(x)]); }
    else if ('card' in b.dataset) shareCard(e);
    else if ('fav' in b.dataset) { try { await saveEntry({ ...e, fav: !e.fav }); } catch { return oops(); } starred(); toast(e.fav ? 'No longer a favourite' : 'A favourite. It will come back more often.'); sync(); }
    else if (b.dataset.ritual) { d.close(); ritual(+b.dataset.ritual); }
    else if ('star' in b.dataset) { try { await saveEntry({ ...e, star: !e.star }); } catch { return oops(); } starred(); toast(e.star ? 'No longer a highlight' : 'Added to your highlights'); sync(); } };
  if (!d.open) d.showModal(); step('reader open'); r.scrollLeft = start * r.clientWidth; settle(); r.focus({ preventScroll: true }); step('page filled');
  requestAnimationFrame(() => setTimeout(() => { if (d.open) step('page drawn'); })); setTimeout(() => { if (d.open) step('fine after 1.5s'); }, 1500);
};
/* Tapping anything opens it to be read, with its neighbours a swipe away. */
const openMemory = o => { const id = o.dataset.open, box = o.closest('#list, #stars'), ids = o.closest('#list') ? listed : box ? [...box.querySelectorAll('[data-open]')].map(b => b.dataset.open) : live().filter(e => Y(e) === Y(entries.get(id))).sort((a, b) => -byNew(a, b)).map(e => e.id), xs = ids.map(i => entries.get(i)).filter(Boolean); reel(xs.map(leaf), Math.max(0, xs.findIndex(e => e.id === id))); };
const cover = (name, es, sub = '') => page('cover', `${heap(es, 70)}<div><strong>${esc(name)}</strong>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`);
const list5 = es => `<ul>${es.map(e => `<li>${dot(e)}<span>${esc(title(e))}</span></li>`).join('')}</ul>`;
const recap = r => reel([cover(r.name, r.es), ...r.es.map(leaf)]);
$('recaps').onclick = e => { const b = e.target.closest('[data-recap]'); if (b) recap(periods()[+b.dataset.recap]); };
/* The year as a story: its name, the moments that mattered, and how you closed it. */
const story = few => {
  const y = year, doc = yearDoc(y), f = five(y), es = live().filter(e => Y(e) === y).sort((a, b) => -byNew(a, b)), st = es.filter(e => e.star || f.has(e.id)), short = st.length > 2 && st.length < es.length;
  if (few === undefined) few = short; const items = [cover(doc?.name || 'Your ' + y, es, doc?.name ? String(y) : ''), ...(few && short ? st : es).map(leaf)], ff = fiveOf(y);
  if (ff.length) items.push(page('', `<div><p>What made ${y}</p><strong>${esc(doc.name || 'Your ' + y)}</strong>${list5(ff)}</div>`));
  items.push(page('cover', `${heap(es, 70)}<div><strong>All of this was ${y}.</strong>${doc?.letter && !opened(y) ? `<p>Your letter opens in December ${y + 1}.</p>` : ''}${inWindow(y) && !doc?.done ? `<button class="go" data-ritual="${y}">Close the year</button>` : '<button class="go" data-pdf>Save it as a PDF</button>'}</div>`));
  reel(items, 0, short ? [few ? 'Show everything' : 'Highlights only', () => story(!few)] : null);
};
const readLetter = async y => { const doc = yearDoc(y); if (!doc?.letter) return; reel([page('letter', `<div><small>${y}, to ${y + 1}</small><div class="story" tabindex="0"><p>${esc(doc.letter)}</p></div></div>`), ...(fiveOf(y).length ? [page('', `<div><p>What made ${y}</p><strong>${esc(doc.name || 'Your ' + y)}</strong>${list5(fiveOf(y))}</div>`), ...fiveOf(y).map(leaf)] : [])]); if (!doc.read && opened(y)) { try { await saveYear(y, { read: true }); sync(); } catch {} } };

/* ---------- closing the year ---------- */
const ritual = y => {
  const d = $('ritual'), es = live().filter(e => Y(e) === y).sort((a, b) => (b.star - a.star) || -byNew(a, b)), prev = yearDoc(y - 1), doc = yearDoc(y); let chosen5 = [...five(y)], name = doc?.name || '', letter = doc?.letter || '', open = !letter || inWindow(y) || opened(y), at = 0, dirty = false;
  const steps = [...(prev?.letter && opened(y - 1) ? ['last'] : []), 'five', 'letter', 'name'];
  const read = () => { if ($('rLetter') && $('rLetter').value !== letter) { letter = $('rLetter').value; dirty = true; } const nm = $('rName')?.value.replace(/\s+/g, ' ').trim(); if (nm != null && nm !== name) { name = nm; dirty = true; } };
  const stash = async done => { read(); if (!dirty && !done) return true; dirty = false; try { await saveYear(y, { five: chosen5, name, letter: letter.trim(), ...(done ? { done: true } : {}) }); sync(); return true; } catch { dirty = true; oops(); return false; } };
  const show = () => {
    const s = steps[at], end = at === steps.length - 1;
    d.innerHTML = `<div class="chead"><button class="glass rnd" data-${at ? 'back' : 'x'} aria-label="${at ? 'Back' : 'Close'}">${ic(at ? 'left' : 'x')}</button><span class="steps" aria-label="Step ${at + 1} of ${steps.length}">${steps.map((_, i) => `<i class="${i <= at ? 'on' : ''}"></i>`).join('')}</span><button class="go" data-next>${end ? 'Finish' : 'Next'}</button></div>` + ({
      last: () => `<p class="big">Last December, you wrote this</p><div class="oldletter">${esc(prev.letter)}</div>${fiveOf(y - 1).length ? `<h2>What made ${y - 1}</h2><div class="say5">${list5(fiveOf(y - 1))}</div>` : ''}`,
      five: () => `<p class="big">Which five made your ${y}?</p><p class="soft" id="rCount"></p><div class="choose">${es.map(e => `<button class="${e.kind}" data-five="${esc(e.id)}" aria-pressed="${chosen5.includes(e.id)}">${e.photos[0] ? tiny(e.photos[0]) : '<i></i>'}<span><strong>${esc(title(e))}</strong><small>${shortDate(e.date)}${e.star ? '\u00a0★' : ''}</small></span><b>${ic('tick')}</b></button>`).join('')}</div>`,
      letter: () => `<label class="big" for="rLetter">Write to yourself, a year from now</label><p class="soft">What are you glad about? What do you hope is true by then? It stays closed until December ${y + 1}.</p>${open ? `<textarea id="rLetter" rows="12" maxlength="20000" placeholder="Dear me,">${esc(letter)}</textarea>` : `<p class="sealed">${ic('mail')}<span>Sealed until December ${y + 1}</span></p><button class="text" data-unseal>Open it early</button>`}`,
      name: () => `<label class="big" for="rName">Give ${y} a name</label><p class="soft">It takes the place of “Your ${y}” above the pile.</p><textarea id="rName" rows="3" maxlength="120" placeholder="The year I…">${esc(name)}</textarea>`
    })[s](); d.scrollTop = 0; count(); paint(d);
  };
  const count = () => { if ($('rCount')) $('rCount').textContent = chosen5.length ? `${chosen5.length} of 5 chosen` : 'Not the most impressive ones. The ones you’d miss.'; };
  d.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) d.close(); else if ('back' in b.dataset) { if (await stash()) { at--; show(); } }
    else if ('unseal' in b.dataset) { open = true; show(); }
    else if (b.dataset.five) { const id = b.dataset.five, i = chosen5.indexOf(id); if (i >= 0) chosen5.splice(i, 1); else if (chosen5.length < 5) chosen5.push(id); else return toast('Five are chosen. Tap one to let it go first.'); dirty = true; b.setAttribute('aria-pressed', i < 0); count(); }
    else if ('next' in b.dataset) { const end = at === steps.length - 1; b.disabled = true; const ok = await stash(end); b.disabled = false; if (!ok) return; if (!end) { at++; show(); } else { d.close(); year = y; fall = true; go('look'); draw(); if (live().some(e => Y(e) === y)) story(); } } };
  d.onclose = () => { stash().then(() => { d.innerHTML = ''; if (tab === 'look' && !$('show').open) draw(); }); }; d.keep = stash; show(); d.showModal();
};
$('replay').onclick = () => story();
/* For the days when it feels as if nothing gets done. */
let turn = 0;
$('remind').onclick = () => { const xs = live().filter(e => e.id), old = xs.filter(e => daysAgo(e.date) > 6), pool = old.length >= 3 ? old : xs, pickd = draws(pool, iso() + 'r' + turn++, 5); reel(pickd.map(leaf)); };
$('yearsBox').onclick = e => { const b = e.target.closest('[data-year]'); if (b) { year = +b.dataset.year; fall = true; month = picked = null; draw(); $('main').scrollTop = 0; } };

/* ---------- one entry ---------- */
const TYPES = ['Seminar or conference attended', 'Talk or paper presented', 'Course or training', 'Programme organised', 'Committee work', 'Society membership', 'Publication', 'Resource person', 'Other'];
const LEVELS = ['College', 'University', 'State', 'Regional', 'National', 'International'];
const opts = (xs, v) => ['', ...xs, ...(v && !xs.includes(v) ? [v] : [])].map(x => `<option value="${esc(x)}"${x === v ? ' selected' : ''}>${esc(x || 'Choose')}</option>`).join('');
const openEntry = id => {
  const e = entries.get(id); if (!e) return; if (e.kind === 'sport') return openSession(e); if (e.kind === 'thought') return openWord(e); const d = $('entry'); let ph = [...e.photos], k = e.kind;
  d.innerHTML = `<form><div class="bar" style="margin-bottom:-8px"><button type="button" data-x>Cancel</button><b>Entry</b><button>Save</button></div>
  <label for="eText" class="hide">What happened</label><textarea id="eText" rows="2" maxlength="2000" placeholder="What happened">${esc(e.text)}</textarea>
  <div class="seg" role="group" aria-label="Section"><button type="button" data-k="life">Life</button><button type="button" data-k="work">Work</button><button type="button" data-k="thought">Words</button></div>
  <div class="thumbs" id="ePh"></div><label class="addp" for="ePics">${ic('photo')}<span id="ePicText"></span></label><input type="file" id="ePics" accept="image/*" multiple class="hide">
  <div class="cells"><label for="eDate">Date<input type="date" id="eDate" required value="${e.date.length === 7 ? e.date + '-01' : e.date}"></label><label for="eEnd">Until<input type="date" id="eEnd" value="${e.end.length === 10 ? e.end : ''}"></label><label for="eMonth">Month only<input type="checkbox" id="eMonth"${e.date.length === 7 ? ' checked' : ''}></label></div>
  <div class="cells"><label for="eStar">Highlight of the year<input type="checkbox" id="eStar"${e.star ? ' checked' : ''}></label><label for="eCas" id="casTick">Counts for CAS<input type="checkbox" id="eCas"${e.cas ? ' checked' : ''}></label></div>
  <div class="cells" id="casBox"><label for="eType">Type<select id="eType">${opts(TYPES, e.type)}</select></label><label for="eRole">Your role<input id="eRole" maxlength="200" placeholder="Speaker, member…" value="${esc(e.role)}"></label><label for="eOrg">Organiser<input id="eOrg" maxlength="200" placeholder="Name or place" value="${esc(e.org)}"></label><label for="eLevel">Level<select id="eLevel">${opts(LEVELS, e.level)}</select></label></div>
  <div class="cells"><label for="eWho">People<input id="eWho" maxlength="300" autocapitalize="words" list="names" placeholder="Who was part of it?" value="${esc((e.who || []).join(', '))}"></label></div>
  <label for="eNote" class="hide">More to remember</label><textarea id="eNote" rows="3" maxlength="100000" placeholder="Why it mattered">${esc(e.note)}</textarea>
  ${(e.later || []).map((l, i) => `<label for="eL${i}" class="laterl">Looking back, ${fullDate(l.at)}<textarea id="eL${i}" data-l="${i}" rows="2" maxlength="4000">${esc(l.text)}</textarea></label>`).join('')}
  <button type="button" id="eDel">Delete entry</button></form>`;
  const shape = () => { d.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); $('casTick').style.display = k === 'work' ? '' : 'none'; const c = k === 'work' && $('eCas').checked; $('casBox').hidden = !c; $('ePicText').textContent = c && !ph.length ? 'Photograph the certificate' : 'Add photos'; $('ePh').innerHTML = thumbs(ph); paint($('ePh')); };
  shape(); $('eCas').onchange = shape;
  $('ePics').onchange = async () => { const f = [...$('ePics').files]; $('ePics').value = ''; ph.push(...await addPhotos(f)); shape(); };
  d.onclick = async ev => {
    const b = ev.target; if ('x' in b.dataset) d.close(); else if (b.dataset.k) { k = b.dataset.k; shape(); } else if (b.dataset.rm != null) { ph.splice(+b.dataset.rm, 1); shape(); }
    else if (b.id === 'eDel') { try { await saveEntry({ ...e, deleted: true }); } catch { return oops(); } d.close(); draw(); sync(); toast('Deleted', ['Undo', async () => { try { await saveEntry({ ...entries.get(id), deleted: false }); } catch { return oops(); } draw(); sync(); }]); }
  };
  d.querySelector('form').onsubmit = async ev => {
    ev.preventDefault(); const dt = $('eDate').value, only = $('eMonth').checked; let end = $('eEnd').value;
    if (!isDate(dt)) return; if (end && (only || end <= dt)) { if (end < dt && !only) return toast('The end date is before the start'); end = ''; }
    const old = { ...entries.get(id) }, turn = k === 'thought' ? toWord : x => x;
    try { await saveEntry(turn({ ...entries.get(id), kind: k, text: $('eText').value.trim(), date: only ? dt.slice(0, 7) : dt, end, star: $('eStar').checked, cas: k === 'work' && $('eCas').checked, type: $('eType').value, role: $('eRole').value.trim(), org: $('eOrg').value.trim(), level: $('eLevel').value, note: $('eNote').value.trim(), photos: ph, who: names($('eWho').value), later: (e.later || []).map((l, i) => ({ at: l.at, text: $('eL' + i).value.trim() })).filter(l => l.text) })); } catch { return oops(); }
    d.close(); draw(); sync(); if (k === 'thought') moved([old], k);
  };
  d.showModal(); d.scrollTop = 0;
};

/* ---------- quotes and thoughts ---------- */
/* One to come back to at the top, a different one each time the page is opened. */
let featured = '', lately = [];
const feature = () => { const ws = words(), old = older(ws), e = ws.length > 1 ? drawOne(old.length > 1 ? old : ws, lately, featured) : null; featured = e?.id || ''; if (featured) { lately = [featured, ...lately.filter(i => i !== featured)].slice(0, 80); jot('kept-featured', lately); } };
try { lately = JSON.parse(localStorage.getItem('kept-featured') || '[]').filter(okId); } catch {}
/* Moving between Words and the years. A memory is a line with its full text kept inside; Words holds the text whole. */
const toMemory = (e, kind) => { const text = [e.text, e.by && '— ' + e.by].filter(Boolean).join('\n'), line = lineOf(e.text), first = e.text.split('\n').find(x => x.trim()) || ''; return { ...e, kind, text: line, note: line === first.trim() ? text.slice(text.indexOf(first) + first.length).trim() : text, by: '', placed: true }; };
const toWord = e => { const flat = x => x.replace(/\s+/g, ' ').trim(), t = e.text.replace(/…$/, ''), full = !e.note ? e.text : flat(e.note).startsWith(flat(t)) ? e.note : [e.text, e.note].filter(Boolean).join('\n\n'), [said, by] = saidBy(full); return { ...e, kind: 'thought', text: by ? said : full, by: sayer(by), note: '', placed: true }; };
const moved = (was, kind) => { const n = was.length; toast(`${n === 1 ? 'Moved' : n + ' moved'} to ${NAME[kind]}`, ['Undo', async () => { try { for (const o of was) { const cur = entries.get(o.id); await saveEntry({ ...o, sha: cur.sha, updated: cur.updated, dirty: true }); } } catch { return oops(); } draw(); sync(); }]); };
let tapping = false, picking = null; // the ids ticked while choosing several
const drawPicking = () => { document.body.classList.toggle('picking', !!picking); $('wBar').hidden = !picking; $('wSelect').textContent = picking ? 'Cancel' : 'Select'; if (!picking) return; const n = picking.size; $('wCount').textContent = n ? `Move ${n} to` : 'Tap the ones to move'; $('wBar').querySelectorAll('[data-move]').forEach(b => b.disabled = !n); document.querySelectorAll('#wList [data-word]').forEach(b => b.setAttribute('aria-pressed', picking.has(b.dataset.word))); };
const stopPicking = () => { picking = null; drawWords(); };
$('wSelect').onclick = () => { picking = picking ? null : new Set(); drawWords(); };
$('wBar').onclick = async ev => { const b = ev.target.closest('button'); if (!b || !picking) return; if ('all' in b.dataset) { const ids = [...document.querySelectorAll('#wList [data-word]')].map(x => x.dataset.word), every = ids.every(i => picking.has(i)); ids.forEach(i => every ? picking.delete(i) : picking.add(i)); return drawPicking(); }
  const kind = b.dataset.move, was = [...picking].map(i => entries.get(i)).filter(e => e && !e.deleted); if (!was.length) return; $('wBar').querySelectorAll('button').forEach(x => x.disabled = true); const done = [];
  try { for (const e of was) { const old = { ...e }; await saveEntry(toMemory(e, kind)); done.push(old); } } catch { oops(); } $('wBar').querySelectorAll('button').forEach(x => x.disabled = false); stopPicking(); if (done.length) moved(done, kind); sync(); };
let onlyFav = false;
const drawWords = () => {
  const q = $('wFind').value.trim().toLowerCase(), every = words(), favs = every.filter(e => e.fav).length, es = every.filter(e => (!onlyFav || e.fav) && (!q || (headOf(e) + ' ' + e.text).toLowerCase().includes(q))).sort(byNew);
  $('wFavs').hidden = !favs && !onlyFav; $('wFavs').innerHTML = `<button data-of="" aria-pressed="${!onlyFav}">All</button><button data-of="1" aria-pressed="${onlyFav}">${ic('heart')}Favourites</button>`;
  $('wTop').hidden = $('wSelect').hidden = !every.length; const f = entries.get(featured); $('wPick').innerHTML = f && f.kind === 'thought' && !f.deleted && !q && !picking && !onlyFav ? `<button class="pick" data-word="${esc(f.id)}">${ic('quote')}<strong>${esc(f.text || 'A photo')}</strong><span>${esc(headOf(f))}<small>${esc(cap(since(f.date)))}</small></span></button>` : '';
  const found = findNames(), sure = found.filter(g => g.sure), n = sure.reduce((t, g) => t + g.es.length, 0), labels = sure.some(g => g.mode === 'label'), heads = sure.some(g => g.mode === 'name'), said = sure.slice(0, 3).map(g => g.name);
  $('wNames').innerHTML = n && !q && !picking && !onlyFav ? `<button class="due" data-names><span><strong>${count(n, 'entry', 'entries')} ${n === 1 ? 'starts' : 'start'} with a ${labels && heads ? 'name or a label' : labels ? 'label' : 'heading'}</strong><small>${esc(sure.length > 3 ? said.join(', ') + ' and more' : and(said))}. Look them over and tidy them in one go.</small></span>${ic('right')}</button>` : '';
  $('wEnd').innerHTML = q || picking || onlyFav ? '' : (found.length && !n ? '<button class="text" data-names>Look over the first lines</button>' : '') + (lastNames ? '<button class="text" data-unname>Undo the last tidy-up</button>' : '');
  $('wList').innerHTML = es.length ? es.map(e => `<button class="word" data-word="${esc(e.id)}"><h2>${esc(headOf(e))}${e.fav ? ic('heart') : ''}</h2>${e.text ? `<p>${esc(e.text)}</p>` : ''}${e.photos[0] ? img(e.photos[0]) : ''}<small>${esc(fullDate(e.date))}</small><b class="tk">${ic('tick')}</b></button>`).join('')
    : every.length ? onlyFav && !q ? '<div class="none"><b>No favourites yet</b>Open a quote or a thought and tap the heart.</div>' : '<div class="none"><b>No matches</b>Try another word.</div>'
    : '<p class="start">Words worth coming back to</p><p class="soft">Keep a quote or a thought of your own with the plus button. A quote is headed by whoever said it. Your own go under Thoughts.</p><button class="glass" data-journal>Bring in from Apple Journal</button>';
  paintNear($('wList')); drawPicking();
};
$('wFind').oninput = drawWords;
$('wFavs').onclick = ev => { const b = ev.target.closest('button'); if (b) { onlyFav = !!b.dataset.of; drawWords(); } };
document.addEventListener('click', ev => { const b = ev.target.closest('[data-word]'); if (!b) return; const id = b.dataset.word; if (picking) { picking.has(id) ? picking.delete(id) : picking.add(id); return drawPicking(); } if (tapping) return;
  /* An iPhone closed the app when a post was opened straight from a tap on its picture, so the tap is allowed to finish first.
     Only the nearest pages are handed to the reader, as the whole of Words can be hundreds. */
  tapping = true; step(`tapped ${ev.target.tagName} in ${b.className}`); document.activeElement?.blur?.();
  setTimeout(() => { tapping = false; if (document.querySelector('dialog[open]')) return; const e = entries.get(id); if (!e) return; if (simple) { step('edit page instead', { reading: id }); return openWord(e); }
    const ids = b.isConnected && b.closest('#wList') ? [...$('wList').querySelectorAll('[data-word]')].map(x => x.dataset.word) : words().sort(byNew).map(e => e.id), at = Math.max(0, ids.indexOf(id)), from = Math.max(0, at - 20);
    reel(ids.slice(from, at + 21).map(i => wordLeaf(entries.get(i))), at - from); }, 80); });
const openWord = e => {
  const id = e.id, d = $('entry'); let ph = [...e.photos], k = 'thought';
  d.innerHTML = `<form autocomplete="off"><div class="bar" style="margin-bottom:-8px"><button type="button" data-x>Cancel</button><b>Edit</b><button>Save</button></div>
  <div class="seg" role="group" aria-label="Section"><button type="button" data-k="life" aria-pressed="false">Life</button><button type="button" data-k="work" aria-pressed="false">Work</button><button type="button" data-k="thought" aria-pressed="true">Words</button></div>
  <label for="wText" class="hide">Quote or thought</label><textarea id="wText" rows="8" maxlength="100000" placeholder="A quote, or a thought of your own">${esc(e.text)}</textarea>
  <div class="cells"><label for="wBy">Who said it<input id="wBy" maxlength="200" autocapitalize="words" list="sayers" placeholder="Empty if it’s yours" value="${esc(e.by)}"></label><label for="wDate">Date<input type="date" id="wDate" required value="${e.date.length === 7 ? e.date + '-01' : e.date}"></label><label for="wFav">Favourite<input type="checkbox" id="wFav"${e.fav ? ' checked' : ''}></label></div>
  <div class="thumbs" id="wPh"></div><label class="addp" for="wPics">${ic('photo')}Add photos</label><input type="file" id="wPics" accept="image/*" multiple class="hide">
  <button type="button" id="wDel" class="text bad">Delete</button></form>`;
  const pics = () => { $('wPh').innerHTML = thumbs(ph); paint($('wPh')); }; pics();
  $('wPics').onchange = async () => { const f = [...$('wPics').files]; $('wPics').value = ''; ph.push(...await addPhotos(f)); pics(); };
  d.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) d.close(); else if (b.dataset.k) { k = b.dataset.k; d.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-pressed', x === b)); } else if (b.dataset.rm != null) { ph.splice(+b.dataset.rm, 1); pics(); }
    else if (b.id === 'wDel') { const mark = async del => { try { await saveEntry({ ...entries.get(id), deleted: del }); } catch { return oops(); } draw(); sync(); }; d.close(); await mark(true); toast('Deleted', ['Undo', () => mark(false)]); } };
  d.querySelector('form').onsubmit = async ev => {
    ev.preventDefault(); const text = $('wText').value.trim(), dt = $('wDate').value; if (!text && !ph.length) return toast('There’s nothing here to keep'); if (!isDate(dt)) return;
    const date = e.date.length === 7 && dt === e.date + '-01' ? e.date : dt; // a month without a day stays that way unless changed
    const old = { ...entries.get(id) }, next = { ...old, text, by: sayer($('wBy').value), date, photos: ph, fav: $('wFav').checked };
    try { await saveEntry(k === 'thought' ? next : toMemory(next, k)); } catch { return oops(); } d.close(); draw(); sync(); if (k !== 'thought') moved([old], k);
  };
  d.onclose = () => step('edit page closed', { reading: '' }); d.showModal(); d.scrollTop = 0; step('edit page open');
};

/* ---------- Activity ---------- */
const S = { sport: 'run' }; let sMore = false;
const times = n => `${n} ${n === 1 ? 'time' : 'times'}`, sum = (xs, k) => xs.reduce((t, e) => t + (e[k] || 0), 0);
const split = ss => Object.keys(ACT).map(k => [k, ss.filter(e => e.sport === k)]).filter(x => x[1].length).sort((a, b) => sum(b[1], 'mins') - sum(a[1], 'mins'));
const choose = on => Object.entries({ ...ACT, walk: 'Walk/hike' }).map(([k, t]) => `<button type="button" data-act="${k}" aria-pressed="${k === on}">${t}</button>`).join('');
const box = (id, v, unit, label, dec) => `<label for="${id}"><input id="${id}" inputmode="${dec ? 'decimal' : 'numeric'}" autocomplete="off" aria-label="${label}" placeholder="0" maxlength="${dec ? 6 : 3}" value="${v || ''}"><small>${unit}</small></label>`;
/* The same boxes serve the quick log and the edit sheet; p keeps their ids apart. */
const fields = (p, o) => `<div class="nums"><div class="num"><span>Duration</span><div>${box(p + 'h', Math.floor((o.mins || 0) / 60), 'h', 'Hours')}${box(p + 'm', Math.round((o.mins || 0) % 60), 'min', 'Minutes')}</div></div>${FAR[o.sport] ? `<div class="num far"><span>Distance</span><div>${box(p + 'km', o.km, 'km', 'Kilometres', true)}</div></div>` : ''}</div>`;
const readFields = p => ({ mins: num($(p + 'h').value, 99) * 60 + num($(p + 'm').value, 999), km: num($(p + 'km')?.value, 1000) });
const drawLog = () => {
  const lastOne = sessions().filter(e => e.sport === S.sport).sort(byNew)[0];
  $('sType').innerHTML = choose(S.sport); $('nums').innerHTML = fields('l', lastOne || { sport: S.sport });
  $('sHint').textContent = lastOne && (lastOne.mins || lastOne.km) ? 'Filled in from last time' : '';
};
$('log').onclick = e => { const b = e.target.closest('[data-act]'); if (b) { S.sport = b.dataset.act; drawLog(); } };
$('log').oninput = () => { $('sHint').textContent = ''; };
document.addEventListener('focusin', e => { if (e.target.closest('.num')) e.target.select(); });
let logging = false;
$('log').onsubmit = async ev => {
  ev.preventDefault(); if (logging) return; const o = readFields('l'); if (!o.mins) { toast('Add how long it took'); $('lm').focus(); return; }
  logging = true; const e = clean({ ...o, sport: S.sport, id: newId(), kind: 'sport', date: when || iso(), made: Date.now() });
  try { await saveEntry(e); } catch { logging = false; return oops(); }
  logging = false; document.activeElement?.blur(); when = ''; kind = 'life'; chosen = false; draft(); $('compose').close(); year = Y(e); if (tab === 'sport') draw(); else go('sport');
  toast(mins(e.mins) + ' kept', ['Add details', () => openSession(entries.get(e.id))], ['Undo', async () => { try { await saveEntry({ ...entries.get(e.id), deleted: true }); } catch { return oops(); } draw(); sync(); }]);
  navigator.storage?.persist?.().catch(() => {}); sync();
};
/* how long, how far and how often for each activity */
const trio = ss => split(ss).map(([k, xs]) => `<div><small><i class="dot a-${k}"></i>${ACT[k].replace(' or ', '/')}</small><b>${mins(sum(xs, 'mins')).replace(' min', ' m')}</b><span>${sum(xs, 'km') ? big(sum(xs, 'km')) + ' km' : times(xs.length)}</span></div>`).join('');
const drawSport = () => {
  const ss = sessions().filter(e => Y(e) === year).sort(byNew), show = sMore ? ss : ss.slice(0, 15);
  if (!ss.length) { $('sYear').innerHTML = `<p class="start">Nothing in ${year} yet</p><p class="soft">Tap the plus button after your next run, game or walk.</p>`; return; }
  let list = '', was = ''; for (const e of show) { const k = MON[M(e)]; if (k !== was) list += (was ? '</div>' : '') + `<h2>${was = k}<span>${mins(sum(ss.filter(x => M(x) === M(e)), 'mins'))}</span></h2><div class="group">`; list += row(e); }
  $('sYear').innerHTML = `<p class="tsum">${mins(sum(ss, 'mins'))} <span>active in ${year}</span></p><div class="share" aria-hidden="true">${split(ss).map(([k, xs]) => `<u class="${k}" style="flex:${sum(xs, 'mins') || .1}"></u>`).join('')}</div><div class="trio">${trio(ss)}</div>${list}</div>${show.length < ss.length ? `<button class="text" id="sAll" style="width:100%;margin-top:8px">Show earlier</button>` : ''}`;
  paint($('sYear'));
};
$('sYear').onclick = e => { if (e.target.closest('#sAll')) { sMore = true; drawSport(); } };
const openSession = e => {
  const id = e.id, d = $('entry'), o = { ...e }; let ph = [...e.photos];
  d.innerHTML = `<form autocomplete="off"><div class="bar" style="margin-bottom:-8px"><button type="button" data-x>Cancel</button><b>Activity</b><button>Save</button></div>
  <div class="seg" id="xType" role="group" aria-label="Activity"></div><div id="xNums" class="xn"></div>
  <div class="cells"><label for="xDate">Date<input type="date" id="xDate" required max="${iso()}" value="${e.date}"></label><label for="xStar">Show in Look back<input type="checkbox" id="xStar"${e.star ? ' checked' : ''}></label></div>
  <label for="xText" class="hide">Name</label><input id="xText" maxlength="200" style="border-radius:16px;min-height:50px;padding:0 16px" placeholder="Name it, such as a race or a trail" value="${esc(e.text)}">
  <label for="xNote" class="hide">Notes</label><textarea id="xNote" rows="3" maxlength="10000" placeholder="How it went" style="border-radius:16px;padding:14px 16px">${esc(e.note)}</textarea>
  <div class="thumbs" id="xPh"></div><label class="addp" for="xPics">${ic('photo')}Add photos</label><input type="file" id="xPics" accept="image/*" multiple class="hide">
  <button type="button" id="xDel" class="text bad">Delete</button></form>`;
  const shape = () => { $('xType').innerHTML = choose(o.sport); $('xNums').innerHTML = fields('x', o); };
  const pics = () => { $('xPh').innerHTML = thumbs(ph); paint($('xPh')); }; shape(); pics();
  $('xPics').onchange = async () => { const f = [...$('xPics').files]; $('xPics').value = ''; ph.push(...await addPhotos(f)); pics(); };
  d.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) d.close(); else if (b.dataset.act) { const v = readFields('x'); o.mins = v.mins; if ($('xkm')) o.km = v.km; o.sport = b.dataset.act; shape(); } else if (b.dataset.rm != null) { ph.splice(+b.dataset.rm, 1); pics(); }
    else if (b.id === 'xDel') { const mark = async del => { try { await saveEntry({ ...entries.get(id), deleted: del }); } catch { return oops(); } draw(); sync(); }; d.close(); await mark(true); toast('Deleted', ['Undo', () => mark(false)]); } };
  d.querySelector('form').onsubmit = async ev => {
    ev.preventDefault(); const v = readFields('x'), dt = $('xDate').value; if (!v.mins) return toast('Add how long it took'); if (dt.length !== 10 || !isDate(dt)) return;
    const cur = entries.get(id), next = clean({ ...cur, ...v, sport: o.sport, date: dt, star: $('xStar').checked, text: $('xText').value.trim(), note: $('xNote').value.trim(), photos: ph }); if (cur.sha) next.sha = cur.sha;
    try { await saveEntry(next); } catch { return oops(); } d.close(); draw(); sync();
  };
  d.showModal(); d.scrollTop = 0;
};

/* ---------- automatic backup to a private GitHub repository ---------- */
class Stop extends Error {}
/* GitHub allows about 80 writes a minute. A large batch, such as an import, is spaced out to stay under it. */
let writes = [];
const pace = async () => { const t = Date.now(); writes = writes.filter(w => t - w < 60000); if (writes.length > 30) await new Promise(r => setTimeout(r, Math.max(0, 850 - (t - writes.at(-1))))); writes.push(Date.now()); };
let state = '', busy = false, again = false, retry;
const api = async (path, o = {}, c = conf) => {
  let r; try { r = await fetch(`https://api.github.com/repos/${c.owner}/${c.repo}${path}`, { cache: 'no-store', ...o, headers: { Authorization: 'Bearer ' + c.key, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } }); }
  catch { throw new Stop('offline'); }
  const x = r.headers.get('github-authentication-token-expiration'); if (x) c.ends = x.slice(0, 10);
  if (r.status === 401) throw new Stop('key');
  if (r.status === 429 || r.status === 403) { const m = (await r.clone().json().catch(() => ({}))).message || ''; throw new Stop(r.status === 429 || /rate limit|abuse|too quickly/i.test(m) ? 'slow' : 'rights'); }
  if (r.status >= 500) throw new Stop('later');
  return r;
};
const b64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = no; f.readAsDataURL(blob); });
const unb64 = s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0));
const send = async (path, blob, sha, msg, c = conf) => {
  const content = await b64(blob); await pace();
  for (let i = 0; i < 3; i++) {
    const r = await api('/contents/' + path, { method: 'PUT', body: JSON.stringify({ message: msg, content, ...(sha ? { sha } : {}) }) }, c);
    if (r.ok) return (await r.json()).content.sha;
    if (r.status === 404) throw new Stop('gone');
    const g = await api('/contents/' + path, {}, c); sha = g.ok ? (await g.json()).sha : undefined; // the copy there has moved on: replace it, history keeps the old one
  }
  throw new Stop('later');
};
const pending = () => [...entries.values()].filter(e => e.dirty).length;
const sync = async () => {
  drawStatus(); if (!conf) return; if (busy) { again = true; return; }
  busy = true; clearTimeout(retry); state = 'busy'; drawStatus();
  try {
    do {
      again = false;
      const used = new Set([...entries.values()].flatMap(e => e.photos));
      for (const id of await run('photos', 'readonly', o => o.getAllKeys())) {
        if (!used.has(id)) continue; const p = await get('photos', id); if (!p || p.sent) continue;
        await send(`photos/${id}.jpg`, new Blob([p.data]), null, 'Add photo'); p.sent = true; await put('photos', p);
      }
      for (const e of [...entries.values()].filter(e => e.dirty)) {
        const at = e.updated, body = clean(e), sha = await send(`entries/${e.id}.json`, new Blob([JSON.stringify(body, null, 2)]), e.sha, e.deleted ? 'Delete entry' : 'Keep entry');
        const cur = entries.get(e.id); cur.sha = sha; if (cur.updated === at) cur.dirty = false; else again = true; await put('entries', cur); drawStatus();
      }
    } while (again);
    state = ''; last = Date.now(); await put('meta', last, 'last'); await put('meta', conf, 'conf');
  } catch (x) { state = x instanceof Stop ? x.message : 'later'; if (['slow', 'later', 'offline'].includes(state)) retry = setTimeout(sync, state === 'slow' ? 300000 : 90000); }
  busy = false; drawStatus();
};
const WHY = { offline: 'You’re offline. Backup continues when you’re connected.', key: 'GitHub no longer accepts the access key. It may have expired. Paste a new one below.', rights: 'The access key can’t write to this repository. It needs “Contents: Read and write”.', gone: 'The repository can’t be found with this key. Check both names, and that the key includes this repository.', slow: 'GitHub asked for a short pause. Backup will continue by itself while the app is open.', later: 'GitHub didn’t respond. Backup will be tried again.', public: 'That repository is public, so anyone could read your journal. Make it private in its GitHub settings, then connect again.' };
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : 'on ' + shortDate(iso(new Date(t))); };
const statusText = () => { const n = pending(); return !conf ? (kept().length ? 'Not backed up' : 'Set up backup') : ['key', 'rights', 'gone'].includes(state) ? 'Backup stopped' : state === 'busy' ? 'Backing up…' : n ? `${n} waiting` : state ? 'Backup waiting' : last ? 'Backed up' : 'Backup ready'; };
const drawStatus = () => { const bad = (!conf && kept().length > 0) || ['key', 'rights', 'gone'].includes(state), t = statusText(), calm = t === 'Backed up' || t === 'Set up backup'; $('status').innerHTML = ic('cloud') + (calm ? `<span class="hide">${t}</span>` : esc(t)); $('status').className = 'glass' + (bad ? ' bad' : '') + (calm ? ' rnd' : ''); if ($('backup').open && $('bState')) $('bState').textContent = stateLine(); };
const stateLine = () => WHY[state] || (!conf ? 'Your entries exist only on this phone. Connect a private GitHub repository and every entry is copied there as you save it.' : state === 'busy' ? 'Backing up now…' : last ? `Everything was backed up ${ago(last)}.` : 'Connected.');

/* Brings back anything newer from GitHub. Also what restores a new phone. */
const pull = async (c, tell) => {
  const t = await api('/git/trees/HEAD?recursive=1', {}, c); if (t.status === 404 || t.status === 409) return 0; if (!t.ok) throw new Stop('later');
  const j = await t.json(); if (j.truncated) throw new Stop('later');
  const files = j.tree.filter(f => /^(entries\/[\w-]+\.json|photos\/[\w-]+\.jpg)$/.test(f.path)), have = new Set(await run('photos', 'readonly', o => o.getAllKeys()));
  const need = files.filter(f => f.path[0] === 'p' ? !have.has(f.path.slice(7, -4)) : entries.get(f.path.slice(8, -5))?.sha !== f.sha); let done = 0, n = 0;
  const one = async f => {
    const r = await api('/git/blobs/' + f.sha, {}, c); if (!r.ok) throw new Stop('later'); const bytes = unb64((await r.json()).content);
    if (f.path[0] === 'p') await put('photos', { id: f.path.slice(7, -4), data: bytes.buffer, sent: true });
    else { let e; try { e = clean(JSON.parse(new TextDecoder().decode(bytes))); } catch {} if (e && e.id === f.path.slice(8, -5)) { const mine = entries.get(e.id);
      if (!mine || e.updated > mine.updated) { e.sha = f.sha; e.dirty = false; await put('entries', e); entries.set(e.id, e); if (!mine) n++; } else { mine.sha = f.sha; if (mine.updated === e.updated) mine.dirty = false; await put('entries', mine); } } }
    tell(`Restoring ${++done} of ${need.length}…`);
  };
  const q = [...need]; await Promise.all([1, 2, 3, 4].map(async () => { while (q.length) await one(q.shift()); }));
  return n;
};
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const openBackup = () => {
  const d = $('backup'), gone = [...entries.values()].filter(e => e.deleted && e.kind !== 'year').sort((a, b) => b.updated - a.updated).slice(0, 50);
  const soon = conf?.ends && (Date.parse(conf.ends) - Date.now()) / 864e5;
  d.innerHTML = `<div class="bar"><span></span><b>Backup</b><button data-x>Close</button></div><div class="state">${ic('cloud')}<p id="bState">${esc(stateLine())}</p></div>
  ${soon && soon < 21 ? `<p class="bad small" style="margin:0 2px 14px">Your access key ends on ${esc(fullDate(conf.ends))}. Make a new one on GitHub and paste it below.</p>` : ''}
  ${!standalone() && /iPhone|iPad/.test(navigator.userAgent) ? '<p class="bad small" style="margin:0 2px 14px">First add Kept to your Home Screen and open it from there. Entries made in Safari don’t carry over.</p>' : ''}
  <form id="conn" autocomplete="off"><div class="cells"><label for="owner">Username<input id="owner" required autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="GitHub username" value="${esc(conf?.owner)}"></label>
  <label for="repo">Repository<input id="repo" required autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(conf?.repo || 'kept-journal')}"></label>
  <label for="gkey">Access key<input id="gkey" type="password" autocomplete="off" placeholder="${conf ? 'Saved on this phone' : 'Paste it here'}"${conf ? '' : ' required'}></label></div>
  <button class="go" id="cGo">${conf ? 'Check and back up now' : 'Connect'}</button></form>
  <p class="note" style="margin-top:10px">If the repository already holds a journal, it’s restored to this phone.</p>
  <h2>A copy in Files</h2><p class="note">One file with everything, photos included.</p><div class="acts"><button id="mk">Save a copy</button><label for="rd" class="up">Restore a copy</label><input type="file" id="rd" class="hide"></div>
  <h2>Apple Journal</h2><p class="note">Bring in entries you exported from Apple’s Journal app.</p><div class="acts"><button class="up" data-journal>Bring in entries</button></div>
  ${gone.length ? `<h2>Deleted</h2><p class="note" style="margin-bottom:10px">Tap to bring one back. Deleted entries also stay in your backup.</p><div class="cells">${gone.map(e => row(e, true).replace('data-open', 'data-back')).join('')}</div>` : ''}
  <p class="note" style="margin-top:26px">Kept ${VERSION}</p>${recall('kept-fell') ? '<div class="acts"><button data-fell>When Kept last closed by itself</button></div>' : ''}`;
  d.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if ('x' in b.dataset) d.close(); else if (b.dataset.back) { try { await saveEntry({ ...entries.get(b.dataset.back), deleted: false }); } catch { return oops(); } b.remove(); draw(); sync(); toast('Brought back'); } };
  $('conn').onsubmit = async ev => {
    ev.preventDefault(); if (busy) return toast('A backup is running. Try again in a moment.');
    const c = { owner: $('owner').value.trim(), repo: $('repo').value.trim(), key: $('gkey').value.trim() || conf?.key }, tell = s => { if ($('bState')) $('bState').textContent = s; };
    if (!/^[\w-]+$/.test(c.owner) || !/^[\w.-]+$/.test(c.repo)) return tell('Enter only the username and the repository name, without the web address.');
    busy = true; $('cGo').disabled = true; tell('Checking…'); let n = 0;
    try {
      const r = await api('', {}, c); if (!r.ok) throw new Stop('gone'); if (!(await r.json()).private) throw new Stop('public');
      await send('journal.json', new Blob([JSON.stringify({ app: 'Kept', about: 'Each file in entries is one entry. Pictures are in photos.', connected: iso() }, null, 2)]), null, 'Connect Kept', c);
      if (conf && (conf.owner !== c.owner || conf.repo !== c.repo)) { for (const e of entries.values()) { e.dirty = true; delete e.sha; await put('entries', e); } for (const id of await run('photos', 'readonly', o => o.getAllKeys())) { const p = await get('photos', id); p.sent = false; await put('photos', p); } }
      n = await pull(c, tell); conf = c; await put('meta', conf, 'conf'); state = '';
    } catch (x) { busy = false; $('cGo').disabled = false; draw(); return tell(WHY[x instanceof Stop ? x.message : 'later']); }
    busy = false; if (n && dated().length) year = Math.max(...dated().map(Y)); draw(); await sync(); if (d.open) { d.close(); openBackup(); } if (n) toast(`${n} ${n === 1 ? 'entry' : 'entries'} restored`);
  };
  $('mk').onclick = async () => {
    $('mk').disabled = true; const parts = ['{"kept":1}\n']; // one record per line, so a large journal never has to fit in one string
    for (const e of entries.values()) parts.push(JSON.stringify({ e: clean(e) }) + '\n');
    for (const id of await run('photos', 'readonly', o => o.getAllKeys())) { const p = await get('photos', id); parts.push(new Blob([JSON.stringify({ p: id, d: await b64(new Blob([p.data])) }) + '\n'])); }
    $('mk').disabled = false; offer(new File(parts, `kept-${iso()}.txt`, { type: 'text/plain' }), 'Your copy is ready', 'Choose “Save to Files” and pick iCloud Drive.');
  };
  $('rd').onchange = async () => {
    const f = $('rd').files[0]; if (!f) return; let n = 0, first = true;
    const line = async s => {
      if (!s) return; const o = JSON.parse(s); if (first) { first = false; if (!o.kept) throw 0; return; }
      if (o.e) { const e = clean(o.e), mine = e && entries.get(e.id); if (e && (!mine || e.updated > mine.updated)) { e.dirty = true; if (mine?.sha) e.sha = mine.sha; await put('entries', e); entries.set(e.id, e); n++; } }
      else if (okId(o.p) && !await get('photos', o.p)) await put('photos', { id: o.p, data: unb64(o.d).buffer, sent: false });
    };
    try { const rd = f.stream().getReader(), td = new TextDecoder(); let buf = '';
      for (;;) { const { done, value } = await rd.read(); buf += done ? td.decode() : td.decode(value, { stream: true }); let i, from = 0; while ((i = buf.indexOf('\n', from)) >= 0) { await line(buf.slice(from, i)); from = i + 1; } buf = buf.slice(from); if (done) break; }
      await line(buf); d.close(); draw(); sync(); toast(n ? `${n} ${n === 1 ? 'entry' : 'entries'} restored` : 'Everything in that copy is already here');
    } catch { draw(); toast(first || !n ? 'That isn’t a Kept copy' : `The file is damaged. ${n} entries were restored.`); }
  };
  if (!d.open) d.showModal(); d.scrollTop = 0;
};
$('status').onclick = openBackup;

/* ---------- the author on the first line ---------- */
/* In many journals a quote opens with a line naming its author. That line becomes the heading. */
const ONE = new Set('rumi hafiz kabir buddha confucius laozi seneca epictetus socrates plato aristotle heraclitus voltaire rousseau nietzsche kant hegel goethe schopenhauer spinoza descartes montaigne dostoevsky tolstoy chekhov kafka camus sartre shakespeare milton wordsworth keats shelley byron tagore gandhi vivekananda osho sadhguru krishnamurti aurobindo ambedkar kalam chanakya thiruvalluvar ghalib gibran emerson thoreau whitman hemingway twain orwell huxley einstein newton darwin freud jung frankl adler churchill lincoln mandela napoleon homer virgil ovid horace cicero dante machiavelli rilke hesse borges neruda basho issa ikkyu dogen bukowski plutarch pascal kierkegaard wittgenstein heidegger proust balzac hugo flaubert stendhal baudelaire anonymous unknown'.split(' '));
const NOTNAME = new Set('a an my our your his her their this that these those i we you it is are was were be am do did not no yes on in at for with from by to about after before when why how what where who if but so then now today tomorrow yesterday tonight morning afternoon evening night day days week weekend month year years birthday anniversary wedding festival diwali puja holi christmas eve monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december spring summer autumn winter good great happy new old first last best big little more one two three home work life love college school university department class exam exams office meeting seminar conference workshop lecture committee paper project thesis research report interview result results trip visit travel journey flight train bus road drive walk walking hike hiking run running morning table tennis match game practice gym workout yoga breakfast lunch dinner tea coffee food restaurant market shopping family friends mother father brother sister son daughter wife husband mom dad baby house garden river lake hill hills mountain valley beach park temple church monastery airport hotel town village city back start end beginning goodbye goodnight thank thanks thoughts thought quote quotes note notes notes reflection reflections gratitude lesson lessons learning reading book books movie film music song concert story diary journal entry memory memories idea ideas goals plan plans todo things list rain sun time moment feeling feelings mood peace hope faith'.split(' '));
const LINK = /^(de|del|della|di|da|do|dos|du|des|la|le|van|von|der|den|ten|bin|ibn|al|el|st\.?|of|the|and|&)$/;
/* 2: reads like a name. 1: short enough to be one, so only offered. 0: no. */
const nameLike = (s, known) => {
  if (isOwn(s) || known.has(s.toLowerCase())) return 2; const bare = s.replace(/\s*[(,].*$/, ''), w = bare.split(' ').filter(Boolean);
  if (!w.length || s.length > 60 || w.length > 6 || /[!?;:…]|\d{2}/.test(s) || (/[.]$/.test(s) && !/\b(jr|sr|\p{L})\.$/iu.test(s))) return 0;
  if (w.length === 1) return ONE.has(bare.toLowerCase()) ? 2 : /^\p{Lu}/u.test(bare) && !NOTNAME.has(bare.toLowerCase()) ? 1 : 0;
  if (w.some(x => NOTNAME.has(x.toLowerCase().replace(/[^\p{L}]/gu, '')) && x.length > 1)) return 0;
  return w.every((x, i) => /^\p{Lu}/u.test(x) || (i && LINK.test(x))) ? 2 : 0;
};
const authorLine = s => { const own = s.match(/^\s*[—–―~-]*\s*(?:my )?thoughts?[ \t]*(?:[:—–―-]+\s*|\n\s*)(\S[\s\S]*)$/i); if (own) return { name: 'Thoughts', rest: own[1].trim() }; const i = s.indexOf('\n'); if (i < 0) return null; const name = s.slice(0, i).replace(/^[\s—–―~-]+|[\s:—–―~-]+$/g, '').replace(/\s+/g, ' '), rest = s.slice(i).trim(); return name && rest ? { name, rest } : null; };
/* A label only says what kind of entry it is, so it can go. These always are; any other short first line is offered, and one that was taken out once is known from then on. */
const LABEL = new Set('quote quotes quotation quotations mindset mindsets motivation motivations motivational inspiration inspirations inspirational inspiring wisdom reflection reflections philosophy philosophical stoicism affirmation affirmations mindfulness spirituality psychology productivity lesson lessons learning learnings insight insights reminder reminders musings saying sayings proverb proverbs'.split(' '));
const FILLER = new Set('daily of the day my a and for from today todays today’s today\'s favourite favorite favourites favorites personal self some random best good great life book books growth improvement development stoic new more'.split(' '));
let learned = new Set();
const tidy = s => s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}.)]+$/gu, '').replace(/\s+/g, ' ').trim();
const isLabel = s => { const k = tidy(s).toLowerCase(); if (!k) return false; if (learned.has(k)) return true; const w = k.replace(/\s*\d+$/, '').split(/[\s,&|/#+·•-]+/).filter(Boolean); return w.length <= 5 && w.some(x => LABEL.has(x)) && w.every(x => LABEL.has(x) || FILLER.has(x)); };
/* The opening line and what follows it. A label or “Thoughts” may also run on, as in “Mindset: …”. */
const opening = s => { s = s.trim(); const on = s.match(/^([^\n:—–]{2,40}?)[ \t]*(?::|[ \t][—–-][ \t])\s*(\S[\s\S]*)$/); if (on && isLabel(on[1])) return { name: tidy(on[1]), rest: on[2].trim() }; const a = authorLine(s); return a && isLabel(a.name) ? { name: tidy(a.name), rest: a.rest } : a; };
const sort = (name, known) => isOwn(name) ? 'own' : isLabel(name) ? 'label' : nameLike(name, known) === 2 ? 'name' : '';
/* Takes off every label, and one heading, from the top. by stays undefined when no heading is met. */
const peel = (s, known, by) => { let cut = false; for (let i = 0; i < 5; i++) { const o = opening(s), k = o && sort(o.name, known); if (!k || (k !== 'label' && by !== undefined)) break; if (k !== 'label') by = sayer(o.name); s = o.rest; cut = true; } return { by, rest: s, cut }; };
const authors = () => new Set(words().map(e => sayer(e.by).toLowerCase()).filter(Boolean));
let declined = new Set(), lastNames = null; // first lines left alone on purpose, and the entries as they were before the last change
/* Entries in Words, and ones the import filed as memories. A memory since given people, answers, CAS or a place in the five is left alone. */
const findNames = () => {
  const known = authors(), by = new Map(), flat = s => s.replace(/\s+/g, ' ').trim();
  for (const e of kept()) {
    const mine = e.kind === 'thought'; let s = e.text;
    if (!mine) { if (e.kind === 'sport' || e.placed || !e.id.startsWith('aj-') || e.cas || e.who?.length || e.later?.length || five(Y(e)).has(e.id)) continue; if (e.note) s = flat(e.note).startsWith(flat(e.text).replace(/…$/, '')) ? e.note : e.text + '\n\n' + e.note; }
    const o = opening(s); if (!o) continue; let k = sort(o.name, known); const said = mine ? sayer(e.by) : ''; if (said && k !== 'label') continue;
    const short = o.name.length <= 30 && o.name.split(' ').length <= 3 && !/[.!?,;…"“”]$/.test(s.split('\n')[0].trim()) && !/^\p{Ll}/u.test(o.rest);
    if (!k && !(mine ? short : nameLike(o.name, known) === 1)) continue;
    const key = k === 'own' ? 'thoughts' : tidy(o.name).toLowerCase(), doubt = !mine && e.photos.length && k !== 'own' && !known.has(key); if (doubt && k === 'label') continue;
    if (!by.has(key)) by.set(key, { key, name: k === 'own' ? 'Thoughts' : o.name, es: [], mode: '' }); const g = by.get(key); g.es.push({ e, said, rest: o.rest, on: true }); if (k && !doubt && !declined.has(key)) g.mode = k === 'label' ? 'label' : 'name';
  }
  // the same everyday word on top of several entries is a label too
  for (const g of by.values()) { if (!g.mode && !declined.has(g.key) && g.es.length > 2 && NOTNAME.has(g.key)) g.mode = 'label'; g.sure = !!g.mode; g.es.sort((a, b) => byNew(a.e, b.e)); }
  return [...by.values()].sort((a, b) => b.es.length - a.es.length || a.name.localeCompare(b.name));
};
/* What an entry becomes, given what its first line turned out to be. */
const result = (g, x, known) => { const by = x.said || (g.mode === 'name' ? sayer(g.name) : undefined), p = peel(x.rest, known, by); return { by: p.by || '', text: p.rest }; };
const openNames = () => {
  const d = $('journal'), known = authors(), gs = findNames(), sure = gs.filter(g => g.sure), maybe = gs.filter(g => !g.sure);
  const top = go => `<div class="chead"><button class="glass rnd" data-x aria-label="Close">${ic('x')}</button><b></b>${go}</div>`, snip = s => esc(s.length > 220 ? s.slice(0, 220) + '…' : s);
  const shows = (g, x) => { if (!g.mode || !x.on) return `<p>${snip(g.name + '\n' + x.rest)}</p>`; const r = result(g, x, known); return `<strong>${esc(r.by || 'Thoughts')}</strong><p>${snip(r.text)}</p>`; };
  const when = x => `<small>${esc(fullDate(x.e.date))}${x.e.kind === 'thought' ? '' : `, moves from ${NAME[x.e.kind]} to Words`}</small>`;
  const inside = g => { const i = gs.indexOf(g), many = g.es.length > 1, list = g.es.map((x, j) => `<button data-e="${i}.${j}" aria-pressed="${!!g.mode && x.on}"${g.mode ? '' : ' disabled'}><span>${when(x)}${shows(g, x)}</span><b>${ic('tick')}</b></button>`);
    return `<div class="ngh"><strong>${esc(g.name)}</strong><small>${isOwn(g.name) ? 'Your own, ' : ''}${count(g.es.length, 'entry', 'entries')}</small></div><div class="seg4" role="group" aria-label="${esc(g.name)}">${[['name', 'Heading'], ...(isOwn(g.name) ? [] : [['label', 'Remove']]), ['', 'Leave']].map(([m, t]) => `<button data-g="${i}" data-m="${m}" aria-pressed="${g.mode === m}">${t}</button>`).join('')}</div>${many ? `<details${g.open ? ' open' : ''}><summary>See all ${g.es.length}</summary>${list.join('')}</details>` : `<div class="lone">${when(g.es[0])}${shows(g, g.es[0])}</div>`}`; };
  const group = g => `<div class="ng" data-n="${gs.indexOf(g)}">${inside(g)}</div>`;
  const chosen = () => gs.filter(g => g.mode).flatMap(g => g.es.filter(x => x.on).map(x => ({ g, x }))), tally = () => { const n = chosen().length, b = d.querySelector('[data-do]'); b.textContent = n ? `Change ${n}` : 'Change'; b.disabled = !n; };
  const last = (n, had) => { d.innerHTML = `${top('<span style="width:46px"></span>')}<p class="big">${n}</p><p class="soft">${had}</p><div class="acts" style="margin-top:26px"><button class="go" data-x>Done</button><button data-back>Undo</button></div>`; d.scrollTop = 0; };
  d.innerHTML = gs.length ? `${top('<button class="go" data-do></button>')}<p class="big">Tidy the first lines</p><p class="soft">Make a name the heading, remove a label, or leave the line where it is. Below each you can see how it will read. Nothing changes until you tap Change, and you can undo it.</p>${sure.map(group).join('')}${maybe.length ? `<h2>${sure.length ? 'Not sure about these' : 'Names, labels, or neither?'}</h2><p class="note">Left as they are unless you choose.</p>${maybe.map(group).join('')}` : ''}` : `${top('<span style="width:46px"></span>')}<p class="big">Nothing to tidy</p><p class="soft">No entry opens with a line that looks like a name or a label.</p>`;
  if (gs.length) tally(); d.oninput = null; let busyNow = false; d.oncancel = ev => { if (busyNow) ev.preventDefault(); };
  d.onclick = async ev => {
    const b = ev.target.closest('button'); if (!b || busyNow) return;
    if ('x' in b.dataset) d.close();
    else if (b.dataset.g || b.dataset.e) { const [i, j] = (b.dataset.g || b.dataset.e).split('.').map(Number), g = gs[i], box = b.closest('.ng'); if (b.dataset.g) { g.mode = b.dataset.m; g.es.forEach(x => x.on = true); } else g.es[j].on = !g.es[j].on;
      g.open = box.querySelector('details')?.open; box.innerHTML = inside(g); box.querySelector(b.dataset.g ? `[data-m="${b.dataset.m}"]` : `[data-e="${b.dataset.e}"]`)?.focus({ preventScroll: true }); tally(); }
    else if ('do' in b.dataset) {
      busyNow = true; b.disabled = true; const batch = chosen().map(({ g, x }) => ({ e: x.e, ...result(g, x, known) })); let n = 0;
      try {
        // the originals are stored before anything is changed, so an interrupted run can still be undone
        await put('meta', lastNames = { at: Date.now(), old: batch.map(x => ({ ...x.e })), now: batch.map(x => [x.by, x.text]), labels: [...learned], no: [...declined], prev: lastNames }, 'names-undo');
        for (const x of batch) { await saveEntry({ ...x.e, kind: 'thought', by: x.by, text: x.text, note: '' }); n++; }
        for (const g of gs) { if (g.mode === 'label') learned.add(g.key); if (g.mode) declined.delete(g.key); else if (g.sure) { declined.add(g.key); learned.delete(g.key); } } await put('meta', [...declined], 'names-no'); await put('meta', [...learned], 'labels');
      } catch { oops(); }
      busyNow = false; last(`${count(n, 'entry', 'entries')} tidied`, 'If something looks wrong later, you can still undo this from the end of the Words page.'); draw(); }
    else if ('back' in b.dataset) { busyNow = true; b.disabled = true; await undoNames(); busyNow = false; d.close(); }
  };
  d.onclose = () => { d.innerHTML = ''; draw(); sync(); };
  if (!d.open) d.showModal(); d.scrollTop = 0;
};
/* Puts back the text, heading and place each entry had, one change at a time. Anything edited or deleted since is left as it is. */
const undoNames = async () => {
  let n = 0, kept2 = 0; if (!lastNames) return;
  try { for (const [i, o] of lastNames.old.entries()) { const e = entries.get(o.id); if (!e || e.updated === o.updated) continue; const src = o.kind === 'thought' ? o.text : o.note || o.text, now = lastNames.now?.[i];
      const same = now ? (e.by || '') === now[0] && e.text === now[1] : e.text === authorLine(src)?.rest || (!!o.note && e.text === o.note); // changes made before labels were known didn't store the new text
      if (e.kind !== 'thought' || e.deleted || !same || e.date !== o.date || e.photos.join() !== o.photos.join()) { kept2++; continue; }
      await saveEntry({ ...e, kind: o.kind, by: o.by || '', text: o.text, note: o.note || '' }); n++; }
    if (lastNames.labels) { learned = new Set(lastNames.labels); declined = new Set(lastNames.no); await put('meta', [...learned], 'labels'); await put('meta', [...declined], 'names-no'); }
    lastNames = lastNames.prev || null; await put('meta', lastNames, 'names-undo'); } catch { return oops(); }
  draw(); toast(`${count(n, 'entry', 'entries')} put back${kept2 ? `. ${kept2} you changed since ${kept2 === 1 ? 'was' : 'were'} left alone.` : ''}`);
};
document.addEventListener('click', async ev => { if (ev.target.closest('[data-names]')) openNames(); else if (ev.target.closest('[data-unname]')) { await undoNames(); sync(); } });

/* ---------- bringing in Apple Journal ---------- */
/* Reads only the list at the end of the ZIP, then one file at a time, so a journal full of videos never has to fit in memory. */
const openZip = async file => {
  const view = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer()), U = (v, i) => v.getUint32(i, true), H = (v, i) => v.getUint16(i, true), L = (v, i) => Number(v.getBigUint64(i, true));
  const base = Math.max(0, file.size - 65557), tail = await view(base, file.size); let i = tail.byteLength - 22; while (i >= 0 && U(tail, i) !== 0x06054b50) i--; if (i < 0) throw new Error('zip');
  let count = H(tail, i + 10), size = U(tail, i + 12), at = U(tail, i + 16);
  if (i >= 20 && U(tail, i - 20) === 0x07064b50) { const e = L(tail, i - 12), z = await view(e, e + 56); if (U(z, 0) !== 0x06064b50) throw new Error('zip'); count = L(z, 32); size = L(z, 40); at = L(z, 48); } // very large files
  const v = await view(at, at + size), td = new TextDecoder(), files = new Map();
  for (let p = 0, k = 0; k < count && p + 46 <= v.byteLength && U(v, p) === 0x02014b50; k++) {
    const n = H(v, p + 28), x = H(v, p + 30), f = { how: H(v, p + 10), packed: U(v, p + 20), full: U(v, p + 24), at: U(v, p + 42) };
    for (let q = p + 46 + n, end = q + x; q + 4 <= end; q += 4 + H(v, q + 2)) if (H(v, q) === 1) { let o = q + 4; if (f.full === 0xffffffff) { f.full = L(v, o); o += 8; } if (f.packed === 0xffffffff) { f.packed = L(v, o); o += 8; } if (f.at === 0xffffffff) f.at = L(v, o); }
    const name = td.decode(new Uint8Array(v.buffer, p + 46, n)).normalize('NFC'); if (!name.endsWith('/') && !name.startsWith('__MACOSX/')) files.set(name, f); p += 46 + n + x + H(v, p + 32);
  }
  return { names: [...files.keys()], read: async name => {
    const f = files.get(name), h = await view(f.at, f.at + 30); if (U(h, 0) !== 0x04034b50) throw new Error('zip'); const from = f.at + 30 + H(h, 26) + H(h, 28), raw = file.slice(from, from + f.packed);
    if (f.how === 0) return raw; if (f.how !== 8) throw new Error('zip'); return new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  } };
};
/* Text as it reads on the page: each paragraph on its own line, an empty one as a gap. */
const BLOCK = /^(P|DIV|LI|BLOCKQUOTE|UL|OL|H[1-6])$/;
const plain = root => {
  let out = ''; const nl = () => { if (out && !out.endsWith('\n')) out += '\n'; };
  const walk = n => { for (const c of n.childNodes) { if (c.nodeType === 3) out += c.data.replace(/[\s\u00a0]+/g, ' '); else if (c.nodeType !== 1 || /^(STYLE|SCRIPT)$/.test(c.tagName) || c.classList.contains('assetGrid') || c.classList.contains('title')) continue; else if (c.tagName === 'BR') out += '\n'; else if (BLOCK.test(c.tagName)) { nl(); const was = out.length; if (c.tagName === 'LI') out += '• '; walk(c); if (c.tagName === 'P' && was === out.length) continue; nl(); } else walk(c); } };
  walk(root); return out.split('\n').map(l => l.replace(/ +/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
};
/* The page's own heading gives the day; the file name is the fallback, and settles it when the two are far apart. */
const pageDate = (head, name) => {
  const byName = (name.match(/^\d{4}-\d\d-\d\d/) || [''])[0], t = head.toLowerCase(), y = +(t.match(/\b(?:19|20)\d\d\b/) || [0])[0], m = MON.findIndex(x => new RegExp('\\b' + x.slice(0, 3).toLowerCase() + '(' + x.slice(3).toLowerCase() + ')?\\b').test(t)), d = +(t.replace(/\b\d{4}\b/, '').match(/\b\d{1,2}\b/) || [0])[0];
  const byHead = y && m >= 0 && d ? `${y}-${pad(m + 1)}-${pad(d)}` : ''; if (!isDate(byHead)) return isDate(byName) ? byName : ''; if (!isDate(byName)) return byHead;
  return Math.abs(Date.parse(byHead) - Date.parse(byName)) <= 2 * 864e5 ? byHead : byName;
};
const lineOf = s => { const l = s.split('\n').find(x => x.trim()) || ''; if (l.length <= 90) return l; const stop = l.slice(0, 90).search(/[.!?।](?=\s[^.!?।]*$)/); return stop > 15 ? l.slice(0, stop + 1) : l.slice(0, 85).replace(/\s+\S*$/, '') + '…'; };
/* A last line such as “— Rumi” names whoever said it. */
const saidBy = s => { const m = s.match(/^([\s\S]+?)(?:\n+|\s+(?=[—–―]))[ \t]*[—–―~-]+ ?([^\n—–―]{2,60})$/); return m && !/[.!?]$/.test(m[2]) && m[2].split(' ').length <= 8 ? [m[1].trim(), m[2].trim()] : [s, '']; };
const mark = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of s) { const k = c.codePointAt(0); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677); } return [a, b].map(x => ((x ^ x >>> 15) >>> 0).toString(36)).join(''); };
const PIC = /\.(heic|heif|jpe?g|png|gif|webp|avif|tiff?)$/i;
const readJournal = async (zip, tell) => {
  const pages = zip.names.filter(n => /(^|\/)Entries\/[^/]+\.html?$/i.test(n)), res = new Map(zip.names.filter(n => /(^|\/)Resources\//i.test(n)).map(n => [n.split('/').pop(), n])), out = [], known = authors(), seen = new Set(), left = { video: 0, sound: 0, odd: 0 };
  if (!pages.length) throw new Error('pages');
  for (const [i, path] of pages.entries()) {
    if (i % 10 === 0) { tell(i, pages.length); await new Promise(r => setTimeout(r)); }
    const doc = new DOMParser().parseFromString(await (await zip.read(path)).text(), 'text/html'), q = s => doc.querySelector(s);
    const date = pageDate(q('.pageHeader')?.textContent || '', path.split('/').pop()); if (!date) { left.odd++; continue; }
    const head = (q('.title')?.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim(); let body = [...doc.querySelectorAll('.bodyText')].filter(b => !b.parentElement.closest('.bodyText')).map(plain).filter(Boolean).join('\n\n');
    if (!q('.bodyText')) { doc.querySelectorAll('.pageHeader').forEach(x => x.remove()); body = plain(doc.body); }
    const pics = [], places = [];
    for (const g of doc.querySelectorAll('.assetGrid')) for (const a of g.querySelector('.gridItem') ? g.querySelectorAll('.gridItem') : [g]) {
      const type = (a.className.match(/assetType_(\w+)/) || [])[1] || '';
      if (a.querySelector('video') || type === 'video') { left.video++; continue; } if (a.querySelector('audio') || type === 'audio') { left.sound++; continue; }
      if (/map/i.test(type)) { const p = a.querySelector('.gridItemOverlayFooter')?.textContent.replace(/\s+/g, ' ').trim(); if (p) places.push(p); continue; }
      if (type && !/photo/i.test(type)) continue; // workouts, music, moods and links are pictures Journal drew, not the person's own
      const src = (a.querySelector('img.asset_image') || a.querySelector('img'))?.getAttribute('src') || ''; let f = src.split('/').pop(); try { f = decodeURIComponent(f); } catch {} f = res.get(f.normalize('NFC')); if (f && PIC.test(f)) pics.push(f);
    }
    if (!head && !body && !pics.length && !places.length) continue;
    const key = date + '|' + head + '|' + body + '|' + pics.map(p => p.split('/').pop()).join(), id0 = `aj-${date.replaceAll('-', '')}-${mark(key)}`; let id = id0; for (let k = 2; seen.has(id); k++) id = id0 + '-' + k; seen.add(id);
    let [said, by] = saidBy(body); const top = peel([head, by ? said : body].filter(Boolean).join('\n\n'), known, by || undefined), quote = by || top.cut ? top.rest : '', own = top.cut && top.by === ''; by = top.by || '';
    const line = head || lineOf(body) || places[0] || '';
    out.push({ id, date, head, body, places, pics, line, quote, by, had: !!by, to: own || by && known.has(by.toLowerCase()) ? 'thought' : !pics.length && body && (by || top.cut || /^["“‘«]/.test(body) || (!head && body.length <= 280)) ? 'thought' : WORK.test(line) ? 'work' : 'life' });
  }
  tell(pages.length, pages.length); return { es: out.sort((a, b) => b.date.localeCompare(a.date)), left };
};
/* The bytes say what a picture is: Journal often saves HEIC under a .jpeg name. */
const picture = async (zip, name) => { const b = await zip.read(name), h = new Uint8Array(await b.slice(0, 12).arrayBuffer()), box = String.fromCharCode(...h.slice(4, 8)); return new Blob([b], { type: box === 'ftyp' ? 'image/heic' : h[0] === 0xff ? 'image/jpeg' : h[0] === 0x89 ? 'image/png' : h[0] === 0x47 ? 'image/gif' : 'image/webp' }); };
const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const openJournal = () => {
  const d = $('journal'); let zip, found, stop = false, working = false, eye;
  const top = (b, go = '') => `<div class="chead"><button class="glass rnd" data-x aria-label="Close">${ic('x')}</button><b>${b}</b>${go || '<span style="width:46px"></span>'}</div>`;
  const start = (bad = '') => { d.innerHTML = `${top('')}<p class="big">Bring in your Apple Journal</p>${bad ? `<p class="bad">${bad}</p>` : ''}<ol class="soft"><li>In the Journal app, open All Entries, tap More, then Export. On some iPhones it’s in Settings, Apps, Journal, Export All Journal Entries.</li><li>Save the ZIP to Files.</li><li>Choose that ZIP here.</li></ol><label class="addp" for="jf">Choose the ZIP</label><input type="file" id="jf" accept=".zip,application/zip" class="hide"><p class="note">You’ll see every entry before anything is added. The file is read on your phone. What you bring in is then backed up to your private GitHub repository, like everything in Kept.</p>`;
    $('jf').onchange = async () => { const f = $('jf').files[0]; if (!f) return; wait('Reading your journal'); try { zip = await openZip(f); found = await readJournal(zip, tell); if (d.open) choose(); } catch (x) { if (d.open) start(x.message === 'pages' ? 'There are no Journal entries in that file. Choose the ZIP called AppleJournalEntries.' : 'That file couldn’t be read. Choose the ZIP that Journal exported, without unpacking it.'); } }; };
  const wait = t => { d.innerHTML = `${top('')}<p class="big">${t}</p><div class="wait"><i></i></div><p class="soft" id="jt"></p>`; d.scrollTop = 0; };
  const tell = (n, all) => { const i = d.querySelector('.wait i'); if (i) { i.style.width = n / all * 100 + '%'; $('jt').textContent = `${n} of ${all}`; } };
  const fresh = () => found.es.filter(e => !entries.get(e.id) || entries.get(e.id).deleted);
  const seg = (on, all) => `<div class="seg4" role="group" aria-label="${all ? 'Set every entry to' : 'Where it goes'}">${[['life', 'Life'], ['work', 'Work'], ['thought', 'Words'], ['skip', 'Skip']].map(([k, t]) => `<button data-to="${k}" aria-pressed="${on === k}">${t}</button>`).join('')}</div>`;
  const field = e => e.to === 'skip' ? '' : e.to === 'thought' ? `<label>Who said it<input data-f="by" maxlength="200" autocapitalize="words" placeholder="Empty if it’s yours" value="${esc(e.by)}"></label>` : `<label>In one line<input data-f="line" maxlength="2000" placeholder="What happened" value="${esc(e.line)}"></label>`;
  const tally = () => { const n = fresh().filter(e => e.to !== 'skip').length, b = d.querySelector('[data-in]'); if (b) { b.textContent = `Bring in ${n}`; b.disabled = !n; } };
  const choose = () => {
    const es = fresh(), had = found.es.length - es.length; if (!es.length) { d.innerHTML = `${top('')}<p class="big">${had ? 'It’s all here already' : 'No entries found'}</p><p class="soft">${had ? 'Every entry in that file is already in Kept.' : 'That file has no entries Kept can read.'}</p>`; return; }
    d.innerHTML = `${top('', '<button class="go" data-in></button>')}<p class="big">${count(es.length, 'entry', 'entries')} to look over</p><p class="soft">Kept has guessed where each one belongs. Change any of them, or skip it. A memory shows as one line, with the full text kept inside it.${had ? ` ${count(had, 'entry is', 'entries are')} already in Kept, so ${had === 1 ? 'it isn’t' : 'they aren’t'} listed.` : ''}</p>
    <div class="allto"><span>Set all</span>${seg('', true)}</div>
    ${es.map(e => `<div class="jr ${e.to}" data-j="${esc(e.id)}"><div class="jt"><div><small>${esc(fullDate(e.date))}${e.pics.length ? ', ' + count(e.pics.length, 'photo') : ''}</small><p>${esc([e.head, e.body].filter(Boolean).join('\n') || e.places.join(', ') || 'Photos only')}</p></div>${e.pics.length ? '<canvas width="192" height="192" aria-hidden="true"></canvas>' : ''}</div>${seg(e.to)}<div class="jf">${field(e)}</div></div>`).join('')}`;
    d.scrollTop = 0; tally(); let line = Promise.resolve(); eye?.disconnect();
    eye = new IntersectionObserver(xs => xs.forEach(x => { if (!x.isIntersecting) return; const c = x.target, e = es.find(v => v.id === c.closest('[data-j]').dataset.j); eye.unobserve(c);
      line = line.then(async () => { if (!c.isConnected || working) return; const u = URL.createObjectURL(await picture(zip, e.pics[0])); try { const im = new Image(); im.src = u; await im.decode(); const k = Math.max(192 / im.naturalWidth, 192 / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; c.getContext('2d').drawImage(im, (192 - w) / 2, (192 - h) / 2, w, h); } finally { URL.revokeObjectURL(u); } }).catch(() => {}); }), { root: d, rootMargin: '300px' });
    d.querySelectorAll('.jt canvas').forEach(c => eye.observe(c));
  };
  const place = (box, e) => { box.className = 'jr ' + e.to; box.querySelectorAll('[data-to]').forEach(b => b.setAttribute('aria-pressed', b.dataset.to === e.to)); box.querySelector('.jf').innerHTML = field(e); };
  const bring = async () => {
    const es = fresh().filter(e => e.to !== 'skip'), done = []; let bad = 0, full = false; const days = new Set(); working = true; eye?.disconnect(); wait('Bringing them in');
    for (const [i, e] of es.entries()) {
      if (stop) break; tell(i, es.length); const photos = [], was = entries.get(e.id);
      try {
        for (const p of e.pics) { let b; try { b = await readPhoto(await picture(zip, p)); } catch { bad++; days.add(fullDate(e.date)); continue; } photos.push(await storePhoto(b)); }
        const there = e.places.length ? 'At ' + e.places.join(', ') : '', o = e.to === 'thought' ? { text: e.quote && (e.by || !e.had) ? e.quote : [e.head, e.body, !e.head && !e.body ? there : ''].filter(Boolean).join('\n\n'), by: e.by } : { text: e.line.trim(), note: [e.body !== e.line.trim() ? e.body : '', e.head && e.head !== e.line.trim() ? e.head : '', there !== 'At ' + e.line ? there : ''].filter(Boolean).join('\n\n') };
        const n = clean({ ...o, id: e.id, kind: e.to, date: e.date, photos, made: Date.now() - i, updated: was?.updated }); if (was?.sha) n.sha = was.sha; await saveEntry(n); done.push([n.id, was]);
      } catch { full = true; for (const p of photos) await run('photos', 'readwrite', o => o.delete(p)).catch(() => {}); break; }
    }
    working = false; const w = done.filter(([id]) => entries.get(id).kind === 'thought').length, m = done.length - w, l = found.left;
    const notes = [full && 'Your phone ran out of space, so the rest weren’t added. Free some up and choose the same ZIP again to carry on.', stop && !full && 'You stopped before the end. Choose the same ZIP again to carry on.', bad && `${count(bad, 'photo')} couldn’t be read, from ${days.size > 5 ? [...days].slice(0, 5).join(', ') + ' and other days' : and([...days])}. You can add ${bad === 1 ? 'it' : 'them'} by hand with Edit.`, l.odd && `${count(l.odd, 'page')} had no date and ${l.odd === 1 ? 'was' : 'were'} left out.`, (l.video || l.sound) && `The export has ${[l.video && count(l.video, 'video'), l.sound && count(l.sound, 'recording')].filter(Boolean).join(' and ')}. Kept can’t hold those, so keep them in Journal.`].filter(Boolean);
    if (!d.open) d.showModal();
    d.innerHTML = `${top('')}<p class="big">${done.length ? `${count(done.length, 'entry is', 'entries are')} in Kept` : 'Nothing was added'}</p><p class="soft">${[m && count(m, 'memory', 'memories'), w && `${w} in Words`].filter(Boolean).join(', ')}</p>${notes.map(n => `<p class="note">${n}</p>`).join('')}<div class="acts" style="margin-top:26px"><button class="go" data-x>Done</button>${done.length ? '<button data-undo>Undo</button>' : ''}</div>`;
    d.undo = async () => { for (const [id, was] of done) { const e = entries.get(id); if (!e) continue;
      if (busy || e.sha || was) await saveEntry({ ...e, deleted: true }); else { for (const p of e.photos) { await run('photos', 'readwrite', o => o.delete(p)); forget(p); } await run('entries', 'readwrite', o => o.delete(id)); entries.delete(id); } } };
    navigator.storage?.persist?.().catch(() => {}); if (w && !m) go('words'); else if (m && dated().length) { year = Math.max(...done.map(([id]) => entries.get(id)).filter(e => e.kind !== 'thought').map(Y)); go('look'); } else draw();
  };
  d.oninput = ev => { const f = ev.target.dataset.f, b = ev.target.closest('[data-j]'); if (f && b) found.es.find(e => e.id === b.dataset.j)[f] = ev.target.value; };
  d.onclick = async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) { if (working) { stop = true; b.disabled = true; } else d.close(); }
    else if ('in' in b.dataset) bring();
    else if ('undo' in b.dataset) { b.disabled = true; try { await d.undo(); } catch { return oops(); } d.close(); draw(); toast('Taken out again'); }
    else if (b.dataset.to) { const box = b.closest('[data-j]'); if (box) { const e = found.es.find(e => e.id === box.dataset.j); e.to = b.dataset.to; place(box, e); } else { fresh().forEach(e => e.to = b.dataset.to); d.querySelectorAll('[data-j]').forEach(x => place(x, found.es.find(e => e.id === x.dataset.j))); d.querySelectorAll('.allto [data-to]').forEach(x => x.setAttribute('aria-pressed', x === b)); } tally(); }
  };
  d.oncancel = ev => { if (working) { ev.preventDefault(); stop = true; } };
  d.onclose = () => { eye?.disconnect(); if (!working) { d.innerHTML = ''; zip = found = null; draw(); sync(); } };
  start(); d.showModal();
};
document.addEventListener('click', ev => { if (ev.target.closest('[data-journal]')) { if ($('backup').open) $('backup').close(); openJournal(); } });

/* ---------- a quote as a picture ---------- */
const SHAPE = { card: [1080, 1350, 'Card'], wall: [1170, 2532, 'Wallpaper'] };
/* Draws the words as large as they fit. Returns null when they can't fit at a readable size. */
const drawCardPic = async (text, by, shape) => {
  await Promise.all([500, 600].map(w => document.fonts.load(w + ' 40px Inter'))).catch(() => {});
  const [W, H] = SHAPE[shape], c = document.createElement('canvas'), F = 'Inter, -apple-system, system-ui, sans-serif'; c.width = W; c.height = H; const x = c.getContext('2d'), m = 104, wide = W - m * 2;
  const glow = (cx, cy, rad, col) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, col); g.addColorStop(1, col.slice(0, 7) + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  const base = x.createLinearGradient(0, 0, 0, H); base.addColorStop(0, '#184560'); base.addColorStop(.75, '#0F2B40'); x.fillStyle = base; x.fillRect(0, 0, W, H); glow(0, 0, W * 1.05, '#FF967466'); glow(W, H * .12, W * .9, '#78C2F73d');
  const parts = w => typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(w)].map(s => s.segment) : [...w];
  const wrap = () => { const out = []; for (const para of text.split('\n')) { if (!para.trim()) { if (out.length && out.at(-1) !== '') out.push(''); continue; } let l = '';
    for (let w of para.trim().split(/\s+/)) { if (l && x.measureText(l + ' ' + w).width > wide) { out.push(l); l = ''; } if (!l && x.measureText(w).width > wide) { let bit = ''; for (const g of parts(w)) { if (bit && x.measureText(bit + g).width > wide) { out.push(bit); bit = ''; } bit += g; } w = bit; } l = l ? l + ' ' + w : w; } out.push(l); } return out; };
  const top = shape === 'wall' ? H * .3 : m + 90, room = (shape === 'wall' ? H * .84 : H - m) - top - (by ? 110 : 0); let size = 92, lines, tall;
  for (; size >= 34; size -= 2) { x.font = `600 ${size}px ${F}`; lines = wrap(); tall = lines.reduce((t, l) => t + size * (l ? 1.3 : .6), 0); if (tall <= room) break; }
  if (size < 34) { c.width = 0; return null; }
  let y = top + (room - tall) / 2; x.fillStyle = '#FFD79A'; x.font = `600 150px ${F}`; x.fillText('\u201C', m - 8, y + 26); y += 40 - size * .1; x.fillStyle = '#F9F6F1'; x.font = `600 ${size}px ${F}`; x.textBaseline = 'top';
  for (const l of lines) { if (l) x.fillText(l, m, y); y += size * (l ? 1.3 : .6); }
  if (by) { x.fillStyle = '#FFD79A'; let s = 44; do x.font = `600 ${s}px ${F}`; while (x.measureText(by).width > wide && --s > 20); x.fillText(by, m, y + 36, wide); }
  const b = await jpeg(c, .93); c.width = 0; return new Blob([b], { type: 'image/jpeg' });
};
const shareCard = e => {
  const d = $('card-sheet'); let shape = 'card', url = '', file = null, round = 0, wait;
  d.innerHTML = `<div class="chead"><button class="glass rnd" data-x aria-label="Close">${ic('x')}</button><button class="go" data-send disabled>Save or share</button></div><div class="seg" role="group" aria-label="Shape">${Object.entries(SHAPE).map(([k, v]) => `<button data-shape="${k}" aria-pressed="${k === shape}">${v[2]}</button>`).join('')}</div>
    <div class="proof"><img alt="The picture" hidden><p class="soft" hidden>These words are too long for one picture. Shorten them below. Your entry stays as it is.</p></div>
    <label for="cText" class="note">Words on the picture. Changing them here doesn’t change your entry.</label><textarea id="cText" rows="4" maxlength="5000">${esc(e.text)}</textarea>`;
  const im = d.querySelector('img'), note = d.querySelector('.proof p'), send = d.querySelector('[data-send]');
  const make = async () => { const n = ++round, text = $('cText').value.trim(); send.disabled = true; let b = null; try { b = text ? await drawCardPic(text, e.by, shape) : null; } catch { toast('The picture couldn’t be made'); } if (n !== round || !d.open) return;
    if (url) URL.revokeObjectURL(url); url = ''; im.hidden = !b; note.hidden = !!b || !text; if (!b) { im.removeAttribute('src'); return; } file = new File([b], 'kept-words.jpg', { type: 'image/jpeg' }); url = URL.createObjectURL(b); im.src = url;  send.disabled = false; };
  $('cText').oninput = () => { send.disabled = true; clearTimeout(wait); wait = setTimeout(make, 350); };
  d.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if ('x' in b.dataset) return d.close(); if (b.dataset.shape) { shape = b.dataset.shape; d.querySelectorAll('[data-shape]').forEach(k => k.setAttribute('aria-pressed', k === b)); return make(); }
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (x) { if (x.name !== 'AbortError') toast('Sharing didn’t work. Try again.'); } } else { const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); } };
  d.onclose = () => { round++; clearTimeout(wait); im.removeAttribute('src'); if (url) URL.revokeObjectURL(url); d.innerHTML = ''; };
  d.showModal(); d.scrollTop = 0; step('making a card'); make();
};

/* ---------- a quiet look back ---------- */
/* One thing at a time and nothing else. Only the picture on show is ever loaded. */
const quiet = () => {
  const d = $('quiet'), seen = []; let at = -1, turning = false;
  const next = () => { const all = [...words(), ...live()], old = older(all), pool = old.length > 4 ? old : all, left = pool.filter(e => !seen.includes(e.id)), from = left.length ? left : pool, ws = from.filter(e => e.kind === 'thought'), ms = from.filter(e => e.kind !== 'thought'); return drawOne(ws.length && (!ms.length || Math.random() < .5) ? ws : ms, [], seen.at(-1)); };
  const lay = async () => { const e = entries.get(seen[at]), box = d.querySelector('.hush'); if (!e) return; const n = at; step(`quiet, ${e.kind}, ${count(e.photos.length, 'picture')}`, { reading: e.id, of: 'quiet' });
    box.querySelectorAll('img').forEach(i => i.removeAttribute('src')); const w = e.kind === 'thought' ? null : saidWith(e)[0];
    box.innerHTML = `${e.photos[0] && !noPics ? '<img alt="" hidden>' : ''}${e.kind === 'thought' ? `<p class="say1${e.text.length > 280 ? ' long' : ''}">${esc(e.text)}</p><small>${esc(e.by || fullDate(e.date))}</small>` : `<p class="say1">${esc(title(e))}</p>${w ? `<q>${esc(gist(w))}</q>` : e.note ? `<p class="more">${esc(e.note)}</p>` : ''}<small>${esc(span(e))}</small>`}`; box.className = 'hush ' + e.kind; d.scrollTop = 0; sweep();
    const i = box.querySelector('img'); if (i) { const u = await copyUrl(e.photos[0], 'm', () => d.open && at === n); if (u && at === n && i.isConnected) { i.src = u; i.hidden = false; } } };
  const turnTo = async by => { if (turning) return; if (by < 0 && at < 1) return; turning = true; const box = d.querySelector('.hush'), still = matchMedia('(prefers-reduced-motion:reduce)').matches; if (at >= 0 && !still) { box.classList.add('away'); await new Promise(r => setTimeout(r, 380)); }
    if (d.open) { at += by; if (at >= seen.length) { const e = next(); if (!e) { turning = false; return d.close(); } seen.push(e.id); } d.querySelector('.tip')?.classList.toggle('gone', at > 0); lay(); } turning = false; };
  d.innerHTML = `<button class="rnd" data-x aria-label="Close">${ic('x')}</button><div class="hush"></div><p class="tip">Tap for the next one</p>`;
  const behind = [...$('main').querySelectorAll('img[data-p]')]; behind.forEach(i => { near.unobserve(i); i.near = false; i.removeAttribute('src'); });
  d.onclick = ev => { if (ev.target.closest('[data-x]')) return d.close(); turnTo(ev.clientX < innerWidth * .22 ? -1 : 1); };
  d.onkeydown = e => { const n = { ArrowRight: 1, ' ': 1, ArrowLeft: -1 }[e.key]; if (n && !e.target.closest('[data-x]')) { e.preventDefault(); turnTo(n); } };
  d.onclose = () => { d.querySelectorAll('img').forEach(i => i.removeAttribute('src')); d.innerHTML = ''; step('quiet closed', { reading: '' }); draw(); behind.forEach(i => { if (i.isConnected) near.observe(i); }); sweep(); };
  d.showModal(); turnTo(1);
};
$('hushed').onclick = quiet;

/* ---------- handing over files ---------- */
const offer = (file, head, how) => {
  const d = $('ready'); d.innerHTML = `<h1>${esc(head)}</h1><p class="soft">${esc(how)}</p><div class="acts"><button class="go" id="shr">Save or share</button><button id="shx">Close</button></div>`;
  $('shx').onclick = () => d.close();
  $('shr').onclick = async () => {
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); d.close(); } catch (x) { if (x.name !== 'AbortError') toast('Sharing didn’t work. Try again.'); } }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); d.close(); }
  };
  d.showModal();
};

/* PDF pages are drawn as pictures, so names in any script come out right. */
class Pdf {
  constructor() { this.pages = []; this.W = 1240; this.H = 1754; this.m = 110; }
  async page() { await this.flush(); this.c = document.createElement('canvas'); this.c.width = this.W; this.c.height = this.H; this.x = this.c.getContext('2d'); this.x.fillStyle = '#fff'; this.x.fillRect(0, 0, this.W, this.H); this.y = this.m; }
  async flush() { if (this.c) { this.pages.push(await jpeg(this.c, .9)); this.c.width = 0; this.c = null; } }
  async need(h) { if (!this.c || this.y + h > this.H - this.m) await this.page(); }
  async text(s, size, o = {}) {
    const { weight = 400, color = '#17171A', left = 0, gap = 0 } = o, w = this.W - 2 * this.m - left, set = () => { this.x.font = `${weight} ${size}px Inter, sans-serif`; this.x.fillStyle = color; this.x.textBaseline = 'top'; };
    await this.need(size * 1.4); set(); const lines = [];
    for (const para of String(s).split('\n')) { let l = ''; for (let word of para.split(' ')) { while (this.x.measureText(word).width > w) { let n = word.length; while (n > 1 && this.x.measureText(word.slice(0, n)).width > w) n--; if (l) { lines.push(l); l = ''; } lines.push(word.slice(0, n)); word = word.slice(n); } const t = l ? l + ' ' + word : word; if (this.x.measureText(t).width > w && l) { lines.push(l); l = word; } else l = t; } lines.push(l); }
    for (const l of lines) { await this.need(size * 1.4); set(); this.x.fillText(l, this.m + left, this.y); this.y += size * 1.4; } this.y += gap;
  }
  async image(id, maxW, maxH, left = 0) {
    const u = await photoUrl(id); if (!u) return; const i = new Image(); i.src = u; try { await i.decode(); } catch { return; }
    const k = Math.min(maxW / i.naturalWidth, maxH / i.naturalHeight, 1.5), w = i.naturalWidth * k, h = i.naturalHeight * k; await this.need(h + 10);
    this.x.drawImage(i, this.m + left, this.y, w, h); this.y += h + 26;
  }
  async file(name) {
    await this.flush(); const en = new TextEncoder(), out = [], off = []; let at = 0;
    const w = v => { const b = typeof v === 'string' ? en.encode(v) : v; out.push(b); at += b.length; }, obj = (n, ...v) => { off[n] = at; w(n + ' 0 obj\n'); v.forEach(w); w('\nendobj\n'); }, N = this.pages.length;
    w('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${N}/Kids[${this.pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`);
    this.pages.forEach((p, i) => { const a = 3 + i * 3, s = 'q 595 0 0 842 0 0 cm /I Do Q'; obj(a, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${a + 1} 0 R>>>>/Contents ${a + 2} 0 R>>`); obj(a + 1, `<</Type/XObject/Subtype/Image/Width ${this.W}/Height ${this.H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.length}>>stream\n`, p, '\nendstream'); obj(a + 2, `<</Length ${s.length}>>stream\n${s}\nendstream`); });
    const x = at, n = 3 + N * 3; w(`xref\n0 ${n}\n0000000000 65535 f \n` + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new File(out, name, { type: 'application/pdf' });
  }
}
const making = async (btn, fn) => { const b = btn.querySelector('span') || btn, t = b.textContent; btn.disabled = true; b.textContent = 'Making…'; try { await Promise.all([400, 500, 600].map(w => document.fonts.load(w + ' 20px Inter'))); await fn(); } catch { toast('The PDF couldn’t be made'); } b.textContent = t; btn.disabled = false; };
$('pdf').onclick = () => making($('pdf'), async () => {
  const p = new Pdf(), es = live().filter(e => Y(e) === year).sort((a, b) => -byNew(a, b)), by = MON.map((_, m) => es.filter(e => M(e) === m)), f = five(year), max = Math.max(...by.map(b => stackOf(b, f)));
  await p.page(); p.x.fillStyle = '#F5F5F6'; p.x.fillRect(0, 0, p.W, p.H); p.y = 170; await p.text(yearDoc(year)?.name || `Your ${year}`, 92, { weight: 700, gap: 10 }); if (yearDoc(year)?.name) await p.text(String(year), 40, { color: '#66666F' });
  const cw = (p.W - 2 * p.m) / 12, h = Math.min(56, 960 / max - 6);
  by.forEach((b, m) => { let up = 0; b.forEach(e => { const u = size(e, f), t = u * (h + 6) - 6; up += t + 6; p.x.globalAlpha = u > 1 ? 1 : .55; p.x.fillStyle = INK[e.kind]; p.x.beginPath(); p.x.roundRect(p.m + m * cw + 4, 1546 - up, cw - 10, t, Math.min(14, h / 2.5)); p.x.fill(); }); p.x.globalAlpha = 1; p.x.fillStyle = '#66666F'; p.x.font = '400 28px Inter, sans-serif'; p.x.fillText(MON[m][0], p.m + m * cw + cw / 2 - 12, 1556); });
  await p.page(); if (f.size) { await p.text(`What made ${year}`, 50, { weight: 500, gap: 8 }); for (const e of fiveOf(year)) await p.text(title(e), 32, { weight: 500, left: 52, gap: 6 }); p.y += 40; }
  for (const [m, b] of by.entries()) if (b.length) { await p.need(170); await p.text(MON[m], 50, { weight: 500, gap: 8 });
    for (const e of b) { await p.need(110); p.x.fillStyle = INK[e.kind]; p.x.beginPath(); p.x.roundRect(p.m, p.y + 9, 24, 24, 8); p.x.fill();
      await p.text((e.star ? '★ ' : '') + title(e), 32, { weight: 500, left: 52 }); await p.text(span(e), 24, { color: '#66666F', left: 52, gap: 6 }); if (e.who?.length) await p.text('With ' + and(e.who), 26, { left: 52, gap: 6 }); if (e.note) await p.text(e.note, 26, { left: 52, gap: 8 }); for (const l of e.later || []) await p.text(`${fullDate(l.at)}: ${l.text}`, 26, { left: 52, gap: 8, color: '#44444C' }); for (const id of e.photos) await p.image(id, 720, 520, 52); p.y += 20; } p.y += 30; }
  const ss = sessions().filter(e => Y(e) === year);
  if (ss.length) { await p.need(260); await p.text('Activity', 50, { weight: 500, gap: 8 }); await p.text(`${mins(sum(ss, 'mins'))} in all`, 32, { left: 52, weight: 500 }); for (const [k, xs] of split(ss)) await p.text(`${ACT[k]}: ${mins(sum(xs, 'mins'))}${sum(xs, 'km') ? `, ${big(sum(xs, 'km'))} km` : ''}, ${times(xs.length)}`, 28, { left: 52 }); }
  offer(await p.file(`my-${year}.pdf`), `Your ${year} is ready`, 'Save it to Files, or print it from the share menu.');
});
$('casPdf').onclick = () => making($('casPdf'), async () => {
  const p = new Pdf(), es = casItems(), f = $('from').value, t = $('to').value; await p.page();
  await p.text('Record of activities for CAS', 52, { weight: 600, gap: 6 }); await p.text(f || t ? `${f ? 'From ' + fullDate(f) : 'Up'} ${t ? 'to ' + fullDate(t) : 'onwards'}` : 'All dates', 28, { color: '#66666F', gap: 26 });
  let n = 0; for (const e of es) { e._n = ++n; await p.need(120); await p.text(`${n}. ${title(e)}`, 31, { weight: 600 }); await p.text([span(e), e.type, e.role, e.org, e.level].filter(Boolean).join('; '), 26, { left: 40 }); if (e.note) await p.text(e.note, 25, { left: 40 }); if (!e.photos.length) await p.text('Proof not attached', 24, { left: 40, color: '#9A3F3F' }); p.y += 22; }
  for (const [i, e] of es.entries()) { delete e._n; for (const id of e.photos) { await p.page(); await p.text(`Certificate for item ${i + 1}: ${title(e)}`, 28, { weight: 500, gap: 20 }); await p.image(id, p.W - 2 * p.m, p.H - p.y - p.m - 20); } }
  offer(await p.file('cas-record.pdf'), 'Your CAS record is ready', 'The list comes first, then each certificate on its own page.');
});

/* ---------- moving around ---------- */
const years = () => { const n = new Date().getFullYear(); document.querySelectorAll('.yr').forEach(y => { y.innerHTML = `<button data-y="-1" aria-label="Previous year">${ic('left')}</button>${year}<button data-y="1" aria-label="Next year"${year >= n ? ' disabled' : ''}>${ic('right')}</button>`; }); };
const draw = () => { years(); drawStatus(); ({ timeline: drawTimeline, look: drawLook, sport: drawSport, words: drawWords })[tab](); };
const TABS = ['look', 'timeline', 'words', 'sport'];
const go = t => {
  step('tab ' + t, { tab: t });
  const turn = () => { tab = t; toastEl.hidden = true; picking = null; document.body.classList.remove('picking'); $('wBar').hidden = true; listKey = ''; if (t === 'words') feature(); if (t === 'look') { repick(); fall = true; month = picked = null; } if (t === 'sport') { sMore = false; } for (const s of TABS) $(s === 'words' ? 'words-page' : s).hidden = s !== t; $('ind').style.transform = `translateX(${TABS.indexOf(t) * 100}%)`; document.body.dataset.at = t; document.querySelectorAll('nav [data-tab]').forEach(b => b.dataset.tab === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); $('main').scrollTop = 0; draw(); };
  if (t !== tab && document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const v = document.startViewTransition(turn); v.ready?.catch(() => {}); v.finished?.catch(() => {}); } else turn();
};
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => go(b.dataset.tab));
document.addEventListener('click', e => { const o = e.target.closest('[data-open]'), y = e.target.closest('[data-y]'); if (o) { const e = entries.get(o.dataset.open); if (tab === 'sport' || e?.kind === 'sport' && !e.star || (tab === 'timeline' && filter === 'work' && $('casOnly').checked)) openEntry(o.dataset.open); else openMemory(o); } if (y) { year += +y.dataset.y; fall = true; month = picked = null; draw(); } });
addEventListener('online', () => sync());
let left = 0, day = iso(); // a date picked for backfilling doesn't linger into the next day's entries
document.addEventListener('visibilitychange', () => { if (document.hidden) { left = Date.now(); if ($('ritual').open) $('ritual').keep(); } else { if (Date.now() - left > 18e5 && !$('line').value && !fresh.length) when = ''; if ($('compose').open) drawAdd(); if (day !== iso()) { day = iso(); picked = null; if (!document.querySelector('dialog[open]')) draw(); } if (tab === 'words' && !picking && !document.querySelector('dialog[open]') && Date.now() - left > 60000) { feature(); if ($('main').scrollTop < 400) drawWords(); } if (tab === 'look' && !document.querySelector('dialog[open]') && Date.now() - left > 10000 && $('main').scrollTop < 400) { repick(); drawLook(); }
  if (pending() || state) sync(); else drawStatus(); } });

(async () => {
  try { idb = await openDb(); for (const e of await all('entries')) entries.set(e.id, e); conf = await get('meta', 'conf') || null; last = await get('meta', 'last') || 0; declined = new Set(await get('meta', 'names-no') || []); lastNames = await get('meta', 'names-undo') || null; learned = new Set(await get('meta', 'labels') || []); }
  catch { document.body.innerHTML = '<p style="padding:60px 24px">Kept can’t store anything here. Turn off Private Browsing, or open it from your Home Screen.</p>'; return; }
  try { const d = JSON.parse(localStorage.getItem('kept-draft')); if (d) { $('line').value = d.text || ''; $('who').value = str(d.who); $('by').value = str(d.by); when = isDate(d.when) ? d.when : ''; kind = ['work', 'thought'].includes(d.kind) ? d.kind : 'life'; if (d.kind === 'sport') d.chosen = false; chosen = !!d.chosen; fresh = (d.fresh || []).filter(okId); if (!d.text && !fresh.length) when = ''; } } catch {}
  if (!dated().some(e => Y(e) === year) && dated().length) year = Math.max(...dated().map(Y));
  step(`${count(entries.size, 'entry', 'entries')}, ${conf ? 'backup on' : 'no backup'}`);
  go(fell && TABS.includes(fell.tab) ? fell.tab : 'look'); sync();
  if (fell) { $('fell').innerHTML = `<div class="fell"><strong>Kept closed by itself</strong><p>${simple && (fell.tab === 'words' || fell.of === 'thought') ? 'It happened while a post was open. Words now open on their edit page, so you can read, change and move them.' : fell.reading ? 'It happened while a post was open. Posts now open without their picture until you ask for it, so you can read, edit and move them.' : 'You’re back where you were.'} Nothing you saved is lost.</p><div class="acts"><button data-fell>What happened</button><button data-unfell>Hide</button></div></div>`;
    if (fell.reading) setTimeout(() => { const b = document.querySelector(`#wList [data-word="${CSS.escape(fell.reading)}"], #list [data-open="${CSS.escape(fell.reading)}"]`); if (b) { b.scrollIntoView({ block: 'center' }); $('main').scrollTop -= 1; toast('This is the one you were opening'); } }, 700); }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
