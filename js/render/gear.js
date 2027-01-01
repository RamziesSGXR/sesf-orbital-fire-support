// (0.64) What the Helldivers ride, wear and carry on their backs, seen from straight above: the recon vehicles and the two tanks,
// the exosuits, the backpacks and the guard dogs. Drawn for this game; the shapes only say which is which.
const TAU = Math.PI * 2;
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); };
const box = (c, x, y, w, h, fill, line, lw) => { c.beginPath(); c.rect(x, y, w, h); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); } };
const poly = (c, pts, fill, line, lw) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); } };
const HULL = '#6d7a70', DARK = '#2a302c', LIT = '#a9b6ab';

// Returns how far it reaches, for its bar and its label.
export function drawVehicle(ctx, s, now, px, hit, ac) {
  const F = s.F || {}, tank = !!F.tank, L = tank ? 10.5 : 7.6, W = tank ? 6.6 : 4.2, lw = px(1.2), hull = hit ? '#fff' : s.wreck ? '#4a3a32' : HULL;
  const ga = (s.gunA ?? s.face) - s.face;
  ctx.save(); ctx.translate(s.x, s.y);
  ctx.save(); ctx.translate(tank ? 1.1 : 0.7, tank ? 0.8 : 0.5); ctx.rotate(s.face); box(ctx, -L / 2, -W / 2, L, W, 'rgba(0,0,0,0.4)'); ctx.restore();
  ctx.rotate(s.face);
  if (tank) {
    for (const k of [-1, 1]) {      // the tracks, their links moving with the ground
      box(ctx, -L / 2, k * (W / 2 - 0.75) - 0.75, L, 1.5, DARK);
      ctx.strokeStyle = 'rgba(190,200,190,0.35)'; ctx.lineWidth = 0.22; ctx.beginPath();
      const o = (((s.x + s.y) % 1.2) + 1.2) % 1.2; for (let x = -L / 2 + o; x < L / 2; x += 1.2) { ctx.moveTo(x, k * (W / 2 - 0.75) - 0.7); ctx.lineTo(x, k * (W / 2 - 0.75) + 0.7); } ctx.stroke();
    }
    poly(ctx, [[-L / 2 + 0.3, -W / 2 + 1.4], [L / 2 - 1.6, -W / 2 + 1.4], [L / 2, -1], [L / 2, 1], [L / 2 - 1.6, W / 2 - 1.4], [-L / 2 + 0.3, W / 2 - 1.4]], hull, ac, lw);
    box(ctx, -L / 2 + 0.8, -1.3, 1.6, 2.6, DARK);
    ctx.rotate(ga);
    if (F.cannon) {                 // the Bastion: one long gun in a big turret
      box(ctx, 1.4, -0.42, 7, 0.84, LIT); box(ctx, 7.6, -0.65, 1.1, 1.3, DARK); box(ctx, 1.2, 0.75, 2.6, 0.28, DARK);
      poly(ctx, [[-2.4, -1.5], [1.3, -1.9], [2.3, -0.8], [2.3, 0.8], [1.3, 1.9], [-2.4, 1.5]], hit ? '#fff' : '#839086', 'rgba(0,0,0,0.5)', px(1));
    } else {                        // the Maelstrom: twin guns between two racks of ten missiles
      for (const k of [-1, 1]) {
        box(ctx, 1, k * 0.45 - 0.17, 3.9, 0.34, LIT);
        box(ctx, -1.5, k * 2.15 - 0.85, 3.1, 1.7, hit ? '#fff' : '#839086', 'rgba(0,0,0,0.5)', px(1));
        const left = Math.ceil((s.pods || 0) / 2);
        for (let i = 0; i < 10; i++) { ctx.fillStyle = i < left ? '#ff7a4a' : '#22261f'; ctx.fillRect(-1.2 + (i % 5) * 0.54, k * 2.15 - 0.55 + Math.floor(i / 5) * 0.62, 0.34, 0.4); }
      }
      disc(ctx, 0, 0, 1.3); ctx.fillStyle = hit ? '#fff' : '#839086'; ctx.fill();
    }
  } else {
    for (const x of [-2.5, 2.3]) for (const k of [-1, 1]) box(ctx, x - 0.85, k * (W / 2 - 0.1) - 0.42, 1.7, 0.84, DARK);      // wheels
    poly(ctx, [[-L / 2, -1.5], [L / 2 - 1.8, -1.6], [L / 2, -1.1], [L / 2, 1.1], [L / 2 - 1.8, 1.6], [-L / 2, 1.5]], hull, ac, lw);
    box(ctx, 0.9, -1.1, 0.7, 2.2, 'rgba(150,200,230,0.75)');       // the windscreen
    if (F.supply) { box(ctx, -3.5, -1.25, 2.3, 2.5, '#c9a63a', 'rgba(0,0,0,0.5)', px(1)); box(ctx, -2.5, -1.25, 0.3, 2.5, DARK); }
    ctx.save(); ctx.translate(-0.6, 0); ctx.rotate(ga);
    if (F.gun === 'flame') { for (const k of [-0.5, 0.5]) { ctx.beginPath(); ctx.ellipse(-1.3, k, 0.75, 0.42, 0, 0, TAU); ctx.fillStyle = '#ff8a3a'; ctx.fill(); } poly(ctx, [[0.4, -0.25], [2.6, -0.6], [2.6, 0.6], [0.4, 0.25]], LIT); }
    else box(ctx, 0.3, -0.2, 3.3, 0.4, LIT);
    disc(ctx, 0, 0, 0.8); ctx.fillStyle = DARK; ctx.fill(); ctx.restore();
  }
  ctx.restore();
  return L / 2;
}

