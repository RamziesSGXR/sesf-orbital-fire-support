// (0.64) The Automatons' Fleet Carrier, seen from above it: a slab of a warship about two and a half Siege Cruisers long, open hangar
// bays down both flanks, its bridge aft, engines glowing. The planetary defence cannon is what brings it down. Drawn for this game.
// The model is 300 long and 74 wide, its bow at +x.
const TAU = Math.PI * 2;
const HULL = [[150, -6], [150, 6], [128, 17], [96, 19], [84, 30], [-58, 34], [-70, 27], [-112, 29], [-122, 37], [-146, 34], [-150, 20], [-150, -20], [-146, -34], [-122, -37], [-112, -29], [-70, -27], [-58, -34], [84, -30], [96, -19], [128, -17]];
const path = (c, P) => { c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
const place = (c, o) => { c.translate(o.x, o.y); c.rotate(o.ang); c.scale(o.s, o.s); };

export function carrierShadow(ctx, o) {
  if (o.alpha <= 0) return;
  ctx.save(); place(ctx, o); ctx.fillStyle = `rgba(0,0,0,${o.alpha})`; path(ctx, HULL); ctx.fill(); ctx.restore();
}
// o: { x, y, ang, s, hits (0..n), of, burn (0..1), alpha }
export function drawCarrier(ctx, o, now) {
  const fl = (k) => 0.6 + 0.4 * Math.sin(now * 9 + k * 2.1);
  ctx.save(); ctx.globalAlpha *= o.alpha; place(ctx, o);
  // engines, behind everything
  for (const y of [-26, -11, 11, 26]) { const g = ctx.createRadialGradient(-156, y, 0, -156, y, 20); g.addColorStop(0, `rgba(255,190,140,${0.9 * fl(y)})`); g.addColorStop(1, 'rgba(255,60,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(-156, y, 20, 0, TAU); ctx.fill(); }
  path(ctx, HULL); ctx.fillStyle = '#3d4145'; ctx.fill(); ctx.strokeStyle = '#16181a'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.save(); path(ctx, HULL); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-150, 8, 300, 40);                                   // the side away from the sun
  ctx.strokeStyle = 'rgba(10,12,14,0.6)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let x = -140; x < 150; x += 14) { ctx.moveTo(x, -40); ctx.lineTo(x, 40); } for (const y of [-22, 22]) { ctx.moveTo(-150, y); ctx.lineTo(150, y); } ctx.stroke();     // plating
  ctx.restore();
  // the flight deck down the middle
  ctx.fillStyle = '#2b2e31'; ctx.fillRect(-64, -9, 178, 18); ctx.strokeStyle = 'rgba(255,90,60,0.5)'; ctx.lineWidth = 0.8; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(112, 0); ctx.stroke(); ctx.setLineDash([]);
  // six hangar bays a side, a dropship in some
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = -52 + i * 22, y = k * 21; ctx.fillStyle = '#121415'; ctx.fillRect(x, y - 6.5, 17, 13); ctx.strokeStyle = `rgba(255,70,50,${0.55 * fl(i)})`; ctx.lineWidth = 0.9; ctx.strokeRect(x, y - 6.5, 17, 13);
    if ((i * 7 + (k > 0 ? 3 : 0)) % 3) { ctx.fillStyle = '#6a7075'; ctx.fillRect(x + 4, y - 2, 9, 4); ctx.fillRect(x + 6, y - 4.5, 4, 9); }
  }
  // the bridge, and turrets that never find anything to shoot at
  ctx.fillStyle = '#4d5257'; ctx.fillRect(-112, -15, 38, 30); ctx.fillStyle = '#5d6368'; ctx.fillRect(-104, -9, 22, 18); ctx.fillStyle = `rgba(255,60,40,${0.8 * fl(1)})`; ctx.fillRect(-84, -6, 2.4, 12);
  for (const [x, y] of [[104, 0], [126, 0], [-128, -22], [-128, 22]]) { ctx.fillStyle = '#25282a'; ctx.beginPath(); ctx.arc(x, y, 5.4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#6a7075'; ctx.lineWidth = 1.5; ctx.beginPath(); for (const q of [-1.6, 1.6]) { ctx.moveTo(x, y + q); ctx.lineTo(x + 12, y + q); } ctx.stroke(); }
  // where each shot went in: a torn hole, fire in it, smoke off it
  const AT = [[62, 8], [-30, -14], [-96, 6], [20, 16], [110, -6]];
  for (let i = 0; i < Math.min(o.hits, AT.length); i++) {
    const [x, y] = AT[i], r = 9 + i * 0.8;
    ctx.fillStyle = '#0c0a09'; ctx.beginPath(); for (let q = 0; q < 9; q++) { const a = (q / 9) * TAU, d = r * (q % 2 ? 0.66 : 1.05); ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } ctx.closePath(); ctx.fill();
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.5); g.addColorStop(0, `rgba(255,220,140,${0.9 * fl(i)})`); g.addColorStop(0.5, `rgba(255,110,40,${0.6 * fl(i + 1)})`); g.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, TAU); ctx.fill();
    for (let q = 0; q < 4; q++) { const u = (now * 0.35 + q / 4 + i * 0.13) % 1; ctx.fillStyle = `rgba(30,28,27,${0.45 * (1 - u)})`; ctx.beginPath(); ctx.arc(x - u * 46, y - u * 10, 4 + u * 13, 0, TAU); ctx.fill(); }
  }
  if (o.burn > 0) for (let i = 0; i < 12; i++) { const x = -130 + i * 24, y = ((i * 37) % 40) - 20, r = (10 + (i % 3) * 7) * o.burn * fl(i); const g = ctx.createRadialGradient(x, y, 0, x, y, r + 0.1); g.addColorStop(0, 'rgba(255,240,190,0.95)'); g.addColorStop(0.5, 'rgba(255,120,40,0.7)'); g.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r + 0.1, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// Its ground, for what stands under it: true when (x, y) is beneath the hull (a little over, so it fades in good time).
export function underCarrier(o, x, y) { const dx = x - o.x, dy = y - o.y, c = Math.cos(o.ang), s = Math.sin(o.ang); return Math.abs(dx * c + dy * s) < 158 * o.s && Math.abs(-dx * s + dy * c) < 44 * o.s; }
