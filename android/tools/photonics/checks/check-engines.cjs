// labtools 0.2.0: executable parity checks against the read-only source and CSV boundary cases.
// Fixtures below belong to tests, never to packaged assets.
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const root=path.resolve(__dirname,'../../..');
const sourcePath=path.join(process.env.PHOTONICS_SUITE||path.resolve(root,'../../../photonics-suite'),'apps/photonique/photonics_toolbox.html');
const original=fs.existsSync(sourcePath)?fs.readFileSync(sourcePath,'utf8'):null;
const mobile=fs.readFileSync(path.join(root,'lip-android/src/main/assets/photonics/photonics_toolbox.html'),'utf8');
const decode=s=>s.replace(/&amp;/g,'&').replace(/&quot;/g,'"');
const attr=(tag,name)=>decode(tag.match(new RegExp('\\b'+name+'="([^"]*)"'))?.[1]||'');
function environment(html){
  html=html.replace(/<!--[\s\S]*?-->/g,'');
  const nodes=new Map();
  const element=id=>{
    if(!nodes.has(id))nodes.set(id,{id,value:'',innerHTML:'',textContent:'',dataset:{},style:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},removeAttribute(){},getAttribute(){return null;}});
    return nodes.get(id);
  };
  for(const match of html.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/g)){
    const id=attr(match[1],'id');if(!id)continue;
    const options=[...match[2].matchAll(/<option\b([^>]*)>/g)];
    const chosen=options.find(m=>/\bselected\b/.test(m[1]))||options[0];element(id).value=chosen?attr(chosen[1],'value'):'';
  }
  const document={documentElement:{dataset:{}},getElementById:element,querySelectorAll(){return[];},querySelector:s=>element(s.replace(/^#/,'')),addEventListener(){}};
  const context=vm.createContext({document,location:{search:''},window:{addEventListener(){}},MathJax:{typesetPromise(){return Promise.resolve();}},console,Math,Number,parseFloat,isFinite,isNaN,URLSearchParams});
  for(const [,attrs,code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))if(!/\bsrc=/.test(attrs))vm.runInContext(code,context,{timeout:2000});
  return {context,nodes,element};
}
const cases=[
 ['Fresnel','computeSnell()',{'sn-n1':1,'sn-n2':1.5,'sn-theta':30}],
 ['Total reflection','computeSnell()',{'sn-n1':1.5,'sn-n2':1,'sn-theta':60}],
 ['Gaussian','computeGBeam()',{'gb-w0':20,'gb-lam':1064,'gb-m2':1,'gb-n':1,'gb-z':100,'gb-mfd':6.6,'gb-fcol':11}],
 ['Fibre modes bending splice','computeFibre()',{'fb-a':4.1,'fb-na':.14,'fb-lam':1550,'fb-R':50,'fb-N':1,'fb-mfd2':10,'fb-offset':0,'fb-angle':0,'fb-splice':0,'fb-pmangle':0}],
 ['Propagation','ptFromL()',{'pt-L':100,'pt-n':1.468,'pt-na':.14}],
 ['Coupler','computeCoupler()',{'cp-ratio':50,'cp-ilc':3.2,'cp-ilt':3.2}],
 ['Pulses','computePulsed()',{'pl-shape':'gauss','pl-f':100,'pl-fUnit':1e3,'pl-tau':10,'pl-tauUnit':1e-9,'pl-pavg':1,'pl-pavgUnit':1}],
 ['Photon energy',"convertFrom('lam')",{'cv-lam':1550}],
 ['Linewidth','lwFromDlam()',{'lw-lam0':1550,'lw-dlam':.1}],
 ['Dispersion','computeDispersion()',{'dp-lam':1550,'dp-L':10,'dp-tau0':5,'dp-tau0Unit':1e-12,'dp-beta2':-20}],
 // Explicit SI-area sigma option compares the same physical input before/after
 // correcting the historical ×10⁻²⁰ cm² option's conversion factor.
 ['Energy budget','computeEnergy()',{'eb-lam':1064,'eb-sigma':1,'eb-sigmaUnit':'1e-24','eb-g0':1,'eb-l':1,'eb-area':1,'eb-loss':0,'eb-Fin':1,'eb-Epump':1}],
 ['Saturation','computeSatPower()',{'sp-lam':1030,'sp-sigma':2.5,'sp-tau':.8,'sp-mfd':6,'sp-gamma':.8}],
 ['Pump absorption','computePumpAbs()',{'pa-Pp':10,'pa-L':2,'pa-alpha':3,'pa-eta':.8}],
 ['Power',"pwFrom('dBm')",{'pw-dBm':-10}],
 ['Loss',"lossFrom('T')",{'ls-T':50}],
 ['Brillouin','computeSBS()',{'sbs-mfd':10,'sbs-L':10,'sbs-alpha':.2,'sbs-gB':5e-11,'sbs-dnus':0,'sbs-dnuB':50}],
 ['Raman','computeSRS()',{'srs-mfd':10,'srs-L':10,'srs-alpha':.2,'srs-gR':1e-13}],
];
let count=0;
for(const [name,action,inputs] of (original?cases:[])){
  const outputs=[];
  for(const html of [original,mobile]){
    const env=environment(html);for(const [id,value]of Object.entries(inputs))env.element(id).value=String(value);
    const before=new Map([...env.nodes].map(([id,node])=>[id,[node.innerHTML,node.value]]));
    vm.runInContext(action,env.context,{timeout:2000});
    outputs.push([...env.nodes].filter(([id,n])=>{
      const [html,value]=before.get(id)||['',''];
      return n.innerHTML!==html||n.value!==value;
    }).map(([id,n])=>[id,n.innerHTML,n.value]));
  }
  assert(outputs[0].length>0,name+' produced no output');
  // The one deliberate difference: a qualifying index is a subscript in the adapted page
  // (third 22 November series, notations), P_th,SBS for the original P_th^SBS. Nothing
  // else of the output may move.
  const notation=html=>html.replace(/P<sub>th<\/sub><sup>(SBS|SRS)<\/sup>/g,'P<sub>th,$1</sub>');
  assert.deepStrictEqual(outputs[1],outputs[0].map(([id,html,value])=>[id,notation(html),value]),name+' changed output');
  count++;console.log('PASS parity:',name);
}
const imports=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../web/cross-import.js'),'utf8'),imports);
function parse(csv,unit='×10⁻²⁵ m²'){return vm.runInContext('parseCurveCsv('+JSON.stringify(csv)+','+JSON.stringify(unit)+')',imports);}
assert.equal(parse('wavelength_nm,absorption,emission\n1000,2,3\n1100,4,5').data.length,2);count++;
assert.equal(parse('wavelength_nm;absorption;emission\n1000;2,5;3\n1100;4;5','rel.').data[0][1],2.5);count++;
for(const csv of [
 'wavelength_nm,absorption,emission\n1000,2,3',
 'wavelength_nm,absorption,emission\n1000,2,3\n1000,4,5',
 'wavelength_nm,absorption,emission\n1100,2,3\n1000,4,5',
 'wavelength_nm,absorption,emission\n1000,-2,3\n1100,4,5',
 'wavelength_nm,absorption,emission\n1000,NaN,3\n1100,4,5',
 'wavelength_nm,absorption,emission\n1000,Infinity,3\n1100,4,5',
 'wavelength_nm,absorption,emission\n1000,<script>,3\n1100,4,5',
 'wrong,header,here\n1000,2,3\n1100,4,5'
]){assert.throws(()=>parse(csv));count++;}
console.log('PASSED',count,'engine/import checks');
if(!original)console.log('Source comparison not run: original Suite is absent on this machine.');
if(process.argv.includes('--private')){
 const folder=path.resolve(root,'../private/photonics-curves');
 const manifest=JSON.parse(fs.readFileSync(path.join(folder,'MANIFEST.json'),'utf8'));
 for(const dataset of manifest.datasets)parse(fs.readFileSync(path.join(folder,dataset.file),'utf8'),dataset.unit);
 console.log('PASS',manifest.datasets.length,'private CSV datasets accepted (contents not logged).');
}
