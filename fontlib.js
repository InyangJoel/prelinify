/* Prelinify — font library: bundled fonts (work offline) + Google Fonts loaded on demand */
'use strict';

/* bundled with the app: [family, category, [[file, weight, style], ...]] */
const LOCAL_FONTS = [
  ['Outfit', 'Sans', [['Outfit-Regular', 400], ['Outfit-Bold', 700]]],
  ['Instrument Sans', 'Sans', [['InstrumentSans-Regular', 400], ['InstrumentSans-Bold', 700], ['InstrumentSans-Italic', 400, 'italic'], ['InstrumentSans-BoldItalic', 700, 'italic']]],
  ['Bricolage Grotesque', 'Sans', [['BricolageGrotesque-Regular', 400], ['BricolageGrotesque-Bold', 700]]],
  ['Work Sans', 'Sans', [['WorkSans-Regular', 400], ['WorkSans-Bold', 700], ['WorkSans-Italic', 400, 'italic'], ['WorkSans-BoldItalic', 700, 'italic']]],
  ['Smooch Sans', 'Display', [['SmoochSans-Medium', 400]]],
  ['Big Shoulders', 'Display', [['BigShoulders-Regular', 400], ['BigShoulders-Bold', 700]]],
  ['Boldonse', 'Display', [['Boldonse-Regular', 400]]],
  ['Erica One', 'Display', [['EricaOne-Regular', 400]]],
  ['Tektur', 'Display', [['Tektur-Regular', 400], ['Tektur-Medium', 700]]],
  ['National Park', 'Sans', [['NationalPark-Regular', 400], ['NationalPark-Bold', 700]]],
  ['Jura', 'Sans', [['Jura-Light', 400], ['Jura-Medium', 700]]],
  ['Arsenal SC', 'Sans', [['ArsenalSC-Regular', 400]]],
  ['Young Serif', 'Serif', [['YoungSerif-Regular', 400]]],
  ['Gloock', 'Serif', [['Gloock-Regular', 400]]],
  ['Instrument Serif', 'Serif', [['InstrumentSerif-Regular', 400], ['InstrumentSerif-Italic', 400, 'italic']]],
  ['Lora', 'Serif', [['Lora-Regular', 400], ['Lora-Bold', 700], ['Lora-Italic', 400, 'italic'], ['Lora-BoldItalic', 700, 'italic']]],
  ['Libre Baskerville', 'Serif', [['LibreBaskerville-Regular', 400]]],
  ['Crimson Pro', 'Serif', [['CrimsonPro-Regular', 400], ['CrimsonPro-Bold', 700], ['CrimsonPro-Italic', 400, 'italic']]],
  ['IBM Plex Serif', 'Serif', [['IBMPlexSerif-Regular', 400], ['IBMPlexSerif-Bold', 700], ['IBMPlexSerif-Italic', 400, 'italic'], ['IBMPlexSerif-BoldItalic', 700, 'italic']]],
  ['Italiana', 'Serif', [['Italiana-Regular', 400]]],
  ['Poiret One', 'Display', [['PoiretOne-Regular', 400]]],
  ['Nothing You Could Do', 'Handwriting', [['NothingYouCouldDo-Regular', 400]]],
  ['Pixelify Sans', 'Display', [['PixelifySans-Medium', 400]]],
  ['Silkscreen', 'Display', [['Silkscreen-Regular', 400]]],
  ['JetBrains Mono', 'Mono', [['JetBrainsMono-Regular', 400], ['JetBrainsMono-Bold', 700]]],
  ['DM Mono', 'Mono', [['DMMono-Regular', 400]]],
  ['Geist Mono', 'Mono', [['GeistMono-Regular', 400], ['GeistMono-Bold', 700]]]
];

