// Display-unit contract: logarithmic powers, exact canonical preservation and
// chronological edits. DOM fixture checks the actual adapter event handlers.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const U=require('../web/power-units.js'),E=require('../../../../engines/javascript');
let checks=0;
function check(name,run){run();checks++;console.log('PASS',name);}
const near=(value,expected)=>assert(Number.isFinite(value)&&Math.abs(value-expected)<=2e-12*Math.max(Math.abs(expected),1e-300),`${value} != ${expected}`);
check('dBm reference and negative levels work in W and mW canonical units',()=>{
 for(const [watts,dbm] of [[1e-6,-30],[1e-3,0],[1,30],[25e3,73.97940008672037]]){
  near(U.toDisplay(watts,'dBm'),dbm);near(U.fromDisplay(dbm,'dBm'),watts);
  near(U.toDisplay(watts*1000,'dBm','mW'),dbm);near(U.fromDisplay(dbm,'dBm','mW'),watts*1000);
 }
});
// Every unit of the conversion table, not only those a menu still offers: a value
// inherited in pW or nW stays convertible although both left the menus.
const convertible=['pW','nW','µW','mW','W','kW','dBm'];
check('Every power display unit round-trips without changing the canonical convention',()=>{
 for(const unit of convertible)assert(U.isUnit(unit),unit+' left the conversion table');
 for(const offered of Object.values(U.profiles))for(const {value:unit}of offered)
  assert(convertible.includes(unit),unit+' is offered in a menu but is not in this inventory');
 for(const base of ['W','mW'])for(const unit of convertible)for(const value of [1e-12,.0123456789123,25e3])
  near(U.fromDisplay(U.toDisplay(value,unit,base),unit,base),value);
});
check('Zero power is negative infinity dBm, never a fabricated finite floor',()=>{
 assert.equal(U.toDisplay(0,'dBm'),-Infinity);assert.equal(U.format(-Infinity),'−∞');
 assert.equal(U.fromDisplay(U.parse('−∞','dBm'),'dBm'),0);
 assert.throws(()=>U.parse('−∞','W'),/Nombre/);
});
check('Negative linear power and unrepresentable extremes fail explicitly',()=>{
 for(const unit of ['W','mW','µW'])assert.throws(()=>U.fromDisplay(-1,unit),/positive/);
 assert.throws(()=>U.fromDisplay(4000,'dBm'),/grande/);
 assert.throws(()=>U.fromDisplay(-4000,'dBm'),/faible/);
 assert.throws(()=>U.parse('1e999','W'),/grande/);assert.throws(()=>U.parse('1e-999','W'),/faible/);
 assert.throws(()=>U.toDisplay(Number.MAX_VALUE,'pW'),/grande/);
 assert.throws(()=>U.toDisplay(Number.MIN_VALUE,'kW'),/faible/);
 assert(Number.isFinite(U.toDisplay(Number.MIN_VALUE,'dBm')));
 assert(Number.isFinite(U.toDisplay(Number.MAX_VALUE,'dBm')));
});
check('Power classification excludes density, energy, attenuation and curve units',()=>{
 for(const unit of ['W/cm²','J','J/cm²','dB','dB/m','m/W','%','courbe'])assert.equal(U.isUnit(unit),false,unit);
});
check('Read-only powers safely display zero, absent values and unit overflow',()=>{
 assert.deepEqual(U.readout(0,'dBm'),{text:'−∞',error:''});
 assert.deepEqual(U.readout(undefined,'dBm'),{text:'…',error:''});
 assert.equal(U.readout(Number.MAX_VALUE,'pW').text,'Hors plage');
 assert.match(U.readout(Number.MAX_VALUE,'pW').error,/grande/);
 assert.equal(U.readout(Number.MIN_VALUE,'kW').text,'Hors plage');
 assert.match(U.readout(Number.MIN_VALUE,'kW').error,/faible/);
 assert.equal(U.readout(1e-3,'dBm').text,'0');
});

