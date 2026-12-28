// THE RULE this recipe exists for: four significant figures are a DISPLAY rule,
// so a text a field displayed must never come back as a canonical quantity, and
// a rendering must never write anything. The lot that introduced the four figures
// broke the first half: a calculated quantity was rendered into the very input
// the user types in, and one input event on that unchanged text — a keystroke and
// its correction, an Android IME recomposition, an identical paste, an undo —
// replaced the exact quantity by its four figures.
//
// Measured on the delivered code, over the cycle this file exercises: 4,998e-4
// relative error on a linear field and 1,069e-2 with the menu on dBm, where the
// rounding falls on DECIBELS. The same cycle bounded 4,787e-6 and 1,148e-4 before
// the lot (six figures), so even then it was lossy. It is now exactly 0, because
// the quantity is remembered beside its rendering instead of being re-read from
// it, and TOLERANCE below is what this recipe refuses to let slip.
//
// The fields are built by the real labtoolsPrepareFields() over the two generated
// pages and the run-time model outputs — the harness of checks/check-unit-menus.cjs
// — because this defect lives in refresh() and in the entry's input listener, not
// in the renderers a recipe can call on their own. Every write path of the page
// (the visible field, the figure editor's write(), a cross-instrument target)
// ends on that one listener, which is why exercising it covers all of them.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const E=require('../../../../engines/javascript');
const WEB=path.join(__dirname,'../web'),ASSETS=path.join(__dirname,'../../../lip-android/src/main/assets/photonics');
const PAGES=['photonics_toolbox.html','cross_sections.html'];
// Zero, and nothing else. A rendering is not a measurement: reading back what the
// page itself displayed cannot move the physical quantity by a single bit. The two
// bounds in the header are what the layer used to guarantee; they are the ceiling
// this number replaces, never a target to climb back to.
const TOLERANCE=0;
const SIGNIFICANT_FIGURES=4;

// ── Minimal DOM, same shape as the one in checks/check-unit-menus.cjs ─────────
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.listeners={};this.attributes={};
  this.classes=new Set();this.textContent='';this.hidden=false;
  this.classList={add:name=>this.classes.add(name),remove:name=>this.classes.delete(name),contains:name=>this.classes.has(name)};}
 append(...nodes){for(const node of nodes){this.children.push(node);node.parent=this;}}
 before(node){const index=this.parent.children.indexOf(this);this.parent.children.splice(index,0,node);node.parent=this.parent;}
 insertAdjacentElement(_where,node){this.parent.append(node);}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(node=>node!==this);}
 get parentElement(){return this.parent||null;}
 matches(selector){return selector.split(',').map(part=>part.trim()).some(part=>part.startsWith('.')?this.classes.has(part.slice(1)):part===this.tag);}
 closest(selector){let node=this;while(node){if(node.matches(selector))return node;node=node.parent;}return null;}
 querySelector(selector){for(const node of this.children){if(node.matches(selector))return node;const deep=node.querySelector(selector);if(deep)return deep;}return null;}
 setAttribute(key,value){this.attributes[key]=String(value);}
 removeAttribute(key){delete this.attributes[key];}
 hasAttribute(key){return Object.hasOwn(this.attributes,key);}
 addEventListener(name,handler){(this.listeners[name]??=[]).push(handler);}
 dispatchEvent(event){for(const handler of this.listeners[event.type]||[])handler(event);}
}
class Input extends Element {constructor(){super('input');this._value='';}get value(){return this._value;}set value(value){this._value=String(value);}}
class Option {constructor(label,value){this.textContent=String(label);this.value=String(value);this.classes=new Set();}matches(){return false;}querySelector(){return null;}}
class Select extends Element {
 constructor(){super('select');this.options=[];this.selectedIndex=-1;}
 add(option){this.options.push(option);if(this.options.length===1)this.selectedIndex=0;}
 get value(){return this.options[this.selectedIndex]?.value??'';}
 set value(value){this.selectedIndex=this.options.findIndex(option=>option.value===String(value));}
 get selectedOptions(){return this.selectedIndex>=0&&this.options[this.selectedIndex]?[this.options[this.selectedIndex]]:[];}
}
class Event {constructor(type){this.type=type;}}

