// Instrument registry: physical objects and their local quantities, independent of the host application.
// The drawing consumes canonical model values; engines own every reported scientific result.
const LabtoolsInstrumentRegistry={
 pumpabs:{kind:'pump',fields:['pa-Psrc','pa-inj','pa-Pp','pa-alpha','pa-L','pa-absorbed','pa-residual','pa-sin','pa-sout','pa-outpower','pa-eta','pa-etal','pa-etas'],views:[['detailed','Modèle détaillé'],['simple','Modèle simple']],note:'Absorption uniforme, sans saturation de la pompe. L’écart des deux traits dans la fibre suit la pompe restante, P(z) = Pp·e^(−αz). Le bloc η convertit la pompe absorbée en gain du signal ΔP = Pout − Pin. Épaisseurs indicatives.'},
 pulsedmg:{kind:'pulse',fields:['pl-ppk','pl-tau','pl-f','pl-E','pl-pavg'],selector:'pl-shape',note:'Train schématique, sans échelle. La durée τ est la largeur à mi-hauteur. L’aire teintée d’une impulsion est son énergie ; le pointillé de puissance moyenne a, sur une période, la même aire que l’impulsion.'},
 linewidth:{kind:'spectrum',fields:['lw-lam0','lw-dnu','lw-dlam','lw-coherence','lw-time'],selector:'lw-shape',note:'Spectre normalisé. Cohérence indicative c/Δν et 1/Δν, indépendante du profil choisi.'},
 dispersion:{kind:'dispersion',fields:['dp-tau0','dp-out','dp-L','dp-beta2','dp-D','dp-lam'],note:'Intensités gaussiennes sans chirp initial. Entrée en pointillés, sortie en trait plein ; aire conservée.'},
 satpower:{kind:'saturation',fields:['sp-lam','sp-sigma','sp-tau','sp-mfd','sp-gamma','sp-result'],note:'Transition et mode schématiques. Γ est fourni, non déduit du dessin. Aucune loi de gain CW ajoutée.'},
 gbeam:{kind:'gaussian',fields:['gb-w0','gb-z','gb-wz','gb-zr','gb-div','gb-lam','gb-mfd','gb-fcol','gb-wout'],views:[['propagation','Propagation'],['collimation','Collimation']],note:'Enveloppe gaussienne paraxiale. Échelles longitudinale et transverse distinctes. Pointillés : asymptotes de divergence θ.'},
 lens:{kind:'lens',fields:['ln-f','ln-s','ln-image'],derived:['ln-magnification'],note:'Distances algébriques : s > 0 pour un objet réel, à gauche de la lentille, s < 0 pour un objet virtuel, du côté de l’image ; s′ > 0 pour une image réelle, à droite. La touche ± change le signe. Les pointillés prolongent les rayons vers un objet ou une image virtuels.'},
 fibre:{kind:'fibre',fields:['fb-a','fb-na','fb-lam','fb-v','fb-mfd','fb-R','fb-N','fb-mfd2','fb-offset','fb-angle'],derived:['bend-loss','splice-loss'],views:[['mode','Mode'],['bend','Courbure'],['splice','Soudure']],note:'Géométrie schématique. Saut d’indice : MFD de Marcuse (domaine et hypothèses dans les détails), modes LP guidés à V, profils précalculés en guidage faible. Gradient d’indice : MFD gaussien 2a·√(2/V), dix premiers modes Hermite-Gauss, estompés quand ils ne sont pas guidés (estimation : groupe m + n guidé si V ≥ 2(m + n + 1)). Courbure et soudure : modèles à saut d’indice.'},
 proptime:{kind:'modal',fields:['pt-L','pt-n','pt-na','pt-t','pt-dt'],note:'Saut d’indice, indice de phase n₁. Le rayon axial arrive au bout de t ; le rayon le plus incliné que l’ouverture guide arrive Δt plus tard : c’est l’étalement. Trajets et écart schématiques.'},
 snell:{kind:'fresnel',fields:['sn-n1','sn-n2','sn-theta','sn-out'],derived:['fresnel-R','fresnel-T'],note:'Coefficients de puissance non polarisée, interface sans absorption. Angles à la normale.'},
 sbs:{kind:'sbs',fields:['sbs-L','sbs-mfd','sbs-alpha','sbs-leff','sbs-threshold'],note:'Seuil Brillouin du modèle historique. Stokes rétrodiffusé ; géométrie schématique.'},
 srs:{kind:'srs',fields:['srs-L','srs-mfd','srs-alpha','srs-leff','srs-threshold'],note:'Seuil Raman du modèle historique. Stokes vers l’avant ; géométrie schématique.'},
 energy:{kind:'energy',fields:['eb-Fin','eb-fout','eb-fsat','eb-gain','eb-eout'],note:'Frantz–Nodvik simple passage avant pertes. Point : fluence actuelle, à faire glisser le long de la courbe. Énergie de sortie après pertes.'},
};
// A caption ends with the symbol its figure writes, so the field below and the quantity on
// the drawing read as one thing. `_{…}` is a subscript and `^{…}` a superscript, rendered
// by labtoolsSymbolNodes; every caption also has a plain form for speech.
const LabtoolsInstrumentCaptions={
 'pa-Psrc':'Pompe source P_{src}','pa-inj':'Perte d’injection IL','pa-Pp':'Pompe injectée P_{p}','pa-alpha':'Absorption α','pa-L':'Longueur L',
 'pa-absorbed':'Pompe absorbée P_{abs}','pa-residual':'Pompe résiduelle P_{rés}','pa-sin':'Signal d’entrée P_{in}','pa-sout':'Signal de sortie P_{out}',
 'pa-outpower':'Gain du signal ΔP','pa-eta':'Rendement η_{abs}','pa-etal':'Rendement η_{inj}','pa-etas':'Rendement η_{src}',
 'pl-ppk':'Crête P_{crête}','pl-tau':'Durée τ','pl-f':'Répétition f','pl-E':'Énergie E','pl-pavg':'Moyenne P_{moy}',
 'lw-lam0':'Centre λ₀','lw-dnu':'Largeur Δν','lw-dlam':'Largeur Δλ','lw-coherence':'Cohérence ℓ_{c}','lw-time':'Cohérence τ_{c}',
 'dp-tau0':'Entrée τ₀','dp-out':'Sortie τ','dp-L':'Longueur L','dp-beta2':'β₂','dp-D':'D','dp-lam':'Centre λ₀',
 'sp-lam':'Transition λ','sp-sigma':'Section σ','sp-tau':'Durée de vie τ','sp-mfd':'MFD','sp-gamma':'Recouvrement Γ','sp-result':'Saturation P_{sat}',
 'gb-w0':'Waist w₀','gb-z':'Position z','gb-wz':'Rayon w(z)','gb-zr':'Rayleigh z_{R}','gb-div':'Divergence θ','gb-lam':'λ','gb-mfd':'MFD fibre','gb-fcol':'Focale f','gb-wout':'Rayon collimaté w',
 'ln-f':'Focale f','ln-s':'Distance objet s','ln-image':'Distance image s′','ln-magnification':'Grandissement γ',
 'fb-a':'Rayon du cœur a','fb-na':'Ouverture NA','fb-lam':'λ','fb-v':'Fréquence V','fb-mfd':'MFD₁','fb-R':'Rayon R','fb-N':'Tours N','fb-mfd2':'MFD₂','fb-offset':'Décalage d','fb-angle':'Inclinaison θ',
 'bend-loss':'Perte de courbure','splice-loss':'Perte de soudure','pt-L':'Longueur L','pt-n':'Indice n₁','pt-na':'Ouverture NA','pt-t':'Transit axial t','pt-dt':'Étalement Δt',
 'sn-n1':'Indice n₁','sn-n2':'Indice n₂','sn-theta':'Incident θ₁','sn-out':'Réfracté θ₂','fresnel-R':'Réflexion R','fresnel-T':'Transmission T',
 'eb-Fin':'Fluence entrée F_{in}','eb-fout':'Fluence sortie F_{out}','eb-fsat':'Saturation F_{sat}','eb-gain':'Gain simple passage G','eb-eout':'Énergie sortie E_{out}',
 'sbs-threshold':'Seuil P_{th}','sbs-L':'Longueur L','sbs-leff':'Longueur effective L_{eff}','sbs-mfd':'MFD','sbs-alpha':'Atténuation α',
 'srs-threshold':'Seuil P_{th}','srs-L':'Longueur L','srs-leff':'Longueur effective L_{eff}','srs-mfd':'MFD','srs-alpha':'Atténuation α',
};
// THE SYMBOL EACH FIGURE WRITES BESIDE ITS QUANTITY — ℓouis's ticket of the second 22
// November series, « généraliser l'annotation directe des schémas », with « Snell et
// Fresnel » as the reference, where n₁, n₂, θ₁, θ₂ and θᵣ are written on the drawing. One
// table, so the English version swaps it whole. Symbols rather than words wherever physics
// has one: they are what a reader of a datasheet already knows, and they barely translate.
const LabtoolsInstrumentSymbols={
 'pa-Psrc':'P_{src}','pa-inj':'IL','pa-Pp':'P_{p}','pa-alpha':'α','pa-L':'L','pa-absorbed':'P_{abs}','pa-residual':'P_{rés}',
 'pa-sin':'P_{in}','pa-sout':'P_{out}','pa-outpower':'ΔP','pa-eta':'η_{abs}','pa-etal':'η_{inj}','pa-etas':'η_{src}',
 'pl-ppk':'P_{crête}','pl-tau':'τ','pl-f':'T = 1/f','pl-E':'E','pl-pavg':'P_{moy}',
 'lw-lam0':'λ₀','lw-dnu':'Δν','lw-dlam':'Δλ',
 'dp-tau0':'τ₀','dp-out':'τ',
 'sp-lam':'λ','sp-sigma':'σ','sp-tau':'τ','sp-mfd':'MFD','sp-gamma':'Γ',
 'gb-w0':'w₀','gb-z':'z','gb-wz':'w(z)','gb-zr':'z_{R}','gb-div':'θ','gb-mfd':'MFD','gb-fcol':'f','gb-wout':'w',
 'ln-f':'f','ln-s':'s','ln-image':'s′','ln-magnification':'γ',
 'fb-a':'a','fb-na':'NA','fb-lam':'λ','fb-v':'V','fb-mfd':'MFD','fb-R':'R','fb-N':'N','fb-mfd2':'MFD₂','fb-offset':'d','fb-angle':'θ',
 'pt-L':'L','pt-n':'n₁','pt-na':'NA','pt-t':'t','pt-dt':'Δt',
 'sn-n1':'n₁','sn-n2':'n₂','sn-theta':'θ₁','sn-out':'θ₂','fresnel-R':'R','fresnel-T':'T',
 'sbs-threshold':'P_{th}','sbs-L':'L','sbs-leff':'L_{eff}','sbs-mfd':'MFD','sbs-alpha':'α',
 'srs-threshold':'P_{th}','srs-L':'L','srs-leff':'L_{eff}','srs-mfd':'MFD','srs-alpha':'α',
 'eb-Fin':'F_{in}','eb-fout':'F_{out}','eb-fsat':'F_{sat}','eb-gain':'G',
};
function labtoolsDiagramGeometry(kind,width,height,v={},options={},domains={}){
 const w=Math.max(1,width),h=Math.max(1,height),g={width:w,height:h,paths:[],marks:[]};
 const n=id=>Number.isFinite(v[id])?v[id]:null,positive=id=>n(id)>0;
 const clamp=(value,lo,hi)=>Math.max(lo,Math.min(hi,value));
 const domain=(id,value,factor=1.5)=>{if(!(value>0))return domains[id]||1;const old=domains[id];if(!(old>0)||value>old||value<old/12)domains[id]=value*factor;return domains[id];};
 const mark=(tag,attrs,text)=>g.marks.push({tag,attrs,text});
 const text=(x,y,value,align='start')=>mark('text',{x,y,'text-anchor':align,class:'instrument-axis-label'},value);
 // INK BY ROLE, NOT BY WHETHER A FINGER CAN LAND THERE — ℓouis's ticket « Cohérence :
 // contraste des éléments interactifs » of the second 22 November series: « mieux
 // différencier visuellement la courbe des éléments interactifs permettant de saisir une
 // valeur », « la largeur à mi-hauteur doit être clairement distinguable de la courbe ».
 // The 0.14.0 rule put every path that carries an action in the accent. A curve carries
 // one too — touching the pulse opens its energy, the spectrum its width — so the curve
 // and its FWHM dimension came out in the SAME ink: ΔE00 = 0 between them
 // (sandbox-disposable/2026-11-22_figure-ink-contrast.py). Three roles now, decided here:
 //   · 'handle' — what ENTERS a value: dimension bars and their tips, points, annotation
 //     labels, the energy tint. Only dimension(), point(), label() and handle() make it,
 //     and line() refuses it, so no object can ever wear it.
 //   · 'object' — the physical thing: a pulse, a beam, a ray, a lens. It may still carry
 //     an action — touching an object opens its quantity, as it always has — but it is
 //     drawn as the object it is.
 //   · 'axis' — references and constructions: axes, walls, extension lines.
 // The two inks were also moved apart: --figure-object and --figure-handle in mobile.css
 // are 35 to 37 ΔE00 apart with 19 to 27 points of lightness between them, where the two
 // theme inks they replace were 27 to 30 apart with 2 to 7 — too close, as ℓouis said.
 // Input and output are still told apart by the STROKE: dashed entering, solid leaving.
 const OBJECT_INKS=new Set(['object','axis']);
 const line=(id,d,color='object',width=2,dashed=false)=>
  g.paths.push({action:id,d,color:OBJECT_INKS.has(color)?color:'object',width,dashed});
 const handle=(id,d,width=1.5,extra={})=>g.paths.push({action:id,d,color:'handle',width,dashed:false,...extra});
 const path=points=>points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(3)+' '+y.toFixed(3)).join(' ');
 const circle=(x,y,r)=>`M${x-r} ${y} a${r} ${r} 0 1 0 ${r*2} 0 a${r} ${r} 0 1 0 ${-r*2} 0`;
 const ellipse=(x,y,rx,ry,color='object',dashed=false,action='')=>line(action,`M${x-rx} ${y} a${rx} ${ry} 0 1 0 ${rx*2} 0 a${rx} ${ry} 0 1 0 ${-rx*2} 0`,color,1.5,dashed);
 const head=(x,y,dx,dy,size=6)=>{const l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l;
  return ` M${x-ux*size-uy*size*.6} ${y-uy*size+ux*size*.6} L${x} ${y} L${x-ux*size+uy*size*.6} ${y-uy*size-ux*size*.6}`;};
 // A DISCREET DOT, EXACTLY ON THE THING IT MEASURES — ℓouis's ticket of 22 November.
 // Marked `point` so labtoolsNearestFigureActions gives it the touch over the curve it
 // rests on, and filled, so it reads as a handle at a glance.
 const POINT_RADIUS=3.5;
 const point=(id,x,y,r=POINT_RADIUS)=>handle(id,circle(x,y,r),1.5,{point:true});
 // A dimension is ONE quantity drawn as two paths: the bar, which carries the action, and
 // the two end ticks, which carry none so that highlighting the bar does not light them as
 // a separate choice. Both wear the handle ink; the ticks say whose they are with `tip`.
 const dimension=(id,x1,y1,x2,y2)=>{
  handle(id,`M${x1} ${y1} L${x2} ${y2}`);
  const dx=x2-x1,dy=y2-y1,scale=5/Math.max(1,Math.hypot(dx,dy));
  handle('',`M${x1-dy*scale} ${y1+dx*scale} L${x1+dy*scale} ${y1-dx*scale} M${x2-dy*scale} ${y2+dx*scale} L${x2+dy*scale} ${y2-dx*scale}`,1.5,{tip:id||true});
 };
 // An angle drawn where it is measured, from one direction to the other, in screen
 // radians (y down). Same role as a dimension.
 const arc=(id,cx,cy,r,from,to)=>{
  if(!(Math.abs(to-from)>1e-3))return;
  handle(id,`M${cx+r*Math.cos(from)} ${cy+r*Math.sin(from)} A${r} ${r} 0 0 ${to>from?1:0} ${cx+r*Math.cos(to)} ${cy+r*Math.sin(to)}`);
 };
 // The symbol of a quantity, written where the quantity is drawn, in the handle ink. It is
 // a touch target of its own (interactive-figure.js measures its box), so a quantity with
 // no geometry — ΔP, Δλ, σ — is still reached on the drawing. An empty id writes the
 // symbol without a target, for a label that sits inside an area which already has one.
 const label=(id,x,y,anchor='middle',symbol=LabtoolsInstrumentSymbols[id])=>{
  if(symbol)g.marks.push({tag:'text',attrs:{x,y,'text-anchor':anchor,class:'instrument-annotation'},text:symbol,action:id||''});
 };
 // Captions and extrema occupy separate lines outside the plotting rectangle.
 const axes=(yLabel,xLabel)=>{
  const a={left:w*.10,right:w*.94,top:h*.24,bottom:h*.67};
  line('',`M${a.left} ${a.top} V${a.bottom} H${a.right}`,'axis',1);
  text(8,h*.12,yLabel);
  text(a.right,h*.95,xLabel,'end');
  return a;
 };
 // Graduations: labtoolsTickText, not the field renderer. Its lower exponential
 // threshold keeps 4e+5 from becoming 400000 in a 336 px plot.
 const xTicks=(a,min,max)=>{text(a.left,h*.80,labtoolsTickText(min));text(a.right,h*.80,labtoolsTickText(max),'end');};
 const empty=(message='Saisir les grandeurs')=>text(w*.5,h*.66,message,'middle');
 const rayEnd=(x,y,dx,dy)=>{const tx=Math.abs(dx)<1e-15?Infinity:(dx>0?w-12-x:12-x)/dx,ty=Math.abs(dy)<1e-15?Infinity:(dy>0?h-12-y:12-y)/dy,t=Math.max(0,Math.min(tx,ty));return [x+dx*t,y+dy*t];};
 const bell=(centre,base,height,halfWidth)=>{const pts=[];for(let i=-36;i<=36;i++){const t=i/12;pts.push([centre+halfWidth*t,base-height*Math.exp(-Math.LN2*t*t)]);}return path(pts);};
 if(kind==='pump'){
  // THE PUMP AND THE SIGNAL ARE TWO PATHS, NAMED WHERE THEY ARE — ℓouis's ticket of the
  // second 22 November series: « identifier clairement sur le schéma le signal d'entrée
  // et la pompe incidente », « annoter les traits représentant le profil d'absorption »,
  // and « ajouter un bloc de saisie de l'efficacité de conversion ». Read left to right:
  // the source pump, the injection optic and its loss, the launched pump into the fibre,
  // its absorption profile, the residual pump out; below, the absorbed pump goes down
  // into the conversion block η, which adds ΔP to the signal running from P_in to P_out.
  // TWO MODELS, CHOSEN ABOVE THE SCHEMATIC — ℓouis's third 22 November series: « choisir
  // depuis le schéma entre un modèle simple (puissance de pompe uniquement) et un modèle
  // détaillé (pompe source, perte d'insertion, pompe injectée) ». The simple one starts at
  // the launched pump: no source, no injection optic.
  const detailed=options.view!=='simple';
  const y=h*.32,x1=w*.30,x2=w*.70,injection=w*.15,signal=h*.66;
  // ONE efficiency in the block, the one chosen: « simplifier le bloc des trois rendements ».
  const block={left:w*.44,right:w*.70,top:h*.52,bottom:h*.76},absorbedX=(block.left+block.right)/2;
  const launched=positive('pa-Pp')?n('pa-Pp'):null;
  const remaining=launched&&n('pa-residual')!==null?clamp(n('pa-residual')/launched,0,1):null;
  const coupled=detailed&&n('pa-inj')!==null?10**(-Math.max(0,n('pa-inj'))/10):1;
  if(detailed){
   line('pa-Psrc',`M12 ${y} H${injection-7}`,'object',4.5);
   line('pa-inj',`M${injection} ${y-12} Q${injection-7} ${y} ${injection} ${y+12} Q${injection+7} ${y} ${injection} ${y-12}`,'object',1.5);
  }
  const launchFrom=detailed?injection+7:12;
  line('pa-Pp',`M${launchFrom} ${y} H${x1}`,'object',1.5+3*coupled);
  line('pa-L',`M${x1} ${y-13} H${x2} M${x1} ${y+13} H${x2}`,'axis',1);
  // The two traces inside the fibre ARE the pump left at each point: their gap goes from
  // P_p at the entrance to P_rés at the exit, exponentially, at the rate α.
  const points=[];for(let i=0;i<=48;i++){const t=i/48,ratio=remaining===null?Math.exp(-1.2*t):Math.exp(Math.log(Math.max(1e-12,remaining))*t);points.push([x1+(x2-x1)*t,y-9*ratio]);}
  line('pa-alpha',path(points));line('pa-alpha',path(points.map(([x,yy])=>[x,2*y-yy])));
  line('pa-residual',`M${x2} ${y} H${w-12}`+head(w-12,y,1,0),'object',1.5+3*coupled*(remaining??.3));
  line('pa-absorbed',`M${absorbedX} ${y+15} V${block.top-2}`+head(absorbedX,block.top-2,0,1),'object',2);
  // The conversion block carries the ONE efficiency chosen (abs, inj or src, chosen by a
  // touch beside its field), written in it; a touch inside opens it.
  const box=`M${block.left} ${block.top} H${block.right} V${block.bottom} H${block.left} Z`;
  const efficiency=['pa-eta','pa-etal',...(detailed?['pa-etas']:[])].includes(options.efficiency)?options.efficiency:'pa-eta';
  g.paths.push({action:efficiency,d:box,color:'object',width:1.5,dashed:false,area:true});
  label(efficiency,absorbedX,(block.top+block.bottom)/2+5);
  line('pa-sin',`M12 ${signal} H${block.left-2}`+head(block.left-2,signal,1,0),'object',2);
  line('pa-sout',`M${block.right} ${signal} H${w-12}`+head(w-12,signal,1,0),'object',3.5);
  dimension('pa-L',x1,h*.13,x2,h*.13);
  label('pa-L',(x1+x2)/2,h*.13-6);
  if(detailed){label('pa-Psrc',(12+injection-7)/2,y-10);label('pa-inj',injection,y+28);}
  label('pa-Pp',(launchFrom+x1)/2,y-10);
  label('pa-alpha',(x1+x2)/2,y-18);
  text(x1,y+29,'P(z) ∝ e^{−αz}');
  label('pa-residual',(x2+w-12)/2,y-10);
  label('pa-absorbed',absorbedX+7,(y+15+block.top)/2+4,'start');
  label('pa-sin',(12+block.left)/2,signal-9);
  label('pa-sout',(block.right+w-12)/2,signal-9);
  label('pa-outpower',absorbedX,block.bottom+16);
 }else if(kind==='pulse'){
  const a=axes('Puissance','Temps'),width=a.right-a.left,amplitude=a.bottom-a.top;
  const first=a.left+width*.25,second=a.left+width*.75,half=width*.055,peakY=a.bottom-.84*amplitude;
  // THE INTERIOR IS THE ENERGY, NOT THE PROFILE: the profile is a field of the toolbar.
  for(const centre of [first,second]){
   let points;
   if(options.shape==='rect'){
    points=[[centre-half,a.bottom],[centre-half,peakY],[centre+half,peakY],[centre+half,a.bottom]];
   }else{
    points=[];
    for(let i=-48;i<=48;i++){
     const t=i/12;
     points.push([centre+half*t,a.bottom-(a.bottom-peakY)*Math.exp(-Math.LN2*t*t)]);
    }
   }
   const d=path(points);
   g.paths.push({action:'pl-E',d,color:'object',width:2,area:true});
   if(centre===first&&n('pl-E')!==null&&n('pl-E')>=0)
    mark('path',{d:d+' Z',class:'instrument-pulse-energy'});
  }
  const mid=(peakY+a.bottom)/2;
  dimension('pl-tau',first-half,mid,first+half,mid);
  label('pl-tau',first-half-6,mid+4,'end');
  dimension('pl-f',first,h*.76,second,h*.76);
  label('pl-f',(first+second)/2,h*.88);
  point('pl-ppk',first,peakY);
  label('pl-ppk',first,peakY-9);
  // AVERAGE POWER, ALWAYS DRAWN, AT THE HEIGHT THAT MAKES IT TRUE OF THIS DRAWING — ℓouis,
  // second 22 November series: « ajouter sur le schéma le trait pointillé représentant la
  // puissance moyenne ». It was drawn only when peak and average were both known, at
  // their real ratio: P_moy / P_crête is the duty cycle, about 10⁻³ for 1 ns at 1 MHz, so
  // the line lay on the time axis, invisible — which is what he saw. The train is drawn
  // without scale anyway (its note says so), so the line now sits where the average of
  // THE DRAWN TRAIN is: over one period, the rectangle under it has the area of the drawn
  // pulse. That is the definition of an average power, shown, and never a measurement
  // nobody gave.
  const area=options.shape==='rect'?2*half:2*half*Math.sqrt(Math.PI/(4*Math.LN2));
  const level=a.bottom-(a.bottom-peakY)*area/(second-first);
  handle('pl-pavg',`M${a.left} ${level} H${a.right}`,1.5,{dashed:true});
  label('pl-pavg',a.right,level-5,'end');
  // E at the foot of the tinted pulse, UNDER the average line: higher, it sat on that
  // line and within half a finger of the FWHM bar, and took the touch from both.
  label('pl-E',first,a.bottom-4);
 }else if(kind==='spectrum'){
  const scale=options.frequencyUnit||{label:'GHz',factor:1e9};
  const a=axes('S(ν) / Smax',`ν − ν₀ · ${scale.label}`),nu=n('lw-dnu'),cx=(a.left+a.right)/2;
  if(nu>0){
   const span=domain('frequency',nu,3),pts=[];
   for(let i=0;i<=180;i++){
    const u=(i/90-1)*span/nu;
    const intensity=options.shape==='gauss'?Math.exp(-4*Math.LN2*u*u):1/(1+4*u*u);
    pts.push([a.left+(a.right-a.left)*i/180,a.bottom-(a.bottom-a.top)*intensity]);
   }
   line('lw-dnu',path(pts));
   const half=(a.right-a.left)*nu/(4*span),y=(a.top+a.bottom)/2;
   dimension('lw-dnu',cx-half,y,cx+half,y);
   label('lw-dnu',cx-half-6,y+4,'end');
   label('lw-dlam',cx+half+6,y+4,'start');
   xTicks(a,-span/scale.factor,span/scale.factor);
  }else empty();
  point('lw-lam0',cx,a.bottom);
  label('lw-lam0',cx,a.bottom+15);
  text(a.left-4,a.top+3,'1','end');text(a.left-4,a.bottom,'0','end');
 }else if(kind==='dispersion'){
  const scale=options.durationUnit||{label:'ps',factor:1e-12};
  const a=axes('I(t) / I₀,max',`t · ${scale.label}`),input=n('dp-tau0'),output=n('dp-out'),cx=(a.left+a.right)/2;
  if(input>0){
   const profiles=[['dp-tau0',input,1,true]];
   const valid=LipEngine.dispersionProfileValid(v);
   const widest=valid?Math.max(input,output):input;
   if(valid)profiles.push(['dp-out',widest,input/widest,false]);
   const span=Math.min(Number.MAX_VALUE,domain('duration',widest,2));
   for(const [id,tau,amplitude,dashed] of profiles){
    const pts=[];
    for(let i=0;i<=180;i++){
     const t=(i/90-1)*span;
     pts.push([a.left+(a.right-a.left)*i/180,a.bottom-(a.bottom-a.top)*amplitude*Math.exp(-4*Math.LN2*(t/tau)**2)]);
    }
    line(id,path(pts),'object',2,dashed);
   }
   // Each width where it is measured: at half of ITS maximum, so the spread pulse, lower,
   // has its bar lower too. τ₀ is written on the left, τ on the right.
   for(const [id,tau,amplitude] of profiles){
    const halfWidth=(a.right-a.left)*tau/(4*span),y=a.bottom-(a.bottom-a.top)*amplitude/2;
    dimension(id,cx-halfWidth,y,cx+halfWidth,y);
    if(id==='dp-tau0')label(id,cx-halfWidth-6,y+4,'end');else label(id,cx+halfWidth+6,y+4,'start');
   }
   xTicks(a,-span/scale.factor,span/scale.factor);
  }else empty();
  text(a.left-4,a.top+3,'1','end');text(a.left-4,a.bottom,'0','end');
 }else if(kind==='saturation'){
  const upper=h*.28,lower=h*.64,left=12,right=w*.54,cx=w*.79,cy=h*.47,middle=(upper+lower)/2;
  line('',`M${left} ${upper} H${right} M${left} ${lower} H${right}`);text(left,upper-7,'N₂');text(left,lower+18,'N₁');
  const gap=lower-upper,wave=[];for(let i=0;i<=70;i++){const t=i/70;wave.push([w*.24+5*Math.sin(t*Math.PI*2*(positive('sp-lam')?clamp(domain('wavelength',n('sp-lam'))/n('sp-lam')*1.5,1,7):2)),lower-gap*t]);}line('sp-lam',path(wave));
  line('sp-tau',`M${w*.44} ${upper} V${lower-8} m-5 -7 l5 7 l5 -7`);
  const mfd=n('sp-mfd'),r=mfd>0?clamp(w*.18*mfd/domain('mode',mfd,1.4),8,w*.18):w*.13;
  ellipse(cx,cy,w*.18,w*.18,'axis',true);ellipse(cx,cy,r,r);
  if(n('sp-gamma')!==null)mark('circle',{cx,cy,r,class:'instrument-mode-fill',opacity:clamp(n('sp-gamma'),0,1)});
  dimension('sp-mfd',cx-r,cy+w*.2,cx+r,cy+w*.2);
  label('sp-lam',w*.24+11,middle+4,'start');
  label('sp-sigma',w*.24-11,middle+4,'end');
  label('sp-tau',w*.44+9,middle+4,'start');
  label('sp-gamma',cx,cy+5);
  label('sp-mfd',cx,cy+w*.2+17);
 }else if(kind==='gaussian'){
  if(options.view==='collimation'){
   const y=h*.48,focal=n('gb-fcol'),lens=focal>0?w*.12+w*.7*focal/domain('collimator-focus',focal,1.8):w*.46,out=n('gb-wout'),radius=out>0?clamp(h*.21*out/domain('collimated',out),9,h*.23):h*.13;
   const tip=w*.12,edge=w*.88;
   line('',`M12 ${y} H${w-12}`,'axis',1,true);line('gb-fcol',`M${lens} ${h*.22} V${h*.74}`);
   line('gb-wout',`M${tip} ${y} L${lens} ${y-radius} H${w-12} M${tip} ${y} L${lens} ${y+radius} H${w-12}`);
   point('gb-mfd',tip,y);label('gb-mfd',tip,y-11);
   dimension('gb-fcol',tip,h*.81,lens,h*.81);label('gb-fcol',(tip+lens)/2,h*.81-6);
   dimension('gb-wout',edge,y,edge,y-radius);label('gb-wout',edge+6,y-radius/2+4,'start');
  }else{
   // The axes speak the units of the fields: z in the unit chosen for the position, r in
   // that of the waist. Written 'z · m' whatever the field said, a beam of a few µm was
   // graduated ±4e-6 (third 22 November series).
   const zUnit=options.distanceUnit||{label:'m',factor:1},rUnit=options.radiusUnit||{label:'µm',factor:1};
   const a=axes('r · '+rUnit.label,'z · '+zUnit.label),waist=n('gb-w0'),zr=n('gb-zr'),z=n('gb-z');
   const cx=(a.left+a.right)/2,cy=(a.top+a.bottom)/2;
   line('',`M${a.left} ${cy} H${a.right}`,'axis',1,true);
   if(waist>0&&zr>0){
    const span=domain('distance',Math.max(z||0,zr),1.5);
    const peak=waist*Math.hypot(1,span/zr);
    const xmax=(a.right-a.left)/2,ymax=(a.bottom-a.top)/2;
    const radiusScale=domain('radius',peak,1.12);
    if(Number.isFinite(peak)&&Number.isFinite(radiusScale)){
     const px=radius=>radius/radiusScale*ymax;
     for(const sign of [-1,1]){
      const pts=[];
      for(let i=-80;i<=80;i++){
       const t=i/80;
       pts.push([cx+xmax*t,cy-sign*px(waist*Math.hypot(1,t*span/zr))]);
      }
      line('gb-w0',path(pts));
     }
     // The divergence is the angle of the far-field asymptotes, r = w₀·z/z_R: drawn dashed
     // through the waist, and its angle marked where it opens.
     const edgeRadius=px(waist*span/zr);
     line('gb-div',`M${cx-xmax} ${cy-edgeRadius} L${cx+xmax} ${cy+edgeRadius} M${cx-xmax} ${cy+edgeRadius} L${cx+xmax} ${cy-edgeRadius}`,'axis',1,true);
     const opening=Math.atan2(edgeRadius,xmax);
     arc('gb-div',cx,cy,30,-opening,0);
     label('gb-div',cx+40*Math.cos(opening/2),cy-40*Math.sin(opening/2)+4,'start');
     dimension('gb-w0',cx,cy,cx,cy-px(waist));
     label('gb-w0',cx-6,cy-px(waist)/2+4,'end');
     // The Rayleigh range, where the radius has grown by √2: a point on the envelope.
     const rayleighX=cx+xmax*zr/span,rayleighY=cy-px(waist*Math.SQRT2);
     point('gb-zr',rayleighX,rayleighY);
     label('gb-zr',rayleighX,rayleighY-9);
     // THE DISTANCE ALONG z, BELOW THE BEAM AND NOT ACROSS IT — ℓouis's ticket of the second
     // 22 November series: « corriger la superposition entre le trait représentant la
     // distance du waist w₀ à la position z et les branches de l'hyperbole ». The bar sat
     // at half the transverse scale under the axis, where the lower branch passes as soon
     // as the beam has grown by half: it now runs under the plotting rectangle, which the
     // envelope never leaves, joined to the two positions by dashed extension lines, as a
     // dimension is drawn on any engineering plan.
     if(z!==null&&n('gb-wz')>0){
      const at=cx+xmax*z/span,below=a.bottom+9;
      dimension('gb-wz',at,cy,at,cy-px(n('gb-wz')));
      label('gb-wz',at+6,cy-px(n('gb-wz'))/2+4,'start');
      line('',`M${cx} ${cy} V${below+5} M${at} ${cy} V${below+5}`,'axis',1,true);
      dimension('gb-z',cx,below,at,below);
      label('gb-z',(cx+at)/2,below+15);
      point('gb-z',at,cy);
     }
     text(a.left,a.top-4,labtoolsTickText(radiusScale/rUnit.factor));
     xTicks(a,-span/zUnit.factor,span/zUnit.factor);
    }
   }else empty();
  }
 }else if(kind==='lens'){
  const cx=w/2,cy=h*.51,f=n('ln-f'),s=n('ln-s'),image=n('ln-image');
  line('',`M12 ${cy} H${w-12}`,'axis',1,true);
  // The light goes left to right, shown on the optical axis rather than written under the
  // figure (fourth 22 November series, « Tous les outils » : « remplacer le texte […] par
  // une flèche sur l'axe optique »).
  line('',head(w-12,cy,1,0,7).trim(),'axis',1.5);
  line('ln-f',f<0?`M${cx-8} ${h*.20} Q${cx+6} ${cy} ${cx-8} ${h*.82} M${cx+8} ${h*.20} Q${cx-6} ${cy} ${cx+8} ${h*.82}`:`M${cx} ${h*.20} Q${cx-20} ${cy} ${cx} ${h*.82} Q${cx+20} ${cy} ${cx} ${h*.20}`);
  const atFocus=LipEngine.lensAtFocus(f,s,image);
  // THE TWO FOCAL PLANES, ALWAYS, AS SOON AS f IS KNOWN — ℓouis's ticket of 22 November.
  // F and F′ are written in the handle ink: they are the focal length, and touch opens it.
  const drawn=f&&s&&(image||atFocus);
  const objectExtent=drawn?Math.max(Math.abs(s),Math.abs(image||0)):0;
  const span=(drawn?Math.max(objectExtent,Math.abs(f)):Math.abs(f)*2)||1;
  if(f){
   for(const side of [-1,1]){
    const planeX=cx+side*w*.43*(Math.abs(f)/span);
    line('ln-f',`M${planeX} ${h*.14} V${h*.88}`,'object',1,true);
    label('ln-f',planeX,h*.11,'middle',side*Math.sign(f)>0?'F′':'F');
   }
   label('ln-f',cx+12,h*.21,'start');
  }
  if(drawn){
   const extent=objectExtent;
   const objectX=cx-w*.43*(s/span);
   const objectHeight=h*.22*(Math.abs(s)/extent);
   const objectY=cy-objectHeight;
   const focusX=cx+w*.43*(f/span);
   point('ln-f',focusX,cy);
   line('ln-s',`M${objectX} ${cy} V${objectY} m-4 6 l4 -6 l4 6`,'object',2,s<0);
   const dx=w*.43*(extent/span),dy=h*.22*Math.sign(s);
   const incoming=s>0?objectX:12;
   line('',path([[incoming,objectY],[cx,objectY]]),'axis');
   line('',path([s>0?[objectX,objectY]:rayEnd(cx,cy,-dx,-dy),[cx,cy]]),'axis');
   if(s<0)line('',`M${cx} ${objectY} H${objectX} M${cx} ${cy} L${objectX} ${objectY}`,'axis',1,true);
   line('',path([[cx,cy],rayEnd(cx,cy,dx,dy)]));
   const focalDx=w*.43*(Math.abs(f)/span),focalDy=objectHeight*Math.sign(f);
   const scale=Math.max(focalDx,Math.abs(focalDy));
   const direction=atFocus||!scale?[dx,dy]:[focalDx/scale,focalDy/scale];
   line('',path([[cx,objectY],rayEnd(cx,objectY,...direction)]));
   // The two distances, each on its own row under the axis so that a virtual object and
   // its image, on the same side of the lens, never share a bar.
   dimension('ln-s',objectX,h*.905,cx,h*.905);
   label('ln-s',(objectX+cx)/2,h*.905-5);
   if(!atFocus){
    const imageOffset=w*.43*(image/span),imageHeight=h*.22*(image/extent)*Math.sign(s);
    const imageX=cx+imageOffset,imageY=cy+imageHeight;
    line('ln-image',`M${imageX} ${cy} V${imageY}`,'object',2,image<0);
    if(image<0)line('',`M${cx} ${objectY} L${imageX} ${imageY} M${cx} ${cy} L${imageX} ${imageY}`,'object',1,true);
    dimension('ln-image',cx,h*.965,imageX,h*.965);
    label('ln-image',(cx+imageX)/2,h*.965-5);
    label('ln-magnification',imageX+(imageX>=cx?7:-7),imageY+(imageY<cy?-4:12),imageX>=cx?'start':'end');
   }
  }
 }else if(kind==='fibre'){
  const view=options.view||'mode';
  if(view==='bend'){
   const radius=n('fb-R'),r=radius>0?clamp(Math.min(w*.3,h*.3)*radius/domain('bend-radius',radius,1.25),20,Math.min(w*.3,h*.3)):Math.min(w*.24,h*.24),cx=w*.48,cy=h*.49;
   const turns=n('fb-N')??1;for(let i=0;i<Math.min(6,Math.ceil(Math.max(0,turns)));i++)ellipse(cx+i*3,cy,r,r,'object',false,'fb-R');
   ellipse(cx,cy,r+5,r+5,'axis',false,'fb-R');line('',`M${cx} ${cy-r} H${w-12} M${cx} ${cy+r} H${w-12}`);dimension('fb-R',cx,cy,cx+r,cy);line('',`M${cx+2} ${cy+r} q${r} 15 ${r+20} 40`,'object',1,true);
   label('fb-R',cx+r/2,cy-6);
   label('fb-N',cx-r-8,cy-r+10,'end');
  }else if(view==='splice'){
   const y=h*.48,x=w*.49,m1=n('fb-mfd'),m2=n('splice-mfd2')??n('fb-mfd2'),scale=domain('splice-mode',Math.max(m1||0,m2||0),1.5),r1=m1>0?clamp(h*.25*m1/scale,8,h*.25):h*.12,r2=m2>0?clamp(h*.25*m2/scale,8,h*.25):h*.12,offset=n('fb-offset')||0,shift=clamp(h*.25*offset/scale,0,h*.16),angle=clamp(n('fb-angle')||0,0,30)*Math.PI/180,run=w-12-(x+6),dy=Math.tan(angle)*run;
   line('fb-mfd',`M12 ${y-r1} H${x-6} M12 ${y+r1} H${x-6}`);line('fb-mfd2',`M${x+6} ${y-shift-r2} L${w-12} ${y-shift-r2-dy} M${x+6} ${y-shift+r2} L${w-12} ${y-shift+r2-dy}`);
   dimension('fb-offset',x,y,x,y-shift);line('fb-angle',`M${x+6} ${y-shift} H${w-12}`,'axis',1,true);
   const first=w*.2;dimension('fb-mfd',first,y-r1,first,y+r1);label('fb-mfd',first-6,y+4,'end','MFD₁');
   const second=w*.8,drop=dy*(second-x-6)/run;dimension('fb-mfd2',second,y-shift-r2-drop,second,y-shift+r2-drop);label('fb-mfd2',second+6,y-shift-drop+4,'start');
   label('fb-offset',x-6,y-shift/2+4,'end');
   arc('fb-angle',x+6,y-shift,run*.45,-angle,0);label('fb-angle',x+6+run*.45+6,y-shift-run*.45*Math.sin(angle/2)+4,'start');
  }else{
   // The cross-section and the acceptance cone keep the upper part of the plot; the
   // modes take TWO rows of five below, beside V — ten modes, no longer four or five (third
   // 22 November series, « étendre la visualisation de 5 à 10 modes »).
   const graded=options.profile==='graded';
   const cx=w*.36,cy=h*.25,core=n('fb-a'),mfd=n('fb-mfd'),span=domain('fiber-size',Math.max((core||0)*2,mfd||0),1.6),outer=Math.min(w*.2,h*.17),r=core>0?clamp(outer*1.3*core/span,8,outer*.8):outer*.4,m=mfd>0?clamp(outer*1.3*mfd/(2*span),8,outer*.95):r*1.4;
   ellipse(cx,cy,outer,outer,'axis');ellipse(cx,cy,r,r);ellipse(cx,cy,m,m,'object',true);
   dimension('fb-a',cx,cy,cx+r,cy);label('fb-a',cx+r/2,cy-6);
   dimension('fb-mfd',cx-m,cy+m+7,cx+m,cy+m+7);label('fb-mfd',cx+m+6,cy+m+11,'start');
   const na=n('fb-na'),angle=na!==null?Math.asin(clamp(na,0,1)):.2,coneX=w*.66,length=w*.28;
   const end=sign=>{const [x,y]=rayEnd(coneX,cy,Math.cos(angle),sign*Math.sin(angle));const t=Math.min(1,length/Math.max(1e-9,Math.hypot(x-coneX,y-cy)));return [coneX+(x-coneX)*t,cy+(y-cy)*t];};
   line('fb-na',path([[coneX,cy],end(-1)])+' '+path([[coneX,cy],end(1)]));
   arc('fb-na',coneX,cy,26,-angle,0);label('fb-na',coneX+34*Math.cos(angle/2),cy-34*Math.sin(angle/2)-4,'start');
   const wave=[];for(let i=0;i<=40;i++){const t=i/40;wave.push([coneX+length*(.45+.5*t),cy+3.5*Math.sin(t*Math.PI*6)]);}
   line('fb-lam',path(wave),'object',1.5);label('fb-lam',coneX+length*.7,cy+18);
   // THE GUIDED MODES AT THIS V — ℓouis's ticket of the second 22 November series: « en
   // fonction de la fréquence normalisée, afficher de petites illustrations des premiers
   // modes LP », « précalculés une seule fois lors du développement ». The intensity maps
   // come from android/tools/photonics/generate-lp-modes.py (exact weak-guidance
   // eigenvalues, cos(lφ) orientation) and are recoloured here by a mask, so one image
   // serves both themes. Each slot shows the core circle the map was computed against.
   // Graded index: the ten Hermite–Gauss modes always, those not guided at this V faded
   // (« afficher les 10 premiers modes Hermite-Gauss »); step index: the LP modes guided at
   // this V, ten at most — « 10 modes LP (et non 5) » —, the count of the others written
   // « +n » in the left column, under V, so it never takes the place of a tenth mode. Each
   // slot of an LP mode shows the core circle its map was computed against; a HG map is
   // drawn in units of its beam radius, without one.
   const modes=graded?(options.hgModes||[]):(options.lpModes||[]),columns=5,start=36,gap=6;
   const size=Math.min(40,(w-start-12)/columns-gap),pitch=size+gap,rowPitch=size+17;
   // Ten pixels clear of the fields below (fourth 22 November series, « Modes de fibres » :
   // « un peu plus d'espace entre les modes et le formulaire »).
   const firstRow=h-2*rowPitch-8;
   label('fb-v',14,firstRow+size/2+5,'start');
   const shown=modes.slice(0,2*columns);
   shown.forEach((mode,index)=>{
    const x=start+(index%columns)*pitch,row=firstRow+Math.floor(index/columns)*rowPitch;
    const id=(graded?'hg-mode-'+mode.m+'-'+mode.n:'lp-mode-'+mode.l+'-'+mode.m);
    g.marks.push({tag:'mask',attrs:{id,maskUnits:'userSpaceOnUse',x,y:row,width:size,height:size},children:[{tag:'image',attrs:{href:mode.image,x,y:row,width:size,height:size,preserveAspectRatio:'none'}}]});
    mark('rect',{x,y:row,width:size,height:size,mask:`url(#${id})`,class:'instrument-lp-mode'+(mode.guided===false?' instrument-mode-unguided':'')});
    if(!graded)line('',circle(x+size/2,row+size/2,size/3.6),'axis',.75);
    // A mode is an illustration: touching it opens it enlarged (labtoolsShowMode), and no
    // longer selects V (fourth 22 November series, « Modes de fibres »).
    g.paths.push({action:id,d:`M${x} ${row} H${x+size} V${row+size} H${x} Z`,color:'axis',width:1,dashed:false,area:true,hidden:true});
    text(x+size/2,row+size+12,mode.label,'middle');
   });
   const rest=modes.length-shown.length;
   if(!graded&&(rest>0||options.lpBeyond)){
    text(start/2,firstRow+rowPitch+size/2+5,'+'+rest+(options.lpBeyond?'…':''),'middle');
   }
  }
 }else if(kind==='modal'){
  // WHAT THE TOOL SHOWS, IN THE ORDER IT HAPPENS — ℓouis, 22 November: « temps axial » and
  // « étalement Δt » did not read. So the figure now tells it: the axial ray crosses the
  // fibre and arrives first, at t; the steepest ray the aperture still guides zigzags and
  // arrives later; the two arrivals, side by side on a time axis, are separated by Δt —
  // the spread, never a delay of its own.
  const left=12,right=w*.62,top=h*.27,bottom=h*.57,cy=(top+bottom)/2,n1=n('pt-n'),na=n('pt-na');
  line('pt-n',`M${left} ${top} H${right} M${left} ${bottom} H${right}`,'axis');
  line('pt-t',`M${left} ${cy} H${right}`,'object',1.5);
  let opening=0;
  if(n1>0&&na!==null&&na>=0&&na<n1){const slope=Math.tan(Math.asin(na/n1))*4,pts=[[left,cy]];opening=Math.atan(slope);let x=left,y=cy,sign=-1;for(let i=0;i<60&&x<right;i++){const nextY=sign<0?top:bottom,step=slope>0?Math.abs(nextY-y)/slope:Infinity;if(x+step>=right){pts.push([right,y+sign*(right-x)*slope]);break;}x+=step;y=nextY;pts.push([x,y]);sign*=-1;}line('pt-na',path(pts));}
  arc('pt-na',left,cy,26,-opening,0);
  label('pt-na',left+34*Math.cos(opening/2),cy-34*Math.sin(opening/2)-3,'start');
  label('pt-n',right-6,top+15,'end');
  dimension('pt-L',left,h*.67,right,h*.67);label('pt-L',(left+right)/2,h*.67-5);
  const axisLeft=w*.68,axisRight=w-12,base=bottom,height=(bottom-top)*.8,firstAt=w*.75,secondAt=w*.89,spread=w*.022;
  line('',`M${axisLeft} ${base} H${axisRight}`+head(axisRight,base,1,0,5),'axis',1);
  line('pt-t',bell(firstAt,base,height,spread),'object',2);
  line('pt-dt',bell(secondAt,base,height*.8,spread),'object',2);
  dimension('pt-dt',firstAt,base-height-8,secondAt,base-height-8);
  label('pt-dt',(firstAt+secondAt)/2,base-height-14);
  point('pt-t',firstAt,base);label('pt-t',firstAt,base+15);
  text(axisRight,base+15,'t','end');
 }else if(kind==='fresnel'){
  const cx=w*.5,cy=h*.48,incident=n('sn-theta'),transmitted=n('sn-out');line('',`M12 ${cy} H${w-12}`,'axis');line('',`M${cx} ${h*.12} V${h*.91}`,'axis',1,true);
  const endpoint=(angle,up,left)=>{const a=angle*Math.PI/180,dx=Math.sin(a)*(left?-1:1),dy=Math.cos(a)*(up?-1:1),t=Math.min((dx<0?cx-12:w-12-cx)/Math.max(1e-10,Math.abs(dx)),(up?cy-h*.05:h*.95-cy)/Math.max(1e-10,Math.abs(dy)));return [cx+dx*t,cy+dy*t];};
  label('sn-n1',14,cy-9,'start');label('sn-n2',14,cy+19,'start');
  if(incident!==null&&incident>=0&&incident<=90){
   const start=endpoint(incident,true,true),refl=endpoint(incident,true,false),a=incident*Math.PI/180;
   line('sn-theta',path([start,[cx,cy]]));line('fresnel-R',path([[cx,cy],refl]),'object',1+3*clamp(n('fresnel-R')/100||0,0,1));
   arc('sn-theta',cx,cy,32,-Math.PI/2-a,-Math.PI/2);label('sn-theta',cx+42*Math.cos(-Math.PI/2-a/2),cy+42*Math.sin(-Math.PI/2-a/2),'end');
   label('fresnel-R',refl[0]-4,refl[1]+14,'end');
   if(transmitted!==null&&transmitted>=0&&transmitted<=90){
    const b=transmitted*Math.PI/180,out=endpoint(transmitted,false,false);
    line('sn-out',path([[cx,cy],out]),'object',1+3*clamp(n('fresnel-T')/100||0,0,1));
    arc('sn-out',cx,cy,32,Math.PI/2-b,Math.PI/2);label('sn-out',cx+42*Math.cos(Math.PI/2-b/2),cy+42*Math.sin(Math.PI/2-b/2)+8,'start');
    label('fresnel-T',out[0]-4,out[1]-6,'end');
   }else if(options.totalInternalReflection)text(w-8,h*.72,'Réflexion totale','end');
  }
 }else if(kind==='sbs'||kind==='srs'){
  const id=kind,y=h*.44,left=w*.19,right=w*.88,mfd=n(id+'-mfd'),radius=mfd>0?clamp(h*.12*mfd/domain('scatter-mode',mfd,1.2),7,h*.13):h*.07,alpha=n(id+'-alpha'),length=n(id+'-L'),transmission=alpha!==null&&length!==null?10**(-Math.max(0,alpha*length/1000)/10):null;
  line(id+'-mfd',`M${left} ${y-radius} H${right} M${left} ${y+radius} H${right}`,'axis',1);line(id+'-threshold',`M12 ${y} H${left}`,'object',3);
  // The beam inside the fibre thins with its transmission, so this middle stretch IS the
  // length: touching where the light fades opens L, the quantity the fading measures.
  line(id+'-L',`M${left} ${y} H${right}`,'object',transmission===null?3:1+3*transmission);line(id+'-alpha',`M${right} ${y} H${w-12}`);
  const forward=kind==='srs',from=forward?left+10:right-10,to=forward?right-10:left+10,arrow=forward?-8:8;line('',`M${from} ${h*.65} H${to} m${arrow} -5 l${-arrow} 5 l${arrow} 5`);text(w*.51,h*.65-9,forward?'Stokes →':'← Stokes','middle');
  dimension(id+'-L',left,h*.82,right,h*.82);dimension(id+'-leff',left,h*.24,left+(right-left)*(positive(id+'-L')?clamp((n(id+'-leff')||0)/n(id+'-L'),0,1):.7),h*.24);
  label(id+'-threshold',(12+left)/2,y-9);label(id+'-mfd',left+6,y-radius-6,'start');label(id+'-alpha',(right+w-12)/2,y-9);
  label(id+'-L',(left+right)/2,h*.82-5);label(id+'-leff',left,h*.24-6,'start');
 }else if(kind==='energy'){
  // Graduated in the units of the fields (J/cm² by default), no longer in J/m² whatever
  // the field said.
  const inUnit=options.inputUnit||{label:'J/m²',factor:1},outUnit=options.outputUnit||{label:'J/m²',factor:1};
  const a=axes('F_{out} · '+outUnit.label,'F_{in} · '+inUnit.label),points=options.curve||[],input=n('eb-Fin'),output=n('eb-fout'),saturation=n('eb-fsat');
  if(points.length){const xmax=options.xmax,ymax=options.ymax,at=([x,y])=>[a.left+(a.right-a.left)*x/xmax,a.bottom-(a.bottom-a.top)*y/ymax];
   line('eb-gain',path(points.map(at)));
   const early=at(points[Math.min(points.length-1,Math.max(1,Math.round(points.length*.12)))]);label('eb-gain',early[0]-5,early[1]-5,'end');
   if(saturation>0&&saturation<=xmax){const [x]=at([saturation,0]);point('eb-fsat',x,a.bottom);label('eb-fsat',x,a.bottom+15);}
   if(input>0&&output>0){const [x,y]=at([input,output]);line('eb-Fin',`M${x} ${a.bottom} V${y}`,'axis',1,true);line('eb-fout',`M${a.left} ${y} H${x}`,'axis',1,true);
    // THE WORKING POINT SLIDES ALONG THE CURVE — ℓouis's third 22 November series,
    // « déplacer librement un point le long de la courbe, et afficher dynamiquement les
    // valeurs F_in et F_out ». The figure is told which quantity a horizontal drag sets
    // and over which span; F_out follows from the model, so the point stays on the curve.
    // Both values are written on the drawing, in the units of their fields.
    point('eb-Fin',x,y);
    g.drag={action:'eb-Fin',x,y,from:a.left,to:a.right,max:xmax};
    label('eb-Fin',x,a.bottom+15,'middle','F_{in} = '+labtoolsDisplayText(input/inUnit.factor));
    label('eb-fout',a.left+4,y-5,'start','F_{out} = '+labtoolsDisplayText(output/outUnit.factor));}
   xTicks(a,0,xmax/inUnit.factor);text(a.left,a.top-4,labtoolsTickText(ymax/outUnit.factor));}else empty('Renseigner le gain et F_{sat}');
 }
 return g;
}
function labtoolsInstrumentSnapshot(id,view){
 const panel=document.getElementById('panel-'+id),values={};
 for(const [key,field]of LabtoolsFields)if(panel.contains(field.original))values[key]=field.getBase();
 Object.assign(values,LabtoolsModels.get(id)?.readouts||{});
 const options={view,shape:document.getElementById(id==='pulsedmg'?'pl-shape':'lw-shape')?.value};
 const axisUnit=key=>{const select=LabtoolsFields.get(key).select;return {label:select.selectedOptions[0].textContent.trim(),factor:Number(select.value)};};
 if(id==='linewidth')options.frequencyUnit=axisUnit('lw-dnu');
 if(id==='dispersion')options.durationUnit=axisUnit('dp-tau0');
 if(id==='gbeam'){options.distanceUnit=axisUnit('gb-z');options.radiusUnit=axisUnit('gb-w0');}
 if(id==='energy'){options.inputUnit=axisUnit('eb-Fin');options.outputUnit=axisUnit('eb-fout');}
 if(id==='pumpabs')options.efficiency=LabtoolsPumpEfficiency.chosen;
 let diagnosticError='',diagnosticWarning='',diagnosticNote='';
 const has=(...keys)=>keys.every(key=>Number.isFinite(values[key]));
 if(id==='pulsedmg'&&values['pl-duty']>=1)diagnosticWarning='PRF × τ ≥ 1 : les impulsions ne sont plus isolées.';
 if(id==='dispersion'&&has('dp-tau0','dp-out')&&!LipEngine.dispersionProfileValid(values))
  diagnosticError='Les durées et la dispersion indiquées sont incompatibles avec un profil de sortie gaussien sans chirp initial.';
 // ℓouis's test case, a 1 µm waist diameter read 3 µm away, is computed — but there the
 // half-angle reaches ~39°, and the gaussian beam is a PARAXIAL solution: the figure says so
 // rather than present w(z) as exact (third 22 November series).
 if(id==='gbeam'&&values['gb-div']>.5)
  diagnosticWarning=`θ ≈ ${labtoolsDisplayText(values['gb-div']*180/Math.PI)}° : l’approximation paraxiale (θ ≪ 1 rad) ne tient plus, w(z) et z_{R} sont des ordres de grandeur.`;
 // L_eff WAS COMPUTED, AND READ AS L — fourth 22 November series, « Seuil Brillouin » : « le
 // calcul semble parfois ne pas se déclencher », « avec 1 m et 3 dB/km, le résultat a
 // finalement été calculé ». It always was: at 1 m and 0,2 dB/km, L_eff = 0,99998 m, which
 // four digits write « 1,000 », the length itself (sandbox-disposable/2026-11-22_sbs-
 // sequences.cjs). At 3 dB/km it becomes 0,9997 m and is seen. The figure now says why the
 // two agree, and, at the other end, that L_eff stops growing at 1/α.
 if((id==='sbs'||id==='srs')&&has(id+'-L',id+'-leff',id+'-alpha')){
  const length=values[id+'-L'],effective=values[id+'-leff'],alphaDb=values[id+'-alpha']*1e-3,neper=alphaDb*Math.log(10)/10;
  if(length>0&&Math.abs(length-effective)/length<5e-4)
   diagnosticNote=`L_{eff} = L à quatre chiffres : sur cette longueur, la fibre n’atténue que ${labtoolsDisplayText(alphaDb*length)} dB.`;
  else if(neper>0&&effective*neper>.999)
   diagnosticNote=`L_{eff} plafonne à 1/α = ${labtoolsDisplayText(1/neper/1000)} km : au-delà, la longueur n’abaisse plus le seuil.`;
 }
 if(id==='lens'&&has('ln-f','ln-s')&&values['ln-s']!==0){
  if(LipEngine.lensAtFocus(values['ln-f'],values['ln-s'],values['ln-image']))diagnosticNote='Image à l’infini · rayons émergents parallèles.';
  else if(has('ln-image','ln-magnification')){
   diagnosticNote=[
    values['ln-s']>0?'Objet réel':'Objet virtuel',values['ln-image']>0?'image réelle':'image virtuelle',
    values['ln-magnification']<0?'renversée':'droite',
   ].join(' · ')+'.';
   if(LipEngine.lensAtFocus(values['ln-f'],values['ln-s']))
    diagnosticNote+=' La focale et la distance objet coïncident à la précision numérique.';
  }
 }
 if(id==='snell'&&has('sn-n1','sn-n2','sn-theta'))try{
  const result=LipDiagnostics.fresnel({incidentIndex:values['sn-n1'],transmittedIndex:values['sn-n2'],incidentDegrees:values['sn-theta']});
  values['fresnel-R']=result.reflectance*100;values['fresnel-T']=result.transmittance*100;options.totalInternalReflection=result.totalInternalReflection;
 }catch(error){diagnosticError=error.message;}
 if(id==='fibre'){
  const a=values['fb-a'],na=values['fb-na'],nm=values['fb-lam'];
  if(view==='mode'&&typeof labtoolsGuidedLpModes==='function'){
   options.profile=LabtoolsFibreProfile.value;
   options.lpModes=labtoolsGuidedLpModes(values['fb-v']);
   options.lpBeyond=values['fb-v']>LabtoolsLpModeTableLimit;
   options.hgModes=LabtoolsHgModes.map(mode=>({...mode,guided:labtoolsHgModeGuided(mode,values['fb-v'])}));
  }
  if(view==='bend'&&has('fb-a','fb-na','fb-lam','fb-R'))try{
   const result=LipDiagnostics.bending({coreRadiusMicrometres:a,numericalAperture:na,wavelengthNanometres:nm,bendRadiusMetres:values['fb-R'],turns:values['fb-N']??1});
   if(result.status==='guided')values['bend-loss']=result.lossDbTotal;
   else diagnosticError=result.status==='multimode'?'V ≥ 2,405 : le modèle de courbure LP01 n’est pas valide.':'Guidage trop faible : le modèle de courbure diverge.';
  }catch(error){diagnosticError=error.message;}
  if(view==='splice'&&has('fb-a','fb-na','fb-lam'))try{
   let mfd2=values['fb-mfd2'];
   if(document.getElementById('fb-src2')?.value==='params')mfd2=has('fb-a2','fb-na2')?LipDiagnostics.modeField({coreRadiusMicrometres:values['fb-a2'],numericalAperture:values['fb-na2'],wavelengthMicrometres:nm/1000}).modeFieldDiameterMicrometres:null;
   values['splice-mfd2']=mfd2;
   if(mfd2!==null){const mfd1=LipDiagnostics.modeField({coreRadiusMicrometres:a,numericalAperture:na,wavelengthMicrometres:nm/1000}).modeFieldDiameterMicrometres;
    const result=LipDiagnostics.splice({mfd1Micrometres:mfd1,mfd2Micrometres:mfd2,wavelengthMicrometres:nm/1000,offsetMicrometres:values['fb-offset']??0,angleDegrees:values['fb-angle']??0,processLossDb:values['fb-splice']??0,pm1:document.getElementById('fb-pm1')?.value==='1',pm2:document.getElementById('fb-pm2')?.value==='1',pmAngleDegrees:values['fb-pmangle']??0});
    values['splice-loss']=result.totalLossDb;
    if(result.mixedPm)diagnosticWarning='PM ↔ non-PM : polarisation non conservée.';
   }
  }catch(error){diagnosticError=error.message;}
 }
 return {values,options,diagnosticError,diagnosticWarning,diagnosticNote};
}
// The quantities a user may enter below zero, whose field gets a ± key: the thin lens
// conjugates (s < 0 is a virtual object, on the image side) and the dispersion D and β₂.
// A power read in dBm is signed too, whatever its quantity.
const LabtoolsSignedQuantities=new Set(['ln-f','ln-s','ln-image','dp-D','dp-beta2']);
function labtoolsFieldTarget(id,caption){
 const field=LabtoolsFields.get(id);
 return {quantity:id,signed:()=>LabtoolsSignedQuantities.has(id)||field.select.selectedOptions[0]?.textContent==='dBm',label:field.entry.getAttribute('aria-label')||caption||id,caption:caption||LabtoolsInstrumentCaptions[id]||id,symbol:LabtoolsInstrumentSymbols[id],
  readout:()=>{const text=field.isPower?labtoolsCompactPower(field.getBase(),field.select.value,field.baseUnit):labtoolsDisplayText(labtoolsParseInput(field.entry.value));return text+' '+(field.select.selectedOptions[0]?.textContent||'');},
  editValue:()=>field.entry.value,unit:()=>field.select.value,
  units:()=>[...field.select.options].map(option=>({label:option.textContent,value:option.value})),
  chooseUnit(value){field.select.value=value;field.select.dispatchEvent(new Event('change',{bubbles:true}));},
  write(raw){field.entry.value=raw;field.entry.dispatchEvent(new Event('input',{bubbles:true}));},
  // A value set by a gesture (a point slid along a curve), whole, in the engine's unit:
  // the field renders it, and the text it renders is handed back as a typed one would be.
  writeBase(value){field.setBase(value);field.entry.dispatchEvent(new Event('input',{bubbles:true}));},
  validation:()=>field.validationMessage?.()||'',origin:()=>field.field.dataset.valueState||'empty',
 };
}
function labtoolsDerivedTarget(id,caption,readValue,unit='1',power=false){
 let chosen=unit;
 const options=()=>power?LabtoolsPowerUnits.menuFor('moyenne'):[{label:unit,value:unit}];
 const display=()=>power?labtoolsCompactPower(readValue(),chosen,'W'):labtoolsDisplayText(readValue());
 return {quantity:id,label:caption,caption,symbol:LabtoolsInstrumentSymbols[id],readonly:true,
  readout:()=>display()+' '+chosen,editValue:display,validation:()=>power?LabtoolsPowerUnits.readout(readValue(),chosen,'W',4).error:'',
  unit:()=>chosen,units:options,
  // A unit this target does not offer is refused: accepting it would leave the
  // <select> with no selected option and name a unit the menu never carried.
  chooseUnit(value){if(options().some(option=>String(option.value)===String(value)))chosen=value;},
  origin:()=>readValue()===undefined?'empty':'calculated',
 };
}
// ONE η, THREE DEFINITIONS — ℓouis's third 22 November series: « remplacer les trois
// champs par un champ unique η, et sélectionner le type par clic ». The three efficiencies
// stay three quantities of the model (each has its own relation to ΔP); the page shows
// the one chosen, and three buttons under the heading choose it. The simple model has no
// source, so it offers absorbed and injected only.
const LabtoolsPumpEfficiency={chosen:'pa-eta'};
function labtoolsPumpEfficiencyChooser(currentView,changed){
 const group=document.createElement('div');group.className='instrument-choice';group.setAttribute('role','group');group.setAttribute('aria-label','Définition du rendement');
 const options=[['pa-eta','absorbée'],['pa-etal','injectée'],['pa-etas','source']];
 const buttons=options.map(([key,text])=>{
  const button=document.createElement('button');button.type='button';button.dataset.efficiency=key;
  button.textContent='sur pompe '+text;
  button.addEventListener('click',()=>{LabtoolsPumpEfficiency.chosen=key;sync();changed();});
  group.append(button);return button;
 });
 function sync(){
  const simple=currentView()==='simple';
  if(simple&&LabtoolsPumpEfficiency.chosen==='pa-etas')LabtoolsPumpEfficiency.chosen='pa-eta';
  for(const button of buttons){
   button.hidden=simple&&button.dataset.efficiency==='pa-etas';
   button.setAttribute('aria-pressed',String(button.dataset.efficiency===LabtoolsPumpEfficiency.chosen));
  }
 }
 group.sync=sync;sync();
 return group;
}
// The index profile of the fibre tool: step (Marcuse's MFD, LP modes) or graded (gaussian
// MFD 2a·√(2/V), Hermite–Gauss modes). Third 22 November series, « Modes de fibres ».
const LabtoolsFibreProfile={value:'step'};
function labtoolsBuildInstrument(id,workspace,parameters,explanation){
 const definition=LabtoolsInstrumentRegistry[id];if(!definition)return false;
 const panel=document.getElementById('panel-'+id),domains={},targets={},store=document.createElement('div'),toolbar=document.createElement('div'),frame=document.createElement('div'),note=document.createElement('p'),status=document.createElement('p');
 let view=definition.views?.[0][0]||'',snapshot=labtoolsInstrumentSnapshot(id,view),instrument;
 workspace.classList.remove('physical-workspace','calculator-fields');workspace.classList.add('optical-instrument','interactive-schematic');
 store.hidden=true;store.className='instrument-canonical-fields';toolbar.className='instrument-toolbar';frame.id=id+'-instrument';frame.dataset.instrumentKind=definition.kind;frame.dataset.instrumentTool=id;
 note.className='figure-note';note.textContent=definition.note;status.className='instrument-status';status.id=id+'-instrument-status';status.setAttribute('role','status');status.setAttribute('data-i18n-source','');
 // The note no longer sits under the figure: it opens « Formules et détails », in « Lecture du
 // schéma » (fourth 22 November series, « Tous les outils »). Under the figure it was the
 // comment that stayed on screen while the keyboard was open (same series, gaussian beam).
 workspace.prepend(toolbar,frame);workspace.append(status,store);labtoolsFigureReading(explanation).append(note);
 for(const key of definition.fields){const field=LabtoolsFields.get(key);if(!field)continue;store.append(field.field);targets[key]=labtoolsFieldTarget(key,LabtoolsInstrumentCaptions[key]||(key.endsWith('-threshold')?'Puissance seuil':key.endsWith('-leff')?'Longueur effective':key.endsWith('-alpha')?'Atténuation α':key.endsWith('-mfd')?'MFD':'Longueur L'));}
 for(const key of definition.derived||[])targets[key]=labtoolsDerivedTarget(key,LabtoolsInstrumentCaptions[key],()=>snapshot.values[key],key.startsWith('fresnel-')?'%':key==='ln-magnification'?'1':'dB');
 if(id==='fibre'){
  const mfd=targets['fb-mfd2'],plain={...mfd};
  const fromParameters=()=>document.getElementById('fb-src2')?.value==='params';
  mfd.readonly=false;
  mfd.readout=()=>fromParameters()?labtoolsDisplayText(snapshot.values['splice-mfd2'],'µm',{menu:LabtoolsUnitMenus['fb-mfd2']}):plain.readout();
  // Prefilled into an editable input, so it is the machine-readable renderer at
  // full precision, never the human one: write() may reopen on this field.
  mfd.editValue=()=>fromParameters()?labtoolsEditText(snapshot.values['splice-mfd2']):plain.editValue();
  mfd.unit=()=>fromParameters()?'µm':plain.unit();mfd.units=()=>fromParameters()?[{label:'µm',value:'µm'}]:plain.units();
  mfd.chooseUnit=value=>{if(!fromParameters())plain.chooseUnit(value);};mfd.origin=()=>fromParameters()?'calculated':plain.origin();
  mfd.write=raw=>{if(!fromParameters())plain.write(raw);};
 }
 if(definition.views){
  const select=document.createElement('select');select.id=id+'-instrument-view';select.setAttribute('aria-label','Vue du schéma');for(const [value,label]of definition.views)select.add(new Option(label,value));
  select.setAttribute('aria-label',id==='pumpabs'?'Modèle de pompe':'Vue du schéma');
  select.addEventListener('change',()=>{view=select.value;frame.querySelector('.instrument-choice')?.sync?.();instrument.close();instrument.refresh();});toolbar.append(select);
 }
 if(id==='fibre'){
  // Step or graded index, for the Mode view: the profile sets the MFD and the modes drawn.
  // Bend and splice keep the step-index models they were written for.
  const profile=document.createElement('select');profile.id='fibre-instrument-profile';profile.setAttribute('aria-label','Profil d’indice');
  profile.add(new Option('Saut d’indice','step'));profile.add(new Option('Gradient d’indice','graded'));
  profile.value=LabtoolsFibreProfile.value;
  profile.addEventListener('change',()=>{LabtoolsFibreProfile.value=profile.value;instrument.close();labtoolsSolveModel('fibre',null);instrument.refresh();});
  toolbar.append(profile);
  const views=toolbar.querySelector('#fibre-instrument-view');
  const sync=()=>{profile.hidden=views?.value!=='mode';};
  views?.addEventListener('change',sync);sync();
 }
 const actions={};
 if(id==='fibre'&&typeof LabtoolsLpModes!=='undefined'){
  // One action per mode the Mode view can draw; the figure keeps only those it drew.
  for(const mode of LabtoolsLpModes)actions['lp-mode-'+mode.l+'-'+mode.m]={label:()=>labtoolsI18nText('Agrandir')+' '+mode.label,run:()=>labtoolsShowMode(mode,snapshot.values['fb-v'])};
  for(const mode of LabtoolsHgModes)actions['hg-mode-'+mode.m+'-'+mode.n]={label:()=>labtoolsI18nText('Agrandir')+' '+mode.label,run:()=>labtoolsShowMode(mode,snapshot.values['fb-v'])};
 }
 if(definition.selector){
  const select=document.getElementById(definition.selector);if(select){const old=select.closest('.field');toolbar.append(select);if(old)old.hidden=true;select.style.width='auto';select.removeAttribute('onchange');select.setAttribute('aria-label',id==='lens'?'Mode de la lentille':'Profil');
   const labels={rect:'Rectangulaire',gauss:'Gaussien',lorentz:'Lorentzien',ray:'Imagerie',focus:'Focalisation',collim:'Collimation'};for(const option of select.options)option.textContent=labels[option.value]||option.textContent;
   select.addEventListener('change',()=>{instrument.close();labtoolsSolveModel(id,null);});
  }
 }
 const visibleKeys=()=>{
  if(id==='gbeam')return view==='collimation'?['gb-mfd','gb-fcol','gb-wout','gb-lam']:['gb-w0','gb-z','gb-wz','gb-zr','gb-div','gb-lam'];
  if(id==='pumpabs'){
   const hidden=new Set(['pa-eta','pa-etal','pa-etas'].filter(key=>key!==LabtoolsPumpEfficiency.chosen));
   if(view==='simple')for(const key of ['pa-Psrc','pa-inj','pa-etas'])hidden.add(key);
   return Object.keys(targets).filter(key=>!hidden.has(key));
  }
  if(id==='fibre')return view==='bend'?['fb-R','fb-N','fb-lam','bend-loss']:view==='splice'?['fb-mfd','fb-mfd2','fb-offset','fb-angle','splice-loss']:['fb-a','fb-na','fb-lam','fb-v','fb-mfd'];
  return Object.keys(targets);
 };
 for(const [key,target]of Object.entries(targets))target.hidden=()=>!visibleKeys().includes(key);
 instrument=labtoolsCreateInteractiveFigure(frame,{
  description:definition.note+' Toucher les grandeurs ou les objets pour les modifier.',editorId:id+'-local-editor',valueId:id+'-local-value',unitId:id+'-local-unit',targets,actions,
  relatedAnswer:action=>id==='linewidth'?({'lw-dnu':'lw-dlam','lw-dlam':'lw-dnu'})[action]:undefined,
  answers:()=>id==='fibre'&&view!=='mode'?[view==='bend'?'bend-loss':'splice-loss']:id==='gbeam'&&view==='collimation'?['gb-wout']:id==='energy'?['eb-fout','eb-eout']:LabtoolsFigures[id]?.answer||[],
  // Upstream to downstream, as the light goes, then the efficiency block ℓouis asked for:
  // three definitions sharing one numerator, under one heading.
  annotationOrder:id==='pumpabs'?['pa-Psrc','pa-inj','pa-Pp','pa-alpha','pa-L','pa-absorbed','pa-residual','pa-sin','pa-sout','pa-outpower','pa-eta','pa-etal','pa-etas']:
    id==='linewidth'?['lw-dnu','lw-dlam','lw-lam0','lw-coherence','lw-time']:undefined,
  sections:id==='pumpabs'?{'pa-eta':'Rendement de conversion η = ΔP / P_{pompe}'}:undefined,
  sectionControls:id==='pumpabs'?{'pa-eta':labtoolsPumpEfficiencyChooser(()=>view,()=>{instrument.close();instrument.refresh();})}:undefined,
  validation:()=>{const error=document.getElementById('linked-error-'+id);return (error?.dataset.raw??error?.textContent??'').trim()||snapshot.diagnosticError;},
  geometry(width,height){
   snapshot=labtoolsInstrumentSnapshot(id,view);
   if(id==='fibre'&&targets['fb-mfd2'])targets['fb-mfd2'].readonly=document.getElementById('fb-src2')?.value==='params';
   const issue=snapshot.diagnosticError||snapshot.diagnosticWarning;
   status.className=issue?'instrument-status':'figure-note';
   const statusText=issue||snapshot.diagnosticNote;
   if(status.dataset.raw!==statusText){status.dataset.raw=statusText;status.replaceChildren(...labtoolsSymbolNodes(statusText));}
   status.hidden=!statusText;
   const options=snapshot.options,values=snapshot.values;
   if(id==='energy'&&values['eb-fsat']>0&&values['eb-gain']>=1){
    const wanted=Math.max(values['eb-Fin']||0,values['eb-fsat']);
    if(!(domains.energyX>0)||wanted>domains.energyX||wanted<domains.energyX/12)domains.energyX=wanted*2;
    const relation=LabtoolsModels.get(id).relations.find(candidate=>candidate.output==='eb-fout');
    try{
     const points=[[0,0]];
     for(let i=1;i<=100;i++){
      const x=domains.energyX*(i/100);
      points.push([x,relation.solve('eb-fout',{...values,'eb-Fin':x})]);
     }
     const top=points.at(-1)[1];
     if(!(domains.energyY>0)||top>domains.energyY||top<domains.energyY/12)domains.energyY=top*1.2;
     options.curve=points;options.xmax=domains.energyX;options.ymax=domains.energyY;
    }catch{/* The axes remain visible if a sample exceeds the model's numeric domain. */}
   }
   return labtoolsDiagramGeometry(definition.kind,width,height,values,options,domains);
  },
 });
 frame.instrument=instrument;
 // A compact list preserves useful secondary diagnostics without repeating the main annotation values.
 const duplicates={
  gbeam:/^(Rayleigh range|Divergence θ|Beam radius w|Output waist)/,lens:/^(Image distance|Focused waist|Collimated diameter)/,
  fibre:/^(MFD \(Marcuse|V-number|MFD₁|MFD₂|Loss for)/,snell:/^(Refracted angle|R \(unpolarised)/,
  proptime:/^(Axial time|Modal spread)/,energy:/^(Saturation fluence|Single-pass gain|Output fluence|Output energy)/,
  sbs:/^(Pth|Leff)/,srs:/^(Pth|Leff)/,
 };
 const hideDuplicates=()=>{
  for(const label of explanation.querySelectorAll('.kpi-name'))if(duplicates[id]?.test(label.textContent.trim()))label.closest('.kpi,.kpi-card')?.setAttribute('hidden','');
  if(id==='fibre')explanation.querySelector('#res-mfd-loss .total-box')?.setAttribute('hidden','');
  if(id==='sbs'||id==='srs')explanation.querySelectorAll('.big-result,.result-main,.result-value').forEach(element=>element.hidden=true);
 };
 document.addEventListener('labtools-values',hideDuplicates);hideDuplicates();
 // Derived readouts are intentionally not extra inverse constraints. Power outputs still share the unit menu.
 const associated={pumpabs:[['pa-totalabs','Absorption totale αL','dB',1],['pa-fraction','Fraction absorbée','%',1]],satpower:[['sp-area','Aire effective','µm²',1],['sp-photon','Énergie du photon','J',1],['sp-intensity','Intensité de saturation','W/cm²',1],['sp-fluence','Fluence de saturation','J/cm²',1]],dispersion:[['dp-spectral','Étalement spectral','ps',1e-12]]}[id]||[];
 for(const [key,label,unit,scale,power]of associated){
  const row=document.createElement('div'),caption=document.createElement('label'),output=document.createElement('output'),select=document.createElement('select');let chosen=unit;
  row.className='instrument-secondary-readout';row.dataset.quantity=key;caption.textContent=label;output.id='readout-'+key;
  const refresh=()=>{const value=LabtoolsModels.get(id)?.readouts?.[key];output.textContent=power?labtoolsCompactPower(value,chosen,'W'):labtoolsDisplayText(value/scale);};
  row.append(caption,output);if(power){for(const option of LabtoolsPowerUnits.menuFor('moyenne'))select.add(new Option(option.label,option.value));select.value=unit;select.setAttribute('aria-label','Unité · '+label);select.addEventListener('change',()=>{chosen=select.value;refresh();});row.append(select);}else{const suffix=document.createElement('span');suffix.textContent=unit;row.append(suffix);}
  parameters.append(row);document.addEventListener('labtools-values',refresh);refresh();
 }
 parameters.querySelectorAll('select:not(.unit-menu)').forEach(select=>{
  if(select.id==='fb-src2'){select.removeAttribute('onchange');select.addEventListener('change',()=>{document.dispatchEvent(new Event('labtools-values'));});}
  else if(select.id==='fb-pm1'||select.id==='fb-pm2')select.addEventListener('change',()=>document.dispatchEvent(new Event('labtools-values')));
 });
 return true;
}
// A MODE, ENLARGED — fourth 22 November series, « Modes de fibres » : « possibilité de cliquer
// sur un mode pour l'agrandir (éventuellement en plein écran) ». The whole screen, over the
// page, with the core circle for an LP map and what decides whether the mode is guided at
// the current V. Closed by its button, by a touch outside the picture, or by Escape; the
// focus goes back to the mode it came from.
function labtoolsShowMode(mode,v){
 const ns='http://www.w3.org/2000/svg',returnTo=document.activeElement;
 const viewer=document.createElement('div');viewer.className='mode-viewer';viewer.setAttribute('role','dialog');viewer.setAttribute('aria-modal','true');
 viewer.setAttribute('aria-label',mode.label);viewer.setAttribute('data-i18n-source','');
 const title=document.createElement('p');title.className='mode-viewer-title';title.textContent=mode.label;
 const close=document.createElement('button');close.type='button';close.className='mode-viewer-close';close.textContent='×';close.setAttribute('aria-label',labtoolsI18nText('Fermer'));
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 100 100');svg.classList.add('mode-viewer-picture');svg.setAttribute('aria-hidden','true');
 const id='mode-viewer-mask';
 const mask=document.createElementNS(ns,'mask');mask.id=id;mask.setAttribute('maskUnits','userSpaceOnUse');for(const [k,value] of Object.entries({x:0,y:0,width:100,height:100}))mask.setAttribute(k,value);
 const image=document.createElementNS(ns,'image');for(const [k,value] of Object.entries({href:mode.image,x:0,y:0,width:100,height:100,preserveAspectRatio:'none'}))image.setAttribute(k,value);
 mask.append(image);
 const rect=document.createElementNS(ns,'rect');for(const [k,value] of Object.entries({x:0,y:0,width:100,height:100,mask:`url(#${id})`}))rect.setAttribute(k,value);
 rect.setAttribute('class','instrument-lp-mode');
 svg.append(mask,rect);
 const lp=mode.l!==undefined;
 if(lp){const core=document.createElementNS(ns,'circle');core.setAttribute('cx',50);core.setAttribute('cy',50);core.setAttribute('r',100/3.6);core.setAttribute('class','mode-viewer-core');svg.append(core);}
 const caption=document.createElement('p');caption.className='mode-viewer-caption';
 const known=Number.isFinite(v);
 const guided=lp?known&&v>mode.cutoff:known&&labtoolsHgModeGuided(mode,v);
 const parts=lp?[mode.cutoff>0?labtoolsI18nText('Coupure')+' V_{c} = '+labtoolsDisplayText(mode.cutoff):labtoolsI18nText('Sans coupure : toujours guidé'),labtoolsI18nText('Cercle : cœur de la fibre')]:
  [labtoolsI18nText('Groupe')+' p = m + n = '+(mode.m+mode.n),labtoolsI18nText('Guidé si V ≥ 2(p + 1), estimation WKB')];
 if(known)parts.push('V = '+labtoolsDisplayText(v)+' · '+labtoolsI18nText(guided?'guidé':'non guidé'));
 caption.replaceChildren(...parts.flatMap((part,index)=>[...(index?[document.createElement('br')]:[]),...labtoolsSymbolNodes(part,false,true)]));
 viewer.append(close,title,svg,caption);
 document.body.append(viewer);
 const dismiss=()=>{viewer.remove();document.removeEventListener('keydown',onKey,true);returnTo?.focus?.({preventScroll:true});};
 const onKey=event=>{if(event.key==='Escape'){event.preventDefault();dismiss();}};
 close.addEventListener('click',dismiss);
 viewer.addEventListener('click',event=>{if(event.target===viewer)dismiss();});
 document.addEventListener('keydown',onKey,true);
 close.focus({preventScroll:true});
 return viewer;
}
if(typeof module!=='undefined'&&module.exports)module.exports={labtoolsShowMode,LabtoolsInstrumentRegistry,LabtoolsInstrumentCaptions,LabtoolsInstrumentSymbols,labtoolsDiagramGeometry};
if(typeof window!=='undefined')window.LabtoolsInstruments=LabtoolsInstrumentRegistry;
