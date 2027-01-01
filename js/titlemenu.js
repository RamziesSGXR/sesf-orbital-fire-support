// (0.65) The main menu is called down like a stratagem: every entry has its icon and its arrows, and on a keyboard the arrows
// (or W A S D) dial it, as well as a click, a tap or Tab and Enter. The codes are the ones Helldivers know, each for its own job:
// Reinforce puts you back in, Resupply loads what you have saved, the flag is the campaign, the precision strike is Quick Play and
// the SOS beacon asks for help. No code is the start of another.
import { icon } from './icons.js';

const CODES = { 'btn-resume': 'UDRLU', 'btn-load-t': 'DDUR', 'btn-campaign': 'DUDU', 'btn-play': 'RRU', 'btn-tutorial': 'UDRU' };
const TURN = { U: 0, R: 90, D: 180, L: 270 };
const KEY = { ArrowUp: 'U', KeyW: 'U', ArrowRight: 'R', KeyD: 'R', ArrowDown: 'D', KeyS: 'D', ArrowLeft: 'L', KeyA: 'L' };
const svg = (body, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" focusable="false">${body}</svg>`;
const ARROW = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path transform="rotate(${TURN[d]} 8 8)" fill="currentColor" d="M8 1l6.500 6.500H10.600V15H5.400V7.500H1.500z"/></svg>`;
// stencils to go with js/icons.js
const ICONS = {
  'btn-resume': svg('<path d="M12 2h8v5h-8zM10.500 8.500h11l2.500 4v6.500l-4 2.500h-8L8 19v-6.500z"/><path d="M4 22l12 8 12-8v-4.500l-4 2.800-8 4.700-8-4.700-4-2.800z"/>'),
  'btn-load-t': icon('resupply'), 'btn-campaign': icon('true_flag'), 'btn-play': icon('orb_precision'),
  'btn-tutorial': svg('<path d="M14.400 13h3.200L22 29h-4l-.900-4h-2.200L14 29h-4zM16 5.500a3.200 3.200 0 1 1 0 6.400a3.200 3.200 0 0 1 0-6.400z"/><path fill="none" stroke="currentColor" stroke-width="2.400" d="M10 3.500a7.500 7.500 0 0 0 0 10.500M22 3.500a7.500 7.500 0 0 1 0 10.500M6 .800a12.500 12.500 0 0 0 0 16M26 .800a12.500 12.500 0 0 1 0 16"/>'),
  'btn-settings': svg('<path d="M3 6h12v3.500H3zM22 6h7v3.500h-7zM3 14.300h5v3.500H3zM15 14.300h14v3.500H15zM3 22.500h14v3.500H3zM24 22.500h5v3.500h-5z"/><path d="M16.200 3.500h4.600v8.500h-4.600zM9.200 11.800h4.600v8.500H9.200zM18.200 20h4.600v8.500h-4.600z"/>'),
  'btn-credits-t': svg('<path d="M16 2l3.600 8.300 9 .800-6.800 6 2 8.900L16 21.300 8.200 26l2-8.900-6.800-6 9-.800z"/><path d="M6 28h20v2.400H6z"/>'),
  'lnk-fb-t': svg('<path fill-rule="evenodd" d="M3 5h26v17H15l-7 7v-7H3zM8 10v2.600h16V10zM8 14.800v2.600h10v-2.600z"/>'),
  'btn-offline-t': svg('<path d="M13.400 3h5.200v10H25l-9 9.500L7 13h6.400z"/><path d="M3 21h3.600v5h18.800v-5H29v8.600H3z"/>'),
  'lnk-sp-t': svg('<path d="M14.800 28.500C6 21.500 3 17.500 3 12.200 3 8 6 5 9.800 5c2 0 3.800.900 5 2.500zM17.200 28.500V7.500c1.200-1.600 3-2.500 5-2.500C26 5 29 8 29 12.200c0 5.300-3 9.300-11.800 16.300z"/>'),
};

// The name, cut as a stencil. The O is the gunsight.
const GLYPH = {
  O: [100, 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0zM50 21A29 29 0 1 0 50 79A29 29 0 1 0 50 21z', 'M46.500 12h7v25h-7zM46.500 63h7v25h-7zM12 46.500h25v7H12zM63 46.500h25v7H63z'],
  R: [74, 'M0 0H60L74 15V46L63 57L74 68V100H50V70L43 62H24V100H0zM24 21V42H45L50 37V26L45 21z'],
  B: [74, 'M0 0H60L73 14V41L64 50L74 60V86L61 100H0zM24 20V40H44L48 36V24L44 20zM24 60V80H45L50 75V65L45 60z'],
  I: [24, 'M0 0H24V100H0z'], T: [72, 'M0 0H72V22H48V100H24V22H0z'],
  A: [74, 'M17 0H57L74 18V100H50V72H24V100H0V18zM30 21L24 27V52H50V27L44 21z'], L: [62, 'M0 0H24V78H62V100H0z'],
  F: [66, 'M0 0H66V22H24V41H57V62H24V100H0z'], U: [74, 'M0 0H24V72L30 78H44L50 72V0H74V84L58 100H16L0 84z'], Y: [76, 'M0 0H24V30L31 38H45L52 30V0H76V42L62 57H50V100H26V57H14L0 42z'],
};
function word(s, x, y, cls) {
  let out = '';
  for (const ch of s) {
    const [w, d, extra] = GLYPH[ch];
    // the stencil's bridge through each letter (the gunsight is held by its own wires)
    out += `<g transform="translate(${x} ${y})"><path fill-rule="evenodd" d="${d}"/>${extra ? `<path d="${extra}"/>` : ''}</g>`;
    x += w + 8;
  }
  return `<g class="${cls}">${out}</g>`;
}
const widthOf = (s) => [...s].reduce((a, ch) => a + GLYPH[ch][0] + 8, -8);
function logo() {
  const w = widthOf('ORBITAL'), f = widthOf('FURY');
  return `<svg class="mm-logo" viewBox="0 0 ${w} 212" aria-hidden="true" focusable="false"><defs><mask id="mm-cut"><path fill="#fff" d="M0 0H${w}V212H0z"/><path fill="#000" d="M104 48H${w}V52.500H104zM0 160H${w}V164.500H0z"/></mask></defs>`
    + `<g mask="url(#mm-cut)">${word('ORBITAL', 0, 0, 'a')}${word('FURY', w - f, 112, 'b')}</g></svg>`;
}

// shown: whether the menu is up with nothing over it. snd: { tap, call, no }.
export function setupMenu({ shown, snd }) {
  const menu = document.getElementById('tt-menu'), hint = document.getElementById('tt-hint'), rows = Object.keys(CODES).map((id) => document.getElementById(id));
  document.getElementById('tt-mark').insertAdjacentHTML('beforeend', logo());
  for (const [id, svgText] of Object.entries(ICONS)) document.getElementById(id).insertAdjacentHTML('afterbegin', `<b class="mm-ic">${svgText}</b>`);
  for (const b of rows) b.insertAdjacentHTML('beforeend', `<em class="mm-code" aria-hidden="true">${[...CODES[b.id]].map(ARROW).join('')}</em>`);

  // one line under the menu says what the entry under the pointer does
  const say = (b) => { const s = b && b.querySelector('small'); hint.textContent = s ? s.textContent : ''; };
  const all = [...menu.querySelectorAll('.tt-item')];
  for (const b of all) { b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') say(b); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) say(b); }); b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') say(null); }); b.addEventListener('blur', () => say(null)); }

  let typed = '', timer = 0, busy = false;
  const live = () => rows.filter((b) => !b.classList.contains('hidden'));
  const paint = () => { for (const b of rows) { const on = typed && CODES[b.id].startsWith(typed); b.classList.toggle('dial', !!on); b.classList.toggle('dim', !!typed && !on); [...b.querySelector('.mm-code').children].forEach((a, i) => a.classList.toggle('lit', !!on && i < typed.length)); } };
  const reset = () => { clearTimeout(timer); typed = ''; paint(); };
  window.addEventListener('keydown', (e) => {
    const d = KEY[e.code];
    if (busy || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !shown()) return;
    if (!d) { if (typed && e.code !== 'ShiftLeft') reset(); return; }
    e.preventDefault();
    const fits = (s) => live().some((b) => CODES[b.id].startsWith(s));
    if (fits(typed + d)) { typed += d; snd.tap(); } else { const had = typed; typed = fits(d) ? d : ''; if (had || !typed) snd.no(); else snd.tap(); }
    paint(); clearTimeout(timer); timer = setTimeout(reset, 2500);
    const hit = live().find((b) => CODES[b.id] === typed);
    if (!hit) return;
    clearTimeout(timer); busy = true; snd.call(); hit.classList.add('called');
    setTimeout(() => { busy = false; hit.classList.remove('called'); reset(); if (shown()) hit.click(); }, 220);
  });
  return { say: (text) => { hint.textContent = text; }, reset };
}