const attributes=raw=>Object.fromEntries([...raw.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,key,value])=>[key,value]));
function inputGroups(html) {
 const found=[];
 for(const opening of html.matchAll(/<div\b[^>]*class="(?:input-group|input-row)"[^>]*>/g)){
  let depth=1,end=opening.index+opening[0].length;
  const tags=/<\/?div\b[^>]*>/g;tags.lastIndex=end;let tag;
  while(depth>0&&(tag=tags.exec(html))){depth+=tag[0][1]==='/'?-1:1;end=tag.index+tag[0].length;}
  found.push(html.slice(opening.index+opening[0].length,end-'</div>'.length));
 }
 return found;
}
function fieldSpecs() {
 const specs=[];
 for(const page of PAGES){
  const html=fs.readFileSync(path.join(ASSETS,page),'utf8');
  for(const group of inputGroups(html)){
   const numbers=[...group.matchAll(/<input\b([^>]*)>/g)].map(match=>attributes(match[1])).filter(raw=>raw.type==='number'&&raw.id);
   if(!numbers.length)continue;
   const select=group.match(/<select\b([^>]*)>([\s\S]*?)<\/select>/);
   const suffix=group.match(/<(span|div)\b[^>]*class="(?:input-unit|unit)"[^>]*>([\s\S]*?)<\/\1>/);
   specs.push({id:numbers[0].id,page,value:numbers[0].value??'',scale:'1',
    options:select?[...select[2].matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)]
     .map(([,raw,text])=>({label:text.trim(),value:attributes(raw).value??text.trim(),selected:/\bselected\b/.test(raw)})):null,
    suffix:select?null:(suffix?suffix[2].trim():null)});
  }
 }
 for(const [,model] of [...E.createModels()].concat([...E.createCurveModels(()=>null)]))
  for(const output of model.outputs||[])
   specs.push({id:output.id,page:'model',value:'',scale:String(output.scale),options:null,suffix:output.unit});
 return specs;
}
// A fresh realm per campaign: a field remembers what the user typed into it, so a
// gesture measured here must not colour the sweep measured there.
function buildContext() {
 const byId=new Map();
 for(const spec of fieldSpecs())if(!byId.has(spec.id))byId.set(spec.id,spec);
 const originals=[];
 for(const spec of byId.values()){
  const field=new Element('div');field.classList.add('field');
  const group=new Element('div');group.classList.add(spec.page==='cross_sections.html'?'input-row':'input-group');
  const label=new Element('label');label.textContent=spec.id;
  const original=new Input();original.id=spec.id;original.setAttribute('type','number');
  original.dataset.baseScale=spec.scale;original.value=spec.value;
  field.append(label,group);group.append(original);
  if(spec.options){
   const select=new Select();
   for(const option of spec.options){const node=new Option(option.label,option.value);select.add(node);if(option.selected)select.value=node.value;}
   group.append(select);
  } else {
   const suffix=new Element('span');suffix.classList.add('input-unit');suffix.textContent=spec.suffix??'1';group.append(suffix);
  }
  originals.push(original);
 }
 const context=vm.createContext({HTMLInputElement:Input,Option,Event,console,
  LabtoolsManaged:new Set(),labtoolsWritingEngine:false,labtoolsLinkedEdit:()=>true,
  document:{querySelectorAll:()=>originals,querySelector:()=>null,
   createElement:tag=>tag==='input'?new Input():tag==='select'?new Select():new Element(tag),dispatchEvent(){}}});
 for(const file of ['power-units.js','field-adapters.js'])vm.runInContext(fs.readFileSync(path.join(WEB,file),'utf8'),context);
 vm.runInContext('labtoolsPrepareFields()',context);
 const get=id=>vm.runInContext(`LabtoolsFields.get(${JSON.stringify(id)})`,context);
 const parse=text=>vm.runInContext('labtoolsParseInput',context)(text);
 return {ids:[...byId.keys()].sort(),get,parse};
}

// 216 values over 19 decades: the mantissas that sit worst with a rounding to four
// figures, plus a fixed-seed draw, plus zero and the subnormal floor.
function sweepValues() {
 const mantissas=[1,1.0005,1.00049,1.2345678,2.5,3.1415926535,4.9995,5.0005,6.02214076,7.77777,9.9994,9.99951];
 const values=[0];
 for(const exponent of [-12,-9,-7,-4,-3,-1,0,1,2,5,8,11])for(const mantissa of mantissas)values.push(mantissa*10**exponent);
 let seed=20261122;
 const random=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
 for(let index=0;index<71;index++)values.push((1+9*random())*10**(Math.floor(random()*19)-12));
 return values;
}
// Significant figures of a text a field displayed, exponent excluded.
function significantFigures(text) {
 const digits=String(text).split(/e/i)[0].replace(/[−-]/g,'').replace('.','').replace(/^0+/,'').replace(/0+$/,'');
 return digits.length||1;
}
const relativeError=(after,before)=>after===before?0:Math.abs(after-before)/Math.abs(before||1);
// On the page a menu never moves in silence: chooseUnit() of every figure target
// sets the <select> and fires its change event, which is what re-renders the text.
// A campaign that only assigned the value would measure a state the page never has.
function chooseUnit(field,option){field.select.value=option.value;field.select.dispatchEvent(new Event('change'));}

