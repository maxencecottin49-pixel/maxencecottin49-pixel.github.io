/* Plateau — éditeur de plans au sol (unités : mètres) */
'use strict';

const FloorPlan = (() => {
  const SENSORS = [[36, 'Plein format (36 mm)'], [24.9, 'Super 35 (24,9 mm)'], [23.5, 'APS-C (23,5 mm)'], [17.3, 'Micro 4/3 (17,3 mm)'], [13.2, '1 pouce (13,2 mm)']];
  // layer : 0 décor, 1 mobilier, 2 faisceaux/machinerie, 3 personnes & caméras
  const TYPES = {
    camera: { label: 'Caméra', group: 'Caméra & machinerie', layer: 3, d: { label: 'A', focal: 35, sensor: 36, range: 5 } },
    rail: { label: 'Rail de travelling', group: 'Caméra & machinerie', layer: 2, size: 'w', d: { w: 3, h: 0.3, label: '' } },
    path: { label: 'Trajectoire', group: 'Caméra & machinerie', layer: 2, size: 'w', d: { w: 2.5, h: 0.2, label: '', color: '#ff5b24' } },
    monitor: { label: 'Zone régie / combo', group: 'Caméra & machinerie', layer: 0, size: 'wh', d: { w: 2, h: 1, label: 'Combo' } },
    actor: { label: 'Comédien·ne', group: 'Personnes', layer: 3, d: { label: 'Rôle' } },
    extra: { label: 'Figurant·e', group: 'Personnes', layer: 3, d: { label: 'Fig.' } },
    crew: { label: 'Équipe', group: 'Personnes', layer: 3, d: { label: 'Équipe' } },
    fresnel: { label: 'Projecteur Fresnel', group: 'Lumière & son', layer: 2, d: { label: 'Fresnel', beam: 30, range: 4, color: '#ffd28a' } },
    panel: { label: 'Panneau LED', group: 'Lumière & son', layer: 2, d: { label: 'Panneau', beam: 70, range: 3, color: '#cfe6ff' } },
    softbox: { label: 'Boîte à lumière', group: 'Lumière & son', layer: 2, d: { label: 'Softbox', beam: 90, range: 2.5, color: '#fff2d6' } },
    tube: { label: 'Tube LED / néon', group: 'Lumière & son', layer: 2, size: 'w', d: { w: 1.2, h: 0.15, label: 'Tube', color: '#ff2e88' } },
    reflector: { label: 'Réflecteur', group: 'Lumière & son', layer: 2, size: 'w', d: { w: 1, h: 0.08, label: 'Réflecteur' } },
    flag: { label: 'Drapeau / floppy', group: 'Lumière & son', layer: 2, size: 'w', d: { w: 0.9, h: 0.06, label: '' } },
    boom: { label: 'Perche micro', group: 'Lumière & son', layer: 2, d: { label: 'Perche' } },
    wall: { label: 'Mur', group: 'Décor', layer: 0, size: 'wh', d: { w: 4, h: 0.2, label: '' } },
    door: { label: 'Porte', group: 'Décor', layer: 0, size: 'w', d: { w: 0.9, h: 0.9, label: '' } },
    window: { label: 'Fenêtre', group: 'Décor', layer: 0, size: 'wh', d: { w: 1.4, h: 0.2, label: '' } },
    table: { label: 'Table / comptoir', group: 'Décor', layer: 1, size: 'wh', d: { w: 1.6, h: 0.8, label: '' } },
    chair: { label: 'Chaise', group: 'Décor', layer: 1, d: { label: '' } },
    sofa: { label: 'Canapé', group: 'Décor', layer: 1, size: 'wh', d: { w: 2, h: 0.9, label: '' } },
    bed: { label: 'Lit', group: 'Décor', layer: 1, size: 'wh', d: { w: 1.6, h: 2, label: '' } },
    car: { label: 'Voiture', group: 'Décor', layer: 1, size: 'wh', d: { w: 4.4, h: 1.8, label: '' } },
    plant: { label: 'Plante / arbre', group: 'Décor', layer: 1, d: { label: '' } },
    zone: { label: 'Zone', group: 'Annotations', layer: 0, size: 'wh', d: { w: 3, h: 2, label: 'Zone' } },
    text: { label: 'Texte', group: 'Annotations', layer: 3, d: { label: 'Note' } },
    obj: { label: 'Objet', group: 'Banque', layer: 1, size: 'wh', d: { name: 'Objet', w: 1, h: 1, shape: 'r', deco: '', style: 'furn', label: '' } }
  };
  const GROUND = ['nature', 'water', 'stone', 'stage'];
  const layerOf = (it) => (it.type === 'obj' ? (GROUND.includes(it.style) && Math.max(Number(it.w) || 0, Number(it.h) || 0) > 1.5 ? 0 : 1) : (TYPES[it.type] || {}).layer || 0);
  const nameOf = (it) => (it.type === 'obj' ? it.name || 'Objet' : (TYPES[it.type] || {}).label || it.type);
  // couleurs des objets de la banque : [remplissage, contour]
  const OBJ_STYLE = (C) => ({
    furn: [C.furn, C.furnLine], vehicle: [C.furn, C.furnLine], wood: ['#c99f73', '#6b4a2b'], metal: ['#cdd2d9', '#6b7079'], gear: ['#ffc21a', '#3a2b00'],
    tech: ['#8ea6ff', '#1c2a66'], light: ['#ffe2a8', '#9a6a10'], nature: ['#6fd08c', '#1f7a3f'], water: ['#9fd6ff', '#1f6fa8'],
    stone: ['#c2c2bb', '#5c5c57'], danger: ['#ff8f86', '#a3201a'], stage: ['#bcbbff', '#4a49b8']
  });
  function objBody(it, C) {
    const w = Math.max(0.02, Number(it.w) || 1), hh = Math.max(0.02, Number(it.h) || 1), m = Math.min(w, hh), M = Math.max(w, hh);
    const [fill, stroke] = OBJ_STYLE(C)[it.style] || OBJ_STYLE(C).furn;
    const ve = 'vector-effect="non-scaling-stroke"';
    const ln = (x1, y1, x2, y2, sw = 1) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" style="${S({ stroke, 'stroke-width': sw, 'stroke-linecap': 'round' })}" ${ve}/>`;
    const rr = (x, y, ww, h2, r, st) => `<rect x="${n(x)}" y="${n(y)}" width="${n(ww)}" height="${n(h2)}" rx="${n(r)}" style="${S(st)}" ${ve}/>`;
    const faint = it.deco === 'tripod';
    let s = it.shape === 'o'
      ? `<ellipse rx="${n(w / 2)}" ry="${n(hh / 2)}" style="${S({ fill, 'fill-opacity': faint ? 0.25 : 0.9, stroke, 'stroke-width': 1.2 })}" ${ve}/>`
      : rr(-w / 2, -hh / 2, w, hh, it.shape === 'rr' ? m * 0.2 : 0.02, { fill, 'fill-opacity': 0.9, stroke, 'stroke-width': 1.2 });
    const x0 = -w / 2, y0 = -hh / 2;
    switch (it.deco) {
      case 'seat': s += ln(x0 + m * 0.08, y0 + m * 0.1, -x0 - m * 0.08, y0 + m * 0.1, 3.5); break;
      case 'arms': s += rr(x0, y0, w, hh * 0.24, m * 0.08, { fill: stroke, 'fill-opacity': 0.25 }) + rr(x0, y0, m * 0.18, hh, m * 0.08, { fill: stroke, 'fill-opacity': 0.25 }) + rr(-x0 - m * 0.18, y0, m * 0.18, hh, m * 0.08, { fill: stroke, 'fill-opacity': 0.25 }); break;
      case 'pillows': { const k = w > 1.2 ? 2 : 1, pw = (w - 0.2 - (k - 1) * 0.1) / k; for (let i = 0; i < k; i++) s += rr(x0 + 0.1 + i * (pw + 0.1), y0 + 0.08, pw, Math.min(0.35, hh * 0.22), 0.06, { fill: '#ffffff', 'fill-opacity': 0.7, stroke, 'stroke-width': 1 }); s += ln(x0, y0 + hh * 0.38, -x0, y0 + hh * 0.38); break; }
      case 'burners': for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s += `<circle cx="${n(a * w / 4)}" cy="${n(b * hh / 4)}" r="${n(m * 0.15)}" style="${S({ fill: 'none', stroke, 'stroke-width': 1.5 })}" ${ve}/>`; break;
      case 'sink': s += rr(x0 + w * 0.15, y0 + hh * 0.18, w * 0.7, hh * 0.64, m * 0.15, { fill: '#ffffff', 'fill-opacity': 0.55, stroke, 'stroke-width': 1 }) + `<circle r="${n(m * 0.05)}" style="${S({ fill: stroke })}"/>`; break;
      case 'screen': s += ln(x0 + w * 0.06, -y0 - m * 0.12, -x0 - w * 0.06, -y0 - m * 0.12, 3.5); break;
      case 'wheels': { const ww = Math.min(0.5, w * 0.14), wh = Math.min(0.25, hh * 0.14); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s += rr(a * (w / 2 - ww * 0.9) - ww / 2, b * (hh / 2) - wh / 2, ww, wh, 0.03, { fill: '#1b1b1b' }); break; }
      case 'glass': s += rr(w * 0.08, y0 + hh * 0.12, w * 0.17, hh * 0.76, m * 0.08, { fill: C.glass, 'fill-opacity': 0.4 }) + rr(-w * 0.38, y0 + hh * 0.16, w * 0.12, hh * 0.68, m * 0.06, { fill: C.glass, 'fill-opacity': 0.3 }); break;
      case 'cross': s += ln(x0 + m * 0.1, y0 + m * 0.1, -x0 - m * 0.1, -y0 - m * 0.1) + ln(-x0 - m * 0.1, y0 + m * 0.1, x0 + m * 0.1, -y0 - m * 0.1); break;
      case 'lines': { const k = Math.max(2, Math.min(24, Math.round(M / 0.25))); for (let i = 1; i < k; i++) { const t = -0.5 + i / k; s += w >= hh ? ln(t * w, y0 + hh * 0.12, t * w, -y0 - hh * 0.12) : ln(x0 + w * 0.12, t * hh, -x0 - w * 0.12, t * hh); } break; }
      case 'tripod': for (let i = 0; i < 3; i++) { const a = rad(-90 + i * 120); s += ln(0, 0, Math.cos(a) * w / 2, Math.sin(a) * hh / 2, 2); } s += `<circle r="${n(m * 0.1)}" style="${S({ fill: stroke })}"/>`; break;
      case 'ring': s += `<ellipse rx="${n(w * 0.3)}" ry="${n(hh * 0.3)}" style="${S({ fill: 'none', stroke, 'stroke-width': 1 })}" ${ve}/>`; break;
      case 'leaf': for (const [a, b, r] of [[-0.18, -0.12, 0.2], [0.16, -0.16, 0.17], [0.05, 0.18, 0.19]]) s += `<circle cx="${n(a * w)}" cy="${n(b * hh)}" r="${n(r * m)}" style="${S({ fill: stroke, 'fill-opacity': 0.22 })}"/>`; s += `<circle r="${n(m * 0.06)}" style="${S({ fill: '#3b2a1a' })}"/>`; break;
      case 'keys': { const k = Math.max(4, Math.min(30, Math.round(w / 0.06))); for (let i = 1; i < k; i++) s += ln(x0 + (i * w) / k, -y0 - hh * 0.35, x0 + (i * w) / k, -y0, 0.8); s += ln(x0, -y0 - hh * 0.35, -x0, -y0 - hh * 0.35); break; }
      case 'arrow': s += `<path d="M${n(w / 2 - m * 0.05)} 0 L${n(w / 2 - m * 0.45)} ${n(-m * 0.28)} L${n(w / 2 - m * 0.45)} ${n(m * 0.28)} Z" style="${S({ fill: stroke })}"/>`; break;
      case 'dots': { const st = Math.max(m / 3, M / 10); for (let x = x0 + st / 2; x < -x0; x += st) for (let y = y0 + st / 2; y < -y0; y += st) s += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(Math.min(st * 0.18, 0.08))}" style="${S({ fill: stroke })}"/>`; break; }
    }
    return s;
  }
  // faisceau (non mis à l'échelle : la portée reste en mètres)
  function coneOf(it, C) {
    const col = it.color;
    switch (it.type) {
      case 'camera': return cone(Number(it.range) || 5, hfov(it) / 2, C.lens, C.lens, 0.25 * (Number(it.scale) || 1));
      case 'fresnel': return cone(Number(it.range) || 4, (Number(it.beam) || 30) / 2, col || '#ffd28a', col || '#ffd28a', 0.2 * (Number(it.scale) || 1));
      case 'panel': return cone(Number(it.range) || 3, (Number(it.beam) || 70) / 2, col || '#cfe6ff', col || '#cfe6ff', 0.05 * (Number(it.scale) || 1));
      case 'softbox': return (Number(it.beam) || 90) >= 300 ? `<circle r="${Number(it.range) || 2}" style="${S({ fill: col || '#fff2d6', 'fill-opacity': .12, stroke: col || '#fff2d6', 'stroke-opacity': .6, 'stroke-width': 1, 'pointer-events': 'none' })}" vector-effect="non-scaling-stroke"/>` : cone(Number(it.range) || 2.5, (Number(it.beam) || 90) / 2, col || '#fff2d6', col || '#fff2d6', 0.15 * (Number(it.scale) || 1));
      default: return '';
    }
  }
  const APP = { floor: 'var(--surface)', out: 'var(--plan-bg)', grid: 'var(--grid-minor)', grid2: 'var(--grid-major)', wall: 'var(--text-2)', furn: 'var(--surface-3)', furnLine: 'var(--text-3)', text: 'var(--text)', halo: 'var(--surface)', cam: 'var(--text)', lens: '#d6ff3e', glass: 'var(--c-blue)' };
  const PRINT = { floor: '#ffffff', out: '#ffffff', grid: '#f0f0ee', grid2: '#dcdcd8', wall: '#2b2b2b', furn: '#ecebe7', furnLine: '#8a8a86', text: '#111', halo: '#fff', cam: '#111', lens: '#6f8f00', glass: '#3f7cff' };
  const deg = (r) => (r * 180) / Math.PI, rad = (d) => (d * Math.PI) / 180;
  const n = (v) => Math.round(v * 1000) / 1000;
  const S = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';');

  function cone(range, halfDeg, fill, stroke, from = 0) {
    const a = rad(halfDeg), x = range * Math.cos(a), y = range * Math.sin(a);
    return `<path d="M${from} 0 L${n(x)} ${n(-y)} A${range} ${range} 0 0 1 ${n(x)} ${n(y)} Z" style="${S({ fill, 'fill-opacity': .16, stroke, 'stroke-opacity': .7, 'stroke-width': 1, 'pointer-events': 'none' })}" vector-effect="non-scaling-stroke"/>`;
  }
  function hfov(it) { return deg(2 * Math.atan((Number(it.sensor) || 36) / (2 * (Number(it.focal) || 35)))); }

  function body(it, C) {
    const w = Number(it.w) || 1, hh = Number(it.h) || 1, col = it.color;
    const line = (o) => S(Object.assign({ 'stroke-width': 1.2 }, o));
    switch (it.type) {
      case 'camera': return `<rect x="-0.32" y="-0.18" width="0.5" height="0.36" rx="0.05" style="${S({ fill: C.cam })}"/><rect x="0.18" y="-0.11" width="0.16" height="0.22" style="${S({ fill: C.lens })}"/><circle cx="-0.2" cy="-0.24" r="0.09" style="${S({ fill: C.cam })}"/><circle cx="0.02" cy="-0.24" r="0.09" style="${S({ fill: C.cam })}"/>`;
      case 'actor': return `<circle r="0.26" style="${S({ fill: '#ff5b24', stroke: '#0b0b0b', 'stroke-width': 1.5 })}" vector-effect="non-scaling-stroke"/><path d="M0.2 -0.12 L0.42 0 L0.2 0.12 Z" style="${S({ fill: '#0b0b0b' })}"/>`;
      case 'extra': return `<circle r="0.21" style="${S({ fill: '#efe6d2', stroke: '#0b0b0b', 'stroke-width': 1.2 })}" vector-effect="non-scaling-stroke"/><path d="M0.16 -0.09 L0.33 0 L0.16 0.09 Z" style="${S({ fill: '#0b0b0b' })}"/>`;
      case 'crew': return `<rect x="-0.2" y="-0.2" width="0.4" height="0.4" rx="0.08" style="${S({ fill: '#3f7cff', stroke: '#0b0b0b', 'stroke-width': 1.2 })}" vector-effect="non-scaling-stroke"/>`;
      case 'fresnel': return `<rect x="-0.22" y="-0.17" width="0.42" height="0.34" rx="0.04" style="${S({ fill: '#ffc21a', stroke: '#0b0b0b', 'stroke-width': 1 })}" vector-effect="non-scaling-stroke"/><rect x="0.2" y="-0.14" width="0.05" height="0.28" style="${S({ fill: '#0b0b0b' })}"/>`;
      case 'panel': return `<rect x="-0.06" y="-0.32" width="0.12" height="0.64" rx="0.03" style="${S({ fill: '#ffc21a', stroke: '#0b0b0b', 'stroke-width': 1 })}" vector-effect="non-scaling-stroke"/>`;
      case 'softbox': return `<path d="M-0.15 -0.12 L0.15 -0.4 L0.15 0.4 L-0.15 0.12 Z" style="${S({ fill: '#ffc21a', stroke: '#0b0b0b', 'stroke-width': 1 })}" vector-effect="non-scaling-stroke"/>`;
      case 'tube': return `<rect x="${-w / 2 - 0.1}" y="${-hh / 2 - 0.1}" width="${w + 0.2}" height="${hh + 0.2}" rx="${(hh + 0.2) / 2}" style="${S({ fill: col || '#ff2e88', 'fill-opacity': .25 })}"/><rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" rx="${hh / 2}" style="${S({ fill: col || '#ff2e88' })}"/>`;
      case 'reflector': return `<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" style="${S({ fill: '#e8e8e8', stroke: '#777', 'stroke-width': 1 })}" vector-effect="non-scaling-stroke"/>`;
      case 'flag': return `<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" style="${S({ fill: '#0b0b0b', stroke: '#a8a8a3', 'stroke-width': 1.6 })}" vector-effect="non-scaling-stroke"/>`;
      case 'boom': return `<line x1="-1.3" y1="0" x2="-0.1" y2="0" style="${line({ stroke: C.furnLine })}" vector-effect="non-scaling-stroke"/><rect x="-0.12" y="-0.06" width="0.3" height="0.12" rx="0.06" style="${S({ fill: '#ff5fa8', stroke: '#0b0b0b', 'stroke-width': 1 })}" vector-effect="non-scaling-stroke"/>`;
      case 'rail': { let t = ''; for (let x = -w / 2; x <= w / 2 + 1e-6; x += 0.3) t += `<line x1="${n(x)}" y1="-0.2" x2="${n(x)}" y2="0.2" style="${line({ stroke: C.furnLine })}" vector-effect="non-scaling-stroke"/>`; return t + `<line x1="${-w / 2}" y1="-0.12" x2="${w / 2}" y2="-0.12" style="${line({ stroke: C.wall, 'stroke-width': 2 })}" vector-effect="non-scaling-stroke"/><line x1="${-w / 2}" y1="0.12" x2="${w / 2}" y2="0.12" style="${line({ stroke: C.wall, 'stroke-width': 2 })}" vector-effect="non-scaling-stroke"/>`; }
      case 'path': return `<line x1="${-w / 2}" y1="0" x2="${w / 2 - 0.25}" y2="0" style="${S({ stroke: col || '#ff5b24', 'stroke-width': 2.5, 'stroke-dasharray': '7 5' })}" vector-effect="non-scaling-stroke"/><path d="M${w / 2} 0 L${w / 2 - 0.35} -0.18 L${w / 2 - 0.35} 0.18 Z" style="${S({ fill: col || '#ff5b24' })}"/>`;
      case 'wall': return `<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" style="${S({ fill: C.wall })}"/>`;
      case 'door': return `<line x1="0" y1="0" x2="0" y2="${-w}" style="${line({ stroke: C.wall, 'stroke-width': 2 })}" vector-effect="non-scaling-stroke"/><path d="M${w} 0 A${w} ${w} 0 0 0 0 ${-w}" style="${S({ fill: 'none', stroke: C.furnLine, 'stroke-width': 1, 'stroke-dasharray': '3 3' })}" vector-effect="non-scaling-stroke"/><line x1="0" y1="0" x2="${w}" y2="0" style="${line({ stroke: C.furnLine, 'stroke-width': 1 })}" vector-effect="non-scaling-stroke"/>`;
      case 'window': return `<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" style="${S({ fill: C.glass, 'fill-opacity': .35, stroke: C.wall, 'stroke-width': 1.2 })}" vector-effect="non-scaling-stroke"/><line x1="${-w / 2}" y1="0" x2="${w / 2}" y2="0" style="${line({ stroke: C.wall, 'stroke-width': 1 })}" vector-effect="non-scaling-stroke"/>`;
      case 'table': return `<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" rx="0.04" style="${S({ fill: C.furn, stroke: C.furnLine, 'stroke-width': 1.2 })}" vector-effect="non-scaling-stroke"/>`;
      case 'chair': return `<rect x="-0.22" y="-0.22" width="0.44" height="0.44" rx="0.05" style="${S({ fill: C.furn, stroke: C.furnLine, 'stroke-width': 1.2 })}" vector-effect="non-scaling-stroke"/><line x1="-0.22" y1="-0.22" x2="-0.22" y2="0.22" style="${line({ stroke: C.furnLine, 'stroke-width': 3 })}" vector-effect="non-scaling-stroke"/>`;
      case 'sofa': return `<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" rx="0.12" style="${S({ fill: C.furn, stroke: C.furnLine, 'stroke-width': 1.2 })}" vector-effect="non-scaling-stroke"/><rect x="${-w / 2 + 0.05}" y="${-hh / 2 + 0.05}" width="${w - 0.1}" height="${hh * 0.28}" rx="0.08" style="${S({ fill: 'none', stroke: C.furnLine, 'stroke-width': 1 })}" vector-effect="non-scaling-stroke"/>`;
      case 'bed': return `<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" rx="0.06" style="${S({ fill: C.furn, stroke: C.furnLine, 'stroke-width': 1.2 })}" vector-effect="non-scaling-stroke"/><rect x="${-w / 2 + 0.12}" y="${-hh / 2 + 0.1}" width="${w - 0.24}" height="0.35" rx="0.08" style="${S({ fill: 'none', stroke: C.furnLine, 'stroke-width': 1 })}" vector-effect="non-scaling-stroke"/>`;
      case 'car': return `<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" rx="0.4" style="${S({ fill: C.furn, stroke: C.furnLine, 'stroke-width': 1.2 })}" vector-effect="non-scaling-stroke"/><rect x="${w * 0.05}" y="${-hh / 2 + 0.15}" width="${w * 0.18}" height="${hh - 0.3}" rx="0.1" style="${S({ fill: C.glass, 'fill-opacity': .35 })}"/><rect x="${-w * 0.36}" y="${-hh / 2 + 0.2}" width="${w * 0.12}" height="${hh - 0.4}" rx="0.08" style="${S({ fill: C.glass, 'fill-opacity': .25 })}"/>`;
      case 'plant': return `<circle r="0.38" style="${S({ fill: '#22b356', 'fill-opacity': .55, stroke: '#22b356', 'stroke-width': 1 })}" vector-effect="non-scaling-stroke"/><circle r="0.08" style="${S({ fill: '#0b0b0b' })}"/>`;
      case 'zone': case 'monitor': return `<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" rx="0.1" style="${S({ fill: it.type === 'monitor' ? '#3f7cff' : '#8584ff', 'fill-opacity': .12, stroke: it.type === 'monitor' ? '#3f7cff' : '#8584ff', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' })}" vector-effect="non-scaling-stroke"/>`;
      case 'text': return '';
      case 'obj': return objBody(it, C);
      default: return `<circle r="0.2" style="${S({ fill: C.furn })}"/>`;
    }
  }

  const SIZED = (it) => !!(TYPES[it.type] || {}).size;
  const scaleOf = (it) => Math.max(0.2, Number(it.scale) || 1);
  function labelPos(it) {
    const t = TYPES[it.type] || {};
    if (it.type === 'text') return [0, 0.07];
    if (it.type === 'wall') return [0, (Number(it.h) || 0.12) / 2 + 0.28]; // sous le trait
    if (t.size === 'wh') return [0, 0.07];
    if (!t.size) return [0, 0.36 * scaleOf(it) + 0.26];
    return [0, (Number(it.h) || 0.3) / 2 + 0.3];
  }
  function selBox(it) {
    const t = TYPES[it.type] || {};
    if (!t.size) { const b = (it.type === 'text' ? 0.7 : 0.9) * scaleOf(it); return [b, b]; }
    const bw = (Number(it.w) || 1) + 0.24;
    return [bw, t.size === 'wh' ? (Number(it.h) || 1) + 0.24 : Math.max(0.5, (Number(it.h) || 0.3) + 0.24)];
  }
  function itemSVG(it, C, sel) {
    const [lx, ly] = labelPos(it);
    const s = scaleOf(it);
    const fs = it.type === 'text' ? (Number(it.size) || 0.32) * s : 0.2;
    const label = it.label ? `<text x="${lx}" y="${n(ly)}" text-anchor="middle" style="${S({ font: `700 ${n(fs)}px -apple-system, Helvetica, sans-serif`, fill: C.text, 'paint-order': 'stroke', stroke: C.halo, 'stroke-width': n(fs * 0.28) + 'px', 'stroke-linejoin': 'round' })}">${esc(it.label)}</text>` : '';
    let selection = '';
    if (sel === 'multi') { const [bw, bh] = selBox(it); selection = `<g transform="rotate(${n(it.rot || 0)})"><rect class="fp-sel-outline" x="${n(-bw / 2)}" y="${n(-bh / 2)}" width="${n(bw)}" height="${n(bh)}" vector-effect="non-scaling-stroke"/></g>`; }
    else if (sel) {
      const [bw, bh] = selBox(it);
      const rotY = -bh / 2 - 0.45;
      selection = `<g transform="rotate(${n(it.rot || 0)})"><rect class="fp-sel-outline" x="${n(-bw / 2)}" y="${n(-bh / 2)}" width="${n(bw)}" height="${n(bh)}" vector-effect="non-scaling-stroke"/>` +
        `<line x1="0" y1="${n(-bh / 2)}" x2="0" y2="${n(rotY)}" style="stroke:#d6ff3e;stroke-width:1" vector-effect="non-scaling-stroke"/><circle class="fp-handle" data-handle="rot" cx="0" cy="${n(rotY)}" r="0.13" vector-effect="non-scaling-stroke"/>` +
        `<rect class="fp-handle" data-handle="size" x="${n(bw / 2 - 0.11)}" y="${n(bh / 2 - 0.11)}" width="0.22" height="0.22" vector-effect="non-scaling-stroke" style="cursor:nwse-resize"/></g>`;
    }
    const glyph = body(it, C);
    const inner = coneOf(it, C) + (SIZED(it) || s === 1 ? glyph : `<g transform="scale(${n(s)})">${glyph}</g>`);
    const flip = it.flipX || it.flipY ? ` scale(${it.flipX ? -1 : 1} ${it.flipY ? -1 : 1})` : '';
    const lock = it.locked && sel ? `<text x="0" y="0.1" text-anchor="middle" style="font:0.32px -apple-system;fill:#d6ff3e">🔒</text>` : '';
    return `<g class="fp-item${it.locked ? ' locked' : ''}" data-id="${it.id}" transform="translate(${n(it.x)} ${n(it.y)})"><g transform="rotate(${n(it.rot || 0)})${flip}">${inner}</g>${label}${selection}${lock}</g>`;
  }

  function bgURL(bg) { if (!bg || !bg.path) return ''; return (typeof Bridge !== 'undefined' && Bridge.urlFor && Bridge.urlFor(bg.path)) || fileURL(bg.path); }
  function svgMarkup(plan, C = APP, selId = null, withGrid = true) {
    const W = Number(plan.width) || 10, H = Number(plan.height) || 8;
    let g = `<rect x="0" y="0" width="${W}" height="${H}" style="fill:${C.floor}"/>`;
    if (plan.bg && plan.bg.path) g += `<image href="${esc(bgURL(plan.bg))}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid meet" opacity="${Number(plan.bg.opacity ?? 0.5)}" style="pointer-events:none"/>`;
    if (withGrid) {
      for (let x = 0; x <= W + 1e-6; x += 0.5) g += `<line x1="${n(x)}" y1="0" x2="${n(x)}" y2="${H}" style="stroke:${Math.abs(x % 1) < 1e-6 ? C.grid2 : C.grid};stroke-width:1" vector-effect="non-scaling-stroke"/>`;
      for (let y = 0; y <= H + 1e-6; y += 0.5) g += `<line x1="0" y1="${n(y)}" x2="${W}" y2="${n(y)}" style="stroke:${Math.abs(y % 1) < 1e-6 ? C.grid2 : C.grid};stroke-width:1" vector-effect="non-scaling-stroke"/>`;
      for (let x = 0; x <= W; x += 1) g += `<text x="${x}" y="-0.15" text-anchor="middle" style="font:500 0.18px -apple-system,Helvetica;fill:${C.furnLine}">${x}</text>`;
      for (let y = 1; y <= H; y += 1) g += `<text x="-0.15" y="${y + 0.06}" text-anchor="end" style="font:500 0.18px -apple-system,Helvetica;fill:${C.furnLine}">${y}</text>`;
    }
    g += `<rect x="0" y="0" width="${W}" height="${H}" style="fill:none;stroke:${C.furnLine};stroke-width:1" vector-effect="non-scaling-stroke"/>`;
    const items = (plan.items || []).map((it, i) => [it, i]).sort((a, b) => layerOf(a[0]) - layerOf(b[0]) || a[1] - b[1]).map((x) => x[0]);
    const sels = Array.isArray(selId) ? selId : selId ? [selId] : [];
    for (const it of items) g += itemSVG(it, C, sels.includes(it.id) ? (sels.length === 1 ? true : 'multi') : false);
    return g;
  }
  function standalone(plan, C = PRINT, pad = 0.8) {
    const W = Number(plan.width) || 10, H = Number(plan.height) || 8;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${W + pad * 2} ${H + pad * 2}" style="background:${C.out}">${svgMarkup(plan, C)}</svg>`;
  }
  function legend(plan) {
    const groups = new Map();
    for (const it of plan.items || []) { const k = it.type === 'obj' ? 'obj:' + nameOf(it) : it.type; if (!groups.has(k)) groups.set(k, { type: it.type, label: nameOf(it), count: 0, items: [] }); const g = groups.get(k); g.count++; g.items.push(it); }
    return [...groups.values()];
  }
  function paletteIcon(type, d = {}) {
    if (type === 'text') return `<svg viewBox="-0.6 -0.6 1.2 1.2"><text x="0" y="0.2" text-anchor="middle" style="font:800 0.6px -apple-system;fill:var(--text)">T</text></svg>`;
    const it = Object.assign({ id: 'pal', type, x: 0, y: 0, rot: 0 }, clone(TYPES[type].d), clone(d), { label: '', range: 0.9 });
    if (type === 'obj') { const m = Math.max(Number(it.w) || 1, Number(it.h) || 1) / 2 + 0.06; return `<svg viewBox="${n(-m)} ${n(-m)} ${n(2 * m)} ${n(2 * m)}">${itemSVG(it, APP, false)}</svg>`; }
    if (TYPES[type].size) { it.w = Math.min(Number(it.w) || 1, 1.4); if (TYPES[type].size === 'wh') it.h = Math.min(Number(it.h) || 1, 0.9); }
    const vb = type === 'boom' ? '-1.4 -0.8 1.8 1.6' : '-0.8 -0.8 1.6 1.6';
    return `<svg viewBox="${vb}">${itemSVG(it, APP, false)}</svg>`;
  }

  async function exportPNG(plan, title) {
    const svgText = standalone(plan, PRINT);
    const W = (Number(plan.width) || 10) + 1.6, H = (Number(plan.height) || 8) + 1.6, scale = 110;
    const img = new Image();
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText.replace('<svg ', `<svg width="${W * scale}" height="${H * scale}" `));
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('Rendu impossible')); img.src = url; });
    const cv = h('canvas', { width: W * scale, height: H * scale });
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0);
    const r = await Bridge.call('saveDataURL', { filename: slugify(title || plan.name) + '.png', dataURL: cv.toDataURL('image/png'), folder: 'Plans au sol' });
    if (r && r.path) { toast('Plan exporté en PNG', r.path); Bridge.call('reveal', { path: r.path }); }
  }

  /* ---------- Éditeur ---------- */
  const current = {};
  let lastCat = '';
  const MATS = [['furn', 'Neutre'], ['wood', 'Bois'], ['metal', 'Métal'], ['gear', 'Machinerie'], ['tech', 'Technique'], ['light', 'Lumière'], ['nature', 'Végétal'], ['water', 'Eau / verre'], ['stone', 'Pierre / béton'], ['danger', 'Alerte'], ['stage', 'Scène']];
  const CATS = () => [...new Set(FP_LIBRARY.map((e) => e.cat))];

  // objets les plus utilisés, toujours à portée de clic
  const ESSENTIALS = [['camera', 'Caméra'], ['actor', 'Comédien'], ['extra', 'Figurant'], ['crew', 'Équipe'], ['fresnel', 'Projecteur'], ['panel', 'Panneau LED'], ['softbox', 'Softbox'], ['boom', 'Perche'],
    ['wall', 'Mur'], ['door', 'Porte'], ['window', 'Fenêtre'], ['table', 'Table'], ['chair', 'Chaise'], ['path', 'Trajectoire'], ['rail', 'Rail'], ['text', 'Texte']];
  const essEntry = (type, name) => FP_LIBRARY.find((e) => e.type === type) && type !== 'table' && type !== 'chair' ? Object.assign({}, FP_LIBRARY.find((e) => e.type === type), { name }) : { name, type, d: {} };
  const FOCALS = [16, 24, 35, 50, 85, 135];
  let clip = [];   // presse-papiers partagé entre les plans

  function mount(root, p) {
    if (!p.floorplans.length) {
      root.append(emptyState('Dessine la disposition de chaque décor : caméra avec son champ selon la focale, comédiens, lumières et leurs faisceaux, décor, véhicules. Tape le nom d’un objet pour le trouver.', 'Créer un plan au sol', () => { p.floorplans.push(newPlan(p)); save(p); App.rerender(); }));
      return;
    }
    let plan = p.floorplans.find((f) => f.id === current[p.id]) || p.floorplans[0];
    current[p.id] = plan.id;
    let sels = [], vb = null, snap = true, space = false;

    // annuler / rétablir
    let undo = [], redo = [], snapState = JSON.stringify(plan.items);
    const record = () => { const now = JSON.stringify(plan.items); if (now !== snapState) { undo.push(snapState); if (undo.length > 100) undo.shift(); redo = []; snapState = now; } paintHist(); };
    const ch = () => { save(p); record(); };
    function restore(from, to) {
      if (!from.length) return;
      to.push(JSON.stringify(plan.items)); const st = from.pop(); plan.items = JSON.parse(st); snapState = st;
      sels = sels.filter((id) => plan.items.some((i) => i.id === id));
      save(p); draw(); inspector(); drawTabs(); paintHist();
    }

    // barre du haut : onglets des plans (compacts) + exports
    const bar = h('div', { class: 'fp-bar' });
    const exportPDF = async (all, btn) => {
      const opts = all ? {} : { planIds: [plan.id] }, title = all ? 'Plans au sol' : 'Plan au sol ' + plan.name;
      if (!Bridge.native) { Dossier.preview(p, ['plans'], title, opts); return; }
      const label = btn.innerHTML; btn.disabled = true; btn.innerHTML = icon('sync') + 'Création du PDF…';
      try { const r = await Dossier.exportPDF(p, ['plans'], title, opts); if (r) { toast('PDF exporté', r.name); Bridge.call('reveal', { path: r.path }); } }
      catch (err) { toast('Export impossible', err.message, 'err'); }
      finally { btn.disabled = false; btn.innerHTML = label; }
    };
    const drawTabs = () => {
      bar.innerHTML = '';
      const tabs = h('div', { class: 'fp-tabs' });
      for (const f of p.floorplans) tabs.append(h('button', { class: 'fp-tab' + (f.id === plan.id ? ' on' : ''), title: `${f.name} · ${f.width} × ${f.height} m`, onclick: () => { if (f.id !== plan.id) { current[p.id] = f.id; App.rerender(); } },
        html: `<svg viewBox="-0.3 -0.3 ${(Number(f.width) || 10) + 0.6} ${(Number(f.height) || 8) + 0.6}">${svgMarkup(f, APP, null, false)}</svg><span>${esc(f.name)}</span><small>${f.items.length}</small>` }));
      tabs.append(h('button', { class: 'fp-tab fp-tab-new', title: 'Nouveau plan', html: icon('plus') + '<span>Nouveau</span>', onclick: () => { const np = newPlan(p); p.floorplans.push(np); current[p.id] = np.id; save(p); App.rerender(); } }));
      const pdf = h('button', { class: 'btn sm primary', html: icon('download') + 'PDF' }); pdf.addEventListener('click', () => exportPDF(false, pdf));
      bar.append(tabs, h('span', { class: 'spacer' }),
        h('button', { class: 'btn sm', html: icon('eye') + 'Aperçu', onclick: () => Dossier.preview(p, ['plans'], 'Plan au sol ' + plan.name, { planIds: [plan.id] }) }),
        h('button', { class: 'btn sm', html: icon('image') + 'PNG', onclick: () => exportPNG(plan, p.title + ' ' + plan.name).catch((e) => toast('Export impossible', e.message, 'err')) }),
        ...(p.floorplans.length > 1 ? [h('button', { class: 'btn sm', html: icon('file') + 'Tous en PDF', onclick: (e) => exportPDF(true, e.currentTarget) })] : []), pdf);
    };
    drawTabs(); root.append(bar);

    const wrap = h('div', { class: 'fp' });

    /* --- banque d'objets : essentiels + recherche + catégories --- */
    const pal = h('div', { class: 'fp-palette' });
    const ess = h('div', { class: 'fp-ess' });
    for (const [type, name] of ESSENTIALS) {
      const b = h('button', { class: 'fp-ess-it', title: `${name} — cliquer ou glisser sur le plan`, draggable: true, html: `<span class="ic">${paletteIcon(type)}</span><span>${esc(name)}</span>`, onclick: () => addEntry(essEntry(type, name)) });
      b.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('text/plateau-fp', 'E:' + type + ':' + name); ev.dataTransfer.effectAllowed = 'copy'; });
      ess.append(b);
    }
    const search = h('input', { class: 'input fp-search', type: 'search', placeholder: 'Chercher : canapé, HMI, voiture…', autocomplete: 'off', spellcheck: false });
    const results = h('div', { class: 'fp-results' });
    pal.append(h('div', { class: 'fp-ess-wrap' }, h('h4', null, 'Essentiels'), ess), h('div', { class: 'fp-search-wrap', html: icon('search') }, search), results);
    let hits = [];
    const score = (e, q) => {
      const words = q.split(/\s+/).filter(Boolean);
      if (!words.every((w) => e.key.includes(w))) return 0;
      const nm = norm(e.name), toks = nm.split(/[^a-z0-9]+/);
      return 1 + (nm.startsWith(q) ? 8 : 0) + (nm.includes(q) ? 4 : 0) + words.filter((w) => toks.some((t) => t.startsWith(w))).length * 2;
    };
    const entryBtn = (i, first) => {
      const e = FP_LIBRARY[i];
      const b = h('button', { class: 'fp-entry' + (first ? ' first' : ''), draggable: true, title: `${e.name}${e.type === 'obj' ? ` · ${e.d.w} × ${e.d.h} m` : ''}\nCliquer ou glisser sur le plan`, html: `<span class="ic">${paletteIcon(e.type, e.d)}</span><span class="nm">${esc(e.name)}</span>${e.type === 'obj' ? `<small>${e.d.w}×${e.d.h}</small>` : ''}`, onclick: () => addEntry(FP_LIBRARY[i]) });
      b.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('text/plateau-fp', String(i)); ev.dataTransfer.effectAllowed = 'copy'; });
      return b;
    };
    function drawResults() {
      results.innerHTML = ''; hits = [];
      const q = norm(search.value.trim());
      if (q) {
        hits = FP_LIBRARY.map((e, i) => [i, score(e, q)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 60).map((x) => x[0]);
        results.append(h('p', { class: 'fp-hint' }, hits.length ? `${hits.length} résultat${hits.length > 1 ? 's' : ''} · Entrée ajoute le premier` : 'Rien trouvé. Essaie un autre mot, ou pose une « Zone » et nomme-la.'));
        hits.forEach((i, k) => results.append(entryBtn(i, k === 0)));
        return;
      }
      if (lastCat) {
        results.append(h('button', { class: 'fp-back', onclick: () => { lastCat = ''; drawResults(); } }, '← Toutes les catégories'), h('h4', null, lastCat));
        FP_LIBRARY.forEach((e, i) => { if (e.cat === lastCat) results.append(entryBtn(i)); });
        return;
      }
      const recent = (DB.settings.fpRecent || []).map((nm) => FP_LIBRARY.findIndex((e) => e.name === nm)).filter((i) => i >= 0);
      if (recent.length) { results.append(h('h4', null, 'Récents')); recent.forEach((i) => results.append(entryBtn(i))); }
      results.append(h('h4', null, `${FP_LIBRARY.length} objets par catégorie`));
      for (const c of CATS()) results.append(h('button', { class: 'fp-cat', onclick: () => { lastCat = c; drawResults(); results.scrollTop = 0; } }, h('span', null, c), h('small', null, String(FP_LIBRARY.filter((e) => e.cat === c).length))));
    }
    search.addEventListener('input', drawResults);
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && hits.length) { e.preventDefault(); search.blur(); addEntry(FP_LIBRARY[hits[0]]); }
      else if (e.key === 'Escape') { search.value = ''; drawResults(); stage.focus({ preventScroll: true }); }
    });
    drawResults();

    /* --- scène --- */
    const stage = h('div', { class: 'fp-stage', tabindex: 0 });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'plan'); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    const scaleLbl = h('div', { class: 'fp-scale' });
    const marquee = h('div', { class: 'fp-marquee' });
    const floatBar = h('div', { class: 'fp-float' });
    const undoBtn = h('button', { class: 'btn sm icon', title: 'Annuler (⌘Z)', html: '<span style="font-size:15px">↶</span>', onclick: () => restore(undo, redo) });
    const redoBtn = h('button', { class: 'btn sm icon', title: 'Rétablir (⇧⌘Z)', html: '<span style="font-size:15px">↷</span>', onclick: () => restore(redo, undo) });
    function paintHist() { undoBtn.disabled = !undo.length; redoBtn.disabled = !redo.length; }
    const snapBtn = h('button', { class: 'btn sm active', title: 'Aligner sur 10 cm (Alt pour un placement libre)', html: 'Aimanter', onclick: () => { snap = !snap; snapBtn.classList.toggle('active', snap); } });
    stage.append(h('div', { class: 'fp-tools' }, undoBtn, redoBtn, h('span', { class: 'fp-sep' }),
      h('button', { class: 'btn sm icon', title: 'Zoom arrière', html: icon('zoomout'), onclick: () => zoom(1.25) }),
      h('button', { class: 'btn sm icon', title: 'Zoom avant', html: icon('zoomin'), onclick: () => zoom(0.8) }),
      h('button', { class: 'btn sm icon', title: 'Tout voir', html: icon('fit'), onclick: () => { fit(); applyVB(); } }), snapBtn,
      h('button', { class: 'btn sm icon', title: 'Raccourcis', html: '<b style="font-size:13px">?</b>', onclick: help })), svg, marquee, floatBar, scaleLbl);
    paintHist();
    const insp = h('div', { class: 'fp-insp' });
    wrap.append(pal, stage, insp);
    root.append(wrap);

    function help() {
      const rows = [['Glisser un objet', 'le déplacer'], ['Glisser sur le vide', 'sélectionner plusieurs objets'], ['Maj + clic', 'ajouter ou retirer de la sélection'], ['⌘A', 'tout sélectionner'],
        ['⌘C / ⌘V', 'copier / coller (aussi vers un autre plan)'], ['⌘D', 'dupliquer'], ['Suppr', 'effacer'], ['Flèches', 'déplacer de 10 cm (Maj : 50 cm)'], ['R', 'tourner de 15°'], ['+ / −', 'agrandir / rétrécir'],
        ['[ / ]', 'mettre derrière / devant'], ['H / V', 'miroir horizontal / vertical'], ['⌘L', 'verrouiller / déverrouiller'], ['C · P · L', 'ajouter caméra · comédien · projecteur sous la souris'], ['?', 'cette aide'],
        ['Double-clic', 'renommer'], ['Clic droit', 'menu de l’objet'], ['Deux doigts / Espace + glisser', 'se déplacer dans le plan'], ['Pincer ou ⌘ + molette', 'zoomer'], ['Taper un mot (⌘F)', 'chercher un objet'], ['⌘Z / ⇧⌘Z', 'annuler / rétablir']];
      modal({ title: 'Raccourcis du plan au sol', body: h('div', { class: 'fp-help' }, ...rows.map(([k, v]) => h('div', null, h('kbd', null, k), h('span', null, v)))) });
    }

    function fit() { const W = Number(plan.width) || 10, H = Number(plan.height) || 8; vb = { x: -0.7, y: -0.7, w: W + 1.4, h: H + 1.4 }; }
    function applyVB() { svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`); const ctm = svg.getScreenCTM(); if (ctm) scaleLbl.textContent = `1 m = ${Math.round(ctm.a)} px · ${plan.width} × ${plan.height} m · ${plan.items.length} élément${plan.items.length > 1 ? 's' : ''}`; placeFloat(); }
    function draw() { svg.innerHTML = svgMarkup(plan, APP, sels); applyVB(); }
    function zoom(f, cx, cy) {
      const ox = cx ?? vb.x + vb.w / 2, oy = cy ?? vb.y + vb.h / 2;
      const nw = clamp(vb.w * f, 1.5, 300); const k = nw / vb.w;
      vb = { x: ox - (ox - vb.x) * k, y: oy - (oy - vb.y) * k, w: nw, h: vb.h * k }; applyVB();
    }
    function pt(e) { const P = svg.createSVGPoint(); P.x = e.clientX; P.y = e.clientY; return P.matrixTransform(svg.getScreenCTM().inverse()); }
    const sn = (v, force) => (snap && !force ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000);
    const r2 = (v) => Math.round(v * 100) / 100;
    const selItems = () => plan.items.filter((i) => sels.includes(i.id));
    function selected() { return sels.length === 1 ? plan.items.find((i) => i.id === sels[0]) : null; }
    function select(ids) { sels = ids; draw(); inspector(); }
    function refresh() { ch(); draw(); inspector(); drawTabs(); }
    function addEntry(e, x, y) {
      const t = TYPES[e.type];
      const it = Object.assign({ id: uid('x'), type: e.type, x: sn(x ?? vb.x + vb.w / 2), y: sn(y ?? vb.y + vb.h / 2), rot: 0 }, clone(t.d), clone(e.d || {}));
      if (e.type === 'camera') { if (!e.d || !e.d.label || e.d.label === 'A') it.label = String.fromCharCode(65 + plan.items.filter((k) => k.type === 'camera').length); it.rot = -90; }
      plan.items.push(it); sels = [it.id];
      if (FP_LIBRARY.includes(e)) { const rec = (DB.settings.fpRecent || []).filter((nm) => nm !== e.name); rec.unshift(e.name); DB.settings.fpRecent = rec.slice(0, 8); }
      refresh(); if (!search.value) drawResults();
      stage.focus({ preventScroll: true });
    }
    function resize(it, f) {
      if (SIZED(it)) { it.w = Math.max(0.05, r2((Number(it.w) || 1) * f)); if ((TYPES[it.type] || {}).size === 'wh') it.h = Math.max(0.05, r2((Number(it.h) || 1) * f)); }
      else it.scale = clamp(r2(scaleOf(it) * f), 0.2, 8);
    }
    function paste(list, off = 0.4) {
      const ids = [];
      for (const it of list) { const c = Object.assign(clone(it), { id: uid('x'), x: r2(it.x + off), y: r2(it.y + off) }); plan.items.push(c); ids.push(c.id); }
      sels = ids;
    }
    const duplicate = () => paste(selItems());
    const removeSel = () => {
      const lk = selItems().filter((i) => i.locked);
      if (lk.length) toast(lk.length > 1 ? `${lk.length} objets verrouillés gardés` : 'Objet verrouillé', '⌘L pour le déverrouiller');
      plan.items = plan.items.filter((i) => !sels.includes(i.id) || i.locked); sels = sels.filter((id) => lk.some((i) => i.id === id));
    };
    const flipSel = (k) => { for (const it of selItems()) if (!it.locked) it[k] = !it[k]; };
    const lockSel = () => { const l = selItems(), on = !l.every((i) => i.locked); for (const it of l) { if (on) it.locked = true; else delete it.locked; } toast(on ? 'Verrouillé' : 'Déverrouillé', on ? 'L’objet ne bouge plus (⌘L pour libérer)' : ''); };
    // ajout rapide sous la souris
    let hover = null;
    const QUICK = { c: ['camera', 'Caméra'], p: ['actor', 'Comédien'], l: ['fresnel', 'Projecteur'] };
    const rotateSel = (d) => { for (const it of selItems().filter((x) => !x.locked)) it.rot = (((it.rot || 0) + d + 540) % 360) - 180; };
    const toFront = () => { const s = selItems(); plan.items = [...plan.items.filter((i) => !sels.includes(i.id)), ...s]; };
    const toBack = () => { const s = selItems(); plan.items = [...s, ...plan.items.filter((i) => !sels.includes(i.id))]; };
    const copy = () => { clip = clone(selItems()); toast(clip.length > 1 ? `${clip.length} objets copiés` : 'Objet copié', '⌘V pour coller, ici ou dans un autre plan'); };

    /* barre d'actions au-dessus de la sélection */
    function placeFloat() {
      const list = selItems();
      if (!list.length || drag) { floatBar.style.display = 'none'; return; }
      const ctm = svg.getScreenCTM(), sr = stage.getBoundingClientRect();
      if (!ctm) return;
      let minX = Infinity, minY = Infinity, maxX = -Infinity;
      for (const it of list) { const [bw, bh] = selBox(it), r = Math.max(bw, bh) / 2 + 0.45; minX = Math.min(minX, it.x - r); maxX = Math.max(maxX, it.x + r); minY = Math.min(minY, it.y - r); }
      const P = svg.createSVGPoint(); P.x = (minX + maxX) / 2; P.y = minY;
      const s = P.matrixTransform(ctm);
      floatBar.style.display = 'flex';
      const fw = floatBar.offsetWidth;
      floatBar.style.left = clamp(s.x - sr.left - fw / 2, 8, sr.width - fw - 8) + 'px';
      floatBar.style.top = clamp(s.y - sr.top - 46, 52, sr.height - 50) + 'px';
    }
    function drawFloat() {
      floatBar.innerHTML = '';
      const n1 = sels.length;
      const b = (ic, title, run) => h('button', { title, html: ic, onclick: (e) => { e.stopPropagation(); run(); refresh(); } });
      floatBar.append(
        b('<span class="rot">↺</span>', 'Tourner de −15°', () => rotateSel(-15)),
        b('<span class="rot">↻</span>', 'Tourner de +15° (R)', () => rotateSel(15)),
        b(icon('copy'), 'Dupliquer (⌘D)', duplicate),
        b('<span class="lay">▲</span>', 'Mettre devant (])', toFront),
        b('<span class="lay">▼</span>', 'Mettre derrière ([)', toBack),
        b('<span class="rot">⇋</span>', 'Miroir (H)', () => flipSel('flipX')),
        b(selItems().every((i) => i.locked) ? '🔒' : '🔓', 'Verrouiller (⌘L)', lockSel),
        ...(n1 > 1 ? [h('span', { class: 'cnt' }, `${n1}`)] : []),
        b(icon('trash'), 'Supprimer (Suppr)', removeSel));
      placeFloat();
    }

    // interactions : glisser un objet = le déplacer ; glisser sur le vide = cadre de sélection
    let drag = null;
    svg.addEventListener('pointerdown', (e) => {
      stage.focus({ preventScroll: true });
      if (e.button === 2) return;
      if (e.button === 1 || space) { e.preventDefault(); drag = { mode: 'pan', cx: e.clientX, cy: e.clientY, vb: Object.assign({}, vb) }; stage.classList.add('panning'); svg.setPointerCapture(e.pointerId); return; }
      const handle = e.target.closest('[data-handle]'), g = e.target.closest('.fp-item'), P = pt(e);
      if (handle && selected() && !selected().locked) drag = { mode: handle.dataset.handle, it: selected() };
      else if (g) {
        const id = g.dataset.id;
        if (e.shiftKey) { sels = sels.includes(id) ? sels.filter((x) => x !== id) : [...sels, id]; draw(); inspector(); return; }
        if (!sels.includes(id)) { sels = [id]; draw(); inspector(); }
        drag = { mode: 'move', P0: P, starts: selItems().filter((it) => !it.locked).map((it) => [it, it.x, it.y]) };
        if (!drag.starts.length) drag = null;
      } else {
        drag = { mode: 'box', P0: P, cx: e.clientX, cy: e.clientY, add: e.shiftKey, base: e.shiftKey ? sels.slice() : [] };
        if (!e.shiftKey && sels.length) { sels = []; draw(); inspector(); }
      }
      floatBar.style.display = 'none';
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag) { hover = pt(e); return; }
      if (drag.mode === 'pan') { const k = 1 / svg.getScreenCTM().a; vb.x = drag.vb.x - (e.clientX - drag.cx) * k; vb.y = drag.vb.y - (e.clientY - drag.cy) * k; applyVB(); return; }
      const P = pt(e);
      if (drag.mode === 'box') {
        const sr = stage.getBoundingClientRect();
        const x0 = Math.min(drag.cx, e.clientX), y0 = Math.min(drag.cy, e.clientY);
        Object.assign(marquee.style, { display: 'block', left: x0 - sr.left + 'px', top: y0 - sr.top + 'px', width: Math.abs(e.clientX - drag.cx) + 'px', height: Math.abs(e.clientY - drag.cy) + 'px' });
        const xa = Math.min(drag.P0.x, P.x), xb = Math.max(drag.P0.x, P.x), ya = Math.min(drag.P0.y, P.y), yb = Math.max(drag.P0.y, P.y);
        const inBox = plan.items.filter((it) => !it.locked && it.x >= xa && it.x <= xb && it.y >= ya && it.y <= yb).map((it) => it.id);
        const next = [...new Set([...drag.base, ...inBox])];
        if (next.join() !== sels.join()) { sels = next; svg.innerHTML = svgMarkup(plan, APP, sels); }
        drag.moved = true; return;
      }
      if (drag.mode === 'move') {
        const dx = P.x - drag.P0.x, dy = P.y - drag.P0.y;
        const [lead, lx0, ly0] = drag.starts[0] || [];
        const tx = sn(lx0 + dx, e.altKey) - lx0, ty = sn(ly0 + dy, e.altKey) - ly0;   // l'objet de tête s'aimante, le groupe suit
        for (const [it, x0, y0] of drag.starts) { it.x = r2(x0 + tx); it.y = r2(y0 + ty); }
        if (lead) { lead.x = sn(lx0 + dx, e.altKey); lead.y = sn(ly0 + dy, e.altKey); }
      } else {
        const it = drag.it;
        if (drag.mode === 'rot') { let a = deg(Math.atan2(P.y - it.y, P.x - it.x)) + 90; a = e.shiftKey ? Math.round(a) : Math.round(a / 5) * 5; it.rot = ((a + 540) % 360) - 180; }
        else if (drag.mode === 'size') {
          const r = rad(-(it.rot || 0)), dx = P.x - it.x, dy = P.y - it.y;
          const lx = dx * Math.cos(r) - dy * Math.sin(r), ly = dx * Math.sin(r) + dy * Math.cos(r);
          if (SIZED(it)) {
            it.w = Math.max(0.05, sn(Math.abs(lx) * 2 - 0.24, e.altKey));
            if ((TYPES[it.type] || {}).size === 'wh') it.h = Math.max(0.05, sn(Math.abs(ly) * 2 - 0.24, e.altKey));
          } else it.scale = clamp(Math.round((Math.max(Math.abs(lx), Math.abs(ly)) * 2) / (it.type === 'text' ? 0.7 : 0.9) * 20) / 20, 0.2, 8);
        }
      }
      drag.moved = true; draw();
    });
    const end = () => {
      if (!drag) return;
      const d = drag; drag = null;
      stage.classList.remove('panning'); marquee.style.display = 'none';
      if (d.mode === 'box') { inspector(); placeFloat(); return; }
      if (d.mode !== 'pan' && d.moved) { ch(); inspector(); drawTabs(); }
      placeFloat();
    };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('dblclick', (e) => {
      const g = e.target.closest('.fp-item'); if (!g) return;
      sels = [g.dataset.id]; draw(); inspector();
      const lbl = insp.querySelector('input'); if (lbl) { lbl.focus(); lbl.select(); }
    });
    svg.addEventListener('contextmenu', (e) => {
      const g = e.target.closest('.fp-item');
      e.preventDefault();
      if (!g) { if (clip.length) { const P = pt(e); ctxMenu(e, [{ label: `Coller ici (${clip.length})`, icon: 'copy', run: () => { const cx = clip.reduce((s, i) => s + i.x, 0) / clip.length, cy = clip.reduce((s, i) => s + i.y, 0) / clip.length; paste(clip.map((i) => Object.assign({}, i, { x: i.x - cx + P.x, y: i.y - cy + P.y })), 0); refresh(); } }]); } return; }
      if (!sels.includes(g.dataset.id)) { sels = [g.dataset.id]; draw(); inspector(); }
      ctxMenu(e, [
        ...(sels.length === 1 ? [{ label: 'Renommer', icon: 'edit', run: () => { const lbl = insp.querySelector('input'); if (lbl) { lbl.focus(); lbl.select(); } } }] : []),
        { label: 'Dupliquer', icon: 'copy', run: () => { duplicate(); refresh(); } },
        { label: 'Copier', icon: 'clipboard', run: copy },
        { label: 'Tourner de 90°', icon: 'rotate', run: () => { rotateSel(90); refresh(); } },
        { label: 'Mettre devant', icon: 'layers', run: () => { toFront(); refresh(); } },
        { label: 'Mettre derrière', icon: 'layers', run: () => { toBack(); refresh(); } },
        '-', { label: sels.length > 1 ? `Supprimer (${sels.length})` : 'Supprimer', icon: 'trash', danger: true, run: () => { removeSel(); refresh(); } }]);
    });
    function ctxMenu(e, items) {
      const pin = h('span', { style: { position: 'fixed', left: e.clientX + 'px', top: e.clientY + 'px', width: '1px', height: '1px' } });
      document.body.append(pin); popMenu(pin, items); setTimeout(() => pin.remove(), 50);
    }
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const mouseWheel = e.deltaMode === 1 || (Math.abs(e.deltaY) >= 40 && e.deltaX === 0 && Number.isInteger(e.deltaY) && !e.shiftKey);
      if (e.ctrlKey || e.metaKey || mouseWheel) { const P = pt(e); zoom(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), P.x, P.y); }
      else { const k = 1 / svg.getScreenCTM().a; vb.x += e.deltaX * k; vb.y += e.deltaY * k; applyVB(); }
    }, { passive: false });
    stage.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/plateau-fp')) e.preventDefault(); });
    stage.addEventListener('drop', (e) => {
      const t = e.dataTransfer.getData('text/plateau-fp'); if (t === '') return;
      e.preventDefault(); const P = pt(e);
      if (t.startsWith('E:')) { const [, type, name] = t.split(':'); addEntry(essEntry(type, name), P.x, P.y); }
      else addEntry(FP_LIBRARY[Number(t)], P.x, P.y);
    });
    stage.addEventListener('keyup', (e) => { if (e.key === ' ') { space = false; stage.classList.remove('grab'); } });
    stage.addEventListener('blur', () => { space = false; stage.classList.remove('grab'); });
    const editable = (t) => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const onDocKey = (e) => {
      if (!stage.isConnected) { document.removeEventListener('keydown', onDocKey); return; }
      if (e.target === stage || stage.contains(e.target) && editable(e.target) || editable(e.target) || document.querySelector('.backdrop, .menu')) return;
      onKey(e);
    };
    document.addEventListener('keydown', onDocKey);
    stage.addEventListener('keydown', (e) => { if (e.target === stage) onKey(e); });
    function onKey(e) {
      const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
      if (e.key === '?') { e.preventDefault(); help(); return; }
      if (!mod && !e.altKey && QUICK[k]) {
        e.preventDefault();
        const P = hover && hover.x >= vb.x && hover.x <= vb.x + vb.w && hover.y >= vb.y && hover.y <= vb.y + vb.h ? hover : null;
        addEntry(essEntry(...QUICK[k]), P ? P.x : undefined, P ? P.y : undefined); return;
      }
      if (e.key === ' ') { e.preventDefault(); space = true; stage.classList.add('grab'); return; }
      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) restore(redo, undo); else restore(undo, redo); return; }
      if (mod && k === 'f') { e.preventDefault(); search.focus(); search.select(); return; }
      if (mod && k === 'a') { e.preventDefault(); select(plan.items.map((i) => i.id)); return; }
      if (mod && k === 'v') { if (clip.length) { e.preventDefault(); paste(clip, 0.5); refresh(); } return; }
      const all = selItems(), list = all.filter((it) => !it.locked);
      if (mod && k === 'l' && all.length) { e.preventDefault(); lockSel(); refresh(); return; }
      const typeToSearch = () => { if (!mod && !e.altKey && e.key.length === 1 && /[\p{L}\p{N}]/u.test(e.key)) { e.preventDefault(); search.focus(); search.value = e.key; drawResults(); return true; } return false; };
      if (!all.length) { typeToSearch(); return; }
      const step = e.shiftKey ? 0.5 : 0.1;
      const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (mv) { e.preventDefault(); for (const it of list) { it.x = r2(it.x + mv[0]); it.y = r2(it.y + mv[1]); } }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); }
      else if (!mod && k === 'r') rotateSel(e.shiftKey ? -15 : 15);
      else if (mod && k === 'd') { e.preventDefault(); duplicate(); }
      else if (!mod && e.key === ']') { e.preventDefault(); toFront(); }
      else if (!mod && e.key === '[') { e.preventDefault(); toBack(); }
      else if (!mod && k === 'h') { e.preventDefault(); flipSel('flipX'); }
      else if (!mod && k === 'v') { e.preventDefault(); flipSel('flipY'); }
      else if (mod && k === 'c') { e.preventDefault(); copy(); return; }
      else if (!mod && (e.key === '+' || e.key === '=')) list.forEach((it) => resize(it, 1.1));
      else if (!mod && (e.key === '-' || e.key === '_')) list.forEach((it) => resize(it, 1 / 1.1));
      else if (e.key === 'Escape') sels = [];
      else { typeToSearch(); return; }
      refresh();
    }

    function inspector() {
      insp.innerHTML = '';
      drawFloat();
      const list = selItems();
      if (list.length > 1) {
        insp.append(h('h3', { class: 'sub' }, `${list.length} objets sélectionnés`),
          h('div', { class: 'chips', style: { marginBottom: '14px' } }, ...legend({ items: list }).map((l) => h('span', { class: 'chip' }, `${l.label} × ${l.count}`))),
          h('p', { class: 'dim', style: { fontSize: '12.5px', margin: '0 0 14px' } }, 'Glisse l’un d’eux pour déplacer tout le groupe. Flèches pour ajuster, R pour tourner.'),
          h('div', { class: 'row wrap' },
            h('button', { class: 'btn sm', html: icon('copy') + 'Dupliquer', onclick: () => { duplicate(); refresh(); } }),
            h('button', { class: 'btn sm', html: icon('clipboard') + 'Copier', onclick: copy }),
            h('button', { class: 'btn sm danger', html: icon('trash') + 'Supprimer', onclick: () => { removeSel(); refresh(); } })));
        return;
      }
      const it = list[0];
      if (!it) {
        insp.append(h('h3', { class: 'sub' }, 'Plan'));
        const pf = (l, k, o = {}) => insp.append(field(l, input(plan, k, o, () => { save(p); drawTabs(); })));
        pf('Nom', 'name'); pf('Séquence', 'scene', { placeholder: 'Ex. 2' });
        const dims = h('div', { class: 'form-grid' }, field('Largeur (m)', input(plan, 'width', { type: 'number', step: 0.5, min: 1 }, () => { save(p); fit(); draw(); drawTabs(); })), field('Profondeur (m)', input(plan, 'height', { type: 'number', step: 0.5, min: 1 }, () => { save(p); fit(); draw(); drawTabs(); })));
        insp.append(dims); dims.style.marginBottom = '11px';
        const bgBox = h('div', { class: 'fp-bg' });
        const drawBg = () => {
          bgBox.innerHTML = '';
          if (plan.bg && plan.bg.path) {
            const op = h('input', { type: 'range', min: 5, max: 100, value: Math.round((plan.bg.opacity ?? 0.5) * 100) });
            op.addEventListener('input', () => { plan.bg.opacity = Number(op.value) / 100; draw(); });
            op.addEventListener('change', () => { save(p); drawTabs(); });
            bgBox.append(h('div', { class: 'row', style: { gap: '8px' } }, h('span', { class: 'dim', style: { fontSize: '12.5px', flex: 1 } }, plan.bg.name || 'Image de fond'), h('button', { class: 'btn sm ghost danger', onclick: () => { delete plan.bg; save(p); draw(); drawTabs(); drawBg(); } }, 'Retirer')), field('Opacité', op));
          } else bgBox.append(h('button', { class: 'btn sm', html: icon('image') + 'Photo ou plan du lieu…', onclick: async () => {
            const files = await Bridge.call('pickFiles').catch((e) => { toast('Impossible', e.message, 'err'); return []; });
            const f = files && files[0]; if (!f) return;
            if (!/\.(png|jpe?g|gif|webp|heic|svg|pdf)$/i.test(f.name || f.path)) { toast('Choisis une image', 'PNG, JPEG, WebP…'); return; }
            plan.bg = { path: f.path, name: f.name, opacity: 0.5 }; save(p); draw(); drawTabs(); drawBg();
          } }));
        };
        drawBg();
        insp.append(field('Fond (reste fixe sous les objets)', bgBox));
        pf('Notes', 'notes', { type: 'textarea', rows: 3 });
        const lg = legend(plan);
        if (lg.length) insp.append(h('h3', { class: 'sub', style: { marginTop: '16px' } }, 'Légende'), h('div', { class: 'chips' }, ...lg.map((l) => h('span', { class: 'chip' }, `${l.label} × ${l.count}`))));
        const shots = p.shots.filter((s) => s.floorplan === plan.id || (!s.floorplan && (p.sequences || []).some((q) => q.num === s.scene && q.floorplan === plan.id)));
        if (shots.length) insp.append(h('h3', { class: 'sub', style: { marginTop: '16px' } }, 'Plans du découpage liés'), h('div', { class: 'chips' }, ...shots.map((s) => h('span', { class: 'chip' }, `${s.scene}.${s.number}`))));
        insp.append(h('div', { class: 'row wrap', style: { marginTop: '18px' } },
          h('button', { class: 'btn sm', html: icon('copy') + 'Dupliquer le plan', onclick: () => { const c = clone(plan); c.id = uid('fp'); c.name += ' (copie)'; p.floorplans.push(c); current[p.id] = c.id; save(p); App.rerender(); } }),
          h('button', { class: 'btn sm danger', html: icon('trash'), title: 'Supprimer ce plan', onclick: async () => { if (await confirmBox(`Supprimer « ${plan.name} » ?`, 'Le plan au sol et ses éléments seront effacés.')) { p.floorplans.splice(p.floorplans.indexOf(plan), 1); p.shots.forEach((s) => { if (s.floorplan === plan.id) s.floorplan = ''; }); (p.sequences || []).forEach((q) => { if (q.floorplan === plan.id) q.floorplan = ''; }); save(p); App.rerender(); } } })));
        insp.append(h('p', { class: 'dim', style: { fontSize: '12px', marginTop: '16px', lineHeight: 1.5 } }, 'Astuce : glisse sur le vide pour sélectionner plusieurs objets, clic droit pour le menu, ? pour les raccourcis.'));
        return;
      }
      const t = TYPES[it.type];
      insp.append(h('div', { class: 'row', style: { marginBottom: '12px', gap: '10px' } }, h('span', { style: { width: '32px', height: '32px', display: 'grid', flex: 'none' }, html: paletteIcon(it.type, it.type === 'obj' ? { w: it.w, h: it.h, shape: it.shape, deco: it.deco, style: it.style } : { color: it.color }) }), h('h3', { class: 'sub', style: { margin: 0 } }, nameOf(it))));
      const upd = () => { ch(); draw(); drawTabs(); };
      const f = (l, k, o = {}) => field(l, input(it, k, o, upd));
      insp.append(f(it.type === 'text' ? 'Texte' : 'Étiquette sur le plan', 'label'));
      if (it.type === 'camera') {
        // focales en un clic
        const fovText = () => `Champ horizontal ≈ ${Math.round(hfov(it))}°`;
        const fovLbl = h('p', { class: 'dim', style: { margin: '6px 0 10px', fontSize: '12.5px' } }, fovText());
        const chips = h('div', { class: 'fp-focals' });
        const paintChips = () => { chips.innerHTML = ''; for (const fo of FOCALS) chips.append(h('button', { class: Number(it.focal) === fo ? 'on' : '', onclick: () => { it.focal = fo; upd(); paintChips(); fovLbl.textContent = fovText(); focalIn.value = fo; } }, fo + '')); };
        const focalIn = input(it, 'focal', { type: 'number', step: 1, min: 4 }, () => { upd(); paintChips(); fovLbl.textContent = fovText(); });
        paintChips();
        insp.append(field('Focale (mm)', h('div', null, chips, h('div', { class: 'row', style: { gap: '8px', marginTop: '6px' } }, focalIn, h('span', { class: 'dim', style: { fontSize: '12px', whiteSpace: 'nowrap' } }, 'mm')))), fovLbl);
        insp.append(h('div', { class: 'form-grid', style: { marginBottom: '11px' } }, f('Portée (m)', 'range', { type: 'number', step: 0.5, min: 0.5 }),
          field('Capteur', input(it, 'sensor', { type: 'select', options: SENSORS.map(([v, l]) => [String(v), l]) }, () => { it.sensor = Number(it.sensor); upd(); fovLbl.textContent = fovText(); }))));
      }
      insp.append(h('div', { class: 'form-grid c3', style: { marginBottom: '11px' } }, f('X (m)', 'x', { type: 'number', step: 0.1 }), f('Y (m)', 'y', { type: 'number', step: 0.1 }), f('Rotation', 'rot', { type: 'number', step: 5 })));
      const sizeRow = h('div', { class: 'row', style: { gap: '6px', marginBottom: '11px' } },
        h('button', { class: 'btn sm', title: 'Rétrécir (−)', onclick: () => { resize(it, 1 / 1.1); upd(); inspector(); } }, '−'),
        h('button', { class: 'btn sm', title: 'Agrandir (+)', onclick: () => { resize(it, 1.1); upd(); inspector(); } }, '+'));
      if (t.size) {
        insp.append(h('div', { class: 'form-grid', style: { marginBottom: '8px' } }, f(it.type === 'path' || it.type === 'rail' ? 'Longueur (m)' : 'Largeur (m)', 'w', { type: 'number', step: 0.1, min: 0.05 }), t.size === 'wh' ? f('Profondeur (m)', 'h', { type: 'number', step: 0.1, min: 0.05 }) : h('span')));
        sizeRow.prepend(h('span', { class: 'dim', style: { fontSize: '12.5px', flex: 1 } }, 'Taille proportionnelle'));
      } else {
        const sl = h('input', { type: 'range', min: 20, max: 400, step: 5, value: Math.round(scaleOf(it) * 100) });
        const pc = h('b', { style: { fontSize: '12.5px', minWidth: '44px', textAlign: 'right' } }, Math.round(scaleOf(it) * 100) + ' %');
        sl.addEventListener('input', () => { it.scale = Number(sl.value) / 100; pc.textContent = sl.value + ' %'; draw(); });
        sl.addEventListener('change', () => { ch(); drawTabs(); });
        sizeRow.prepend(h('span', { class: 'dim', style: { fontSize: '12.5px' } }, 'Taille'), sl, pc); sl.style.flex = '1';
      }
      insp.append(sizeRow);
      if (it.type === 'obj') insp.append(field('Couleur', input(it, 'style', { type: 'select', options: MATS }, () => { upd(); inspector(); })));
      if (['fresnel', 'panel', 'softbox'].includes(it.type)) insp.append(h('div', { class: 'form-grid', style: { marginBottom: '11px' } }, f('Ouverture (°)', 'beam', { type: 'number', step: 5, min: 5 }), f('Portée (m)', 'range', { type: 'number', step: 0.5, min: 0.5 })));
      if (it.type === 'text') insp.append(f('Taille du texte (m)', 'size', { type: 'number', step: 0.05, min: 0.1 }));
      if (['fresnel', 'panel', 'softbox', 'tube', 'path'].includes(it.type)) { const c = h('input', { type: 'color', class: 'input', value: it.color || '#ffd28a' }); c.addEventListener('input', () => { it.color = c.value; draw(); }); c.addEventListener('change', upd); insp.append(field(it.type === 'path' ? 'Couleur' : 'Couleur de la lumière', c)); }
      insp.append(f('Notes', 'notes', { type: 'textarea', rows: 2 }));
    }

    fit(); requestAnimationFrame(() => { draw(); inspector(); });
    const ro = new ResizeObserver(() => applyVB()); ro.observe(stage);
    return () => ro.disconnect();
  }

  function newPlan(p) { return { id: uid('fp'), name: 'Plan ' + (p.floorplans.length + 1), scene: '', width: 10, height: 8, notes: '', items: [] }; }

  const focus = (p, id) => { current[p.id] = id; };
  return { TYPES, SENSORS, APP, mount, svgMarkup, standalone, legend, exportPNG, hfov, PRINT, nameOf, focus };
})();
