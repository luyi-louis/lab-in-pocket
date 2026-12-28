// Power display units only: scientific engines retain their W or mW canonical values.
// dBm = 10 log10(P / 1 mW); zero power is the extended-real value −∞ dBm.
const LabtoolsPowerUnits = (() => {
 const exponents=Object.freeze({pW:-12,nW:-9,'µW':-6,mW:-3,W:0,kW:3});
 // Menus only. Every exponent above stays convertible, so a value inherited in pW
 // and an Android Bundle saved before this change still restore. dBm stays offered
 // on every absolute power and comes last. µW is kept only on a level measured at a
 // port, where −30 dBm = 1 µW is the floor of a common power meter.
 // DECLARED ORDER IS THE ORDER OF PREFERENCE; SHOWN ORDER RUNS FROM THE LARGEST DOWN.
 // ℓouis's ticket of 22 November asks for both, and they are not one datum: the first
 // declared symbol is the unit a field starts on — µW for a level read at a port,
 // where −30 dBm = 1 µW is the floor of a common power meter — and sorting would
 // have moved every one of these profiles but « crete » onto another default.
 // dBm has no magnitude to sort by and stays last, where it was already declared.
 const menu=symbols=>{
  const linear=symbols.filter(symbol=>symbol!=='dBm')
   .map(symbol=>({symbol,exponent:exponents[symbol]}))
   .sort((a,b)=>b.exponent-a.exponent).map(entry=>entry.symbol);
  const shown=[...linear,...symbols.filter(symbol=>symbol==='dBm')];
  const options=shown.map(value=>Object.freeze({label:value,value}));
  // The default travels WITH the menu rather than being read off its first row.
  return Object.freeze(Object.assign(options,{defaultUnit:symbols[0]}));
 };
 const profiles=Object.freeze({
  fibre:menu(['µW','mW','W','dBm']),
  moyenne:menu(['mW','W','kW','dBm']),
  crete:menu(['kW','W','mW','dBm']),
  // A converter is GENERIC: it converts whatever is brought to it, so its menu is
  // the whole linear span the application uses plus dBm, not the four units of a
  // level measured at a fibre port. kW belongs here — the native converter offers
  // it, a bench routinely carries kilowatts, and a value saved in kW before this
  // menu existed must find its unit again. This is the one profile with five
  // entries, and the only reason it may exceed four.
  conversion:menu(['µW','mW','W','kW','dBm']),
 });
 const units=profiles.moyenne;
 const menuFor=profile=>profiles[profile]??units;
 const isUnit=unit=>Object.hasOwn(exponents,unit)||unit==='dBm';
 const exponent=unit=>{if(!Object.hasOwn(exponents,unit))throw RangeError('Unité linéaire de puissance attendue.');return exponents[unit];};
 function parse(raw,unit) {
  const text=String(raw).trim().replaceAll('−','-').replace(',','.');
  if(text==='')return null;
  if(unit==='dBm'&&/^-(?:∞|infinity)$/i.test(text))return -Infinity;
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text))throw RangeError('Nombre attendu.');
  const value=Number(text);
  if(!Number.isFinite(value))throw RangeError('Valeur trop grande pour être représentée.');
  if(value===0&&/[1-9]/.test(text.split(/e/i)[0]))throw RangeError('Valeur trop faible pour être représentée.');
  return value;
 }
 function representable(value,nonzero) {
  if(!Number.isFinite(value))throw RangeError('Puissance trop grande pour cette unité.');
  if(nonzero&&value===0)throw RangeError('Puissance trop faible pour cette unité.');
  return value;
 }
 function fromDisplay(value,unit,baseUnit='W') {
  const base=exponent(baseUnit);
  if(unit==='dBm') {
   if(value===-Infinity)return 0;
   if(!Number.isFinite(value))throw RangeError('Niveau dBm fini ou −∞ attendu.');
   return representable(10**(value/10-3-base),true);
  }
  if(!Number.isFinite(value)||value<0)throw RangeError('Puissance positive ou nulle attendue.');
  return representable(value*10**(exponent(unit)-base),value!==0);
 }
 function toDisplay(canonical,unit,baseUnit='W') {
  const base=exponent(baseUnit);
  if(!Number.isFinite(canonical)||canonical<0)throw RangeError('Puissance positive ou nulle attendue.');
  if(unit==='dBm')return canonical===0?-Infinity:10*(Math.log10(canonical)+base+3);
  return representable(canonical*10**(base-exponent(unit)),canonical!==0);
 }
 // The two renderers live outside this module: labtoolsValueText (field-adapters.js)
 // owns every text written into an input. The page injects both files; a Node
 // consumer that requires this module alone resolves the sibling module.
 const valueText=(value,sigFigs)=>{
  const render=typeof labtoolsValueText==='function'?labtoolsValueText
   :typeof require==='function'?require('./field-adapters.js').labtoolsValueText:null;
  if(typeof render!=='function')throw RangeError('Rendu numérique indisponible.');
  return render(value,{sigFigs});
 };
 function format(value,precision=4) {
  if(value===-Infinity)return '−∞';
  if(!Number.isFinite(value))return '…';
  return valueText(value,precision);
 }
 function readout(canonical,unit,baseUnit='W',precision=4) {
  if(canonical===null||canonical===undefined)return {text:'…',error:''};
  try{return {text:format(toDisplay(canonical,unit,baseUnit),precision),error:''};}
  catch(error){return {text:'Hors plage',error:error.message};}
 }
 /** The unit a field of this profile starts on, which its menu order never carries. */
 const defaultFor=profile=>menuFor(profile).defaultUnit;
 return Object.freeze({units,profiles,menuFor,defaultFor,isUnit,parse,fromDisplay,toDisplay,format,readout});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=LabtoolsPowerUnits;
