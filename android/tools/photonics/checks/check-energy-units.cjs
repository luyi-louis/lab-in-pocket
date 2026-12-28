// Exercise the actual field adapter with unit options from the generated HTML.
// Regression: anonymous cm⁻¹ and % selectors must preserve historical engine units.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const E=require('../../../../engines/javascript');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'../../../lip-android/src/main/assets/photonics/photonics_toolbox.html'),'utf8');
const attributes=raw=>Object.fromEntries([...raw.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,key,value])=>[key,value]));
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.listeners={};this.attributes={};this.classList={add(){}};this.textContent='';}
 append(node){this.children.push(node);node.parent=this;}
 before(node){this.parent.append(node);}
 insertAdjacentElement(_where,node){this.parent.append(node);}
 closest(selector){if(selector==='.field')return this.group.parent;return this.group;}
 querySelector(selector){return this.children.find(node=>node.tag===selector)||null;}
 setAttribute(key,value){this.attributes[key]=String(value);}
 removeAttribute(key){delete this.attributes[key];}
 hasAttribute(key){return key in this.attributes;}
 addEventListener(name,handler){(this.listeners[name]??=[]).push(handler);}
 dispatchEvent(event){for(const handler of this.listeners[event.type]||[])handler(event);}
}
class Input extends Element {constructor(){super('input');this._value='';}get value(){return this._value;}set value(value){this._value=String(value);}}
class Option {constructor(text,value){this.textContent=text;this.value=String(value);}}
class Select extends Element {
 constructor(){super('select');this.options=[];this._value='';}
 add(option){this.options.push(option);if(this.options.length===1)this.value=option.value;}
 get value(){return this._value;}set value(value){this._value=this.options.some(option=>option.value===String(value))?String(value):'';}
}
class Event {constructor(type){this.type=type;}}
const inputs=[];
for(const [,rawInput,,rawOptions]of html.matchAll(/<input\b([^>]*\bid="eb-[^"]+"[^>]*)>\s*<select\b([^>]*)>([\s\S]*?)<\/select>/g)){
 const id=attributes(rawInput).id,original=new Input(),group=new Element('group'),field=new Element('field'),label=new Element('label'),select=new Select();
 original.id=id;original.group=group;label.textContent=id;field.append(label);field.append(group);group.append(original);group.append(select);
 for(const [,raw,text]of rawOptions.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)){
  const option=new Option(text.trim(),attributes(raw).value??text.trim());select.add(option);if(/\bselected\b/.test(raw))select.value=option.value;
 }
 inputs.push(original);
}
let model={given:{},order:[]},result,edits=0;
const context=vm.createContext({HTMLInputElement:Input,Option,Event,LabtoolsManaged:new Set(inputs.map(input=>input.id)),
 document:{querySelectorAll:()=>inputs,createElement:tag=>tag==='input'?new Input():tag==='select'?new Select():new Element(tag),dispatchEvent(){}},
 labtoolsLinkedEdit(id){
  edits++;
  const value=vm.runInContext(`LabtoolsFields.get(${JSON.stringify(id)}).getBase()`,context);
  if(value===null)delete model.given[id];else model.given[id]=value;
  model.order=model.order.filter(key=>key!==id).concat(id);result=E.propagate('energy',{...model,source:id});model.given=result.given;return true;
 }});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../web/field-adapters.js'),'utf8'),context);
