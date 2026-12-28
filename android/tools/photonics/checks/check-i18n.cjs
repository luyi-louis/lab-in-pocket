// FRENCH OR ENGLISH, ONE LANGUAGE PER SCREEN — ℓouis's fourth 22 November series,
// « Multilingual support » : « tous les éléments de l'interface, explications, glossaire et
// contenus techniques doivent apparaître de manière cohérente dans la langue choisie ».
// The pages are assembled from the Suite (English) and this layer (French); web/i18n.js
// carries each text into the language asked for with two tables, i18n/fr.json and
// i18n/en.json. This recipe holds them:
//   · without a browser: both tables are well formed, every pattern keeps its slots, every
//     French text this layer hands to labtoolsT() or labtoolsI18nText() has its English,
//     and so does every caption, label, note and view name of its static tables;
//   · with --browser <binary>: the two SHIPPED pages are opened on every tool, in both
//     languages, every view and menu option is gone through and every quantity of the
//     figure opened; then nothing rendered may be left in the other language, nothing a
//     script translated may have missed its table, no index may be shown as raw markup
//     (« Seuil P_{th} », same series), and the result line above the keyboard must write
//     the RESULT's symbol with its index rendered (gaussian beam « inversion », same series).
// Usage: node tools/photonics/checks/check-i18n.cjs [--browser <binary>]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const SUPPORT=path.join(__dirname,'..');
const WEB=path.join(SUPPORT,'web');
const ASSETS=path.join(__dirname,'../../../lip-android/src/main/assets/photonics');
let checks=0;
const check=(name,run)=>{run();checks++;console.log('PASS',name);};
const tables={fr:JSON.parse(fs.readFileSync(path.join(SUPPORT,'i18n/fr.json'),'utf8')),en:JSON.parse(fs.readFileSync(path.join(SUPPORT,'i18n/en.json'),'utf8'))};
const normalize=text=>String(text).replace(/\s+/g,' ').trim();
const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function translator(table){
 const text=new Map(Object.entries(table.text).map(([k,v])=>[normalize(k),v]));
 const patterns=table.patterns.map(([from])=>new RegExp('^'+normalize(from).split(/\{\d+\}/).map(escape).join('(.+?)')+'$'));
 return key=>text.has(normalize(key))||patterns.some(regex=>regex.test(normalize(key)));
}
const english=translator(tables.en);

check('both tables are well formed, every pattern keeps its slots',()=>{
 for(const [lang,table] of Object.entries(tables)){
  assert.deepEqual(Object.keys(table).sort(),['patterns','text'],lang+' has text and patterns only');
  for(const [key,value] of Object.entries(table.text)){
   assert.equal(typeof value,'string',lang+' '+key);
   assert.ok(value.trim(),lang+': empty translation for '+key);
   assert.equal(key,normalize(key),lang+': key not normalized: '+JSON.stringify(key));
  }
  for(const entry of table.patterns){
   assert.ok(Array.isArray(entry)&&entry.length===2,lang+' pattern is [from, to]');
   const slots=text=>[...text.matchAll(/\{(\d+)\}/g)].map(match=>match[1]).sort().join();
   assert.ok(slots(entry[0]),lang+' pattern without a slot: '+entry[0]);
   assert.equal(slots(entry[1]),slots(entry[0]),lang+' pattern loses or invents a slot: '+entry[0]);
  }
 }
});

check('no English translation is left in French',()=>{
 // Words that only French writes. A name (Fabry–Pérot) may keep its accent; a sentence may not.
 const FRENCH=/(^|[\s(])(le|la|les|des|du|une|est|sont|pour|avec|dans|valeur|saisir|toucher|à)(?=[\s,.;:)]|$)/i;
 for(const [key,value] of Object.entries(tables.en.text))
  assert.ok(!FRENCH.test(value.replace(/<[^>]+>/g,' ')),'en.json still French for '+JSON.stringify(key)+' → '+JSON.stringify(value));
});

// Every literal this layer translates where it makes it.
const sources=fs.readdirSync(WEB).filter(name=>name.endsWith('.js')&&name!=='lp-modes.js').map(name=>[name,fs.readFileSync(path.join(WEB,name),'utf8')]);
check('every French literal handed to labtoolsT() or labtoolsI18nText() has its English',()=>{
 const missing=[];
 for(const [name,code] of sources){
  for(const match of code.matchAll(/labtools(?:T|I18nText)\(\s*'((?:[^'\\]|\\.)*)'\s*\)/g)){
   const literal=match[1].replace(/\\'/g,"'");
   if(/\p{L}{2}/u.test(literal)&&!english(literal))missing.push(name+': '+literal);
  }
  for(const match of code.matchAll(/labtoolsI18nText\(([^()]*?)\?'((?:[^'\\]|\\.)*)':'((?:[^'\\]|\\.)*)'\)/g))
   for(const literal of [match[2],match[3]])if(/\p{L}{2}/u.test(literal)&&!english(literal))missing.push(name+': '+literal);
 }
 assert.deepEqual(missing,[],'without English:\n'+missing.join('\n'));
});

