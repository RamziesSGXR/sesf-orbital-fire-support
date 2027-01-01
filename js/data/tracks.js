// The soundtrack: which recording plays where. To swap one, put the new file in music/ and change its line here: the player
// (js/music.js), the CREDITS screen and the offline download all read this list. A new track needs a licence that allows use in a
// public repository, its credit here, and an entry in music/CREDITS.txt. tools/track.sh prepares the file.
//   file    in music/ (MP3)
//   gain    evens out the loudness between tracks (1 = as it is)
//   from    seconds in, where it starts; to: where it goes round again (it crossfades into its own start). Left out: the whole file
export const TRACKS = {
  menu:   { file: 'legionnaire.mp3', title: 'Legionnaire (2022 Remaster)', page: 'https://www.scottbuckley.com.au/library/legionnaire-2022/' },     // the title, the armory
  calm:   { file: 'decoherence.mp3', title: 'Decoherence', page: 'https://www.scottbuckley.com.au/library/decoherence/' },          // the briefing, and a mission while it is quiet
  bugs:   { file: 'vanguard.mp3',  title: 'Vanguard',  page: 'https://www.scottbuckley.com.au/library/vanguard/' },           // a fight, by enemy
  bots:   { file: 'uprising.mp3',      title: 'Uprising',      page: 'https://www.scottbuckley.com.au/library/uprising/' },
  squids: { file: 'simulacra.mp3',   title: 'Simulacra',   page: 'https://www.scottbuckley.com.au/library/simulacra/' },
  gun:    { file: 'terminus.mp3',    title: 'Terminus',    page: 'https://www.scottbuckley.com.au/library/terminus/' },             // a super heavy or a mothership in view, and the defence gun
  win:    { file: 'hyperion.mp3',    title: 'Hyperion',    page: 'https://www.scottbuckley.com.au/library/hyperion/' },
  lose:   { file: 'shadows.mp3', title: 'Shadows and Dust', page: 'https://www.scottbuckley.com.au/library/shadows-and-dust/' },
};
// Every track above is by this composer. (One by someone else carries its own by, licence, licenceUrl and site.)
export const COMPOSER = { by: 'Scott Buckley', licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/', site: 'https://www.scottbuckley.com.au' };

// The credits as HTML: each composer once, with their tracks and licence. The titles link to where each came from.
export function musicCredits() {
  const link = (url, s) => `<a href="${url}" target="_blank" rel="noopener">${s}</a>`, by = new Map(), seen = new Set();
  for (const tr of Object.values(TRACKS)) {
    if (seen.has(tr.file)) continue; seen.add(tr.file);
    const c = { ...COMPOSER, ...tr }, k = c.by + c.licence;
    if (!by.has(k)) by.set(k, { c, list: [] });
    by.get(k).list.push(link(tr.page, tr.title));
  }
  return [...by.values()].map(({ c, list }) => `<b>${link(c.site, c.by)}</b><small>${list.join(', ')} · ${link(c.licenceUrl, c.licence)}</small>`).join('');
}
