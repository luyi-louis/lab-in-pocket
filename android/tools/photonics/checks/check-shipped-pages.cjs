// WHAT THE SHIPPED PAGES DO UNDER A FINGER — ℓouis's fourth 22 November series, measured on
// the two pages the APK carries (lip-android/src/main/assets/photonics), not on the sources.
// Every other recipe of this folder reads tools/photonics/web/ or a fixture; the behaviours
// below only exist once the import has assembled a page, so only a page can hold them:
//   · menus      « Harmonisation graphique des menus d'options » : no select of any tool can
//                be reached by a finger (the system picker), and a press on one opens the
//                application's menu, with its options, and writes the choice back (pump model,
//                coupler outputs);
//   · modes      « Modes de fibres » : a mode is enlarged when touched, the touch no longer
//                selects V, and the drawing leaves room between the modes and the form;
//   · sections   « Multilingual support and menu hierarchy » : « Formules et détails » holds
//                sub-sections only, in one reading order;
//   · notes      « Tous les outils » : no comment under a figure any more, the lens no longer
//                says where light goes;
//   · references « Références bibliographiques » : one list per tool, at the level of the
//                other sections, only what the tool cites — the pump cites Paschotta's
//                ytterbium amplifiers, not Marcuse's splices;
//   · keyboard   « Faisceau gaussien » : nothing comments under the list while a field is
//                typed in, and the list scrolls without carrying the page;
//   · threshold  « Seuil Brillouin » : L then the threshold computes the length, not α; 1 m
//                then 3 dB/km computes L_eff at once.
// Usage: node tools/photonics/checks/check-shipped-pages.cjs --browser <binary>
const assert=require('node:assert/strict');
const {launch,sleep}=require('./headless.cjs');
if(process.argv[2]!=='--browser'){
 console.log('SKIP the shipped pages need a browser: --browser <binary> (tools/build-android.sh passes it)');
 return;
}
const TOOLS=['snell','gbeam','lens','fibre','proptime','coupler','pulsedmg','converter','linewidth',
 'dispersion','energy','glossary','satpower','pumpabs','power','loss','sbs','srs'];
// The tools whose models cite a source (import-photonics.py, TOOL_REFERENCES).
const CITING=['snell','gbeam','lens','fibre','proptime','linewidth','dispersion','energy','pumpabs','sbs','srs'];
let checks=0;
const pass=(name,count=1)=>{checks+=count;console.log('PASS',name);};
const browser=launch(process.argv[3]);
// Types into an instrument field as a keyboard does: focus, text, input, leave.
const type=(tool,pairs)=>`(()=>{for(const [id,v] of ${JSON.stringify(pairs)}){const i=document.querySelector('#${tool}-instrument-value-'+id);i.focus();i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.blur();}return 1;})()`;