vm.runInContext('labtoolsPrepareFields()',context);
// The application's own reader: an assertion on a displayed text also proves the
// text reads back as the number it claims to be, and never replaces the canonical
// value as the thing being measured.
const parseInput=vm.runInContext('labtoolsParseInput',context);
const get=id=>vm.runInContext(`LabtoolsFields.get(${JSON.stringify(id)})`,context);
let checks=0;
// SHOWN FROM THE LARGEST UNIT DOWN since ℓouis's ticket of 22 November, which is why
// several of these rows were reversed. The default each field OPENS ON is unchanged and
// is checked by check-unit-menus.cjs over all 132 prepared fields: nm for a wavelength,
// mJ for a pump energy, cm for a rod — none of them a first row any more.
const expectedUnits={
 'eb-lam':[['µm',1e-6],['nm',1e-9]],'eb-sigma':[['×10⁻²⁰ cm²',1e-24],['×10⁻²⁴ m²',1e-24]],
 'eb-g0':[['cm⁻¹',1]],'eb-l':[['m',1],['cm',1e-2],['mm',1e-3]],
 'eb-loss':[['%',1]],'eb-area':[['cm²',1e-4],['mm²',1e-6]],
 'eb-Fin':[['J/cm²',1e4],['mJ/cm²',10]],'eb-Epump':[['J',1],['mJ',1e-3]],
};
for(const [id,expected]of Object.entries(expectedUnits))assert.deepEqual(get(id).select.options.map(option=>[option.textContent,Number(option.value)]),expected,id+' labels convert to the declared canonical unit');checks++;
for(const [id,unit]of [['eb-g0','cm⁻¹'],['eb-loss','%']]){
 const field=get(id);assert(field,id+' exists');assert.equal(field.select.options.length,1);assert.equal(field.select.options[0].textContent,unit);assert.equal(Number(field.select.value),1);
}checks++;
const entries=[['eb-lam','1e-9',1000],['eb-sigma','1e-24',1],['eb-g0','1',.01],['eb-l','1',1],['eb-loss','1',10],['eb-area','1e-6',1],['eb-Fin','1e4',.01]];
for(const [id,unit,value]of entries){const field=get(id);assert(field,id+' exists');field.select.value=unit;assert.equal(field.select.value,unit,id+' requested unit available');field.select.dispatchEvent(new Event('change'));field.entry.value=String(value);field.entry.dispatchEvent(new Event('input'));assert(Number.isFinite(field.getBase()),id+' canonical value remains finite');}
assert.equal(get('eb-g0').getBase(),.01);assert.equal(get('eb-loss').getBase(),10);checks++;
assert.deepEqual(result.errors,[]);
const values=result.values,near=(actual,expected)=>assert(Number.isFinite(actual)&&Math.abs(actual-expected)<=1e-11*Math.max(Math.abs(expected),1e-300),`${actual} != ${expected}`);
near(values['eb-gain'],Math.E);const fsat=6.62607015e-34*299792458/1e-6/1e-24;near(values['eb-fsat'],fsat);checks++;
const fout=fsat*Math.log1p(Math.E*Math.expm1(100/fsat));near(values['eb-fout'],fout);near(values['eb-eout'],fout*1e-6*.9);checks++;
get('eb-Epump').setBase(.001);const previousEdits=edits,previousOrder=[...model.order];
for(const id of Object.keys(expectedUnits)){
 const field=get(id),canonical=field.getBase();assert(Number.isFinite(canonical),id+' initial canonical value');
 for(const option of field.select.options){field.select.value=option.value;field.select.dispatchEvent(new Event('change'));near(field.getBase(),canonical);assert.equal(field.select.value,option.value);}
}
assert.equal(edits,previousEdits);assert.deepEqual(model.order,previousOrder);checks++;
const fluence=get('eb-Fin');fluence.select.value='10';assert.equal(fluence.select.value,'10','mJ/cm² must stay selectable');
fluence.select.dispatchEvent(new Event('change'));
near(fluence.getBase(),100);                      // the canonical J/m², untouched by the menu
assert.equal(fluence.entry.value,'10');           // and the exact text that carries it
near(parseInput(fluence.entry.value)*10,fluence.getBase());
fluence.entry.value='20';fluence.entry.dispatchEvent(new Event('input'));near(fluence.getBase(),200);assert.deepEqual(result.errors,[]);assert(Number.isFinite(result.values['eb-eout']));checks++;
const sigma=get('eb-sigma');assert.notEqual(sigma.select.options[0].value,sigma.select.options[1].value);
for(const option of sigma.select.options){sigma.select.value=option.value;sigma.select.dispatchEvent(new Event('change'));assert.equal(sigma.entry.value,'1');near(sigma.getBase(),1e-24);}checks++;
get('eb-g0').setBase(.02);get('eb-loss').setBase(20);
near(get('eb-g0').getBase(),.02);near(get('eb-loss').getBase(),20);                        // canonical values
assert.equal(get('eb-g0').entry.value,'0.02');assert.equal(get('eb-loss').entry.value,'20'); // expected texts
near(parseInput(get('eb-g0').entry.value),.02);near(parseInput(get('eb-loss').entry.value),20);checks++;
// Unit switches must survive rounding and even an unrepresentable display scale.
const wavelength=get('eb-lam');
function wavelengthUnit(label){
 const option=wavelength.select.options.find(o=>o.textContent===label);
 assert(option,'eb-lam must still offer '+label);
 wavelength.select.value=option.value;
 assert.equal(wavelength.select.value,option.value,label+' must be selectable, not fall back to the empty string');
 wavelength.select.dispatchEvent(new Event('change'));
}
const precise=1.2345678901234567e-6, editsBeforeSwitches=edits;
wavelength.setBase(precise);
for(const unit of ['µm','nm','µm','nm']){
 wavelengthUnit(unit);
 assert.equal(wavelength.getBase(),precise);
 assert.equal(edits,editsBeforeSwitches);
}checks++;
wavelengthUnit('µm');
wavelength.setBase(1e301);
assert.equal(wavelength.getBase(),1e301);               // the canonical metres are what is measured
assert.equal(wavelength.entry.value,'1e+307');          // shown in µm, exact expected text
near(parseInput(wavelength.entry.value)*1e-6,wavelength.getBase());
wavelengthUnit('nm');
assert.equal(wavelength.getBase(),1e301);               // an undisplayable scale loses no canonical bit
assert.equal(wavelength.entry.value,'Hors plage');      // a deliberate sentinel, never a number
assert.equal(parseInput(wavelength.entry.value),null);
assert(wavelength.validationMessage());
wavelengthUnit('µm');
assert.equal(wavelength.getBase(),1e301);
assert.equal(wavelength.entry.value,'1e+307');
near(parseInput(wavelength.entry.value)*1e-6,wavelength.getBase());
assert.equal(wavelength.validationMessage(),'');
assert.equal(edits,editsBeforeSwitches);checks++;
console.log('PASS',checks,'energy fixed-unit adapter/engine checks',JSON.stringify({gain:values['eb-gain'],Fsat:values['eb-fsat'],Fout:values['eb-fout'],Eout:values['eb-eout']}));
