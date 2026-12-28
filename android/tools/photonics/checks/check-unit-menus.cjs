// Every unit menu is pinned here: composition, order and default unit. A menu
// cannot grow back, and dBm cannot leave an absolute power, without this recipe
// failing. Model: checks/check-energy-units.cjs lines 50-56 (the eight energy
// menus), widened to every numeric field of the two generated pages and to the
// fields the models create at run time.
// No rule is re-implemented: web/power-units.js and web/field-adapters.js are
// loaded together, as the page loads them, and labtoolsPrepareFields() builds the
// menus itself. `--print` writes the measured inventory instead of asserting, so a
// deliberate menu change is updated by reading what the adapter really produces.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const U=require('../web/power-units.js'),E=require('../../../../engines/javascript');
const WEB=path.join(__dirname,'../web'),ASSETS=path.join(__dirname,'../../../lip-android/src/main/assets/photonics');
const PAGES=['photonics_toolbox.html','cross_sections.html'];
let checks=0;
const check=(name,run)=>{run();checks++;console.log('PASS',name);};

// ── Pinned expectations ────────────────────────────────────────────────────────
// Four power menus, dBm always last. µW is kept on a level measured at a port,
// where −30 dBm = 1 µW is the floor of a common power meter, and on the generic
// converter, which measures nothing and converts the whole span.
// SHOWN order runs from the largest unit down; the DEFAULT is named, not placed.
// ℓouis's ticket of 22 November asks for both, and they are separate data: sorting
// would otherwise have moved every profile but « crete » onto another default.
const POWER_PROFILES={fibre:['W','mW','µW','dBm'],moyenne:['kW','W','mW','dBm'],crete:['kW','W','mW','dBm'],
 conversion:['kW','W','mW','µW','dBm']};
