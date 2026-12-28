// Check the reusable diagnostic API, inverse branches and parity with the read-only historical equations/renderers.
// Numerical fixtures are development-only; this file is never packaged in the APK or the public engine.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const acorn=require('/usr/share/nodejs/acorn');
const root=path.resolve(__dirname,'../../../..');
const engineFile=path.join(root,'engines/javascript/diagnostics.js'),D=require(engineFile);
const Engine=require(path.join(root,'engines/javascript'));
const adapters=fs.readFileSync(path.join(__dirname,'../diagnostics-adapter.js'),'utf8');
let checks=0;
function near(actual,expected,name) {
  if(expected===null){assert.equal(actual,null,name);checks++;return;}
  assert(Number.isFinite(actual),name+' finite');
  assert(Math.abs(actual-expected)<=1e-10*Math.max(Math.abs(actual),Math.abs(expected),1e-300),name+': '+actual+' != '+expected);checks++;
}
function error(action,code){assert.throws(action,e=>e instanceof D.DiagnosticError&&e.code===code);checks++;}
assert(!/\b(document|window|localStorage|sessionStorage)\b/.test(fs.readFileSync(engineFile,'utf8')));checks++;
assert.equal(D.version,'0.6.0');checks++;
assert.equal(Engine.diagnostics,D);checks++;
const normal=D.fresnel({incidentIndex:1,transmittedIndex:1.5,incidentDegrees:0});
near(normal.reflectanceS,.04,'Normal Fresnel s');near(normal.reflectanceP,.04,'Normal Fresnel p');near(normal.transmittance,.96,'Normal transmission');
near(normal.brewsterDegrees,56.309932474020215,'Brewster reference');
const tir=D.fresnel({incidentIndex:1.5,transmittedIndex:1,incidentDegrees:60});
near(tir.reflectance,1,'Total reflection');near(tir.transmittedDegrees,null,'No transmitted ray');
error(()=>D.solve('fresnel','incidentDegrees',{incidentIndex:1.5,transmittedIndex:1,reflectance:1}),'AMBIGUOUS');
error(()=>D.solve('fresnel','incidentDegrees',{incidentIndex:1,transmittedIndex:1,reflectance:0}),'AMBIGUOUS');
for(const incidentDegrees of [10,40,70]) {
  const input={incidentIndex:1,transmittedIndex:1.5,incidentDegrees},r=D.fresnel(input);
  near(D.solve('fresnel','incidentDegrees',{incidentIndex:1,transmittedIndex:1.5,reflectanceS:r.reflectanceS}),incidentDegrees,'Inverse Fresnel s');
  near(D.solve('fresnel','incidentDegrees',{incidentIndex:1,transmittedIndex:1.5,reflectance:r.reflectance}),incidentDegrees,'Inverse unpolarized reflection');
}
const lowP=D.fresnel({incidentIndex:1,transmittedIndex:1.5,incidentDegrees:30}).reflectanceP;
error(()=>D.solve('fresnel','incidentDegrees',{incidentIndex:1,transmittedIndex:1.5,reflectanceP:lowP}),'AMBIGUOUS');
near(D.solve('fresnel','incidentDegrees',{incidentIndex:1,transmittedIndex:1.5,reflectanceP:lowP},{angleBranch:'below-brewster'}),30,'Explicit Fresnel p branch');
const above=D.solve('fresnel','incidentDegrees',{incidentIndex:1,transmittedIndex:1.5,reflectanceP:lowP},{angleBranch:'above-brewster'});
assert(above>normal.brewsterDegrees);checks++;
near(D.fresnel({incidentIndex:1,transmittedIndex:1.5,incidentDegrees:above}).reflectanceP,lowP,'Second p branch');
near(D.solve('fresnel','transmittedIndex',{incidentIndex:1,brewsterDegrees:normal.brewsterDegrees}),1.5,'Index from Brewster');
near(D.solve('fresnel','incidentIndex',{transmittedIndex:1,criticalDegrees:tir.criticalDegrees}),1.5,'Index from critical angle');

