// Instrument reconstruction: branch conventions, reversible edits and finite dB limits.
// Physical references below are tests only and never enter the shipped shell.
const assert=require('node:assert/strict');
const E=require('../../../../engines/javascript');
let checks=0;
const near=(actual,expected)=>assert(Number.isFinite(actual)&&Math.abs(actual-expected)<=1e-9*Math.max(Math.abs(expected),1e-300),`${actual} != ${expected}`);
function test(name,run){run();checks++;console.log('PASS',name);}
function state(given=E.createModels().get('coupler').defaults){return {given:{...given},order:Object.keys(given)};}
function edit(s,key,value){
 const given={...s.given};if(value===null)delete given[key];else given[key]=value;
 const order=s.order.filter(k=>k!==key).concat(key);
 return {...E.propagate('coupler',{given,order,source:key}),order};
}
test('Ideal 50/50 means 3.0103 dB per branch, with no dissipated power',()=>{
 const s=edit(state(),'cp-pin',10);
 near(s.values['cp-pc'],5);near(s.values['cp-pt'],5);
 near(s.values['cp-ilc'],3.010299956639812);near(s.values['cp-ilt'],3.010299956639812);
 near(s.values['cp-pc']+s.values['cp-pt'],s.values['cp-pin']);assert.deepEqual(s.errors,[]);
});
test('Coupled lower branch 30 percent leaves transmitted upper branch 70 percent',()=>{
 let s=edit(edit(state(),'cp-pin',10),'cp-ratio',30);
 near(s.values['cp-pc'],3);near(s.values['cp-pt'],7);
 near(s.values['cp-ilc'],5.228787452803376);near(s.values['cp-ilt'],1.5490195998574319);
 s=edit(s,'cp-pin',20);near(s.values['cp-pc'],6);near(s.values['cp-pt'],14);
 s=edit(s,'cp-ratio',70);near(s.values['cp-pc'],14);near(s.values['cp-pt'],6);
});
test('Editing either output recovers the split when branch excess losses are known',()=>{
 let coupled=edit(edit(state(),'cp-pin',10),'cp-pc',3);
 near(coupled.values['cp-pin'],10);near(coupled.values['cp-ratio'],30);near(coupled.values['cp-pt'],7);
 const transmitted=edit(edit(state(),'cp-pin',10),'cp-pt',7);
 near(transmitted.values['cp-pin'],10);near(transmitted.values['cp-ratio'],30);near(transmitted.values['cp-pc'],3);
 coupled=edit(coupled,'cp-exc',3.010299956639812);
 near(coupled.values['cp-pin'],10);near(coupled.values['cp-pc'],3);near(coupled.values['cp-ratio'],60);
 near(coupled.values['cp-pt'],4);
});
test('A recently entered split is held; an incompatible output reports the older loss instead of silently changing the split',()=>{
 let s=edit(edit(edit(edit(state(),'cp-pin',10),'cp-ratio',30),'cp-ratio',30),'cp-pc',4);
 near(s.values['cp-pin'],10);near(s.values['cp-ratio'],30);near(s.values['cp-pc'],4);
 near(s.values['cp-ilc'],3.979400086720376);near(s.values['cp-pt'],7);
 assert(s.errors.some(error=>error.target==='cp-exc'));
 assert(!Number.isFinite(s.values['cp-exc']));
 // Erasing the split and then reaffirming the output leaves a unique missing split.
 s=edit(edit(s,'cp-ratio',null),'cp-pc',4);
 near(s.values['cp-ratio'],40);near(s.values['cp-pc'],4);near(s.values['cp-pt'],6);
 assert.deepEqual(s.errors,[]);
 // With a compatible smaller output, the same chronology legitimately solves excess.
 s=edit(edit(edit(state(),'cp-pin',10),'cp-ratio',30),'cp-pc',2);
 near(s.values['cp-ratio'],30);near(s.values['cp-exc'],1.7609125905568124);
 near(s.values['cp-pt'],7);assert.deepEqual(s.errors,[]);
});
test('Branch excess loss multiplies its own power and adds to insertion dB',()=>{
 let s=edit(edit(edit(state(),'cp-pin',10),'cp-ratio',30),'cp-exc',3.010299956639812);
 near(s.values['cp-pc'],1.5);near(s.values['cp-pt'],7);
 near(s.values['cp-ilc'],8.239087409443188);
 s=edit(s,'cp-ext',10);near(s.values['cp-pc'],1.5);near(s.values['cp-pt'],.7);
 near(s.values['cp-ilt'],11.549019599857432);
});
test('Input and one output alone do not invent a split or an unknown excess loss',()=>{
 let s=edit(edit(state({}),'cp-pin',10),'cp-pc',3);
 assert(!Number.isFinite(s.values['cp-ratio']));assert(!Number.isFinite(s.values['cp-exc']));
 near(s.values['cp-ilc'],5.228787452803376);
 assert.throws(()=>E.solve('coupler','cp-ratio',{'cp-pin':10,'cp-pc':3}),/insuffisantes/);
 s=edit(s,'cp-exc',0);near(s.values['cp-ratio'],30);
});
test('Exact zero and full split are explicitly outside finite insertion-loss domain; recovery works',()=>{
 for(const boundary of [0,100]){
  let s=edit(edit(state(),'cp-pin',10),'cp-ratio',boundary);
  assert(s.errors.some(e=>e.message.includes('infinie')));
  assert(!Number.isFinite(s.values['cp-pc']));assert(!Number.isFinite(s.values['cp-pt']));
  s=edit(s,'cp-ratio',30);near(s.values['cp-pc'],3);near(s.values['cp-pt'],7);assert.deepEqual(s.errors,[]);
 }
});
test('Negative loss or output larger than input is rejected without a fabricated split',()=>{
 const invalid=edit(edit(state(),'cp-pin',10),'cp-exc',-1);
 assert(invalid.errors.length>0);assert(!Number.isFinite(invalid.values['cp-pc']));
 const impossible=edit(edit(state(),'cp-pin',10),'cp-pc',11);
 assert(impossible.errors.length>0);
});
test('Canonical milliwatts preserve linear powers and decibel references',()=>{
 const s=edit(edit(state(),'cp-pin',1000),'cp-ratio',30);
 near(E.solve('power','pw-W',{'pw-mW':s.values['cp-pin']}),1);
 near(E.solve('power','pw-W',{'pw-mW':s.values['cp-pc']}),.3);
 near(E.solve('power','pw-dBm',{'pw-mW':s.values['cp-pin']}),30);
 near(E.solve('power','pw-dBm',{'pw-mW':s.values['cp-pc']}),24.771212547196624);
});
console.log('PASS',checks,'coupler physical and reciprocal scenarios');
