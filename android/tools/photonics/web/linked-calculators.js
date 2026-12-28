// Reciprocal adapters around the unchanged historical forward engines.
// Default parameters describe generic models; measurements and proprietary catalogues stay empty.
const LabtoolsModels = new Map();
const LabtoolsManaged = new Set();
let labtoolsWritingEngine = false;
// Generic model inputs for the first view of theoretical plots. An erased input
// stays erased until the user changes another constraint or reopens the tool.
const LabtoolsPlotDefaults = {
 linewidth:{'lw-dlam':1e-9},
 dispersion:{'dp-L':1000,'dp-tau0':5e-12},
 gbeam:{'gb-lam':1064,'gb-w0':100,'gb-z':.03,'gb-mfd':8,'gb-fcol':.025},
 lens:{'ln-f':.05,'ln-s':.15},
 energy:{'eb-fsat':1e4,'eb-gain':3,'eb-Fin':5e3},
};
function labtoolsEngineOptions(){return {pulseShape:document.getElementById('pl-shape')?.value||'gauss',beamProfile:document.getElementById('li-profile')?.value||'gauss',lensMode:'ray',
 couplerBranches:typeof LabtoolsCoupler!=='undefined'?LabtoolsCoupler.branches:2,
 fibreProfile:typeof LabtoolsFibreProfile!=='undefined'?LabtoolsFibreProfile.value:'step'};}
function labtoolsModelDefinitions(){
 for(const [id,model] of LipEngine.createModels(labtoolsEngineOptions())){
  // The generic inputs of the first plot come FIRST, the model's own constants after
  // them (D and λ, M² and n, a loss). The initial order is an age: a constant placed
  // first was the oldest given, so the first edit recomputed it — D instead of the
  // proposed length, or a hidden M². Third 22 November series, dispersion inverse.
  // The plot's value still wins on a shared key, as Object.assign gave it.
  model.defaults={...LabtoolsPlotDefaults[id],...model.defaults,...LabtoolsPlotDefaults[id]};
  if(id==='lens'){
   model.outputs=model.outputs.filter(output=>output.id==='ln-image');
   model.render=null;
  }
  LabtoolsModels.set(id,model);
 }
}

function labtoolsAddLinkedOutputs() {
 labtoolsModelDefinitions();
 if(typeof labtoolsAddCrossModels==='function')labtoolsAddCrossModels();
 for(const [id,model] of LabtoolsModels) {
  const panel=model.anchor?document.getElementById(model.anchor)?.closest('section'):document.getElementById('panel-'+id);if(!panel)continue;
  if(model.anchor)panel.dataset.linkedModel=id;
  for(const spec of model.outputs) {
   const field=document.createElement('div');field.className='field';
   const label=document.createElement('label');label.textContent=spec.label;label.htmlFor=spec.id;
   const group=document.createElement('div');group.className='input-group';
   const input=document.createElement('input');input.type='number';input.id=spec.id;input.step='any';input.dataset.baseScale=String(spec.scale);
   const unit=document.createElement('span');unit.className='input-unit';unit.textContent=spec.unit;
   group.append(input,unit);field.append(label,group);panel.append(field);
  }
  for(const relation of model.relations)for(const key of relation.keys)LabtoolsManaged.add(key);
  // An output that enters a relation only under an option (the third branch of the
  // coupler) is managed from the start, like the quantities it will be solved with.
  for(const spec of model.outputs)LabtoolsManaged.add(spec.id);
 }
}
function labtoolsInitLinked() {
 for(const [id,model] of LabtoolsModels) {
  if(!labtoolsModelPanel(id))continue;
  model.userEdited=new Set();
  for(const [key,value]of Object.entries(model.defaults)) {
   const field=LabtoolsFields.get(key);if(!field)continue;
   field.setBase(value);model.given[key]=value;model.order.push(key);
  }
  labtoolsSolveModel(id,null);
 }
}
function labtoolsLinkedEdit(id) {
 const panel=LabtoolsFields.get(id)?.original.closest('[data-linked-model],.tab-panel');
 const name=panel?.dataset.linkedModel||panel?.id.slice(6),model=LabtoolsModels.get(name);
 if(!model)return false;
 (model.userEdited??=new Set()).add(id);
 const value=LabtoolsFields.get(id).getBase();
 if(value===null)delete model.given[id];else model.given[id]=value;
 model.order=model.order.filter(key=>key!==id);model.order.push(id);
 labtoolsSolveModel(name,id);return true;
}
function labtoolsSolveModel(name,source) {
 const model=LabtoolsModels.get(name);if(!model)return;
 const options=labtoolsEngineOptions();
 const definition=LipEngine.createModels(options).get(name);if(definition)model.relations=definition.relations;
 const relations=LipEngine.relationsFor(name,model,options);
 const result=LabtoolsRelations.solve(model.given,model.order,relations,source);
 model.given=result.given;
 model.values=result.values;
 model.computed=new Set(Object.keys(result.values).filter(key=>!Object.hasOwn(result.given,key)));
 model.readouts=LipEngine.derivedResults(name,result.values);
 for(const key of new Set(relations.flatMap(r=>r.keys))) {
  const field=LabtoolsFields.get(key);if(field && key!==source)field.setBase(result.values[key]??null);
 }
 for(const [key,field]of LabtoolsFields)if(labtoolsModelPanel(name).contains(field.original)) {
  const value=field.getBase();
  const state=value===null?'empty':model.computed.has(key)?'calculated':Object.hasOwn(model.defaults,key)&&!model.userEdited?.has(key)?'default':'user';
  field.field.dataset.valueState=state;
 }
 // Forward engines supply explanatory secondary results, never round our linked quantities.
 if(model.render && typeof window[model.render]==='function') {
  labtoolsWritingEngine=true;
  try {
   if(name==='proptime')_ptSource='L';
   if(name==='linewidth')_lwSource='dlam';
   if(name==='pulsedmg')for(const id of ['pl-ppk','pl-E'])document.getElementById(id).dataset.auto='';
   window[model.render]();
  } finally {labtoolsWritingEngine=false;}
 }
 let error=document.getElementById('linked-error-'+name);
 if(!error){error=document.createElement('p');error.id='linked-error-'+name;error.className='linked-error';error.setAttribute('role','status');error.setAttribute('data-i18n-source','');labtoolsModelPanel(name).prepend(error);}
 const imageAtInfinity=name==='lens'&&LipEngine.lensAtFocus(result.values['ln-f'],result.values['ln-s'],result.values['ln-image']);
 // Each message is translated on its own, before they are joined (French / English).
 const text=result.errors.filter(e=>!imageAtInfinity||e.target!=='ln-image').map(e=>typeof labtoolsT==='function'?labtoolsT(e.message):e.message).filter((v,i,a)=>a.indexOf(v)===i).join(' ');
 // A message names its quantities as the figure does, z_{R} with its index (third 22
 // November series, notations): the raw text is kept for the instruments that relay it.
 error.dataset.raw=text;
 if(typeof labtoolsSymbolNodes==='function')error.replaceChildren(...labtoolsSymbolNodes(text,false,true));else error.textContent=text;
 document.dispatchEvent(new Event('labtools-values'));
}
function labtoolsModelPanel(name){return document.getElementById('panel-'+name)||document.querySelector('[data-linked-model="'+name+'"]');}