const spliceInput={mfd1Micrometres:10,mfd2Micrometres:10,wavelengthMicrometres:1.55,offsetMicrometres:1,angleDegrees:.1,processLossDb:.2};
const joined=D.splice(spliceInput);
near(joined.lossMismatchDb,0,'Identical MFD');near(joined.lossOffsetDb,.17372,'Offset loss reference');
for(const target of ['offsetMicrometres','angleDegrees','processLossDb','wavelengthMicrometres'])near(D.solve('splice',target,{...spliceInput,totalLossDb:joined.totalLossDb}),spliceInput[target],'Splice inverse '+target);
const pmInput={...spliceInput,pm1:true,pm2:true,pmAngleDegrees:30},pm=D.splice(pmInput);
near(pm.lossPmDb,1.2493873660829993,'PM loss at 30 degrees');
error(()=>D.solve('splice','pmAngleDegrees',{...pmInput,totalLossDb:pm.totalLossDb}),'AMBIGUOUS');
near(D.solve('splice','pmAngleDegrees',{...pmInput,totalLossDb:pm.totalLossDb},{pmBranch:'0-90'}),30,'Explicit PM inverse branch');
error(()=>D.solve('splice','pmAngleDegrees',{...spliceInput,totalLossDb:joined.totalLossDb},{pmBranch:'0-90'}),'AMBIGUOUS');
error(()=>D.solve('splice','offsetMicrometres',{...spliceInput,totalLossDb:0}),'NO_SOLUTION');
error(()=>D.solve('splice','mfd2Micrometres',{...spliceInput,totalLossDb:joined.totalLossDb}),'UNSUPPORTED_INVERSE');

const propagationInput={coreIndex:1.5,lengthMetres:299.792458,numericalAperture:.9};
const modal=D.propagation(propagationInput);
near(modal.axialSeconds,1.5e-6,'Axial time reference');near(modal.modal.claddingIndex,1.2,'Cladding index reference');
near(modal.modal.modalSpreadSeconds,3.75e-7,'Modal spread reference');near(modal.modal.extremeRaySeconds,1.875e-6,'Extreme-ray reference');
near(D.solve('propagation','numericalAperture',{...propagationInput,modalSpreadSeconds:3.75e-7}),.9,'Modal inverse NA');
near(D.solve('propagation','lengthMetres',{coreIndex:1.5,numericalAperture:.9,modalSpreadSeconds:3.75e-7}),299.792458,'Modal inverse length');
near(D.solve('propagation','coreIndex',{lengthMetres:299.792458,axialSeconds:1.5e-6}),1.5,'Core index from axial time');
near(D.solve('propagation','coreIndex',{lengthMetres:299.792458,numericalAperture:.9,modalSpreadSeconds:3.75e-7}),1.5,'Core index from modal spread');
near(D.solve('propagation','extremeRaySeconds',propagationInput),1.875e-6,'Extreme-ray result target');
near(D.propagation({coreIndex:1.5,axialSeconds:1.5e-6}).lengthMetres,299.792458,'Axial inverse length');
assert.equal(D.propagation({...propagationInput,numericalAperture:1.5}).modalStatus,'invalid-aperture');checks++;
error(()=>D.solve('propagation','lengthMetres',{coreIndex:1.5,numericalAperture:0,modalSpreadSeconds:0}),'AMBIGUOUS');
error(()=>D.propagation({...propagationInput,axialSeconds:1.5e-6}),'OVERDETERMINED');
error(()=>D.solve('propagation','coreIndex',{lengthMetres:1,numericalAperture:0,modalSpreadSeconds:0}),'AMBIGUOUS');
error(()=>D.solve('propagation','coreIndex',{lengthMetres:1,numericalAperture:0,modalSpreadSeconds:1}),'NO_SOLUTION');
error(()=>D.solve('propagation','coreIndex',{lengthMetres:1,numericalAperture:.1,modalSpreadSeconds:0}),'NO_SOLUTION');
near(D.propagation({...propagationInput,numericalAperture:0}).modal.modalSpreadSeconds,0,'Zero aperture modal limit');
for(const coreIndex of [1.001,1.468,1.8,3]) {
 const p=D.propagation({coreIndex,lengthMetres:123,numericalAperture:.14});
 near(D.solve('propagation','coreIndex',{lengthMetres:123,numericalAperture:.14,modalSpreadSeconds:p.modal.modalSpreadSeconds}),coreIndex,'Modal index inverse physical range');
}
const linkedModal={'pt-L':299.792458,'pt-n':1.5,'pt-na':.9,'pt-dt':3.75e-7};
for(const target of Object.keys(linkedModal))near(Engine.solve('proptime',target,linkedModal),linkedModal[target],'Public modal relation '+target);
let modalState=Engine.propagate('proptime',{given:{'pt-n':1.5,'pt-na':.9,'pt-L':299.792458},order:['pt-n','pt-na','pt-L'],source:'pt-L'});
near(modalState.values['pt-dt'],3.75e-7,'Modal linked forward');near(modalState.values['pt-t'],1.5e-6,'Modal linked axial');
modalState=Engine.propagate('proptime',{given:{...modalState.given,'pt-dt':3.75e-7},order:['pt-n','pt-na','pt-L','pt-dt'],source:'pt-dt'});
near(modalState.values['pt-n'],1.5,'Editing modal result recovers oldest core index');
assert(!Object.hasOwn(modalState.given,'pt-n'));checks++;
modalState=Engine.propagate('proptime',{given:{'pt-n':1.5,'pt-na':.9,'pt-dt':3.75e-7},order:['pt-n','pt-na','pt-dt'],source:'pt-dt'});
near(modalState.values['pt-L'],299.792458,'Modal result alone with generic parameters recovers length');
near(modalState.values['pt-t'],1.5e-6,'Recovered modal length updates axial time');

