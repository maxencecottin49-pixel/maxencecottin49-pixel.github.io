/* Plateau — utilitaires */
'use strict';
var Views = {};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = (o) => JSON.parse(JSON.stringify(o));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function debounce(fn, ms) {
  let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  d.flush = (...a) => { clearTimeout(t); fn(...a); };
  return d;
}

/* ---- Dates (fr-FR) ---- */
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MONTHS_S = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const DAYS_S = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const pad = (n) => String(n).padStart(2, '0');
function toDate(v) { if (!v) return null; if (v instanceof Date) return v; const s = String(v); return new Date(s.length === 10 ? s + 'T00:00' : s); }
function isoDate(d) { d = toDate(d); return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : ''; }
function isoLocal(d) { d = toDate(d); return d ? `${isoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}` : ''; }
const fmt = {
  date(v) { const d = toDate(v); return d ? `${d.getDate()} ${MONTHS_S[d.getMonth()]} ${d.getFullYear()}` : '—'; },
  dateLong(v) { const d = toDate(v); return d ? `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '—'; },
  dayMonth(v) { const d = toDate(v); return d ? `${d.getDate()} ${MONTHS_S[d.getMonth()]}` : ''; },
  time(v) { const d = toDate(v); return d ? `${pad(d.getHours())}h${pad(d.getMinutes())}` : ''; },
  money(n) { n = Number(n) || 0; return n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 }); },
  size(b) { if (!b) return ''; const u = ['o', 'Ko', 'Mo', 'Go']; let i = 0; while (b >= 1024 && i < 3) { b /= 1024; i++; } return `${b.toFixed(i ? 1 : 0)} ${u[i]}`; },
  dur(s) { s = Math.round(Number(s) || 0); return s >= 60 ? `${Math.floor(s / 60)} min ${pad(s % 60)}` : `${s} s`; },
  rel(v) {
    const d = toDate(v); if (!d) return '';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const dd = new Date(d); dd.setHours(0, 0, 0, 0);
    const n = Math.round((dd - today) / 864e5);
    if (n === 0) return "aujourd'hui"; if (n === 1) return 'demain'; if (n === -1) return 'hier';
    return n > 0 ? `dans ${n} j` : `il y a ${-n} j`;
  },
  ago(v) {
    const d = toDate(v); if (!d) return ''; const s = (Date.now() - d) / 1000;
    if (s < 60) return "à l'instant"; if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`; return fmt.date(d);
  }
};
function daysUntil(v) { const d = toDate(v); if (!d) return null; const t = new Date(); t.setHours(0, 0, 0, 0); const x = new Date(d); x.setHours(0, 0, 0, 0); return Math.round((x - t) / 864e5); }

