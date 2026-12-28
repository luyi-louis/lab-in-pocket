// ONE MENU, THE APPLICATION'S — ℓouis's fourth 22 November series, « Harmonisation graphique
// des menus d'options » : « remplacer les fenêtres de sélection natives d'Android / Samsung
// par des menus intégrés au style de l'application, dans tous les outils » (examples: the
// pump's simple / detailed model, the coupler's 2 / 3 outputs). A <select> touched in the
// WebView opens the system picker, in the system's colours and font, over the whole screen.
//
// THE <select> STAYS THE SOURCE OF TRUTH. Every script of both pages reads select.value,
// sets it, rebuilds its options and listens to 'change'; none of that moves. Only the way a
// finger opens it does: selects receive no pointer events (mobile.css), so a touch can never
// reach the system picker, and a listener on the document finds the select under the finger,
// focuses it — exactly as the native tap did, so the edit window, the lit quantity and every
// focus rule keep working — and opens this menu below it (or above it when the keyboard
// leaves no room). Choosing writes select.value and dispatches 'input' and 'change', as the
// picker did. The focus never leaves the select while the menu is open: a finger on an
// option is prevented from taking it, so the instrument's edit window does not close.
// The keyboard opens it with Enter, Space or Alt+↓, and walks it with the arrows. A select
// with a single option is a label (.fixed-unit) and opens nothing. TalkBack activates a
// select through accessibility, not through a touch, and keeps the system picker, which it
// reads well.
const LabtoolsSelectMenu=(()=>{
 let open=null;
 const shown=select=>!select.disabled&&select.options.length>1&&select.getClientRects().length>0&&getComputedStyle(select).visibility!=='hidden';
 // The select under the finger, provided nothing is drawn over it: the element hit is then
 // the select's own container (the select itself takes no pointer events). A mode viewer
 // or a menu over the page hides every select below it.
 function selectAt(x,y){
  const top=document.elementFromPoint(x,y);
  if(!top)return null;
  for(const select of document.querySelectorAll('select')){
   if(!shown(select)||!top.contains(select))continue;
   const box=select.getBoundingClientRect();
   if(x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom)return select;
  }
  return null;
 }
 function choose(select,index){
  const option=select.options[index];
  if(!option||option.disabled)return;
  if(select.selectedIndex!==index){
   select.selectedIndex=index;
   select.dispatchEvent(new Event('input',{bubbles:true}));
   select.dispatchEvent(new Event('change',{bubbles:true}));
  }
 }
 function close(){
  if(!open)return;
  open.menu.remove();open.select.removeAttribute('aria-expanded');
  window.visualViewport?.removeEventListener('resize',open.place);window.removeEventListener('scroll',open.place,true);
  open=null;
 }
 function show(select){
  if(open?.select===select){close();return;}
  close();
  const menu=document.createElement('div');
  menu.className='labtools-menu';menu.setAttribute('role','listbox');
  menu.id='labtools-menu';
  const name=select.getAttribute('aria-label')||select.labels?.[0]?.textContent||'';
  if(name)menu.setAttribute('aria-label',name);
  const items=[];
  [...select.options].forEach((option,index)=>{
   if(option.hidden)return;
   const item=document.createElement('div');
   item.className='labtools-menu-item';item.setAttribute('role','option');item.id='labtools-menu-'+index;
   item.textContent=option.textContent;item.dataset.index=String(index);
   if(option.disabled)item.setAttribute('aria-disabled','true');
   item.setAttribute('aria-selected',String(index===select.selectedIndex));
   items.push(item);menu.append(item);
  });
  // A finger on the menu never takes the focus from the select (see the header).
  for(const type of ['pointerdown','mousedown'])menu.addEventListener(type,event=>event.preventDefault());
  menu.addEventListener('click',event=>{
   const item=event.target.closest('.labtools-menu-item');if(!item||item.getAttribute('aria-disabled'))return;
   choose(select,Number(item.dataset.index));close();
   if(document.activeElement!==select)select.focus({preventScroll:true});
  });
  document.body.append(menu);
  select.setAttribute('aria-expanded','true');select.setAttribute('aria-controls',menu.id);
  const place=()=>{
   const box=select.getBoundingClientRect(),view=window.visualViewport;
   const top=view?view.offsetTop:0,height=view?view.height:window.innerHeight,width=document.documentElement.clientWidth;
   const below=top+height-box.bottom-8,above=box.top-top-8;
   const wanted=menu.scrollHeight;
   const down=below>=Math.min(wanted,180)||below>=above;
   const room=Math.max(88,down?below:above);
   menu.style.maxHeight=room+'px';
   const used=Math.min(wanted,room);
   menu.style.top=(down?box.bottom+2:box.top-2-used)+'px';
   const menuWidth=Math.max(box.width,menu.offsetWidth);
   menu.style.left=Math.max(8,Math.min(box.left,width-8-menuWidth))+'px';
  };
  open={select,menu,items,place,active:items.findIndex(item=>item.getAttribute('aria-selected')==='true')};
  place();
  open.items[open.active]?.scrollIntoView({block:'nearest'});
  window.visualViewport?.addEventListener('resize',place);window.addEventListener('scroll',place,true);
 }
 function move(step){
  if(!open)return;
  const count=open.items.length;
  let next=open.active;
  for(let i=0;i<count;i++){next=(next+step+count)%count;if(!open.items[next].getAttribute('aria-disabled'))break;}
  open.active=next;
  for(const [index,item] of open.items.entries())item.classList.toggle('is-active',index===next);
  open.select.setAttribute('aria-activedescendant',open.items[next].id);
  open.items[next].scrollIntoView({block:'nearest'});
 }
 // The select under the finger is taken when the finger lands, before the press moves the
 // focus: a focus that leaves a field can change the layout under the finger before the
 // click arrives (a note given back its line), and the select is then no longer where the
 // click is.
 let pressed=null;
 document.addEventListener('pointerdown',event=>{pressed={select:selectAt(event.clientX,event.clientY),x:event.clientX,y:event.clientY};},true);
 // Capture: the menu answers before any other click handler of the page sees the touch.
 document.addEventListener('click',event=>{
  if(open&&open.menu.contains(event.target))return;
  const landed=pressed&&Math.hypot(pressed.x-event.clientX,pressed.y-event.clientY)<16?pressed.select:null;pressed=null;
  const select=event.target instanceof Element&&event.target.closest('select')||selectAt(event.clientX,event.clientY)||landed;
  // A click with no position is a keyboard or accessibility activation of the select
  // itself: it keeps its native behaviour.
  if(select&&shown(select)&&(event.clientX||event.clientY)){
   event.preventDefault();event.stopPropagation();
   // Pressed, not tabbed to: no keyboard outline (mobile.css, select[data-pressed]).
   select.dataset.pressed='';
   if(document.activeElement!==select)select.focus({preventScroll:true});
   show(select);return;
  }
  close();
 },true);
 document.addEventListener('keydown',event=>{
  const select=event.target;
  if(!(select instanceof HTMLSelectElement))return;
  delete select.dataset.pressed;
  if(open?.select===select){
   if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();move(event.key==='ArrowDown'?1:-1);return;}
   if(event.key==='Enter'||event.key===' '){event.preventDefault();const item=open.items[open.active];if(item)choose(select,Number(item.dataset.index));close();return;}
   if(event.key==='Escape'||event.key==='Tab'){if(event.key==='Escape')event.preventDefault();close();return;}
  }else if(shown(select)&&(event.key==='Enter'||event.key===' '||(event.altKey&&event.key==='ArrowDown')||event.key==='F4')){
   event.preventDefault();show(select);
  }
 },true);
 document.addEventListener('focusout',event=>{
  if(event.target instanceof HTMLSelectElement)delete event.target.dataset.pressed;
  if(open&&event.target===open.select)close();
 },true);
 return {show,close,get open(){return open;}};
})();
if(typeof module!=='undefined'&&module.exports)module.exports={LabtoolsSelectMenu};