const POWER_DEFAULTS={fibre:'µW',moyenne:'mW',crete:'kW',conversion:'µW'};
// "conversion" is the ONE profile allowed a fifth unit, and the only place kW and
// µW meet: a converter is not an instrument, so its menu covers what the native
// screen covers. Any other profile growing to five entries fails below.
const WIDE_PROFILE='conversion';
// Which field gets which menu, and its canonical base. Only "fibre" and the
// converter may offer µW.
const POWER_FIELDS={
 'cp-pin':'mW fibre','cp-pc':'mW fibre','cp-pt':'mW fibre','cp-p3':'mW fibre','pw-mW':'mW conversion','pw-W':'W conversion',
 'sp-result':'W fibre',
 // The two nonlinear thresholds are measured in kW on a short large-mode-area
 // fibre and never in µW: nine orders below anything the engine reaches.
 'sbs-threshold':'W moyenne','srs-threshold':'W moyenne',
 'pa-Pp':'W moyenne','pa-outpower':'W moyenne','pl-pavg':'W moyenne','pl-ppk':'W crete',
 // The pump's three stages and the signal on both sides of the medium — ℓouis, second
 // 22 November series: pump at the source, absorbed and residual, P_in and P_out.
 'pa-Psrc':'W moyenne','pa-absorbed':'W moyenne','pa-residual':'W moyenne','pa-sin':'W moyenne','pa-sout':'W moyenne',
};
// Conversion constants that stay reachable although they left every menu: a value
// inherited in pW must still convert, and an Android Bundle saved before the menu
// change must still restore.
const OFF_MENU_UNITS=['pW','nW'];
const ALL_LINEAR_UNITS=['pW','nW','µW','mW','W','kW'];
// A declared unit the imported <select> of that field does not carry is dropped
// without a word. Pinned, so that a new silent loss is reported.
const DROPPED_DECLARED={'sbs-dnus':['kHz']};
// A quantity measured in these units is never also measured in kilometres: the
// imported "m, nm, µm, mm, cm, km" menus were exactly that mistake.
const SUBMILLIMETRE=['pm','nm','µm'];
// The menu every field ends up with: "id | default | menu". Measured, not guessed:
// regenerate with `node checks/check-unit-menus.cjs --print`.
const PINNED=`
cp-ex3        | dB   | dB
cp-exc        | dB   | dB
cp-ext        | dB   | dB
cp-il3        | dB   | dB
cp-ilc        | dB   | dB
cp-ilt        | dB   | dB
cp-p3         | mW   | W, mW, µW, dBm
cp-pc         | mW   | W, mW, µW, dBm
cp-pin        | mW   | W, mW, µW, dBm
cp-pt         | mW   | W, mW, µW, dBm
cp-r3         | %    | 1, %
cp-ratio      | %    | 1, %
cv-energy     | eV   | J, eV, meV
cv-freq       | THz  | THz, GHz
cv-lam        | nm   | µm, nm
dp-D          | ps/(nm·km) | ps/(nm·m), ps/(nm·km)
dp-L          | m    | km, m
dp-beta2      | ps²/km | s²/m, ps²/km, fs²/mm
dp-dlam       | nm   | nm, pm
dp-gdd        | ps²  | ps²
dp-lam        | nm   | µm, nm
dp-out        | ps   | ns, ps, fs
dp-tau0       | ns   | ns, ps, fs
eb-Epump      | mJ   | J, mJ
eb-Fin        | J/cm² | J/cm², mJ/cm²
eb-area       | mm²  | cm², mm²
eb-eff        | %    | 1, %
eb-eout       | J    | J, mJ, µJ
eb-fout       | J/cm² | J/cm², mJ/cm², J/m²
eb-fsat       | J/cm² | J/cm², mJ/cm², J/m²
eb-g0         | cm⁻¹ | cm⁻¹
eb-gain       | 1    | 1
eb-l          | cm   | m, cm, mm
eb-lam        | nm   | µm, nm
eb-loss       | %    | %
eb-sigma      | ×10⁻²⁰ cm² | ×10⁻²⁰ cm², ×10⁻²⁴ m²
eff-eta1      | %    | 1, %
eff-eta2      | %    | 1, %
eff-wl1       | nm   | µm, nm
eff-wl2       | nm   | µm, nm
fb-N          | 1    | 1
fb-R          | mm   | m, cm, mm
fb-a          | µm   | mm, µm
fb-a2         | µm   | mm, µm
fb-angle      | °    | rad, °
fb-lam        | nm   | µm, nm
fb-mfd        | µm   | mm, µm
fb-mfd2       | µm   | mm, µm
fb-na         | 1    | 1
fb-na2        | 1    | 1
fb-offset     | µm   | mm, µm
fb-pmangle    | °    | rad, °
fb-splice     | dB   | dB
fb-v          | 1    | 1
gb-div        | mrad | rad, °, mrad
gb-fcol       | mm   | m, cm, mm
gb-lam        | nm   | µm, nm
gb-m2         | 1    | 1
gb-mfd        | µm   | mm, µm
gb-n          | 1    | 1
gb-w0         | µm   | mm, µm
gb-wout       | µm   | mm, µm
gb-wz         | µm   | mm, µm
gb-z          | mm   | m, cm, mm, µm
gb-zr         | m    | m, cm, mm, µm
li-fluence    | J/cm² | J/cm²
li-lidt       | J/cm² | J/cm², mJ/mm²
li-tauRef     | ns   | ns, ps
li-w          | mm   | cm, mm, µm
lkp-abs       | courbe | courbe
lkp-em        | courbe | courbe
lkp-wl        | nm   | µm, nm
ln-diameter   | mm   | mm, µm
ln-f          | mm   | m, cm, mm
ln-image      | m    | m, cm, mm
ln-s          | mm   | m, cm, mm
ln-waist      | µm   | mm, µm
ls-T          | %    | 1, %
ls-dB         | dB   | dB
lw-coherence  | m    | km, m, cm, mm
lw-dlam       | nm   | nm, pm
lw-dnu        | GHz  | GHz, MHz, kHz
lw-lam0       | nm   | µm, nm
lw-time       | ns   | µs, ns, ps
ngm-acal      | dB/m | dB/m
ngm-alpha     | dB/m | dB/m
ngm-density   | ×10²⁴ m⁻³ | ×10²⁴ m⁻³
ngm-sigcal    | ×10⁻²⁵ m² | ×10⁻²⁵ m²
ngm-sigma     | ×10⁻²⁵ m² | ×10⁻²⁵ m²
ngm-wlcal     | nm   | µm, nm
pa-L          | m    | m, cm
pa-Pp         | W    | kW, W, mW, dBm
pa-Psrc       | W    | kW, W, mW, dBm
pa-absorbed   | W    | kW, W, mW, dBm
pa-alpha      | dB/m | dB/m, Np/m
pa-eta        | %    | 1, %
pa-etal       | %    | 1, %
pa-etas       | %    | 1, %
pa-inj        | dB   | dB
pa-outpower   | W    | kW, W, mW, dBm
pa-residual   | W    | kW, W, mW, dBm
pa-sin        | W    | kW, W, mW, dBm
pa-sout       | W    | kW, W, mW, dBm
pl-E          | µJ   | J, mJ, µJ, nJ
pl-f          | Hz   | MHz, kHz, Hz
pl-pavg       | W    | kW, W, mW, dBm
pl-ppk        | kW   | kW, W, mW, dBm
pl-tau        | ns   | ns, ps, fs
pt-L          | m    | km, m
pt-dt         | ns   | ms, µs, ns
pt-n          | 1    | 1
pt-na         | 1    | 1
pt-t          | ns   | ms, µs, ns
pw-W          | W    | kW, W, mW, µW, dBm
pw-dBm        | dBm  | dBm
pw-mW         | mW   | kW, W, mW, µW, dBm
rat-alpha1    | dB/m | dB/m
rat-alpha2    | dB/m | dB/m
rat-wl1       | nm   | µm, nm
rat-wl2       | nm   | µm, nm
sbs-L         | m    | km, m
sbs-alpha     | dB/km | dB/m, dB/km
sbs-dnuB      | MHz  | GHz, MHz
sbs-dnus      | MHz  | GHz, MHz
sbs-gB        | m/W  | m/W
sbs-leff      | m    | km, m
sbs-mfd       | µm   | mm, µm
sbs-threshold | W    | kW, W, mW, dBm
sn-n1         | 1    | 1
sn-n2         | 1    | 1
sn-out        | °    | rad, °
sn-theta      | °    | rad, °
sp-gamma      | 1    | 1
sp-lam        | nm   | µm, nm
sp-mfd        | µm   | mm, µm
sp-result     | mW   | W, mW, µW, dBm
sp-sigma      | ×10⁻²¹ cm² | m² (SI), ×10⁻²⁰ cm², ×10⁻²¹ cm²
sp-tau        | ms   | s, ms, µs
srs-L         | m    | km, m
srs-alpha     | dB/km | dB/m, dB/km
srs-gR        | m/W  | m/W
srs-leff      | m    | km, m
srs-mfd       | µm   | mm, µm
srs-threshold | W    | kW, W, mW, dBm
`;