const bendInput={coreRadiusMicrometres:4.1,numericalAperture:.14,wavelengthNanometres:1550,bendRadiusMetres:.005,turns:3};
const bend=D.bending(bendInput);assert.equal(bend.status,'guided');checks++;
near(D.solve('bending','turns',{...bendInput,lossDbTotal:bend.lossDbTotal}),3,'Bending inverse turns');
near(D.solve('bending','bendRadiusMetres',{...bendInput,attenuationDbPerMetre:bend.attenuationDbPerMetre}),.005,'Bending inverse attenuation per metre');
error(()=>D.solve('bending','bendRadiusMetres',{...bendInput,lossDbTotal:bend.lossDbTotal}),'AMBIGUOUS');
const branch=bendInput.bendRadiusMetres*bend.radiusDecayPerMetre<1?'tight':'loose';
near(D.solve('bending','bendRadiusMetres',{...bendInput,lossDbTotal:bend.lossDbTotal},{radiusBranch:branch}),.005,'Explicit radius branch');
const other=D.solve('bending','bendRadiusMetres',{...bendInput,lossDbTotal:bend.lossDbTotal},{radiusBranch:branch==='tight'?'loose':'tight'});
assert(Math.abs(other-.005)>.00001);checks++;
near(D.bending({...bendInput,bendRadiusMetres:other}).lossDbTotal,bend.lossDbTotal,'Second radius branch');
assert.equal(D.bending({...bendInput,coreRadiusMicrometres:20}).status,'multimode');checks++;
assert.equal(D.bending({...bendInput,numericalAperture:1e-8}).status,'weakly-guided');checks++;
error(()=>D.solve('bending','turns',{...bendInput,coreRadiusMicrometres:20,lossDbTotal:1}),'MODEL_DOMAIN');
error(()=>D.splice({...spliceInput,offsetMicrometres:-1}),'DOMAIN');
error(()=>D.fresnel({incidentIndex:0,transmittedIndex:1,incidentDegrees:0}),'DOMAIN');
error(()=>D.propagation({coreIndex:1.5,lengthMetres:Infinity}),'DOMAIN');
error(()=>D.bending({...bendInput,turns:-1}),'DOMAIN');
error(()=>D.modeField({coreRadiusMicrometres:1e-300,numericalAperture:.1,wavelengthMicrometres:1}),'DOMAIN');
error(()=>D.splice({...spliceInput,mfd1Micrometres:1e308}),'DOMAIN');
error(()=>D.splice({...spliceInput,pm1:'false'}),'DOMAIN');
error(()=>D.propagation({...propagationInput,coreIndex:1e308}),'DOMAIN');
assert.equal(D.splice({...spliceInput,pm1:true,pm2:true,pmAngleDegrees:360}).extinctionRatioDb,Infinity);checks++;

