// The riskiest new logic of the number-rendering lot is the unit prefix chosen
// INSIDE a declared menu. Both reviews reported the same hole: no recipe exercised
// it, and it was wrong at BOTH bounds of its window. This one exercises it — the two
// bounds, the rounding that pushes a value out of the window, a menu where no unit
// fits, zero, the negatives, ±∞, NaN, the logarithmic units that never take a
// prefix, the overflow of the rounding itself, the graduation threshold, and the
// round trip labtoolsValueText -> labtoolsParseInput over a hundred values.
//
// The three web files are loaded in ONE context, in the order the page loads them.
// labtoolsDisplayText reaches labtoolsUnitFactor only that way: a recipe that
// requires the modules separately measures the no-prefix path and proves nothing
// about the prefix. That is exactly how this logic shipped untested.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const WEB=path.join(__dirname,'../web');

function run(){
 let checks=0;
 const check=(name,body)=>{body();checks++;console.log('PASS',name);};
 class Option{constructor(label,value){this.textContent=String(label);this.value=String(value);}}
 const context=vm.createContext({Option});
 for(const file of ['power-units.js','field-adapters.js','interactive-figure.js'])
  vm.runInContext(fs.readFileSync(path.join(WEB,file),'utf8'),context);
 const call=(expression,args)=>{context.recipe=args;return vm.runInContext(expression,context);};
 const display=(value,unit,options)=>call('labtoolsDisplayText(recipe.value,recipe.unit,recipe.options||{})',{value,unit,options});
 const tick=value=>call('labtoolsTickText(recipe.value)',{value});
 const valueText=(value,options)=>call('labtoolsValueText(recipe.value,recipe.options||{})',{value,options});
 const editText=value=>call('labtoolsEditText(recipe.value)',{value});
 const parse=text=>call('labtoolsParseInput(recipe.text)',{text});
 const unitFactor=unit=>call('labtoolsUnitFactor(recipe.unit)',{unit});
 const declaredMenus=call('JSON.parse(JSON.stringify(LabtoolsUnitMenus))',{});
 const fixedUnits=call('LabtoolsFixedUnits.slice()',{});

 // ── The two bounds of the [1, 1000) window ──────────────────────────────────
 // The window is a property of the WRITTEN mantissa, so it is tested after
 // rounding. Each line is the exact text, unit included.
 check('The prefix window is closed at 1 and open at 1000, on the rounded mantissa',()=>{
  const menu=['µm','mm'];
  for(const [value,wanted] of [
   [1,'1 µm'],                       // lower bound, included
   [1.0001,'1 µm'],
   [0.9999,'0,9999 µm'],             // just below: no unit of the menu fits
   [999.9,'999,9 µm'],
   [999.94,'999,9 µm'],              // rounds to 999,9: stays inside
   [999.95,'1 mm'],                  // rounds to 1000: the rounding leaves the window
   [999.99,'1 mm'],
   [1000,'1 mm'],                    // upper bound, excluded
   [1000.1,'1 mm'],
   [1e6,'1000 mm'],                  // mm is the largest unit of this menu
   [1e7,'10000 mm'],                 // still plain: a field leaves plain only at 1e6
   [1e9,'1e+6 mm'],                  // outside the plain window: exponent
  ])assert.equal(display(value,'µm',{menu}),wanted,value+' µm');
 });
 check('A unit is picked for its rounded mantissa, not for the raw value',()=>{
  // 999,95 µm is 1000 µm once written at four figures, and 1000 µm is not a reading:
  // the recipe pins the text, so a window tested on the raw value fails here.
  assert.equal(display(999.95,'µm',{menu:['µm','mm']}),'1 mm');
  assert.notEqual(display(999.95,'µm',{menu:['µm','mm']}),'1000 µm');
  assert.equal(display(0.99995,'mm',{menu:['mm','cm','m']}),'1 mm');
 });

 // ── No unit of the menu fits ────────────────────────────────────────────────
 check('When no unit of the menu fits, the nearest one is kept and plain text is not forced into an exponent',()=>{
  for(const [value,unit,menu,wanted] of [
   [0.5,'µm',['µm','mm'],'0,5 µm'],                 // below every unit of the menu
   [-0.5,'µm',['µm','mm'],'-0,5 µm'],
   [0.0001234,'µm',['µm','mm'],'0,0001234 µm'],     // still inside the plain window
   [1e6,'mm',['mm','cm','m'],'1000 m'],             // above every unit of the menu
   [1e-7,'µm',['µm','mm'],'1e-7 µm'],               // outside the plain window: exponent
   [1e7,'m',['m','km'],'10000 km'],
   [1e12,'m',['m','km'],'1e+9 km'],
  ])assert.equal(display(value,unit,{menu}),wanted,value+' '+unit);
 });
 check('Plain notation is left only outside [1e-4, 1e6), as the field renderer does',()=>{
  const menu=['µm','mm'];
  assert.equal(display(1e-4,'µm',{menu}),'0,0001 µm');
  assert.equal(display(9.999e-5,'µm',{menu}),'9,999e-5 µm');
  assert.equal(valueText(1e-4),'0.0001');
  assert.equal(valueText(9.999e-5),'9.999e-5');
 });

 // ── Zero, negatives, ±∞, NaN, absent value ──────────────────────────────────
 check('Zero, the negatives, ±∞, NaN and an absent value keep their unit and never take a prefix',()=>{
  const menu=['µm','mm'];
  for(const [value,wanted] of [
   [0,'0 µm'],[-0,'0 µm'],
   [Infinity,'∞ µm'],[-Infinity,'−∞ µm'],
   [NaN,'… µm'],[null,'… µm'],[undefined,'… µm'],['1000','… µm'],
  ])assert.equal(display(value,'µm',{menu}),wanted,String(value));
  assert.equal(display(0,'',{menu}),'0');
  assert.equal(display(NaN,'',{menu}),'…');
  // A negative crosses the window exactly like its absolute value.
  assert.equal(display(-999.95,'µm',{menu}),'-1 mm');
  assert.equal(display(-999.94,'µm',{menu}),'-999,9 µm');
  assert.equal(display(-1000,'µm',{menu}),'-1 mm');
  assert.equal(valueText(Infinity),'∞');
  assert.equal(valueText(-Infinity),'−∞');
  assert.equal(valueText(NaN),'');
  assert.equal(valueText(null),'');
 });

 // ── Logarithmic, relative and dimensionless units ───────────────────────────
 check('A logarithmic, relative or dimensionless unit never receives a prefix',()=>{
  for(const [value,unit,menu,wanted] of [
   [1e-6,'dBm',['dBm','dB'],'1e-6 dBm'],
   [12.5,'dBm',['dBm','W'],'12,5 dBm'],
   [1234.5,'dB',['dB','dBm'],'1235 dB'],
   [0.5,'%',['%','1'],'0,5 %'],
   [45,'°',['°','rad'],'45 °'],
   [3000,'dB/m',['dB/m','dB/km'],'3000 dB/m'],
   [1.468,'1',['1','%'],'1,468 1'],
  ])assert.equal(display(value,unit,{menu}),wanted,value+' '+unit);
  // The guard list is the reason, and it is pinned so a unit cannot slip out of it.
  for(const unit of ['dB','dBm','dB/m','dB/km','%','°','rad'])
   assert(fixedUnits.includes(unit),unit+' must stay in LabtoolsFixedUnits');
  // A unit outside every conversion family cannot be prefixed either.
  assert.equal(unitFactor('W/cm²'),null);
  assert.equal(display(2.5,'W/cm²',{menu:['W/cm²']}),'2,5 W/cm²');
  // The fluences form a family since the third 22 November series (energy balance), so
  // F_out and F_sat read in the J/cm² that F_in is typed in; a fluence is still never
  // given a prefix the menu does not offer.
  assert.equal(unitFactor('J/cm²'),1e4);
  assert.equal(display(2.5,'J/cm²',{menu:['J/cm²','mJ/cm²']}),'2,5 J/cm²');
 });
 // Declaring the list is not the rule: the rule is that labtoolsDisplayText
 // CONSULTS it. A review measured that deleting the USE of LabtoolsFixedUnits,
 // list left in place, kept every check of this file green — because dB, dBm,
 // dB/m and Np/m belong to no conversion family and a second guard already
 // refuses to prefix them. Four fixed units do belong to a family — %, °, rad and
 // 1 — and for them the list is the ONLY guard. Each value below sits where
 // another unit of the same family fits the [1, 1000) window, so the renderer
 // changes symbol the moment the guard goes: a percentage would be named "1", an
 // angle would be named in radians, in an annotation drawn on a figure.
 check('A fixed unit that belongs to a conversion family keeps its symbol where another unit of that family would fit the window',()=>{
  const families={'%':['%','1'],'1':['1','%'],'°':['°','rad'],rad:['rad','°']};
  let swept=0,guarded=0;
  for(const [unit,menu] of Object.entries(families)){
   assert(fixedUnits.includes(unit),unit+' must stay in LabtoolsFixedUnits');
   assert(unitFactor(unit)!==null,unit+' belongs to a conversion family, so the list is its only guard');
   const other=menu[1],ratio=unitFactor(unit)/unitFactor(other);
   for(const exponent of [-7,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7])for(const mantissa of [1,2.5,9.87654]){
    const value=mantissa*10**exponent;
    const text=display(value,unit,{menu});
    assert.equal(text.slice(text.lastIndexOf(' ')+1),unit,value+' '+unit+' rendered "'+text+'"');
    // Count the renderings where the other unit WOULD have been chosen: those are
    // the ones that actually exercise the guard, and there must be plenty.
    const scaled=Math.abs(Number((value*ratio).toPrecision(4)));
    if(scaled>=1&&scaled<1000)guarded++;
    swept++;
   }
  }
  assert(swept>=150,'Only '+swept+' fixed-unit renderings measured');
  assert(guarded>=30,'Only '+guarded+' of them would change symbol without the guard, which is too few to catch its removal');
  // The exact texts a mutation turns over, one per family, pinned as text.
  assert.equal(display(5000,'%',{menu:['%','1']}),'5000 %');
  assert.equal(display(2.5e-5,'1',{menu:['1','%']}),'2,5e-5 1');
  assert.equal(display(5000,'°',{menu:['°','rad']}),'5000 °');
  assert.equal(display(2.5e-5,'rad',{menu:['rad','°']}),'2,5e-5 rad');
  // And the same four, as a figure annotation really asks for them: through the
  // menu declared for a quantity rather than through a hand-written list.
  assert.equal(display(123.456,'%',{menu:['%','1'],sigFigs:4}),'123,5 %');
 });
 check('Without a usable menu the given unit is kept untouched',()=>{
  assert.equal(display(1e-6,'m'),'1e-6 m');
  assert.equal(display(1e-6,'m',{menu:null}),'1e-6 m');
  assert.equal(display(1e-6,'m',{menu:['m']}),'1e-6 m');
  assert.equal(display(1e-6,'m',{menu:'mm'}),'1e-6 m');
  // A menu entry outside every family is skipped, the others still apply.
  assert.equal(display(1e-6,'m',{menu:['m','po','mm']}),'0,001 mm');
 });

 // ── The declared menus, all of them ─────────────────────────────────────────
 check('Every declared menu names only its own units and never changes the quantity',()=>{
  let rendered=0;
  for(const [id,menu] of Object.entries(declaredMenus)){
   const unit=menu[0],base=unitFactor(unit);
   for(const exponent of [-9,-6,-4,-2,-1,0,1,2,4,6,9])for(const mantissa of [1,1.5,9.87654,999.95]){
    const value=mantissa*10**exponent;
    const text=display(value,unit,{menu});
    const cut=text.lastIndexOf(' ');
    assert(cut>0,id+' rendered "'+text+'" without a unit');
    const number=text.slice(0,cut),symbol=text.slice(cut+1);
    assert(menu.includes(symbol),id+' named "'+symbol+'", outside its menu '+JSON.stringify(menu));
    assert(!/[\s   ]/.test(number),id+' rendered "'+number+'" with a separator');
    const factor=unitFactor(symbol);
    if(base!==null&&factor!==null){
     const back=Number(number.replace('−','-').replace(',','.'))*factor/base;
     assert(Number.isFinite(back),id+' rendered "'+text+'", which reads back as '+back);
     assert(Math.abs(back-value)<=Math.abs(value)*1e-3,
      id+': '+value+' '+unit+' rendered "'+text+'", which is '+back+' '+unit);
    }
    rendered++;
   }
  }
  assert(rendered>=2000,'Only '+rendered+' renderings measured over the declared menus');
 });

 // ── The rounding can overflow ───────────────────────────────────────────────
 check('A rounding that overflows to infinity still renders a number',()=>{
  for(const value of [Number.MAX_VALUE,-Number.MAX_VALUE,1.79769e308,5e-324]){
   for(const text of [display(value,'µm',{menu:['µm','mm']}),display(value,''),valueText(value),editText(value),tick(value)]){
    assert(!/Infinity|undefined|NaN/.test(text),'"'+text+'" for '+value);
   }
  }
  assert.equal(valueText(Number.MAX_VALUE),'1.798e+308');
  assert.equal(display(Number.MAX_VALUE,''),'1,798e+308');
  assert.equal(parse(editText(Number.MAX_VALUE)),Number.MAX_VALUE);
 });

 // ── Graduations keep their own, lower threshold ──────────────────────────────
 check('A graduation leaves plain notation at 1e5 and 1e-3, where a field leaves it at 1e6 and 1e-4',()=>{
  for(const [value,wanted] of [
   [0,'0'],[-30,'-30'],[30,'30'],[0.045,'0,045'],[-0.045,'-0,045'],[201.9,'201,9'],
   [1e-3,'0,001'],[9.999e-4,'9,999e-4'],
   [99990,'99990'],[1e5,'1e+5'],[4e5,'4e+5'],[8e5,'8e+5'],[-4e5,'-4e+5'],
   [Infinity,'∞'],[-Infinity,'−∞'],[NaN,'…'],
  ])assert.equal(tick(value),wanted,String(value));
  // The field threshold is untouched: the same values stay plain there.
  assert.equal(valueText(4e5),'400000');
  assert.equal(valueText(8e5),'800000');
  assert.equal(display(4e5,''),'400000');
  assert.equal(valueText(1e6),'1e+6');
  assert.equal(valueText(1e-4),'0.0001');
  // A graduation is never longer than the ten characters of a signed mantissa
  // with an exponent, which is what the reserved 336 px plot can carry twice.
  for(const exponent of [-12,-6,-3,-1,0,1,3,6,12])for(const mantissa of [1,-1,1.234,-9.876,5])
   assert(tick(mantissa*10**exponent).length<=10,'Graduation "'+tick(mantissa*10**exponent)+'" is too long');
 });

 // ── The two renderers and their round trips ──────────────────────────────────
 check('labtoolsValueText -> labtoolsParseInput returns the rounded value, over a hundred values',()=>{
  const mantissas=[1,1.0005,1.2345678,2.5,3.14159265,4.999,6.0221408,7.77777,9.9999,9.99951];
  const exponents=[-12,-9,-7,-4,-3,-1,0,2,5,8,11];
  let measured=0;
  for(const mantissa of mantissas)for(const exponent of exponents)for(const sign of [1,-1]){
   const value=sign*mantissa*10**exponent;
   const text=valueText(value);
   assert(!/[,\s   ]/.test(text),'"'+text+'" carries a comma or a separator');
   assert.equal(parse(text),Number(value.toPrecision(4)),'round trip of '+value+' through "'+text+'"');
   measured++;
  }
  assert(measured>=100,'Only '+measured+' values measured');
 });
 check('labtoolsEditText -> labtoolsParseInput returns the value itself, bit for bit',()=>{
  const mantissas=[1,1.0005,1.2345678,2.5,3.14159265,4.999,6.0221408,7.77777,9.9999,9.99951];
  const exponents=[-12,-9,-7,-4,-3,-1,0,2,5,8,11];
  let measured=0;
  for(const mantissa of mantissas)for(const exponent of exponents)for(const sign of [1,-1]){
   const value=sign*mantissa*10**exponent;
   assert.equal(parse(editText(value)),value,'exact round trip of '+value+' through "'+editText(value)+'"');
   measured++;
  }
  // The two coupler shares the reviews measured, and the complement they reinject.
  for(const ratio of [0.3333333,0.1234567,33.33333,0.001234567,1e-5,50]){
   for(const share of [ratio,100-ratio]){
    assert.equal(parse(editText(share)),share,'share '+share);
    const back=100-parse(editText(100-ratio));
    assert(Math.abs(back-ratio)<=Math.abs(ratio)*1e-9||ratio===0,
     'cp-ratio '+ratio+' came back as '+back+' through "'+editText(100-ratio)+'"');
   }
   measured++;
  }
  assert(measured>=100,'Only '+measured+' values measured');
  // Rounded to four figures, the same prefill would move the quantity: that is the
  // defect this renderer exists for, so the difference is pinned rather than assumed.
  assert.equal(editText(100-0.3333333),'99.6666667');
  assert.equal(valueText(100-0.3333333),'99.67');
  assert.notEqual(100-parse(valueText(100-0.3333333)),0.3333333);
 });
 check('The two renderers keep their sides: point for a field, comma for a reading',()=>{
  for(const value of [1.5,0.0001234,1234.5,-2.25]){
   assert(!valueText(value).includes(','),'labtoolsValueText('+value+') must not use a comma');
   assert(!editText(value).includes(','),'labtoolsEditText('+value+') must not use a comma');
   assert(!display(value,'').includes('.'),'labtoolsDisplayText('+value+') must not use a point');
  }
  assert.equal(valueText(1234.5678,{sigFigs:6}),'1234.57');
  assert.equal(display(1234.5678,'',{sigFigs:6}),'1234,57');
 });

 console.log('PASS',checks,'declared-menu prefix, graduation and renderer round-trip checks');
 return checks;
}

module.exports={run};
if(require.main===module)run();