// An exosuit: the man inside is the same size as ever, so it is drawn round him. R: half its width.
export function drawSuit(ctx, a, now, px, hit, ac) {
  const mc = a.mech, id = mc.id, R = Math.max(3.4, px(8)), ang = a.aimUntil > 0 && a.aimA !== undefined ? a.aimA : a.face || 0, u = R / 3.4, body = hit ? '#fff' : '#7d8a80';
  const walk = Math.sin((a.x + a.y) * 1.6) * 0.7 * u;
  ctx.save(); ctx.translate(a.x, a.y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; disc(ctx, 0.9 * u, 0.7 * u, 2.9 * u); ctx.fill();
  ctx.save(); ctx.rotate(a.face || 0);
  for (const k of [-1, 1]) box(ctx, -1.2 * u + k * walk, k * 1.35 * u - 0.6 * u, 2.7 * u, 1.2 * u, DARK);      // the feet
  ctx.restore();
  ctx.rotate(ang);
  const arm = (k, what) => {
    const y = k * 2.55 * u;
    if (what === 'twin') { for (const o of [-0.35, 0.35]) box(ctx, 0.2 * u, y + o * u - 0.17 * u, 4 * u, 0.34 * u, LIT); box(ctx, -1 * u, y - 0.65 * u, 1.7 * u, 1.3 * u, DARK); }
    else if (what === 'gat') { for (const o of [-0.34, 0, 0.34]) box(ctx, 0.4 * u, y + o * u - 0.1 * u, 2.9 * u, 0.2 * u, LIT); box(ctx, 2.7 * u, y - 0.5 * u, 0.3 * u, u, DARK); box(ctx, -1 * u, y - 0.6 * u, 1.6 * u, 1.2 * u, DARK); }
    else if (what === 'pod') { box(ctx, -1.1 * u, y - 0.75 * u, 2.7 * u, 1.5 * u, '#8f9c91', 'rgba(0,0,0,0.5)', px(1)); for (let i = 0; i < 4; i++) { ctx.fillStyle = mc.rkt > i * 3 ? '#ff7a4a' : '#22261f'; ctx.fillRect(1.05 * u, y - 0.6 * u + i * 0.32 * u, 0.4 * u, 0.2 * u); } }
    else if (what === 'flame') { poly(ctx, [[0, y - 0.3 * u], [2.5 * u, y - 0.65 * u], [2.5 * u, y + 0.65 * u], [0, y + 0.3 * u]], LIT); ctx.fillStyle = '#ff8a3a'; disc(ctx, -0.7 * u, y, 0.75 * u); ctx.fill(); }
    else if (what === 'cannon') { box(ctx, -0.9 * u, y - 0.55 * u, 1.8 * u, 1.1 * u, DARK); box(ctx, 0.8 * u, y - 0.27 * u, 3.6 * u, 0.54 * u, LIT); box(ctx, 4 * u, y - 0.42 * u, 0.5 * u, 0.84 * u, DARK); }
    else if (what === 'gren') { box(ctx, -0.9 * u, y - 0.6 * u, 1.6 * u, 1.2 * u, DARK); box(ctx, 0.6 * u, y - 0.45 * u, 2 * u, 0.9 * u, LIT); ctx.fillStyle = '#ffb020'; disc(ctx, 0, y, 0.38 * u); ctx.fill(); }
    else if (what === 'plate') { ctx.beginPath(); ctx.arc(0, 0, 4 * u, -1.15, 0.35); ctx.arc(0, 0, 3.3 * u, 0.35, -1.15, true); ctx.closePath(); ctx.fillStyle = hit ? '#fff' : '#9fb3a6'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = px(1); ctx.stroke(); }
  };
  const kit = id === 'mech_eman' ? ['twin', 'twin'] : id === 'mech_lumb' ? ['flame', 'cannon'] : id === 'mech_brk' ? ['plate', 'gren'] : ['gat', 'pod'];
  arm(-1, kit[0]); arm(1, kit[1]);
  poly(ctx, [[-1.9 * u, -1.5 * u], [0.9 * u, -1.9 * u], [1.9 * u, -0.9 * u], [1.9 * u, 0.9 * u], [0.9 * u, 1.9 * u], [-1.9 * u, 1.5 * u]], body, ac, px(1.4));
  box(ctx, 0.9 * u, -0.7 * u, 0.55 * u, 1.4 * u, '#ffd24a');      // the slit he looks through
  box(ctx, -2.4 * u, -0.8 * u, 0.8 * u, 1.6 * u, DARK);           // the engine
  ctx.restore();
  return R * 1.25;
}

// What is on his back, and the shield it throws up.
export function drawPack(ctx, m, a, now, px) {
  const q = a.pack, t = m.t, r = Math.max(1, px(2.2)), ang = a.aimUntil > 0 && a.aimA !== undefined ? a.aimA : a.face || 0, hot = t - q.hitAt < 0.12;
  if (q.pk === 'bubble' && q.hp > 0) {
    const f = q.hp / q.maxHp, R = Math.max(2.6, px(8));
    ctx.fillStyle = `rgba(120,200,255,${0.08 + 0.1 * f + (hot ? 0.3 : 0)})`; disc(ctx, a.x, a.y, R); ctx.fill();
    ctx.strokeStyle = `rgba(170,225,255,${0.3 + 0.55 * f})`; ctx.lineWidth = px(1.3); disc(ctx, a.x, a.y, R); ctx.stroke();
  } else if (q.pk === 'wall' && q.hp > 0) {
    const f = q.hp / q.maxHp, R = Math.max(3.4, px(10));
    ctx.strokeStyle = `rgba(150,220,255,${0.35 + 0.5 * f})`; ctx.lineWidth = Math.max(px(hot ? 4 : 2.6), 0.5); ctx.beginPath(); ctx.arc(a.x, a.y, R, ang - q.p.arc * 0.7, ang + q.p.arc * 0.7); ctx.stroke();
  } else if (q.pk === 'plate') {
    const R = Math.max(1.5, px(4.4)); ctx.strokeStyle = hot ? '#fff' : '#c3cec7'; ctx.lineWidth = Math.max(px(2.2), 0.45); ctx.beginPath(); ctx.moveTo(a.x + Math.cos(ang - 0.7) * R, a.y + Math.sin(ang - 0.7) * R); ctx.lineTo(a.x + Math.cos(ang + 0.7) * R, a.y + Math.sin(ang + 0.7) * R); ctx.stroke();
    return;
  }
  const up = q.pk === 'hover' && t < q.hoverUntil;
  if (up) {
    ctx.strokeStyle = 'rgba(150,220,255,0.6)'; ctx.lineWidth = px(1.2); const w = 2 + (now * 3) % 1 * 1.6; disc(ctx, a.x, a.y, w); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; disc(ctx, a.x + 2, a.y + 1.5, 1.1); ctx.fill();
  }
  const col = { bubble: '#8fd0ff', wall: '#8fd0ff', supply: '#ffd24a', hover: '#cfe9ff', warp: '#c79bff', bomb: '#ff5a3a' }[q.pk] || '#cfe9ff';
  ctx.save(); ctx.translate(a.x - Math.cos(ang) * r * 0.9, a.y - Math.sin(ang) * r * 0.9); ctx.rotate(ang);
  box(ctx, -r * 0.45, -r * 0.6, r * 0.9, r * 1.2, '#2a302c', col, px(1.1));
  ctx.restore();
}

// A guard dog: a small drone with two rotors; its colour says what it fires.
export function drawDog(ctx, s, now, px, hit, ac) {
  const r = Math.max(1.1, px(3.4)), st = s.D && s.D.style, col = { laser: '#ff5a4a', flame: '#ff8a3a', gas: '#b6f06a', zap: '#a9dcff' }[st] || '#ffe600';
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; disc(ctx, s.x + r * 1.1, s.y + r * 0.9, r); ctx.fill();
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.face || 0);
  for (const k of [-1, 1]) { ctx.strokeStyle = ac; ctx.lineWidth = px(1); disc(ctx, 0, k * r * 1.05, r * 0.6); ctx.stroke(); const w = now * 40 * k; ctx.strokeStyle = 'rgba(230,240,235,0.6)'; ctx.beginPath(); ctx.moveTo(-Math.cos(w) * r * 0.55, k * r * 1.05 - Math.sin(w) * r * 0.55); ctx.lineTo(Math.cos(w) * r * 0.55, k * r * 1.05 + Math.sin(w) * r * 0.55); ctx.stroke(); }
  box(ctx, -r * 0.7, -r * 0.45, r * 1.3, r * 0.9, hit ? '#fff' : '#56615a', ac, px(1)); box(ctx, r * 0.5, -r * 0.16, r * 0.8, r * 0.32, col);
  ctx.restore();
}