function run() {
 let checks=0;
 const check=(name,body)=>{body();checks++;console.log('PASS',name);};
 const values=sweepValues();
 const sweep=buildContext();

 // ── 1. The full cycle: a calculated quantity, its rendering, that rendering
 //       handed straight back ───────────────────────────────────────────────────
 check('A quantity rendered then handed back unchanged comes back bit for bit, over every field and every unit',()=>{
  let cycles=0,rendered=0,worst=0,worstCase=null,longest=0,longestText='';
  for(const id of sweep.ids){
   const field=sweep.get(id);
   assert(field,'Field '+id+' was never prepared by the adapter');
   for(const option of field.select.options){
    chooseUnit(field,option);
    for(const value of values){
     field.setBase(value);
     const shown=field.entry.value;
     // A quantity no unit can represent is refused in words, not rounded: that
     // path has its own assertion below.
     if(sweep.parse(shown)===null&&!/^[−-]?∞$/.test(shown))continue;
     rendered++;
     const figures=significantFigures(shown);
     if(figures>longest){longest=figures;longestText=id+' '+option.textContent+' "'+shown+'"';}
     // One input event, the text untouched. This is the gesture the review
     // measured: a keystroke and its correction, an IME recomposition, a paste.
     field.entry.value=shown;
     field.entry.dispatchEvent(new Event('input'));
     const after=field.getBase();
     assert(after!==null,id+' in '+option.textContent+' lost the quantity '+value+' rendered as "'+shown+'"');
     const error=relativeError(after,value);
     if(error>worst){worst=error;worstCase=id+' in '+option.textContent+': '+value+' rendered "'+shown+'" came back '+after;}
     cycles++;
    }
   }
  }
  assert(cycles>=10000,'Only '+cycles+' cycles measured');
  assert(rendered>=10000,'Only '+rendered+' renderings measured');
  assert(worst<=TOLERANCE,'Relative error '+worst.toExponential(3)+' > '+TOLERANCE+' — '+worstCase);
  // The readability ℓouis asked for is the other half of the rule, so it is
  // measured on the same renderings: a calculated value stays short.
  assert(longest<=SIGNIFICANT_FIGURES,'A calculated value was rendered with '+longest+' significant figures: '+longestText);
  console.log('     ',cycles,'cycles over',sweep.ids.length,'fields and',values.length,
   'values · relative error',worst.toExponential(3),'· at most',longest,'significant figures');
 });

 // ── 2. The quantity is remembered, not locked: a different text still writes ──
 const gestures=buildContext();
 check('A text the user really changed does reach the engine',()=>{
  let written=0;
  for(const id of gestures.ids){
   const field=gestures.get(id);
   for(const option of field.select.options){
    chooseUnit(field,option);
    field.setBase(1);
    const shown=field.entry.value;
    if(gestures.parse(shown)===null)continue;
    const before=field.getBase();
    const typed='7.5';
    field.entry.value=typed;
    field.entry.dispatchEvent(new Event('input'));
    const after=field.getBase();
    assert(after!==before||shown===typed,
     id+' in '+option.textContent+' ignored the text "'+typed+'" and kept '+before);
    if(after!==null)written++;
   }
  }
  assert(written>=100,'Only '+written+' edits measured');
 });

 // ── 3. What the user typed is his: no rendering reformats it ─────────────────
 check('A rendering never reformats the digits the user typed, and never moves his quantity',()=>{
  let kept=0;
  for(const id of gestures.ids){
   const field=gestures.get(id);
   for(const option of field.select.options){
    chooseUnit(field,option);
    // A level in dBm is a logarithm: the long text a bench really types there.
    const typed=option.textContent==='dBm'?'-12.345678':'1234.5678';
    field.entry.value=typed;
    field.entry.dispatchEvent(new Event('input'));
    const mine=field.getBase();
    if(mine===null)continue;
    // The solver re-renders every field of the model but the one being edited, so
    // this is what happens the moment he touches a sibling field.
    field.setBase(mine);
    assert.equal(field.entry.value,typed,
     id+' in '+option.textContent+' reformatted "'+typed+'" into "'+field.entry.value+'"');
    assert.equal(field.getBase(),mine,id+' in '+option.textContent+' moved his quantity');
    // And touching his own field again changes nothing either.
    field.entry.dispatchEvent(new Event('input'));
    assert.equal(field.getBase(),mine,id+' in '+option.textContent+' rounded his quantity on a second touch');
    assert.equal(field.entry.value,typed,id+' in '+option.textContent+' rewrote his text on a second touch');
    kept++;
   }
  }
  assert(kept>=100,'Only '+kept+' typed values measured');
 });

 // ── 3 bis. THE DETOUR: his digits survive a unit change AND THE WAY BACK ─────
 // own() of labtoolsDisplayMemory, and the gesture it exists for: he types, picks
 // another unit to read four figures, comes home to the unit he typed in to go on
 // typing. §3 above measures a rendering that arrives at once; this one measures
 // the same text after a round trip through the menu — the clause the native layer
 // did not hold until 0.12.3, and which no recipe pinned on this side either, so
 // the page could have lost it in silence and the two layers would have parted
 // company again, from this side this time.
 const detour=buildContext();
 check('A unit change and back hands the user his own digits, while the quantity stays exact',()=>{
  let fields=0,trips=0,away=0;
  for(const id of detour.ids){
   const field=detour.get(id);
   if(field.select.options.length<2)continue;
   const home=field.select.options[0];
   chooseUnit(field,home);
   // A level in dBm is a logarithm: the long text a bench really types there.
   const typed=home.textContent==='dBm'?'-12.345678':'1234.5678';
   field.entry.value=typed;
   field.entry.dispatchEvent(new Event('input'));
   const mine=field.getBase();
   if(mine===null)continue;
   for(const option of field.select.options.slice(1)){
    chooseUnit(field,option);
    const shown=field.entry.value;
    // Under a unit he did NOT type in, four figures: the memory is not a licence
    // to show him seventeen for ever.
    if(detour.parse(shown)!==null){
     assert(significantFigures(shown)<=SIGNIFICANT_FIGURES,
      id+' showed '+significantFigures(shown)+' figures under '+option.textContent+': "'+shown+'"');
     away++;
    }
    chooseUnit(field,home);
    assert.equal(field.entry.value,typed,
     id+' went to '+option.textContent+' and came home with "'+field.entry.value+'" instead of his "'+typed+'"');
    assert.equal(field.getBase(),mine,
     id+' moved his quantity on the way home from '+option.textContent);
    trips++;
   }
   fields++;
  }
  assert(fields>=30,'Only '+fields+' fields with a menu measured');
  assert(trips>=100,'Only '+trips+' round trips measured');
  assert(away>=100,'Only '+away+' readings measured on the far side of the trip');
  console.log('      ',trips,'round trips over',fields,'fields with a menu');
 });

 // ── 4. A rendering writes nothing ───────────────────────────────────────────
 check('Fifty renderings and a unit change leave the canonical quantity untouched',()=>{
  let measured=0;
  for(const id of gestures.ids){
   const field=gestures.get(id);
   chooseUnit(field,field.select.options[0]);
   field.setBase(1.2345678);
   const before=field.getBase();
   if(before===null)continue;
   for(let index=0;index<50;index++)field.refresh();
   assert.equal(field.getBase(),before,id+' moved its quantity while being rendered');
   for(const option of field.select.options){
    chooseUnit(field,option);
    assert.equal(field.getBase(),before,
     id+' moved its quantity when its menu went to '+option.textContent);
   }
   measured++;
  }
  assert(measured>=100,'Only '+measured+' fields measured');
 });

 // ── 5. The two renderers keep their jobs ────────────────────────────────────
 check('The machine-readable renderer has an exact mode, and the declared-menu conversion uses it',()=>{
  const context=vm.createContext({Option});
  for(const file of ['power-units.js','field-adapters.js'])
   vm.runInContext(fs.readFileSync(path.join(WEB,file),'utf8'),context);
  const call=(expression,args)=>{context.recipe=args;return vm.runInContext(expression,context);};
  const editText=value=>call('labtoolsEditText(recipe.value)',{value});
  const valueText=value=>call('labtoolsValueText(recipe.value)',{value});
  const parse=text=>call('labtoolsParseInput(recipe.text)',{text});
  for(const value of values)if(value!==0&&Number.isFinite(value))
   assert.equal(parse(editText(value)),value,'exact round trip of '+value);
  assert.equal(valueText(1234.5678),'1235');
  assert.equal(editText(1234.5678),'1234.5678');
  // labtoolsApplyDeclaredMenu converts a number inside the input the engine reads.
  // The display renderer there would relabel the unit AND move the quantity, so
  // the source is pinned on the exact one.
  const source=fs.readFileSync(path.join(WEB,'field-adapters.js'),'utf8');
  const conversion=source.slice(source.indexOf('function labtoolsApplyDeclaredMenu'));
  const body=conversion.slice(0,conversion.indexOf('\nfunction '));
  assert(/original\.value=labtoolsEditText\(/.test(body),
   'labtoolsApplyDeclaredMenu must prefill the engine input with labtoolsEditText');
  assert(!/original\.value=labtoolsValueText\(/.test(body),
   'labtoolsApplyDeclaredMenu must not write a four-figure display into the engine input');
 });

 // ── 5 bis. The memory is a memory, not a lock ───────────────────────────────
 // Keeping the quantity behind an unchanged text must not make the shown value
 // impossible to set. Once the user has written something else the field is his,
 // so typing the four figures he was shown gives him those four figures.
 check('After the user writes something else, retyping the shown figures gives him those figures',()=>{
  const context=buildContext();
  let measured=0;
  for(const id of context.ids){
   const field=context.get(id);
   const option=field.select.options[0];
   chooseUnit(field,option);
   field.setBase(1234.5678);
   const shown=field.entry.value;
   if(context.parse(shown)===null||shown===String(1234.5678))continue;
   // He clears the field, then types the figures he had read.
   for(const step of ['',shown]){
    field.entry.value=step;
    field.entry.dispatchEvent(new Event('input'));
   }
   const after=field.getBase();
   assert(after!==1234.5678,
    id+' in '+option.textContent+' refused the value "'+shown+'" he typed and kept 1234.5678');
   assert(after!==null,id+' in '+option.textContent+' lost the value "'+shown+'" he typed');
   measured++;
  }
  assert(measured>=100,'Only '+measured+' fields measured');
 });

 // ── 6. No OTHER path writes a display into an editable field ────────────────
 // The campaigns above exercise the two refresh()es. This one is the inventory:
 // every write into a .value across the whole web layer, so a NEW path cannot
 // appear without a word. A display renderer may reach an input only where the
 // exact quantity is recorded beside it, which is what makes the text recallable.
 check('Every write of a display renderer into an input records the quantity beside it',()=>{
  const display=/labtoolsValueText\(|labtoolsDisplayText\(|labtoolsCompactPower\(|labtoolsTickText\(|LabtoolsPowerUnits\.format\(/;
  const writes=[],unrecorded=[];
  for(const file of fs.readdirSync(WEB).filter(name=>name.endsWith('.js'))){
   const lines=fs.readFileSync(path.join(WEB,file),'utf8').split('\n');
   lines.forEach((line,index)=>{
    if(/^\s*\/\//.test(line))return;
    const assignment=line.match(/([A-Za-z_$][\w$.\[\]'"-]*)\.value\s*=[^=]/);
    if(!assignment)return;
    // A <select>'s .value is a unit choice, not a number: the figures belong to
    // the input beside it. Narrowing on the left-hand side is what keeps this
    // scan on the surface where a quantity is actually typed.
    if(/select|unit$/i.test(assignment[1]))return;
    writes.push(file+':'+(index+1));
    // A renderer may be hoisted into a const just above the write, and the
    // recording may sit just below it: the window covers both.
    const window=[lines[index-2],lines[index-1],line,lines[index+1],lines[index+2]].join('\n');
    if(!display.test(line)&&!display.test([lines[index-2],lines[index-1]].join('\n')))return;
    if(!/memory\.render\(/.test(window))unrecorded.push(file+':'+(index+1)+'  '+line.trim().slice(0,100));
   });
  }
  assert(writes.length>=12,'Only '+writes.length+' writes into a .value found; the scan is not reaching the layer');
  assert.deepEqual(unrecorded,[],
   'A display renderer reaches an input without the quantity being recorded beside it:\n'+unrecorded.join('\n'));
  console.log('      ',writes.length,'writes into a .value scanned across the web layer');
 });

 console.log('PASS',checks,'display-to-engine round-trip checks');
 return checks;
}

module.exports={run};
if(require.main===module)run();