check('every caption, label, note and view name of the static tables has its English',()=>{
 const vm=require('node:vm');
 const context=vm.createContext({Number,Math,Map,Set,Object,LipEngine:require('../../../../engines/javascript')});
 for(const name of ['instrument-diagrams.js','schematics.js'])vm.runInContext(fs.readFileSync(path.join(WEB,name),'utf8').replace(/^if\(typeof window[^\n]*$/m,''),context);
 const fieldCode=fs.readFileSync(path.join(WEB,'field-adapters.js'),'utf8');
 const labels=Function(fieldCode.slice(fieldCode.indexOf('const LabtoolsLabels'),fieldCode.indexOf('};',fieldCode.indexOf('const LabtoolsLabels'))+2)+';return LabtoolsLabels;')();
 const registry=vm.runInContext('LabtoolsInstrumentRegistry',context),captions=vm.runInContext('LabtoolsInstrumentCaptions',context),figures=vm.runInContext('LabtoolsFigures',context);
 const wanted=[...Object.values(labels),...Object.values(captions),
  ...Object.values(registry).flatMap(definition=>[definition.note,...(definition.views||[]).map(view=>view[1])]),
  ...Object.values(figures).map(figure=>figure.note),
  // The indices this layer writes in French on the drawing.
  'P_{crête}','P_{moy}','P_{rés}'];
 const missing=[...new Set(wanted.filter(text=>text&&/\p{L}{2}/u.test(text)&&!english(text)))];
 assert.deepEqual(missing,[],'without English:\n'+missing.join('\n'));
});

if(process.argv[2]!=='--browser'){
 console.log('PASS',checks,'translation table checks (static; the page campaign needs --browser <binary>)');
 return;
}

// ── The shipped pages ─────────────────────────────────────────────────────────────
const TOOLS=['snell','gbeam','lens','fibre','proptime','coupler','pulsedmg','converter','linewidth',
 'dispersion','energy','glossary','satpower','pumpabs','power','loss','sbs','srs'];
const OPEN="document.querySelectorAll('details').forEach(d=>d.open=true)";
const FILL=`(()=>{const p=document.querySelector('.tab-panel.active')||document;
for(const i of p.querySelectorAll('.instrument-quantity:not([hidden]) input')){if(!i.readOnly&&!i.value){i.focus();i.value='2';i.dispatchEvent(new Event('input',{bubbles:true}));i.blur();}}
return true;})()`;
// Every view, every menu option, every quantity opened; the audit is taken in each state.
const SWEEP=`(()=>{const p=document.querySelector('.tab-panel.active')||document;const found=new Map(),raw=new Set();
const braces=()=>{const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let node=walker.nextNode();node;node=walker.nextNode()){const e=node.parentElement;if(!e||e.closest('script,style,textarea,mjx-container,mjx-assistive-mml'))continue;
  if(!e.getClientRects().length)continue;if(/[_^]\\{/.test(node.nodeValue))raw.add(node.nodeValue.trim().slice(0,80));}
 for(const e of document.querySelectorAll('[aria-label]'))if(/[_^]\\{/.test(e.getAttribute('aria-label'))&&e.getClientRects().length)raw.add('aria: '+e.getAttribute('aria-label').slice(0,80));};
const take=()=>{document.querySelectorAll('details').forEach(d=>d.open=true);for(const e of LabtoolsI18n.audit(document.body))if(!found.has(e.key))found.set(e.key,e.where);braces();};
take();
for(const s of p.querySelectorAll('.instrument-toolbar select, select#coupler-instrument-branches, .instrument-choice button')){
 if(s.tagName==='BUTTON'){s.click();take();continue;}
 const v=s.value;for(const o of [...s.options]){s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));take();
  for(const i of p.querySelectorAll('.instrument-quantity:not([hidden]) input')){if(!i.readOnly&&!i.value){i.focus();i.value='3';i.dispatchEvent(new Event('input',{bubbles:true}));i.blur();}}take();}
 s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}));}
for(const g of p.querySelectorAll('.instrument-action')){g.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:0}));take();document.querySelector('.mode-viewer-close')?.click();}
document.activeElement?.blur?.();
return {lang:document.documentElement.lang,audit:[...found].map(([key,where])=>({key,where})),script:[...LabtoolsI18n.missing].filter(([,where])=>where==='script').map(([key,where])=>({key,where})),raw:[...raw]};})()`;
const bin=process.argv[3];
assert.ok(bin&&fs.existsSync(bin),'--browser needs the path of a Chromium binary');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'lip-i18n-'));
const browser=spawn(bin,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-extensions',
 '--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--no-default-browser-check',
 '--allow-file-access-from-files','--remote-debugging-pipe','--host-resolver-rules=MAP * ~NOTFOUND','--proxy-server=http://127.0.0.1:9',
 '--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
let seq=0,buffer='';const pending=new Map();
browser.stdio[4].setEncoding('utf8').on('data',chunk=>{
 buffer+=chunk;let end;
 while((end=buffer.indexOf('\0'))!==-1){const message=JSON.parse(buffer.slice(0,end));buffer=buffer.slice(end+1);
  const waiting=pending.get(message.id);if(!waiting)continue;pending.delete(message.id);
  if(message.error)waiting[1](new Error(JSON.stringify(message.error)));else waiting[0](message.result);}
});
const call=(method,params={},sessionId)=>new Promise((ok,fail)=>{const id=++seq;pending.set(id,[ok,fail]);browser.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function evaluate(sessionId,expression){
 const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);
 if(result.exceptionDetails)throw new Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
 return result.result.value;
}
async function page(file,tool,lang,height=760){
 const {targetId}=await call('Target.createTarget',{url:'about:blank'});
 const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
 await call('Emulation.setDeviceMetricsOverride',{width:360,height,deviceScaleFactor:2,mobile:true},sessionId);
 await call('Page.enable',{},sessionId);
 await call('Page.navigate',{url:'file://'+path.join(ASSETS,file)+'?tool='+tool+'&theme=light&textScale=1&lang='+lang+'&i18nCollect=1'},sessionId);
 for(let i=0;i<80;i++){await sleep(100);try{if(await evaluate(sessionId,"document.documentElement.classList.contains('labtools-ready')"))break;}catch{}}
 await evaluate(sessionId,'labtoolsPresentTool('+JSON.stringify(tool)+')');await sleep(400);
 return {sessionId,targetId,close:()=>call('Target.closeTarget',{targetId})};
}
(async()=>{
 const failures=[];
 for(const lang of ['fr','en']){
  for(const [file,tools] of [['photonics_toolbox.html',TOOLS],['cross_sections.html',['cross_sections']]]){
   for(const tool of tools){
    const view=await page(file,tool,lang);
    await evaluate(view.sessionId,OPEN);await evaluate(view.sessionId,FILL);await sleep(200);
    const result=await evaluate(view.sessionId,SWEEP);
    await view.close();
    if(result.lang!==lang)failures.push(lang+' '+tool+': <html lang="'+result.lang+'">');
    for(const entry of result.audit)failures.push(lang+' '+tool+' shown untranslated: '+entry.key.slice(0,140));
    for(const entry of result.script)failures.push(lang+' '+tool+' labtoolsT() without entry: '+entry.key.slice(0,140));
    for(const text of result.raw)failures.push(lang+' '+tool+' raw index markup: '+text);
   }
  }
  checks++;
 }
 assert.deepEqual(failures,[],failures.length+' translation defects:\n'+failures.slice(0,80).join('\n'));
 console.log('PASS every tool of both pages, in French and in English: one language, no raw index');
 // The result line above the keyboard: the keyboard is the viewport shrinking under a
 // focused field, as Android does it.
 // The line names the result by its SYMBOL, right after « Résultat · »: a caption there
 // (« Seuil P_th », « Rayon w(z) ») read as the name of the field being typed in.
 for(const [tool,field,symbol] of [['sbs','sbs-L','P<sub>th</sub>'],['gbeam','gb-w0','w\\(z\\)']]){
  for(const lang of ['fr','en']){
   const view=await page('photonics_toolbox.html',tool,lang,760);
   if(tool==='sbs')await evaluate(view.sessionId,`(()=>{const set=(id,v)=>{const i=document.querySelector('#sbs-instrument-value-'+id);i.focus();i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.blur();};set('sbs-L','1000');set('sbs-mfd','10');})()`);
   await evaluate(view.sessionId,`document.querySelector('#${tool}-instrument-value-${field}').focus()`);
   // 400 px: the list becomes a scroller under the 270 px figure and has a row to spare for
   // the line. At 300 px not one field fits under the figure, nothing is windowed and the
   // line is never shown (the figure keeps its size: third 22 November series).
   await call('Emulation.setDeviceMetricsOverride',{width:360,height:400,deviceScaleFactor:2,mobile:true},view.sessionId);
   await sleep(500);
   const line=await evaluate(view.sessionId,`(()=>{const r=document.querySelector('#panel-${tool} .instrument-edit-result');return r?{hidden:r.hidden,html:r.innerHTML}:null;})()`);
   await view.close();
   assert.ok(line&&!line.hidden,lang+' '+tool+': the result line is shown while typing in '+field);
   assert.match(line.html,new RegExp('^'+(lang==='en'?'Result':'Résultat')+' · '+symbol+' = '),lang+' '+tool+': the line says « result · symbol = »: '+line.html);
   assert.ok(!/[_^]\{/.test(line.html),lang+' '+tool+': raw index in '+line.html);
   checks++;
  }
 }
 console.log('PASS',checks,'translation checks, static and on the two shipped pages');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
 try{await Promise.race([call('Browser.close'),sleep(2000)]);}catch{}
 browser.kill('SIGKILL');for(const stream of [browser.stdio[3],browser.stdio[4]])stream?.destroy();browser.unref();
 try{fs.rmSync(profile,{recursive:true,force:true});}catch{}
});
