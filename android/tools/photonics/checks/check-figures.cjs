// Scientific drawing contract: canonical inputs, stable axes during edits, explicit empty states.
// The numerical engines are tested separately; these checks guard the presentation geometry.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const engine=require('../../../../engines/javascript');
const context=vm.createContext({Number,Math,Map,LipEngine:engine});
const draw=expression=>vm.runInContext(expression,context);
let count=0;function check(name,fn){fn();count++;console.log('PASS',name);}
const instrument=require('../web/interactive-figure.js');
check('Coupler surface uses almost the full width with separated output branches',()=>{
 for(const [width,height]of [[280,270],[336,300],[720,290]]){
  const g=instrument.labtoolsCouplerGeometry(width,height);
  assert.equal(g.width,width);assert.equal(g.height,height);
  assert(g.paths.some(p=>p.action==='upper-ratio')&&g.paths.some(p=>p.action==='lower-ratio'));
  assert(g.junction.x>width*.4&&g.junction.x<width*.5);
  assert(g.paths.every(p=>!p.d.includes('NaN')));
 }
});
check('Coupled lower branch follows its canonical power, upper branch the complement',()=>{
 const g=instrument.labtoolsCouplerGeometry(336,300,{'cp-pin':10,'cp-ratio':30,'cp-pc':3,'cp-pt':7});
 const lower=g.paths.find(p=>p.action==='lower-ratio'),upper=g.paths.find(p=>p.action==='upper-ratio');
 assert(lower.width<upper.width);assert.equal(lower.color,'lower');assert.equal(upper.color,'upper');
});
check('Instrument annotations round only presentation values',()=>{
 assert.equal(instrument.labtoolsInstrumentNumber(35.264389682754654),'35,26');
 assert.equal(instrument.labtoolsInstrumentNumber(null),'…');
});
context.labtoolsInstrumentNumber=instrument.labtoolsInstrumentNumber;
vm.runInContext(fs.readFileSync(path.join(__dirname,'../web/interactive-figure.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../web/instrument-diagrams.js'),'utf8'),context);
const registry=draw('LabtoolsInstrumentRegistry');
const diagramValues={
 'pa-Pp':20,'pa-residual':5,'pa-outpower':12,'pa-alpha':.5,'pa-L':2,'pa-eta':.8,
 'pl-tau':1e-9,'pl-ppk':10000,'pl-pavg':2,'pl-f':2e5,'pl-E':1e-5,
 'lw-dnu':1e10,'lw-lam0':1.55e-6,'lw-dlam':8e-11,'lw-coherence':.03,'lw-time':1e-10,
 'dp-tau0':2e-12,'dp-out':4e-12,'dp-L':100,'dp-beta2':-2e-26,'dp-D':17e-6,'dp-lam':1.55e-6,
 'sp-lam':1e-6,'sp-mfd':8e-6,'sp-gamma':.8,'sp-sigma':1e-25,'sp-tau':1e-3,'sp-result':.1,
 'gb-w0':100,'gb-zr':.03,'gb-z':.02,'gb-wz':120,'gb-div':.003,'gb-lam':1000,'gb-mfd':6,'gb-fcol':.02,'gb-wout':2000,
 'ln-f':.1,'ln-s':.2,'ln-image':.2,'ln-gf':.02,'ln-lam':1000,'ln-wL':2,'ln-waist':5,'ln-mfd':6,'ln-diameter':4,
 'fb-a':4,'fb-na':.12,'fb-lam':1550,'fb-v':1.9,'fb-mfd':10,'fb-R':.03,'fb-N':2,'fb-mfd2':9,'fb-offset':.5,'fb-angle':1,'bend-loss':.1,'splice-loss':.05,
 'pt-L':20,'pt-n':1.468,'pt-na':.14,'pt-t':1e-7,'pt-dt':5e-10,
 'sn-n1':1,'sn-n2':1.5,'sn-theta':45,'sn-out':28.1255,'fresnel-R':5,'fresnel-T':95,
 'sbs-L':100,'sbs-leff':99.7,'sbs-mfd':8,'sbs-alpha':.2,'sbs-threshold':.2,
 'srs-L':100,'srs-leff':99.7,'srs-mfd':8,'srs-alpha':.2,'srs-threshold':2,
 'eb-Fin':2,'eb-fout':4,'eb-fsat':8,'eb-gain':2,'eb-eout':.001,
};
context.diagramValues=diagramValues;
function geometry(kind,opts={},data=diagramValues,domains={},width=336,height=320){context.drawArgs={kind,opts,data,domains,width,height};return draw('labtoolsDiagramGeometry(drawArgs.kind,drawArgs.width,drawArgs.height,drawArgs.data,drawArgs.opts,drawArgs.domains)');}
vm.runInContext(fs.readFileSync(path.join(__dirname,'../web/linked-calculators.js'),'utf8'),context);
const defaults=draw('LabtoolsPlotDefaults');
function initialValues(tool) {
 const given={...engine.createModels().get(tool).defaults,...defaults[tool]};
 const result=engine.propagate(tool,{given,order:Object.keys(given)});
 assert.deepEqual(result.errors,[],tool);
 return result.values;
}
function snapshot(tool,values,unit={label:'ps',factor:1e-12}) {
 const panel={contains:()=>true};
 context.document={getElementById:id=>id==='panel-'+tool?panel:null};
 context.LabtoolsFields=new Map(Object.entries(values).map(([key,value])=>[key,{
  getBase:()=>value,select:{value:unit.factor,selectedOptions:[{textContent:unit.label}]},
 }]));
 return context.labtoolsInstrumentSnapshot(tool);
}
check('Initial theoretical curves have usable physical inputs and finite results',()=>{
 const spectrum=initialValues('linewidth');
 assert(Math.abs(spectrum['lw-dnu']/1e9-124.78354)<.001);
 assert(geometry('spectrum',{},spectrum).paths.some(p=>p.action==='lw-dnu'));
 const dispersion=initialValues('dispersion');
 assert(dispersion['dp-out']>1.5*dispersion['dp-tau0']);
 const profiles=geometry('dispersion',{},dispersion).paths.filter(p=>['dp-tau0','dp-out'].includes(p.action)&&p.color==='object');
 assert.equal(profiles.length,2);assert.notEqual(profiles[0].d,profiles[1].d);
 const beam=initialValues('gbeam');assert(beam['gb-wz']>beam['gb-w0']);
 assert(geometry('gaussian',{view:'propagation'},beam).paths.filter(p=>p.action==='gb-w0').length>=2);
 const energy=initialValues('energy');assert(energy['eb-fout']>energy['eb-Fin']);
 for(const id of ['cross-lookup','cross-ratio','cross-efficiency','cross-density'])assert(!defaults[id]);
});
check('Spectrum and dispersion units change their tick values while keeping the physical profile',()=>{
 for(const [kind,key,unit,factor] of [['spectrum','frequencyUnit','GHz',1e9],['dispersion','durationUnit','ps',1e-12]]){
  const first=geometry(kind,{[key]:{label:unit,factor}});
  const other=geometry(kind,{[key]:{label:'base',factor:1}});
  assert.deepEqual(first.paths,other.paths);
  assert(first.marks.some(m=>m.text?.endsWith(unit)));
  assert(other.marks.some(m=>m.text?.endsWith('base')));
  const labels=g=>g.marks.filter(m=>m.attrs?.y===g.height*.8).map(m=>m.text);
  assert.equal(labels(first).length,2);assert.notDeepEqual(labels(first),labels(other));
 }
});
check('Spectral shape and width change the curve on a retained axis',()=>{
 const domains={},gauss=geometry('spectrum',{shape:'gauss'},diagramValues,domains);
 const lorentz=geometry('spectrum',{shape:'lorentz'},diagramValues,domains);
 const narrower=geometry('spectrum',{shape:'lorentz'},{...diagramValues,'lw-dnu':5e9},domains);
 const profile=g=>g.paths.find(p=>p.action==='lw-dnu').d;
 assert.notEqual(profile(gauss),profile(lorentz));assert.notEqual(profile(narrower),profile(lorentz));
});
check('A shorter or erased dispersion output preserves the input and axes until valid durations restore both profiles',()=>{
 const tool='dispersion',given={...engine.createModels().get(tool).defaults,...defaults[tool]},order=Object.keys(given);
 let state=engine.propagate(tool,{given,order}),domains={};
 for(const [value,valid] of [[1e-12,false],[15e-12,true],[0,false],[5e-12,true],[5e-12*(1-16*Number.EPSILON),false]]){
  state=engine.propagate(tool,{given:{...state.given,'dp-out':value},order:[...order,'dp-out'],source:'dp-out'});
  assert.equal(state.values['dp-out'],value);assert.equal(state.values['dp-tau0'],5e-12);
  if(valid){
   assert.deepEqual(state.errors,[]);
   const v=state.values,physical=Math.hypot(v['dp-tau0'],4*Math.LN2*v['dp-beta2']*v['dp-L']/v['dp-tau0']);
   assert(Math.abs(physical-value)<1e-15*value);
  }else assert(state.errors.length&&state.errors.every(e=>!Object.hasOwn(state.values,e.target)));
  const snap=snapshot(tool,state.values,{label:'ns',factor:1e-9});
  assert.equal(Boolean(snap.diagnosticError),!valid);
  const g=geometry(tool,snap.options,snap.values,domains,360,270);
  assert(g.paths.some(p=>!p.action&&p.color==='axis'));
  assert(g.marks.some(m=>m.text==='t · ns'));
  assert(g.paths.some(p=>p.action==='dp-tau0'&&p.dashed));
  assert.equal(g.paths.some(p=>p.action==='dp-out'),valid);
  for(const p of g.paths.filter(p=>p.action)){
   const points=p.d.match(/-?[\d.]+/g).map(Number);
   for(let i=0;i<points.length;i+=2){
    assert(points[i]>=360*.10-.001&&points[i]<=360*.94+.001);
    assert(points[i+1]>=270*.24-.001&&points[i+1]<=270*.67+.001);
   }
  }
 }
 const partial=geometry(tool,{}, {'dp-tau0':5e-12},domains);
 assert(partial.paths.some(p=>p.action==='dp-tau0'));assert(!partial.paths.some(p=>p.action==='dp-out'));
 const equal=geometry(tool,{}, {'dp-tau0':1.013*1e-12,'dp-out':.001013*1e-9},domains);
 assert.deepEqual(equal.paths.find(p=>p.action==='dp-tau0').d,equal.paths.find(p=>p.action==='dp-out').d);
});
function checkDispersionDisplay(values,valid) {
 const fields=Object.fromEntries([...registry.dispersion.fields,'dp-gdd'].map(key=>[key,values[key]??null]));
 const snap=snapshot('dispersion',fields),drawing=geometry('dispersion',snap.options,snap.values);
 assert(drawing.paths.some(p=>p.color==='axis'&&!p.action));
 assert(drawing.paths.some(p=>p.action==='dp-tau0'&&p.dashed));
 assert.equal(drawing.paths.some(p=>p.action==='dp-out'),valid);
 assert.equal(Boolean(snap.diagnosticError),!valid);
 const factor=engine.derivedResults('dispersion',fields)['dp-factor'];
 assert.equal(factor,valid?Math.max(1,fields['dp-out']/fields['dp-tau0']):undefined);
}
check('Confirming zero dispersion suppresses impossible broadening until the output is corrected',()=>{
 const given={...engine.createModels().get('dispersion').defaults,...defaults.dispersion};
 let order=Object.keys(given),state=engine.propagate('dispersion',{given,order});
 function edit(key,value) {
  order=order.filter(k=>k!==key).concat(key);
  state=engine.propagate('dispersion',{given:{...state.given,[key]:value},order,source:key});
 }
 edit('dp-D',0);edit('dp-tau0',5e-12);edit('dp-out',15e-12);
 assert.equal(state.values['dp-D'],0);assert.equal(state.values['dp-tau0'],5e-12);
 assert.equal(state.values['dp-out'],15e-12);assert(state.errors.length);
 checkDispersionDisplay(state.values,false);
 edit('dp-out',5e-12);
 assert.equal(state.values['dp-tau0'],5e-12);assert.equal(state.values['dp-out'],5e-12);
 checkDispersionDisplay(state.values,true);
});
check('A vanishing medium or incompatible signed GDD suppresses the output but an unresolved sign permits it',()=>{
 const widths={'dp-tau0':5e-12,'dp-out':15e-12};
 for(const key of ['dp-D','dp-beta2','dp-L','dp-gdd'])checkDispersionDisplay({...widths,[key]:0},false);
 checkDispersionDisplay({...widths,'dp-gdd':1e-24},false);
 checkDispersionDisplay({...widths,'dp-L':1000},true);
 const magnitude=5e-12*Math.sqrt((15e-12)**2-(5e-12)**2)/(4*Math.LN2);
 for(const sign of [-1,1])checkDispersionDisplay({...widths,'dp-gdd':sign*magnitude},true);
});
check('Registry covers every optical toolbox family besides the preserved coupler',()=>assert.deepEqual(Object.keys(registry).sort(),['pumpabs','pulsedmg','linewidth','dispersion','satpower','gbeam','lens','fibre','proptime','snell','sbs','srs','energy'].sort()));
for(const [id,definition]of Object.entries(registry))check(id+' geometry: canonical actions, finite coordinates, empty state and all views',()=>{
 const views=definition.views?.map(pair=>({view:pair[0]}))||[{}];
 const allowed=new Set([...definition.fields,...definition.derived||[],definition.selector]);
 for(const opts of views)for(const textScale of [1,2])for(const [width,height]of [[280,270],[388,440],[760,300]])for(const data of [{},diagramValues]){
  const g=geometry(definition.kind,{...opts,textScale},data,{},width,height);
  for(const p of g.paths)assert.doesNotMatch(p.d,/NaN|Infinity|undefined/,id);
  for(const p of g.paths.filter(p=>p.action))assert(allowed.has(p.action),id+' touch action '+p.action);
  for(const m of g.marks)for(const [key,value]of Object.entries(m.attrs))if(typeof value==='number')assert(Number.isFinite(value),id+' mark '+key);
 }
});
const shape=g=>JSON.stringify(g.paths);
check('Schematic pulse spacing and widths survive all edits, including empty input and dBm',()=>{
 const shapes=[];
 for(const profile of ['gauss','rect']){
  const domains={},baseline=geometry('pulse',{shape:profile},{},domains);
  // The interior edits the ENERGY now, never the profile: the profile is a field of the
  // toolbar, and a figure that changed it made the FWHM dimension across it unreachable.
  assert.equal(baseline.paths.filter(p=>p.action==='pl-E'&&p.area).length,2);
  assert.equal(baseline.paths.filter(p=>p.action==='pl-shape').length,0);
  assert(baseline.paths.some(p=>p.action==='pl-ppk'));
  // The peak is a dot, not a dimension line reaching the right-hand axis.
  const crest=baseline.paths.find(p=>p.action==='pl-ppk');
  assert(crest.d.includes(' a')&&crest.d.split(/[Mm]/).length===2,'La crête doit être un point');
  assert(!baseline.marks.some(m=>m.text==='Crête'));
  // The period is named on the drawing, and the name is a target: it opens the repetition.
  assert(baseline.marks.some(m=>m.text==='T = 1/f'&&m.action==='pl-f'));
  // Every path is immobile now, the average-power line included: since the second 22
  // November series it is drawn ALWAYS, at the average of the drawn train, and no
  // longer at the real duty cycle, which put it on the time axis.
  for(const prf of [100,1,100])for(const power of [0,10,10000]){
   const actual=geometry('pulse',{shape:profile,powerUnit:'dBm'},{'pl-f':prf,'pl-ppk':power,'pl-tau':1/prf,'pl-pavg':power/2},domains);
   assert.deepEqual(actual,baseline);
  }
  // ℓouis: « ajouter sur le schéma le trait pointillé représentant la puissance moyenne ».
  // Drawn with nothing known, dashed, in the ink of what enters a value.
  const average=v=>geometry('pulse',{shape:profile},v,domains).paths.filter(q=>q.action==='pl-pavg');
  for(const values of [{},{'pl-ppk':10},{'pl-pavg':5},{'pl-ppk':10,'pl-pavg':1e-3}]){
   const found=average(values);
   assert.equal(found.length,1,'the average-power line must be drawn for '+JSON.stringify(values));
   assert(found[0].dashed,'La puissance moyenne doit être en pointillés');
   assert.equal(found[0].color,'handle');
  }
  assert(baseline.marks.some(m=>m.action==='pl-pavg'),'the average power is named on the drawing');
  // ITS HEIGHT IS TRUE OF THE DRAWING: over one period, the rectangle under the line has
  // the area of the drawn pulse. Measured by integrating the drawn outline itself, not by
  // re-using the formula of the geometry.
  const pulse=baseline.paths.find(q=>q.action==='pl-E'&&q.area);
  const outline=[...pulse.d.matchAll(/([\d.]+) ([\d.]+)/g)].map(m=>[Number(m[1]),Number(m[2])]);
  const ground=Math.max(...outline.map(([,y])=>y)),top=Math.min(...outline.map(([,y])=>y));
  let area=0;for(let i=1;i<outline.length;i++)area+=(outline[i][0]-outline[i-1][0])*((ground-outline[i][1])+(ground-outline[i-1][1]))/2;
  const period=baseline.paths.find(q=>q.action==='pl-f');
  const [left,right]=[...period.d.matchAll(/M([\d.]+) [\d.]+ L([\d.]+)/g)][0].slice(1).map(Number);
  const level=Number(/M[\d.]+ ([\d.]+)/.exec(average({})[0].d)[1]);
  const expected=ground-area/(right-left);
  assert(Math.abs(level-expected)<.02*(ground-top),
   profile+': the line sits at '+level.toFixed(2)+', the drawn train averages '+expected.toFixed(2));
  assert(level<ground-.1*(ground-top)&&level>ground-.5*(ground-top),'the line must stand clear of the axis');
  shapes.push(shape(baseline));
 }
 assert.notEqual(shapes[0],shapes[1]);
});
check('Pulse energy shades one pulse once known and labels the area',()=>{
 for(const profile of ['rect','gauss']){
  const build=value=>geometry('pulse',{shape:profile},{'pl-E':value});
  const shaded=g=>g.marks.filter(m=>m.attrs.class==='instrument-pulse-energy');
  assert.equal(shaded(build(null)).length,0);
  const pulse=build(1e-6);
  assert.equal(shaded(pulse).length,1);
  assert.equal(shaded(pulse)[0].attrs.d,pulse.paths.find(p=>p.action==='pl-E').d+' Z');
  // The area is named E inside the pulse, and the name opens the energy.
  assert(pulse.marks.some(m=>m.text==='E'&&m.action==='pl-E'));
 }
});
check('Each visible coil turn selects the radius in bend view',()=>{
 const coil=geometry('fibre',{view:'bend'},{...diagramValues,'fb-N':3});
 const turns=coil.paths.filter(p=>p.d.includes(' a'));
 assert.equal(turns.length,4);
 assert(turns.every(p=>p.action==='fb-R'));
});
check('Object at the focal plane produces parallel rays without a finite image',()=>{
 const slope=p=>{const [x,y,xx,yy]=p.d.match(/[-+]?[\d.]+/g).map(Number);return (yy-y)/(xx-x);};
 for(const [f,s] of [[.05,.05],[350*1e-3,.35],[175*1e-3,.175],[-350*1e-3,-.35],[10.13*.001,1.013*.01],[-1.013*.01,-10.13*.001]]){
  const inf=geometry('lens',{}, {'ln-f':f,'ln-s':s});
  assert.match(snapshot('lens',{'ln-f':f,'ln-s':s}).diagnosticNote,/infini/);
  const rays=inf.paths.filter(p=>p.color==='object'&&!p.dashed&&!p.action);
  assert.equal(rays.length,2);assert(Math.abs(slope(rays[0])-slope(rays[1]))<1e-4);
  assert(!inf.paths.some(p=>p.action==='ln-image'));
  for(const distance of [s-.00001,s+.00001]){
   const values={'ln-f':f,'ln-s':distance};
   values['ln-image']=engine.solve('lens','ln-image',values);
   assert(geometry('lens',{},values).paths.some(p=>p.action==='ln-image'));
  }
 }
 assert(!geometry('lens',{}, {'ln-f':.05}).paths.some(p=>p.color==='object'&&!p.action));
});
check('Finite imposed image retains its marker, sign and diagnostic even when the calculated object rounds to the focal plane',()=>{
 for(const image of [1e6,-1e6,1e16,-1e16]){
  const given={'ln-f':.05,'ln-image':image},computed=engine.propagate('lens',{given,order:Object.keys(given),source:'ln-image'});
  const values={...computed.values,...engine.derivedResults('lens',computed.values)};
  const note=snapshot('lens',values).diagnosticNote;
  const g=geometry('lens',{},values);
  assert(g.paths.some(p=>p.action==='ln-image'&&p.dashed===(image<0)));
  for(const p of g.paths)assert.doesNotMatch(p.d,/Infinity|NaN/);
  assert.doesNotMatch(note,/infini/);assert.match(note,image<0?/image virtuelle/:/image réelle/);
  if(Math.abs(image)===1e16)assert.match(note,/précision numérique/);
 }
});
check('Both focal planes are drawn, dashed, with or without an object',()=>{
 // ℓouis's ticket of 22 November. The planes sit at ±f of the lens, so they are
 // symmetric about it, and they must be there BEFORE an object is placed — that is the
 // whole point: seeing where the object stands relative to its focal plane.
 const planes=g=>g.paths.filter(p=>p.action==='ln-f'&&p.dashed&&/^M[\d.]+ [\d.]+ V/.test(p.d));
 const abscissa=p=>Number(p.d.match(/^M([\d.]+)/)[1]);
 for(const values of [{'ln-f':.1},{'ln-f':-.1},{'ln-f':.1,'ln-s':.2,'ln-image':.2},
                      {'ln-f':.05,'ln-s':-.10,'ln-image':1/30},{'ln-f':.05,'ln-s':.05}]){
  const g=geometry('lens',{},values);
  const found=planes(g);
  assert.equal(found.length,2,'f='+values['ln-f']+' drew '+found.length+' focal planes');
  const centre=g.width/2;
  const offsets=found.map(p=>abscissa(p)-centre).sort((a,b)=>a-b);
  assert(Math.abs(offsets[0]+offsets[1])<1e-6,
   'the two planes are not symmetric about the lens: '+offsets.join(' and '));
  assert(Math.abs(offsets[1])>8,'the planes collapsed onto the lens: '+offsets.join(' and '));
  for(const p of found)assert.doesNotMatch(p.d,/NaN|Infinity/);
 }
 // No focal length, no planes: a dashed line at an arbitrary place would read as a
 // measurement nobody gave, which is the same rule as the average-power line.
 assert.equal(planes(geometry('lens',{},{})).length,0,'a lens without f draws no plane');
 assert.equal(planes(geometry('lens',{},{'ln-s':.2})).length,0,'an object alone draws no plane');
});
check('Virtual object has incident-ray extensions and a real outgoing image',()=>{
 const g=geometry('lens',{}, {'ln-f':.05,'ln-s':-.10,'ln-image':1/30});
 // Those extensions are CONSTRUCTION, so they are the muted reference ink since
 // 22 November, not the accent: the accent now means « you can change this » in every
 // tool, and nothing a finger cannot edit wears it.
 assert(g.paths.some(p=>p.color==='axis'&&p.dashed&&!p.action),
  'the backward extensions toward a virtual object are drawn and dashed');
 assert(g.paths.some(p=>p.action==='ln-image'&&!p.dashed));
});
check('Gaussian propagation and collimation respond to physical positions and beam size',()=>{
 for(const [view,key,value]of [['propagation','gb-z',.01],['collimation','gb-fcol',.01],['collimation','gb-wout',1000]]){
  const domains={},first=geometry('gaussian',{view},diagramValues,domains);assert.notEqual(shape(geometry('gaussian',{view},{...diagramValues,[key]:value},domains)),shape(first));
 }
});
check('Lens high magnification preserves the unbent central ray',()=>{
 const g=geometry('lens',{mode:'ray'},{...diagramValues,'ln-f':1,'ln-s':1.2,'ln-image':6});
 const object=g.paths.find(p=>p.action==='ln-s').d.match(/M([\d.e+-]+) ([\d.e+-]+) V([\d.e+-]+)/);
 const image=g.paths.find(p=>p.action==='ln-image').d.match(/M([\d.e+-]+) ([\d.e+-]+) V([\d.e+-]+)/);
 const objectHeight=Number(object[2])-Number(object[3]),imageHeight=Number(image[3])-Number(image[2]);
 assert(Math.abs(imageHeight/objectHeight-5)<1e-10);
});
check('Fibre NA=1 terminates on the scene boundary instead of an unbounded tangent',()=>{
 const g=geometry('fibre',{view:'mode'},{...diagramValues,'fb-na':1});
 for(const p of g.paths.filter(p=>p.action==='fb-na'))for(const n of p.d.match(/[-+]?\d+(?:\.\d+)?/g).map(Number))assert(n>=0&&n<=336);
});
check('Fibre modes: ten vignettes at most, the count of the others outside their slots, ten HG modes graded',()=>{
 // Third 22 November series, « Modes de fibres » : « afficher 10 modes LP (et non 5) », and
 // « les 10 premiers modes Hermite-Gauss » for a graded-index fibre.
 const table=require(path.join(__dirname,'../web/lp-modes.js'));
 const vignettes=g=>g.marks.filter(m=>m.tag==='rect'&&/instrument-lp-mode/.test(m.attrs?.class||''));
 const count=g=>g.marks.filter(m=>typeof m.text==='string'&&/^\+\d/.test(m.text));
 const lp=table.labtoolsGuidedLpModes(10.13);assert.equal(lp.length,15);
 const step=geometry('fibre',{view:'mode',lpModes:lp,lpBeyond:true},diagramValues);
 assert.equal(vignettes(step).length,10,'ten LP modes drawn when fifteen are guided');
 const [rest]=count(step);assert(rest&&rest.text==='+5…','the five others counted, the list said incomplete: '+(rest&&rest.text));
 assert(rest.attrs.x<36,'the count sits in the left column, not in a vignette slot: x = '+rest.attrs.x);
 const few=geometry('fibre',{view:'mode',lpModes:table.labtoolsGuidedLpModes(4),lpBeyond:false},diagramValues);
 assert.equal(vignettes(few).length,4);assert.equal(count(few).length,0,'no count when every guided mode is drawn');
 const hg=table.LabtoolsHgModes.map(mode=>({...mode,guided:table.labtoolsHgModeGuided(mode,5)}));
 const graded=geometry('fibre',{view:'mode',profile:'graded',hgModes:hg},diagramValues);
 assert.equal(vignettes(graded).length,10,'the ten HG modes always drawn');
 assert.equal(vignettes(graded).filter(m=>/instrument-mode-unguided/.test(m.attrs.class)).length,hg.filter(m=>!m.guided).length);
});
check('Bend radius and splice offset change their physical geometry',()=>{
 for(const [view,key,value]of [['bend','fb-R',.02],['bend','fb-N',4],['splice','fb-offset',1],['splice','fb-angle',3]]){
  const domains={},first=geometry('fibre',{view},diagramValues,domains);assert.notEqual(shape(geometry('fibre',{view},{...diagramValues,[key]:value},domains)),shape(first));
 }
});
check('Fresnel total reflection draws no transmitted ray or finite transmitted angle',()=>{
 const g=geometry('fresnel',{totalInternalReflection:true},{...diagramValues,'sn-out':null,'sn-theta':60,'fresnel-R':100,'fresnel-T':0});
 assert(!g.paths.some(p=>p.action==='sn-out'));assert(g.marks.some(m=>m.text==='Réflexion totale'));
});
check('An invalid transmitted angle remains editable without drawing an impossible ray',()=>{
 const g=geometry('fresnel',{}, {...diagramValues,'sn-out':100});assert(!g.paths.some(p=>p.action==='sn-out'));
});
check('Virtual image uses outgoing rays and dashed backward continuations',()=>{
 const g=geometry('lens',{mode:'ray'},{...diagramValues,'ln-f':1,'ln-s':.5,'ln-image':-1});
 assert(g.paths.filter(p=>p.color==='object'&&!p.dashed&&!p.action).length>=2);
 assert(g.paths.some(p=>p.color==='object'&&p.dashed&&!p.action),
  'the extensions toward a virtual image stay the object ink, dashed');
});
check('Frantz–Nodvik curve consumes engine samples and marks the current fluence',()=>{
 const g=geometry('energy',{curve:[[0,0],[2,4],[4,7]],xmax:4,ymax:8});
 assert(g.paths.some(p=>p.action==='eb-gain'));
 // Since 22 November the working point is a POINT in the sense of the arbitration —
 // a path marked `point`, carrying the incoming fluence it reads — and no longer a
 // mute circle drawn beside the quantity. ℓouis asked for that placement « à tous les
 // outils », so what is pinned here is the dot carrying its quantity.
 const dot=g.paths.find(p=>p.point);
 assert(dot,'the current fluence is marked by a dot');
 assert.equal(dot.action,'eb-Fin','that dot carries the incoming fluence');
});
check('Power readouts retain zero in dBm instead of discarding minus infinity',()=>assert.equal(instrument.labtoolsInstrumentNumber(-Infinity),'−∞'));
// A graduation never exceeds a signed four-figure mantissa with a two-digit
// exponent — "-9,876e-12" — which is what the reserved plot carries twice.
const GRADUATION_LENGTH=10;
check('Every figure graduation stays short enough for the reserved plot',()=>{
 const energyOptions={curve:[[0,0],[2e5,4e5],[4e5,8e5]],xmax:4e5,ymax:8e5};
 const kinds=[...new Set(Object.values(registry).map(definition=>definition.kind))];
 assert.equal(kinds.length,13,'13 instruments, 13 drawing kinds');
 let graduations=0,longest=0;
 for(const kind of kinds){
  const options=kind==='energy'?energyOptions:kind==='gaussian'?{view:'propagation'}:{};
  for(const mark of geometry(kind,options).marks||[]){
   if(mark.tag!=='text'||mark.attrs?.class!=='instrument-axis-label')continue;
   const label=String(mark.text??'');
   if(!/^[-−0-9]/.test(label))continue;
   // THE RULE, as checks/check-display-prefix.cjs states it on the renderer: a
   // graduation never exceeds the ten characters of a signed four-figure mantissa
   // with an exponent, which is what the 336 px reserved plot carries twice.
   // Measured, so it is the rule and not the axes of the day: today's figures
   // stay inside six characters, a legitimate axis ending at 123450 draws
   // "1,235e+5" (eight) and the longest a graduation can be is "-9,876e-12".
   assert(label.length<=GRADUATION_LENGTH,
    kind+' draws the graduation "'+label+'" of '+label.length+' characters');
   longest=Math.max(longest,label.length);
   graduations++;
  }
 }
 assert(graduations>=9,'Only '+graduations+' graduations measured over the 13 figures');
 // The case both reviews measured: an energy axis whose end leaves the plain
 // window. The RULE is pinned here, not the axis of the day — a figure whose axis
 // reached 123450 would fail a pinned sample and stop the whole delivery for a
 // graduation that is perfectly short. Several axis ends are swept, and each
 // graduation must stay inside the six characters the reserved plot can carry.
 // Joined, because an array built inside the drawing context is not an array of
 // this realm and a deep comparison would fail on the prototype alone.
 const axisLabels=options=>[...geometry('energy',options).marks]
  .filter(mark=>mark.attrs?.class==='instrument-axis-label'&&/^[0-9]/.test(String(mark.text??'')))
  .map(mark=>String(mark.text));
 let swept=0;
 for(const ymax of [8e5,1e5,123450,999900,4e6,8.7654e5,9.9999e4]){
  const labels=axisLabels({curve:[[0,0],[ymax/2,ymax/2],[ymax,ymax]],xmax:ymax,ymax});
  assert(labels.length>=2,'The energy axis at '+ymax+' drew '+labels.length+' graduations');
  for(const label of labels){
   assert(label.length<=GRADUATION_LENGTH,
    'The energy axis at '+ymax+' drew the graduation "'+label+'" of '+label.length+' characters');
   longest=Math.max(longest,label.length);
   // Short does not mean rounded to nothing: a graduation still carries figures.
   assert(/^0$|[1-9]/.test(label),'The energy axis at '+ymax+' drew the empty graduation "'+label+'"');
   swept++;
  }
 }
 assert(swept>=14,'Only '+swept+' energy graduations measured');
 // And the threshold itself, where a graduation parts from a field: above 1e5 it
 // goes exponential, which is what keeps it short. Pinned on an axis this line
 // states in full, NOT on the figure's own options: tying it to those made the
 // delivery depend on the axis of the day, which is the defect corrected here.
 assert.equal(axisLabels({curve:[[0,0],[2e5,4e5],[4e5,8e5]],xmax:4e5,ymax:8e5}).join(' '),'0 4e+5 8e+5');
 assert.equal(instrument.labtoolsTickText(123450),'1,235e+5');
 assert.equal(instrument.labtoolsTickText(99990),'99990');
 // The longest graduation the renderer can produce at all, so the bound above is
 // the renderer's own and not a figure's: a signed mantissa with a two-digit
 // negative exponent, exactly the ten characters check-display-prefix.cjs pins.
 assert.equal(instrument.labtoolsTickText(-9.876e-12),'-9,876e-12');
 assert.equal(instrument.labtoolsTickText(-9.876e-12).length,GRADUATION_LENGTH);
 console.log('      graduations mesurées',graduations,'· la plus longue',longest,'caractères sur',GRADUATION_LENGTH);
});
context.LabtoolsPowerUnits=require('../web/power-units.js');
check('Derived power unit menu preserves zero dBm and contains overflows without throwing',()=>{
 const target=draw("labtoolsDerivedTarget('pa-residual','Résiduelle',()=>0,'W',true)");target.chooseUnit('dBm');assert.equal(target.readout(),'−∞ dBm');assert.equal(target.validation(),'');
 const huge=draw("labtoolsDerivedTarget('pa-absorbed','Absorbée',()=>Number.MAX_VALUE,'W',true)");
 // pW left every power menu, so the overflow is provoked with a unit this target
 // really offers, chosen by measuring which one overflows rather than by its rank.
 // The intention is unchanged: a display scale the canonical value cannot be shown
 // in is contained, named, and not thrown.
 const overflowing=huge.units().map(option=>option.label)
  .filter(unit=>unit!=='dBm'&&context.LabtoolsPowerUnits.readout(Number.MAX_VALUE,unit,'W',4).error);
 assert.deepEqual(overflowing,['mW'],'mW must stay the one linear unit a derived power overflows');
 huge.chooseUnit('mW');assert.equal(huge.readout(),'Hors plage mW');assert(huge.validation().length>0);
});
check('A derived power refuses a unit absent from its own menu',()=>{
 const huge=draw("labtoolsDerivedTarget('pa-absorbed','Absorbée',()=>Number.MAX_VALUE,'W',true)");
 // Shown from the largest down since 22 November; mW stays the DEFAULT of this
 // profile, which the order no longer carries (LabtoolsPowerUnits.defaultFor).
 assert.deepEqual(huge.units().map(option=>option.label),['kW','W','mW','dBm']);
 assert.equal(context.LabtoolsPowerUnits.defaultFor('moyenne'),'mW');
 huge.chooseUnit('mW');huge.chooseUnit('pW');
 // Same class of defect as a <select> left with no selected option: the readout
 // would name pW while the menu never carried it.
 assert.equal(huge.unit(),'mW','pW is not in the menu and must not become the chosen unit');
 assert(huge.units().some(option=>String(option.value)===String(huge.unit())),'The chosen unit is always selectable');
 const plain=draw("labtoolsDerivedTarget('ln-magnification','Grandissement',()=>2,'1',false)");
 plain.chooseUnit('%');assert.equal(plain.unit(),'1');
});
// Optional offline Chromium run. Uses the browser's real SVG transforms, Path2D
// stroke containment, focus and event dispatch with geometries from the engine above.
if(process.argv[2]==='--browser'){
 const {spawn}=require('node:child_process');
 const os=require('node:os');
 const fixtures={
  coupler:instrument.labtoolsCouplerGeometry(360,270),
  pump:geometry('pump',{},diagramValues,{},360,270),
  pumpSource:geometry('pump',{efficiency:'pa-etas'},diagramValues,{},360,270),
  pumpSimple:geometry('pump',{view:'simple',efficiency:'pa-etas'},diagramValues,{},360,270),
  pumpSimpleInjected:geometry('pump',{view:'simple',efficiency:'pa-etal'},diagramValues,{},360,270),
  dispersion:geometry('dispersion',{},initialValues('dispersion'),{},360,270),
  equal:geometry('dispersion',{}, {'dp-tau0':5e-12,'dp-out':5e-12},{},360,270),
  dashed:{width:360,height:270,paths:[{action:'pa-L',d:'M20 80 H320',dashed:true},{action:'pa-alpha',d:'M20 81 H320'}],marks:[]},
  equalDashes:{width:360,height:270,paths:[{action:'pa-L',d:'M20 80 H320',dashed:true},{action:'pa-alpha',d:'M20 80 H320'}],marks:[]},
  bend:geometry('fibre',{view:'bend'},diagramValues,{},360,270),
  rect:geometry('pulse',{shape:'rect'},diagramValues,{},360,270),
  gauss:geometry('pulse',{shape:'gauss'},diagramValues,{},360,270),
  // A virtual object, s < 0: the lens is the one figure with signed distances.
  lens:geometry('lens',{},{'ln-f':.05,'ln-s':-.10,'ln-image':1/30},{},360,270),
  // A visible average power: diagramValues puts it at 2e-4 of the peak, where its line
  // lies on the axis and on the feet of the pulses.
  average:geometry('pulse',{shape:'gauss'},{...diagramValues,'pl-pavg':5000},{},360,270),
  // The semantic-activation mechanism, kept under measurement on a fixture of its own.
  toggle:{width:360,height:270,paths:[{action:'pl-shape',d:'M60 70 H300 V200 H60 Z',area:true,width:2}],marks:[]},
  // The energy balance with a curve that carries its point: the one figure that slides.
  energy:geometry('energy',(()=>{const curve=[];for(let i=0;i<=100;i++){const x=16*i/100;curve.push([x,8*Math.log1p(2*Math.expm1(x/8))]);}return {curve,xmax:16,ymax:curve.at(-1)[1]*1.2};})(),diagramValues,{},360,270),
 };
 function runBrowserChecks(fixtures){
  const result=document.getElementById('result'),host=document.getElementById('test');
  let scene='coupler',checks=0;
  const check=(condition,label)=>{if(!condition)throw Error(label);checks++;};
  // A quantity written only as a name — ΔP, Δλ — is a target too, like in the page.
  const keys=new Set(Object.values(fixtures).flatMap(g=>[...g.paths,...(g.marks||[])].map(p=>p.action).filter(a=>a&&a!=='pl-shape')));
  const written=[],typed=[];
  const target=key=>({label:key,editValue:()=>'',unit:()=>'u',units:()=>[{label:'u',value:'u'}],writeBase:value=>written.push([key,value]),
   write:text=>typed.push([key,text]),signed:()=>['ln-f','ln-s','ln-image'].includes(key)});
  const config={description:'Test',targets:Object.fromEntries([...keys].map(key=>[key,target(key)])),
   geometry:()=>fixtures[scene],actions:{'pl-shape':{label:()=>scene,run(){scene=scene==='rect'?'gauss':'rect';figure.refresh();}}}};
  const figure=labtoolsCreateInteractiveFigure(host,config),svg=figure.plot.querySelector('svg');
  const set=value=>{scene=value;figure.refresh();};
  const transformed=(x,y)=>new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
  const paths=key=>[...svg.querySelectorAll('path[data-branch="'+key+'"]')];
  const point=(key,fraction,index=0)=>{
   const p=paths(key)[index],local=p.getPointAtLength(p.getTotalLength()*fraction);
   return transformed(local.x,local.y);
  };
  const click=({x,y})=>svg.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:x,clientY:y}));
  const focused=()=>document.activeElement.closest('[data-action]')?.dataset.action;
  const wants=(pt,key)=>{click(pt);check(focused()===key,'Expected '+key+' at '+JSON.stringify(pt)+'; got '+focused()+' (dessin '+JSON.stringify(svg.getBoundingClientRect())+', échelle '+host.style.transform+')');document.activeElement.blur();};
  try{
   for(const factor of [1,.7]){
    host.style.transform='scale('+factor+')';
    set('coupler');
    for(const key of ['upper-ratio','lower-ratio'])wants(point(key,.055),key);
    const p=point('input-power',.45);
    wants({x:p.x,y:p.y+23},'input-power');
    click({x:p.x,y:p.y+26});check(!focused(),'24 CSS px radius scaled with viewBox');
    const j=fixtures.coupler.junction;click(transformed(j.x,j.y));
    const choice=host.querySelector('.instrument-action-choice');
    check(!choice.hidden&&choice.querySelectorAll('button').length===3,'Three distinct choices at the junction');
    choice.querySelector('button').click();
    check(focused()==='input-power','Choice activates its named field');document.activeElement.blur();
    set('pump');
    // The fibre walls, a fifth of the way along, clear of the α written above the middle.
    for(const y of [270*.32-13,270*.32+13])wants(transformed(360*(.30+.40*.2),y),'pa-L');
    // ℓouis's second 22 November series: every quantity is named where it is drawn, and
    // the name opens it. Since the third series the block writes the ONE efficiency
    // chosen, absorbed by default, and the simple model draws no source.
    const named=(keys,absent)=>{
     for(const key of keys){
      const name=svg.querySelector('text[data-label="'+key+'"]');
      check(name,'The pump ('+scene+') writes no name for '+key);
      const box=name.getBoundingClientRect();
      wants({x:box.left+box.width/2,y:box.top+box.height/2},key);
     }
     for(const key of absent)check(!svg.querySelector('[data-branch="'+key+'"],text[data-label="'+key+'"]'),'The pump ('+scene+') still draws '+key);
    };
    const common=['pa-Pp','pa-alpha','pa-L','pa-residual','pa-absorbed','pa-sin','pa-sout','pa-outpower'];
    named(['pa-Psrc','pa-inj',...common,'pa-eta'],['pa-etal','pa-etas']);
    set('pumpSource');named(['pa-Psrc','pa-inj',...common,'pa-etas'],['pa-eta','pa-etal']);
    // The simple model has no source: asked for η_src, it falls back on η_abs.
    set('pumpSimple');named([...common,'pa-eta'],['pa-Psrc','pa-inj','pa-etal','pa-etas']);
    set('pumpSimpleInjected');named([...common,'pa-etal'],['pa-Psrc','pa-inj','pa-eta','pa-etas']);
    set('pump');
    // The gap between the two horizontal contours has no diagonal hit segment.
    wants(point('pa-alpha',.50),'pa-alpha');
    wants(point('pa-alpha',.50,1),'pa-alpha');
    set('dispersion');
    for(const key of ['dp-tau0','dp-out'])for(const fraction of [.40,.60])wants(point(key,fraction),key);
    set('equal'); click(point('dp-tau0',.52));
    check(!choice.hidden&&choice.querySelectorAll('button').length===2,'Coincident profiles both selectable');
    for(const index of [0,1]){
     click(point('dp-tau0',.52));choice.querySelectorAll('button')[index].click();
     check(focused()===['dp-tau0','dp-out'][index],'Wrong coincident profile');
     document.activeElement.blur();
    }
    set('bend');wants(point('fb-R',.25),'fb-R');
   }
   host.style.transform='';
   set('dashed');
   wants(transformed(22,80),'pa-L');
   wants(transformed(28,80),'pa-alpha');
   set('equalDashes');click(transformed(28,80));
   check(!host.querySelector('.instrument-action-choice').hidden&&host.querySelectorAll('.instrument-action-choice button').length===2,
    'An interruption of a coincident dashed profile must still offer both actions');
   host.querySelector('.instrument-action-choice button').click();document.activeElement.blur();
   // A semantic group activates from its own element, whatever coordinates the click
   // reports: that is how Android TalkBack sends a double tap, and how the keyboard
   // sends Enter and Space. Measured on a fixture of its own since 23 November, the
   // pulse figure having stopped owning any such toggle.
   set('toggle');const button=svg.querySelector('[data-action="pl-shape"]');
   check(button.getAttribute('role')==='button'&&button.tabIndex===0&&button.getAttribute('aria-label'),'Named, focusable action');
   const before=scene;
   button.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:0,clientY:0}));
   check(scene!==before,'TalkBack activates its semantic target independently of the reported click coordinates');
   set('toggle');
   for(const key of [' ','Enter']){
    const old=scene;
    svg.querySelector('[data-action="pl-shape"]').dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
    check(scene!==old,'Keyboard activation lost on redraw');
    set('toggle');
   }
   // POINT 4 AND THE ARBITRATION OF 23 NOVEMBER. The figure no longer owns the profile
   // — that is a field of the toolbar — so a pulse's interior edits its ENERGY, which
   // is what the area under it means. And the FWHM dimension drawn ACROSS that interior
   // must win from A FINGER'S DISTANCE, not from the single pixel the old bound
   // required. That bound is exactly why this campaign passed green on a gesture that
   // failed in the hand: it clicks the exact pixel of the line, at distance nil.
   for(const shape of ['rect','gauss']){
    set(shape);
    const interior=svg.querySelector('[data-action="pl-E"]');
    check(interior&&interior.getAttribute('role')==='button'&&interior.tabIndex===0,'Named, focusable pulse interior');
    check(!svg.querySelector('[data-action="pl-shape"]'),'The figure must no longer own the profile');
    const inside=transformed(360*.10+360*.84*.75,270*.50);
    check(document.elementFromPoint(inside.x,inside.y)?.closest('.instrument-action')===interior,
     'A pulse interior exposes its semantic action during touch exploration');
    wants(inside,'pl-E');
    // The gesture that failed in the hand, at four distances a finger really lands at.
    const bar=point('pl-tau',.50);
    for(const offset of [0,4,8,11])wants({x:bar.x,y:bar.y+offset},'pl-tau');
    // The interior, ABOVE the bar since the second 22 November series: below it now runs
    // the average-power line, a stroke of its own that rightly wins within half a finger.
    wants({x:bar.x,y:bar.y-25},'pl-E');
    // The name E, written at the foot of the pulse under that line, opens the energy too.
    const energy=svg.querySelector('text[data-label="pl-E"]').getBoundingClientRect();
    wants({x:energy.left+energy.width/2,y:energy.top+energy.height/2},'pl-E');
    // …and the average-power line stays reachable across the pulse, beside that name.
    const average=point('pl-pavg',.50);
    for(const offset of [0,4,8])wants({x:average.x,y:average.y+offset},'pl-pavg');
    // THE DOT IS ON THE SUMMIT NOW, and this is the gesture that proves it can be.
    // Until 22 November it rested two radii clear of the curve, because on the apex the
    // dot's stroke and the pulse outline are the same distance from the finger and the
    // figure answered with a named choice. The point step of the arbitration is what
    // removed that compromise, so the dot is measured where a finger really lands:
    // dead centre and up to 11 px off, in both axes, never answering with the interior.
    for(const key of ['pl-f','pl-ppk'])wants(point(key,.50),key);
    const peak=point('pl-ppk',.50);
    for(const [dx,dy] of [[0,0],[4,0],[-4,0],[0,4],[0,-4],[8,0],[0,8],[7,7],[-7,7],[0,11]])
     wants({x:peak.x+dx,y:peak.y+dy},'pl-ppk');
    // …and the interior it rests on stays reachable BETWEEN both handles, so widening the
    // dot's catch has not cost the energy its own gesture: measured 25 px above the FWHM
    // bar, which is itself half way down the pulse, clear of the dot's 12 px at the summit
    // and of the bar's 12 px, still inside the filled shape (above).
   }
   set('average');
   wants(point('pl-pavg',.50),'pl-pavg');
   // ONLY THE STROKE THE FINGER LANDED ON LIGHTS UP. Lighting the union of every path
   // an action owns is what put a frame across the whole figure (ℓouis on the spectrum,
   // then point 6 on the dispersion). pa-alpha is the case to measure: it owns the two
   // absorption contours, drawn apart. A dimension is NOT: its bar carries the action
   // and its two end ticks carry none, so it was always a single path.
   const outline=key=>svg.querySelector('[data-action="'+key+'"] .instrument-action-outline').getAttribute('d');
   // What is SEEN: the halo, lit only on the selected quantity (third 22 November series).
   const halo=key=>svg.querySelector('[data-action="'+key+'"] .instrument-action-halo').getAttribute('d');
   const lit=()=>[...svg.querySelectorAll('.instrument-action.is-selected')].map(group=>group.dataset.action);
   set('pump');
   check(outline('pa-alpha').split('M').length-1===2,'pa-alpha should own two contours');
   // The native tap rectangle of Android's WebView is off on every target of the figure.
   for(const group of svg.querySelectorAll('.instrument-action'))
    check(/^(transparent|rgba\(0, 0, 0, 0\))$/.test(getComputedStyle(group).webkitTapHighlightColor),
     'The WebView would draw its tap rectangle over '+group.dataset.action+': '+getComputedStyle(group).webkitTapHighlightColor);
   click(point('pa-alpha',.50));
   check(halo('pa-alpha').split('M').length-1===1,'The highlight must trace the touched stroke alone, got '+(halo('pa-alpha').split('M').length-1)+' subpaths');
   check(lit().join()==='pa-alpha','Only the quantity touched is lit, got '+lit());
   document.activeElement.blur();
   check(halo('pa-alpha').split('M').length-1===2,'Leaving the figure must restore the whole action, got '+(halo('pa-alpha').split('M').length-1)+' subpaths');
   check(!lit().length,'Leaving the figure must put the light out, got '+lit());
   // The other contour lights when it is the one touched, and not the first.
   click(point('pa-alpha',.50,1));
   const second=halo('pa-alpha');
   document.activeElement.blur();click(point('pa-alpha',.50));
   check(second!==halo('pa-alpha'),'Each contour must light its own path');
   document.activeElement.blur();
   // LOUIS'S OWN CASE, MEASURED RATHER THAN ASSUMED. His ticket of 22 November on the
   // chromatic dispersion: « un grand rectangle apparaît lorsqu'on sélectionne
   // l'impulsion d'entrée ou l'impulsion étalée », and « le surlignage doit être limité
   // à la courbe concernée ». The arbitration of 23 November was supposed to settle it,
   // but no gesture ever touched those two curves. Each owns TWO paths since the second
   // 22 November series — its curve and the bar of its width, both named — so touching
   // the curve must light that curve alone, and never the other pulse.
   set('dispersion');
   for(const key of ['dp-tau0','dp-out']){
    check(outline(key).split('M').length-1===2,
     key+' must own its curve and its width bar, got '+(outline(key).split('M').length-1));
   }
   for(const [touched,other] of [['dp-tau0','dp-out'],['dp-out','dp-tau0']]){
    document.activeElement.blur();
    const before=halo(other);
    click(point(touched,.32));
    check(halo(touched).split('M').length-1===1&&halo(touched)===paths(touched)[0].getAttribute('d'),
     'Touching '+touched+' must light its own curve alone');
    check(halo(other)===before&&lit().join()===touched,'Touching '+touched+' must leave '+other+' untouched and unlit');
   }
   document.activeElement.blur();
   // OPENED FROM ITS FIELD, A QUANTITY LIGHTS ITS HANDLE, NOT ITS OBJECT: ℓouis's Δν, which
   // owns the full-width spectrum and the bar of its width, lit the whole figure. Here the
   // spread pulse owns its full-width curve and its bar; from the field, the bar alone.
   for(const key of ['dp-tau0','dp-out']){
    figure.open(key);
    const bar=paths(key).find(p=>p.classList.contains('instrument-handle'))?.getAttribute('d');
    check(bar&&halo(key)===bar,'Opened from its field, '+key+' must light the bar of its width alone, got '+halo(key).slice(0,60));
    check(lit().join()===key,'Opened from its field, '+key+' is the one quantity lit, got '+lit());
    const box=svg.querySelector('[data-action="'+key+'"] .instrument-action-halo').getBBox();
    check(box.width<.6*fixtures.dispersion.width,'The light of '+key+' spans '+Math.round(box.width)+' of '+fixtures.dispersion.width+' px');
    document.activeElement.blur();
   }
   // THE WORKING POINT SLIDES (third 22 November series, energy balance). A move of the
   // finger along x writes the incoming fluence, whole, at the fraction of the axis it
   // reached; a tap without a move still opens the field of the point; the click that
   // ends a drag opens nothing, so no keyboard rises under a sliding finger.
   set('energy');
   const drag=fixtures.energy.drag,handle=svg.querySelector('.instrument-drag-handle');
   check(drag&&handle,'The energy figure offers no point to slide');
   check(/none/.test(getComputedStyle(handle).touchAction),'The sliding point lets the page scroll under the finger: touch-action '+getComputedStyle(handle).touchAction);
   const centre=transformed(drag.x,drag.y),slide=(type,dx)=>handle.dispatchEvent(new PointerEvent(type,{pointerId:9,bubbles:true,cancelable:true,clientX:centre.x+dx,clientY:centre.y,pointerType:'touch',isPrimary:true}));
   const towards=transformed(drag.from+(drag.to-drag.from)*.75,drag.y);
   slide('pointerdown',0);slide('pointermove',2);
   check(!written.length,'A move of 2 px is still a tap, yet it wrote '+JSON.stringify(written));
   slide('pointermove',towards.x-centre.x);slide('pointerup',towards.x-centre.x);
   handle.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:towards.x,clientY:centre.y,detail:1}));
   const last=written.at(-1);
   check(last&&last[0]==='eb-Fin'&&Math.abs(last[1]/drag.max-.75)<.01,'Sliding to three quarters of the axis wrote '+JSON.stringify(last)+' of '+drag.max);
   check(!host.contains(document.activeElement)||document.activeElement.tagName!=='INPUT','The click ending a drag opened a field');
   const writes=written.length;
   slide('pointerdown',0);slide('pointerup',0);
   handle.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:centre.x,clientY:centre.y,detail:1}));
   check(written.length===writes,'A tap on the point wrote a value');
   check(document.activeElement?.id===host.id+'-value-eb-Fin','A tap on the sliding point must still open its field, got '+document.activeElement?.id);
   document.activeElement.blur();
   // THE SIGN KEY (third 22 November series, thin lens: « autoriser une distance objet S
   // négative »). The WebView's decimal keyboard may offer no minus, so a quantity that can
   // be negative carries ±, which flips the text typed and keeps the field focused; a
   // quantity that cannot be negative has none.
   set('lens');
   const signOf=key=>document.getElementById(host.id+'-value-'+key)?.parentElement.querySelector('.instrument-sign');
   figure.open('ln-s');
   const objectInput=document.getElementById(host.id+'-value-ln-s');
   check(signOf('ln-s')&&!signOf('ln-s').hidden,'The object distance offers no ± key');
   check(signOf('pa-L')&&signOf('pa-L').hidden,'A length that cannot be negative offers a ± key');
   objectInput.value='0.1';objectInput.dispatchEvent(new Event('input',{bubbles:true}));
   signOf('ln-s').click();
   check(objectInput.value==='-0.1'&&typed.at(-1)?.join()==='ln-s,-0.1','The ± key wrote '+objectInput.value+', '+JSON.stringify(typed.at(-1)));
   check(document.activeElement===objectInput,'The ± key took the focus from its field');
   signOf('ln-s').click();
   check(objectInput.value==='0.1','The ± key does not give the sign back: '+objectInput.value);
   document.activeElement.blur();
   // NO NATIVE TAP RECTANGLE (third 22 November series, coherence and modal spread): the
   // WebView paints one over the bounding box of whatever is tapped — for a quantity that
   // owns a full-width curve, the whole figure. The figure lights its own selection.
   set('energy');
   for(const element of [svg,svg.querySelector('.instrument-action'),svg.querySelector('.instrument-drag-handle')]){
    const colour=getComputedStyle(element).webkitTapHighlightColor;
    check(/^rgba\(\d+, \d+, \d+, 0\)$|^transparent$/.test(colour),'The WebView would paint its own tap rectangle over '+(element.getAttribute('class')||element.tagName)+': '+colour);
   }
   result.textContent='PASS '+checks;
  }catch(error){result.textContent='FAIL '+error.message;}
 }
 const actionStyles=fs.readFileSync(path.join(__dirname,'../web/figure-actions.css'),'utf8');
 const markup='<style>'+actionStyles+'.instrument-plot{width:360px;height:270px}.instrument-drawing{width:100%;height:100%}#test{transform-origin:top left}</style>'+
  '<p id="result">pending</p><div id="test"></div>';
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'lip-figure-tests-'));
 const browser=spawn(process.argv[3],['--headless','--no-sandbox','--disable-gpu','--disable-background-networking',
  '--disable-component-update','--disable-extensions','--disable-sync','--no-first-run','--no-default-browser-check',
  '--disable-brave-update','--host-resolver-rules=MAP * ~NOTFOUND','--proxy-server=http://127.0.0.1:9',
  '--disable-features=MediaRouter,OptimizationHints','--disable-dev-shm-usage','--user-data-dir='+profile,'--remote-debugging-pipe','about:blank'],
  {stdio:['ignore','ignore','ignore','pipe','pipe']});
 let sequence=0,buffer='';
 const pending=new Map();
 function call(method,params={},sessionId){
  const id=++sequence;
  return new Promise((resolve,reject)=>{
   pending.set(id,{resolve,reject});
   browser.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
  });
 }
 browser.stdio[4].setEncoding('utf8').on('data',chunk=>{
  buffer+=chunk;
  let end;
  while((end=buffer.indexOf('\0'))!==-1){
   const reply=JSON.parse(buffer.slice(0,end));
   buffer=buffer.slice(end+1);
   const request=pending.get(reply.id);
   if(!request)continue;
   pending.delete(reply.id);
   if(reply.error)request.reject(Error(reply.error.message));else request.resolve(reply.result);
  }
 });
 browser.on('exit',code=>{for(const request of pending.values())request.reject(Error('Browser exited '+code));});
 // Watchdog: a browser that never answers must not hold a delivery for ever. The
 // margin covers a cold start of a packaged browser, which this station has.
 const timer=setTimeout(()=>{
  console.error('Campagne de gestes : le navigateur n’a pas répondu en 120 s.');
  process.exitCode=1;shutdown();
 },120000);
 // Shutting down matters as much as starting up: a packaged launcher (snap, flatpak,
 // wrapper script) is not the browser itself, so killing it leaves the inherited
 // pipes open and the event loop alive after the last assertion has passed. Closing
 // the browser through the protocol, then destroying the pipes, is what lets this
 // recipe terminate inside tools/build-android.sh instead of hanging.
 async function shutdown(){
  clearTimeout(timer);
  try{await Promise.race([call('Browser.close'),new Promise(resolve=>setTimeout(resolve,3000).unref())]);}catch{}
  browser.kill('SIGKILL');
  for(const stream of [browser.stdio[3],browser.stdio[4]])stream?.destroy();
  browser.unref();
  // The temporary profile is this recipe's own litter. Run on every delivery, it
  // must not leave one directory behind per build.
  try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:3});}catch{}
 }
 function createAccessibleFixture(){
  const host=document.createElement('div');
  host.id='speech';
  document.body.append(host);
  let origin='empty',watts=null,scale='1',fixed=false;
  const target={
   label:'Puissance',origin:()=>origin,units:()=>fixed?[{label:'W',value:'1'}]:
    [{label:'W',value:'1'},{label:'mW',value:'1000'}],
   unit:()=>scale,chooseUnit(value){scale=value;},editValue:()=>watts===null?'':String(watts*Number(scale)),
   write(raw){watts=Number(raw)/Number(scale);origin='user';},
  };
  const figure=labtoolsCreateInteractiveFigure(host,{targets:{power:target},description:'Puissance',geometry:(width,height)=>({width,height})});
  return {
   show(state,value,readonly=false,single=false){
    document.activeElement.blur();
    origin=state;watts=value;target.readonly=readonly;fixed=single;scale='1';
    figure.refresh();figure.open('power');
   },
   edit(value){const input=document.activeElement;input.value=value;input.dispatchEvent(new Event('input'));},
   focusUnit(){host.querySelector('select').focus();},
   focusValue(){figure.open('power');},
   changeUnit(value){const menu=document.activeElement;menu.value=value;menu.dispatchEvent(new Event('change'));},
  };
 }
 async function verifyBrowser(){
  const {targetId}=await call('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  const expression='document.body.innerHTML='+JSON.stringify(markup)+';\n'+
   'function labtoolsFigureViewport(){return {refresh(){},reveal(){},close(){}}}\n'+
   fs.readFileSync(path.join(__dirname,'../web/field-adapters.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../web/interactive-figure.js'),'utf8')+
   '\n('+runBrowserChecks.toString()+')('+JSON.stringify(fixtures)+');document.getElementById("result").textContent';
  const reply=await call('Runtime.evaluate',{expression,returnByValue:true},sessionId);
  if(reply.exceptionDetails)throw Error(reply.exceptionDetails.exception?.description||reply.exceptionDetails.text);
  const verdict=reply.result.value;
  assert.match(verdict||'',/^PASS /,verdict);
  console.log(verdict+' browser gesture checks');
  async function evaluate(expression){
   const response=await call('Runtime.evaluate',{expression,returnByValue:true},sessionId);
   if(response.exceptionDetails)throw Error(response.exceptionDetails.exception?.description||response.exceptionDetails.text);
  }
  await evaluate('window.speechFixture=('+createAccessibleFixture.toString()+')();');
  await call('Accessibility.enable',{},sessionId);
  const scenarios=[
   ["show('empty',null)",'textbox','Puissance, W, valeur absente','',false],
   ["show('default',0.5)",'textbox','Puissance, W, valeur proposée','0.5',false],
   ["edit('2')",'textbox','Puissance, W, valeur saisie','2',false],
   ['focusUnit()','combobox','Unité · Puissance, valeur saisie, 2','W'],
   ["changeUnit('1000')",'combobox','Unité · Puissance, valeur saisie, 2000','mW'],
   ['focusValue()','textbox','Puissance, mW, valeur saisie','2000',false],
   ["show('calculated',0.25)",'textbox','Puissance, W, valeur calculée modifiable','0.25',false],
   ["show('calculated',0.25,true)",'combobox','Unité · Puissance, valeur calculée en lecture seule, 0.25','W'],
   ["changeUnit('1000')",'combobox','Unité · Puissance, valeur calculée en lecture seule, 250','mW'],
   ["show('calculated',0.25,true,true)",'textbox','Puissance, W, valeur calculée','0.25',true],
  ];
  for(const [step,role,name,value,readonly] of scenarios){
   await evaluate('speechFixture.'+step);
   const {nodes}=await call('Accessibility.getFullAXTree',{},sessionId);
   const property=(node,key)=>node.properties?.find(p=>p.name===key)?.value.value;
   const focused=nodes.find(node=>property(node,'focused')&&node.role.value===role);
   assert(focused,'No focused '+role+' at '+step);
   assert.equal(focused.name.value,name,step);
   assert.equal(focused.value?.value??'',value,step);
   if(readonly!==undefined)assert.equal(property(focused,'readonly'),readonly,step);
   console.log('AX',role,JSON.stringify({name:focused.name.value,value:focused.value?.value??'',readonly:property(focused,'readonly')}));
  }
  console.log('PASS '+scenarios.length+' focused accessibility tree scenarios');
  await verifyStability();
  await verifyLabels();
 }
 // ── NO NAME IS CROSSED BY THE DRAWING ───────────────────────────────────────────────
 // ℓouis's third 22 November series, « Paramètres de pulse : corriger les légers
 // chevauchements entre les textes et le dessin ». Measured on the page before the fix:
 // 16 names crossed by a stroke or another text at the default text size, 74 at twice it
 // (sandbox-disposable/2026-11-22_label-overlaps.js). The names are now placed once laid
 // out (placeLabels, interactive-figure.js). Every view of every instrument is drawn here
 // with the page's own style sheets, as the tool opens and with every quantity known: at
 // the default size no name may be crossed; at twice it, what remains is printed.
 function labelFixture(scenes){
  const host=document.getElementById('labels');
  const out=[];
  for(const [name,geometry] of scenes){
   host.replaceChildren();
   const keys=new Set([...geometry.paths,...geometry.marks].map(p=>p.action).filter(Boolean));
   const target=key=>({label:key,editValue:()=>'',unit:()=>'u',units:()=>[{label:'u',value:'u'}]});
   const figure=labtoolsCreateInteractiveFigure(host,{description:name,targets:Object.fromEntries([...keys].map(key=>[key,target(key)])),
    geometry:()=>geometry});
   figure.refresh();
   const svg=figure.plot.querySelector('svg'),drawing=svg.querySelector('.instrument-drawing')||svg;
   const shrink=r=>({left:r.left+1.5,right:r.right-1.5,top:r.top+1.5,bottom:r.bottom-1.5});
   const inside=(p,r)=>p.x>r.left&&p.x<r.right&&p.y>r.top&&p.y<r.bottom;
   const meet=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
   const boxes=[...svg.querySelectorAll('text')].filter(t=>t.textContent.trim()).map(t=>({name:t.textContent.trim(),label:!!t.dataset.label,r:shrink(t.getBoundingClientRect())}));
   const strokes=[...svg.querySelectorAll('path.instrument-path')];
   for(const box of boxes.filter(b=>b.label)){
    for(const stroke of strokes){
     const length=stroke.getTotalLength(),matrix=stroke.getScreenCTM();
     let hits=0;
     for(let along=0;along<=length;along+=1)if(inside(new DOMPoint(stroke.getPointAtLength(along).x,stroke.getPointAtLength(along).y).matrixTransform(matrix),box.r))hits++;
     if(hits)out.push(name+': « '+box.name+' » crossed by '+(stroke.dataset.branch||'a stroke')+' over '+hits+' px');
    }
    for(const other of boxes)if(other!==box&&(!other.label||boxes.indexOf(other)>boxes.indexOf(box))&&meet(box.r,other.r))out.push(name+': « '+box.name+' » overlaps « '+other.name+' »');
   }
  }
  return out;
 }
 async function verifyLabels(){
  const scenes=[];
  for(const [kind,opts={}] of INK_VIEWS)for(const [state,data] of [['opened',initialValues(INK_KINDS[kind])],['known',diagramValues]]){
   const shapes=kind==='pulse'?[{shape:'gauss'},{shape:'rect'}]:[{}];
   for(const shape of shapes){
    // The energy curve as the page draws it: Frantz–Nodvik over twice the larger of F_in
    // and F_sat, from the same values as the point, so that the point lies on it.
    const energyOptions=()=>{
     const fsat=data['eb-fsat'],gain=data['eb-gain'];
     if(!(fsat>0&&gain>=1))return {...opts,curve:[[0,0],[2,4],[4,7]],xmax:4,ymax:8};
     const xmax=2*Math.max(data['eb-Fin']||0,fsat),curve=[];
     for(let i=0;i<=100;i++){const x=xmax*i/100;curve.push([x,fsat*Math.log1p(gain*Math.expm1(x/fsat))]);}
     return {...opts,curve,xmax,ymax:curve.at(-1)[1]*1.2};
    };
    const options=kind==='energy'?energyOptions():{...opts,...shape};
    scenes.push([kind+(opts.view?'/'+opts.view:'')+(shape.shape?'/'+shape.shape:'')+' '+state,options,data]);
   }
  }
  scenes.push(['coupler',null,null]);
  const remaining={};
  for(const [scale,height] of [[1,270],[2,306]]){
   const fixtures=scenes.map(([name,options,data])=>[name,options?geometry(name.split(/[ /]/)[0],options,data,{},336,height):instrument.labtoolsCouplerGeometry(336,height)]);
   const {targetId}=await call('Target.createTarget',{url:'about:blank'});
   const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
   await call('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:1,mobile:true},sessionId);
   const web=name=>fs.readFileSync(path.join(__dirname,'../web/'+name),'utf8');
   const css=web('mobile.css')+'\n'+web('figure-actions.css')+'\n.instrument-plot{width:336px;height:'+height+'px}';
   const expression='document.documentElement.style.setProperty("--text-scale","'+scale+'");'+
    'document.documentElement.classList.toggle("large-text",'+(scale>1.4)+');document.documentElement.classList.add("labtools-ready");'+
    'document.head.innerHTML='+JSON.stringify('<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style>')+';'+
    'document.body.innerHTML='+JSON.stringify('<div id="labels"></div>')+';\n'+
    'function labtoolsFigureViewport(){return {refresh(){},reveal(){},close(){}}}\n'+
    web('field-adapters.js')+'\n'+web('interactive-figure.js')+'\n('+labelFixture.toString()+')('+JSON.stringify(fixtures)+')';
   const reply=await call('Runtime.evaluate',{expression,returnByValue:true},sessionId);
   if(reply.exceptionDetails)throw Error(reply.exceptionDetails.exception?.description||reply.exceptionDetails.text);
   remaining[scale]=reply.result.value;
   await call('Target.closeTarget',{targetId});
  }
  assert.deepEqual(remaining[1],[],'At the default text size, a name is crossed by the drawing:\n'+remaining[1].join('\n'));
  console.log('PASS '+scenes.length+' figures at the default text size: no name crossed by a stroke or another text');
  console.log('INFO at twice the text size, '+remaining[2].length+' collisions remain'+(remaining[2].length?':\n  '+remaining[2].join('\n  '):''));
 }
 // ── THE FIGURE KEEPS ITS SIZE WHILE A QUANTITY IS TYPED ──────────────────────────────
 // ℓouis's third 22 November series, five tickets: « le dessin continue de se rétrécir
 // lors de la sélection des paramètres », « conserver une taille et une échelle
 // constantes ». The campaign above stubs labtoolsFigureViewport, so no recipe ever ran
 // the code that shrank the plot. This one runs it for real, with the page's own style
 // sheet, and opens a keyboard by taking 380 px off the window: the plot, its viewBox
 // and every geometry the figure asks for must keep their size, and the field typed in
 // must stay inside what the keyboard leaves visible — at the default text size, where
 // the list becomes a scroller, and at the largest, where not one field fits under it.
 function stabilityFixture(){
  const host=document.getElementById('stable'),keys=['a','b','c','d','e','f','g','h','i','j'];
  const target=key=>({label:'Grandeur '+key,editValue:()=>'1',unit:()=>'u',
   units:()=>[{label:'u',value:'u'},{label:'v',value:'v'}],chooseUnit(){},write(){},
   readonly:key==='a',origin:()=>key==='a'?'calculated':'user'});
  window.layouts=[];
  const figure=labtoolsCreateInteractiveFigure(host,{description:'Stabilité',answers:['a'],
   targets:Object.fromEntries(keys.map(key=>[key,target(key)])),
   geometry:(width,height)=>{layouts.push(width+'×'+height);
    return {width,height,marks:[],paths:keys.map((key,i)=>({action:key,d:'M20 '+(20+i*20)+' H300',width:2}))};}});
  window.stable={
   open(key){document.activeElement?.blur();figure.open(key);},
   measure(key){
    const plot=figure.plot.getBoundingClientRect(),input=document.getElementById(host.id+'-value-'+key).getBoundingClientRect();
    const view=window.visualViewport,top=view?view.offsetTop:0,height=view?view.height:innerHeight;
    return {plot:Math.round(plot.height*10)/10,viewBox:figure.plot.querySelector('svg').getAttribute('viewBox'),
     layouts:[...new Set(layouts)],focused:document.activeElement?.id===host.id+'-value-'+key,
     visible:input.top>=top-1&&input.bottom<=top+height+1,input:[Math.round(input.top),Math.round(input.bottom)],window:[Math.round(top),Math.round(top+height)]};
   },
  };
 }
 async function verifyStability(){
  let measured=0;
  for(const scale of [1,2])measured+=await stabilityAt(scale);
  console.log('PASS '+measured+' keyboard openings: the plot, its viewBox and its layout keep their size, the field stays in view');
 }
 async function stabilityAt(scale){
  const {targetId}=await call('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  const evaluate=async expression=>{
   const response=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);
   if(response.exceptionDetails)throw Error(response.exceptionDetails.exception?.description||response.exceptionDetails.text);
   return response.result.value;
  };
  const metrics=height=>call('Emulation.setDeviceMetricsOverride',{width:360,height,deviceScaleFactor:1,mobile:true},sessionId);
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const web=name=>fs.readFileSync(path.join(__dirname,'../web/'+name),'utf8');
  const css=web('mobile.css')+'\n'+web('figure-actions.css');
  let measured=0;
  {
   await metrics(740);
   await evaluate('document.documentElement.style.setProperty("--text-scale","'+scale+'");'+
    'document.documentElement.classList.toggle("large-text",'+(scale>1.4)+');'+
    'document.documentElement.classList.add("labtools-ready");'+
    'document.head.innerHTML='+JSON.stringify('<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style>')+';'+
    'document.body.innerHTML='+JSON.stringify('<div id="stable"></div><div style="height:1200px"></div>')+';\n'+
    web('field-adapters.js')+'\n'+web('interactive-figure.js')+'\n'+web('figure-viewport.js')+'\n('+stabilityFixture.toString()+')();1');
   await pause(150);
   for(const key of ['j','e','b']){
    await metrics(740);
    await evaluate('scrollTo(0,0);stable.open("'+key+'");1');await pause(250);
    const rest=await evaluate('stable.measure("'+key+'")');
    // The keyboard: 380 px of the window go to it.
    await metrics(360);await pause(450);
    const typing=await evaluate('stable.measure("'+key+'")');
    const where='text scale '+scale+', field '+key+': ';
    assert(rest.focused&&typing.focused,where+'the field typed in does not hold the focus');
    assert.equal(typing.plot,rest.plot,where+'the plot went from '+rest.plot+' px to '+typing.plot+' px when the keyboard opened');
    assert.equal(typing.viewBox,rest.viewBox,where+'the drawing was re-laid from '+rest.viewBox+' to '+typing.viewBox);
    assert.equal(typing.layouts.length,1,where+'the figure was laid out at '+typing.layouts.join(', '));
    assert(typing.visible,where+'the field typed in, at '+typing.input+', is outside the window left by the keyboard, '+typing.window);
    measured++;
   }
  }
  await call('Target.closeTarget',{targetId});
  return measured;
 }
 verifyBrowser().catch(error=>{console.error(error);process.exitCode=1;}).finally(shutdown);
}
// ── One ink says « a value enters here », and no object wears it ──────────────────
// ℓouis's ticket « Cohérence : contraste des éléments interactifs » of the second
// 22 November series: « mieux différencier visuellement la courbe des éléments
// interactifs permettant de saisir une valeur », « la largeur à mi-hauteur doit être
// clairement distinguable de la courbe ». The 0.14.0 rule gave the accent to every path
// that carried an action, curves included, so a pulse and its FWHM came out in the same
// ink (ΔE00 = 0, sandbox-disposable/2026-11-22_figure-ink-contrast.py). The rule now
// goes by ROLE, and lives in labtoolsDiagramGeometry: dimension(), point(), arc(),
// label() and handle() make the handle ink, line() refuses it.
const INK_VIEWS=[['pump'],['pulse'],['spectrum'],['dispersion'],['saturation'],
 ['gaussian',{view:'propagation'}],['gaussian',{view:'collimation'}],['lens'],
 ['fibre',{view:'mode'}],['fibre',{view:'bend'}],['fibre',{view:'splice'}],
 ['modal'],['fresnel'],['sbs'],['srs'],['energy'],['pump',{view:'simple'}]];