/* ---- Icônes (tracés maison, 24×24) ---- */
const ICONS = {
  up: 'M6 15l6-6 6 6', inbox: 'M4 13l2.5-8h11L20 13v6H4z M4 13h5l1 2.5h4L15 13h5', sliders: 'M4 7h9 M17 7h3 M15 5v4 M4 12h3 M11 12h9 M9 10v4 M4 17h11 M19 17h1 M17 15v4',
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  clap: 'M4 11h16v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z M4 11 3.4 7.7a1 1 0 0 1 .8-1.2l13.8-2.4a1 1 0 0 1 1.2.8L19.7 7.5z M8.2 5.8l2.6 3.5 M13.2 4.9l2.6 3.5 M7.5 11l2.5 3 M12.5 11l2.5 3',
  calendar: 'M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5',
  mail: 'M3 6h18v12H3z M3 7l9 6 9-6',
  book: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  music: 'M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  users: 'M15 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1 M8.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M22 20v-1a4 4 0 0 0-3-3.8 M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
  faders: 'M6 3v18 M12 3v18 M18 3v18 M3.5 8h5 M9.5 15h5 M15.5 6h5',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20.5 20.5l-4.5-4.5',
  plus: 'M12 5v14 M5 12h14',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
  x: 'M6 6l12 12 M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  right: 'M9 6l6 6-6 6', left: 'M15 6l-6 6 6 6', down: 'M6 9l6 6 6-6',
  edit: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  expand: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5',
  external: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
  play: 'M7 4.5v15l12.5-7.5z', pause: 'M7 4h3.5v16H7z M13.5 4H17v16h-3.5z',
  file: 'M6 3h8l5 5v13H6z M14 3v5h5',
  folder: 'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  send: 'M4 12L20 4l-5 16-3.5-6.5z M11.5 13.5L20 4',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  bell: 'M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z M10 21h4',
  camera: 'M3 7h12v10H3z M15 10.5l6-3v9l-6-3',
  image: 'M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15 9.5h.01',
  palette: 'M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2s-1-2 0-3h3a4 4 0 0 0 4-4c0-5-4-9-9-9z M7.5 11h.01 M10 7.5h.01 M15 7.5h.01',
  plan: 'M3 4h18v16H3z M3 12h8 M11 4v9 M15 12v8 M15 16h6',
  list: 'M9 6h12 M9 12h12 M9 18h12 M4 6h.01 M4 12h.01 M4 18h.01',
  clipboard: 'M8.5 3h7v3h-7z M7 4.5H5V21h14V4.5h-2 M8 11h8 M8 15h6',
  box: 'M3 8l9-5 9 5v8l-9 5-9-5z M3 8l9 5 9-5 M12 13v8',
  star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4l-5.5 2.9 1-6.2L3 9.7l6.2-.9z',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  scissors: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M20 4L8.1 15.9 M14.5 14.5L20 20 M8.1 8.1L12 12',
  down: 'M6 9l6 6 6-6', shuffle: 'M4 7h3.5l9 10H20 M4 17h3.5l2.6-2.9 M13.6 9.9L16.5 7H20 M17.5 4.5L20 7l-2.5 2.5 M17.5 14.5L20 17l-2.5 2.5',
  download: 'M12 4v12 M7 11l5 5 5-5 M5 20h14',
  upload: 'M12 20V8 M7 13l5-5 5 5 M5 4h14',
  grip: 'M9 6h.01 M15 6h.01 M9 12h.01 M15 12h.01 M9 18h.01 M15 18h.01',
  copy: 'M8 8h12v12H8z M16 8V4H4v12h4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  printer: 'M6 9V3h12v6 M6 18H4v-7h16v7h-2 M7 14h10v7H7z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M5 11a7 7 0 0 0 14 0 M12 18v3',
  bulb: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4',
  euro: 'M17 6.5a6 6 0 1 0 0 11 M4 10h9 M4 14h9',
  pin: 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z M12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  wave: 'M2 12h2.5l2-6 3 12 3-15 3 15 2.5-6H22',
  note: 'M5 4h14v11l-5 5H5z M14 20v-5h5',
  undo: 'M9 14 4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5 M20 9H10a6 6 0 0 0 0 12h3',
  rotate: 'M20 11a8 8 0 1 0-2.3 5.7 M20 4v7h-7',
  sync: 'M20 11a8 8 0 0 0-14.9-3 M4 4v4h4 M4 13a8 8 0 0 0 14.9 3 M20 20v-4h-4',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
  tag: 'M3 12V4h8l10 10-8 8z M7.5 8h.01',
  video: 'M3 6h13v12H3z M16 10l5-3v10l-5-3',
  layers: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5',
  zoomin: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20.5 20.5l-4.5-4.5 M8 11h6 M11 8v6',
  zoomout: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20.5 20.5l-4.5-4.5 M8 11h6',
  fit: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  key: 'M14 10a4 4 0 1 0-3.5 4L9 15.5V18H6.5v2.5H3V17l6.5-6.5A4 4 0 0 0 14 10z M15.5 8.5h.01'
};
function icon(name, cls = '') {
  const fill = name === 'play' || name === 'pause';
  return `<svg class="i ${fill ? 'fill' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name] || ICONS.file}"/></svg>`;
}

