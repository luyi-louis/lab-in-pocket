// Each optical drawing has its own reserved plot and persistent quantity controls.
// Scientific values remain owned by LipEngine / LabtoolsFields. Geometry is presentation only.
function labtoolsCouplerGeometry(width,height,values={},branches=2) {
 const w=Math.max(240,width),h=Math.max(240,height),left=12,right=w-12;
 const junction={x:w*.45,y:h*.5},upper={x:w*.71,y:h*.2},lower={x:w*.71,y:h*.8};
 const fraction=(key,fallback)=>Number.isFinite(values[key])&&values['cp-pin']>0?Math.max(0,Math.min(1,values[key]/values['cp-pin'])):fallback;
 const ratio=Number.isFinite(values['cp-ratio'])?Math.max(0,Math.min(1,values['cp-ratio']/100)):.5;
 const third=branches===3?(Number.isFinite(values['cp-r3'])?Math.max(0,Math.min(1,values['cp-r3']/100)):.25):0;
 const path=(start,corner,end)=>`M${start.x} ${start.y} L${corner.x} ${corner.y} L${end.x} ${end.y}`;
 // The input is the neutral object ink; each output has an ink of its own, chosen to stay
 // apart for colour-blind readers (mobile.css, --branch-*), and its name at its end.
 const geometry={
  width:w,height:h,junction,
  marks:[
   {tag:'text',attrs:{x:left,y:junction.y-10,class:'instrument-axis-label'},text:'Entrée'},
   {tag:'text',attrs:{x:right,y:upper.y-10,'text-anchor':'end',class:'instrument-axis-label'},text:'Transmise'},
   {tag:'text',attrs:{x:right,y:lower.y+24,'text-anchor':'end',class:'instrument-axis-label'},text:'Couplée'},
  ],
  paths:[
   {action:'input-power',d:`M${left} ${junction.y} H${junction.x}`,width:3,color:'input'},
   {action:'upper-ratio',d:path(junction,upper,{x:right,y:upper.y}),width:2+3*fraction('cp-pt',Math.max(0,1-ratio-third)),color:'upper'},
   {action:'lower-ratio',d:path(junction,lower,{x:right,y:lower.y}),width:2+3*fraction('cp-pc',ratio),color:'lower'},
  ],
 };
 // The third output runs straight on, between the two others.
 if(branches===3){
  geometry.marks.push({tag:'text',attrs:{x:right,y:junction.y-10,'text-anchor':'end',class:'instrument-axis-label'},text:'Sortie 3'});
  geometry.paths.push({action:'middle-ratio',d:`M${junction.x} ${junction.y} H${right}`,width:2+3*fraction('cp-p3',third),color:'middle'});
 }
 return geometry;
}
// Two or three outputs: the third 22 November series asks for a 3-branch option, and no more.
const LabtoolsCoupler={branches:2};
// The page translator when it is loaded (i18n.js); Node recipes load this file without it.
function labtoolsI18nText(text){return typeof labtoolsT==='function'?labtoolsT(text):text;}
// A prefix is never chosen for a logarithmic or relative unit.
const LabtoolsFixedUnits=Object.freeze(['dB','dBm','dB/m','dB/km','dBc','Np/m','%','°','rad','1','—','']);
// The human side of the two renderers: decimal comma, no thousands separator, and
// the unit prefix chosen INSIDE the menu declared for that quantity, never inside
// the whole family, so an annotation never names a unit the field does not offer.
// Without a menu the given unit is kept. Logarithmic units, percentages, angles and
// refractive indices keep their unit and only change their digits.
// plainMin/plainMax bound the plain notation; outside them the number goes
// exponential. The default window is the one labtoolsValueText uses for fields.
function labtoolsDisplayText(value,unitSymbol='',{menu=null,sigFigs=4,plainMin=1e-4,plainMax=1e6}={}) {
 const join=(text,unit)=>unit?text+' '+unit:text;
 // The decimal mark follows the page language (fourth 22 November series): a comma in
 // French, a point in English. Fields keep the machine point of labtoolsValueText.
 const mark=typeof LabtoolsI18n!=='undefined'?LabtoolsI18n.decimal:',';
 if(typeof value!=='number'||Number.isNaN(value))return join('…',unitSymbol);
 if(value===-Infinity)return join('−∞',unitSymbol);
 if(value===Infinity)return join('∞',unitSymbol);
 if(value===0)return join('0',unitSymbol);
 const prefixable=!!unitSymbol&&Array.isArray(menu)&&menu.length>1&&!LabtoolsFixedUnits.includes(unitSymbol)
  &&typeof labtoolsUnitFactor==='function'&&labtoolsUnitFactor(unitSymbol)!==null;
 let shown=value,symbol=unitSymbol;
 if(prefixable) {
  const base=labtoolsUnitFactor(unitSymbol);
  let nearest=null,nearestExcess=Infinity;
  for(const candidate of menu) {
   const factor=labtoolsUnitFactor(candidate);
   if(!factor)continue;
   const scaled=value*base/factor,mantissa=Math.abs(Number(scaled.toPrecision(sigFigs)));
   // The window is tested on the ROUNDED mantissa, the one actually written: at
   // four figures 999,95 µm reads 1 mm, never 1000 µm.
   if(mantissa>=1&&mantissa<1000){nearest={scaled,candidate};break;}
   const excess=!(mantissa>0)?Infinity:mantissa>=1000?Math.log10(mantissa/1000):Math.log10(1/mantissa);
   if(excess<nearestExcess){nearest={scaled,candidate};nearestExcess=excess;}
  }
  // No unit of the menu lands inside the window: take the one that comes closest
  // and let the plain-notation rule below decide, instead of forcing an exponent
  // on a number that reads perfectly in clear — 0,5 µm, 1000 m.
  if(nearest){shown=nearest.scaled;symbol=nearest.candidate;}
 }
 // Rounding up can overflow to Infinity (MAX_VALUE at four figures); an infinite
 // "rounded" value has no exponential form, so keep the number itself then.
 const precise=Number(shown.toPrecision(sigFigs));
 const rounded=Number.isFinite(precise)?precise:shown,magnitude=Math.abs(rounded);
 if(magnitude>=plainMin&&magnitude<plainMax)return join(String(rounded).replace('.',mark),symbol);
 const [mantissa,exponent]=rounded.toExponential(sigFigs-1).split('e');
 return join(String(Number(mantissa)).replace('.',mark)+'e'+exponent,symbol);
}
// An axis graduation is not a field. It shares the reserved plot — 336 px wide in
// portrait, one text anchored at the start and one at the end — so it must stay
// SHORT: its own, lower exponential threshold, and the fields keep theirs.
function labtoolsTickText(value){return labtoolsDisplayText(value,'',{plainMin:1e-3,plainMax:1e5});}
// Compatibility name for the imported pages and the recipes: prefer labtoolsDisplayText.
function labtoolsInstrumentNumber(value){return labtoolsDisplayText(value);}
// Reads the canonical numeric power, never a text that was already rounded once.
function labtoolsCompactPower(value,unit,baseUnit='W',sigFigs=4){
 if(value===null||value===undefined)return '…';
 try{return labtoolsDisplayText(LabtoolsPowerUnits.toDisplay(value,unit,baseUnit),'',{sigFigs});}
 catch{return 'Hors plage';}
}
// A QUANTITY'S SYMBOL, WITH ITS INDEX — the figures and the field captions both write
// « P_{moy} », « η_{abs} », « e^{−αz} » (second 22 November series: the symbols on the
// drawing must read as the captions below it). One small markup, two renderings: tspans
// in the drawing, <sub>/<sup> in a caption, and a plain form for speech, where the index
// follows after a space so « P_{crête} » is read « P crête ».
function labtoolsSymbolParts(text,translated=false){
 // Translated where it is made (fourth 22 November series, French / English): a name is
 // measured by placeLabels in the language it is drawn in. A text composed by a script
 // from parts it translated one by one (a result line, a validation message) says so
 // with `translated`, and is not looked up again as a whole.
 text=translated?String(text??''):labtoolsI18nText(String(text??''));
 const parts=[],pattern=/([_^])\{([^}]*)\}/g;let last=0,match;
 while((match=pattern.exec(String(text)))){
  if(match.index>last)parts.push({text:text.slice(last,match.index),shift:''});
  parts.push({text:match[2],shift:match[1]==='_'?'sub':'sup'});
  last=pattern.lastIndex;
 }
 if(last<String(text).length)parts.push({text:String(text).slice(last),shift:''});
 return parts;
}
function labtoolsPlainSymbol(text){return labtoolsSymbolParts(text).map(part=>part.shift?' '+part.text:part.text).join('').replace(/\s+/g,' ').trim();}
function labtoolsSymbolNodes(text,svg=false,translated=false){
 const ns='http://www.w3.org/2000/svg';
 return labtoolsSymbolParts(text,translated).map(part=>{
  if(!part.shift)return document.createTextNode(part.text);
  if(!svg){const element=document.createElement(part.shift);element.textContent=part.text;return element;}
  // baseline-shift moves this run alone: the text after it is back on the baseline
  // without any compensating offset, whatever the size of the index.
  const element=document.createElementNS(ns,'tspan');
  element.setAttribute('font-size','72%');
  element.setAttribute('baseline-shift',part.shift==='sub'?'sub':'super');
  element.textContent=part.text;
  return element;
 });
}
// Half a finger: within this many CSS pixels of a drawn line, the line wins over any
// area it is drawn across. Below one pixel — the bound until 23 November — only a mouse
// could ever reach a dimension crossing a filled shape.
const LABTOOLS_STROKE_WINS_WITHIN=12;
// A DOT SITS ON THE THING IT MEASURES, so it needs its own step above the line. ℓouis's
// ticket of 22 November: « remplacer le petit cercle situé au-dessus de l'impulsion par
// un point discret directement placé au sommet de la courbe », and « appliquer ce
// principe de positionnement à tous les outils de l'application pour éviter toute
// ambiguïté ». On the apex, the dot's stroke and the pulse outline are the same distance
// from a finger aiming at the dot, so nearest-wins answered with a named choice — which
// is why the dot used to rest two radii clear of the summit. With this step the dot can
// be where the quantity is: a marked point within half a finger takes the touch, and
// the curve it rests on is still reachable one dot-width away. Three steps now, each
// narrower than the last: point, then line, then the area either crosses.
const LABTOOLS_POINT_WINS_WITHIN=12;
// Use the same SVG path data as the drawing, including each independent moveto.
// Expanding a round stroke measures its distance in CSS pixels, after the screen transform.
function labtoolsNearestFigureActions(strokes,matrix,x,y,context){
 if(!matrix||!strokes.length)return [];
 context.lineJoin='round';
 context.lineCap='round';
 const distances=new Map(),areas=new Set(),touched=new Map(),points=new Map();
 for(const {actions,path,area,dashed,d,point} of strokes){
  const screen=new Path2D();
  screen.addPath(path,matrix);
  context.setLineDash(dashed?[5,5]:[]);
  if(area&&context.isPointInPath(screen,x,y))for(const action of actions)areas.add(action);
  const contains=radius=>{
   context.lineWidth=2*radius;
   return context.isPointInStroke(screen,x,y);
  };
  if(!contains(24))continue;
  let low=0,high=24;
  // A finger INSIDE a dot or a written name is on it, at distance nil. Measured from the
  // outline alone, a finger in the middle of « ΔP » was ten pixels from its box and
  // nearer the edge of the name written above it, which then took the touch.
  if(point&&context.isPointInPath(screen,x,y))high=0;
  else for(let step=0;step<18;step++){
   const middle=(low+high)/2;
   if(contains(middle))high=middle;else low=middle;
  }
  for(const action of actions){
   if(!(distances.get(action)<=high)){distances.set(action,high);touched.set(action,d);}
   if(point&&!(points.get(action)<=high))points.set(action,high);
  }
 }
 // A marked point the finger is on takes the touch, over the curve it rests on and over
 // any area beneath it. Measured from the point's own stroke, so a dot of radius 3,5 px
 // offers a target about 31 px across — under the 44 px minimum this project holds
 // everywhere, which is why the curve stays reachable right beside it.
 const nearestPoint=Math.min(...points.values());
 if(points.size&&nearestPoint<=LABTOOLS_POINT_WINS_WITHIN){
  const result=[...points].filter(([,distance])=>distance<=nearestPoint+.001).map(([action])=>action);
  result.touched=touched.get(result[0])||'';
  return result;
 }
 const closest=Math.min(...distances.values());
 // A DRAWN LINE THE FINGER IS ACTUALLY ON BEATS THE AREA IT CROSSES. The bound used to
 // be ONE CSS pixel, which no finger ever meets: aiming at the FWHM dimension drawn
 // across a pulse selected the pulse interior instead, every single time, and the
 // gesture campaign missed it because it clicks the exact pixel of the line, at
 // distance nil. Half a finger is the right order — the same scale as the 44 px minimum
 // target this project holds everywhere else.
 if(areas.size&&!(closest<=LABTOOLS_STROKE_WINS_WITHIN))return [...areas];
 const result=[...distances].filter(([,distance])=>distance<=closest+.001).map(([action])=>action);
 // Which stroke the finger landed on, so the highlight can show that one rather than
 // every path the action owns: a full-width curve and its short dimension bar share an
 // action, and lighting their union is what read as a frame over the whole figure.
 result.touched=touched.get(result[0])||'';
 return result;
}
function labtoolsCreateInteractiveFigure(host, config) {
 const ns = 'http://www.w3.org/2000/svg';
 const plot = document.createElement('div');
 plot.className = 'instrument-plot';
 const svg = document.createElementNS(ns, 'svg');
 svg.classList.add('instrument-drawing');
 svg.setAttribute('role', 'group');
 svg.setAttribute('aria-label', labtoolsI18nText(config.description));
 // Every text of the drawing is translated where the geometry writes it
 // (labtoolsSymbolParts); the page translator leaves it alone.
 svg.setAttribute('data-i18n-source', '');
 const drawing=document.createElementNS(ns,'g');
 drawing.setAttribute('aria-hidden','true');
 const actionsLayer=document.createElementNS(ns,'g');
 svg.append(drawing,actionsLayer);
 plot.append(svg);
 const choice=document.createElement('fieldset');
 choice.className='instrument-action-choice';
 choice.hidden=true;
 const legend=document.createElement('legend');
 legend.textContent=labtoolsI18nText('Tracés superposés · choisir');
 choice.append(legend);
 const quantities = document.createElement('div');
 quantities.className = 'instrument-quantities';
 const defaultNote = document.createElement('p');
 defaultNote.className = 'figure-note instrument-default-note';
 defaultNote.textContent = labtoolsI18nText('* Valeur proposée, modifiable.');
 const message = document.createElement('p');
 message.className = 'instrument-status';
 message.setAttribute('role', 'status');
 message.setAttribute('data-i18n-source', '');
 message.id = host.id + '-input-message';
 host.classList.add('instrument-surface');
 host.append(plot, choice, quantities, defaultNote, message);

 const controls = new Map();
 const actionGroups=new Map();
 const labelOutlines=new Set();
 let strokes=[],viewport;
 const context=document.createElement('canvas').getContext('2d');
 function close() {
  if (quantities.contains(document.activeElement)) document.activeElement.blur();
  choice.hidden=true;
  viewport.close();
 }

 function open(action) {
  const control = controls.get(action);
  if (!control || control.field.hidden) return;
  const element = control.input.readOnly && !control.unit.hidden ? control.unit : control.input;
  element.focus({preventScroll:element===control.input&&!element.readOnly});
  if (element === control.input && !element.readOnly) element.select();
 }

 for (const action of config.annotationOrder || Object.keys(config.targets)) {
  const target = config.targets[action];
  const field = document.createElement('div');
  field.className = 'instrument-quantity';
  // Its caption, its accessible names and its messages are composed here from translated
  // parts (labtoolsI18nText); the page translator and its audit leave the field alone.
  field.setAttribute('data-i18n-source', '');
  field.dataset.action = action;
  if (config.sections?.[action]) {
   const heading = document.createElement('p');
   heading.className = 'instrument-section';
   heading.append(...labtoolsSymbolNodes(config.sections[action]));
   quantities.append(heading);
   if (config.sectionControls?.[action]) quantities.append(config.sectionControls[action]);
  }
  const label = document.createElement('label');
  label.append(...labtoolsSymbolNodes(target.caption || target.label));
  label.setAttribute('data-i18n-source', '');
  const marker = document.createElement('span');
  marker.className = 'instrument-default-mark';
  marker.textContent = ' *';
  marker.setAttribute('aria-hidden', 'true');
  label.append(marker);
  const row = document.createElement('div');
  row.className = 'instrument-edit-row';
  const input = document.createElement('input');
  input.id = host.id + '-value-' + action;
  input.type = 'text';
  input.inputMode = 'decimal';
  input.enterKeyHint = 'done';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.maxLength = 100;
  input.placeholder = '…';
  input.setAttribute('aria-describedby', message.id);
  label.htmlFor = input.id;
  const unit = document.createElement('select');
  unit.id = host.id + '-unit-' + action;
  const fixedUnit = document.createElement('span');
  fixedUnit.className = 'instrument-fixed-unit';
  // THE SIGN HAS ITS OWN KEY. A field opens Android's decimal keypad (inputmode=decimal),
  // which the WebView declares without the "signed" flag, so a keyboard may offer no minus
  // at all — and a virtual object, s < 0, could not be typed (third 22 November series,
  // thin lens). The button flips the text the user is writing, without taking the focus,
  // and only appears on a quantity that can be negative (target.signed).
  const sign = document.createElement('button');
  sign.type = 'button';
  sign.className = 'instrument-sign';
  sign.textContent = '±';
  sign.hidden = true;
  sign.setAttribute('aria-label', labtoolsI18nText('Changer le signe') + ' · ' + labtoolsPlainSymbol(target.label));
  row.append(input, sign, unit, fixedUnit);
  field.append(label, row);
  quantities.append(field);
  controls.set(action, {field, input, unit, fixedUnit, sign, target});
  sign.addEventListener('pointerdown', event => event.preventDefault());
  sign.addEventListener('mousedown', event => event.preventDefault());
  sign.addEventListener('click', () => {
   if (input.readOnly) return;
   const raw = input.value.trim();
   const flipped = /^[-−]/.test(raw) ? raw.replace(/^[-−]\s*/, '') : '-' + raw;
   if (document.activeElement !== input) input.focus({preventScroll:true});
   input.value = flipped;
   input.dispatchEvent(new Event('input', {bubbles:true}));
   input.setSelectionRange(input.value.length, input.value.length);
  });

  input.addEventListener('input', () => {
   if (!target.readonly) target.write(input.value);
   render();
  });
  input.addEventListener('focus', () => {if(!input.readOnly)viewport.reveal(action);});
  // The quantity being edited stays lit on the drawing for as long as its field — value
  // or unit — holds the focus, whether it was reached by a finger or from the list.
  field.addEventListener('focusin', () => select(action));
  input.addEventListener('blur', () => {viewport.close();refreshControls();});
  input.addEventListener('keydown', event => {
   if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); close(); }
  });
  unit.addEventListener('change', () => {
   target.chooseUnit(unit.value);
   input.value = target.editValue() ?? '';
   render();
  });
 }
 viewport=labtoolsFigureViewport(host,plot,quantities,controls,config);

 const originNames={default:'valeur proposée',user:'valeur saisie',calculated:'valeur calculée'};
 for(const key of Object.keys(originNames))originNames[key]=labtoolsI18nText(originNames[key]);
 function nameControl(element,parts){
  const name=parts.filter(Boolean).join(', ');
  if(element.getAttribute('aria-label')!==name)element.setAttribute('aria-label',name);
 }

 function refreshControls() {
  let anyDefault = false, validationMessage = '';
  for (const {field, input, unit, fixedUnit, sign, target} of controls.values()) {
   field.hidden = !!target.hidden?.();
   if (field.hidden) continue;
   const origin = target.origin?.() || 'calculated';
   anyDefault ||= origin === 'default';
   field.dataset.origin = origin;
   input.readOnly = !!target.readonly;
   field.dataset.readonly = String(input.readOnly);
   sign.hidden = input.readOnly || !target.signed?.();
   // A view may turn an editable parameter into a derived single-unit value.
   const options = target.units();
   if (unit.options.length !== options.length ||
       options.some((o, i) => unit.options[i].value !== String(o.value) || unit.options[i].textContent !== o.label)) {
    unit.replaceChildren(...options.map(o => new Option(o.label, o.value)));
   }
   unit.value = target.unit();
   unit.hidden = options.length < 2;
   fixedUnit.hidden = !unit.hidden;
   fixedUnit.textContent = unit.selectedOptions[0]?.textContent || '';
   const focused = document.activeElement === input;
   if (!focused || input.readOnly) input.value = target.editValue() ?? '';
   const raw = input.value.trim();
   const visibleValue=raw==='…'?'':raw;
   const state=originNames[origin]||labtoolsI18nText(visibleValue&&!input.readOnly?'saisie en cours':'valeur absente');
   const inputState=origin==='calculated'&&!input.readOnly?state+' '+labtoolsI18nText('modifiable'):state;
   // A spoken name has no markup: « Seuil P_{th} » is read « Seuil P th », never with braces.
   const spoken=labtoolsPlainSymbol(target.label);
   // A textbox exposes its value and readonly state natively. A combobox
   // exposes its selected unit, so its name supplies the associated reading.
   nameControl(input,[spoken,fixedUnit.textContent,inputState]);
   nameControl(unit,[labtoolsI18nText('Unité')+' · '+spoken,input.readOnly?state+' '+labtoolsI18nText('en lecture seule'):inputState,visibleValue]);
   const zeroDbm = unit.selectedOptions[0]?.textContent === 'dBm' && /^[-−](?:∞|infinity)$/i.test(raw);
   const fieldError = target.validation?.() || (!input.readOnly && raw && !zeroDbm &&
    labtoolsParseInput(raw) === null ? labtoolsI18nText('Nombre attendu.') : '');
   const modelError = focused ? config.validation?.() || '' : '';
   input.setAttribute('aria-invalid', String(Boolean(fieldError || modelError)));
   if (fieldError && (!validationMessage || focused)) validationMessage = labtoolsPlainSymbol(target.label) + ' · ' + labtoolsI18nText(fieldError);
  }
  defaultNote.hidden = !anyDefault;
  message.hidden = !validationMessage;
  if (message.dataset.raw !== validationMessage) {
   message.dataset.raw = validationMessage;
   message.replaceChildren(...labtoolsSymbolNodes(validationMessage,false,true));
  }
 }

 // NAMES ARE PLACED ONCE THE FONT IS KNOWN — third 22 November series, « corriger les
 // légers chevauchements entre les textes et le dessin ». The geometry puts each name at a
 // fixed offset from its object, in pixels, without knowing the font: measured, 16 names
 // crossed a stroke or another text at the default text size, and 74 at twice that size
 // (sandbox-disposable/2026-11-22_label-overlaps.js). Here, laid out, each name keeps the
 // place the geometry gave it when that place is free, and otherwise takes the NEAREST
 // free place within a little more than its own height, so that it stays by what it names.
 // Free means: no visible stroke, point, graduation or other name inside its box, and
 // inside the drawing. A name with no free place nearby keeps its own.
 const labelOffsets = new Map();
 function offsetsWithin(reach) {
  if (!labelOffsets.has(reach)) {
   const list = [];
   for (let dy = -reach; dy <= reach; dy += 2) for (let dx = -reach; dx <= reach; dx += 2) if (dx || dy) list.push([dx, dy]);
   list.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]);
   labelOffsets.set(reach, list);
  }
  return labelOffsets.get(reach);
 }
 function placeLabels(labels, width, height) {
  if (!labels.length) return;
  const cell = 8, grid = new Map();
  const add = (x, y) => {
   const key = Math.floor(x / cell) + ',' + Math.floor(y / cell);
   let list = grid.get(key);
   if (!list) grid.set(key, list = []);
   list.push(x, y);
  };
  for (const path of drawing.querySelectorAll('path.instrument-path')) {
   let length;
   try { length = path.getTotalLength(); } catch { continue; }
   for (let along = 0; along <= length; along += 1.5) { const p = path.getPointAtLength(along); add(p.x, p.y); }
  }
  const taken = [];
  for (const text of drawing.querySelectorAll('text:not([data-label])')) {
   try { const box = text.getBBox(); if (box.width > 0) taken.push(box); } catch {}
  }
  const blocked = box => {
   if (box.x < 0 || box.y < 0 || box.x + box.width > width || box.y + box.height > height) return true;
   const left = box.x + 1, right = box.x + box.width - 1, top = box.y + 1, bottom = box.y + box.height - 1;
   for (const o of taken) if (left < o.x + o.width && o.x < right && top < o.y + o.height && o.y < bottom) return true;
   for (let gx = Math.floor(left / cell); gx <= Math.floor(right / cell); gx++)
    for (let gy = Math.floor(top / cell); gy <= Math.floor(bottom / cell); gy++) {
     const list = grid.get(gx + ',' + gy);
     if (!list) continue;
     for (let i = 0; i < list.length; i += 2)
      if (list[i] > left && list[i] < right && list[i + 1] > top && list[i + 1] < bottom) return true;
    }
   return false;
  };
  for (const {element} of labels) {
   let box;
   try { box = element.getBBox(); } catch { continue; }
   if (!(box.width > 0)) continue;
   let shift = [0, 0];
   if (blocked(box)) {
    const reach = 2 * Math.ceil(Math.max(12, box.height * 1.25) / 2);
    const free = offsetsWithin(reach).find(([dx, dy]) => !blocked({x: box.x + dx, y: box.y + dy, width: box.width, height: box.height}));
    if (free) shift = free;
   }
   const [dx, dy] = shift;
   if (dx || dy) {
    element.setAttribute('x', String(Number(element.getAttribute('x')) + dx));
    element.setAttribute('y', String(Number(element.getAttribute('y')) + dy));
   }
   taken.push({x: box.x + dx, y: box.y + dy, width: box.width, height: box.height});
  }
 }

 function render() {
  if (!plot.clientWidth) return;
  const geometry = config.geometry(plot.clientWidth, plot.clientHeight);
  host.figureGeometry = geometry;
  svg.setAttribute('viewBox', [0, 0, geometry.width, geometry.height].join(' '));
  drawing.replaceChildren();
  labelOutlines.clear();
  const labels = [];
  const build = mark => {
   const element = document.createElementNS(ns, mark.tag);
   for (const [key, value] of Object.entries(mark.attrs || {})) element.setAttribute(key, String(value));
   if (mark.text !== undefined) element.append(...labtoolsSymbolNodes(mark.text, true));
   for (const child of mark.children || []) element.append(build(child));
   return element;
  };
  for (const mark of geometry.marks || []) {
   const element = build(mark);
   drawing.append(element);
   // The written name says whose it is, so a gesture campaign can aim at it.
   if (mark.action) { element.dataset.label = mark.action; labels.push({action: mark.action, element}); }
  }
  for (const line of geometry.paths || []) {
   if (line.hidden) continue;
   const path = document.createElementNS(ns, 'path');
   path.setAttribute('d', line.d);
   path.setAttribute('stroke-width', String(line.width || 2));
   path.classList.add('instrument-path', 'instrument-' + (line.color || 'input'));
   if (line.point) path.classList.add('instrument-point');
   if (line.dashed) path.setAttribute('stroke-dasharray', '5 5');
   path.dataset.branch = line.action || '';
   drawing.append(path);
  }
  placeLabels(labels, geometry.width, geometry.height);
  // A SYMBOL WRITTEN ON THE DRAWING IS A TARGET OF ITS OWN, in the step of the points: a
  // finger on « ΔP » or « Δλ », which have no line of their own, must open them, and a
  // finger on « w₀ » must not answer with the envelope behind it. The box is the text's
  // own, measured once it is laid out, padded by a few pixels.
  const labelPaths = [];
  for (const {action, element} of labels) {
   let box;
   try { box = element.getBBox(); } catch { continue; }
   if (!(box.width > 0)) continue;
   const d = `M${box.x - 3} ${box.y - 2} h${box.width + 6} v${box.height + 4} h${-box.width - 6} Z`;
   labelOutlines.add(d);
   labelPaths.push({action, d, point: true, area: true, label: true, width: 1});
  }
  if (geometry.junction) {
   const junction = document.createElementNS(ns, 'circle');
   junction.setAttribute('cx', geometry.junction.x);
   junction.setAttribute('cy', geometry.junction.y);
   junction.setAttribute('r', '3');
   junction.classList.add('instrument-junction');
   drawing.append(junction);
  }
  config.draw?.(drawing, geometry);
  const paths=new Map(),uniqueStrokes=new Map();
  for(const line of [...(geometry.paths||[]),...labelPaths]){
   const {action,d}=line;
   if(!action||(!config.actions?.[action]&&(!controls.has(action)||config.targets[action].hidden?.())))continue;
   if(!paths.has(action))paths.set(action,{lines:[],areas:[],handles:[],dashed:true,width:0,handlesDashed:true});
   const shapes=paths.get(action);
   // What lights when the quantity is selected without a finger on a particular stroke:
   // its HANDLES — the dimension bar, the point, the arc — and not the object it rides on.
   // Lighting every path of Δν drew the full-width spectrum, and the selection read as a
   // frame over the whole figure (third 22 November series, Cohérence and Étalement modal).
   if(line.color==='handle'&&!line.label){shapes.handles.push(d);shapes.handlesDashed&&=!!line.dashed;}
   // A label's box is a target, never part of the outline: its halo would read as a frame.
   // An action written only as a symbol still needs an outline for the keyboard, so it
   // takes the box then.
   if(!line.label||!shapes.lines.length)shapes.lines.push(d);
   shapes.dashed&&=!!line.dashed;
   shapes.width=Math.max(shapes.width,line.width||1);
   if(line.area)shapes.areas.push(d);
   // Identical curves share their visible ink and always offer every associated action.
   if(!uniqueStrokes.has(d))uniqueStrokes.set(d,{actions:new Set(),path:new Path2D(d),d,dashed:true,area:false,point:false,width:0});
   const stroke=uniqueStrokes.get(d);
   stroke.actions.add(action);
   stroke.dashed&&=!!line.dashed;
   stroke.area||=!!line.area;
   stroke.point||=!!line.point;
   stroke.width=Math.max(stroke.width,line.width||1);
  }
  strokes=[...uniqueStrokes.values()];
  for(const [action,group] of actionGroups){
   if(!paths.has(action)){group.remove();actionGroups.delete(action);}
  }
  for(const [action,shapes] of paths){
   let group=actionGroups.get(action);
   if(!group){
    group=document.createElementNS(ns,'g');
    group.setAttribute('tabindex','0');
    group.setAttribute('role','button');
    group.classList.add('instrument-action');
    group.dataset.action=action;
    const outline=document.createElementNS(ns,'path');
    outline.classList.add('instrument-action-outline');
    // The visible light is its own path, never the hit outline: lighting one stroke must
    // not shrink what a keyboard or TalkBack focus can reach.
    const halo=document.createElementNS(ns,'path');
    halo.classList.add('instrument-action-halo');
    halo.setAttribute('aria-hidden','true');
    group.append(outline,halo);
    actionGroups.set(action,group);
    actionsLayer.append(group);
   }
   group.setAttribute('aria-label',actionName(action));
   // The halo is proportional to the ink and follows its dashes, instead of a flat 8 px
   // solid band: around a dashed full-width gaussian, that band read as a lit rectangle
   // rather than as the curve it was meant to trace (ℓouis, point 6).
   group.style.setProperty('--halo',(shapes.width+3)+'px');
   group.firstChild.setAttribute('stroke-dasharray',shapes.dashed?'5 5':'none');
   group.dataset.outline=shapes.lines.join(' ');
   group.firstChild.setAttribute('d',group.dataset.outline);
   group.dataset.halo=(shapes.handles.length?shapes.handles:shapes.lines).join(' ');
   group.dataset.haloDashed=String(shapes.handles.length?shapes.handlesDashed:shapes.dashed);
   let interior=group.querySelector('.instrument-action-area');
   if(shapes.areas.length){
    if(!interior){
     interior=document.createElementNS(ns,'path');
     interior.classList.add('instrument-action-area');
     group.append(interior);
    }
    interior.setAttribute('d',shapes.areas.join(' '));
   }else interior?.remove();
  }
  placeDragHandle(geometry);
  refreshControls();
  viewport.refresh();
  light();
 }

 // A POINT THE FINGER SLIDES — ℓouis's third 22 November series, energy balance:
 // « déplacer librement un point le long de la courbe F_out vs F_in, et afficher
 // dynamiquement les valeurs de F_in et F_out ». A geometry may name one such point
 // (geometry.drag: the quantity a horizontal move sets, the span of the axis and its
 // maximum). A disc of a finger's width sits over it, above the touch outlines; a tap on
 // it still goes to the arbitration below, so the point opens its field as before, and
 // only a MOVE of more than 4 px drags. The value is written whole through
 // target.writeBase, exactly as a typed one, so the model recomputes F_out at once and
 // the point stays on the curve. No keyboard opens during a drag.
 let dragHandle=null,dragging=null,dragged=false;
 function placeDragHandle(geometry){
  const drag=geometry.drag,target=drag&&config.targets[drag.action];
  if(!drag||!target||target.readonly||target.hidden?.()||!target.writeBase){dragHandle?.remove();return;}
  if(!dragHandle){
   dragHandle=document.createElementNS(ns,'circle');
   dragHandle.classList.add('instrument-drag-handle');
   dragHandle.setAttribute('r','22');
   dragHandle.setAttribute('aria-hidden','true');
   dragHandle.addEventListener('pointerdown',startDrag);
   dragHandle.addEventListener('pointermove',moveDrag);
   dragHandle.addEventListener('pointerup',endDrag);
   dragHandle.addEventListener('pointercancel',endDrag);
   // The WebView must not take the move for a scroll of the page.
   dragHandle.addEventListener('touchstart',event=>event.preventDefault(),{passive:false});
   // After a drag, the click that ends it is not a tap on the point.
   dragHandle.addEventListener('click',event=>{if(dragged){event.stopPropagation();dragged=false;}});
  }
  // Appended once and left last: moving the node would release the pointer it captured.
  if(svg.lastChild!==dragHandle)svg.append(dragHandle);
  dragHandle.setAttribute('cx',String(drag.x));
  dragHandle.setAttribute('cy',String(drag.y));
 }
 function startDrag(event){
  if(!host.figureGeometry?.drag)return;
  dragging={pointer:event.pointerId,x:event.clientX,y:event.clientY};dragged=false;
  try{dragHandle.setPointerCapture(event.pointerId);}catch{}
 }
 function moveDrag(event){
  const drag=host.figureGeometry?.drag;
  if(!dragging||event.pointerId!==dragging.pointer||!drag)return;
  if(!dragged&&Math.hypot(event.clientX-dragging.x,event.clientY-dragging.y)<4)return;
  if(!dragged){dragged=true;if(quantities.contains(document.activeElement))document.activeElement.blur();highlight(drag.action,null);select(drag.action);}
  event.preventDefault();
  const local=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  // Never zero: the model takes a fluence strictly positive.
  const fraction=Math.min(1,Math.max(.002,(local.x-drag.from)/(drag.to-drag.from)));
  config.targets[drag.action].writeBase(fraction*drag.max);
  render();
 }
 function endDrag(event){
  if(!dragging||event.pointerId!==dragging.pointer)return;
  dragging=null;
 }

 function actionName(action){
  if(config.actions?.[action])return config.actions[action].label();
  const target=config.targets[action];
  const unit=target.units().find(option=>String(option.value)===String(target.unit()))?.label;
  return labtoolsI18nText(target.readonly?'Consulter':'Modifier')+' '+labtoolsPlainSymbol(target.caption||target.label)+(unit?' ('+unit+')':'');
 }
 // Only the quantity the finger landed on lights up. An action may own several paths —
 // a full-width spectrum curve and the short bar of its width share one — and lighting
 // their union is what put a frame across the whole figure. Keyboard focus has no point
 // to go on, so it still shows the whole action.
 // THE SELECTION IS DRAWN BY THE FIGURE, AND ONLY ON WHAT IS SELECTED. Android's WebView
 // marks a tapped clickable element with a translucent rectangle over its bounding box —
 // the « rectangle de sélection » of ℓouis's third 22 November series: around Δλ, which
 // owns a name only, it looked right; around Δν, ΔT, NA or n₁, which own a full-width
 // curve, a zigzag ray or the two walls of the fibre, it covered the figure. That native
 // mark is switched off in figure-actions.css, and the figure lights the stroke touched,
 // or the handles of the quantity when it was opened from its field.
 let selected=null,touch=null;
 function strokeOf(d){return strokes.find(stroke=>stroke.d===d);}
 function light(){
  for(const [key,group] of actionGroups){
   const on=key===selected;
   group.classList.toggle('is-selected',on);
   const halo=group.querySelector('.instrument-action-halo');
   // A finger on a label lights the quantity it names, not the box around the label.
   const touched=on&&touch?.action===key&&touch.d&&!labelOutlines.has(touch.d)&&group.dataset.outline.includes(touch.d)?touch.d:'';
   halo.setAttribute('d',touched||group.dataset.halo||'');
   halo.setAttribute('stroke-dasharray',(touched?strokeOf(touched)?.dashed:group.dataset.haloDashed==='true')?'5 5':'none');
  }
 }
 function select(action){
  if(touch&&touch.action!==action)touch=null;
  selected=action;light();
 }
 function highlight(action,d){
  touch=action?{action,d}:null;
  if(!action)selected=null;
  light();
 }
 function activate(action){
  choice.hidden=true;
  if(config.actions?.[action]){
   actionGroups.get(action)?.focus({preventScroll:true});
   config.actions[action].run();
  }else open(action);
 }
 function choose(actions){
  choice.replaceChildren(legend);
  for(const action of actions){
   const button=document.createElement('button');
   button.type='button';
   button.textContent=actionName(action);
   button.addEventListener('click',()=>activate(action));
   choice.append(button);
  }
  choice.hidden=false;
  choice.querySelector('button').focus();
 }
 svg.addEventListener('click', event => {
  const button=event.target.closest('.instrument-action');
  // Android TalkBack clicks the semantic group itself with detail 1. Its center can be between two pulses.
  // A finger hits the group's path child and still goes through the geometric selection below.
  if(button&&(event.target===button||event.detail===0)){activate(button.dataset.action);return;}
  const matrix=svg.getScreenCTM();
  let x=event.clientX,y=event.clientY;
  const junction=host.figureGeometry?.junction;
  if(junction&&matrix){
   const local=new DOMPoint(x,y).matrixTransform(matrix.inverse());
   if(Math.hypot(local.x-junction.x,local.y-junction.y)<=3){
    const centre=new DOMPoint(junction.x,junction.y).matrixTransform(matrix);
    x=centre.x;y=centre.y;
   }
  }
  const actions=labtoolsNearestFigureActions(strokes,matrix,x,y,context);
  highlight(actions.length===1?actions[0]:null,actions.touched);
  if(actions.length===1)activate(actions[0]);
  else if(actions.length>1)choose(actions);
  else choice.hidden=true;
 });
 svg.addEventListener('keydown',event=>{
  const action=event.target.closest('.instrument-action')?.dataset.action;
  if(action&&(event.key==='Enter'||event.key===' ')){
   event.preventDefault();
   if(!event.repeat)activate(action);
  }
 });
 choice.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
   event.preventDefault();
   choice.hidden=true;
   svg.querySelector('.instrument-action')?.focus();
  }
 });
 // The highlight follows the quantity as far as its field: touching a curve opens that
 // field, so focus leaves the drawing immediately and a listener on the drawing alone
 // would restore the full action at once. It is restored when focus leaves the
 // instrument altogether — relatedTarget is null when the control is simply blurred.
 host.addEventListener('focusout',event=>{if(!host.contains(event.relatedTarget))highlight(null);});
 new ResizeObserver(render).observe(plot);
 document.addEventListener('labtools-values', render);
 render();
 return {plot, open, close, refresh: render};
}
function labtoolsBuildCouplerInstrument(workspace,parameters,explanation){
 workspace.classList.remove('physical-workspace');workspace.classList.add('coupler-instrument');
 const store=document.createElement('div');store.className='instrument-canonical-fields';store.hidden=true;workspace.append(store);
 for(const id of ['cp-pin','cp-pc','cp-pt','cp-ratio','cp-r3','cp-p3'])if(LabtoolsFields.get(id))store.append(LabtoolsFields.get(id).field);
 const lossLabels={'cp-exc':'Excès · bas (couplée)','cp-ext':'Excès · haut (transmise)','cp-ex3':'Excès · branche 3','cp-ilc':'Insertion totale · bas','cp-ilt':'Insertion totale · haut','cp-il3':'Insertion totale · branche 3'};
 const thirdOnly=['cp-ex3','cp-il3'];
 for(const [id,title]of Object.entries(lossLabels)){const field=LabtoolsFields.get(id)?.field;if(field){field.querySelector('label:not([hidden])').textContent=title;parameters.append(field);}}
 // Which branch is which, and what an insertion loss adds: read in « Lecture du schéma »,
 // not between the fields (fourth 22 November series, « Tous les outils »).
 const convention=document.createElement('p');convention.className='figure-note';labtoolsFigureReading(explanation).append(convention);
 const legacy=explanation.querySelector('#res-coupler');if(legacy)legacy.hidden=true;
 const frame=document.createElement('div');frame.id='coupler-instrument';workspace.prepend(frame);
 // Two or three outputs, chosen above the figure like the views of the other instruments.
 const toolbar=document.createElement('div');toolbar.className='instrument-toolbar';
 const branches=document.createElement('select');branches.id='coupler-instrument-branches';branches.setAttribute('aria-label',labtoolsI18nText('Nombre de sorties'));
 branches.add(new Option('2 sorties','2'));branches.add(new Option('3 sorties','3'));
 toolbar.append(branches);workspace.prepend(toolbar);
 function syncBranches(){
  const three=LabtoolsCoupler.branches===3;
  for(const id of thirdOnly){const field=LabtoolsFields.get(id)?.field;if(field)field.hidden=!three;}
  convention.textContent=three?'Bas : branche couplée r. Milieu : sortie 3, r₃. Haut : branche transmise 100 − r − r₃. Insertion totale = perte de partage + excès. L’épaisseur des traits est indicative.':
   'Bas : branche couplée r. Haut : branche transmise 100 − r. Insertion totale = perte de partage + excès. L’épaisseur des traits est indicative.';
 }
 branches.addEventListener('change',()=>{
  LabtoolsCoupler.branches=Number(branches.value);
  const model=LabtoolsModels.get('coupler');
  if(LabtoolsCoupler.branches===3){
   // The third share starts at half of what the transmitted branch had, so the three
   // shares stay inside 100 % whatever r was; both are proposals, as the other defaults.
   const r=readField('cp-ratio').getBase();
   const proposals={'cp-r3':Number.isFinite(r)&&r>0&&r<100?(100-r)/2:25,'cp-ex3':0};
   for(const [key,value]of Object.entries(proposals))if(!Object.hasOwn(model.given,key)||!model.userEdited?.has(key)){
    model.defaults[key]=value;model.given[key]=value;model.order=[key,...model.order.filter(k=>k!==key)];readField(key).setBase(value);
   }
  }
  syncBranches();frame.instrument.close();labtoolsSolveModel('coupler',null);frame.instrument.refresh();
 });
 syncBranches();
 const readField=id=>LabtoolsFields.get(id),origin=id=>readField(id).field.dataset.valueState||'empty';
 const power=(id,label,caption)=>({
  label,caption,
  editValue:()=>readField(id).entry.value,unit:()=>readField(id).select.value,
  units:()=>[...readField(id).select.options].map(option=>({label:option.textContent,value:option.value})),
  chooseUnit(value){const field=readField(id);field.select.value=value;field.select.dispatchEvent(new Event('change',{bubbles:true}));},
  write(raw){const field=readField(id);field.entry.value=raw;field.entry.dispatchEvent(new Event('input',{bubbles:true}));},
  validation:()=>readField(id).validationMessage?.()||'',
  origin:()=>origin(id),
 });
 const share=upper=>({
  label:upper?'Partage haut':'Partage bas',
  // Derived from cp-ratio and handed straight back to it by write() below, so the
  // prefilled text keeps every digit: validating this field untouched must not
  // move the share. The four-figure rounding belongs to readouts, not here.
  editValue(){const value=readField('cp-ratio').getBase();return value===null?'':labtoolsEditText(upper?100-value:value);},
  unit:()=> '%',units:()=>[{label:'%',value:'%'}],chooseUnit(){},origin:()=>origin('cp-ratio'),
  write(raw){const value=labtoolsParseInput(raw),field=readField('cp-ratio');field.setBase(value===null?null:upper?100-value:value);labtoolsLinkedEdit('cp-ratio');},
 });
 // The third share, r₃, is a quantity of its own; with three outputs the transmitted
 // share is what the two others leave, so writing it moves r and keeps r₃.
 const thirdShare={
  label:'Partage sortie 3',
  editValue(){const value=readField('cp-r3').getBase();return value===null?'':labtoolsEditText(value);},
  unit:()=> '%',units:()=>[{label:'%',value:'%'}],chooseUnit(){},origin:()=>origin('cp-r3'),
  write(raw){const value=labtoolsParseInput(raw);readField('cp-r3').setBase(value);labtoolsLinkedEdit('cp-r3');},
 };
 const upperShare=share(true),plainUpper={...upperShare};
 const thirdValue=()=>LabtoolsCoupler.branches===3?readField('cp-r3').getBase()??0:0;
 upperShare.editValue=()=>{const value=readField('cp-ratio').getBase();return value===null?'':labtoolsEditText(100-value-thirdValue());};
 upperShare.write=raw=>{
  if(LabtoolsCoupler.branches!==3)return plainUpper.write(raw);
  const value=labtoolsParseInput(raw),field=readField('cp-ratio');field.setBase(value===null?null:100-value-thirdValue());labtoolsLinkedEdit('cp-ratio');
 };
 const targets={'input-power':power('cp-pin','Puissance d’entrée','Entrée'),'upper-power':power('cp-pt','Puissance transmise'),'lower-power':power('cp-pc','Puissance couplée'),'upper-ratio':upperShare,'lower-ratio':share(false),
  'middle-ratio':thirdShare,'middle-power':power('cp-p3','Puissance sortie 3')};
 for(const key of ['middle-ratio','middle-power'])targets[key].hidden=()=>LabtoolsCoupler.branches!==3;
 frame.instrument=labtoolsCreateInteractiveFigure(frame,{
  description:'Coupleur : entrée à gauche, branche transmise en haut, branche couplée en bas, et sortie 3 au milieu quand elle est choisie. Toucher une branche pour son partage, une puissance pour la modifier.',
  targets,annotationOrder:['input-power','upper-ratio','upper-power','middle-ratio','middle-power','lower-ratio','lower-power'],
  answers:['lower-power','upper-power','middle-power'],
  validation:()=>{const error=document.getElementById('linked-error-coupler');return (error?.dataset.raw??error?.textContent??'').trim();},
  geometry:(width,height)=>labtoolsCouplerGeometry(width,height,Object.fromEntries(['cp-pin','cp-ratio','cp-pc','cp-pt','cp-r3','cp-p3'].map(id=>[id,readField(id)?.getBase()??null])),LabtoolsCoupler.branches),
 });
}
if(typeof module!=='undefined'&&module.exports)module.exports={labtoolsI18nText,labtoolsCouplerGeometry,labtoolsSymbolNodes,labtoolsDisplayText,labtoolsTickText,labtoolsInstrumentNumber,labtoolsNearestFigureActions,labtoolsSymbolParts,labtoolsPlainSymbol};
