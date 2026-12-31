import { generateOTF, classifyChar } from './export/otf.js';
import Charset from '../data/charset.json' with { type: 'json' };
import { renderTTO } from './render.js';

window.showPage = (page)=>document.querySelectorAll('main > div').forEach(div=>div.style.display=(div.getAttribute('data-page')===page)?'':'none');
window.showPage('settings');

// Settings
const weightNames = ['Thin','Thin','Extra-light','Light','Normal','Medium','Semi-bold','Bold','Extra-bold','Black','Black'];
const widthNames = ['Gay','Ultra-condensed','Extra-condensed','Condensed','Semi-condensed','Medium','Semi-expanded','Expanded','Extra-expanded','Ultra-expanded'];
document.getElementById('style-upe').oninput = (evt)=>{
  document.getElementById('preview-upe').innerText = 1<<evt.target.value;
};
document.getElementById('style-weight').oninput = (evt)=>{
  document.getElementById('preview-weight').innerText = evt.target.value+' '+weightNames[Math.round(evt.target.value/100)];
};
document.getElementById('style-width').oninput = (evt)=>{
  document.getElementById('preview-width').innerText = evt.target.value+' '+widthNames[evt.target.value];
};

// Glyphs
let glyphs = [{
  name: '.notdef',
  char: '',
  advance: 144,
  glyf: [
    { x: 0, y: 0, countourEnd: false, onCurve: true },
    { x: 128, y: 0, countourEnd: false, onCurve: true },
    { x: 128, y: 256, countourEnd: false, onCurve: true },
    { x: 0, y: 256, countourEnd: false, onCurve: true },
    { x: 0, y: 0, countourEnd: true, onCurve: true },

    { x: 32, y: 32, countourEnd: false, onCurve: true },
    { x: 32, y: 224, countourEnd: false, onCurve: true },
    { x: 96, y: 224, countourEnd: false, onCurve: true },
    { x: 96, y: 32, countourEnd: false, onCurve: true },
    { x: 32, y: 32, countourEnd: true, onCurve: true }
  ]
}];
let substitutions = [];
function showGlyphLists() {
  let disp = (gl,idx,where)=>`<button onclick="window.editGlyf(${idx}, '${where}')">
  ${renderTTO(gl.glyf, 1<<document.getElementById('style-upe').value, 100)}
  <span>${gl.name}${gl.char!==''&&gl.char!==gl.name?` (${gl.char})`:''}</span>
</button>`;
  document.getElementById('glyph-list').innerHTML = glyphs.map((gl,idx)=>disp(gl,idx,'glyphs')).join('');
  document.getElementById('sub-list').innerHTML = substitutions.map((gl,idx)=>disp(gl,idx,'substitutions')).join('');
}
window.createGlyph = ()=>{
  let char = prompt('Character');
  if (!char) return;
  if (classifyChar(char)===null) {
    alert('Must be one code point or be a varation sequence');
    return;
  }
  if (glyphs.findIndex(gl=>gl.char===char)!==-1) {
    alert('Glyph for that already defined');
    return;
  }
  glyphs.push({
    name: char,
    char: char,
    advance: glyphs[0].advance,
    glyf: glyphs[0].glyf
  });
  showGlyphLists();
};
const featByType = [
  [],
  [
    ['subs', 'Subscript'],
    ['sups', 'Superscript'],
    ['sinf', 'Scientific inferiors'],
    ['zero', 'Slashed zero'],
    ['smcp', 'Small capitals'],
    ['c2sc', 'Caps to small caps'],
    ['pcap', 'Petite caps'],
    ['c2pc', 'Caps to petite caps'],
    ['unic', 'Unicase'],
    ['titl', 'Titling'],
    ['locl', 'Localized'],
    ['trad', 'Traditional'],
    ['hist', 'Historical'],
    ['rvrn', 'Required']
  ],
  [
    ['ccmp', 'Decompose']
  ],
  [
    ['salt', 'Stylistic'],
    ['rand', 'Randomize'],
    ['aalt', 'All alternates'],
    ['nalt', 'Alternate annotation']
  ],
  [
    ['liga', 'Standard'],
    ['rlig', 'Required'],
    ['dlig', 'Discretionary'],
    ['hlig', 'Historical'],
    ['frac', 'Fractions'],
    ['afrc', 'Alternative fractions']
  ]
];
let subtype = document.getElementById('sub-type');
let subfeat = document.getElementById('sub-feat');
subtype.onchange = ()=>{
  subfeat.innerHTML = featByType[subtype.value].map(feat=>`<option value="${feat[0]}">${feat[1]}</option>`).join('');
};
subtype.onchange();
document.getElementById('sub-make').onclick = ()=>{
  let charseq = prompt('Character sequence');
  if (!charseq) return;
  let type = parseInt(subtype.value);
  let feature = subfeat.value;
  substitutions.push({
    type, feature,
    name: `${feature}/${type} ${charseq}`,
    char: charseq,
    advance: glyphs[0].advance,
    glyf: glyphs[0].glyf
  });
  showGlyphLists();
};
window.createSub = ()=>{
  document.getElementById('create-sub').showModal();
};
showGlyphLists();