// ── Minimal DOM, same shape as the one in check-energy-units.cjs ──────────────
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.listeners={};this.attributes={};
  this.classes=new Set();this.textContent='';this.hidden=false;
  this.classList={add:name=>this.classes.add(name),remove:name=>this.classes.delete(name),contains:name=>this.classes.has(name)};}
 append(...nodes){for(const node of nodes){this.children.push(node);node.parent=this;}}
 before(node){const index=this.parent.children.indexOf(this);this.parent.children.splice(index,0,node);node.parent=this.parent;}
 insertAdjacentElement(_where,node){this.parent.append(node);}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(node=>node!==this);}
 get parentElement(){return this.parent||null;}
 matches(selector){
  return selector.split(',').map(part=>part.trim()).some(part=>
   part.startsWith('.')?this.classes.has(part.slice(1)):part===this.tag);
 }
 closest(selector){let node=this;while(node){if(node.matches(selector))return node;node=node.parent;}return null;}
 querySelector(selector){
  for(const node of this.children){if(node.matches(selector))return node;const deep=node.querySelector(selector);if(deep)return deep;}
  return null;
 }
 setAttribute(key,value){this.attributes[key]=String(value);}
 removeAttribute(key){delete this.attributes[key];}
 hasAttribute(key){return Object.hasOwn(this.attributes,key);}
 addEventListener(name,handler){(this.listeners[name]??=[]).push(handler);}
 dispatchEvent(event){for(const handler of this.listeners[event.type]||[])handler(event);}
}
class Input extends Element {
 constructor(){super('input');this._value='';}
 get value(){return this._value;}
 set value(value){this._value=String(value);}
}
class Option {constructor(label,value){this.textContent=String(label);this.value=String(value);this.classes=new Set();}
 matches(){return false;} querySelector(){return null;}}