/* Google Fonts (free, includes the most-used Canva fonts and free look-alikes of popular Adobe fonts) */
const GOOGLE_FONTS = {
  Sans: ['Montserrat', 'Poppins', 'Inter', 'Roboto', 'Open Sans', 'Lato', 'Raleway', 'Nunito', 'Nunito Sans', 'Plus Jakarta Sans', 'Manrope', 'DM Sans', 'Sora', 'Urbanist', 'Lexend', 'League Spartan', 'Josefin Sans', 'Kanit', 'Rubik', 'Mulish', 'Karla', 'Barlow', 'Barlow Condensed', 'Archivo', 'Archivo Narrow', 'Space Grotesk', 'Syne', 'Figtree', 'Onest', 'Red Hat Display', 'Quicksand', 'Comfortaa', 'Varela Round', 'Fredoka', 'Baloo 2', 'Cabin', 'Heebo', 'Hind', 'Titillium Web', 'Exo 2', 'Oswald', 'Fjalla One', 'Saira', 'Saira Condensed', 'Chakra Petch', 'Rajdhani', 'Encode Sans', 'Albert Sans', 'Be Vietnam Pro', 'Public Sans', 'IBM Plex Sans', 'Source Sans 3', 'PT Sans', 'Ubuntu', 'Noto Sans', 'Signika', 'Dosis', 'Asap', 'Overpass', 'M PLUS Rounded 1c'],
  Serif: ['Playfair Display', 'Lora', 'Merriweather', 'Cormorant Garamond', 'EB Garamond', 'Libre Caslon Text', 'Crimson Text', 'DM Serif Display', 'DM Serif Text', 'Fraunces', 'Bodoni Moda', 'Prata', 'Cinzel', 'Cinzel Decorative', 'Roboto Slab', 'Zilla Slab', 'Arvo', 'Bitter', 'Bree Serif', 'Noto Serif', 'PT Serif', 'Spectral', 'Cardo', 'Old Standard TT', 'Yeseva One', 'Rozha One', 'Abril Fatface', 'Alfa Slab One', 'Ultra', 'Gilda Display', 'Marcellus', 'Forum', 'Bellefair', 'Newsreader', 'Source Serif 4', 'Instrument Serif'],
  Display: ['Anton', 'Bebas Neue', 'Archivo Black', 'Alfa Slab One', 'Bungee', 'Bungee Shade', 'Righteous', 'Russo One', 'Black Ops One', 'Teko', 'Bangers', 'Luckiest Guy', 'Titan One', 'Bowlby One', 'Passion One', 'Paytone One', 'Squada One', 'Staatliches', 'Monoton', 'Audiowide', 'Orbitron', 'Unbounded', 'Dela Gothic One', 'Rubik Mono One', 'Bagel Fat One', 'Shrikhand', 'Sigmar One', 'Gravitas One', 'Graduate', 'Chewy', 'Lilita One', 'Changa One', 'Racing Sans One', 'Fugaz One', 'Bakbak One', 'Rammetto One', 'Climate Crisis', 'Big Shoulders Display', 'Poller One', 'Ultra', 'Lobster', 'Lobster Two', 'Abril Fatface', 'Megrim', 'Press Start 2P', 'VT323', 'Rubik Glitch', 'Nabla', 'Bungee Spice', 'Honk'],
  Script: ['Pacifico', 'Great Vibes', 'Dancing Script', 'Sacramento', 'Allura', 'Alex Brush', 'Satisfy', 'Kaushan Script', 'Yellowtail', 'Parisienne', 'Pinyon Script', 'Tangerine', 'Marck Script', 'Playball', 'Courgette', 'Cookie', 'Damion', 'Mr Dafoe', 'Rouge Script', 'Italianno', 'Monsieur La Doulaise', 'Herr Von Muellerhoff', 'Lavishly Yours', 'Imperial Script', 'Ephesis', 'Petit Formal Script', 'Clicker Script', 'Norican', 'Arizonia', 'Qwigley', 'Birthstone', 'Meow Script', 'Style Script', 'WindSong', 'Ballet'],
  Handwriting: ['Caveat', 'Caveat Brush', 'Permanent Marker', 'Shadows Into Light', 'Amatic SC', 'Indie Flower', 'Patrick Hand', 'Gloria Hallelujah', 'Rock Salt', 'Covered By Your Grace', 'Reenie Beanie', 'Architects Daughter', 'Kalam', 'Gochi Hand', 'Just Another Hand', 'Sedgwick Ave', 'Nanum Pen Script', 'Homemade Apple', 'La Belle Aurore', 'Mynerve', 'Edu SA Beginner'],
  Mono: ['Space Mono', 'Roboto Mono', 'Fira Code', 'IBM Plex Mono', 'Source Code Pro', 'Courier Prime', 'Major Mono Display', 'Share Tech Mono']
};
const SYSTEM_FONTS = ['Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Impact', 'Verdana', 'Trebuchet MS'];