/* ---- Construction DOM ---- */
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sv == null) continue; if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
function frag(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

/* ---- Markdown (sous-ensemble utile) ---- */
function md(src, opts = {}) {
  const lines = String(src || '').replace(/\r/g, '').split('\n');
  let out = '', i = 0;
  const inline = (s) => {
    let t = esc(s);
    const codes = [];
    t = t.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img alt="$1" src="$2">');
    t = t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => {
      const exists = opts.resolveWiki ? opts.resolveWiki(target) : null;
      return `<a href="#" class="wikilink ${exists ? '' : 'missing'}" data-wiki="${esc(target)}">${label || target}</a>`;
    });
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    t = t.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    t = t.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    t = t.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${codes[n]}</code>`);
    return t;
  };
  while (i < lines.length) {
    let l = lines[i];
    if (/^```/.test(l)) { let code = ''; i++; while (i < lines.length && !/^```/.test(lines[i])) code += lines[i++] + '\n'; i++; out += `<pre><code>${esc(code)}</code></pre>`; continue; }
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { const n = m[1].length; out += `<h${n}>${inline(m[2])}</h${n}>`; i++; continue; }
    if (/^(-{3,}|\*{3,})\s*$/.test(l)) { out += '<hr>'; i++; continue; }
    if (/^>\s?/.test(l)) { let q = ''; while (i < lines.length && /^>\s?/.test(lines[i])) q += lines[i++].replace(/^>\s?/, '') + '\n'; out += `<blockquote>${md(q, opts)}</blockquote>`; continue; }
    if (/^\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const row = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = row(l); i += 2; let body = '';
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) body += '<tr>' + row(lines[i++]).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>';
      out += `<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`; continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l); let items = '';
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        let t = lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, '');
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i])) t += ' ' + lines[i++].trim();
        const task = t.match(/^\[( |x)\]\s+(.*)/i);
        items += task ? `<li class="task"><input type="checkbox" disabled ${task[1] !== ' ' ? 'checked' : ''}> ${inline(task[2])}</li>` : `<li>${inline(t)}</li>`;
      }
      out += ordered ? `<ol>${items}</ol>` : `<ul>${items}</ul>`; continue;
    }
    if (!l.trim()) { i++; continue; }
    let p = l; i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>|```|\s*([-*]|\d+\.)\s+|\|)/.test(lines[i])) p += ' ' + lines[i++];
    out += `<p>${inline(p)}</p>`;
  }
  return out;
}

/* ---- Médias en ligne ---- */
function parseVideoURL(url) {
  if (!url) return null;
  let m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (m) return { provider: 'YouTube', id: m[1], thumb: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` };
  m = url.match(/vimeo\.com\/(?:.*\/)?(\d{6,})/);
  if (m) return { provider: 'Vimeo', id: m[1], thumb: `https://vumbnail.com/${m[1]}.jpg` };
  m = url.match(/instagram\.com\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]{5,})/i);
  if (m) return { provider: 'Instagram', id: m[2], kind: /^reel/i.test(m[1]) ? 'reel' : m[1].toLowerCase(), thumb: null, vertical: true };
  m = url.match(/instagram\.com\/share\/(?:reels?\/|p\/)?([\w-]{5,})/i);
  if (m) return { provider: 'Instagram', id: m[1], kind: 'share', thumb: null, vertical: true };
  if (/\.(mp4|mov|m4v|webm)(\?|$)/i.test(url)) return { provider: 'Fichier', id: url, thumb: null };
  return null;
}
function videoEmbedURL(v, autoplay = true) {
  if (!v) return null;
  if (v.provider === 'YouTube') return `https://www.youtube-nocookie.com/embed/${v.id}?rel=0${autoplay ? '&autoplay=1' : ''}`;
  if (v.provider === 'Vimeo') return `https://player.vimeo.com/video/${v.id}${autoplay ? '?autoplay=1' : ''}`;
  if (v.provider === 'Instagram' && v.kind !== 'share') return `https://www.instagram.com/${v.kind === 'reel' ? 'reel' : v.kind}/${v.id}/embed/`;
  return null;
}
function domainOf(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } }
function isImageURL(u) { return /\.(png|jpe?g|gif|webp|avif|heic)(\?|$)/i.test(u || ''); }
function fileURL(path) { if (!path) return ''; if (/^(https?|blob|data|file):/.test(path)) return path; return 'file://' + path.split('/').map(encodeURIComponent).join('/'); }

function download(name, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function toCSV(rows, cols) {
  const q = (v) => { v = String(v ?? ''); return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  return '﻿' + [cols.map((c) => q(c.label)).join(';'), ...rows.map((r) => cols.map((c) => q(typeof r[c.key] === 'boolean' ? (r[c.key] ? 'oui' : 'non') : r[c.key])).join(';'))].join('\n');
}
function fill(tpl, vars) { return String(tpl || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (vars[k] != null && vars[k] !== '' ? vars[k] : `{{${k}}}`)); }
function slugify(s) { return norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'document'; }
function isEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim()); }
