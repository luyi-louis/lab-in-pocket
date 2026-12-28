// The LP-mode thumbnails of the fibre figure (ℓouis's ticket of 22 November, second series,
// « Modes de fibres »): the generated table web/lp-modes.js holds the cutoffs the page names
// modes with, and the pictures it shows. This recipe holds the table to its physics and its
// pictures to their format; generate-lp-modes.py --check holds the file to its generator.
// No npm package: a PNG header is read by hand.
const assert=require('node:assert/strict'),path=require('node:path');
const {LabtoolsLpModes:modes,LabtoolsLpModeTableLimit:limit,labtoolsGuidedLpModes:guided}=
 require(path.join(__dirname,'../web/lp-modes.js'));
let checks=0;
const check=(name,run)=>{run();checks++;};
const SUB='₀₁₂₃₄₅₆₇₈₉',sub=n=>String(n).replace(/\d/g,d=>SUB[d]);
const labels=list=>list.map(mode=>mode.label);

check('table is non-empty and frozen',()=>{
 assert.ok(modes.length>=10,'at least ten modes below the limit');
 assert.ok(Object.isFrozen(modes)&&modes.every(Object.isFrozen));
 assert.equal(limit,10);
});
check('cutoffs ascending, ties by l then m, all below the limit',()=>{
 for(let i=1;i<modes.length;i++){
  const a=modes[i-1],b=modes[i];
  assert.ok(a.cutoff<b.cutoff||a.cutoff===b.cutoff&&(a.l<b.l||a.l===b.l&&a.m<b.m),`${a.label} before ${b.label}`);
 }
 assert.ok(modes.every(mode=>mode.cutoff>=0&&mode.cutoff<limit));
});
check('LP01 has no cutoff, LP11 cuts off at the first zero of J0',()=>{
 assert.equal(modes[0].label,'LP₀₁');assert.equal(modes[0].cutoff,0);
 const lp11=modes.find(mode=>mode.l===1&&mode.m===1);
 assert.ok(Math.abs(lp11.cutoff-2.404825557695773)<1e-12,String(lp11.cutoff));
});
check('every label names its own l and m, and no pair appears twice',()=>{
 for(const mode of modes){
  assert.ok(Number.isInteger(mode.l)&&mode.l>=0&&Number.isInteger(mode.m)&&mode.m>=1,mode.label);
  assert.equal(mode.label,'LP'+sub(mode.l)+sub(mode.m));
 }
 assert.equal(new Set(modes.map(mode=>mode.l+','+mode.m)).size,modes.length);
});
check('each mode is drawn above its own cutoff',()=>{
 for(const mode of modes)assert.ok(mode.vRep>mode.cutoff,mode.label);
});
check('every image is a 128 × 128 RGBA PNG data URI',()=>{
 const signature=Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
 for(const mode of modes){
  const match=/^data:image\/png;base64,([A-Za-z0-9+/]+=*)$/.exec(mode.image);
  assert.ok(match,mode.label+' is a base64 PNG data URI');
  const bytes=Buffer.from(match[1],'base64');
  assert.ok(bytes.subarray(0,8).equals(signature),mode.label+' PNG signature');
  assert.equal(bytes.toString('ascii',12,16),'IHDR',mode.label+' IHDR first');
  assert.equal(bytes.readUInt32BE(16),128,mode.label+' width');
  assert.equal(bytes.readUInt32BE(20),128,mode.label+' height');
  assert.equal(bytes[24],8,mode.label+' 8-bit depth');
  assert.equal(bytes[25],6,mode.label+' colour type RGBA');
  assert.equal(bytes.toString('ascii',bytes.length-8,bytes.length-4),'IEND',mode.label+' ends on IEND');
 }
});
check('guided modes at a given V',()=>{
 assert.deepEqual(labels(guided(2.0)),['LP₀₁']);
 assert.deepEqual(labels(guided(2.5)),['LP₀₁','LP₁₁']);
 // LP02 and LP21 share the cutoff j₁,₁ = 3.8317: the tie is ordered by l, so LP02 first.
 assert.deepEqual(labels(guided(4)),['LP₀₁','LP₁₁','LP₀₂','LP₂₁']);
 assert.deepEqual(labels(guided(2.404825557695773)),['LP₀₁'],'strictly below: at its cutoff LP11 is not guided');
 assert.equal(guided(limit+5).length,modes.length);
});
check('nothing is guided at a V that is not a positive finite number',()=>{
 for(const v of [NaN,Infinity,-Infinity,0,-1,null,undefined,'3'])assert.deepEqual(guided(v),[],String(v));
});
// GRADED INDEX (third 22 November series, « afficher les 10 premiers modes Hermite-Gauss,
// précalculés »): the ten modes of orders m + n ≤ 3, in order, each a picture of the same
// format, and the guided estimate V ≥ 2(m + n + 1) with the fundamental always guided.
const {LabtoolsHgModes:hg,labtoolsHgModeGuided:hgGuided}=require(path.join(__dirname,'../web/lp-modes.js'));
check('the ten first Hermite–Gauss modes, by order then m descending',()=>{
 assert.deepEqual(labels(hg),['HG₀₀','HG₁₀','HG₀₁','HG₂₀','HG₁₁','HG₀₂','HG₃₀','HG₂₁','HG₁₂','HG₀₃']);
 for(const mode of hg){
  assert.equal(mode.group,mode.m+mode.n,mode.label);
  assert.ok(/^data:image\/png;base64,/.test(mode.image),mode.label);
  const bytes=Buffer.from(mode.image.split(',')[1],'base64');
  assert.equal(bytes.readUInt32BE(16),128);assert.equal(bytes[25],6,mode.label+' RGBA');
 }
 assert.ok(Object.isFrozen(hg)&&hg.every(Object.isFrozen));
});
check('a mode group is guided from V = 2(m + n + 1), the fundamental always',()=>{
 const at=v=>labels(hg.filter(mode=>hgGuided(mode,v)));
 assert.deepEqual(at(1),['HG₀₀']);
 assert.deepEqual(at(NaN),['HG₀₀']);
 assert.deepEqual(at(3.99),['HG₀₀']);
 assert.deepEqual(at(4),['HG₀₀','HG₁₀','HG₀₁']);
 assert.deepEqual(at(6),['HG₀₀','HG₁₀','HG₀₁','HG₂₀','HG₁₁','HG₀₂']);
 assert.equal(at(8).length,10);
});
console.log('PASS',checks,'LP- and HG-mode table checks',JSON.stringify({modes:modes.length,hg:hg.length,limit,first:labels(modes.slice(0,6))}));
