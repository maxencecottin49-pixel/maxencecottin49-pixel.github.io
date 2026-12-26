/* Plateau — montage rapide d'une case : de courts extraits de ses vidéos, mis bout à bout. Il passe en boucle en haut de la case. */
'use strict';

const Montage = (() => {
  const R = { '9:16': 9 / 16, '4:5': 0.8, '1:1': 1, '16:9': 16 / 9 }, OUT = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '16:9': [1920, 1080] };
  const has = (c) => !!(c.montage && c.montage.clips && c.montage.clips.length), ratio = (c) => R[(c.montage || {}).r] || 9 / 16;
  const dur = (c) => c.montage.clips.reduce((s, k) => s + k.end - k.t, 0);
  const itemOf = (c, k) => c.inspirations.find((x) => x.id === k.it) || (Cases.find(k.it) || {}).it;
  const thumb = (c, k) => { const it = itemOf(c, k); if (!it) return ''; const m = (k.t + k.end) / 2, s = (it.shots || []).find((x) => m >= x.t && m < x.end); return (s && s.thumb) || it.thumb || ''; };

  /* Image utile d'un extrait : sans les bandes noires ou floues que la vidéo ajoute autour */
  const rect = (c, k) => { const it = itemOf(c, k), m = (k.t + k.end) / 2, s = it && (it.shots || []).find((x) => m >= x.t && m < x.end); return (s && s.r) || [0, 0, 1, 1]; };
  function place(v, c, k) { // la zone utile remplit le cadre
    const it = itemOf(c, k); if (!it) return; const r = rect(c, k), a = it.ar || 9 / 16, q = ratio(c); let W, H; if (a * r[2] / r[3] > q) { H = 1 / r[3]; W = H * a / q; } else { W = 1 / r[2]; H = W * q / a; }
    Object.assign(v.style, { width: W * 100 + '%', height: H * 100 + '%', left: (-r[0] * W - (r[2] * W - 1) / 2) * 100 + '%', top: (-r[1] * H - (r[3] * H - 1) / 2) * 100 + '%' });
  }
  async function trimBands(c) {
    if (!Bridge.native) return; let n = 0;
    for (const { it } of pool(c)) {
      if (it.move) (it.shots || []).forEach((s) => { const m = (s.t + s.end) / 2, p = [it.move.res, it.move.pov].find((x) => m >= x.t && m < x.end); if (p) { s.r = p.r; n++; } });
      const S = (it.shots || []).filter((s) => !s.off && s.r === undefined); if (!S.length) continue;
      const F = (await Bridge.call('videoFrames', { path: it.path, at: S.flatMap((s) => [0.25, 0.5, 0.75].map((k) => s.t + (s.end - s.t) * k)), w: 200 }).catch(() => ({ frames: [] }))).frames; const G = []; for (const f of F) G.push({ t: f.t, g: await Kind.gray(f.u) });
      const mid = (b) => Math.abs(b[0] + b[2] / 2 - 0.5) < 0.04 && Math.abs(b[1] + b[3] / 2 - 0.5) < 0.04 && b[2] > 0.96 && b[3] < 0.92 && b[3] > 0.25, B = S.map((s) => { const l = G.filter((x) => x.g && x.t >= s.t && x.t < s.end).map((x) => x.g); return l.length ? Kind.box(l) : [0, 0, 1, 1]; });
      S.forEach((s, i) => { const near = B.filter((b) => mid(b) && Math.abs(b[3] - B[i][3]) < 0.05).length; s.r = mid(B[i]) && near > 1 ? B[i].map((x) => +x.toFixed(4)) : null; });
      if (it.auto === 'photos') { const ok = S.filter((s) => s.r).sort((a, b) => a.r[3] - b.r[3]), m = ok.length && ok[ok.length >> 1].r; const t0 = Math.min(...S.filter((s) => (it.still || []).includes(s.id)).map((s) => s.t)); if (m) S.forEach((s) => { if (s.t >= t0 - 0.05) s.r = m; }); }
      n++;
    }
    if (n) save(); return n;
  }

  /* Lecteur : deux vidéos qui se relaient, la suivante est toujours prête */
  function player(host, c, o = {}) {
    const V = [0, 1].map(() => { const v = h('video', { playsinline: true, preload: 'auto' }); v.muted = o.muted !== false; return v; }), src = new Map(); host.append(...V);
    let L = [], act = 0, cur = 0, ready = -1, on = false, dead = false, turn = 0;
    const url = async (k) => { if (!src.has(k.it)) { const it = itemOf(c, k); src.set(k.it, it ? await Cases.src(it).catch(() => '') : ''); } return src.get(k.it); };
    const put = async (n, i, t) => { const k = L[i], v = V[n]; if (!k) return; const u = await url(k); if (dead || !u) return; if (v.dataset.u !== u) { v.dataset.u = u; v.src = u; } const go = () => { place(v, c, k); v.currentTime = (t ?? k.t) + 0.01; }; v.readyState >= 1 ? go() : v.addEventListener('loadedmetadata', go, { once: true }); };
    const show = (n) => { act = n; V[n].classList.add('on'); V[1 - n].classList.remove('on'); };
    const prep = () => { if (L.length < 2) { ready = -1; return; } const i = (cur + 1) % L.length; ready = i; put(1 - act, i); };
    const P = {
      get i() { return cur; }, get playing() { return on; }, get at() { const k = L[cur]; return k ? L.slice(0, cur).reduce((s, x) => s + x.end - x.t, 0) + clamp(V[act].currentTime - k.t, 0, k.end - k.t) : 0; },
      set(list) { L = list; if (cur >= L.length) cur = 0; }, fit() { if (L[cur]) place(V[act], c, L[cur]); if (L[ready]) place(V[1 - act], c, L[ready]); },
      async seek(i, t) { const m = ++turn; cur = clamp(i, 0, Math.max(0, L.length - 1)); await put(act, cur, t); if (m !== turn || dead) return; show(act); prep(); if (on) V[act].play().catch(() => {}); o.onClip && o.onClip(cur); },
      play() { if (!L.length) return; on = true; V[act].play().catch(() => {}); }, pause() { on = false; V.forEach((v) => v.pause()); }, mute(m) { V.forEach((v) => { v.muted = m; }); },
      time: () => V[act].currentTime, off() { dead = true; V.forEach((v) => { v.pause(); v.removeAttribute('src'); v.load(); }); }
    };
    const tick = () => { if (dead) return; const k = L[cur], v = V[act]; o.onTick && o.onTick(P);
      if (on && k && v.readyState > 1 && (v.currentTime >= k.end - 0.03 || v.ended)) {
        if (L.length === 1) { v.currentTime = k.t; v.play().catch(() => {}); }
        else if (cur === L.length - 1 && o.once) { P.pause(); P.seek(0); o.onEnd && o.onEnd(); }
        else { const n = 1 - act; cur = (cur + 1) % L.length; if (ready !== cur) put(n, cur); V[act].pause(); show(n); V[n].play().catch(() => {}); prep(); o.onClip && o.onClip(cur); }
      } requestAnimationFrame(tick); };
    requestAnimationFrame(tick); return P;
  }
  /* Montage qui tourne en boucle, sans le son ; il ne joue que quand on le voit */
  const loops = new WeakMap();
  function loop(c) { const el = h('span', { class: 'mo-loop' }, h('img', { src: thumb(c, c.montage.clips[0]), alt: '' })); loops.set(el, c); return el; }
  function watch(root) {
    const live = new Map(), io = new IntersectionObserver((es) => es.forEach((e) => { const el = e.target; let p = live.get(el); if (e.isIntersecting) { if (!p) { const c = loops.get(el); p = player(el, c); p.set(c.montage.clips); live.set(el, p); p.seek(0).then(() => p.play()); } else p.play(); } else if (p) p.pause(); }), { threshold: 0.2 });
    root.querySelectorAll('.mo-loop').forEach((x) => io.observe(x)); return () => { io.disconnect(); live.forEach((p) => p.off()); };
  }

  /* Les plans disponibles, par vidéo */
  const pool = (c) => c.inspirations.filter((x) => Cases.isVideo(x) && x.path).map((it) => ({ it, shots: (it.shots || []).filter((s) => !s.off && s.end - s.t > 0.15).length ? it.shots.filter((s) => !s.off && s.end - s.t > 0.15) : [{ id: 'all', t: 0, end: Math.min(it.dur || 3, 3), thumb: it.thumb }] }));

  function open(c) {
    const M = c.montage = c.montage || { r: '9:16', son: false, clips: [] }, start = JSON.stringify(M); let sel = 0, z = 60, dirty = false;
    const ed = Editor.open({ title: 'Montage', sub: c.title, cls: 'mo', tools: Bridge.native ? h('button', { class: 'btn', html: icon('download') + 'Créer la vidéo', onclick: (e) => out(e.currentTarget) }) : null, onClose: () => { document.removeEventListener('keydown', keys); P.off(); if (!M.clips.length) delete c.montage; if (JSON.stringify(c.montage || null) !== start) save(); App.rerender(); } });
    const stage = h('div', { class: 'mo-stage' }), view = h('div', { class: 'ed-view' }, stage), time = h('span', { class: 'num ed-time' }), play = h('button', { class: 'btn icon primary', title: 'Lecture (Espace)', html: icon('play') });
    const line = h('div', { class: 'mo-line' }), head = h('div', { class: 'mo-head' }), wrap = h('div', { class: 'mo-tl' }, line), side = h('aside', { class: 'ed-panel' }), tip = h('p', { class: 'mo-none' }, 'Touche un plan à droite pour commencer.');
    const P = player(stage, c, { once: true, muted: !M.son, onTick: () => { const t = P.at; head.style.left = 12 + t * z + sel_gap(t) + 'px'; time.textContent = `${Cuts.s1(t)} / ${Cuts.s1(M.clips.length ? dur(c) : 0)}`; }, onEnd: () => { play.innerHTML = icon('play'); }, onClip: () => {} });
    const sel_gap = (t) => { let s = 0, i = 0; for (; i < M.clips.length - 1; i++) { s += M.clips[i].end - M.clips[i].t; if (t < s) break; } return i * 4; };
    const toggle = () => { if (!M.clips.length) return; if (P.playing) { P.pause(); play.innerHTML = icon('play'); } else { P.play(); play.innerHTML = icon('pause'); } }; play.onclick = toggle;
    const ch = () => { dirty = true; M.file = ''; save(); P.set(M.clips); };
    const add = (it, s) => { const L = Math.min(s.end - s.t, 2.5); M.clips.splice(M.clips.length ? sel + 1 : 0, 0, { id: uid('k'), it: it.id, t: +s.t.toFixed(2), end: +(s.t + L).toFixed(2) }); sel = M.clips.length > 1 ? sel + 1 : 0; ch(); paint(); P.seek(sel); };
    const del = () => { if (!M.clips.length) return; M.clips.splice(sel, 1); sel = clamp(sel, 0, Math.max(0, M.clips.length - 1)); ch(); paint(); if (M.clips.length) P.seek(sel); else { P.pause(); stage.querySelectorAll('video').forEach((v) => v.classList.remove('on')); } };
    const cut = () => { const i = P.i, k = M.clips[i], t = P.time(); if (!k || t < k.t + 0.15 || t > k.end - 0.15) { toast('Avance un peu dans l’extrait', 'La coupe se fait là où est la tête de lecture.'); return; } P.pause(); play.innerHTML = icon('play'); const e = k.end; k.end = +t.toFixed(2); M.clips.splice(i + 1, 0, { id: uid('k'), it: k.it, t: k.end, end: e }); sel = i + 1; ch(); paint(); P.seek(sel); };
    const auto = () => { const all = pool(c).flatMap(({ it, shots }) => shots.filter((s) => s.id !== 'all' && s.end - s.t >= 0.4).map((s) => ({ it, s }))); if (!all.length) { toast('Pas encore de plans', 'Attends que tes vidéos soient découpées.'); return; } for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; } M.clips = all.slice(0, 10).map(({ it, s }) => { const L = Math.min(0.9, s.end - s.t - 0.06), m = (s.t + s.end) / 2; return { id: uid('k'), it: it.id, t: +(m - L / 2).toFixed(2), end: +(m + L / 2).toFixed(2) }; }); sel = 0; ch(); paint(); P.seek(0).then(() => { P.play(); play.innerHTML = icon('pause'); }); };

    const paint = () => {
      if (M.clips.length) z = clamp(((wrap.clientWidth || 800) - 28 - M.clips.length * 4) / dur(c), 56, 170);
      line.innerHTML = ''; tip.hidden = !!M.clips.length; line.append(head); head.hidden = !M.clips.length;
      M.clips.forEach((k, i) => {
        const it = itemOf(c, k) || {}, u = thumb(c, k), el = h('div', { class: 'mo-k' + (i === sel ? ' on' : ''), style: { width: (k.end - k.t) * z + 'px', backgroundImage: u ? `url(${u})` : null }, title: Cases.name(it) }, h('span', null, Cuts.s1(k.end - k.t)), i === sel ? h('i', { class: 'l', title: 'Début' }) : null, i === sel ? h('i', { class: 'r', title: 'Fin' }) : null);
        el.addEventListener('pointerdown', (e) => {
          if (e.button) return; e.preventDefault(); const side0 = e.target.tagName === 'I' ? e.target.className : '', x0 = e.clientX, a0 = k.t, b0 = k.end, D = it.dur || 999; let moved = false, to = i; try { el.setPointerCapture(e.pointerId); } catch { /* pointeur simulé */ }
          if (P.playing) toggle();
          const mv = (ev) => { const dx = ev.clientX - x0; if (Math.abs(dx) > 4) moved = true; if (!moved) return;
            if (side0) { const d = dx / z; if (side0 === 'l') k.t = +clamp(a0 + d, 0, k.end - 0.2).toFixed(2); else k.end = +clamp(b0 + d, k.t + 0.2, D).toFixed(2); el.style.width = (k.end - k.t) * z + 'px'; el.firstChild.textContent = Cuts.s1(k.end - k.t); P.seek(i, side0 === 'l' ? k.t : k.end - 0.05); }
            else { el.style.transform = `translateX(${dx}px)`; el.classList.add('drag'); to = [...line.querySelectorAll('.mo-k')].filter((x) => x !== el && x.getBoundingClientRect().left + x.offsetWidth / 2 < ev.clientX).length; } };
          const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); if (!moved) { sel = i; paint(); P.seek(i); return; } if (!side0) { M.clips.splice(to, 0, ...M.clips.splice(i, 1)); sel = to; } ch(); paint(); P.seek(sel); };
          el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
        });
        line.append(el);
      });
      bs.forEach((b) => { b.disabled = !M.clips.length; });
    };
    const ratios = h('div', { class: 'ed-chips' }, ...Object.keys(R).map((r) => h('button', { class: M.r === r ? 'on' : '', onclick: (e) => { M.r = r; ch(); ratios.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === e.currentTarget)); stage.style.setProperty('--ar', R[r]); P.fit(); } }, r))); stage.style.setProperty('--ar', R[M.r]);
    const son = h('button', { class: 'btn sm', 'aria-pressed': String(!!M.son), onclick: () => { M.son = !M.son; ch(); P.mute(!M.son); son.setAttribute('aria-pressed', String(M.son)); son.textContent = M.son ? 'Avec le son' : 'Sans le son'; } }, M.son ? 'Avec le son' : 'Sans le son');
    const bs = [h('button', { class: 'btn sm', title: 'Touche C', html: icon('scissors') + 'Couper ici', onclick: cut }), h('button', { class: 'btn sm', title: 'Touche Suppr', html: icon('trash') + 'Retirer', onclick: del })];
    side.append(h('div', { class: 'ed-row' }, h('button', { class: 'btn', html: icon('shuffle') + 'Montage automatique', onclick: async () => { if (M.clips.length && !(await confirmBox('Refaire le montage ?', 'Tes extraits actuels seront remplacés par une nouvelle proposition.', 'Refaire', false))) return; auto(); } })),
      ...pool(c).map(({ it, shots }) => h('section', { class: 'mo-src' }, h('h3', null, it.title || (Cases.origin(it) || {}).name || Cases.name(it)), h('div', null, ...shots.map((s) => h('button', { title: 'Ajouter ce plan', style: { '--ar': String(clamp(it.ar || 0.56, 0.5, 1.8)) }, onclick: () => add(it, s) }, s.thumb ? h('img', { src: s.thumb, alt: '', loading: 'lazy' }) : null, h('span', null, Cuts.s1(s.end - s.t))))))));
    ed.body.append(h('div', { class: 'ed-main' }, view, h('div', { class: 'ed-trans' }, play, time, ...bs, son, ratios), wrap, tip), side);
    async function out(b) {
      if (!M.clips.length) { toast('Ajoute d’abord un extrait'); return; } b.disabled = true; const t0 = b.innerHTML; b.textContent = 'Création…'; const [w, hh] = OUT[M.r], q = w / hh;
      try { const clips = M.clips.map((k) => { const it = itemOf(c, k); if (!it || !it.path) throw new Error('Une vidéo du montage n’est plus dans la case.'); const b = rect(c, k), a = (it.ar || 9 / 16) * b[2] / b[3], x = a > q ? b[2] * q / a : b[2], y = a > q ? b[3] : b[3] * a / q; return { path: it.path, start: k.t, end: k.end, crop: [b[0] + (b[2] - x) / 2, b[1] + (b[3] - y) / 2, x, y] }; }); const r = await Bridge.call('montage', { clips, w, h: hh, son: !!M.son, folder: Cases.disk(c, 'Montages'), name: slugify(c.title) + '-montage' }); M.file = r.path; save(); toast('Vidéo créée', 'Dans le dossier Montages de la case'); Bridge.call('reveal', { path: r.path }).catch(() => {}); }
      catch (e) { toast('Impossible', e.message, 'err'); } b.disabled = false; b.innerHTML = t0;
    }
    const keys = (e) => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || $('#overlay-root').children.length || e.metaKey || e.ctrlKey) return; const f = { ' ': toggle, c: cut, delete: del, backspace: del, arrowleft: () => { sel = Math.max(0, sel - 1); paint(); P.seek(sel); }, arrowright: () => { sel = Math.min(M.clips.length - 1, sel + 1); paint(); P.seek(sel); } }[e.key.toLowerCase()]; if (f) { e.preventDefault(); if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur(); f(); } };
    document.addEventListener('keydown', keys); P.set(M.clips); paint(); if (M.clips.length) P.seek(0); trimBands(c).then((n) => { if (n && ed.el.isConnected) P.fit(); });
  }
  return { rect, has, ratio, dur, thumb, loop, watch, open, player };
})();