// A real <select> remembers a selected OPTION, not a value string: rewriting the
// selected option's value keeps it selected. Modelling the index instead of the
// string is what makes the single "—" menu of sp-gamma read back as its renamed
// value here exactly as it does in the WebView.
class Select extends Element {
 constructor(){super('select');this.options=[];this.selectedIndex=-1;}
 add(option){this.options.push(option);if(this.options.length===1)this.selectedIndex=0;}
 get value(){return this.options[this.selectedIndex]?.value??'';}
 set value(value){this.selectedIndex=this.options.findIndex(option=>option.value===String(value));}
 get selectedOptions(){return this.selectedIndex>=0&&this.options[this.selectedIndex]?[this.options[this.selectedIndex]]:[];}
}
class Event {constructor(type){this.type=type;}}

// ── The fields of the two generated pages ────────────────────────────────────
const attributes=raw=>Object.fromEntries([...raw.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,key,value])=>[key,value]));
function inputGroups(html) {
 const found=[];
 for(const opening of html.matchAll(/<div\b[^>]*class="(?:input-group|input-row)"[^>]*>/g)){
  let depth=1,end=opening.index+opening[0].length;
  const tags=/<\/?div\b[^>]*>/g;tags.lastIndex=end;
  let tag;
  while(depth>0&&(tag=tags.exec(html))){depth+=tag[0][1]==='/'?-1:1;end=tag.index+tag[0].length;}
  found.push(html.slice(opening.index+opening[0].length,end-'</div>'.length));
 }
 return found;
}
function declaredFields() {
 const specs=[];
 for(const page of PAGES){
  const html=fs.readFileSync(path.join(ASSETS,page),'utf8');
  for(const group of inputGroups(html)){
   const numbers=[...group.matchAll(/<input\b([^>]*)>/g)].map(match=>attributes(match[1])).filter(raw=>raw.type==='number'&&raw.id);
   if(!numbers.length)continue;
   assert.equal(numbers.length,1,'One numeric field per input group: '+numbers.map(raw=>raw.id));
   const select=group.match(/<select\b([^>]*)>([\s\S]*?)<\/select>/);
   const suffix=group.match(/<(span|div)\b[^>]*class="(?:input-unit|unit)"[^>]*>([\s\S]*?)<\/\1>/);
   specs.push({id:numbers[0].id,page,source:'html',value:numbers[0].value??'',scale:'1',
    options:select?[...select[2].matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)]
     .map(([,raw,text])=>({label:text.trim(),value:attributes(raw).value??text.trim(),selected:/\bselected\b/.test(raw)})):null,
    suffix:select?null:(suffix?suffix[2].trim():null)});
  }
 }
 return specs;
}
// The fields linked-calculators.js creates at run time, one per model output:
// an <input type=number data-base-scale> plus a .input-unit suffix.
function modelFields() {
 const specs=[];
 const models=[...E.createModels()].concat([...E.createCurveModels(()=>null)]);
 for(const [,model] of models)for(const output of model.outputs||[])
  specs.push({id:output.id,page:'model',source:'output',value:'',scale:String(output.scale),options:null,suffix:output.unit});
 return specs;
}