let editModal = document.getElementById('edit-glyph');
window.editGlyf = (idx, where)=>{
  let t = glyphs;
  if (where==='substitutions') t = substitutions;
  editModal.showModal();
  editModal.querySelector('.contain').innerHTML = renderTTO(t[idx].glyf, 1<<document.getElementById('style-upe').value, 256, true, t[idx].advance);
  editModal.querySelector('h2').innerText = `${t[idx].name}${t[idx].char!==''&&t[idx].char!==t[idx].name?` (${t[idx].char})`:''}`;
  editModal.querySelector('input').value = t[idx].name;
  editModal.querySelector('input[type="number"]').value = t[idx].advance;
};

let supportModal = document.getElementById('language-support');
window.showSupport = ()=>{
  let personalNames = new Intl.DisplayNames([navigator.language], { type: 'language' });
  let getName = code=>{
    try {
      let localName = new Intl.DisplayNames([code], { type: 'language' });
      if (localName.of(code)===personalNames.of(code)) return localName.of(code);
      return `${localName.of(code)} / ${personalNames.of(code)}`;
    } catch(err) {
      return code;
    }
  }
  supportModal.showModal();
  let supported = [];
  glyphs.forEach(gl=>gl.char!==''?supported.push(gl.char):'');
  supportModal.querySelector('div').innerHTML = Object.entries(Charset)
    .map(lang=>{
      let sort = { smin: [], mmin: [], sful: [], mful: [] };
      lang[1].minimal.forEach(ch=>supported.includes(ch)?sort.smin.push(ch):sort.mmin.push(ch));
      lang[1].full.forEach(ch=>supported.includes(ch)?sort.sful.push(ch):sort.mful.push(ch));
      return `<details>
  <summary><span class="support-badge support-${sort.mmin.length?'none':(sort.mful.length?'min':'full')}">${sort.mmin.length?'None':(sort.mful.length?'Min':'Full')}</span>${getName(lang[0])}</summary>
  ${lang[1].minimal.join('')!==lang[1].full.join('')?`<span><b>Minimal (${sort.smin.length}/${lang[1].minimal.length})</b> ${sort.mmin.join(' ')}</span><br>`:''}
  <span><b>Full (${sort.sful.length}/${lang[1].full.length})</b> ${sort.mful.join(' ')}</span>
</details>`;
    })
    .join('');
};

// Export
function downloadFont(buffer, type, name) {
  let url = URL.createObjectURL(new Blob([buffer], { type: `font/${type}` }));
  let lnk = document.createElement('a');
  lnk.href = url;
  lnk.download = name;
  lnk.style.display = 'none';
  document.body.appendChild(lnk);
  lnk.click();
  lnk.remove();
  URL.revokeObjectURL(url);
}
function getFontConfig(type) {
  let family = document.getElementById('string-family').value||'Font';
  let subfamily = document.getElementById('string-subfamily').value||'Regular';
  return [{
    upe: 1<<document.getElementById('style-upe').value,
    weight: document.getElementById('style-weight').value,
    italic: document.getElementById('style-italic').checked,
    italicAngle: document.getElementById('style-italicAngle').value,
    underline: document.getElementById('style-underline').checked,
    underlinePosition: document.getElementById('style-underlinePosition').value,
    underlineThickness: document.getElementById('style-underlineThickness').value,
    strikePosition: document.getElementById('style-strikePosition').value,
    strikeThickness: document.getElementById('style-strikeThickness').value,
    outline: document.getElementById('style-outline').checked,
    shadow: document.getElementById('style-shadow').checked,
    width: document.getElementById('style-width').value,
    monospaced: document.getElementById('style-monospaced').checked,
    subXSize: document.getElementById('style-subXSize').value,
    subYSize: document.getElementById('style-subYSize').value,
    subXOff: document.getElementById('style-subXOff').value,
    subYOff: document.getElementById('style-subYOff').value,
    supXSize: document.getElementById('style-supXSize').value,
    supYSize: document.getElementById('style-supYSize').value,
    supXOff: document.getElementById('style-supXOff').value,
    supYOff: document.getElementById('style-supYOff').value,
    ascender: document.getElementById('style-ascender').value,
    descender: document.getElementById('style-descender').value,
    linegap: document.getElementById('style-linegap').value,

    family,
    subfamily,
    version: document.getElementById('string-version').value,
    copyright: document.getElementById('string-copyright').value,
    designer: document.getElementById('string-designer').value,
    desc: document.getElementById('string-desc').value,
    license: document.getElementById('string-license').value,
    sample: document.getElementById('string-sample').value,

    glyphNames: document.getElementById('glyphNames').checked,
    tag: document.getElementById('tag').value
  }, `${family.toLowerCase()}-${subfamily.toLowerCase()}.${type}`];
}
window.exportFont = ()=>{
  let type = document.getElementById('export-type').value;
  let config = getFontConfig(type);
  let buffer = generateOTF(config[0], glyphs, substitutions);
  downloadFont(buffer, type, config[1]);
};