const FontLib = { cats: ['All', 'Sans', 'Serif', 'Display', 'Script', 'Handwriting', 'Mono'], state: {}, previewed: new Set() };
FontLib.local = new Map(LOCAL_FONTS.map(f => [f[0], f]));
FontLib.all = (() => {
  const seen = new Set(), out = [];
  for (const [n, c] of LOCAL_FONTS) if (!seen.has(n)) { seen.add(n); out.push([n, c, 'local']); }
  for (const c of Object.keys(GOOGLE_FONTS)) for (const n of GOOGLE_FONTS[c]) if (!seen.has(n)) { seen.add(n); out.push([n, c, 'google']); }
  for (const n of SYSTEM_FONTS) out.push([n, 'Sans', 'system']);
  return out;
})();
FontLib.category = name => (FontLib.all.find(f => f[0] === name) || [, 'Sans'])[1];
const gfName = n => n.trim().replace(/ /g, '+');
function addLink(href) {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href;
  l.onerror = () => l.remove();
  document.head.appendChild(l); return l;
}
/* make sure a family is usable on the canvas; redraws when it arrives */
FontLib.ensure = name => {
  if (!name || FontLib.state[name]) return;
  FontLib.state[name] = 'loading';
  const loc = FontLib.local.get(name);
  const done = () => { FontLib.state[name] = 'ready'; if (typeof markDirty === 'function' && S.doc) markDirty(); };
  if (loc) {
    Promise.all(loc[2].map(([file, weight, style]) => new FontFace(name, `url(fonts/${file}.ttf)`, { weight: String(weight), style: style || 'normal' }).load().then(f => document.fonts.add(f)).catch(() => { })))
      .then(done);
    return;
  }
  if (SYSTEM_FONTS.includes(name)) { done(); return; }
  // Google: regular always exists; the other styles are requested separately so a missing one never blocks the rest
  addLink(`https://fonts.googleapis.com/css2?family=${gfName(name)}&display=swap`);
  addLink(`https://fonts.googleapis.com/css2?family=${gfName(name)}:wght@700&display=swap`);
  addLink(`https://fonts.googleapis.com/css2?family=${gfName(name)}:wght@900&display=swap`);
  addLink(`https://fonts.googleapis.com/css2?family=${gfName(name)}:ital@1&display=swap`);
  const tryLoad = (n = 0) => document.fonts.load(`40px "${name}"`).then(r => { if (r.length) done(); else if (n < 20) setTimeout(() => tryLoad(n + 1), 400); else FontLib.state[name] = 'failed'; }).catch(() => { });
  setTimeout(tryLoad, 150);
};
/* cheap preview: only the letters of the font's own name */
FontLib.preview = name => {
  if (FontLib.previewed.has(name) || FontLib.state[name]) return;
  FontLib.previewed.add(name);
  if (FontLib.local.has(name)) { FontLib.ensure(name); return; }
  if (SYSTEM_FONTS.includes(name)) return;
  addLink(`https://fonts.googleapis.com/css2?family=${gfName(name)}&text=${encodeURIComponent(name + 'Aa')}&display=swap`);
};

/* ---------- font browser (searchable, by category) ---------- */
let fontFav = [];
try { fontFav = JSON.parse(localStorage.getItem('prelinify-font-recent') || '[]'); } catch (e) { }
FontLib.open = (current, onPick) => {
  let ov = $('fontOv');
  if (!ov) { ov = document.createElement('div'); ov.id = 'fontOv'; ov.className = 'ovl'; document.body.appendChild(ov); }
  ov.hidden = false;
  let cat = 'All', q = '';
  ov.innerHTML = `<div class="ovl-card" role="dialog" aria-label="Fonts">
    <div class="ovl-head"><b>Fonts</b><span class="hint" style="margin:0">${FontLib.all.length} fonts</span><button class="btn sm pri" id="fbDone">Done</button></div>
    <input type="search" id="fbQ" placeholder="Search fonts" autocomplete="off" style="width:100%">
    <div class="chips" id="fbCats">${FontLib.cats.map(c => `<button data-c="${c}" class="${c === cat ? 'on' : ''}">${c}</button>`).join('')}</div>
    <div id="fbList" class="fb-list"></div></div>`;
  const list = $('fbList');
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { FontLib.preview(e.target.dataset.f); io.unobserve(e.target); } }), { root: list, rootMargin: '200px' });
  const render = () => {
    const ql = q.toLowerCase();
    let items = FontLib.all.filter(f => (cat === 'All' || f[1] === cat) && (!ql || f[0].toLowerCase().includes(ql)));
    const recent = !ql && cat === 'All' ? fontFav.filter(n => FontLib.all.some(f => f[0] === n)) : [];
    const row = n => `<button class="fb-row ${n === current ? 'on' : ''}" data-f="${esc(n)}"><span style="font-family:'${esc(n)}',system-ui">${esc(n)}</span><small>${FontLib.category(n)}</small></button>`;
    list.innerHTML = (recent.length ? `<div class="sec">Recently used</div>` + recent.map(row).join('') + `<div class="sec">All fonts</div>` : '') + (items.map(f => row(f[0])).join('') || '<p class="hint">No fonts match.</p>');
    list.querySelectorAll('.fb-row').forEach(el => {
      io.observe(el);
      el.onclick = () => {
        const n = el.dataset.f; current = n;
        FontLib.ensure(n); onPick(n);
        fontFav = [n, ...fontFav.filter(x => x !== n)].slice(0, 8);
        try { localStorage.setItem('prelinify-font-recent', JSON.stringify(fontFav)); } catch (e) { }
        list.querySelectorAll('.fb-row').forEach(x => x.classList.toggle('on', x.dataset.f === n));
      };
    });
  };
  $('fbQ').oninput = e => { q = e.target.value.trim(); render(); };
  $('fbCats').querySelectorAll('button').forEach(b => b.onclick = () => { cat = b.dataset.c; $('fbCats').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); render(); });
  const close = () => { ov.hidden = true; io.disconnect(); };
  $('fbDone').onclick = close;
  ov.onclick = e => { if (e.target === ov) close(); };
  render();
};
