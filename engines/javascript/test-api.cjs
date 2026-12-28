// Public API acceptance: no document/window, no app shell, no proprietary fixtures.
const assert=require('node:assert/strict');
const engine=require('./');
assert.equal(engine.version,require('./package.json').version);
const near=(a,b)=>assert(Math.abs(a-b)<=1e-9*Math.max(Math.abs(b),1e-300),`${a} != ${b}`);
assert.equal(typeof globalThis.document,'undefined');
assert.equal(typeof globalThis.window,'undefined');
near(engine.solve('power','pw-dBm',{'pw-mW':10}),10);
near(engine.solve('proptime','pt-n',{'pt-L':299.792458,'pt-t':1.5e-6}),1.5);
near(engine.solve('lens','ln-f',{'ln-s':.075,'ln-image':.15},{lensMode:'ray'}),.05);
const held=Object.freeze({given:Object.freeze({'cp-pin':10,'cp-ratio':50,'cp-exc':0,'cp-ext':0}),order:Object.freeze(['cp-ratio','cp-exc','cp-ext','cp-pin']),source:'cp-pin'});
const result=engine.propagate('coupler',held);
near(result.values['cp-pc'],5);near(result.values['cp-pt'],5);
assert.equal(Object.keys(held.given).length,4);
const pulse={'pl-ppk':1,'pl-tau':1e-9};
near(engine.solve('pulsedmg','pl-E',pulse,{pulseShape:'rect'}),1e-9);
near(engine.solve('pulsedmg','pl-E',pulse,{pulseShape:'gauss'}),1.0644670194312262e-9);
const curves={unit:'rel.',data:[[1000,1,2],[1100,3,4]]};
near(engine.solve('cross-lookup','lkp-wl',{'lkp-abs':2},{curves}),1050);
near(engine.solve('cross-lookup','lkp-em',{'lkp-wl':1050},{curves}),3);
assert.throws(()=>engine.solve('cross-lookup','lkp-em',{'lkp-wl':1200},{curves}),/Hors/);
assert.throws(()=>engine.solve('cross-lookup','lkp-wl',{'lkp-abs':2},{curves:{unit:'rel.',data:[[1000,1,2],[1050,3,3],[1100,1,4]]}}),/Plusieurs/);
assert.throws(()=>engine.solve('cross-lookup','lkp-em',{'lkp-wl':1050},{curves:{unit:'rel.',data:[[1000,1,2],[1000,3,4]]}}),/invalide/);
assert.throws(()=>engine.solve('missing','x',{}),/inconnu/);
assert.throws(()=>engine.solve('proptime','pt-t',{}),/insuffisantes/);
const models=engine.createModels(),other=engine.createModels();models.get('proptime').defaults['pt-n']=4;
assert.equal(other.get('proptime').defaults['pt-n'],1.468);
// Requested reference cases use exact SI units, outside production defaults.
near(engine.solve('dispersion','dp-D',{'dp-lam':1550e-9,'dp-beta2':-20e-27}),15.6807622668791e-6);
near(engine.solve('dispersion','dp-beta2',{'dp-lam':1550e-9,'dp-D':15.6807622668791e-6}),-20e-27);
let dispersion=engine.propagate('dispersion',{given:{'dp-lam':1550e-9,'dp-D':17e-6,'dp-beta2':-20e-27},order:['dp-lam','dp-D','dp-beta2'],source:'dp-beta2'});
near(dispersion.values['dp-lam'],1550e-9);
near(dispersion.values['dp-D'],15.6807622668791e-6);
assert(!Object.hasOwn(dispersion.given,'dp-D'));
dispersion=engine.propagate('dispersion',{given:{...dispersion.given,'dp-lam':1064e-9},order:['dp-D','dp-beta2','dp-lam'],source:'dp-lam'});
near(dispersion.values['dp-beta2'],-20e-27);
near(dispersion.values['dp-D'],2*Math.PI*299792458*20e-27/(1064e-9)**2);
dispersion=engine.propagate('dispersion',{given:{...dispersion.given,'dp-D':0},order:['dp-beta2','dp-lam','dp-D'],source:'dp-D'});
near(dispersion.values['dp-beta2'],0);
const example=engine.propagate('pulsedmg',{given:{'pl-ppk':25000,'pl-tau':1e-9,'pl-f':250e3},order:['pl-ppk','pl-tau','pl-f'],source:'pl-f'},{pulseShape:'gauss'});
near(example.values['pl-E'],26.61167548578066e-6);
near(example.values['pl-pavg'],6.652918871445165);
const pump=engine.derivedResults('pumpabs',{'pa-Pp':70,'pa-alpha':7.7*Math.log(10)/10,'pa-L':3});
near(pump['pa-totalabs'],23.1);
near(pump['pa-residual'],.342845173557669);
near(pump['pa-absorbed'],69.65715482644233);
near(pump['pa-fraction'],99.5102211806319);
near(engine.solve('pumpabs','pa-outpower',{'pa-Pp':70,'pa-alpha':7.7*Math.log(10)/10,'pa-L':3,'pa-eta':.42}),29.25600502710578);
assert.deepEqual(engine.derivedResults('satpower',{}),{});
const saturation=engine.derivedResults('satpower',{'sp-lam':1e-6,'sp-mfd':1e-5,'sp-sigma':1e-24,'sp-tau':1e-3});
near(saturation['sp-area'],25*Math.PI);
near(saturation['sp-photon'],1.9878e-19);
near(saturation['sp-fluence'],19.878);
near(saturation['sp-intensity'],19878);
near(engine.derivedResults('dispersion',{'dp-D':17e-6,'dp-L':1000,'dp-dlam':1e-9})['dp-spectral'],17e-12);
// Editing fields one by one retains explicit inputs and recomputes only outputs.
let state={given:{'sp-gamma':1},order:['sp-gamma']};
for(const [key,value]of Object.entries({'sp-lam':1530e-9,'sp-sigma':5.5e-25,'sp-tau':.01,'sp-mfd':6.5e-6,'sp-gamma':.82})) {
 state.order=state.order.filter(k=>k!==key).concat(key);
 const solved=engine.propagate('satpower',{given:{...state.given,[key]:value},order:state.order,source:key});
 assert.deepEqual(solved.errors,[]);state.given=solved.given;
 near(solved.values[key],value);
 if(key==='sp-gamma')near(solved.values['sp-result'],6.626e-34*3e8/(1530e-9)*Math.PI*(6.5e-6/2)**2/(5.5e-25*.01*.82));
}
// The centre is held when switching between the two widths.
const centre=1550e-9;
const width=engine.solve('linewidth','lw-dnu',{'lw-lam0':centre,'lw-dlam':1e-9});
near(width,124783541311.13425);
let spectrum=engine.propagate('linewidth',{given:{'lw-lam0':centre,'lw-dlam':1e-9,'lw-dnu':width/2},order:['lw-lam0','lw-dlam','lw-dnu'],source:'lw-dnu'});
near(spectrum.values['lw-lam0'],centre);near(spectrum.values['lw-dlam'],.5e-9);
spectrum=engine.propagate('linewidth',{given:{...spectrum.given,'lw-dlam':2e-9},order:['lw-lam0','lw-dnu','lw-dlam'],source:'lw-dlam'});
near(spectrum.values['lw-lam0'],centre);near(spectrum.values['lw-dnu'],2*width);
for(const [s,expectedImage,magnification] of [[.1,.1,-1],[.025,-.05,2],[-.1,1/30,1/3]]){
 const conjugates={'ln-s':s,'ln-f':.05};
 const image=engine.solve('lens','ln-image',conjugates);near(image,expectedImage);
 near(engine.derivedResults('lens',{...conjugates,'ln-image':image})['ln-magnification'],magnification);
}
assert.throws(()=>engine.solve('lens','ln-image',{'ln-f':0,'ln-s':.1}));
for(const [millimetres,metres] of [[350,.35],[175,.175],[-350,-.35],[-175,-.175]]){
 const focal=millimetres*1e-3;
 assert.notEqual(focal,metres);
 assert(engine.lensAtFocus(focal,metres));
 assert(engine.lensAtFocus(metres,focal));
 const order=['ln-f','ln-s'];
 let state=engine.propagate('lens',{given:{'ln-f':focal,'ln-s':metres},order,source:'ln-s'});
 assert.equal(state.values['ln-image'],undefined);
 assert.deepEqual(state.errors.map(e=>e.target),['ln-image']);
 assert.throws(()=>engine.solve('lens','ln-image',state.given),/domaine/);
 for(const direction of [-1,1]){
  const distance=focal+direction*16*Number.EPSILON*Math.abs(focal);
  assert(!engine.lensAtFocus(focal,distance));
  state=engine.propagate('lens',{given:{...state.given,'ln-s':distance},order,source:'ln-s'});
  assert.deepEqual(state.errors,[]);
  const image=state.values['ln-image'];
  near(image,focal*distance/(distance-focal));assert.equal(Math.sign(image),direction);
 }
}
for(const value of [0,null,undefined,Infinity,NaN])assert(!engine.lensAtFocus(value,value));
// Parse decimal entries independently as the mm/cm/m selectors do.
const decimalDistances=[10.13*1e-3,1.013*1e-2,.01013];
assert(Math.abs(decimalDistances[0]-decimalDistances[1])>Number.EPSILON*decimalDistances[0]);
for(const sign of [-1,1])for(const first of decimalDistances)for(const second of decimalDistances){
 const f=sign*first,s=sign*second;
 for(const [target,pair] of [
  ['ln-image',{'ln-f':f,'ln-s':s}],
  ['ln-s',{'ln-f':f,'ln-image':s}],
  ['ln-f',{'ln-s':f,'ln-image':-s}],
 ]){
  assert.throws(()=>engine.solve('lens',target,pair),/infini/);
  for(const shift of [-16*Number.EPSILON,16*Number.EPSILON,-1e-5,1e-5]){
   const [a,b]=Object.keys(pair),adjusted=pair[b]*(1+shift);
   const input={...pair,[b]:adjusted};
   const exact=pair[a]*adjusted/(adjusted+(target==='ln-f'?pair[a]:-pair[a]));
   near(engine.solve('lens',target,input),exact);
  }
 }
}
assert(!engine.lensAtFocus(.01013,-.01013));
for(const [f,image] of [[.05,1e6],[10e-6,100],[-.05,1e6],[.05,-1e6],[.05,1e16]]){
 const held={'ln-f':f,'ln-image':image};
 const inverse=engine.propagate('lens',{given:held,order:Object.keys(held),source:'ln-image'});
 assert.deepEqual(inverse.errors,[]);assert.deepEqual(inverse.given,held);
 const s=inverse.values['ln-s'];
 assert(Math.abs(s-f/(1-f/image))<=2*Number.EPSILON*Math.abs(s));
 const solvedF=engine.solve('lens','ln-f',{'ln-s':s,'ln-image':image});
 assert(Math.abs(solvedF-f)<=2*Number.EPSILON*Math.abs(f));
 assert(!engine.lensAtFocus(f,s,image));
 near(engine.derivedResults('lens',inverse.values)['ln-magnification'],-image/s);
 if(image===1e16){assert.equal(s,f);assert(engine.lensAtFocus(f,s));}
}
near(engine.solve('lens','ln-waist',{'ln-gf':.05,'ln-lam':1000,'ln-m2':1,'ln-wL':1},{lensMode:'focus'}),50/Math.PI);
near(engine.solve('lens','ln-diameter',{'ln-gf':.05,'ln-lam':1000,'ln-m2':1,'ln-mfd':10},{lensMode:'collim'}),20/Math.PI);
const zeroDispersion=engine.propagate('dispersion',{given:{'dp-lam':1550e-9,'dp-D':0,'dp-tau0':1e-12,'dp-L':10},order:['dp-lam','dp-D','dp-tau0','dp-L'],source:'dp-D'});
near(zeroDispersion.values['dp-out'],1e-12);near(zeroDispersion.values['dp-gdd'],0);
const erased=engine.propagate('dispersion',{given:{'dp-lam':1550e-9},order:['dp-lam','dp-D','dp-beta2'],source:'dp-beta2'});
assert(!Object.hasOwn(erased.values,'dp-D'));assert(!Object.hasOwn(erased.values,'dp-beta2'));
assert(!Object.hasOwn(erased.values,'dp-out'));
assert.throws(()=>engine.solve('dispersion','dp-lam',{'dp-D':0,'dp-beta2':0}),/Plusieurs/);
assert.throws(()=>engine.solve('dispersion','dp-beta2',{'dp-tau0':1e-12,'dp-L':10,'dp-out':2e-12}),/Plusieurs/);
for(const sign of [-1,1]){
 const input=5e-12,output=input*(1+sign*16*Number.EPSILON);
 assert.equal(engine.dispersionDurationsValid(input,output),sign>0);
 assert.equal(Object.hasOwn(engine.derivedResults('dispersion',{'dp-tau0':input,'dp-out':output}),'dp-factor'),sign>0);
}
assert(engine.dispersionDurationsValid(1.013*1e-12,.001013*1e-9));
assert(!engine.dispersionDurationsValid(5e-12,1e-12));
// Recover through the same sequence of held/derived values as the field editor.
const pulseState=(given,source)=>engine.propagate('dispersion',{given,order:Object.keys(given),source});
function consistentPulse(state){
 assert.deepEqual(state.errors,[]);
 const v=state.values,b=v['dp-beta2'],length=v['dp-L'],delay=v['dp-gdd'];
 if([b,v['dp-D'],v['dp-lam']].every(Number.isFinite))near(b,-v['dp-D']*v['dp-lam']**2/(2*Math.PI*299792458));
 if([b,length,delay].every(Number.isFinite))near(delay,b*length);
 if([v['dp-tau0'],v['dp-out'],delay].every(Number.isFinite))
  near(v['dp-out'],Math.hypot(v['dp-tau0'],4*Math.log(2)*delay/v['dp-tau0']));
 if([v['dp-tau0'],v['dp-out']].every(Number.isFinite))assert(engine.dispersionProfileValid(v));
 return v;
}
for(const d of [-17e-6,17e-6]){
 // The page's initial order: the plot's generic inputs, then the material constants.
 const held={'dp-L':1000,'dp-tau0':5e-12,'dp-lam':1550e-9,'dp-D':d};
 const initial=pulseState(held),original=consistentPulse(initial)['dp-out'];
 near(original,13.021600523611774e-12);
 let state=pulseState({...initial.given,'dp-out':1e-12},'dp-out');
 assert.equal(state.values['dp-out'],1e-12);
 assert(state.errors.length>0&&state.errors.every(e=>!Object.hasOwn(state.values,e.target)));
 for(const [duration,expectedLength] of [[15e-12,1176.2179515551381],[original,1000],[5e-12,0],[15e-12,1176.2179515551381]]){
  state=pulseState({...state.given,'dp-out':duration},'dp-out');
  const v=consistentPulse(state);
  assert.equal(v['dp-tau0'],held['dp-tau0']);assert.equal(v['dp-out'],duration);
  near(v['dp-L'],expectedLength);assert.equal(v['dp-D'],d);
  assert(!Object.hasOwn(state.given,'dp-L'));
  near(engine.solve('dispersion','dp-L',{'dp-lam':held['dp-lam'],'dp-D':d,'dp-tau0':v['dp-tau0'],'dp-out':duration}),expectedLength);
 }
 const signed=consistentPulse(pulseState({'dp-beta2':initial.values['dp-beta2'],'dp-L':1000,'dp-tau0':5e-12,'dp-out':15e-12},'dp-out'));
 near(signed['dp-L'],1176.2179515551381);
}
for(const coefficient of [{'dp-D':0},{'dp-beta2':0},{'dp-lam':1550e-9,'dp-D':0}]){
 const stationary=consistentPulse(pulseState({...coefficient,'dp-tau0':5e-12}));
 assert.equal(stationary['dp-out'],5e-12);assert.equal(stationary['dp-gdd'],0);
 assert(!Object.hasOwn(stationary,'dp-L'));
 assert.equal(engine.solve('dispersion','dp-out',{...coefficient,'dp-tau0':5e-12}),5e-12);
}
const freeLength=consistentPulse(pulseState({'dp-D':0,'dp-tau0':5e-12,'dp-out':5e-12}));
assert(!Object.hasOwn(freeLength,'dp-L'));
assert.throws(()=>engine.solve('dispersion','dp-L',{'dp-beta2':0,'dp-tau0':5e-12,'dp-out':5e-12}),/longueur est libre/);
const freeSign=pulseState({'dp-L':1000,'dp-tau0':5e-12,'dp-out':15e-12});
assert(!Object.hasOwn(freeSign.values,'dp-beta2'));assert(!Object.hasOwn(freeSign.values,'dp-gdd'));
assert(freeSign.errors.some(e=>/signe/.test(e.message)));
const knownGdd=12e-24/(4*Math.LN2),knownFiber={'dp-L':1000,'dp-beta2':knownGdd/1000};
for(const width of [3e-12,4e-12])near(engine.solve('dispersion','dp-out',{...knownFiber,'dp-tau0':width}),5e-12);
const ambiguousWidth=pulseState({...knownFiber,'dp-out':5e-12});
assert(!Object.hasOwn(ambiguousWidth.values,'dp-tau0'));assert(ambiguousWidth.errors.some(e=>e.target==='dp-tau0'&&/Deux durées/.test(e.message)));
const minimum=Math.sqrt(24)*1e-12;
near(engine.solve('dispersion','dp-tau0',{'dp-gdd':knownGdd,'dp-out':minimum}),Math.sqrt(12)*1e-12);
assert.throws(()=>engine.solve('dispersion','dp-tau0',{'dp-gdd':knownGdd,'dp-out':4e-12}),/Aucune durée/);
function editDispersion(edits){
 const defaults={'dp-L':1000,'dp-tau0':5e-12,'dp-lam':1550e-9,'dp-D':17e-6};
 let order=Object.keys(defaults),result=pulseState(defaults);
 for(const [source,value] of edits){
  order=order.filter(key=>key!==source).concat(source);
  result=engine.propagate('dispersion',{given:{...result.given,[source]:value},order,source});
 }
 return result;
}
for(const field of ['dp-L','dp-D','dp-beta2','dp-gdd']){
 const solved=consistentPulse(editDispersion([[field,0],['dp-out',15e-12]]));
 near(solved[field],0);near(solved['dp-gdd'],0);near(solved['dp-tau0'],15e-12);near(solved['dp-out'],15e-12);
}
for(const length of [400,1500]){
 const retained=editDispersion([['dp-L',length],['dp-out',15e-12]]);
 assert.equal(retained.values['dp-L'],length);assert.equal(retained.values['dp-out'],15e-12);
 assert.equal(retained.values['dp-tau0'],undefined);assert(!Object.hasOwn(retained.given,'dp-tau0'));
 assert(retained.errors.some(e=>e.target==='dp-tau0'&&/Deux durées/.test(e.message)));
 // Equal widths after a typed length: no broadening. The LENGTH was typed, the proposed D
 // is older, so the coefficient is what goes to zero (third 22 November series).
 const zero=consistentPulse(editDispersion([['dp-L',length],['dp-tau0',5e-12],['dp-out',5e-12]]));
 near(zero['dp-L'],length);near(zero['dp-D'],0);near(zero['dp-beta2'],0);
}
for(const delay of [0,-15e-24,15e-24]){
 const length=['dp-L',400],cumulative=['dp-gdd',delay];
 for(const edits of [[length,cumulative],[cumulative,length]]){
  const v=consistentPulse(editDispersion(edits));
  near(v['dp-L'],400);near(v['dp-gdd'],delay);
  near(v['dp-beta2'],delay/400);near(v['dp-D'],-2*Math.PI*299792458*delay/(400*v['dp-lam']**2));
 }
}
const fixedZero=editDispersion([['dp-D',0],['dp-tau0',5e-12],['dp-out',15e-12]]);
assert(fixedZero.errors.length);near(fixedZero.values['dp-tau0'],5e-12);near(fixedZero.values['dp-out'],15e-12);
assert(!engine.dispersionProfileValid(fixedZero.values));
assert(!Object.hasOwn(engine.derivedResults('dispersion',fixedZero.values),'dp-factor'));
const widths={'dp-tau0':5e-12,'dp-out':15e-12},delay15=5e-12*Math.sqrt(15**2-5**2)*1e-12/(4*Math.LN2);
for(const test of [
 [true,{}],[true,{'dp-L':1000,'dp-beta2':null,'dp-gdd':null,'dp-D':null,'dp-lam':null}],
 [true,{'dp-gdd':delay15}],[true,{'dp-gdd':-delay15}],[false,{'dp-gdd':2*delay15}],
 [true,{'dp-beta2':-delay15/1000,'dp-L':1000}],[false,{'dp-beta2':-delay15/1000,'dp-L':500}],
 [true,{'dp-D':17e-6,'dp-lam':1550e-9,'dp-L':1176.2179515551381}],
 [false,{'dp-D':17e-6,'dp-lam':1550e-9,'dp-L':1000}],[false,{'dp-gdd':-delay15,'dp-D':-17e-6}],
 [false,{'dp-gdd':0}],[false,{'dp-beta2':0}],[false,{'dp-D':0}],[false,{'dp-L':0}],[false,{'dp-L':-1}],
 [false,{'dp-gdd':0,'dp-L':1,'dp-D':1,'dp-out':5e-12}],[false,{'dp-out':null}],
]){
 const [valid,partial]=test,v={...widths,...partial};
 assert.equal(engine.dispersionProfileValid(v),valid,JSON.stringify(v));
 assert.equal(Object.hasOwn(engine.derivedResults('dispersion',v),'dp-factor'),valid);
}
assert(engine.dispersionProfileValid(freeSign.values));
const noAbsorption=engine.derivedResults('pumpabs',{'pa-Pp':70,'pa-alpha':0,'pa-L':3});
near(noAbsorption['pa-residual'],70);near(noAbsorption['pa-absorbed'],0);near(noAbsorption['pa-fraction'],0);
assert(!Object.hasOwn(engine.derivedResults('satpower',{'sp-lam':-1e-6}),'sp-photon'));
near(engine.derivedResults('pulsedmg',example.values)['pl-duty'],.00025);
near(engine.derivedResults('pulsedmg',example.values)['pl-period'],4e-6);
// LOUIS'S INVERSE, third 22 November series: « calculer D ou β₂ à partir de la largeur
// d'entrée, de la largeur de sortie, de la longueur et de la longueur d'onde ». Whatever
// order the four are typed in, the coefficient is what comes out, with the sign the
// proposed D carries; and the sign survives the next edit, when D is no longer a given.
const expectedBeta=-((5e-12)**2)*Math.sqrt(15)/(4*Math.LN2*2000);
for(const edits of [
 [['dp-tau0',5e-12],['dp-out',20e-12],['dp-L',2000],['dp-lam',1550e-9]],
 [['dp-L',2000],['dp-lam',1550e-9],['dp-tau0',5e-12],['dp-out',20e-12]],
 [['dp-out',20e-12],['dp-L',2000],['dp-tau0',5e-12],['dp-lam',1550e-9]],
]){
 const v=consistentPulse(editDispersion(edits));
 near(v['dp-beta2'],expectedBeta);near(v['dp-D'],-2*Math.PI*299792458*expectedBeta/(1550e-9)**2);
 near(v['dp-L'],2000);near(v['dp-tau0'],5e-12);near(v['dp-out'],20e-12);
}
// With no sign anywhere, both values are named and none is chosen.
{
 const unsigned=engine.propagate('dispersion',{given:{'dp-L':2000,'dp-tau0':5e-12,'dp-out':20e-12,'dp-lam':1550e-9},
  order:['dp-L','dp-tau0','dp-out','dp-lam'],source:'dp-out'});
 assert(!Number.isFinite(unsigned.values['dp-beta2']));
 assert(unsigned.errors.some(e=>/\+17\.46.*−17\.46 ps²\/km/.test(e.message)),JSON.stringify(unsigned.errors));
}
// THE GAUSSIAN BEAM AFTER ITS FIRST EDIT. The composed relation for w₀ from λ, z and w(z)
// recomputed its oldest key, M², dropped it from the givens, and the next solve computed
// nothing at all (third 22 November series: « le calcul semble échouer pour w₀ = 0,5 µm »;
// it failed for any w₀). Replayed in the page's order, for ℓouis's case and a large waist,
// and in the order the page used until now, constants first.
{
 const beam=engine.createModels({}).get('gbeam');
 const plot={'gb-lam':1064,'gb-w0':100,'gb-z':.03,'gb-mfd':8,'gb-fcol':.025};
 for(const defaults of [{...plot,...beam.defaults},{...beam.defaults,...plot}])for(const [w0,z] of [[.5,3e-6],[50,.03]]){
  let order=Object.keys(defaults),state=engine.propagate('gbeam',{given:{...defaults},order,source:null});
  for(const [key,value] of [['gb-w0',w0],['gb-z',z]]){
   order=order.filter(k=>k!==key).concat(key);
   state=engine.propagate('gbeam',{given:{...state.given,[key]:value},order,source:key});
  }
  assert.equal(state.given['gb-m2'],1,JSON.stringify(state));
  const zr=Math.PI*1e-3*w0**2/1064;
  near(state.values['gb-zr'],zr);near(state.values['gb-wz'],w0*Math.hypot(1,z/zr));
  near(state.values['gb-div'],1064e-3/(Math.PI*w0));
 }
}
// THREE OUTPUT BRANCHES (third 22 November series): r for the coupled branch, r₃ for the
// third, the transmitted branch takes the rest; two branches unchanged without the option.
{
 const three={couplerBranches:3};
 const split=engine.propagate('coupler',{given:{'cp-pin':10,'cp-ratio':50,'cp-r3':25,'cp-exc':0,'cp-ext':0,'cp-ex3':0},
  order:['cp-ratio','cp-r3','cp-exc','cp-ext','cp-ex3','cp-pin'],source:'cp-pin'},three);
 near(split.values['cp-pc'],5);near(split.values['cp-pt'],2.5);near(split.values['cp-p3'],2.5);
 near(split.values['cp-il3'],-10*Math.log10(.25));
 // An excess loss on the third branch alone lowers it alone.
 const lossy=engine.propagate('coupler',{given:{'cp-pin':10,'cp-ratio':50,'cp-r3':25,'cp-exc':0,'cp-ext':0,'cp-ex3':3},
  order:['cp-ratio','cp-r3','cp-exc','cp-ext','cp-ex3','cp-pin'],source:'cp-ex3'},three);
 near(lossy.values['cp-p3'],2.5*10**-.3);near(lossy.values['cp-pt'],2.5);
 // Shares beyond 100 % leave the transmitted branch nothing: refused by name.
 const over=engine.propagate('coupler',{given:{'cp-pin':10,'cp-ratio':80,'cp-r3':30,'cp-exc':0,'cp-ext':0,'cp-ex3':0},
  order:['cp-ratio','cp-r3','cp-exc','cp-ext','cp-ex3','cp-pin'],source:'cp-r3'},three);
 assert(over.errors.some(error=>/dépassent 100 %/.test(error.message)),JSON.stringify(over.errors));
 // Without the option, r₃ enters no relation and the two branches split 50/50 as before.
 const two=engine.propagate('coupler',{given:{'cp-pin':10,'cp-ratio':50,'cp-r3':25,'cp-exc':0,'cp-ext':0},
  order:['cp-ratio','cp-r3','cp-exc','cp-ext','cp-pin'],source:'cp-pin'});
 near(two.values['cp-pt'],5);assert(!Number.isFinite(two.values['cp-p3']));
}
// Graded index (third 22 November series): MFD = 2a·√(2/V), and the step index unchanged.
{
 const fibre=profile=>engine.propagate('fibre',{given:{'fb-a':25,'fb-na':.2,'fb-lam':1550},order:['fb-a','fb-na','fb-lam'],source:'fb-lam'},{fibreProfile:profile});
 const graded=fibre('graded'),step=fibre();
 near(graded.values['fb-mfd'],2*25*Math.sqrt(2/graded.values['fb-v']));
 near(step.values['fb-v'],graded.values['fb-v']);
 const v=step.values['fb-v'];near(step.values['fb-mfd'],2*25*(.65+1.619/v**1.5+2.879/v**6));
 // And back: the radius from a measured MFD and V.
 const back=engine.propagate('fibre',{given:{'fb-mfd':15,'fb-v':20},order:['fb-v','fb-mfd'],source:'fb-mfd'},{fibreProfile:'graded'});
 near(back.values['fb-a'],15/(2*Math.sqrt(2/20)));
}
console.log('PASS public JavaScript API without DOM, reciprocal references, independent options/state and bounded curves');
