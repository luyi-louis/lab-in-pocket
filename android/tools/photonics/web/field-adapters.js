// Canonical quantities and presentation values are separate, including nonnumeric unit selectors.
const LabtoolsFields = new Map();
const LabtoolsLabels = {
 'sn-n1':'Indice n₁','sn-n2':'Indice n₂','sn-theta':'Angle incident θ₁',
 'gb-w0':'Waist w₀','gb-lam':'Longueur d’onde λ','gb-m2':'Qualité M²','gb-n':'Indice n','gb-z':'Position z','gb-mfd':'MFD fibre','gb-fcol':'Focale de collimation',
 'ln-f':'Focale f','ln-s':'Distance objet s','ln-gf':'Focale f','ln-lam':'Longueur d’onde λ','ln-m2':'Qualité M²','ln-wL':'Rayon à la lentille','ln-mfd':'MFD fibre',
 'fb-a':'Rayon du cœur','fb-na':'Ouverture NA','fb-lam':'Longueur d’onde λ','fb-R':'Rayon de courbure','fb-N':'Nombre de tours','fb-mfd2':'MFD seconde fibre','fb-a2':'Rayon second cœur','fb-na2':'NA seconde fibre','fb-offset':'Décalage latéral','fb-angle':'Décalage angulaire','fb-splice':'Perte de soudure','fb-pmangle':'Angle des axes PM',
 'pt-L':'Longueur L','pt-t':'Transit axial t','pt-n':'Indice de phase n₁','pt-na':'Ouverture NA','pt-dt':'Étalement modal Δt',
 'cp-ratio':'Rapport couplé','cp-ilc':'Perte couplée','cp-ilt':'Perte transmise',
 'pl-f':'Répétition f','pl-tau':'Durée τ','pl-pavg':'Puissance moyenne','pl-ppk':'Puissance crête','pl-E':'Énergie par impulsion','li-w':'Rayon du faisceau','li-lidt':'Seuil LIDT','li-tauRef':'Durée de référence',
 'cv-lam':'Longueur d’onde λ','cv-freq':'Fréquence ν','cv-energy':'Énergie du photon',
 'lw-lam0':'Longueur d’onde λ₀','lw-dlam':'Largeur Δλ','lw-dnu':'Largeur Δν',
 'dp-lam':'Longueur d’onde λ₀','dp-L':'Longueur L','dp-tau0':'Durée d’entrée','dp-beta2':'Dispersion β₂','dp-D':'Dispersion D','dp-dlam':'Largeur Δλ',
 'eb-lam':'Longueur d’onde λ','eb-sigma':'Section efficace σ','eb-g0':'Coefficient de gain','eb-l':'Longueur active','eb-area':'Aire du faisceau','eb-loss':'Perte aller-retour','eb-Fin':'Fluence d’entrée','eb-Epump':'Énergie de pompe',
 'sp-lam':'Longueur d’onde λ','sp-sigma':'Section efficace σ','sp-tau':'Durée de vie','sp-mfd':'MFD signal','sp-gamma':'Recouvrement Γ',
 'pa-Pp':'Pompe incidente','pa-L':'Longueur L','pa-alpha':'Absorption α','pa-eta':'Rendement η',
 'pw-mW':'Puissance','pw-W':'Puissance','pw-dBm':'Niveau','ls-T':'Transmission','ls-dB':'Atténuation',
 'sbs-mfd':'MFD','sbs-L':'Longueur L','sbs-alpha':'Perte α','sbs-gB':'Gain Brillouin','sbs-dnus':'Largeur de source','sbs-dnuB':'Largeur Brillouin',
 'srs-mfd':'MFD','srs-L':'Longueur L','srs-alpha':'Perte α','srs-gR':'Gain Raman',
};
const LabtoolsUnits = [
  [['nm',1e-9],['µm',1e-6],['mm',1e-3],['cm',1e-2],['m',1],['km',1e3]],
  [['fs',1e-15],['ps',1e-12],['ns',1e-9],['µs',1e-6],['ms',1e-3],['s',1]],
  [['Hz',1],['kHz',1e3],['MHz',1e6],['GHz',1e9],['THz',1e12]],
  [['µW',1e-6],['mW',1e-3],['W',1],['kW',1e3]],
  [['pJ',1e-12],['nJ',1e-9],['µJ',1e-6],['mJ',1e-3],['J',1]],
  // mrad for a beam divergence (fourth 22 November series, gaussian beam: « ajouter mrad »,
  // « conserver rad »). Snell's and the splice's angles are declared ° / rad below, so
  // the divergence is the only menu that gains it.
  [['mrad',1e-3],['°',Math.PI/180],['rad',1]],
  [['µm²',1e-12],['mm²',1e-6],['cm²',1e-4],['m²',1]],
  [['%',.01],['1',1]],
  // Fluences, so that the three of the energy balance speak one unit: F_in was typed in
  // J/cm² while F_out and F_sat were read in J/m², and the figure was graduated in J/m²
  // (third 22 November series, energy balance).
  [['J/m²',1],['mJ/cm²',10],['J/cm²',1e4]],
];
const LabtoolsUnitAliases=Object.freeze({deg:'°',um:'µm','μm':'µm','—':'1','':'1'});
function labtoolsUnitSymbol(unit){return LabtoolsUnitAliases[unit]??unit;}
// Conversion factor of a unit inside its family, or null when it belongs to none
// (dB, dBm, dB/m, J/cm², m/W…). Logarithmic units are never scaled by a prefix.
function labtoolsUnitFactor(unit) {
 const symbol=labtoolsUnitSymbol(unit);
 const family=LabtoolsUnits.find(items=>items.some(([label])=>label===symbol));
 return family?family.find(([label])=>label===symbol)[1]:null;
}
function labtoolsUnitOptions(unit) {
 const normalized=labtoolsUnitSymbol(unit);
 if(normalized==='1')return [['1',1]];
 const family=LabtoolsUnits.find(items=>items.some(([label])=>label===normalized));
 if(!family)return [[normalized,1]];
 const base=family.find(([label])=>label===normalized)[1];
 return [[normalized,1],...family.filter(([label])=>label!==normalized).map(([label,factor])=>[label,factor/base])];
}
// One menu per quantity, consulted BEFORE the family derivation and applied to an
// inherited <select> as well: the derivation only exists inside if(!select), so a
// table read there alone would reach none of the 49 inherited menus, pl-tau included.
// Each list goes from the most to the least used unit FOR THAT QUANTITY, so the
// first entry is the default. Ranges: λ nm/µm · Δλ nm/pm · transverse size µm/mm ·
// optical distance mm/cm/m · fibre length m/km · pulse duration ns/ps/fs ·
// transit time ns/µs/ms · optical ν THz/GHz · Δν GHz/MHz/kHz · repetition Hz/kHz/MHz.
// Never km on a wavelength, never nm on a fibre length.
const LabtoolsUnitMenus=Object.freeze({
 'cv-lam':['nm','µm'],'fb-lam':['nm','µm'],'gb-lam':['nm','µm'],'lw-lam0':['nm','µm'],
 'dp-lam':['nm','µm'],'eb-lam':['nm','µm'],'sp-lam':['nm','µm'],'lkp-wl':['nm','µm'],
 'rat-wl1':['nm','µm'],'rat-wl2':['nm','µm'],'eff-wl1':['nm','µm'],'eff-wl2':['nm','µm'],
 'ngm-wlcal':['nm','µm'],
 'lw-dlam':['nm','pm'],'dp-dlam':['nm','pm'],
 'gb-w0':['µm','mm'],'gb-wz':['µm','mm'],'gb-wout':['µm','mm'],'gb-mfd':['µm','mm'],
 'fb-a':['µm','mm'],'fb-a2':['µm','mm'],'fb-mfd':['µm','mm'],'fb-mfd2':['µm','mm'],
 'fb-offset':['µm','mm'],'ln-waist':['µm','mm'],'ln-diameter':['mm','µm'],
 'sp-mfd':['µm','mm'],'sbs-mfd':['µm','mm'],'srs-mfd':['µm','mm'],
 // z and z_R reach the micrometre: a waist of 0,5 µm has z_R ≈ 0,74 µm, and its
 // divergence is read a few µm away (third 22 November series, gaussian beam).
 'gb-z':['mm','cm','m','µm'],'gb-zr':['mm','cm','m','µm'],'gb-fcol':['mm','cm','m'],
 'ln-f':['mm','cm','m'],'ln-s':['mm','cm','m'],'ln-image':['mm','cm','m'],'fb-R':['mm','cm','m'],
 'pt-L':['m','km'],'dp-L':['m','km'],'sbs-L':['m','km'],'srs-L':['m','km'],
 'sbs-leff':['m','km'],'srs-leff':['m','km'],'lw-coherence':['m','cm','mm','km'],
 'pl-tau':['ns','ps','fs'],'dp-tau0':['ns','ps','fs'],'li-tauRef':['ns','ps'],
 'dp-out':['ps','ns','fs'],'lw-time':['ns','ps','µs'],
 'pt-t':['ns','µs','ms'],'pt-dt':['ns','µs','ms'],
 'pl-E':['µJ','mJ','nJ','J'],'eb-eout':['mJ','J','µJ'],
 'eb-Fin':['J/cm²','mJ/cm²'],'eb-fout':['J/cm²','mJ/cm²','J/m²'],'eb-fsat':['J/cm²','mJ/cm²','J/m²'],'li-fluence':['J/cm²'],
 'cv-freq':['THz','GHz'],'lw-dnu':['GHz','MHz','kHz'],'sbs-dnus':['MHz','GHz','kHz'],
 'sbs-dnuB':['MHz','GHz'],'pl-f':['Hz','kHz','MHz'],
 // A gaussian beam diverges by milliradians: 3,387 mrad reads where 0,003387 rad did not.
 // The other angles are read in degrees, and keep the two units they always had.
 'gb-div':['mrad','rad','°'],'sn-theta':['°','rad'],'sn-out':['°','rad'],'fb-angle':['°','rad'],'fb-pmangle':['°','rad'],
});
// A DECLARED MENU CARRIES TWO SEPARATE THINGS: the order the options are shown in,
// and which one a field starts on. ℓouis's ticket of 22 November asks that every menu
// run from the largest unit down, AND that the default stay suited to its context
// « independently of its position in the menu ». Those cannot be one datum: measured
// before changing anything, 49 of the 57 menus declared above would have changed
// DEFAULT if sorting had moved it — every wavelength from nm to µm, every mode field
// from µm to mm, every fibre length from m to km, the pulse energy from µJ to J
// (sandbox-disposable/2026-11-22_unit-menu-order.py). So the declaration keeps its
// order of PREFERENCE, whose first entry is the default, and the sort below is applied
// to the display only. A remembered unit is held by symbol, never by position.
//
// Replacing an inherited menu reuses each surviving option's own engine scale: no
// conversion factor is ever invented, and a declared unit the inherited menu does
// not carry is simply dropped. If the selected unit leaves the menu, the shown
// quantity is converted to one that stays.
// A FEW FIELDS CARRY SYMBOLS IN THEIR OPTION VALUES RATHER THAN FACTORS, so their
// magnitude cannot be read off the select. Named here once, beside engineScale(),
// which translates the same symbols back into a scale.
const LabtoolsSymbolScales=Object.freeze({'cv-energy':Object.freeze({eV:1.602176634e-19,meV:1.602176634e-22,J:1})});
// Sort the options of a prepared unit menu from the largest unit down, in place, for
// EVERY field and not only the 57 that declare a menu above. ℓouis asked for « tous
// les menus de l'application » on 22 November. The selection is carried by VALUE, so
// reordering never reselects — which is also why no default moves: measured over the
// 132 prepared fields of the two pages, every one opens on the unit it opened on
// before (sandbox-disposable/2026-11-22_menu-defaults-unmoved.sh). An option whose
// magnitude cannot be read keeps its place and follows the sorted ones, so a menu of
// unscaled choices is left exactly as the page declared it.
function labtoolsSortUnitMenu(select,id) {
 if(!select||select.options.length<2)return;
 const symbols=LabtoolsSymbolScales[id];
 const magnitude=option=>{
  const raw=symbols?symbols[option.value]:Number(option.value);
  return Number.isFinite(raw)&&raw>0?raw:null;
 };
 const options=[...select.options];
 if(options.every(option=>magnitude(option)===null))return;
 const chosen=select.value;
 const scaled=options.filter(option=>magnitude(option)!==null).sort((a,b)=>magnitude(b)-magnitude(a));
 const rest=options.filter(option=>magnitude(option)===null);
 const order=[...scaled,...rest];
 if(order.every((option,index)=>option===options[index]))return;
 select.options.length=0;
 for(const option of order)select.add(new Option(option.textContent,option.value));
 select.value=chosen;
}
function labtoolsApplyDeclaredMenu(original,select,inherited) {
 const declared=LabtoolsUnitMenus[original.id];if(!declared||!select)return;
 const labelOf=option=>option.textContent.trim();
 const values=new Map([...select.options].map(option=>[labelOf(option),option.value]));
 const kept=declared.filter(symbol=>values.has(symbol));
 if(!kept.length)return;
 // The ORDER is not settled here: labtoolsSortUnitMenu does it for every menu of either
 // page, declared or inherited, right after this call. Sorting twice was measured to be
 // redundant — removing this one changed nothing a recipe could see — so this function
 // only decides WHICH units a field offers and which one it starts on.
 if(kept.length===select.options.length&&kept.every((symbol,index)=>labelOf(select.options[index])===symbol))return;
 const current=[...select.options].find(option=>option.value===select.value);
 const previous=current?labelOf(current):null;
 // kept[0], not shown[0]: the DEFAULT is the first declared, which the sort never moves.
 const target=previous!==null&&kept.includes(previous)?previous:kept[0];
 if(inherited&&target!==previous) {
  const from=Number(values.get(previous)),to=Number(values.get(target)),shown=labtoolsParseInput(original.value);
  const usable=from>0&&to>0&&Number.isFinite(from)&&Number.isFinite(to);
  const converted=shown===null||!usable?null:shown*from/to;
  // The unit moves only WITH the number. An empty field has nothing to convert, so
  // its menu may change freely; a field that holds a number and whose conversion
  // cannot be made keeps its inherited menu and its selected unit, because
  // switching the select alone would relabel the quantity without converting it.
  if(String(original.value).trim()!==''&&!Number.isFinite(converted))return;
  // The converted number goes back into the input the engine reads, so it is
  // written by the machine-readable renderer: four figures here would move the
  // quantity while only relabelling its unit.
  if(converted!==null)original.value=labtoolsEditText(converted);
 }
 select.options.length=0;
 for(const symbol of kept)select.add(new Option(symbol,values.get(symbol)));
 select.value=values.get(target);
}
// Two renderers, and two only. This one is the machine-readable side: the exact
// string written into an input .value, which labtoolsParseInput reads back.
// Decimal point, no thousands separator, never a narrow no-break space, and
// exponential notation only outside [1e-4, 1e6). labtoolsDisplayText
// (interactive-figure.js) is the human side: decimal comma and unit prefix.
// `exact` keeps every digit, because the four significant figures are a DISPLAY
// rule: a value that will be read back and handed to an engine is not a display.
function labtoolsValueText(value,{sigFigs=4,exact=false}={}) {
 if(value===null||value===undefined)return '';
 const number=typeof value==='number'?value:Number(value);
 if(Number.isNaN(number))return '';
 if(number===Infinity)return '∞';
 if(number===-Infinity)return '−∞';
 if(number===0)return '0';
 // Exact: the shortest decimal that reads back as this very number. Nothing is
 // reassembled from a mantissa and an exponent, because re-reading the mantissa
 // alone can drop the last bit the pairing needed.
 if(exact)return Math.abs(number)>=1e-4&&Math.abs(number)<1e6?String(number):number.toExponential();
 // Rounding up can overflow to Infinity (MAX_VALUE at four figures), and an
 // infinite "rounded" value has no exponential form: keep the number itself then.
 const precise=Number(number.toPrecision(sigFigs));
 const rounded=Number.isFinite(precise)?precise:number,magnitude=Math.abs(rounded);
 if(magnitude>=1e-4&&magnitude<1e6)return String(rounded);
 const [mantissa,exponent]=rounded.toExponential(sigFigs-1).split('e');
 return String(Number(mantissa))+'e'+exponent;
}
// The text to PREFILL an editable field with when that text is a derived value
// the field's own write() will reinject into the engine as it stands. Rounding it
// to four figures would make validating the field, untouched, rewrite the physical
// quantity. labtoolsParseInput returns exactly this number back.
function labtoolsEditText(value){return labtoolsValueText(value,{exact:true});}
// THE RULE, and the one place that holds it: an editable field's text is a
// RENDERING of its canonical quantity, never the quantity itself. Four
// significant figures are a display rule, so no text a field displayed may come
// back as a quantity, and no rendering may write anything.
//   render(text,value,unit)  what refresh() is about to display, the exact
//                       quantity it renders, and the unit it renders it in.
//                       Recording is not writing.
//   recall(text,unit)   that quantity back when the very same text is handed in
//                       again, in the same unit — by the field itself, by the
//                       figure editor, by a target's write(), by an IME
//                       recomposition, by a paste of the same characters. All of
//                       them end on the entry's input listener, which is why one
//                       memory covers them all. The unit is part of the key: a
//                       text means nothing without it, and nothing may hand back
//                       a quantity rendered for another unit.
//   typed(text,value,unit)  what the user really wrote, and what it produced. It
//                       also FORGETS the rendering, because the text on screen is
//                       no longer one: without that, a field showing "1235" for
//                       1234,5678 could never be set to 1235 by clearing it and
//                       typing those four characters again — the last keystroke
//                       would land on the remembered text and hand the old
//                       quantity back. Once he has written something else, the
//                       field is his and his next text wins, rounded or not: what
//                       the rule forbids is a RENDERING coming back on its own,
//                       not a number he chose to type.
//   own(value,unit)     his text back, while it still renders this quantity in
//                       this unit: a rendering then leaves it alone instead of
//                       reformatting, behind him, the digits he chose. He loses
//                       it when the quantity or the unit moves, never otherwise.
function labtoolsDisplayMemory() {
 let shownText=null,shownValue=null,shownUnit=null,typedText=null,typedValue=null,typedUnit=null;
 return {
  render(text,value,unit){const usable=typeof text==='string'&&text!==''&&value!==null&&value!==undefined;
   shownText=usable?text:null;shownValue=usable?value:null;shownUnit=usable?unit:null;},
  recall(text,unit){return shownText!==null&&text===shownText&&unit===shownUnit?shownValue:undefined;},
  typed(text,value,unit){typedText=typeof text==='string'&&text.trim()!==''?text:null;typedValue=value;typedUnit=unit;
   shownText=null;shownValue=null;shownUnit=null;},
  own(value,unit){return typedText!==null&&value!==null&&typedValue===value&&typedUnit===unit?typedText:null;},
 };
}
function labtoolsParseInput(raw) {
 const text=String(raw).replace(/[\s\u00a0\u202f\u2009]/g,'').replaceAll('−','-').replace(',','.');
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text))return null;
 const value=Number(text);
 if(value===0 && /[1-9]/.test(text.split(/e/i)[0]))return null;
 return Number.isFinite(value)?value:null;
}
function labtoolsComputeFor(input) {
 if(typeof labtoolsLinkedEdit==='function' && labtoolsLinkedEdit(input.id))return;
 if(input.hasAttribute('oninput')){input.dispatchEvent(new Event('input',{bubbles:true}));return;}
 const functions={dp:'computeDispersion',eb:'computeEnergy',sp:'computeSatPower',pa:'computePumpAbs',sbs:'computeSBS',srs:'computeSRS',lkp:'doLookup',rat:'doRatio',eff:'doConvEff',ngm:'doNGamma'};
 const fn=functions[input.id.split('-')[0]];if(fn&&typeof window[fn]==='function')window[fn]();
 document.dispatchEvent(new Event('labtools-values'));
}
// Explicit inventory prevents absorption (the historical pa-alpha value "dBm"
// means dB/m), irradiance and pulse energies from acquiring power units.
// Each power carries its canonical base AND its menu profile. No conversion
// constant is removed: a value inherited in pW stays convertible, only the menu
// shrinks. fibre = level measured at a port (µW kept, −30 dBm = 1 µW);
// moyenne = average or pump power; crete = peak power, which starts in kW.
// The profile follows the magnitudes the engine really produces, measured on
// realistic fibres: the two nonlinear thresholds span 1e-3 W to 1e5 W (short
// large-mode-area fibre), so they need kW and never reach µW; the saturation
// power stays between 1e-4 W and 1e-1 W, which is the "fibre" range.
// The two converter fields are the exception: a converter measures nothing, so it
// takes the generic "conversion" menu — the same µW, mW, W, kW, dBm the native
// screen offers. Given a fibre level's menu they lost the kilowatt, and a value
// saved in kW no longer found its unit.
const LabtoolsPowerBases=Object.freeze({
 'cp-pin':{base:'mW',profile:'fibre'},'cp-pc':{base:'mW',profile:'fibre'},
 'cp-pt':{base:'mW',profile:'fibre'},'cp-p3':{base:'mW',profile:'fibre'},'pw-mW':{base:'mW',profile:'conversion'},
 'pw-W':{base:'W',profile:'conversion'},'sp-result':{base:'W',profile:'fibre'},
 'sbs-threshold':{base:'W',profile:'moyenne'},'srs-threshold':{base:'W',profile:'moyenne'},
 'pa-Pp':{base:'W',profile:'moyenne'},'pa-outpower':{base:'W',profile:'moyenne'},
 'pa-Psrc':{base:'W',profile:'moyenne'},'pa-residual':{base:'W',profile:'moyenne'},
 'pa-absorbed':{base:'W',profile:'moyenne'},'pa-sin':{base:'W',profile:'moyenne'},
 'pa-sout':{base:'W',profile:'moyenne'},
 'pl-pavg':{base:'W',profile:'moyenne'},
 'pl-ppk':{base:'W',profile:'crete'},
});
function labtoolsPreparePowerField(original,field,group,label,baseUnit) {
 const historicalSelect=group.querySelector('select'),suffix=group.querySelector('.input-unit,.unit');
 const initialUnit=historicalSelect?.selectedOptions[0]?.textContent.trim()||suffix?.textContent.trim()||baseUnit;
 const raw=labtoolsParseInput(original.value),initialScale=historicalSelect?Number(historicalSelect.value):Number(original.dataset.baseScale||1);
 let canonical=raw===null?null:raw*initialScale,validation='';
 if(canonical!==null&&(!Number.isFinite(canonical)||canonical<0||(raw!==0&&canonical===0))){canonical=null;validation='Puissance hors domaine.';}
 // Forward historical renderers still read their numeric unit selector. Its
 // value remains linear (W for these engines); only the new display menu uses dBm.
 if(historicalSelect){
  historicalSelect.value='1';historicalSelect.hidden=true;historicalSelect.style.display='none';historicalSelect.tabIndex=-1;
  historicalSelect.removeAttribute('onchange');
 }
 suffix?.remove();original.dataset.baseScale='1';
 const menu=LabtoolsPowerUnits.menuFor(LabtoolsPowerBases[original.id]?.profile);
 const select=document.createElement('select');select.id='unit-'+original.id;select.className='unit-menu';
 for(const option of menu)select.add(new Option(option.label,option.value));
 // The initial unit is validated against THIS field's menu, never against the
 // conversion table: a unit absent from the menu would leave the select with no
 // selected option.
 const offered=unit=>menu.some(option=>option.value===unit);
 // menu.defaultUnit, not menu[0]: since 22 November the menu is shown from the
 // largest unit down, so its first row is no longer the unit this field starts on.
 const fallback=offered(menu.defaultUnit)?menu.defaultUnit:menu[0].value;
 select.value=original.id==='sp-result'&&offered('mW')?'mW':offered(initialUnit)?initialUnit:offered(baseUnit)?baseUnit:fallback;
 if(menu.length===1)select.classList.add('fixed-unit');
 select.setAttribute('aria-label','Unité · '+(label?.textContent.trim()||original.id));group.append(select);
 const entry=document.createElement('input');entry.type='text';entry.inputMode='decimal';entry.id='entry-'+original.id;
 entry.autocomplete='off';entry.maxLength=100;entry.setAttribute('aria-label',label?.textContent.trim()||original.id);
 original.insertAdjacentElement('afterend',entry);original.hidden=true;original.style.display='none';original.tabIndex=-1;
 const descriptor=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
 const writeCanonical=value=>{canonical=value;descriptor.set.call(original,value===null?'':String(value));};
 const markValidity=()=>{entry.setAttribute('aria-invalid',String(!!validation));entry.title=validation;field.dataset.unitError=validation;};
 const memory=labtoolsDisplayMemory();
 const refresh=()=>{
  if(canonical===null){entry.value='';memory.render(null,null,null);}
  // The four figures a level in dBm is rounded to are DECIBELS: reading them back
  // as a power multiplies the loss by 2,3. The display stays short all the same,
  // because the exact power is remembered beside it and recall() gives it back.
  else try {
   const display=LabtoolsPowerUnits.format(LabtoolsPowerUnits.toDisplay(canonical,select.value,baseUnit));
   entry.value=memory.own(canonical,select.value)??display;validation='';
   memory.render(entry.value,canonical,select.value);
  }
  catch(error){entry.value='Hors plage';validation=error.message;memory.render(null,null,null);}
  markValidity();
 };
 Object.defineProperty(original,'value',{configurable:true,get(){return descriptor.get.call(original);},set(value){
  if(typeof labtoolsWritingEngine!=='undefined'&&labtoolsWritingEngine&&LabtoolsManaged.has(original.id))return;
  const number=labtoolsParseInput(String(value));
  validation=String(value).trim()!==''&&(number===null||number<0)?'Puissance positive ou nulle attendue.':'';
  writeCanonical(validation?null:number);refresh();
 }});
 const getBase=()=>canonical;
 const setBase=value=>{original.value=value===null?'':String(value);};
 entry.addEventListener('input',()=>{
  const remembered=memory.recall(entry.value,select.value),text=entry.value.trim();validation='';
  // The text is this field's own rendering, unchanged: the quantity it stands for
  // is kept whole. Nothing is parsed, so nothing is rounded.
  if(remembered!==undefined)writeCanonical(remembered);
  else {
   // Emptying the field is writing something else too: the rendering must be
   // forgotten here as well, or clearing then retyping the four figures on screen
   // would land back on the remembered text and hand the old quantity over.
   if(text==='')writeCanonical(null);
   else try {
    const number=LabtoolsPowerUnits.parse(text,select.value);
    writeCanonical(LabtoolsPowerUnits.fromDisplay(number,select.value,baseUnit));
   } catch(error){writeCanonical(null);validation=error.message;}
   memory.typed(entry.value,canonical,select.value);
  }
  markValidity();labtoolsComputeFor(original);
 });
 select.addEventListener('change',()=>{
  validation='';refresh();document.dispatchEvent(new Event('labtools-values'));
 });
 writeCanonical(canonical);refresh();
 LabtoolsFields.set(original.id,{original,entry,select,field,refresh,getBase,setBase,isPower:true,baseUnit,
  getDisplayText:()=>entry.value,validationMessage:()=>validation});
}
function labtoolsPrepareFields() {
 document.querySelectorAll('input[type=number]').forEach(original=>{
  if(!original.id)return;
  const field=original.closest('.field')||original.parentElement;
  const group=original.closest('.input-group,.input-row')||original.parentElement;
  field.classList.add('labtools-field');group.classList.add('quantity-field');
  let label=field.querySelector('label');
  if(label && LabtoolsLabels[original.id]){
   label.hidden=true;
   label=document.createElement('label');label.textContent=LabtoolsLabels[original.id];group.before(label);
  }
  if(label)label.htmlFor='entry-'+original.id;
  if(Object.hasOwn(LabtoolsPowerBases,original.id)){
   labtoolsPreparePowerField(original,field,group,label,LabtoolsPowerBases[original.id].base);return;
  }
  let select=group.querySelector('select');const existing=!!select;
  if(!select){
   const suffix=group.querySelector('.input-unit,.unit');
   select=document.createElement('select');
   // The three pump efficiencies read in per cent, like ℓouis's own figures (78 %, 39 %),
   // and keep the fraction as their engine value.
   const units=['pa-eta','pa-etal','pa-etas'].includes(original.id)?[['%',.01],['1',1]]:labtoolsUnitOptions(suffix?.textContent.trim()||'1');
   for(const [unit,factor]of units)select.add(new Option(unit,String(factor)));
   suffix?.remove();group.append(select);
  }
  labtoolsApplyDeclaredMenu(original,select,existing);
  labtoolsSortUnitMenu(select,original.id);
  if(select.options.length===1&&['—','1',''].includes(select.options[0].textContent.trim())){select.options[0].value='1';select.options[0].textContent='1';}
  if(original.id==='sp-result'&&!existing)select.value='0.001';
  // F_out and F_sat are built here on the engine's J/m²; they start on the J/cm² that
  // F_in is typed in, so that the three fluences of the balance read in one unit.
  // The divergence, an engine output in rad, starts on mrad (fourth 22 November series).
  const derivedStart={'eb-fout':'J/cm²','eb-fsat':'J/cm²','gb-div':'mrad'}[original.id];
  if(derivedStart&&!existing){
   const start=[...select.options].find(option=>option.textContent.trim()===derivedStart);
   if(start)select.value=start.value;
  }
  select.classList.add('unit-menu');select.setAttribute('aria-label','Unité · '+(label?.textContent.trim()||original.id));
  if(select.options.length===1)select.classList.add('fixed-unit');
  const entry=document.createElement('input');entry.type='text';entry.inputMode='decimal';entry.id='entry-'+original.id;
  entry.autocomplete='off';entry.maxLength=100;entry.setAttribute('aria-label',label?.textContent.trim()||original.id);
  original.insertAdjacentElement('afterend',entry);original.hidden=true;original.style.display='none';original.tabIndex=-1;
  const displayFactor=()=>existing?1:Number(select.value);
  function engineScale(){
   if(!existing)return Number(original.dataset.baseScale||1);
   if(original.id==='cv-energy')return LabtoolsSymbolScales['cv-energy'][select.value];
   if(original.id==='pa-alpha')return select.value==='dBm'?Math.log(10)/10:1;
   if(original.id==='sp-sigma')return select.value==='1e-4'?1:Number(select.value)*1e-4;
   return Number(select.value);
  }
  const descriptor=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  const representable=(value,source)=>Number.isFinite(value)&&(value!==0||source===0);
  let canonical=null,validation='';
  const memory=labtoolsDisplayMemory();
  function readEngineValue(raw) {
   descriptor.set.call(original,raw);
   const number=labtoolsParseInput(descriptor.get.call(original));
   const scaled=number===null?null:number*engineScale();
   canonical=number!==null&&representable(scaled,number)?scaled:null;
   validation=String(raw).trim()!==''&&canonical===null?'Valeur hors du domaine numérique.':'';
  }
  function refresh() {
   const engineValue=canonical===null?null:canonical/engineScale();
   const shown=engineValue===null?null:engineValue/displayFactor();
   const fits=engineValue!==null&&representable(engineValue,canonical)&&representable(shown,canonical);
   descriptor.set.call(original,fits?String(engineValue):'');
   if(canonical!==null)validation=fits?'':'Valeur hors plage pour cette unité.';
   // Four figures for a value the user did NOT type, which is what makes a result
   // readable; his own digits when he typed them, which are his. Either way the
   // exact quantity is remembered beside the text, so handing that text back
   // cannot round it: see labtoolsDisplayMemory.
   entry.value=fits?(memory.own(canonical,select.value)??labtoolsValueText(shown)):canonical===null?'':'Hors plage';
   memory.render(fits?entry.value:null,fits?canonical:null,select.value);
   entry.setAttribute('aria-invalid',String(!!validation));
  }
  readEngineValue(descriptor.get.call(original));
  Object.defineProperty(original,'value',{configurable:true,get(){return descriptor.get.call(original);},set(value){
   if(typeof labtoolsWritingEngine!=='undefined' && labtoolsWritingEngine && LabtoolsManaged.has(original.id))return;
   readEngineValue(value);refresh();
  }});
  const getBase=()=>canonical;
  const setBase=value=>{canonical=Number.isFinite(value)?value:null;validation='';refresh();};
  entry.addEventListener('input',()=>{
   const remembered=memory.recall(entry.value,select.value);
   // The text is this field's own rendering, unchanged: the quantity it stands
   // for is kept whole. Nothing is parsed, so nothing is rounded.
   if(remembered!==undefined)setBase(remembered);
   else {
    const number=labtoolsParseInput(entry.value);
    const engineValue=number===null?null:number*displayFactor();
    readEngineValue(number!==null&&representable(engineValue,number)?String(engineValue):'');
    if(entry.value.trim()!==''&&canonical===null)validation='Valeur hors du domaine numérique.';
    memory.typed(entry.value,canonical,select.value);
   }
   entry.setAttribute('aria-invalid',String(!!validation));
   labtoolsComputeFor(original);
  });
  if(typeof LabtoolsManaged!=='undefined' && LabtoolsManaged.has(original.id))select.removeAttribute('onchange');
  select.addEventListener('change',()=>{
   validation='';
   refresh();document.dispatchEvent(new Event('labtools-values'));
   if(!LabtoolsManaged.has(original.id) && !select.hasAttribute('onchange'))labtoolsComputeFor(original);
  },true);
  LabtoolsFields.set(original.id,{original,entry,select,field,refresh,getBase,setBase,validationMessage:()=>validation});refresh();
 });
}
function labtoolsClearFields(){
 const active=document.querySelector('.tab-panel.active')||document.body;
 for(const {original}of LabtoolsFields.values())if(active.contains(original))original.value='';
 const model=LabtoolsModels.get(active.id?.slice(6));if(model){model.given={};model.order=[];}
 if(active===document.body)for(const m of LabtoolsModels.values())if(m.anchor){m.given={};m.order=[];}
 active.querySelectorAll('[id^=res-],.result-box,[id$=-out],.linked-error').forEach(e=>{e.textContent='';e.classList.remove('show');});
 document.dispatchEvent(new Event('labtools-values'));
}
// labtoolsValueText is declared here once; power-units.js resolves it from this
// module when a Node consumer loads it alone.
if(typeof module!=='undefined'&&module.exports)module.exports={
 labtoolsValueText,labtoolsEditText,labtoolsParseInput,labtoolsUnitOptions,labtoolsUnitFactor,
 labtoolsApplyDeclaredMenu,labtoolsSortUnitMenu,LabtoolsUnitMenus,LabtoolsPowerBases,LabtoolsUnits,
};