// ── Build every field with the real adapter ──────────────────────────────────
const specs=declaredFields().concat(modelFields());
const byId=new Map();
for(const spec of specs){
 assert(!byId.has(spec.id),'Two sources declare the field '+spec.id);
 byId.set(spec.id,spec);
}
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
// Copied out of the sandbox realm: arrays built inside a vm context carry another
// Array.prototype, which assert.deepEqual counts as a difference.
const declaredMenus=JSON.parse(JSON.stringify(vm.runInContext('LabtoolsUnitMenus',context)));
const powerBases=JSON.parse(JSON.stringify(vm.runInContext('LabtoolsPowerBases',context)));
const unitFactor=unit=>vm.runInContext('labtoolsUnitFactor',context)(unit);
// Decreasing magnitude, computed HERE from the SI prefix of each symbol rather than
// from the adapter's own sort: a recipe that asked the code for the order it should
// have would agree with any order the code produced. A symbol with no SI prefix has
// no magnitude to compare and keeps its declared place, after the scaled ones.
const SI_PREFIX={f:-15,p:-12,n:-9,'µ':-6,m:-3,c:-2,d:-1,'':0,k:3,M:6,G:9,T:12};
const SI_BASE=['Hz','eV','m','s','J','W','rad'];
// The degree is not an SI prefix of the radian; its magnitude is written here, as a
// decade, so that rad, °, mrad (fourth 22 November series) is checked, not trusted.
const NON_SI={'°':Math.log10(Math.PI/180)};
const prefixScale=symbol=>{
 if(Object.hasOwn(NON_SI,symbol))return NON_SI[symbol];
 for(const base of SI_BASE)if(symbol.endsWith(base)){
  const prefix=symbol.slice(0,symbol.length-base.length);
  if(Object.hasOwn(SI_PREFIX,prefix))return SI_PREFIX[prefix];
 }
 return null;
};
const descending=symbols=>{
 const scaled=symbols.filter(s=>prefixScale(s)!==null).sort((a,b)=>prefixScale(b)-prefixScale(a));
 return [...scaled,...symbols.filter(s=>prefixScale(s)===null)];
};
const measured=[...byId.keys()].sort((a,b)=>a<b?-1:1).map(id=>{
 const field=vm.runInContext(`LabtoolsFields.get(${JSON.stringify(id)})`,context);
 assert(field,'Field '+id+' was never prepared by the adapter');
 const menu=field.select.options.map(option=>option.textContent);
 const current=field.select.options.find(option=>option.value===field.select.value);
 return {id,menu,unit:current?current.textContent:null,power:!!field.isPower,
  fixed:field.select.classes.has('fixed-unit')};
});

if(process.argv.includes('--print')) {
 const width=Math.max(...measured.map(row=>row.id.length));
 for(const row of measured)console.log(row.id.padEnd(width),'|',(row.unit??'-').padEnd(4),'|',row.menu.join(', '));
 const sizes={};for(const row of measured)sizes[row.menu.length]=(sizes[row.menu.length]||0)+1;
 console.log('\nfields',measured.length,'sizes',JSON.stringify(sizes));
 console.log('declared but unused',Object.keys(declaredMenus).filter(id=>!byId.has(id)));
 return;
}

// ── 1. The three power menus and the field that gets each one ────────────────
check('The four power menus are exactly the decided ones, dBm always last',()=>{
 assert.deepEqual(Object.keys(U.profiles).sort(),Object.keys(POWER_PROFILES).sort());
 for(const [name,expected] of Object.entries(POWER_PROFILES)){
  const menu=U.menuFor(name);
  assert.deepEqual(menu.map(option=>option.label),expected,name);
  assert.deepEqual(menu.map(option=>option.value),expected,name+' labels are their own symbols');
  // Four units per instrument menu. The generic converter is the single exception,
  // named above: it alone may offer a fifth, and nothing else may borrow that room.
  assert(menu.length<=(name===WIDE_PROFILE?5:4),
   name+' offers '+menu.length+' units; only '+WIDE_PROFILE+' may exceed four');
  assert.equal(menu[menu.length-1].value,'dBm',name+' ends on dBm');
  for(const unit of OFF_MENU_UNITS)assert(!expected.includes(unit),name+' must not offer '+unit);
 }
 // THE DEFAULT OF A PROFILE IS NAMED, NOT PLACED, and it is measured here because no
 // prepared field ever reaches it: a field takes the unit the page handed it, so
 // defaultFor is only the fallback. The mutation campaign of 22 November found that
 // hole — reading the default off the sorted menu left every recipe green
 // (sandbox-disposable/2026-11-22_ticket-recipes-blush.sh).
 for(const [name,expected] of Object.entries(POWER_DEFAULTS)){
  assert.equal(U.defaultFor(name),expected,name+' opens on '+U.defaultFor(name)+', not '+expected);
  assert(U.menuFor(name).some(option=>option.value===expected),name+' must offer its own default');
 }
 assert.notDeepEqual(Object.values(POWER_DEFAULTS),Object.entries(POWER_PROFILES).map(([,menu])=>menu[0]),
  'the whole point: a profile default is not its first row');
 assert.deepEqual(Object.keys(U.profiles).filter(name=>POWER_PROFILES[name].includes('µW')).sort(),
  ['conversion','fibre'],'µW belongs to the measured-level powers and to the converter');
 // The converter carries the whole linear span the engines use, kW included: the
 // defect this line pins is a converter that could no longer take a kilowatt.
 assert.deepEqual([...POWER_PROFILES[WIDE_PROFILE]].sort(),
  [...ALL_LINEAR_UNITS.filter(unit=>!OFF_MENU_UNITS.includes(unit)),'dBm'].sort(),
  'The converter menu is every linear unit still offered, plus dBm');
 for(const unit of ['µW','kW'])assert(U.menuFor(WIDE_PROFILE).some(option=>option.value===unit),
  'The converter must offer '+unit);
 assert.equal(U.menuFor('absent-profile'),U.units,'An unknown profile falls back on the default menu');
});
check('Each absolute power carries its decided base and menu profile',()=>{
 assert.deepEqual(Object.fromEntries(Object.entries(powerBases).map(([id,{base,profile}])=>[id,base+' '+profile])),
  POWER_FIELDS,'Pinned inventory of the power fields');
 for(const [id,{base,profile}] of Object.entries(powerBases)){
  assert(['W','mW'].includes(base),id+' keeps a canonical W or mW base');
  assert(Object.hasOwn(POWER_PROFILES,profile),id+' names a declared profile');
 }
});

