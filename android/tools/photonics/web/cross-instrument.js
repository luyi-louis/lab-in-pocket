// Direct manipulation of imported curves. Chart.js and the existing curve models own the data/math.
const LabtoolsCrossModes = {
 lookup:{label:'Lecture',model:'cross-lookup',keys:['lkp-wl','lkp-abs','lkp-em'],wavelengths:['lkp-wl']},
 ratio:{label:'Absorption',model:'cross-ratio',keys:['rat-wl1','rat-alpha1','rat-wl2','rat-alpha2'],wavelengths:['rat-wl1','rat-wl2']},
 efficiency:{label:'Rendement',model:'cross-efficiency',keys:['eff-wl1','eff-eta1','eff-wl2','eff-eta2'],wavelengths:['eff-wl1','eff-wl2']},
 density:{label:'Étalonnage N × Γ',model:'cross-density',keys:['ngm-wlcal','ngm-sigcal','ngm-acal','ngm-density'],wavelengths:['ngm-wlcal']},
 conversion:{label:'α ↔ σ',model:'cross-density',keys:['ngm-alpha','ngm-sigma','ngm-density'],wavelengths:[]},
};
const LabtoolsCrossCaptions={
 'lkp-wl':'λ','lkp-abs':'Absorption','lkp-em':'Émission',
 'rat-wl1':'λ₁','rat-wl2':'λ₂','rat-alpha1':'α₁','rat-alpha2':'α₂',
 'eff-wl1':'λ₁','eff-wl2':'λ₂','eff-eta1':'η₁','eff-eta2':'η₂',
 'ngm-wlcal':'λcal','ngm-sigcal':'σcal','ngm-acal':'αcal','ngm-density':'N × Γ',
 'ngm-alpha':'α','ngm-sigma':'σ',
};
function labtoolsCrossGeometry(width,height,mode,points={}){
 const marks=[];
 for(const key of LabtoolsCrossModes[mode].wavelengths){
  const point=points[key];
  if(point)marks.push({tag:'path',attrs:{d:`M${point.x} ${point.top} V${point.bottom}`,stroke:'var(--gold)','stroke-width':1,'stroke-dasharray':'5 5',fill:'none'}});
 }
 return {width,height,paths:[],hits:[],marks};
}
function labtoolsConfigureCrossChart(chart,refreshAnnotations){
 // Match the engine's interpolation and follow the final scales after every render,
 // including historical linear/log and series-visibility controls. Never update
 // Chart.js from this hook: it only positions the independent annotation layer.
 for(const dataset of chart.data.datasets)dataset.tension=0;
 chart.config.plugins.push({id:'labtoolsCrossAnnotations',afterRender:()=>refreshAnnotations()});
}
function labtoolsBuildCrossInstrument(){
 const canvas=document.getElementById('chart');if(!canvas)return;
 document.body.classList.add('cross-direct');
 const layout=document.querySelector('.layout'),workspace=document.createElement('section'),frame=document.createElement('div');
 workspace.id='cross-instrument-workspace';workspace.className='cross-instrument-workspace';
 frame.id='cross-instrument';layout.before(workspace);
 const chooser=document.createElement('select');chooser.id='cross-mode';chooser.setAttribute('aria-label','Calcul sur les courbes');
 for(const [key,value]of Object.entries(LabtoolsCrossModes))chooser.add(new Option(value.label,key));
 const chooserRow=document.createElement('div');chooserRow.className='cross-mode-row';chooserRow.append(chooser);
 const cursors=document.createElement('fieldset');
 cursors.className='cross-cursors';
 const legend=document.createElement('legend');legend.textContent='Repère à déplacer';cursors.append(legend);
 const cursorChoices=[0,1].map(i=>{
  const label=document.createElement('label'),radio=document.createElement('input');
  radio.type='radio';radio.name='cross-cursor';radio.checked=i===0;
  label.append(radio,i===0?' λ₁':' λ₂');cursors.append(label);return radio;
 });
 workspace.append(chooserRow,cursors,frame);
 const wrap=canvas.closest('.chart-wrap');
 const hint=document.createElement('p');hint.className='figure-note';workspace.append(hint);
 const reading=document.createElement('span');reading.className='cross-reading';reading.setAttribute('role','status');workspace.append(reading);
 const error=document.createElement('p');error.id='cross-instrument-error';error.className='linked-error';error.setAttribute('role','status');workspace.append(error);
 function fold(title){const d=document.createElement('details'),s=document.createElement('summary');s.textContent=title;d.append(s);workspace.append(d);return d;}
 const imports=fold('Importer des courbes');const importPanel=document.querySelector('.import-panel');if(importPanel)imports.append(importPanel);
 const controls=fold('Affichage des courbes');const chartControls=document.querySelector('.chart-controls');if(chartControls)controls.append(chartControls);
 const explanations=fold('Formules et conventions');
 const notes=new Map();
 for(const [id,model]of LabtoolsModels)if(model.anchor){
  const section=document.getElementById(model.anchor).closest('section');
  const formula=section.querySelector('.formula-details');if(formula){const box=document.createElement('div');box.dataset.model=id;box.append(formula);explanations.append(box);notes.set(id,box);}
  section.hidden=true;
 }
 const conventions=document.createElement('p');conventions.className='figure-note';
 conventions.textContent='Interpolation linéaire dans la courbe importée, sans extrapolation. Une inversion ambiguë est signalée. Étalonnage N × Γ : section efficace absolue requise ; aucune conversion de dB/m en dBm.';explanations.append(conventions);
 // Keep original result containers and handlers available to the preserved engines, outside the primary UI.
 layout.hidden=true;
 let mode='lookup';
 const getField=key=>LabtoolsFields.get(key),allKeys=[...new Set(Object.values(LabtoolsCrossModes).flatMap(x=>x.keys))];
 const targets=Object.fromEntries(allKeys.map(key=>[key,{
  label:LabtoolsCrossCaptions[key],caption:LabtoolsCrossCaptions[key],hidden:()=>!LabtoolsCrossModes[mode].keys.includes(key),
  readout:()=>{const f=getField(key);return (f.entry.value?labtoolsDisplayText(labtoolsParseInput(f.entry.value)):'…')+' '+f.select.selectedOptions[0].textContent;},
  editValue:()=>getField(key).entry.value,unit:()=>getField(key).select.value,
  units:()=>[...getField(key).select.options].map(o=>({label:o.textContent,value:o.value})),
  chooseUnit(value){const f=getField(key);f.select.value=value;f.select.dispatchEvent(new Event('change',{bubbles:true}));},
  write(raw){const f=getField(key);f.entry.value=raw;f.entry.dispatchEvent(new Event('input',{bubbles:true}));},
  origin:()=>getField(key).field.dataset.valueState||'empty',
 }]));
 function points(){
  const result={},def=LabtoolsCrossModes[mode],area=myChart.chartArea;if(!area||isPlaceholder())return result;
  for(const key of def.wavelengths){const value=getField(key).getBase();if(Number.isFinite(value)){
   const x=myChart.scales.x.getPixelForValue(value);if(x>=area.left&&x<=area.right)result[key]={x,top:area.top,bottom:area.bottom};
  }}
  return result;
 }
 const instrument=labtoolsCreateInteractiveFigure(frame,{
  description:'Courbes importées. Touchez le graphique à la longueur d’onde à lire, ou saisissez sa valeur dans le champ.',
  editorId:'cross-local-editor',valueId:'cross-local-value',unitId:'cross-local-unit',targets,
  annotationOrder:allKeys,geometry:(w,h)=>labtoolsCrossGeometry(w,h,mode,points()),
  validation:()=>{const error=document.getElementById('linked-error-'+LabtoolsCrossModes[mode].model);return error?.dataset.raw??error?.textContent??'';},
 });
 instrument.plot.prepend(wrap);
 labtoolsConfigureCrossChart(myChart,()=>instrument.refresh());
 myChart.options.plugins.legend.display=false;
 myChart.options.plugins.tooltip.enabled=false;
 myChart.options.events=[];
 myChart.options.scales.x.title.display=true;
 myChart.options.scales.x.title.text='Longueur d’onde (nm)';
 myChart.options.animation=false;
 function chartText(){
  const scale=Math.max(1,parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--text-scale'))||1);
  for(const axis of ['x','y'])myChart.options.scales[axis].ticks.font={family:'CMU Bright',size:11*scale};
  myChart.options.scales.x.ticks.maxTicksLimit=scale>1.4?4:6;
  myChart.options.scales.x.ticks.callback=value=>value;
  myChart.options.scales.y.ticks.maxTicksLimit=scale>1.4?5:10;
  myChart.options.scales.y.title.display=true;
  myChart.update('none');
 }
 function refresh(){
  const missing=isPlaceholder();
  const curveUnit=missing?document.getElementById('curve-unit').value:ionData().unit;
  for(const key of ['lkp-abs','lkp-em'])getField(key).select.options[0].textContent=curveUnit;
  const axis=curveUnit==='dB/m'?'Coefficient (dB/m)':curveUnit==='rel.'?'Valeur relative':'Section efficace (×10⁻²⁵ m²)';
  if(myChart.options.scales.y.title.text!==axis){myChart.options.scales.y.title.text=axis;myChart.update('none');}
  const source=document.getElementById('linked-error-'+LabtoolsCrossModes[mode].model),text=source?.dataset.raw??source?.textContent??'';
  if(error.dataset.raw!==text){error.dataset.raw=text;error.replaceChildren(...labtoolsSymbolNodes(text));}
  for(const [id,note]of notes)note.hidden=id!==LabtoolsCrossModes[mode].model;
  cursors.hidden=missing||LabtoolsCrossModes[mode].wavelengths.length!==2;
  hint.textContent=missing?'Importez une courbe CSV pour afficher ses points.':mode==='conversion'?'Modifiez α, σ ou N × Γ.':'Touchez le graphique à la longueur d’onde à lire. Pour la saisir, touchez son champ.';
  instrument.refresh();
 }
 chooser.addEventListener('change',()=>{instrument.close();mode=chooser.value;cursorChoices[0].checked=true;reading.textContent='';refresh();});
 document.getElementById('curve-unit').addEventListener('change',refresh);
 instrument.plot.addEventListener('click',event=>{
  if(isPlaceholder())return;
  const def=LabtoolsCrossModes[mode];if(!def.wavelengths.length)return;
  const r=canvas.getBoundingClientRect(),x=event.clientX-r.left,y=event.clientY-r.top,area=myChart.chartArea;
  if(x<area.left||x>area.right||y<area.top||y>area.bottom)return;
  const wavelength=myChart.scales.x.getValueForPixel(x),range=ionData().range;
  if(!Number.isFinite(wavelength)||wavelength<range[0]||wavelength>range[1])return;
  const key=def.wavelengths[def.wavelengths.length===2&&cursorChoices[1].checked?1:0];
  instrument.close();
  getField(key).setBase(wavelength);labtoolsLinkedEdit(key);
  reading.textContent=targets[key].label+' '+targets[key].readout();
 });
 new MutationObserver(()=>{chartText();instrument.refresh();}).observe(document.documentElement,{attributes:true,attributeFilter:['style']});
 document.addEventListener('labtools-values',refresh);chartText();myChart.resize();refresh();
}
if(typeof module!=='undefined'&&module.exports)module.exports={LabtoolsCrossModes,labtoolsCrossGeometry,labtoolsConfigureCrossChart};
