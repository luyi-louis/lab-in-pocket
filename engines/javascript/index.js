// lab-in-pocket 0.10.0 — pure calculation API, shared by Node and the embedded pages.
const LipEngine = ((Relations, Diagnostics) => {
function sameConvertedQuantity(a,b) {
 if(!Number.isFinite(a)||!Number.isFinite(b)||!a||!b||Math.sign(a)!==Math.sign(b))return false;
 // Each decimal input, unit factor and product can round by ε/2 on either side.
 // Four ε enclose both three-rounding chains. Keep an absolute floor for underflow.
 const tolerance=Math.max(4*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b)),4*Number.MIN_VALUE);
 return Math.abs(a-b)<=tolerance;
}
function lensAtFocus(focal,object,image) {
 return !Number.isFinite(image)&&sameConvertedQuantity(focal,object);
}
function dispersionDurationsValid(input,output) {
 return Number.isFinite(input)&&Number.isFinite(output)&&input>0&&output>0&&
  (output>=input||sameConvertedQuantity(input,output));
}
const pulseInput='dp-tau0',pulseOutput='dp-out',gdd='dp-gdd',fiberLength='dp-L',beta='dp-beta2';
// THE SIGN OF THE MATERIAL COEFFICIENT OUTLIVES ITS VALUE. Two widths fix |β₂| only. Once
// D has been recomputed from them it is no longer a given, so the next edit — the length,
// say — found neither D nor β₂ and fell back on « two values », although the user had
// given the regime one step earlier. The state keeps that sign under this key, never shown
// and never a field: it is the user's own information (or the proposed D's), never a root
// chosen for them, and it changes the moment a signed D or β₂ is typed.
const materialSign='dp-sign';
const gaussianFactor=4*Math.LN2;
function dispersionAmbiguity(detail) {
 const error=Error('Plusieurs solutions. '+detail);
 error.indeterminate=true;
 return error;
}
function dispersionConversion(target,v) {
 const d=v['dp-D'],b=v[beta],wavelength=v['dp-lam'],factor=2*Math.PI*Relations.C;
 if(target==='dp-lam'){
  if(d===0&&b===0)throw dispersionAmbiguity('La longueur d’onde est libre lorsque D et β₂ sont nuls.');
  return Relations.positive(Relations.checked(Math.sqrt(-factor*b/d)));
 }
 const coefficient=target===beta?d:b;
 if(coefficient===0&&wavelength===undefined)return 0;
 Relations.positive(wavelength);
 const value=target===beta?-d*wavelength**2/factor:-factor*b/wavelength**2;
 return Relations.interval(Relations.checked(value),-1e20,1e20);
}
function pulseFromDispersion(target,v,signHint) {
 const input=v[pulseInput],output=v[pulseOutput],delay=v[gdd];
 if(target===pulseOutput){
  Relations.positive(input);
  return Relations.checked(Math.hypot(input,gaussianFactor*(delay/input)));
 }
 Relations.positive(output);
 if(target===pulseInput){
  if(delay===0)return output;
  // With y = τ₀² the equation is y² − τ² y + (4 ln 2 · GDD)² = 0.
  const minimum=Math.sqrt(2*gaussianFactor)*Math.sqrt(Math.abs(delay));
  if(sameConvertedQuantity(output,minimum))return output/Math.SQRT2;
  if(output<minimum)throw Error('Aucune durée d’entrée ne donne cette durée de sortie.');
  throw dispersionAmbiguity('Deux durées d’entrée sont possibles pour cette dispersion.');
 }
 Relations.positive(input);
 if(!dispersionDurationsValid(input,output))throw Error('Sans chirp initial, la durée de sortie doit être au moins égale à la durée d’entrée.');
 if(sameConvertedQuantity(input,output))return 0;
 if(v[fiberLength]===0&&!Number.isFinite(v[beta])&&!Number.isFinite(v['dp-D']))
  throw Error('Une propagation de longueur nulle ne peut pas élargir l’impulsion.');
 const spread=Math.sqrt(output-input)*Math.sqrt(output)*Math.sqrt(1+input/output);
 const magnitude=Relations.checked(input*(spread/gaussianFactor));
 const sign=signHint!==undefined&&signHint!==null?signHint:Number.isFinite(v[beta])?Math.sign(v[beta]):Number.isFinite(v['dp-D'])?-Math.sign(v['dp-D']):
  Number.isFinite(v[materialSign])?v[materialSign]:null;
 if(sign===null){
  // Never a root for the user: name both, in the units of the fields, and say what decides.
  const length=v[fiberLength],wavelength=v['dp-lam'];
  let detail='Les durées ne déterminent pas le signe de β₂.';
  if(length>0){
   const b=magnitude/length;
   detail='Les durées fixent |β₂| = '+(b/1e-27).toPrecision(4)+' ps²/km, pas son signe : β₂ = +'+(b/1e-27).toPrecision(4)+
    ' (régime normal) ou −'+(b/1e-27).toPrecision(4)+' ps²/km (anormal)';
   if(wavelength>0)detail+=', soit D = −'+(2*Math.PI*Relations.C*b/wavelength**2/1e-6).toPrecision(4)+' ou +'+
    (2*Math.PI*Relations.C*b/wavelength**2/1e-6).toPrecision(4)+' ps/(nm·km)';
   detail+='. Saisir le signe de D ou de β₂.';
  }
  throw dispersionAmbiguity(detail);
 }
 if(!sign)throw Error('Une dispersion nulle ne peut pas élargir l’impulsion.');
 return sign*magnitude;
}
function dispersionProduct(target,v) {
 if(target===gdd){
  if(v[beta]===0&&v[fiberLength]===undefined)return 0;
  if(v[fiberLength]===0&&v[beta]===undefined)return 0;
  return Relations.interval(Relations.checked(v[beta]*Relations.nonnegative(v[fiberLength])),-1e30,1e30);
 }
 const divisor=target===fiberLength?v[beta]:Relations.nonnegative(v[fiberLength]);
 if(divisor===0){
  if(v[gdd]===0)throw dispersionAmbiguity(target===fiberLength?'La longueur est libre lorsque β₂ est nul.':'β₂ est libre lorsque la longueur est nulle.');
  throw Error('Une dispersion cumulée non nulle exige une longueur et un coefficient non nuls.');
 }
 if(v[gdd]===0)return 0;
 const result=Relations.checked(v[gdd]/divisor);
 return target===fiberLength?Relations.interval(result,0,1e30):Relations.interval(result,-1e20,1e20);
}
function dispersionProfileValid(values={}) {
 const input=values[pulseInput],output=values[pulseOutput];
 if(!dispersionDurationsValid(input,output))return false;
 const d=values['dp-D'],wavelength=values['dp-lam'],length=values[fiberLength],delay=values[gdd];
 let b=values[beta];
 if([d,wavelength,length,delay,b].some(value=>value!=null&&!Number.isFinite(value)))return false;
 if(wavelength!=null&&wavelength<=0||length!=null&&length<0)return false;
 const agrees=(a,other)=>a===other||sameConvertedQuantity(a,other);
 if(b!=null&&d!=null&&Math.sign(b)!==-Math.sign(d))return false;
 if(d!=null&&wavelength!=null){
  try{
   const converted=dispersionConversion(beta,values);
   if(b!=null&&!agrees(b,converted))return false;
   b=converted;
  }catch{return false;}
 }
 const sign=b!=null?Math.sign(b):d!=null?-Math.sign(d):null;
 if(delay!=null&&delay!==0&&sign!==null&&Math.sign(delay)!==sign)return false;
 if(delay===0&&length>0&&sign!==null&&sign!==0)return false;
 let fiberDelay=null;
 if(length===0||sign===0)fiberDelay=0;
 else if(length!=null&&b!=null)fiberDelay=b*length;
 if(delay!=null&&fiberDelay!==null&&!agrees(delay,fiberDelay))return false;
 const knownDelay=delay??fiberDelay;
 if(knownDelay===null)return true;
 try{return agrees(output,pulseFromDispersion(pulseOutput,{[pulseInput]:input,[gdd]:knownDelay}));}
 catch{return false;}
}
function pulseFromFiber(target,v) {
 if(target===pulseInput||target===pulseOutput)return pulseFromDispersion(target,{...v,[gdd]:dispersionProduct(gdd,v)});
 // The unknown coefficient cannot supply its own sign. A measured signed GDD or D can.
 let sign;
 if(target===beta)sign=Number.isFinite(v['dp-D'])?-Math.sign(v['dp-D']):Number.isFinite(v[gdd])?Math.sign(v[gdd]):
  Number.isFinite(v[materialSign])?v[materialSign]:null;
 return dispersionProduct(target,{...v,[gdd]:pulseFromDispersion(gdd,v,sign)});
}
function solveDispersionState(relations,given,order,source) {
 const [conversion,,propagation,pulse]=relations;
 const values={...given},held={...given},errors=[],done=new Set(),locked=new Set(source?[source]:[]);
 const rank=new Map(order.map((key,i)=>[key,i]));
 const age=key=>rank.get(key)??-1;
 const has=key=>Number.isFinite(values[key]);
 function apply(relation){
  if(done.has(relation))return false;
  let keys=relation.keys;
  if(relation===conversion&&!has('dp-lam')&&(values['dp-D']===0&&!has(beta)||values[beta]===0&&!has('dp-D')))
   keys=['dp-D',beta];
  if(relation===propagation&&!has(gdd)){
   if(values[beta]===0&&!has(fiberLength))keys=[beta,gdd];
   if(values[fiberLength]===0&&!has(beta))keys=[fiberLength,gdd];
  }
  const missing=keys.filter(key=>!has(key));
  if(missing.length>1)return false;
  let candidates=missing.length?missing:keys.filter(key=>!locked.has(key));
  if(relation===conversion&&!missing.length){
   const coefficients=candidates.filter(key=>key===beta||key==='dp-D');
   if(coefficients.length)candidates=coefficients;
  }
  if(relation===propagation&&done.has(pulse)&&!missing.length&&candidates.includes(fiberLength))
   candidates=[fiberLength];
  const target=candidates.sort((a,b)=>age(a)-age(b))[0];
  if(!target||locked.has(target))return false;
  done.add(relation);
  try{
   values[target]=relation.solve(target,values);
   delete held[target];
   const supports=keys.filter(k=>k!==target);
   // A zero material coefficient fixes the other representation independently
   // of wavelength. Changing λ does not reconfirm an older zero coefficient.
   if(relation===conversion&&target!=='dp-lam'&&values[target]===0)
    rank.set(target,age(target===beta?'dp-D':beta));
   else rank.set(target,Math.max(...supports.map(age)));
  }catch(error){
   // With zero GDD a zero factor leaves the other free. Keep a supplied value
   // for that free parameter. No length or coefficient can be inferred here.
   const freeFactor=error.indeterminate&&(relation===propagation||relation===conversion&&target==='dp-lam');
   if(!freeFactor){
    delete values[target];
    if(error.indeterminate)delete held[target];
    errors.push({target,message:error.message});
   }
   else if(target===fiberLength&&values[target]<0){delete values[target];errors.push({target,message:'La longueur doit être positive ou nulle.'});}
  }
  // These equations form a chain, D ↔ β₂ ↔ GDD ↔ durations. Changing a
  // shared value after consuming its equation would make its first result stale.
  keys.forEach(key=>locked.add(key));
  return true;
 }
 for(let pass=0;pass<5;pass++){
  const widthsAge=has(pulseInput)&&has(pulseOutput)?Math.min(age(pulseInput),age(pulseOutput)):-Infinity;
  const materialAge=Math.max(has(beta)?age(beta):-Infinity,has('dp-D')?age('dp-D'):-Infinity);
  // Two independently supplied fibre measurements determine the signed
  // coefficient itself. An older material value can then be recomputed.
  const fiberDeterminesMaterial=values[fiberLength]>0&&has(gdd)&&
   Math.min(age(fiberLength),age(gdd))>materialAge&&age(gdd)>=widthsAge;
  if(fiberDeterminesMaterial&&apply(propagation))continue;
  // THE TWO WIDTHS AND THE LENGTH DETERMINE THE COEFFICIENT — ℓouis's ticket of the third
  // 22 November series: « permettre de calculer D ou β₂ à partir de la largeur d'entrée,
  // de la largeur de sortie, de la longueur et de la longueur d'onde ». When all three are
  // newer than the material coefficient, the chain runs backwards: widths → GDD → β₂ → D.
  // Without this step it always ran forwards from the older D, and then recomputed the
  // older of the two widths — which has two roots, so τ₀ was emptied and the screen said
  // « Deux durées d'entrée sont possibles » instead of answering (measured in the page).
  // The widths fix |β₂| only: its sign is the one D or β₂ already carries, and with
  // neither, pulseFromDispersion names the two values instead of choosing.
  const widthsDetermineMaterial=widthsAge>materialAge&&values[fiberLength]>0&&age(fiberLength)>materialAge&&
   !(Object.hasOwn(given,gdd)&&age(gdd)>=widthsAge);
  if(widthsDetermineMaterial&&(apply(pulse)||apply(propagation)))continue;
  if(apply(conversion))continue;
  // With known β₂, L and GDD describe one propagation constraint. Compare it
  // with the OLDER of the two widths required to replace it. A single newest
  // width cannot displace a length confirmed after the other width.
  let propagationAge=has(gdd)?age(gdd):-Infinity;
  if(has(fiberLength)&&(has(beta)||values[fiberLength]===0))propagationAge=Math.max(propagationAge,age(fiberLength));
  if(values[beta]===0)propagationAge=Math.max(propagationAge,age(beta));
  const durationsFirst=widthsAge!==-Infinity&&widthsAge>=propagationAge;
  if(durationsFirst?apply(pulse)||apply(propagation):apply(propagation)||apply(pulse))continue;
  break;
 }
 const signed=Number.isFinite(values[beta])&&values[beta]!==0?Math.sign(values[beta]):
  Number.isFinite(values['dp-D'])&&values['dp-D']!==0?-Math.sign(values['dp-D']):null;
 if(signed!==null)held[materialSign]=signed;
 return {values,given:held,errors};
}
// All three signed conjugates have an algebraic solution. Back-substituting a
// rounded object distance through the focal pole loses the digits of a distant image.
function lensConjugation() {
 const focal='ln-f',object='ln-s',image='ln-image';
 return {keys:[focal,object,image],output:image,solve(target,v){
  const a=v[target===focal?object:focal],b=v[target===image?object:image];
  if(a===0||b===0)throw Error('Les distances optiques doivent être non nulles.');
  const sign=target===focal?1:-1;
  if(lensAtFocus(a,-sign*b))throw Error('Résultat à l’infini, hors domaine des distances finies.');
  const denominator=b+sign*a;
  const result=!Number.isFinite(denominator)?a/(1+sign*(a/b)):
   Math.abs(a)<=Math.abs(b)?a*(b/denominator):b*(a/denominator);
  if(result===0)throw Error('Distance optique inférieure à la précision numérique.');
  return Relations.interval(Relations.checked(result),-1e20,1e20);
 }};
}
function createModels(options = {}) {
 const models = new Map();
 const R=Relations,{C,H,EV,product:prod,equation:eq,positive:pos,nonnegative:nn,interval:range}=R;
 const output=(id,label,unit,scale=1)=>({id,label,unit,scale});
 const model=(id,relations,outputs=[],defaults={},render)=>models.set(id,{relations,outputs,defaults,render,given:{},order:[]});
 const deg=x=>x*Math.PI/180;
 const couplerRatio=value=>{
  if(!(value>0&&value<100))throw Error('Le partage doit rester strictement entre 0 et 100 %. Une branche nulle correspond à une perte d’insertion infinie, hors domaine de cet outil.');
  return range(value,1e-9,100-1e-9);
 };
 model('snell',[eq(['sn-n1','sn-n2','sn-theta','sn-out'],'sn-out',v=>{
   const a=pos(v['sn-n1'])/pos(v['sn-n2'])*Math.sin(deg(range(v['sn-theta'],0,90)));
   if(a>1)throw Error('Réflexion totale interne.');return Math.asin(a)*180/Math.PI;
 },{'sn-theta':[0,90],'sn-out':[0,90]})],[output('sn-out','Angle réfracté θ₂','°')],{'sn-n1':1,'sn-n2':1.5},'computeSnell');
 // w(z) FROM THE WAVELENGTH DIRECTLY, so that a measured radius at a measured distance
 // gives the waist back. ℓouis's ticket of 22 November, point 3: « à partir d'une
 // position Z et du rayon du faisceau w(z), permettre de déterminer w₀ lorsque les
 // autres paramètres nécessaires sont connus ». Measured first: the model was already
 // reciprocal in all six directions, and w₀ already came back from z_R, z and w(z) — but
 // from λ, z and w(z), the pair of relations below forms a LOOP (z_R needs w₀, w₀ needs
 // z_R) and the solver, which resolves one relation at a time, could not close it
 // (sandbox-disposable/2026-11-22_gaussian-bidirectional.cjs). Eliminating z_R gives
 // w(z)² = w₀² + (k/w₀)² with k = z λ M²/(π·1e-3·n), in the units of this model.
 // That is a quadratic in w₀², so it has TWO physical roots — a wide waist barely
 // diverging and a narrow one diverging hard — and this project never picks a root for
 // the user. The inverse below therefore names both and refuses, which is what the
 // dispersion already does for an input duration.
 // The composition of z_R(w₀) and w(z)(w₀, z_R): it may only fill a gap, never recompute a
 // given — see `fallback` in relations.js. Without the mark it took M² for its oldest key.
 const fallback=relation=>Object.assign(relation,{fallback:true});
 const gaussianSpread=v=>pos(v['gb-z'])*pos(v['gb-lam'])*range(v['gb-m2'],1,1e6)/(Math.PI*1e-3*pos(v['gb-n']));
 const gaussianWaistRoots=v=>{
  const wz=pos(v['gb-wz']),k=gaussianSpread(v);
  const discriminant=wz**4-4*k*k;
  if(discriminant<0)throw Error('Aucun waist ne donne ce rayon à cette distance : il faudrait au moins '+
   Relations.checked(Math.sqrt(2*k)).toPrecision(4)+' µm.');
  const root=Math.sqrt(discriminant);
  return [Math.sqrt((wz*wz+root)/2),Math.sqrt((wz*wz-root)/2)];
 };
 model('gbeam',[
   prod(['gb-w0','gb-lam','gb-m2','gb-n','gb-zr'],[2,-1,-1,1,-1],Math.PI*1e-3,{'gb-m2':[1,1e6]}),
   prod(['gb-w0','gb-lam','gb-m2','gb-n','gb-div'],[-1,1,1,-1,-1],1e-3/Math.PI,{'gb-m2':[1,1e6]}),
   eq(['gb-w0','gb-zr','gb-z','gb-wz'],'gb-wz',v=>pos(v['gb-w0'])*Math.hypot(1,nn(v['gb-z'])/pos(v['gb-zr'])),{'gb-z':[0,1e30]}),
   fallback(eq(['gb-w0','gb-lam','gb-m2','gb-n','gb-z','gb-wz'],'gb-wz',
    v=>Math.hypot(pos(v['gb-w0']),gaussianSpread(v)/pos(v['gb-w0'])),
    {'gb-z':[0,1e30],'gb-m2':[1,1e6]},
    {'gb-w0':v=>{
      const [wide,narrow]=gaussianWaistRoots(v);
      if(sameConvertedQuantity(wide,narrow))return wide;
      const error=Error('Deux waists donnent ce rayon à cette distance : '+
       wide.toPrecision(4)+' µm (z < z_{R}) ou '+narrow.toPrecision(4)+' µm (z > z_{R}). '+
       'Préciser z_{R} ou la divergence.');
      error.indeterminate=true;throw error;
     }})),
   prod(['gb-lam','gb-m2','gb-n','gb-mfd','gb-fcol','gb-wout'],[1,1,-1,-1,1,-1],2e3/Math.PI,{'gb-m2':[1,1e6]})
 ],[output('gb-zr','Rayleigh z_R','m'),output('gb-div','Divergence θ','rad'),output('gb-wz','Rayon w(z)','µm'),output('gb-wout','Rayon collimaté','µm')],{'gb-m2':1,'gb-n':1},'computeGBeam');
 model('lens',[
  lensConjugation(),
  prod(['ln-gf','ln-lam','ln-m2','ln-wL','ln-waist'],[1,1,1,-1,-1],1/Math.PI,{'ln-m2':[1,1e6]}),
  prod(['ln-gf','ln-lam','ln-m2','ln-mfd','ln-diameter'],[1,1,1,-1,-1],4/Math.PI,{'ln-m2':[1,1e6]})
 ],[output('ln-image','Distance image s′','m'),output('ln-waist','Waist focalisé','µm'),output('ln-diameter','Diamètre collimaté','mm')],{'ln-m2':1},'computeLens');
 // Step index by default (Marcuse's fit, single-mode range); graded index on request
 // (third 22 November series, « Modes de fibres »): the fundamental of a parabolic profile
 // is a gaussian of radius w = a·√(2/V), so MFD = 2a·√(2/V), exact for the infinite
 // parabola and valid while the mode stays inside the core (V > 2).
 const gradedIndex=options.fibreProfile==='graded';
 model('fibre',[
  prod(['fb-a','fb-na','fb-lam','fb-v'],[1,1,-1,-1],2e3*Math.PI,{'fb-na':[1e-12,1]}),
  gradedIndex?
   eq(['fb-a','fb-v','fb-mfd'],'fb-mfd',v=>2*pos(v['fb-a'])*Math.sqrt(2/pos(v['fb-v'])),{'fb-v':[2,1e6]}):
   eq(['fb-a','fb-v','fb-mfd'],'fb-mfd',v=>2*pos(v['fb-a'])*(.65+1.619/pos(v['fb-v'])**1.5+2.879/v['fb-v']**6),{'fb-v':[1.2,2.405]})
 ],[output('fb-v','Fréquence normalisée V','1'),output('fb-mfd','MFD (Marcuse)','µm')],{'fb-N':1,'fb-offset':0,'fb-angle':0,'fb-splice':0,'fb-pmangle':0},'computeFibre');
 const modalValues=v=>({lengthMetres:v['pt-L'],coreIndex:v['pt-n'],numericalAperture:v['pt-na'],modalSpreadSeconds:v['pt-dt']});
 model('proptime',[
  prod(['pt-L','pt-n','pt-t'],[1,1,-1],1/C),
  eq(['pt-L','pt-n','pt-na','pt-dt'],'pt-dt',v=>Diagnostics.solve('propagation','modalSpreadSeconds',modalValues(v)),{'pt-na':[0,1e30],'pt-dt':[0,1e30]}, {
   'pt-L':v=>Diagnostics.solve('propagation','lengthMetres',modalValues(v)),
   'pt-n':v=>Diagnostics.solve('propagation','coreIndex',modalValues(v)),
   'pt-na':v=>Diagnostics.solve('propagation','numericalAperture',modalValues(v))
  })
 ],[output('pt-dt','Étalement modal Δt','ns',1e-9)],{'pt-n':1.468,'pt-na':.14},'computePropTime');
 // THREE OUTPUT BRANCHES ON REQUEST — ℓouis's third 22 November series, « ajouter une
 // option de coupleur à 3 branches de sortie ». Point 7 of the first series still holds:
 // no generalisation to N. With options.couplerBranches === 3 a third output takes the
 // share r₃ = cp-r3, the coupled branch keeps r = cp-ratio, and the transmitted branch
 // takes what is left, 100 − r − r₃; each branch has its own excess loss and insertion
 // loss, P_k = P_in · 10^(−IL_k/10). With two branches nothing changes, and the third
 // branch's quantities take part in no relation.
 const threeBranches=options.couplerBranches===3;
 const transmittedShare=v=>{
  const rest=100-couplerRatio(v['cp-ratio'])-(threeBranches?couplerRatio(v['cp-r3']):0);
  if(!(rest>0))throw Error('Les partages des branches couplée et 3 dépassent 100 % : la branche transmise n’aurait plus rien.');
  return rest/100;
 };
 model('coupler',[
  eq(['cp-ratio','cp-exc','cp-ilc'],'cp-ilc',v=>nn(v['cp-exc'])-10*Math.log10(couplerRatio(v['cp-ratio'])/100),{'cp-ratio':[1e-9,100-1e-9],'cp-exc':[0,1000],'cp-ilc':[0,1000]}),
  eq(['cp-ratio',...(threeBranches?['cp-r3']:[]),'cp-ext','cp-ilt'],'cp-ilt',v=>nn(v['cp-ext'])-10*Math.log10(transmittedShare(v)),{'cp-ratio':[1e-9,100-1e-9],'cp-r3':[1e-9,100-1e-9],'cp-ext':[0,1000],'cp-ilt':[0,1000]}),
  eq(['cp-pin','cp-ilc','cp-pc'],'cp-pc',v=>nn(v['cp-pin'])*10**(-nn(v['cp-ilc'])/10),{'cp-pin':[0,1e30],'cp-pc':[0,1e30],'cp-ilc':[0,1000]}),
  eq(['cp-pin','cp-ilt','cp-pt'],'cp-pt',v=>nn(v['cp-pin'])*10**(-nn(v['cp-ilt'])/10),{'cp-pin':[0,1e30],'cp-pt':[0,1e30],'cp-ilt':[0,1000]}),
  ...(threeBranches?[
   eq(['cp-r3','cp-ex3','cp-il3'],'cp-il3',v=>nn(v['cp-ex3'])-10*Math.log10(couplerRatio(v['cp-r3'])/100),{'cp-r3':[1e-9,100-1e-9],'cp-ex3':[0,1000],'cp-il3':[0,1000]}),
   eq(['cp-pin','cp-il3','cp-p3'],'cp-p3',v=>nn(v['cp-pin'])*10**(-nn(v['cp-il3'])/10),{'cp-pin':[0,1e30],'cp-p3':[0,1e30],'cp-il3':[0,1000]}),
  ]:[]),
 ],[output('cp-pin','Entrée','mW'),output('cp-pc','Sortie couplée','mW'),output('cp-pt','Sortie transmise','mW'),output('cp-exc','Excès couplée','dB'),output('cp-ext','Excès transmise','dB'),
   output('cp-r3','Partage branche 3','%'),output('cp-p3','Sortie 3','mW'),output('cp-ex3','Excès branche 3','dB'),output('cp-il3','Insertion totale branche 3','dB')],
  {'cp-ratio':50,'cp-exc':0,'cp-ext':0,...(threeBranches?{'cp-r3':25,'cp-ex3':0}:{})},'computeCoupler');
 model('pulsedmg',[
  prod(['pl-f','pl-pavg','pl-E'],[1,-1,1]),
  prod(['pl-ppk','pl-tau','pl-E'],[1,1,-1],()=>(options.pulseShape || 'gauss')==='gauss'?Math.sqrt(Math.PI)/(2*Math.sqrt(Math.log(2))):1),
  eq(['pl-E','li-w','li-fluence'],'li-fluence',v=>((options.beamProfile || 'gauss')==='gauss'?2:1)*pos(v['pl-E'])/(Math.PI*pos(v['li-w'])**2)*1e-4),
 ],[output('li-fluence','Fluence crête','J/cm²')],{},'computePulsed');
 const dispersionRelations=[
  {keys:['dp-lam','dp-D',beta],output:beta,solve:dispersionConversion},
  {keys:[pulseInput,fiberLength,beta,pulseOutput],output:pulseOutput,solve:pulseFromFiber},
  {keys:[fiberLength,beta,gdd],output:gdd,solve:dispersionProduct},
  {keys:[pulseInput,gdd,pulseOutput],output:pulseOutput,solve:pulseFromDispersion},
 ];
 dispersionRelations.solveState=(given,order,source)=>solveDispersionState(dispersionRelations,given,order,source);
 model('dispersion',dispersionRelations,[output('dp-out','Durée de sortie','ps',1e-12),output('dp-gdd','GDD','ps²',1e-24)],{'dp-lam':1550e-9,'dp-D':17e-6},'computeDispersion');
 model('energy',[
  prod(['eb-lam','eb-sigma','eb-fsat'],[-1,-1,-1],H*C),
  eq(['eb-g0','eb-l','eb-gain'],'eb-gain',v=>Math.exp(pos(v['eb-g0'])*100*pos(v['eb-l'])),{'eb-gain':[1,1e300]}),
  eq(['eb-Fin','eb-fsat','eb-gain','eb-fout'],'eb-fout',v=>pos(v['eb-fsat'])*Math.log1p(pos(v['eb-gain'])*Math.expm1(pos(v['eb-Fin'])/v['eb-fsat']))),
  eq(['eb-fout','eb-area','eb-loss','eb-eout'],'eb-eout',v=>pos(v['eb-fout'])*pos(v['eb-area'])*(1-range(v['eb-loss'],0,100)/100),{'eb-loss':[0,100]}),
  prod(['eb-eout','eb-Epump','eb-eff'],[1,-1,-1],100)
 ],[output('eb-fsat','Fluence de saturation','J/m²'),output('eb-gain','Gain simple passage','1'),output('eb-fout','Fluence de sortie','J/m²'),output('eb-eout','Énergie de sortie','J'),output('eb-eff','Rendement','%')],{'eb-loss':0},'computeEnergy');
 // THREE EFFICIENCIES, ONE NUMERATOR — ℓouis's decision of 22 November, ticket « absorption
 // de pompe » of the same day's second series. The signal the pump GAVE is P_out − P_in:
 // « on ne pompe pas à vide, sauf pour les sources ASE », so the input signal is
 // subtracted, and it may be zero. That gain is then divided by the pump at one of the
 // three stages it goes through, which differ by the injection loss and by absorption:
 //   η_abs = ΔP / P_abs   absorbed pump — the academic figure, independent of the set-up;
 //   η_inj = ΔP / P_p     pump launched into the gain medium;
 //   η_src = ΔP / P_src   pump leaving its source, before the injection loss.
 // His example: P_p = 10 W, 5 W not absorbed, P_in = 0,1 W, P_out = 4 W → 78 % and 39 %.
 // The absorbed pump is a KEY of the model, not only a readout, so that a measured
 // residual pump gives it without α or L: his example names no length. Every relation is
 // written with explicit inverses, so a zero (no absorption, an ASE source with no input
 // signal) is a value and never a refusal of the product rule.
 const absorbedFraction=v=>-Math.expm1(-nn(v['pa-alpha'])*nn(v['pa-L']));
 const share=(numerator,denominator,label)=>{
  if(!(denominator>0))throw Error(label+' doit être strictement positive pour définir ce rendement.');
  return range(nn(numerator)/denominator,0,1);
 };
 model('pumpabs',[
  eq(['pa-Pp','pa-alpha','pa-L','pa-absorbed'],'pa-absorbed',v=>nn(v['pa-Pp'])*absorbedFraction(v),
   {'pa-alpha':[0,1e30],'pa-L':[0,1e30],'pa-absorbed':[0,1e30],'pa-Pp':[0,1e30]},{
    'pa-Pp':v=>{const f=absorbedFraction(v);if(!(f>0))throw Error('Sans absorption, la pompe absorbée ne fixe pas la pompe injectée.');return nn(v['pa-absorbed'])/f;},
    'pa-alpha':v=>{const ratio=nn(v['pa-absorbed'])/pos(v['pa-Pp']);if(ratio>=1)throw Error('La pompe absorbée doit rester inférieure à la pompe injectée.');return -Math.log1p(-ratio)/pos(v['pa-L']);},
    'pa-L':v=>{const ratio=nn(v['pa-absorbed'])/pos(v['pa-Pp']);if(ratio>=1)throw Error('La pompe absorbée doit rester inférieure à la pompe injectée.');return -Math.log1p(-ratio)/pos(v['pa-alpha']);},
   }),
  eq(['pa-Pp','pa-absorbed','pa-residual'],'pa-residual',v=>{
    const rest=nn(v['pa-Pp'])-nn(v['pa-absorbed']);
    if(rest<0)throw Error('La pompe absorbée dépasse la pompe injectée.');return rest;
   },{'pa-residual':[0,1e30],'pa-absorbed':[0,1e30],'pa-Pp':[0,1e30]},{
    'pa-Pp':v=>nn(v['pa-absorbed'])+nn(v['pa-residual']),
    'pa-absorbed':v=>{const absorbed=nn(v['pa-Pp'])-nn(v['pa-residual']);if(absorbed<0)throw Error('La pompe résiduelle dépasse la pompe injectée.');return absorbed;},
   }),
  eq(['pa-absorbed','pa-eta','pa-outpower'],'pa-outpower',v=>nn(v['pa-absorbed'])*range(v['pa-eta'],0,1),
   {'pa-eta':[0,1],'pa-outpower':[0,1e30],'pa-absorbed':[0,1e30]},{
    'pa-eta':v=>share(v['pa-outpower'],v['pa-absorbed'],'La pompe absorbée'),
    'pa-absorbed':v=>nn(v['pa-outpower'])/pos(v['pa-eta']),
   }),
  eq(['pa-Pp','pa-etal','pa-outpower'],'pa-outpower',v=>nn(v['pa-Pp'])*range(v['pa-etal'],0,1),
   {'pa-etal':[0,1],'pa-outpower':[0,1e30],'pa-Pp':[0,1e30]},{
    'pa-etal':v=>share(v['pa-outpower'],v['pa-Pp'],'La pompe injectée'),
    'pa-Pp':v=>nn(v['pa-outpower'])/pos(v['pa-etal']),
   }),
  eq(['pa-Psrc','pa-etas','pa-outpower'],'pa-outpower',v=>nn(v['pa-Psrc'])*range(v['pa-etas'],0,1),
   {'pa-etas':[0,1],'pa-outpower':[0,1e30],'pa-Psrc':[0,1e30]},{
    'pa-etas':v=>share(v['pa-outpower'],v['pa-Psrc'],'La pompe de la source'),
    'pa-Psrc':v=>nn(v['pa-outpower'])/pos(v['pa-etas']),
   }),
  // The injection loss lies between the source and the gain medium, in dB, never negative:
  // a pump cannot gain power on its way into the fibre.
  eq(['pa-Psrc','pa-inj','pa-Pp'],'pa-Pp',v=>nn(v['pa-Psrc'])*10**(-nn(v['pa-inj'])/10),
   {'pa-inj':[0,3000],'pa-Pp':[0,1e30],'pa-Psrc':[0,1e30]},{
    'pa-Psrc':v=>nn(v['pa-Pp'])*10**(nn(v['pa-inj'])/10),
    'pa-inj':v=>{const loss=10*Math.log10(pos(v['pa-Psrc'])/pos(v['pa-Pp']));
     if(loss<0)throw Error('La pompe injectée ne peut pas dépasser celle de la source.');return loss;},
   }),
  eq(['pa-sin','pa-outpower','pa-sout'],'pa-sout',v=>nn(v['pa-sin'])+nn(v['pa-outpower']),
   {'pa-sin':[0,1e30],'pa-outpower':[0,1e30],'pa-sout':[0,1e30]},{
    'pa-sin':v=>{const input=nn(v['pa-sout'])-nn(v['pa-outpower']);if(input<0)throw Error('Le signal de sortie est inférieur au gain converti.');return input;},
    'pa-outpower':v=>{const gained=nn(v['pa-sout'])-nn(v['pa-sin']);if(gained<0)throw Error('Le signal de sortie est inférieur au signal d’entrée : aucun gain à rapporter à la pompe.');return gained;},
   }),
 ],[output('pa-Psrc','Pompe à la source','W'),output('pa-inj','Perte d’injection','dB'),
   output('pa-residual','Pompe résiduelle','W'),output('pa-absorbed','Pompe absorbée','W'),
   output('pa-sin','Signal d’entrée','W'),output('pa-sout','Signal de sortie','W'),
   output('pa-outpower','Puissance convertie','W'),
   output('pa-etal','Rendement / pompe injectée','1'),output('pa-etas','Rendement / pompe source','1')],
  // No efficiency is proposed any more: 100 % was only the upper bound, and as the oldest
  // given it outranked a measured pump — ℓouis's example came back with 3,9 W absorbed
  // instead of 5. The injection loss starts at 0 dB, the ideal generic value, so the
  // source pump equals the launched one until either is given.
  {'pa-inj':0},'computePumpAbs');
 model('satpower',[prod(['sp-lam','sp-sigma','sp-tau','sp-mfd','sp-gamma','sp-result'],[-1,-1,-1,2,-1,-1],6.626e-34*3e8*Math.PI/4,{'sp-gamma':[1e-12,1]})],
  [output('sp-result','Puissance de saturation','W')],{'sp-gamma':1},'computeSatPower');
 for(const [id,gain,factor] of [['sbs','gB',21],['srs','gR',16]]) {
  const relations=[eq([id+'-L',id+'-alpha',id+'-leff'],id+'-leff',v=>{
    const a=nn(v[id+'-alpha'])*1e-3*Math.log(10)/10,l=nn(v[id+'-L']);return a===0?l:-Math.expm1(-a*l)/a;
  },{[id+'-L']:[0,1e30],[id+'-alpha']:[0,1e30]})];
  relations[0].lastTargets=[id+'-alpha'];
  relations.push(Object.assign(id==='srs'?prod(['srs-mfd','srs-gR','srs-leff','srs-threshold'],[2,-1,-1,-1],factor*Math.PI*1e-12/4):
    eq(['sbs-mfd','sbs-gB','sbs-leff','sbs-dnus','sbs-dnuB','sbs-threshold'],'sbs-threshold',v=>21*Math.PI*(pos(v['sbs-mfd'])*1e-6/2)**2/(pos(v['sbs-gB'])*pos(v['sbs-leff']))*(1+nn(v['sbs-dnus'])/pos(v['sbs-dnuB'])),{'sbs-dnus':[0,1e30]}),
    {lastTargets:id==='srs'?['srs-gR']:['sbs-gB','sbs-dnus','sbs-dnuB']}));
  model(id,relations,[output(id+'-threshold','Puissance seuil','W'),output(id+'-leff','Longueur effective','m')],{[id+'-'+gain]:id==='sbs'?5e-11:1e-13,[id+'-alpha']:.2,...(id==='sbs'?{'sbs-dnus':0,'sbs-dnuB':50e6}:{})},id==='sbs'?'computeSBS':'computeSRS');
 }
 model('linewidth',[
  Object.assign(prod(['lw-lam0','lw-dlam','lw-dnu'],[-2,1,-1],C),
    {preferredTargets:['lw-dlam','lw-dnu']}),
  prod(['lw-dnu','lw-coherence'],[1,1],1/C),prod(['lw-dnu','lw-time'],[1,1])
 ],[output('lw-coherence','Cohérence (c / Δν)','m'),output('lw-time','Temps (1 / Δν)','s')],{'lw-lam0':1550e-9},'computeLinewidth');
 // Existing two-way converters get the same unrounded state and input semantics.
 model('converter',[prod(['cv-lam','cv-freq'],[1,1],1e-9/C),prod(['cv-freq','cv-energy'],[1,-1],H)],[],{},null);
 model('power',[
  eq(['pw-mW','pw-dBm'],'pw-dBm',v=>10*Math.log10(pos(v['pw-mW'])),{'pw-dBm':[-3000,3000]}, {'pw-mW':v=>10**(v['pw-dBm']/10)}),
  eq(['pw-mW','pw-W'],'pw-W',v=>nn(v['pw-mW'])/1000,{'pw-mW':[0,1e30],'pw-W':[0,1e30]})
 ],[],{},null);
 model('loss',[eq(['ls-T','ls-dB'],'ls-dB',v=>-10*Math.log10(range(v['ls-T'],1e-300,100)/100),{'ls-dB':[0,3000],'ls-T':[1e-300,100]}, {'ls-T':v=>100*10**(-v['ls-dB']/10)})],[],{},null);
 return models;
}
// Secondary readouts retain the historical assumptions and constants. Their
// units are explicit here; presentation code never derives physics from SVGs.
function derivedResults(id,values) {
 const v=values,result={};
 const put=(key,keys,calculate)=>{if(keys.every(k=>Number.isFinite(v[k])))try{const n=calculate();if(Number.isFinite(n))result[key]=n;}catch{}};
 const {positive:pos,nonnegative:nn}=Relations;
 if(id==='lens'&&v['ln-image']!==0)put('ln-magnification',['ln-s','ln-image'],()=>-v['ln-image']/v['ln-s']);
 if(id==='pulsedmg') {
  put('pl-duty',['pl-f','pl-tau'],()=>nn(v['pl-f'])*pos(v['pl-tau']));
  put('pl-period',['pl-f'],()=>1/pos(v['pl-f'])); // s
 }
 if(id==='pumpabs') {
  const absorption=()=>nn(v['pa-alpha'])*nn(v['pa-L']);
  put('pa-totalabs',['pa-alpha','pa-L'],()=>absorption()*10/Math.log(10)); // dB
  put('pa-fraction',['pa-alpha','pa-L'],()=>-Math.expm1(-absorption())*100); // %
  put('pa-residual',['pa-Pp','pa-alpha','pa-L'],()=>nn(v['pa-Pp'])*Math.exp(-absorption())); // W
  put('pa-absorbed',['pa-Pp','pa-alpha','pa-L'],()=>nn(v['pa-Pp'])*(-Math.expm1(-absorption()))); // W
 }
 if(id==='satpower') {
  const photon=()=>6.626e-34*3e8/pos(v['sp-lam']);
  put('sp-area',['sp-mfd'],()=>Math.PI*(pos(v['sp-mfd'])/2)**2*1e12); // µm²
  put('sp-photon',['sp-lam'],photon); // J
  put('sp-intensity',['sp-lam','sp-sigma','sp-tau'],()=>photon()/(pos(v['sp-sigma'])*pos(v['sp-tau']))*1e-4); // W/cm²
  put('sp-fluence',['sp-lam','sp-sigma'],()=>photon()/pos(v['sp-sigma'])*1e-4); // J/cm²
 }
 if(id==='dispersion') {
  put('dp-spectral',['dp-D','dp-L','dp-dlam'],()=>Math.abs(v['dp-D'])*nn(v['dp-L'])*nn(v['dp-dlam'])); // s, non-TL estimate
  put('dp-length',['dp-tau0','dp-beta2'],()=>pos(v['dp-tau0'])**2/(4*Math.log(2)*Math.abs(v['dp-beta2']))); // m; FWHM input
  if(dispersionProfileValid(v))put('dp-factor',['dp-out','dp-tau0'],()=>Math.max(1,v['dp-out']/v['dp-tau0']));
 }
 return result;
}
function curveInverse(data,column,target,divideByWavelength=false) {
 const roots=[];let continuum=false;
 for(let i=1;i<data.length;i++) {
  const [x0,x1]=[data[i-1][0],data[i][0]],a=(data[i][column]-data[i-1][column])/(x1-x0),b=data[i-1][column]-a*x0;
  const denominator=divideByWavelength?target-a:a;
  const numerator=divideByWavelength?b:target-b;
  if(denominator===0 && numerator===0){continuum=true;continue;}
  const x=numerator/denominator;
  if(Number.isFinite(x)&&x>=x0-1e-9&&x<=x1+1e-9&&!roots.some(v=>Math.abs(v-x)<1e-7))roots.push(x);
 }
 if(continuum||roots.length>1)throw Error('Plusieurs longueurs d’onde possibles.');
 if(!roots.length)throw Error('Aucune solution dans la courbe importée.');
 return roots[0];
}
function createCurveModels(source) {
 const models = new Map();
 const R=Relations,{equation:eq,product:prod,positive:pos,interval:range}=R;
 const dataset=()=>validateDataset(typeof source==='function'?source():source);
 const curve=(wl,column)=>interpolate(dataset().data,wl,column);
 const invert=(column,target,divide=false)=>curveInverse(dataset().data,column,target,divide);
 const add=(name,anchor,relations,outputs,render)=>models.set(name,{anchor,relations,outputs,render,defaults:{},given:{},order:[]});
 const out=(id,label,unit)=>({id,label,unit,scale:1});
 add('cross-lookup','lkp-wl',[
  eq(['lkp-wl','lkp-abs'],'lkp-abs',v=>curve(v['lkp-wl'],1),{}, {'lkp-wl':v=>invert(1,v['lkp-abs'])}),
  eq(['lkp-wl','lkp-em'],'lkp-em',v=>curve(v['lkp-wl'],2),{}, {'lkp-wl':v=>invert(2,v['lkp-em'])})
 ],[out('lkp-abs','Absorption','courbe'),out('lkp-em','Émission','courbe')],'doLookup');
 add('cross-ratio','rat-wl1',[
  eq(['rat-wl1','rat-wl2','rat-alpha1','rat-alpha2'],'rat-alpha2',v=>pos(v['rat-alpha1'])*curve(v['rat-wl2'],1)/pos(curve(v['rat-wl1'],1)),{}, {
   'rat-wl1':v=>invert(1,v['rat-alpha1']*curve(v['rat-wl2'],1)/pos(v['rat-alpha2'])),
   'rat-wl2':v=>invert(1,v['rat-alpha2']*curve(v['rat-wl1'],1)/pos(v['rat-alpha1']))
  })
 ],[out('rat-alpha2','Absorption à λ₂','dB/m')],'doRatio');
 add('cross-efficiency','eff-wl1',[
  eq(['eff-wl1','eff-wl2','eff-eta1','eff-eta2'],'eff-eta2',v=>range(v['eff-eta1'],0,100)*curve(v['eff-wl2'],2)/pos(curve(v['eff-wl1'],2))*pos(v['eff-wl1'])/pos(v['eff-wl2']),{'eff-eta1':[0,100],'eff-eta2':[0,100]}, {
   'eff-wl1':v=>invert(2,v['eff-eta1']*curve(v['eff-wl2'],2)/(pos(v['eff-eta2'])*pos(v['eff-wl2'])),true),
   'eff-wl2':v=>invert(2,v['eff-eta2']*curve(v['eff-wl1'],2)/(pos(v['eff-eta1'])*pos(v['eff-wl1'])),true)
  })
 ],[out('eff-eta2','Rendement à λ₂','%')],'doConvEff');
 add('cross-density','ngm-wlcal',[
  eq(['ngm-wlcal','ngm-sigcal'],'ngm-sigcal',v=>{if(dataset().unit!=='×10⁻²⁵ m²')throw Error('Section efficace absolue nécessaire.');return curve(v['ngm-wlcal'],1);},{},{'ngm-wlcal':v=>invert(1,v['ngm-sigcal'])}),
  prod(['ngm-acal','ngm-sigcal','ngm-density'],[1,-1,-1],Math.log(10)),
  prod(['ngm-alpha','ngm-sigma','ngm-density'],[-1,1,1],1/Math.log(10))
 ],[out('ngm-density','N × Γ','×10²⁴ m⁻³')],'doNGamma');
 return models;
}

