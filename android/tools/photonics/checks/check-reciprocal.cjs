// Verify inverse equations, edited-value priority, degeneracies and independent physical references.
// Test fixtures are development-only; this file is never packaged in the APK.
const assert=require('node:assert/strict');
const Engine=require('../../../../engines/javascript');
const R=Engine.relations;
const models=Engine.createModels({pulseShape:'gauss',beamProfile:'gauss'});
let checks=0;
function near(actual,expected,name){assert(Number.isFinite(actual),name+' finite');assert(Math.abs(actual-expected)<=1e-8*Math.max(Math.abs(expected),1e-300),name+': '+actual+' != '+expected);checks++;}
function model(id){return models.get(id);}
function relation(id,index=0){return model(id).relations[index];}
function allDirections(id,index,values){const r=relation(id,index);for(const target of r.keys)near(r.solve(target,values),values[target],id+' solves '+target);}
allDirections('proptime',0,{'pt-L':299.792458,'pt-n':1.5,'pt-t':1.5e-6});
allDirections('lens',0,{'ln-f':.05,'ln-s':.075,'ln-image':.15});
allDirections('pulsedmg',0,{'pl-f':100000,'pl-pavg':1,'pl-E':.00001});
allDirections('power',0,{'pw-mW':.1,'pw-dBm':-10});
allDirections('power',1,{'pw-mW':2500,'pw-W':2.5});
allDirections('loss',0,{'ls-T':10,'ls-dB':10});
allDirections('converter',0,{'cv-lam':299.792458,'cv-freq':1e15});
allDirections('converter',1,{'cv-freq':1e15,'cv-energy':6.62607015e-19});
allDirections('snell',0,{'sn-n1':1,'sn-n2':2,'sn-theta':90,'sn-out':30});
allDirections('gbeam',0,{'gb-w0':1000,'gb-lam':1000,'gb-m2':1,'gb-n':1,'gb-zr':3.141592653589793});
allDirections('fibre',0,{'fb-a':5,'fb-na':.1,'fb-lam':1000,'fb-v':3.141592653589793});
// The pump, split since the second 22 November series into the stages ℓouis named:
// source → injection loss → launched → absorbed / residual → converted signal.
allDirections('pumpabs',0,{'pa-Pp':10,'pa-L':1,'pa-alpha':.6931471805599453,'pa-absorbed':5});
allDirections('pumpabs',1,{'pa-Pp':10,'pa-absorbed':5,'pa-residual':5});
allDirections('pumpabs',2,{'pa-absorbed':5,'pa-eta':.78,'pa-outpower':3.9});
allDirections('pumpabs',3,{'pa-Pp':10,'pa-etal':.39,'pa-outpower':3.9});
allDirections('pumpabs',4,{'pa-Psrc':12,'pa-etas':.325,'pa-outpower':3.9});
allDirections('pumpabs',5,{'pa-Psrc':20,'pa-inj':3.010299956639812,'pa-Pp':10});
allDirections('pumpabs',6,{'pa-sin':.1,'pa-outpower':3.9,'pa-sout':4});
{
 // ℓouis's own example, end to end and in his order: 10 W launched, 5 W not absorbed,
 // 0,1 W of input signal, 4 W out → 78 % on the absorbed pump, 39 % on the launched one.
 // No length and no α: the residual pump alone must reach the absorbed pump.
 const m=model('pumpabs'),given={...m.defaults,'pa-Pp':10,'pa-residual':5,'pa-sin':.1,'pa-sout':4};
 const order=[...Object.keys(m.defaults),'pa-Pp','pa-residual','pa-sin','pa-sout'];
 let state=R.solve(given,order,m.relations,'pa-sout');
 near(state.values['pa-absorbed'],5,'ℓouis: absorbed pump from the residual');
 near(state.values['pa-outpower'],3.9,'ℓouis: the input signal is subtracted');
 near(state.values['pa-eta'],.78,'ℓouis: 78 % on the absorbed pump');
 near(state.values['pa-etal'],.39,'ℓouis: 39 % on the launched pump');
 // The injection loss defaults to 0 dB, so the source pump is the launched one until it
 // is given; a 12 W source then moves only the third efficiency.
 near(state.values['pa-etas'],.39,'No injection loss: source and launched agree');
 state=R.solve({...state.given,'pa-Psrc':12},[...order,'pa-Psrc'],m.relations,'pa-Psrc');
 near(state.values['pa-etas'],.325,'ℓouis: 3,9 W over a 12 W source');
 near(state.values['pa-inj'],10*Math.log10(1.2),'Injection loss recovered from the two pumps');
 near(state.values['pa-eta'],.78,'The source never moves the absorbed-pump efficiency');
 // An ASE source has no input signal: zero is a value, never a refusal.
 state=R.solve({...m.defaults,'pa-Pp':10,'pa-residual':5,'pa-sin':0,'pa-sout':2},
  [...Object.keys(m.defaults),'pa-Pp','pa-residual','pa-sin','pa-sout'],m.relations,'pa-sout');
 near(state.values['pa-eta'],.4,'ASE: no input signal to subtract');
 assert.throws(()=>relation('pumpabs',6).solve('pa-outpower',{'pa-sin':1,'pa-sout':.5}),/aucun gain/);checks++;
 assert.throws(()=>relation('pumpabs',5).solve('pa-inj',{'pa-Psrc':1,'pa-Pp':2}),/source/);checks++;
 // The public solve reaches the converted signal through the absorbed pump, as before.
 near(Engine.solve('pumpabs','pa-outpower',{'pa-Pp':70,'pa-alpha':7.7*Math.log(10)/10,'pa-L':3,'pa-eta':.42}),29.25600502710578,'Public solve through an intermediate');
}
allDirections('coupler',0,{'cp-ratio':50,'cp-exc':.2,'cp-ilc':3.210299956639812});
allDirections('coupler',2,{'cp-pin':10,'cp-ilc':3.010299956639812,'cp-pc':5});
near(relation('dispersion',0).solve('dp-beta2',{'dp-lam':1550e-9,'dp-D':17e-6}),-2.16826193914149e-26,'Dispersion SI');
near(relation('dispersion',1).solve('dp-out',{'dp-tau0':2,'dp-L':1,'dp-beta2':0}),2,'No dispersion preserves duration');
// A pulse duration at the output can correspond to two input durations and both GVD signs.
assert.throws(()=>relation('dispersion',1).solve('dp-beta2',{'dp-tau0':1e-12,'dp-L':10,'dp-out':2e-12}),/Plusieurs solutions/);checks++;
assert.throws(()=>relation('snell').solve('sn-out',{'sn-n1':1.5,'sn-n2':1,'sn-theta':60}),/Réflexion totale/);checks++;
assert.throws(()=>relation('lens').solve('ln-image',{'ln-f':.05,'ln-s':.05}),/domaine/);checks++;
assert.throws(()=>R.inverse(x=>x*x,4,[-10,10]),/Plusieurs solutions/);checks++;
near(R.inverse(x=>x*x,4),2,'Positive domain makes branch explicit');
assert.throws(()=>R.inverse(()=>1,1),/Plusieurs solutions/);checks++;
assert.throws(()=>R.inverse(x=>1/x,0,[-10,10]),/Aucune solution/);checks++;
// Changing a computed output must release an old input, not silently keep stale forward results.
let m=model('coupler'),given={...m.defaults,'cp-pin':10},order=[...Object.keys(m.defaults),'cp-pin'];
let result=R.solve(given,order,m.relations,'cp-pin');near(result.values['cp-pc'],5,'Coupler forward');near(result.values['cp-pt'],5,'Coupler forward through');
given={...result.given,'cp-pc':2};order.push('cp-pc');result=R.solve(given,order,m.relations,'cp-pc');
near(result.values['cp-pin'],10,'Keep edited input');near(result.values['cp-pc'],2,'Keep edited output');near(result.values['cp-ratio'],20,'Recover ratio');near(result.values['cp-pt'],8,'Update other port');
m=model('proptime');result=R.solve({'pt-L':299.792458,'pt-t':2e-6,'pt-n':1.468},['pt-n','pt-L','pt-t'],m.relations,'pt-t');near(result.values['pt-n'],2,'Input and output recover group index');
result=R.solve({'pt-n':1.468},['pt-n','pt-L'],m.relations,'pt-L');assert(!('pt-t' in result.values));checks++;
console.log('PASSED',checks,'reciprocal equation checks');
// Imported curve inversions use every segment, including narrow extrema and plateaus.
const curveInverse=Engine.curveInverse;
near(curveInverse([[1000,1,2],[1100,3,4]],1,2),1050,'Linear absorption inverse');
near(curveInverse([[1000,1,2],[1100,3,4]],2,3),1050,'Linear emission inverse');
assert.throws(()=>curveInverse([[1000,1,1],[1001,3,1],[1002,1,1]],1,2),/Plusieurs/);checks++;
assert.throws(()=>curveInverse([[1000,1,1],[1100,1,2]],1,1),/Plusieurs/);checks++;
assert.throws(()=>curveInverse([[1000,1,1],[1100,3,2]],1,4),/Aucune/);checks++;
near(curveInverse([[1000,1,2],[1100,3,4]],2,3/1050,true),1050,'Emission per wavelength inverse');
// Scaling checks exercise the remaining adapted models independently of presentation units.
const sat=relation('satpower');
const s={'sp-lam':1e-6,'sp-sigma':1e-24,'sp-tau':1e-3,'sp-mfd':1e-5,'sp-gamma':1};
const base=sat.solve('sp-result',s);
near(sat.solve('sp-result',{...s,'sp-mfd':2e-5}),4*base,'Saturation scales with mode area');
near(sat.solve('sp-result',{...s,'sp-tau':2e-3}),base/2,'Saturation inverse lifetime');
allDirections('satpower',0,{...s,'sp-result':base});
const g={'eb-g0':.1,'eb-l':.1,'eb-gain':Math.E};allDirections('energy',1,g);
allDirections('energy',4,{'eb-eout':.002,'eb-Epump':.01,'eb-eff':20});
allDirections('linewidth',0,{'lw-lam0':1e-6,'lw-dlam':1e-9,'lw-dnu':299792458000});
allDirections('linewidth',1,{'lw-dnu':299792458,'lw-coherence':1});
allDirections('linewidth',2,{'lw-dnu':1e9,'lw-time':1e-9});
near(relation('sbs',0).solve('sbs-leff',{'sbs-L':10,'sbs-alpha':0}),10,'Zero attenuation effective length');
const raman=relation('srs',1),rv={'srs-mfd':10,'srs-gR':1e-13,'srs-leff':10};
const rp=raman.solve('srs-threshold',rv);near(rp,1256.6370614359173,'Raman threshold reference');
allDirections('srs',1,{...rv,'srs-threshold':rp});
const brill=relation('sbs',1),bv={'sbs-mfd':10,'sbs-gB':5e-11,'sbs-leff':10,'sbs-dnus':0,'sbs-dnuB':50e6};
const bp=brill.solve('sbs-threshold',bv);near(bp,3.2986722862692828,'Brillouin threshold reference');
near(brill.solve('sbs-threshold',{...bv,'sbs-dnus':50e6}),bp*2,'Brillouin bandwidth correction');
// THE LENGTH ANSWERS, NOT THE ATTENUATION — fourth 22 November series, « Seuil Brillouin » :
// « vérifier que les calculs fonctionnent dans les deux sens ». Both thresholds open on a
// generic α of 0,2 dB/km, the OLDEST quantity of the screen; L then the threshold given,
// the solver used to recompute that oldest quantity — α — and answered a 131,7 dB/km fibre
// instead of the length. relations.js now honours lastTargets: α and the gains are given
// back only when nothing else can answer. Mesure : sandbox-disposable/2026-11-22_sbs-sequences.cjs.
for(const [id,threshold,length,leff] of [['sbs',1,33.01181,32.98673],['srs',1,18770.569,12566.371]]){
 const m=model(id),k=key=>id+'-'+key;
 let order=Object.keys(m.defaults),given={...m.defaults};
 let state=R.solve(given,order,m.relations,null);
 for(const [key,value] of [['mfd',10],['L',1000],['threshold',threshold]]){
  given={...state.given,[k(key)]:value};order=[...order.filter(x=>x!==k(key)),k(key)];
  state=R.solve(given,order,m.relations,k(key));
 }
 assert.equal(state.given[k('alpha')],m.defaults[k('alpha')],id+': the attenuation stays the one given');checks++;
 assert(!Object.hasOwn(state.given,k('L')),id+': the length is the answer');checks++;
 assert(Math.abs(state.values[k('L')]-length)/length<1e-5,id+': L = '+state.values[k('L')]+' != '+length);checks++;
 assert(Math.abs(state.values[k('leff')]-leff)/leff<1e-5,id+': L_eff = '+state.values[k('leff')]+' != '+leff);checks++;
 // ℓouis's own sequence: 1 m, then 3 dB/km — L_eff is computed at once, every time.
 state=R.solve(m.defaults,Object.keys(m.defaults),m.relations,null);
 for(const [key,value] of [['L',1],['alpha',3]]){
  given={...state.given,[k(key)]:value};order=[...Object.keys(m.defaults).filter(x=>x!==k(key)),k(key)];
  state=R.solve(given,order,m.relations,k(key));
  assert(Number.isFinite(state.values[k('leff')]),id+': L_eff computed after '+key);checks++;
 }
 near(state.values[k('leff')],(1-Math.exp(-3e-3*Math.log(10)/10))/(3e-3*Math.log(10)/10),id+': L_eff of 1 m at 3 dB/km');
}
console.log('TOTAL',checks,'reciprocal and imported-curve checks');
near(curveInverse([[1000,1e-20,1],[1100,3e-20,2]],1,2e-20),1050,'Small curve values retain a unique inverse');
console.log('FINAL',checks,'reciprocal checks');