// ── 2. No conversion constant was removed with the menus ────────────────────
check('A unit removed from every menu stays convertible in both bases',()=>{
 const offered=new Set(Object.values(POWER_PROFILES).flat());
 for(const unit of OFF_MENU_UNITS){
  assert(!offered.has(unit),unit+' left every menu');
  assert(U.isUnit(unit),unit+' is still a known power unit');
 }
 for(const unit of ALL_LINEAR_UNITS.concat('dBm'))for(const base of ['W','mW'])for(const value of [1e-12,0.0123456789123,25e3]){
  const shown=U.toDisplay(value,unit,base);
  assert(Number.isFinite(shown),unit+' displays '+value+' '+base);
  const back=U.fromDisplay(shown,unit,base);
  assert(Math.abs(back-value)<=2e-12*Math.abs(value),unit+' round-trip in '+base+': '+back+' != '+value);
 }
});

// ── 3. Every menu of the application, as the adapter really builds it ───────
// THE ORDER OF A MENU DOES NOT CARRY ITS DEFAULT, and this is the line that pins it.
// Since 22 November every menu is shown from the largest unit down while each field
// keeps the unit it opened on, so a field whose default is NOT the first row is the
// normal case, not an oddity. Measured on the two pages: 78 of the 132 prepared fields
// open on something other than their first row — every wavelength on nm under a menu
// led by µm, every mode diameter on µm under mm, every fibre length on m under km.
// Were the default ever read off the sorted menu again, this count would collapse to
// zero and the readings of those 78 fields would silently change unit.
// 85 since the second 22 November series: the pump gained five powers (source, absorbed,
// residual, signal in and out), each on W under kW, and two efficiencies on % under 1.
// 87 since the third series: the coupler's third output brings its power and its share.
// 88 since the fourth: the divergence opens on mrad under [rad, °, mrad].
const DEFAULTS_BELOW_FIRST_ROW=88;
check('A field opens on its own default unit, never on the first row of the sorted menu',()=>{
 const offset=measured.filter(row=>row.menu.length>1&&row.unit!==null&&row.unit!==row.menu[0]);
 assert.equal(offset.length,DEFAULTS_BELOW_FIRST_ROW,
  'Fields opening below the first row: '+offset.length+' instead of '+DEFAULTS_BELOW_FIRST_ROW+
  ' — '+offset.map(row=>row.id+' on '+row.unit+' under ['+row.menu.join(', ')+']').join(' ; '));
 for(const row of measured)if(row.unit!==null)assert(row.menu.includes(row.unit),
  row.id+' opens on '+row.unit+', which its menu does not offer');
});
check('The example ℓouis named reads J, mJ, µJ, nJ and still opens on µJ',()=>{
 // His ticket of 22 November gives the pulse energy as the example: « J → mJ → µJ → nJ »,
 // with « µJ pour l'énergie d'impulsion » kept as the default. Both halves, on the field
 // the adapter really built.
 const row=measured.find(entry=>entry.id==='pl-E');
 assert(row,'pl-E was never prepared');
 assert.deepEqual(row.menu,['J','mJ','µJ','nJ'],'pl-E offers "'+row.menu.join(', ')+'"');
 assert.equal(row.unit,'µJ','pl-E opens on '+row.unit);
 assert.notEqual(row.unit,row.menu[0],'the whole point: the default is not the first row');
});
check('Every unit menu of either page is shown from the largest unit down',()=>{
 for(const row of measured){
  const scaled=row.menu.filter(symbol=>prefixScale(symbol)!==null);
  if(scaled.length<2)continue;
  assert.deepEqual(scaled,descending(scaled),
   row.id+' shows ['+row.menu.join(', ')+'], whose scaled units are not decreasing');
 }
});
check('Every declared quantity menu names real units, at most four, in preference order',()=>{
 const effective=new Map(measured.map(row=>[row.id,row.menu]));
 for(const [id,symbols] of Object.entries(declaredMenus)){
  assert(symbols.length>=1&&symbols.length<=4,id+' declares one to four units, not '+symbols.length);
  assert.equal(new Set(symbols).size,symbols.length,id+' repeats a unit');
  const menu=effective.get(id)??[];
  for(const symbol of symbols){
   // A declared symbol is resolvable either through a unit family (derived menu)
   // or through the inherited <select> of that very field: pm has no family, the
   // imported page carries it on the two spectral-width fields.
   assert(unitFactor(symbol)!==null||menu.includes(symbol),
    id+' names '+symbol+', which belongs to no unit family and no inherited menu');
   assert(!OFF_MENU_UNITS.includes(symbol),id+' must not declare '+symbol);
   assert.notEqual(symbol,'µW',id+' must not declare µW: only a power profile offers it');
  }
  for(const small of SUBMILLIMETRE)assert(!(symbols.includes(small)&&symbols.includes('km')),
   id+' mixes '+small+' and km in one menu: a wavelength or a transverse size is never kilometres');
  // The menu actually built holds the declared units and invents none, SHOWN from
  // the largest down. The sort is recomputed here from each unit's own factor rather
  // than read back from the adapter, so the recipe measures the rule and not the code.
  const surviving=symbols.filter(symbol=>menu.includes(symbol));
  assert.deepEqual([...menu].sort(),[...surviving].sort(),
   id+' built "'+menu.join(', ')+'" out of the declared "'+symbols.join(', ')+'"');
  assert.deepEqual(menu,descending(surviving),
   id+' shows "'+menu.join(', ')+'" instead of "'+descending(surviving).join(', ')+'"');
  // The DEFAULT is checked below, over every field at once: it is not the first row.
 }
 // A declared unit the inherited menu cannot carry is dropped in silence. The one
 // place where that happens today is pinned, so a new silent loss fails here.
 const dropped=Object.fromEntries(Object.entries(declaredMenus)
  .map(([id,symbols])=>[id,symbols.filter(symbol=>!(effective.get(id)??[]).includes(symbol))])
  .filter(([,lost])=>lost.length));
 assert.deepEqual(dropped,DROPPED_DECLARED,'Declared units lost on the way to the menu');
});
check('No menu exceeds four entries outside the converter, offers pW or nW, or puts km beside nm',()=>{
 const wide=Object.entries(POWER_FIELDS).filter(([,value])=>value.endsWith(' '+WIDE_PROFILE)).map(([id])=>id);
 for(const row of measured){
  assert(row.menu.length>=1,row.id+' has an empty menu');
  assert(row.menu.length<=(wide.includes(row.id)?5:4),
   row.id+' offers '+row.menu.length+' units: '+row.menu.join(', '));
  for(const unit of OFF_MENU_UNITS)assert(!row.menu.includes(unit),row.id+' offers '+unit);
  for(const small of SUBMILLIMETRE)assert(!(row.menu.includes(small)&&row.menu.includes('km')),
   row.id+' offers both '+small+' and km');
  assert(row.menu.includes(row.unit),row.id+' starts on a unit absent from its own menu: '+row.unit);
 }
});
check('µW is offered on the measured-level powers and on the converter only',()=>{
 const expected=Object.entries(POWER_FIELDS)
  .filter(([,value])=>value.endsWith(' fibre')||value.endsWith(' '+WIDE_PROFILE)).map(([id])=>id).sort();
 assert.deepEqual(measured.filter(row=>row.menu.includes('µW')).map(row=>row.id).sort(),expected);
});
check('The generic converter offers the kilowatt on both of its fields',()=>{
 const wide=Object.entries(POWER_FIELDS).filter(([,value])=>value.endsWith(' '+WIDE_PROFILE)).map(([id])=>id).sort();
 assert.deepEqual(wide,['pw-W','pw-mW'],'The converter fields are the pinned ones');
 for(const id of wide){
  const row=measured.find(entry=>entry.id===id);
  assert(row,id+' was never prepared');
  assert.deepEqual(row.menu,POWER_PROFILES[WIDE_PROFILE],id+' offers "'+row.menu.join(', ')+'"');
  // A kilowatt saved before this menu existed must find its unit again, and
  // 2,5 kW must read the same on the page as on the native screen.
  assert.equal(U.fromDisplay(2.5,'kW',row.id==='pw-mW'?'mW':'W'),row.id==='pw-mW'?2.5e6:2500);
 }
});
check('dBm is offered on every absolute power, last, and nowhere else',()=>{
 for(const row of measured){
  const last=row.menu[row.menu.length-1];
  if(row.power){
   assert.equal(last,'dBm',row.id+' must end its menu on dBm, not '+last);
   assert.equal(row.menu.filter(unit=>unit==='dBm').length,1,row.id+' offers dBm twice');
  } else {
   const stray=row.menu.filter(unit=>unit==='dBm');
   assert(stray.length===0||row.id==='pw-dBm',row.id+' is not an absolute power but offers dBm');
  }
 }
 assert.deepEqual(measured.filter(row=>row.power).map(row=>row.id).sort(),Object.keys(POWER_FIELDS).sort(),
  'The power adapter runs on exactly the inventoried fields');
});
check('A single-entry menu is an inert suffix, power fields included',()=>{
 for(const row of measured)assert.equal(row.fixed,row.menu.length===1,
  row.id+(row.menu.length===1?' must carry .fixed-unit':' must not carry .fixed-unit'));
 assert(measured.some(row=>row.power&&row.menu.length===1)===false,
  'No power field collapsed to one unit; if one ever does, it must still be marked inert');
});
check('The menu and default unit of every field are the pinned ones',()=>{
 const pinned=PINNED.trim().split('\n').map(line=>line.split('|').map(part=>part.trim()));
 assert.deepEqual(pinned.map(([id])=>id),measured.map(row=>row.id),
  'The set of numeric fields changed; update the pinned inventory with --print');
 for(const [index,[id,unit,menu]] of pinned.entries()){
  assert.equal(measured[index].unit,unit,id+' opens on '+measured[index].unit+', pinned '+unit);
  assert.equal(measured[index].menu.join(', '),menu,id+' offers "'+measured[index].menu.join(', ')+'", pinned "'+menu+'"');
 }
});
check('Every declared quantity menu reaches a field that exists',()=>{
 assert.deepEqual(Object.keys(declaredMenus).filter(id=>!byId.has(id)),[],
  'Dead entries in LabtoolsUnitMenus: no field of either page carries these identifiers');
});
// The prefix chosen INSIDE a declared menu, and the round trip from an editable
// field's text back to the engine, are the other two halves of this subject; each
// has its own recipe file. Until build-android.sh carries their lines, this recipe
// runs them, so a hole a review found cannot reopen without a word. Once a line is
// there, the condition below stops that second run on its own.
let buildScript='';
try{buildScript=fs.readFileSync(path.join(__dirname,'../check-all.sh'),'utf8');}catch{}
for(const recipe of ['check-display-prefix.cjs','check-display-roundtrip.cjs']){
 if(buildScript.includes(recipe))continue;
 console.log('NOTE',recipe,'is not registered in build-android.sh; running it from here');
 checks+=require('./'+recipe).run();
}
console.log('PASS',checks,'unit menu composition and declared-prefix checks over',measured.length,'fields');