// Obtain the historical functions from the read-only source by AST node names, without copying its presets.
const originalPath=require('path').join(process.env.PHOTONICS_SUITE||require('path').resolve(__dirname,'../../../../../../photonics-suite'),'apps/photonique/photonics_toolbox.html');
if(fs.existsSync(originalPath)) {
 const html=fs.readFileSync(originalPath,'utf8').replace(/<!--[\s\S]*?-->/g,''),definitions=new Map();
 for(const [,attrs,code]of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  if(/\bsrc=/.test(attrs))continue;
  for(const node of acorn.parse(code,{ecmaVersion:'latest'}).body) {
   const name=node.type==='FunctionDeclaration'?node.id.name:node.type==='VariableDeclaration'&&node.declarations.length===1?node.declarations[0].id.name:null;
   if(name)definitions.set(name,code.slice(node.start,node.end));
  }
 }
 const names=['fmtNum','fmtUnit','kpiCard','pill','marcuseWoverA','_J0','_J1','_K0','_K1','FB_NCL','fbMarcuse','fbBending','fbResolveMFD2','fbSpliceLoss','computeSnell','computePropTime','_ptLock','_ptSource'];
 const original=names.map(n=>{assert(definitions.has(n),'Historical definition '+n);return definitions.get(n);}).join('\n');
 const instrumented=original
  .replace("  let p = 'ok', pt = 'Guided';", "  globalThis.numeric={normalizedFrequencyV:V,coreIndex:nco,effectiveIndex:neff,gammaPerMetre:gam,effectiveRadiusMetres:Reff,attenuationDbPerMetre:alpha_dB_m,lossDbPerTurn:alpha_dB_turn,lossDbTotal:alpha_dB_N};\n  let p = 'ok', pt = 'Guided';")
  .replace("  let p = 'ok', pt = 'Negligible loss';", "  globalThis.numeric={lossMismatchDb:L_mfd,lossOffsetDb:L_off,lossAngleDb:L_ang,lossPmDb:L_pm,lossProcessDb:L_process,totalLossDb:L_total,couplingEfficiency:eta_tot,lostPercent:lossPct,averageModeRadiusMicrometres:w};\n  let p = 'ok', pt = 'Negligible loss';")
  .replace('  let p, pt;', '  globalThis.numeric={reflectanceS:Rs,reflectanceP:Rp,reflectance:R,transmittance:T,brewsterDegrees:thB_deg,criticalDegrees:isFinite(thc_deg)?thc_deg:null,transmittedDegrees:isFinite(tht_deg)?tht_deg:null};\n  let p, pt;')
  .replace('  const fmtTime =', '  globalThis.numeric={lengthMetres:L_m,axialSeconds:t_s,velocityMetresPerSecond:v_ms,delayPerMetreSeconds:dpl};\n  const fmtTime =')
  .replace(/(const thetaC[^\n]*\n)/,'$1      globalThis.numeric.modal={claddingIndex:n2,modalSpreadSeconds:dt_s,extremeRaySeconds:tmax,criticalDegrees:thetaC};\n');
 function environment(adapted=false) {
  const nodes=new Map();
  const element=id=>{if(!nodes.has(id))nodes.set(id,{value:'',innerHTML:'',style:{}});return nodes.get(id);};
  const context=vm.createContext({document:{getElementById:element},MathJax:{typesetPromise(){}},LipDiagnostics:D});
  vm.runInContext(adapted?original+'\n'+adapters:instrumented,context);
  for(const [key,value]of Object.entries({'fb-RUnit':.001,'fb-src2':'direct','fb-pm1':'0','fb-pm2':'0','pt-LUnit':1,'pt-tUnit':1e-9}))element(key).value=String(value);
  return {context,nodes,element};
 }
 const scenarios=[
  ['Fresnel normal','computeSnell()',{'sn-n1':1,'sn-n2':1.5,'sn-theta':0},()=>normal],
  ['Fresnel angular','computeSnell()',{'sn-n1':1,'sn-n2':1.5,'sn-theta':45},()=>D.fresnel({incidentIndex:1,transmittedIndex:1.5,incidentDegrees:45})],
  ['Fresnel TIR','computeSnell()',{'sn-n1':1.5,'sn-n2':1,'sn-theta':60},()=>tir],
  ['Fibre bending','fbBending(4.1,.14,1550)',{'fb-R':5,'fb-N':3},()=>bend],
  ['Bend multimode','fbBending(20,.14,1550)',{'fb-R':5,'fb-N':3},null],
  ['Bend weak','fbBending(4.1,1e-8,1550)',{'fb-R':5,'fb-N':3},null],
  ['Bend long radius','fbBending(4.1,.14,1550)',{'fb-R':5000,'fb-N':1},()=>D.bending({...bendInput,bendRadiusMetres:5,turns:1})],
  ['Fibre splice','fbSpliceLoss(4.1,.14,1.55)',{'fb-mfd2':10,'fb-offset':1,'fb-angle':.1,'fb-splice':.2},()=>D.splice({...spliceInput,mfd1Micrometres:D.modeField({coreRadiusMicrometres:4.1,numericalAperture:.14,wavelengthMicrometres:1.55}).modeFieldDiameterMicrometres})],
  ['Fibre PM splice','fbSpliceLoss(4.1,.14,1.55)',{'fb-mfd2':10,'fb-offset':1,'fb-angle':.1,'fb-splice':.2,'fb-pm1':1,'fb-pm2':1,'fb-pmangle':30},()=>D.splice({...pmInput,mfd1Micrometres:D.modeField({coreRadiusMicrometres:4.1,numericalAperture:.14,wavelengthMicrometres:1.55}).modeFieldDiameterMicrometres})],
  ['Fibre second radius','fbSpliceLoss(4.1,.14,1.55)',{'fb-src2':'params','fb-a2':4.2,'fb-na2':.12,'fb-offset':0,'fb-angle':0,'fb-splice':0},null],
  ['Marcuse panel','fbMarcuse(4.1,.14,1.55)',{},null],
  ['Modal propagation','computePropTime()',{'pt-L':299.792458,'pt-n':1.5,'pt-na':.9},()=>modal],
  ['Inverse axial time',"_ptSource='t';computePropTime()",{'pt-t':1500,'pt-n':1.5,'pt-na':.9},()=>D.propagation({coreIndex:1.5,axialSeconds:1500e-9,numericalAperture:.9})],
  ['Modal invalid NA','computePropTime()',{'pt-L':100,'pt-n':1.5,'pt-na':1.6},null],
 ];
 for(const [name,action,inputs,result]of scenarios) {
  const old=environment(),adapted=environment(true);
  for(const env of [old,adapted]){for(const [key,value]of Object.entries(inputs))env.element(key).value=String(value);vm.runInContext(action,env.context);}
  const render=env=>[...env.nodes].filter(([,n])=>n.innerHTML).map(([id,n])=>[id,n.innerHTML]);
  assert.deepEqual(render(adapted),render(old),name+' preserves renderer');checks++;
  if(result){const pure=result(),numbers=old.context.numeric;assert(numbers,name+' instrumentation');for(const [key,value]of Object.entries(numbers)) {
   if(key==='modal'){for(const [modalKey,modalValue]of Object.entries(value))near(pure.modal[modalKey],modalValue,name+' '+modalKey);}
   else near(pure[key],value,name+' '+key);
  }}
 }
 console.log('PASS historical diagnostic formulas and renderers:',scenarios.length,'scenarios');
} else console.log('SKIP historical source parity: source Photonics Toolbox is absent.');
console.log('PASS',checks,'pure diagnostic, inverse and parity checks');