// Small DOM fixture: no browser layout assumptions, only native value properties,
// select options and events used by the shared field adapter.
class Node {
 constructor(tag='div'){this.tag=tag;this.children=[];this.style={};this.dataset={};this.attributes={};this.listeners={};this.textContent='';}
 append(node){this.children.push(node);node.parent=this;}
 remove(){this.parent.children=this.parent.children.filter(node=>node!==this);}
 setAttribute(key,value){this.attributes[key]=String(value);}
 removeAttribute(key){delete this.attributes[key];}
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
 dispatchEvent(event){for(const fn of this.listeners[event.type]||[])fn(event);}
 querySelector(selector){return this.children.find(node=>selector==='select'?node.tag==='select':node.tag==='suffix')||null;}
 insertAdjacentElement(_where,node){this.parent.append(node);}
}
class Input extends Node {
 constructor(){super('input');this._value='';}
 get value(){return this._value;}
 set value(value){this._value=String(value);}
}
class Select extends Node {
 constructor(){super('select');this.options=[];this._value='';}
 add(option){this.options.push(option);if(this.options.length===1)this._value=option.value;}
 get value(){return this._value;}
 set value(value){this._value=this.options.some(option=>option.value===String(value))?String(value):'';}
 get selectedOptions(){return this.options.filter(option=>option.value===this._value);}
}
class Option {constructor(label,value){this.textContent=label;this.value=String(value);}}
class Event {constructor(type){this.type=type;}}
let edits=0;
const context=vm.createContext({Number,Math,Map,Set,Object,RangeError,HTMLInputElement:Input,Option,Event,
 LabtoolsManaged:new Set(),labtoolsWritingEngine:false,labtoolsLinkedEdit:()=>{edits++;return true;},
 document:{createElement:tag=>tag==='input'?new Input():tag==='select'?new Select():new Node(tag),dispatchEvent(){}}});
