// 0.64: every stratagem, armory item and armory tab has a drawing of its own in js/icons.js, no two are drawn the same, and a
// stratagem that has none yet still shows the general mark of its kind.   Run: node test/icons.mjs
import { STRATS } from '../js/data/strat.js';
import { newKit, shopItems } from '../js/data/kit.js';
import { SHOP_TABS } from '../js/data/tabs.js';
import { hasMark, markBody, plateIcon } from '../js/icons.js';
let fails = 0;
const check = (name, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  (${info})` : ''}`); };
const strats = Object.keys(STRATS), items = shopItems(newKit()).map((it) => it.orb || it.id), tabs = SHOP_TABS.map((x) => 'tab.' + x.id);
const all = [...new Set([...strats, ...items, ...tabs])];
const none = all.filter((id) => !hasMark(id));
check('every stratagem, armory item and tab has its own icon', !none.length, none.length ? 'add to MARKS in js/icons.js: ' + none.join(', ') : `${all.length} icons`);
const seen = {}; for (const id of all) (seen[markBody(id)] ||= []).push(id);
const same = Object.values(seen).filter((l) => l.length > 1);
check('no two are drawn the same', !same.length, same.map((l) => l.join(' = ')).join('; '));
check('none has a broken number in its drawing', all.every((id) => !/NaN|undefined|null/.test(plateIcon(id))));
STRATS.test_new = { cat: 'SUPPORT', k: 'weapon' };
check('a new stratagem with no icon yet shows its kind\'s', !hasMark('test_new') && markBody('test_new').length > 20 && /<svg/.test(plateIcon('test_new')));
delete STRATS.test_new;
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