const INK_KINDS={pump:'pumpabs',pulse:'pulsedmg',spectrum:'linewidth',dispersion:'dispersion',
 saturation:'satpower',gaussian:'gbeam',lens:'lens',fibre:'fibre',modal:'proptime',
 fresnel:'snell',sbs:'sbs',srs:'srs',energy:'energy'};
check('The handle ink marks what enters a value, and no physical object wears it',()=>{
 let handles=0,objects=0,tips=0,points=0,reached=0;
 for(const [kind,opts={}] of INK_VIEWS){
  // Twice: with what the tool opens on, and with every quantity known, so that a branch
  // drawn only once everything is given is measured too.
  for(const data of [initialValues(INK_KINDS[kind]),diagramValues]){
  const g=geometry(kind,kind==='energy'?{...opts,curve:[[0,0],[2,4],[4,7]],xmax:4,ymax:8}:opts,data);
  assert(g.paths.length,kind+' drew nothing');
  for(const [index,path] of g.paths.entries()){
   assert(['object','axis','handle'].includes(path.color),kind+' draws in an unknown ink '+path.color);
   if(path.tip){
    // The end ticks of a dimension: no action of their own, so the highlight cannot light
    // them as a separate choice, but the bar's ink, because they are the same object.
    // dimension() pushes the bar, then its ticks.
    tips++;
    const bar=g.paths[index-1];
    assert(bar&&bar.action===path.tip,kind+' drew the ticks of '+path.tip+' without its bar');
    assert.equal(bar.color,'handle',kind+' draws the bar of '+path.tip+' as an object');
    assert.equal(path.color,'handle',kind+' draws the ticks of '+path.tip+' in another ink than its bar');
    assert(!path.action,kind+' marked a path as both an action and the tip of one');
   }else if(path.color==='handle'){
    // An inert handle would promise a value that no touch can reach.
    handles++;
    assert(path.action,kind+' draws an inert path in the handle ink: '+path.d.slice(0,60));
   }else objects++;
   if(path.point){points++;assert.equal(path.color,'handle',kind+' draws the point of '+path.action+' as an object');}
  }
  // EVERY QUANTITY THE FIGURE CAN OPEN IS REACHABLE BY A HANDLE, not only by the object
  // that carries it — the generalisation ℓouis asked for with Snell et Fresnel as the
  // reference: n₁, n₂, θ₁, θ₂ named where they are. A label counts: its box is a target.
  const carried=new Set(g.paths.filter(p=>p.action&&p.color!=='handle').map(p=>p.action));
  const handled=new Set([...g.paths.filter(p=>p.color==='handle'&&p.action).map(p=>p.action),
   ...g.marks.filter(m=>m.action).map(m=>m.action)]);
  for(const action of carried){
   assert(handled.has(action),kind+(opts.view?' ('+opts.view+')':'')+': '+action+
    ' is reached only through the object that carries it — no dimension, point or label names it');
   reached++;
  }
  }
 }
 // Both sides must really have been exercised: a rule nothing meets is not a rule.
 assert(handles>=40,'only '+handles+' handle paths were measured');
 assert(objects>=40,'only '+objects+' object and axis paths were measured');
 assert(tips>=15,'only '+tips+' dimension tick pairs were measured');
 assert(points>=4,'only '+points+' points were measured');
 assert(reached>=25,'only '+reached+' object-borne quantities were measured');
 console.log('   '+handles+' handle paths, '+tips+' tick pairs, '+points+' points, '+objects+
  ' object or axis paths; '+reached+' object-borne quantities all have a handle, over '+INK_VIEWS.length+' views');
});
check('The two figure inks stay far apart, and each stands out from its background',()=>{
 // Measured on the tokens themselves, in both themes, so a palette edit cannot quietly
 // bring the curve and its dimension back together. WCAG 1.4.11 asks 3:1 for graphics.
 const css=fs.readFileSync(path.join(__dirname,'..','web','mobile.css'),'utf8');
 const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
 const luminance=hex=>{const [r,g,b]=[1,3,5].map(i=>linear(parseInt(hex.slice(i,i+2),16)/255));return .2126729*r+.7151522*g+.072175*b;};
 const lightness=hex=>{const y=luminance(hex);return 116*(y>216/24389?Math.cbrt(y):(24389/27*y+16)/116)-16;};
 const ratio=(a,b)=>{const [x,y]=[luminance(a),luminance(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};
 const themes=[[/:root\{([^}]*)\}/,'clair'],[/:root\[data-theme=dark\]\{([^}]*)\}/,'sombre']];
 for(const [pattern,name] of themes){
  const block=pattern.exec(css)[1];
  const token=key=>{const m=new RegExp('--'+key+':(#[0-9a-fA-F]{6})').exec(block);assert(m,name+': --'+key+' missing');return m[1];};
  const [object,handle,bg]=['figure-object','figure-handle','bg'].map(token);
  for(const [ink,hex] of [['objet',object],['poignée',handle]])
   assert(ratio(hex,bg)>=3,name+': '+ink+' '+hex+' only '+ratio(hex,bg).toFixed(2)+':1 on '+bg);
  const gap=Math.abs(lightness(object)-lightness(handle));
  assert(gap>=15,name+': the object and handle inks are only '+gap.toFixed(1)+' L* apart');
  console.log('   '+name+' : objet '+ratio(object,bg).toFixed(2)+':1, poignée '+ratio(handle,bg).toFixed(2)+
   ':1, écart de clarté '+gap.toFixed(1));
 }
});
check('The coupler branches stay apart for colour-blind readers, and read as text in both themes',()=>{
 // ℓouis's third 22 November series, « Pertes de coupleur » point 4: « augmenter le
 // contraste entre les branches (vert et crème trop proches), couleurs adaptées aux
 // personnes daltoniennes ». Measured before: worst CIEDE2000 13.9 (light) and 11.5
 // (dark) between the two branches, over normal vision and the three dichromacies.
 // The bound is 20 for every pair of the three outputs; each ink also writes the captions
 // of its fields, so it must reach 4.5:1 (WCAG 1.4.3) on the background.
 const css=fs.readFileSync(path.join(__dirname,'..','web','mobile.css'),'utf8');
 const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
 const unlinear=c=>c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 const luminance=c=>c.map(linear).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 const ratio=(a,b)=>{const [x,y]=[luminance(a),luminance(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};
 const lab=c=>{
  const [r,g,b]=c.map(linear);
  const xyz=[(.4124*r+.3576*g+.1805*b)/.95047,.2126*r+.7152*g+.0722*b,(.0193*r+.1192*g+.9505*b)/1.08883];
  const f=xyz.map(t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116);
  return [116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])];
 };
 const rad=Math.PI/180;
 const de2000=([L1,a1,b1],[L2,a2,b2])=>{
  const C1=Math.hypot(a1,b1),C2=Math.hypot(a2,b2),Cm=(C1+C2)/2,G=.5*(1-Math.sqrt(Cm**7/(Cm**7+25**7)));
  const A1=(1+G)*a1,A2=(1+G)*a2,C1p=Math.hypot(A1,b1),C2p=Math.hypot(A2,b2);
  const h1=(Math.atan2(b1,A1)/rad+360)%360,h2=(Math.atan2(b2,A2)/rad+360)%360;
  let dh=h2-h1;if(C1p*C2p===0)dh=0;else if(dh>180)dh-=360;else if(dh<-180)dh+=360;
  const dH=2*Math.sqrt(C1p*C2p)*Math.sin(dh/2*rad),Lm=(L1+L2)/2,Cmp=(C1p+C2p)/2;
  const hm=C1p*C2p===0?h1+h2:Math.abs(h1-h2)<=180?(h1+h2)/2:h1+h2<360?(h1+h2+360)/2:(h1+h2-360)/2;
  const T=1-.17*Math.cos((hm-30)*rad)+.24*Math.cos(2*hm*rad)+.32*Math.cos((3*hm+6)*rad)-.2*Math.cos((4*hm-63)*rad);
  const SL=1+.015*(Lm-50)**2/Math.sqrt(20+(Lm-50)**2),SC=1+.045*Cmp,SH=1+.015*Cmp*T;
  const RT=-2*Math.sqrt(Cmp**7/(Cmp**7+25**7))*Math.sin(60*Math.exp(-(((hm-275)/25)**2))*rad);
  return Math.sqrt(((L2-L1)/SL)**2+((C2p-C1p)/SC)**2+(dH/SH)**2+RT*((C2p-C1p)/SC)*(dH/SH));
 };
 // Machado, Oliveira & Fernandes (2009), severity 1, in linear RGB.
 const machado={protan:[[.152286,1.052583,-.204868],[.114503,.786281,.099216],[-.003882,-.048116,1.051998]],
  deutan:[[.367322,.860646,-.227968],[.280085,.672501,.047413],[-.01182,.04294,.968881]],
  tritan:[[1.255528,-.076749,-.178779],[-.078411,.930809,.147602],[.004733,.691367,.3039]]};
 const seen=(c,kind)=>kind==='normal'?c:machado[kind].map(row=>unlinear(Math.min(1,Math.max(0,row.reduce((sum,v,i)=>sum+v*linear(c[i]),0)))));
 const themes=[[/:root\{([^}]*)\}/,'clair'],[/:root\[data-theme=dark\]\{([^}]*)\}/,'sombre']];
 for(const [pattern,name] of themes){
  const block=pattern.exec(css)[1];
  const token=key=>{const m=new RegExp('--'+key+':(#[0-9a-fA-F]{6})').exec(block);assert(m,name+': --'+key+' missing');return rgb(m[1]);};
  const bg=token('bg'),branches={haut:token('branch-upper'),bas:token('branch-lower'),milieu:token('branch-middle')};
  let worst=Infinity,where='';
  for(const [branch,ink] of Object.entries(branches))
   assert(ratio(ink,bg)>=4.5,name+': branch '+branch+' only '+ratio(ink,bg).toFixed(2)+':1 on the background');
  for(const kind of ['normal','protan','deutan','tritan'])for(const [a,b] of [['haut','bas'],['haut','milieu'],['bas','milieu']]){
   const gap=de2000(lab(seen(branches[a],kind)),lab(seen(branches[b],kind)));
   if(gap<worst){worst=gap;where=a+'/'+b+' '+kind;}
  }
  assert(worst>=20,name+': branches '+where+' only ΔE00 '+worst.toFixed(1)+' apart');
  console.log('   '+name+' : pire écart des branches ΔE00 '+worst.toFixed(1)+' ('+where+')');
 }
 // The selectors that give each branch its ink, and the input the neutral one.
 for(const rule of ['.instrument-path.instrument-upper{stroke:var(--branch-upper)}','.instrument-path.instrument-lower{stroke:var(--branch-lower)}',
  '.instrument-path.instrument-middle{stroke:var(--branch-middle)}','.instrument-path.instrument-input{stroke:var(--figure-object)}'])
  assert(css.includes(rule),'mobile.css lost '+rule);
});
check('Input and output stay told apart by the stroke, since they share the object ink',()=>{
 // The dispersion note promises « entrée en pointillés, sortie en trait plein ». That
 // promise is what lets one colour mean one thing, so it is pinned here.
 const dispersion=initialValues('dispersion');
 const entry=geometry('dispersion',{},dispersion).paths.find(p=>p.action==='dp-tau0');
 const exit=geometry('dispersion',{},dispersion).paths.find(p=>p.action==='dp-out');
 assert(entry&&exit,'the dispersion drew neither its entering nor its spread pulse');
 assert.equal(entry.color,exit.color,'the two pulses must share the object ink');
 assert.equal(entry.color,'object','a pulse is an object, never a handle');
 assert(entry.dashed&&!exit.dashed,'the entering pulse is dashed, the spread one solid');
});
console.log(`${count} figure presentation checks passed.`);
// The checks above read geometries; only the campaign above touches a drawing,
// a keyboard and an accessibility tree. Run without a browser this recipe proves
// nothing about selection, so it says so in a way nobody can read as full
// coverage. tools/build-android.sh passes --browser.
if(process.argv[2]!=='--browser'){
 const rule='!'.repeat(74);
 console.warn(['',rule,
  '!! CAMPAGNE DE GESTES NON EXÉCUTÉE : aucun navigateur fourni.',
  '!! La sélection au toucher, le clavier et l’arbre d’accessibilité sont restés',
  '!! hors d’exécution. Cette recette ne couvre ici que les géométries.',
  '!! Relancer avec :',
  '!!   node tools/photonics/checks/check-figures.cjs --browser <navigateur>',
  rule,''].join('\n'));
}