for(const file of ['power-units.js','field-adapters.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../web',file),'utf8'),context);
// The application's own reader, so an assertion on a displayed text also proves
// that the text can be read back as the number it claims to be.
const parseInput=vm.runInContext('labtoolsParseInput',context);
function field(id,base='W',unit=base,initial=''){
 const original=new Input();original.id=id;original.value=initial;
 const group=new Node(),field=new Node(),label=new Node('label');label.textContent=id;group.append(original);
 let historical=null;
 if(id==='pl-ppk'){
  historical=new Select();historical.add(new Option('kW','1e3'));historical.add(new Option('W','1'));historical.value='1e3';group.append(historical);
 } else {const suffix=new Node('suffix');suffix.textContent=unit;group.append(suffix);}
 context.args=[original,field,group,label,base];vm.runInContext('labtoolsPreparePowerField(...args)',context);
 const result=vm.runInContext(`LabtoolsFields.get(${JSON.stringify(id)})`,context);
 return {...result,historical};
}
// A <select> asked for an absent value falls back to the empty string, and the
// scenario then measures something else entirely. Every unit change asserts that
// the unit is really offered before it means anything.
const choose=(field,unit)=>{
 field.select.value=unit;
 assert.equal(field.select.value,unit,unit+' is absent from the menu of '+field.original.id);
 field.select.dispatchEvent(new Event('change'));
};
const enter=(field,value)=>{field.entry.value=value;field.entry.dispatchEvent(new Event('input'));};
check('Historical kW renderer is isolated from the nonlinear display menu',()=>{
 const f=field('pl-ppk','W','kW','25');assert.equal(f.getBase(),25000);
 assert.equal(f.historical.value,'1');assert.equal(f.original.value,'25000');assert.equal(f.entry.value,'25');
 // The level is read from the canonical quantity, not from the displayed text, so
 // a change of rendering cannot break this; the text is then asserted on its own.
 choose(f,'dBm');assert.equal(f.getBase(),25000);
 near(U.toDisplay(f.getBase(),'dBm','W'),73.97940008672037);
 assert.equal(f.getDisplayText(),'73.98');near(parseInput(f.getDisplayText()),73.98);
 enter(f,'−30');near(f.getBase(),1e-6);assert.equal(f.historical.value,'1');near(Number(f.original.value),1e-6);
});
check('Changing unit preserves all canonical bits and creates no input edit',()=>{
 const f=field('pa-Pp'),canonical=.123456789123456;f.setBase(canonical);const before=edits;
 // Over this field's own menu, so the loop cannot go vacuous if a profile changes.
 assert(f.select.options.length>1,'pa-Pp must offer a choice of units');
 for(let i=0;i<10;i++)for(const option of f.select.options){choose(f,option.value);assert.equal(f.getBase(),canonical);}
 assert.equal(edits,before);assert.equal(Number(f.original.value),canonical);
});
check('Coupler dBm edits retain its mW canonical basis',()=>{
 const f=field('cp-pin','mW');choose(f,'dBm');enter(f,'0');assert.equal(f.getBase(),1);
 enter(f,'−10');near(f.getBase(),.1);
 choose(f,'W');near(f.getBase(),.1);near(U.toDisplay(f.getBase(),'W','mW'),1e-4);
 assert.equal(f.getDisplayText(),'0.0001');near(parseInput(f.getDisplayText()),1e-4);
});
check('Zero and display overflow retain canonical power through unit changes',()=>{
 const f=field('pa-outpower');f.setBase(0);choose(f,'dBm');assert.equal(f.entry.value,'−∞');assert.equal(f.getBase(),0);
 // pW left every menu, so the overflow is provoked with the smallest linear unit
 // this field still offers. The intention is unchanged: a display scale the
 // canonical value cannot be shown in is contained without losing that value.
 // Chosen by SCALE and not by position: since 22 November the menu runs from the
 // largest unit down, so the first row is the biggest and taking it would have
 // measured the opposite of what this check means.
 const linear=f.select.options.map(option=>option.textContent).filter(unit=>unit!=='dBm');
 const overflowing=linear.reduce((smallest,unit)=>
  U.toDisplay(1,unit,'mW')>U.toDisplay(1,smallest,'mW')?unit:smallest);
 assert.equal(overflowing,'mW','The average-power menu must still offer mW as its smallest linear unit');
 f.setBase(Number.MAX_VALUE);choose(f,overflowing);
 assert.equal(f.getBase(),Number.MAX_VALUE);assert.equal(f.getDisplayText(),'Hors plage');
 assert.match(f.validationMessage(),/grande/);
 choose(f,'dBm');assert.equal(f.getBase(),Number.MAX_VALUE);assert.equal(f.validationMessage(),'');
 f.setBase(Number.MIN_VALUE);choose(f,'kW');assert.equal(f.getBase(),Number.MIN_VALUE);assert.match(f.validationMessage(),/faible/);
 choose(f,'W');assert.equal(f.getBase(),Number.MIN_VALUE);assert.equal(f.validationMessage(),'');
});
check('Zero is displayed for permitted physical results without extending positive-only models',()=>{
 const defaults=E.createModels().get('coupler').defaults;
 const result=E.propagate('coupler',{given:{...defaults,'cp-pin':0},order:Object.keys(defaults).concat('cp-pin'),source:'cp-pin'});
 assert.deepEqual(result.errors,[]);
 for(const id of ['cp-pin','cp-pc','cp-pt']){
  const f=field(id,'mW');f.setBase(result.values[id]);choose(f,'dBm');
  assert.equal(f.getBase(),0);assert.equal(f.getDisplayText(),'−∞');assert.equal(f.validationMessage(),'');
 }
 const pump=E.derivedResults('pumpabs',{'pa-Pp':1,'pa-alpha':0,'pa-L':1});
 assert.equal(pump['pa-absorbed'],0);assert.equal(U.toDisplay(pump['pa-absorbed'],'dBm'),-Infinity);
 assert.throws(()=>E.solve('satpower','sp-lam',{'sp-sigma':1e-25,'sp-tau':.01,'sp-mfd':6e-6,'sp-gamma':1,'sp-result':0}),/positive/);
});
check('Invalid edits never send negative, infinite or rounded-zero powers to the engine',()=>{
 const f=field('pl-pavg');
 for(const [unit,value]of [['W','-1'],['W','1e-999'],['dBm','4000'],['dBm','-4000']]){
  choose(f,unit);enter(f,value);assert.equal(f.getBase(),null);assert.equal(f.original.value,'');assert(f.validationMessage());
 }
 choose(f,'dBm');enter(f,'−∞');assert.equal(f.getBase(),0);assert.equal(f.validationMessage(),'');
 enter(f,'-30');near(f.getBase(),1e-6);assert.equal(f.validationMessage(),'');
});
check('Inventory covers generated powers without misclassifying historical dB per metre',()=>{
 const map=vm.runInContext('LabtoolsPowerBases',context);
 for(const model of E.createModels().values())for(const output of model.outputs)if(['W','mW'].includes(output.unit))assert(map[output.id],output.id);
 for(const id of ['pl-pavg','pl-ppk','pa-Pp'])assert(map[id]);
 for(const id of ['pa-alpha','sbs-alpha','srs-alpha','pl-E','sp-intensity'])assert.equal(map[id],undefined);
});
check('dBm input produces the same reciprocal chronology as linear power',()=>{
 function run(display){let given={...E.createModels().get('coupler').defaults},order=Object.keys(given),result;
  for(const [source,raw,unit]of display){given={...given,[source]:unit?U.fromDisplay(raw,unit,'mW'):raw};order=order.filter(k=>k!==source).concat(source);result=E.propagate('coupler',{given,order,source});given=result.given;}
  return result;
 }
 const linear=run([['cp-pin',10,'mW'],['cp-ratio',30],['cp-pc',4,'mW']]);
 const logarithmic=run([['cp-pin',10,'dBm'],['cp-ratio',30],['cp-pc',U.toDisplay(4,'dBm','mW'),'dBm']]);
 near(logarithmic.values['cp-pc'],linear.values['cp-pc']);near(logarithmic.values['cp-pt'],linear.values['cp-pt']);
 assert.deepEqual(logarithmic.errors,linear.errors);assert.equal(logarithmic.values['cp-ratio'],30);
});
console.log('PASS',checks,'power display and reciprocal integration scenarios');
