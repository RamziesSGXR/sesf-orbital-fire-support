// Builds dist/orbital-fury.html: the whole game in one file (inline CSS and JS), and its soundtrack beside it (dist/music).
// Usage: node tools/bundle.mjs   (needs `npm install` for esbuild)
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRACKS } from '../js/data/tracks.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const js = await build({ entryPoints: [path.join(root, 'js/main.js')], bundle: true, minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: false, format: 'iife', target: 'es2020', write: false });
const css = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace('<link rel="stylesheet" href="css/style.css">', () => `<style>\n${css}\n</style>`);
html = html.replace('<script type="module" src="js/main.js"></script>', () => `<script>\n${js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}\n</script>`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', 'orbital-fury.html');
fs.writeFileSync(out, html);
// the soundtrack stays beside the page: the game plays it from music/
const music = path.join(root, 'dist', 'music');
fs.rmSync(music, { recursive: true, force: true }); fs.mkdirSync(music);
for (const f of new Set(Object.values(TRACKS).map((tr) => tr.file))) fs.copyFileSync(path.join(root, 'music', f), path.join(music, f));
fs.copyFileSync(path.join(root, 'music', 'CREDITS.txt'), path.join(music, 'CREDITS.txt'));
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);

// Fragment for hosts that supply their own <!doctype>/<head>/<body> (the Claude artifact preview).
const bodyInner = fs.readFileSync(path.join(root, 'index.html'), 'utf8').split('<body>')[1].split('</body>')[0]
  .replace('<script type="module" src="js/main.js"></script>', '');
const frag = `<title>Orbital Fury</title>\n<style>\n${css}\n</style>\n${bodyInner}\n<script>\n${js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
const fout = path.join(root, 'dist', 'artifact-fragment.html');
fs.writeFileSync(fout, frag);
console.log(`wrote ${fout} (${(frag.length / 1024).toFixed(0)} KB)`);
