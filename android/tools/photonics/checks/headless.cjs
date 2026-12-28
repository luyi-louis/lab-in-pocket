// One headless Chromium driven through its DevTools pipe, for the recipes that open the two
// SHIPPED pages of lip-android/src/main/assets/photonics — the pages the APK carries, not the
// sources of tools/photonics/web/. Offline by construction: every host resolves nowhere and
// the proxy is a closed port. A page is opened at phone width, in mobile emulation, and a
// press is dispatched by the browser at a position: it hit-tests, focuses and clicks as
// Android's WebView does at the end of a tap (see tap() for why not a synthesized touch).
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const ASSETS=path.join(__dirname,'../../../lip-android/src/main/assets/photonics');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

function launch(bin){
 if(!bin||!fs.existsSync(bin))throw new Error('--browser needs the path of a Chromium binary');
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'lip-pages-'));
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
 async function evaluate(sessionId,expression){
  const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);
  if(result.exceptionDetails)throw new Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
  return result.result.value;
 }
 // Opens one tool of one page; options: lang, width, height, theme, scale.
 async function page(file,tool,{lang='fr',width=360,height=760,theme='light',scale=1}={}){
  const {targetId}=await call('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  const metrics=h=>call('Emulation.setDeviceMetricsOverride',{width,height:h,deviceScaleFactor:2,mobile:true},sessionId);
  await metrics(height);
  await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1},sessionId);
  await call('Page.enable',{},sessionId);
  await call('Page.navigate',{url:'file://'+path.join(ASSETS,file)+'?tool='+encodeURIComponent(tool)+'&theme='+theme+'&textScale='+scale+'&lang='+lang},sessionId);
  for(let i=0;i<80;i++){await sleep(100);try{if(await evaluate(sessionId,"document.documentElement.classList.contains('labtools-ready')"))break;}catch{}}
  await evaluate(sessionId,'labtoolsPresentTool('+JSON.stringify(tool)+')');await sleep(400);
  const view={
   sessionId,
   evaluate:expression=>evaluate(sessionId,expression),
   // A press on (x, y) of the viewport, through the browser's own hit testing, focus and
   // click. Not a synthesized touch: headless, a tap gesture fires its pointer and touch
   // events but never the click (measured on a <summary>, which did not open).
   tap:async(x,y)=>{
    for(const type of ['mouseMoved','mousePressed','mouseReleased'])
     await call('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',buttons:type==='mousePressed'?1:0,clickCount:type==='mouseMoved'?0:1,pointerType:'mouse'},sessionId);
    await sleep(250);
   },
   // The centre of the first element matching the selector, scrolled into the middle first.
   tapOn:async selector=>{
    const box=await evaluate(sessionId,`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
    if(!box)throw new Error('nothing to tap at '+selector);
    await view.tap(box.x,box.y);return box;
   },
   key:async key=>{for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:key==='Escape'?27:0},sessionId);await sleep(150);},
   // The keyboard, as Android opens it: the viewport shrinks under the focused field.
   resize:async h=>{await metrics(h);await sleep(400);},
   close:()=>call('Target.closeTarget',{targetId})
  };
  return view;
 }
 async function close(){
  try{await Promise.race([call('Browser.close'),sleep(2000)]);}catch{}
  browser.kill('SIGKILL');for(const stream of [browser.stdio[3],browser.stdio[4]])stream?.destroy();browser.unref();
  try{fs.rmSync(profile,{recursive:true,force:true});}catch{}
 }
 return {call,page,close};
}
module.exports={launch,ASSETS,sleep};