(async()=>{
 // ── Menus: every select of every tool ───────────────────────────────────────────
 const failures=[];let menus=0;
 for(const [file,tool] of [...TOOLS.map(t=>['photonics_toolbox.html',t]),['cross_sections.html','cross_sections']]){
  const view=await browser.page(file,tool);
  await view.evaluate("document.querySelectorAll('.tab-panel.active details, body details').forEach(d=>{if(d.closest('.tab-panel.active')||!document.querySelector('.tab-panel.active'))d.open=true;});1");
  const reachable=await view.evaluate("[...document.querySelectorAll('select')].filter(s=>getComputedStyle(s).pointerEvents!=='none').map(s=>s.id||s.className||'select')");
  for(const id of reachable)failures.push(tool+': '+id+' takes a finger, so the system picker opens');
  const count=await view.evaluate(`(()=>{const scope=document.querySelector('.tab-panel.active')||document.body;
   window.__menus=[...scope.querySelectorAll('select')].filter(s=>!s.disabled&&s.options.length>1&&s.getClientRects().length&&getComputedStyle(s).visibility!=='hidden');
   return __menus.length;})()`);
  for(let index=0;index<count;index++){
   const box=await view.evaluate(`(()=>{const s=__menus[${index}];if(!s.getClientRects().length)return null;s.scrollIntoView({block:'center',behavior:'instant'});const r=s.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,id:s.id||s.getAttribute('aria-label')||'select '+${index}};})()`);
   if(!box)continue;
   await view.tap(box.x,box.y);
   const menu=await view.evaluate(`(()=>{const s=__menus[${index}],m=document.querySelector('.labtools-menu');if(!m)return null;
    return {focus:document.activeElement===s,outline:getComputedStyle(s).outlineStyle,items:[...m.querySelectorAll('.labtools-menu-item')].map(i=>i.textContent),
     options:[...s.options].filter(o=>!o.hidden).map(o=>o.textContent),
     selected:[...m.querySelectorAll('[aria-selected=true]')].map(i=>Number(i.dataset.index)),index:s.selectedIndex,
     inside:(()=>{const r=m.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+0.5&&r.height>0;})()};})()`);
   if(!menu){failures.push(tool+': '+box.id+' pressed, no menu of the application');continue;}
   if(!menu.focus)failures.push(tool+': '+box.id+' lost the focus when its menu opened');
   // Pressed, a select wears no keyboard outline: the toolbar cut it into two bars.
   if(menu.outline!=='none')failures.push(tool+': '+box.id+' outlined ('+menu.outline+') when opened by a finger');
   if(JSON.stringify(menu.items)!==JSON.stringify(menu.options))failures.push(tool+': '+box.id+' menu '+JSON.stringify(menu.items)+' != options '+JSON.stringify(menu.options));
   if(JSON.stringify(menu.selected)!==JSON.stringify([menu.index]))failures.push(tool+': '+box.id+' marks '+menu.selected+' instead of '+menu.index);
   if(!menu.inside)failures.push(tool+': '+box.id+' menu leaves the screen');
   await view.key('Escape');
   if(await view.evaluate("!!document.querySelector('.labtools-menu')"))failures.push(tool+': '+box.id+' menu stays open after Escape');
   menus++;
  }
  await view.close();
 }
 assert.deepEqual(failures,[],failures.join('\n'));
 assert.ok(menus>=40,'only '+menus+' menus pressed: the sweep no longer reaches the tools');
 pass(menus+' menus of 19 tools open as the application\'s, with their options, the focus kept, no outline',menus);

 // ── Menus: a choice is written back, as the system picker wrote it ─────────────
 for(const [tool,select,item,probe,wanted] of [
  ['pumpabs','#pumpabs-instrument-view',1,`[document.querySelector('#pumpabs-instrument-view').value,
    [...document.querySelectorAll('#panel-pumpabs .instrument-quantities [data-action]')].filter(e=>!e.hidden).map(e=>e.dataset.action).filter(a=>a==='pa-Psrc'||a==='pa-inj').length]`,['simple',0]],
  ['coupler','#coupler-instrument-branches',1,`[document.querySelector('#coupler-instrument-branches').value,
    document.querySelector('#coupler-instrument-value-middle-ratio')?.closest('[hidden]')===null]`,['3',true]]]){
  const view=await browser.page('photonics_toolbox.html',tool);
  await view.evaluate(`window.__changes=0;document.querySelector('${select}').addEventListener('change',()=>__changes++);1`);
  await view.tapOn(select);
  await view.tapOn(`.labtools-menu-item[data-index="${item}"]`);
  const state=await view.evaluate(`({probe:${probe},changes:__changes,open:!!document.querySelector('.labtools-menu'),focus:document.activeElement===document.querySelector('${select}')})`);
  await view.close();
  assert.deepEqual(state,{probe:wanted,changes:1,open:false,focus:true},tool+': '+JSON.stringify(state));
  pass(tool+': the choice made in the menu is written to the select, once, and acted on, focus kept');
 }

 // ── Fibre modes: enlarged when touched, V left alone, room under the modes ─────
 {
  const view=await browser.page('photonics_toolbox.html','fibre');
  await view.evaluate(type('fibre',[['fb-a','25'],['fb-na','0.1'],['fb-lam','1064']]));await sleep(300);
  const shown=await view.evaluate("document.querySelectorAll('#panel-fibre [data-action^=lp-mode]').length");
  assert.ok(shown>=10,'fibre: '+shown+' modes drawn at V = 14,8');
  const gap=await view.evaluate(`(()=>{const plot=document.querySelector('#panel-fibre .instrument-plot').getBoundingClientRect();
   // The lowest ink of the modes is the name written under each one.
   const names=[...document.querySelectorAll('#panel-fibre .instrument-plot svg text')].filter(t=>/^(LP|HG)/.test(t.textContent.trim()));
   const low=Math.max(...names.map(e=>e.getBoundingClientRect().bottom));return plot.bottom-low;})()`);
  assert.ok(gap>=6,'fibre: '+gap.toFixed(1)+' px between the names of the lowest modes and the form, 6 wanted');
  pass('fibre: '+shown+' modes, '+gap.toFixed(1)+' px of room under them');
  await view.tapOn('#panel-fibre [data-action^=lp-mode]');
  const viewer=await view.evaluate(`(()=>{const v=document.querySelector('.mode-viewer');if(!v)return null;
   return {dialog:v.getAttribute('role'),title:v.querySelector('.mode-viewer-title')?.textContent,width:v.querySelector('.mode-viewer-picture')?.getBoundingClientRect().width,
    focus:document.activeElement?.id||'',fieldFocused:!!document.activeElement?.closest?.('.instrument-quantities')};})()`);
  assert.ok(viewer,'fibre: a touched mode opens no enlarged view');
  assert.equal(viewer.dialog,'dialog');
  assert.match(viewer.title,/^(LP|HG)/,'fibre: the enlarged view names its mode');
  assert.ok(viewer.width>=0.6*360,'fibre: the mode is drawn '+viewer.width+' px wide, not enlarged');
  assert.ok(!viewer.fieldFocused&&!/fb-v/.test(viewer.focus),'fibre: touching a mode selected '+viewer.focus+' (V must be left alone)');
  await view.key('Escape');
  assert.equal(await view.evaluate("!!document.querySelector('.mode-viewer')"),false,'fibre: Escape leaves the enlarged mode open');
  await view.close();
  pass('fibre: a touched mode opens enlarged ('+viewer.title+', '+Math.round(viewer.width)+' px), V is not selected, Escape closes',5);
 }

 // ── Sections, notes and references, tool by tool ───────────────────────────────
 {
  const failures=[];
  for(const tool of TOOLS){
   const view=await browser.page('photonics_toolbox.html',tool);
   const s=await view.evaluate(`(()=>{const p=document.querySelector('#panel-${tool}');
    const shown=e=>!e.hidden&&getComputedStyle(e).display!=='none';
    const legacy=p.querySelector(':scope > .legacy-details');
    const loose=legacy?[...legacy.children].filter(c=>c.tagName!=='SUMMARY'&&c.id!=='export-help'&&shown(c)&&!c.matches('details.subsection')).map(c=>c.tagName+'.'+c.className):[];
    const order=legacy?[...legacy.querySelectorAll(':scope > details.subsection')].filter(shown).map(d=>d.dataset.subsection):[];
    const notes=[...p.querySelectorAll('p.figure-note:not([role=status]):not(.instrument-default-note)')].filter(n=>!n.closest('.legacy-details')).map(n=>n.textContent.slice(0,60));
    const refs=[...document.querySelectorAll('details.references')].filter(d=>d.closest('.tab-panel')===p);
    const r=refs[0],summary=e=>e?.querySelector(':scope > summary')?.getBoundingClientRect();
    const a=summary(r),b=summary(legacy);
    return {loose,order,notes,refCount:refs.length,refParent:r?r.parentElement===p:null,
     entries:r?r.querySelectorAll('li').length:0,text:r?r.textContent:'',
     uncited:r?[...r.querySelectorAll('li[id]')].filter(li=>!p.querySelector('a[href="#'+li.id+'"]')).length:0,
     aligned:r&&b?Math.abs(a.left-b.left)<=1&&Math.abs(a.width-b.width)<=1:null,
     cites:[...p.querySelectorAll('a[href^="#ref"]')].map(x=>x.getAttribute('href')).filter(h=>!p.querySelector(h)),
     global:!!document.getElementById('references'),
     lens:${tool==='lens'}?/se propage vers la droite/i.test(p.textContent):false};})()`);
   await view.close();
   const order=['reading','formulas','results','remarks','notions'];
   if(s.loose.length)failures.push(tool+': loose content at the level of the sub-sections: '+s.loose.join(', '));
   if(s.order.join()!==s.order.slice().sort((x,y)=>order.indexOf(x)-order.indexOf(y)).join())failures.push(tool+': sub-sections out of order: '+s.order.join(', '));
   if(s.notes.length)failures.push(tool+': comment left outside « Formules et détails »: '+s.notes.join(' | '));
   if(s.lens)failures.push('lens: still says where light goes; the axis arrow says it');
   if(s.refCount>1)failures.push(tool+': '+s.refCount+' reference lists');
   if(CITING.includes(tool)&&!s.refCount)failures.push(tool+': no reference list');
   if(s.refCount&&!s.refParent)failures.push(tool+': references nested below the level of the other sections');
   if(s.refCount&&s.aligned===false)failures.push(tool+': « Références » not aligned on « Formules et détails »');
   // Only what the tool cites: each entry is cited by the tool's own text, or is one of
   // the two at most that import-photonics.py adds for it (TOOL_REFERENCES).
   if(s.uncited>2)failures.push(tool+': '+s.uncited+' of '+s.entries+' references cited nowhere in the tool');
   if(s.cites.length)failures.push(tool+': citations pointing nowhere in the tool: '+s.cites.join(', '));
   if(s.global)failures.push(tool+': the global #references list is back');
   if(tool==='pumpabs'){
    if(!/Ytterbium-doped fiber amplifiers/.test(s.text))failures.push('pumpabs: Paschotta, « Ytterbium-doped fiber amplifiers », missing');
    if(/splice/i.test(s.text))failures.push('pumpabs: Marcuse\'s splices still cited');
   }
  }
  assert.deepEqual(failures,[],failures.join('\n'));
  pass('18 tools: sub-sections only and in order, no comment under a figure, one reference list each at section level, the pump\'s own',18*6);
 }

 // ── Gaussian beam: nothing comments under the list while typing ────────────────
 // 760 px: every field fits, no window (the « intermittent » case); 380 px: the list becomes
 // a scroller of its own under the figure; 300 px: not one field fits under the figure.
 for(const height of [760,380,300]){
  const view=await browser.page('photonics_toolbox.html','gbeam');
  await view.tapOn('#gbeam-instrument-value-gb-w0');
  await view.resize(height);
  const state=await view.evaluate(`(()=>{const p=document.querySelector('#panel-gbeam'),shown=e=>e&&!e.hidden&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden'&&e.textContent.trim();
   const list=p.querySelector('.instrument-quantities'),windowed=!!p.querySelector('.instrument-edit-window');
   return {focus:document.activeElement?.id,note:!!shown(p.querySelector('.instrument-default-note')),
    status:!!shown(p.querySelector(':scope .interactive-schematic > p.figure-note[role=status]')),
    windowed,overscroll:getComputedStyle(list).overscrollBehaviorY};})()`);
  await view.close();
  assert.equal(state.focus,'gbeam-instrument-value-gb-w0');
  assert.equal(state.note,false,'gbeam at '+height+' px: the note on proposed values shows while typing');
  assert.equal(state.status,false,'gbeam at '+height+' px: an informational note shows while typing');
  if(height===380)assert.ok(state.windowed,'gbeam at 380 px: the field list no longer scrolls on its own');
  if(state.windowed)assert.equal(state.overscroll,'contain','gbeam: the field list hands its scroll to the page');
  pass('gbeam at '+height+' px of viewport: no comment under the list while typing'+(state.windowed?', the list scrolls alone':''),state.windowed?3:2);
 }

 // ── Brillouin and Raman thresholds on the page ─────────────────────────────────
 for(const id of ['sbs','srs']){
  let view=await browser.page('photonics_toolbox.html',id);
  await view.evaluate(type(id,[[id+'-mfd','10'],[id+'-L','1000'],[id+'-threshold','1']]));await sleep(300);
  const after=await view.evaluate(`(()=>{const f=k=>document.querySelector('#${id}-instrument-value-${id}-'+k),o=k=>f(k).closest('[data-origin]')?.dataset.origin;
   return {alpha:f('alpha').value,alphaOrigin:o('alpha'),L:f('L').value,LOrigin:o('L')};})()`);
  await view.close();
  assert.equal(after.alpha,'0.2',id+': α was rewritten to '+after.alpha+' instead of the length');
  assert.notEqual(after.alphaOrigin,'calculated',id+': α was computed');
  assert.equal(after.LOrigin,'calculated',id+': the length did not answer ('+after.L+')');
  view=await browser.page('photonics_toolbox.html',id);
  await view.evaluate(type(id,[[id+'-L','1'],[id+'-alpha','3']]));await sleep(300);
  const short=await view.evaluate(`[document.querySelector('#${id}-instrument-value-${id}-leff').value,document.querySelector('#${id}-instrument-status')?.dataset.raw||'']`);
  await view.close();
  assert.ok(short[0],id+': 1 m at 3 dB/km and no L_eff');
  assert.match(short[1],/^L_\{eff\} = L/,id+': the screen does not say why L_eff reads as L: '+short[1]);
  pass(id+': L and the threshold compute the length (α stays '+after.alpha+'), 1 m at 3 dB/km gives L_eff = '+short[0]+' and says why',6);
 }
 console.log('PASS',checks,'checks on the two shipped pages');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>browser.close());