function validateDataset(source) {
 if(!source || source.placeholder || !Array.isArray(source.data) || source.data.length<2 || source.data.length>10000)throw Error('Importez une courbe.');
 let previous=0;
 for(const row of source.data){
  if(!Array.isArray(row)||row.length!==3||!row.every(Number.isFinite)||row[0]<=previous||row[1]<0||row[2]<0)throw Error('Courbe invalide.');
  previous=row[0];
 }
 if(!['×10⁻²⁵ m²','dB/m','rel.'].includes(source.unit))throw Error('Unité de courbe inconnue.');
 return source;
}
function interpolate(data,wavelength,column) {
 if(![1,2].includes(column) || !Number.isFinite(wavelength) || wavelength<data[0][0] || wavelength>data[data.length-1][0])throw Error('Hors de la courbe importée.');
 for(let i=1;i<data.length;i++)if(wavelength<=data[i][0]){
  const a=data[i-1],b=data[i];return a[column]+(b[column]-a[column])*(wavelength-a[0])/(b[0]-a[0]);
 }
 throw Error('Hors de la courbe importée.');
}
function relationsFor(id,model,options={}) {
 if(id!=='lens')return model.relations;
 const mode=options.lensMode||'ray',index=['ray','focus','collim'].indexOf(mode);
 if(index<0)throw Error('Mode de lentille inconnu.');
 return [model.relations[index]];
}
function getModel(id,options={}) {
 const model=(id.startsWith('cross-')?createCurveModels(options.curves):createModels(options)).get(id);
 if(!model)throw Error('Outil inconnu : '+id);
 return model;
}
function consistentAnswer(answers) {
 if(answers.some(v=>Math.abs(v-answers[0])>1e-9*Math.max(Math.abs(v),Math.abs(answers[0]),1e-300)))throw Error('Relations incompatibles.');
 return answers[0];
}
function solveDispersionTarget(equations,relations,target,values) {
 // A separate signed measurement can resolve an ambiguity of the duration
 // equation. Check every determined answer before accepting that measurement.
 const answers=[];let ambiguity;
 for(const equation of equations)try{answers.push(equation.solve(target,values));}
 catch(error){if(!error.indeterminate)throw error;ambiguity=error;}
 if(answers.length)return consistentAnswer(answers);
 const given={...values};delete given[target];
 const result=relations.solveState(given,Object.keys(given));
 const held=Object.keys(given).every(k=>result.values[k]===given[k]||sameConvertedQuantity(result.values[k],given[k]));
 if(held&&Number.isFinite(result.values[target]))return result.values[target];
 if(ambiguity)throw ambiguity;
 if(result.errors.length)throw Error(result.errors[0].message);
 throw Error('Données insuffisantes pour cette grandeur.');
}
function solve(id,target,values,options={}) {
 const model=getModel(id,options);
 const equations=relationsFor(id,model,options).filter(r=>r.keys.includes(target)&&r.keys.every(k=>k===target||Number.isFinite(values[k])));
 if(id==='dispersion')return solveDispersionTarget(equations,model.relations,target,values);
 if(equations.length)return consistentAnswer(equations.map(r=>r.solve(target,{...values})));
 // A QUANTITY REACHED THROUGH ANOTHER ONE. Since the second 22 November series the pump
 // model holds the absorbed pump as a key of its own — a measured residual pump has to
 // give it without α or L — so the converted signal from P_p, α, L and η now takes two
 // relations, where it used to take one. The public answer must not depend on how a model
 // splits its physics: propagate, and accept the target only if every value given is
 // still the value given, as the dispersion path above already requires.
 const given={...values};delete given[target];
 const result=Relations.solve(given,Object.keys(given),relationsFor(id,model,options));
 const held=Object.keys(given).every(k=>result.values[k]===given[k]||
  Math.abs(result.values[k]-given[k])<=1e-12*Math.max(Math.abs(given[k]),1e-300));
 if(held&&Number.isFinite(result.values[target]))return result.values[target];
 const reason=result.errors.find(error=>error.target===target)||result.errors[0];
 if(held&&reason)throw Error(reason.message);
 throw Error('Données insuffisantes pour cette grandeur.');
}
function propagate(id,state,options={}) {
 const model=getModel(id,options);
 return Relations.solve(state.given||{},state.order||[],relationsFor(id,model,options),state.source);
}
return Object.freeze({version:'0.14.0',createModels,createCurveModels,curveInverse,validateDataset,interpolate,relationsFor,solve,propagate,derivedResults,lensAtFocus,dispersionDurationsValid,dispersionProfileValid,relations:Relations,diagnostics:Diagnostics});
})(typeof module!=='undefined'&&module.exports?require('./relations.js'):LabtoolsRelations,
 typeof module!=='undefined'&&module.exports?require('./diagnostics.js'):LipDiagnostics);
if(typeof module!=='undefined'&&module.exports)module.exports=LipEngine;
