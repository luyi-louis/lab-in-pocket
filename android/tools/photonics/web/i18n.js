// ONE LANGUAGE PER PAGE — ℓouis's fourth 22 November series, « Multilingual support »: « add a
// global switch to change the application language between French and English », and « the
// glossary and the Formulas and Assumptions section in Pump Absorption are in English, while
// other sections remain in French ». The page is assembled from two sources that speak two
// languages: the Photonics Suite, written in English, and this mobile layer, written in
// French. Neither is rewritten. The host passes ?lang=fr|en (French unless « en »), and two
// tables, generated beside this file and embedded by import-photonics.py, carry each text
// into the language asked for:
//   LabtoolsI18nTables.fr — English text of the Suite, in French;
//   LabtoolsI18nTables.en — French text of this layer, in English.
// A text with no entry stays as written; check-i18n.cjs lists every one that reaches the
// screen in the wrong language, so a gap is measured, never guessed.
//
// THE UNIT OF TRANSLATION IS A BLOCK, NOT A TEXT NODE. « n<sub>2</sub> = √(n<sub>1</sub>² −
// NA²) » is five text nodes; translated one by one, a sentence would be cut at every index.
// A block is the smallest element whose content is only text and inline markup (sub, sup,
// b, i, a…); its key is its normalized innerHTML, TeX included, read BEFORE MathJax
// typesets it. Text sitting directly beside block children is translated on its own.
// Strings built by script go through labtoolsT() where they are made, so a name is measured
// in the language it is drawn in (placeLabels sizes it once); a MutationObserver translates
// what the Suite's own engines write later (results, warnings) by the same tables.
const LabtoolsI18n=(()=>{
 const params=typeof location!=='undefined'?new URLSearchParams(location.search):new URLSearchParams();
 const lang=params.get('lang')==='en'?'en':'fr';
 const collect=params.get('i18nCollect')==='1';
 const tables=typeof LabtoolsI18nTables!=='undefined'?LabtoolsI18nTables:{};
 const table=tables[lang]||{text:{},patterns:[]};
 const normalize=text=>String(text).replace(/\s+/g,' ').trim();
 const text=new Map(Object.entries(table.text||{}).map(([key,value])=>[normalize(key),value]));
 // A pattern holds {0}, {1}… where a number, a unit or a name is spliced in by the engine:
 // « Aucune racine pour {0} » — the placeholders match anything up to the next literal.
 const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const patterns=(table.patterns||[]).map(([from,to])=>({
  regex:new RegExp('^'+normalize(from).split(/\{\d+\}/).map(escape).join('(.+?)')+'$'),
  slots:[...normalize(from).matchAll(/\{(\d+)\}/g)].map(match=>Number(match[1])),to,
 }));
 const missing=new Map();
 function lookup(key){
  if(!key)return undefined;
  const hit=text.get(key);
  if(hit!==undefined)return hit;
  for(const pattern of patterns){
   const match=pattern.regex.exec(key);
   if(!match)continue;
   const values=[];pattern.slots.forEach((slot,index)=>{values[slot]=match[index+1];});
   return pattern.to.replace(/\{(\d+)\}/g,(_,slot)=>values[Number(slot)]??'');
  }
  return undefined;
 }
 // A string made by script. The whitespace around it is kept; an unknown text comes back
 // unchanged, so a missing entry never blanks a label.
 function t(value){
  if(value===null||value===undefined)return value;
  const raw=String(value),key=normalize(raw);
  const out=lookup(key);
  if(out===undefined){if(collect&&/\p{L}{2}/u.test(key))note(key,'script');return raw;}
  return keepSpace(raw,out);
 }
 const keepSpace=(raw,out)=>raw.match(/^\s*/)[0]+out+raw.match(/\s*$/)[0];
 // What a table writes is already in the page language: never reported as missing. Nor is
 // what the OTHER table translates FROM: in English, the Suite's own English texts (keys of
 // the French table); in French, this layer's own French texts (keys of the English table).
 const other=tables[lang==='en'?'fr':'en']||{text:{},patterns:[]};
 const outputs=new Set([...text.values(),...Object.keys(other.text||{})].map(normalize));
 const otherPatterns=(other.patterns||[]).map(([from])=>new RegExp('^'+normalize(from).split(/\{\d+\}/).map(escape).join('(.+?)')+'$'));
 // A reading — « 0.08863 dB », « 142.56 µm », « 2.4848e+7 W/cm² » — has no words: its only
 // letters are units, which both languages write alike.
 const UNITS=new Set('m mm µm μm nm pm cm km s ms µs ns ps fs W mW µW nW kW J mJ µJ nJ Hz kHz MHz GHz THz dB dBm rad mrad sr eV meV Np e E V A K Ω'.split(' '));
 // Nor has a symbol, a sigla or a formula: an index is part of its symbol (<sub>, _{…}),
 // and a run of letters is a word only when it is no unit, no sigla of two capitals or more
 // (FWHM, LP, NA, YAG, ISO), no element of a crystal (Nd, Yb), no single letter (a variable),
 // no Greek letter and no function of mathematics (log, Imax). « At » and « En » are words.
 // What is left — « Marcuse », « Stokes » — is a name: the table says it is written alike,
 // by an entry identical in both languages, rather than a rule guessing it.
 const MATH=new Set('log ln exp sin cos tan max min lim Imax Imin'.split(' '));
 const ELEMENTS=new Set('Nd Yb Er Tm Ho Ti Cr Pr Ce Ge Si Al'.split(' '));
 const symbolic=run=>UNITS.has(run)||MATH.has(run)||ELEMENTS.has(run)||/^\p{L}$/u.test(run)||
  /^\p{Lu}{2,}\p{Ll}?$/u.test(run)||
  // A Greek letter with an index written flat (Δt, σcal, λcal), a maximum written flat (Smax).
  /^[\u0370-\u03ff\u1f00-\u1fff]+[a-z]{0,4}$/u.test(run)||/^\p{L}(?:max|min)$/u.test(run);
 const unitsOnly=key=>(key.replace(/<(sub|sup)>[^<]*<\/\1>/g,' ').replace(/[_^]\{[^}]*\}/g,' ').replace(/<[^>]+>/g,' ')
  .match(/\p{L}+/gu)||[]).every(symbolic);
 // What the page's own patterns write is in the page language too (« 56 terms »).
 const ownPatterns=(table.patterns||[]).map(([,to])=>new RegExp('^'+normalize(to).split(/\{\d+\}/).map(escape).join('(.+?)')+'$'));
 const known=key=>unitsOnly(key)||outputs.has(key)||otherPatterns.some(regex=>regex.test(key))||ownPatterns.some(regex=>regex.test(key));
 function note(key,where){if(!known(key)&&!missing.has(key))missing.set(key,where);}
 const INLINE=new Set(['A','ABBR','B','BR','CODE','EM','I','KBD','MARK','Q','S','SMALL','SPAN','STRONG','SUB','SUP','U','VAR','WBR','tspan','TSPAN']);
 // Never descended into: code, user text, MathJax output, and anything marked as data.
 // [data-i18n-source] marks what a script translated where it made it (labtoolsT): the
 // drawing, a field's caption, the result line. Translating it twice could only harm.
 const SKIP='script,style,textarea,mjx-container,[data-i18n-skip],[data-i18n-source]';
 const ATTRIBUTES=['aria-label','title','placeholder','alt'];
 function leaf(element){
  if(element.matches(SKIP)||element.tagName==='SELECT'||!element.firstChild)return false;
  let words=false;
  for(const node of element.querySelectorAll('*')){
   // An inline element with an id is a handle some script keeps: rewriting the block
   // would replace it with a twin the script no longer holds.
   if(!INLINE.has(node.tagName)||node.id||node.matches(SKIP))return false;
  }
  for(const node of element.childNodes)if(node.nodeType===3?/\S/.test(node.nodeValue):node.nodeType===1&&/\S/.test(node.textContent))words=true;
  return words;
 }
 function translateAttributes(element){
  for(const name of ATTRIBUTES){
   const value=element.getAttribute(name);if(!value)continue;
   const out=lookup(normalize(value));
   if(out!==undefined&&out!==value)element.setAttribute(name,out);
   else if(out===undefined&&collect&&/\p{L}{2}/u.test(value))note(normalize(value),'attribute');
  }
 }
 // A block remembers the key it was read with: MathJax later splits it into text and
 // <mjx-container>, and the audit must judge the block as it was BEFORE typesetting.
 function translateBlock(element){
  const key=normalize(element.innerHTML);
  if(element.labtoolsI18n===key)return;
  const out=lookup(key);
  if(out===undefined){
   if(collect&&/\p{L}{2}/u.test(element.textContent))note(key,panelOf(element));
   element.labtoolsI18n=key;element.labtoolsI18nMissing=known(key)?'':key;return;
  }
  element.innerHTML=out;element.labtoolsI18n=normalize(element.innerHTML);element.labtoolsI18nMissing='';
 }
 function panelOf(element){return element.closest('.tab-panel')?.id||element.closest('[id]')?.id||'page';}
 function walk(element){
  if(element.nodeType!==1||element.matches(SKIP))return;
  translateAttributes(element);
  if(leaf(element)){translateBlock(element);return;}
  for(const child of [...element.childNodes]){
   if(child.nodeType===1)walk(child);
   else if(child.nodeType===3&&/\p{L}/u.test(child.nodeValue)){
    const key=normalize(child.nodeValue),out=lookup(key);
    if(out!==undefined)child.nodeValue=keepSpace(child.nodeValue,out);
    else if(collect&&/\p{L}{2}/u.test(key))note(key,panelOf(element));
   }
  }
 }
 // The highest block a changed node belongs to: a text node written into a <p> is
 // translated with the whole <p>, never alone.
 function scope(node){
  let element=node.nodeType===1?node:node.parentElement;
  if(!element||element.closest(SKIP))return null;
  while(element.parentElement&&element.parentElement!==document.body&&INLINE.has(element.tagName))element=element.parentElement;
  if(element.parentElement&&leaf(element.parentElement))element=element.parentElement;
  return element;
 }
 let observer=null;
 function observe(root){
  if(typeof MutationObserver==='undefined'||observer)return;
  observer=new MutationObserver(records=>{
   const seen=new Set();
   for(const record of records){
    const nodes=record.type==='childList'?[...record.addedNodes]:[record.target];
    for(const node of nodes){const element=scope(node);if(element&&!seen.has(element)){seen.add(element);walk(element);}}
   }
  });
  observer.observe(root,{childList:true,subtree:true,characterData:true});
 }
 // What a reader actually sees and the tables do not carry: every RENDERED block, attribute
 // and loose text of root whose text has letters and no entry. The recipe and the census
 // call it after opening every section; hidden engine scaffolding is not reported.
 function audit(root=document.body){
  const found=new Map(),shown=element=>element.getClientRects().length>0&&getComputedStyle(element).visibility!=='hidden';
  const report=(key,element)=>{if(/\p{L}{2}/u.test(key.replace(/<[^>]+>/g,''))&&!known(key)&&!found.has(key))found.set(key,panelOf(element));};
  const visit=element=>{
   if(element.nodeType!==1||element.matches(SKIP)||!shown(element))return;
   if(element.labtoolsI18nMissing!==undefined&&element.querySelector('mjx-container')){
    if(element.labtoolsI18nMissing)report(element.labtoolsI18nMissing,element);
    return;
   }
   for(const name of ATTRIBUTES){const value=element.getAttribute(name);if(value&&lookup(normalize(value))===undefined)report(normalize(value),element);}
   if(leaf(element)){const key=normalize(element.innerHTML);if(lookup(key)===undefined)report(key,element);return;}
   for(const child of element.childNodes){
    if(child.nodeType===1)visit(child);
    else if(child.nodeType===3&&/\p{L}/u.test(child.nodeValue)){const key=normalize(child.nodeValue);if(lookup(key)===undefined)report(key,element);}
   }
  };
  visit(root);
  return [...found].map(([key,where])=>({key,where}));
 }
 return {lang,collect,t,walk,observe,missing,lookup,normalize,audit,
  decimal:lang==='en'?'.':',',
  // Collation and lower-casing of searched words follow the page language.
  locale:lang};
})();
function labtoolsT(text){return LabtoolsI18n.t(text);}
// Static text is translated at once, while the page is still being parsed: these scripts
// sit at the end of <body>, after every block of the Suite and before DOMContentLoaded,
// hence before MathJax reads its TeX. Everything written later goes through the observer.
if(typeof document!=='undefined'&&document.body){
 document.documentElement.lang=LabtoolsI18n.lang;
 LabtoolsI18n.walk(document.body);
 LabtoolsI18n.observe(document.body);
}
if(typeof module!=='undefined'&&module.exports)module.exports={LabtoolsI18n,labtoolsT};
