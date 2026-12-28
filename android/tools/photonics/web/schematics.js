// Physical workspaces: the editable quantities belong to the optical element they describe.
// SVG geometry is presentation only. All numerical quantities come from the public calculation model.
const LabtoolsFigures = {
 pumpabs:{kind:'pump',answer:['pa-outpower'],note:'Absorption uniforme, sans saturation de la pompe.'},
 dispersion:{kind:'dispersion',answer:['dp-out'],note:'Intensité temporelle gaussienne, sans chirp initial. Échelles communes entrée / sortie.'},
 pulsedmg:{kind:'pulse',answer:['pl-E','pl-pavg'],note:'Durée τ : FWHM gaussienne ou largeur rectangulaire. Espacement du train schématique.'},
 linewidth:{kind:'spectrum',answer:['lw-coherence','lw-time'],note:'Spectre normalisé. Cohérence indicative c / Δν et 1 / Δν : cette convention du moteur ne dépend pas du profil.'},
 satpower:{kind:'levels',answer:['sp-result'],note:'Niveaux et mode schématiques. Recouvrement Γ fourni, non déduit du dessin.'},
 coupler:{kind:'coupler',answer:['cp-pc','cp-pt'],note:'Pertes d’insertion : partage et excès sur chaque branche.'},
 gbeam:{kind:'beam',answer:['gb-wz','gb-zr'],note:'Enveloppe paraxiale du faisceau. Géométrie schématique, non à l’échelle.'},
 lens:{kind:'lens',answer:['ln-image','ln-magnification'],note:'Imagerie géométrique dans les conditions de Gauss.'},
 fibre:{kind:'fiber',answer:['fb-v','fb-mfd'],note:'Cœur et mode schématiques. Approximation de Marcuse : 1,2 ≤ V ≤ 2,405.'},
 proptime:{kind:'modal',answer:['pt-dt'],note:'Étalement modal, saut d’indice et modèle de rayons ; n₁ est un indice de phase.'},
 snell:{kind:'snell',answer:['sn-out'],note:'Angles par rapport à la normale. Interface sans absorption.'},
 sbs:{kind:'sbs',answer:['sbs-threshold'],note:'Seuil estimé du modèle Brillouin ; trajet schématique.'},
 srs:{kind:'srs',answer:['srs-threshold'],note:'Seuil estimé du modèle Raman ; trajet schématique.'},
};
const LabtoolsSymbols={
 'pa-Pp':'P<sub>pompe</sub> · incidente','pa-alpha':'α · absorption','pa-L':'L · fibre','pa-eta':'η · conversion',
 'pa-outpower':'P<sub>signal</sub> · convertie','pa-totalabs':'αL · absorption totale','pa-residual':'P<sub>rés</sub> · pompe résiduelle','pa-absorbed':'P<sub>abs</sub> · pompe absorbée','pa-fraction':'Fraction absorbée',
 'pl-ppk':'P<sub>crête</sub>','pl-tau':'τ · durée','pl-f':'PRF · répétition','pl-E':'E<sub>pulse</sub>','pl-pavg':'P<sub>moy</sub>',
 'dp-lam':'λ₀ · centre','dp-beta2':'β₂','dp-D':'D','dp-L':'L · fibre','dp-tau0':'τ₀ · entrée','dp-out':'τ · sortie','dp-dlam':'Δλ · source','dp-gdd':'β₂L · GDD','dp-spread':'Δτ · dispersion spectrale',
 'lw-lam0':'λ₀ · centre','lw-dnu':'Δν · FWHM','lw-dlam':'Δλ · FWHM','lw-coherence':'ℓ<sub>c</sub> ≈ c / Δν','lw-time':'τ<sub>c</sub> ≈ 1 / Δν',
 'sp-lam':'λ · transition','sp-sigma':'σ · section efficace','sp-tau':'τ · durée de vie','sp-gamma':'Γ · recouvrement','sp-mfd':'MFD · mode',
 'sp-result':'P<sub>sat</sub>','sp-area':'A<sub>eff</sub>','sp-photon':'hν','sp-intensity':'I<sub>sat</sub>','sp-fluence':'F<sub>sat</sub>',
 'cp-pin':'P<sub>entrée</sub>','cp-pc':'P<sub>couplée</sub>','cp-pt':'P<sub>transmise</sub>','cp-ratio':'r · couplage','cp-ilc':'IL · branche couplée','cp-ilt':'IL · branche transmise',
};
function labtoolsBuildSchematics(){
 const details=label=>{const d=document.createElement('details'),s=document.createElement('summary');s.textContent=label;d.append(s);return d;};
 for(const panel of document.querySelectorAll('.tab-panel')){
  const id=panel.id.slice(6);if(id==='glossary')continue;
  const available=[...LabtoolsFields].filter(([,f])=>panel.contains(f.original)).map(([key])=>key);
  const definition=LabtoolsFigures[id],workspace=document.createElement('section');workspace.className=definition?'interactive-schematic physical-workspace':'calculator-fields';workspace.id='schematic-'+id;workspace.dataset.tool=id;
  const parameters=details(id==='pulsedmg'?'Dommages et fluence':'Paramètres complémentaires');parameters.className='extra-parameters';
  const explanation=details('Formules et détails');explanation.className='legacy-details';
  for(const key of available){const f=LabtoolsFields.get(key);f.field.classList.add('plain-field');f.field.dataset.quantity=key;parameters.append(f.field);const label=f.field.querySelector('label:not([hidden])');if(label&&LabtoolsSymbols[key])label.innerHTML=LabtoolsSymbols[key];}
  for(const f of [...panel.querySelectorAll('.field')])if(f.querySelector('select')&&!f.querySelector('input'))parameters.append(f);
  const error=document.getElementById('linked-error-'+id);if(error)error.remove();
  // The references of THIS tool (import-photonics.py builds them per panel) stay a section
  // of the panel, beside the other two: fourth 22 November series, « aligner la section
  // Références avec Paramètres complémentaires et Formules détaillées ».
  const references=panel.querySelector(':scope > details.references');
  for(const child of [...panel.childNodes])if(child!==references)explanation.append(child);
  panel.append(workspace,parameters,explanation);if(references)panel.append(references);if(error)workspace.append(error);
  if(id==='coupler'){labtoolsBuildCouplerInstrument(workspace,parameters,explanation);labtoolsOrganizeDetails(explanation);continue;}
  if(typeof labtoolsBuildInstrument==='function'&&labtoolsBuildInstrument(id,workspace,parameters,explanation)){if(parameters.children.length===1)parameters.hidden=true;labtoolsOrganizeDetails(explanation);continue;}
  for(const key of available)workspace.append(LabtoolsFields.get(key).field);
  if(parameters.children.length===1)parameters.hidden=true;
  labtoolsOrganizeDetails(explanation);
 }
 // The curve viewer is a separate document with its own physical axes and import workflow.
 document.querySelectorAll('body:has(#chart) .labtools-field').forEach(f=>f.classList.add('plain-field'));
}

// ONE LEVEL OF SECTIONS INSIDE « FORMULES ET DÉTAILS » — fourth 22 November series,
// « hiérarchie des menus » : in Étalement modal, « Formules et hypothèses » sat inside
// « Formules et détails » with loose text between them and « Notions » after, all at
// the same weight. The section now holds named sub-sections only, in reading order:
//   Lecture du schéma     what the drawing shows (the note that sat under the figure)
//   Formules et hypothèses the model, its equations, and the Suite's formula blocks
//   Résultats détaillés   secondary results of the historical engine
//   Remarques             its practical notes, each said once
//   Notions               the glossary of the tool
// They are drawn one step below a section (mobile.css, .subsection). What the instrument
// replaced — the Suite's empty field rows, its Compute buttons, its prompts — is hidden.
function labtoolsSubsection(explanation,key,title){
 let section=explanation.querySelector(':scope > details.subsection[data-subsection="'+key+'"]');
 if(section)return section;
 section=document.createElement('details');section.className='subsection';section.dataset.subsection=key;
 const summary=document.createElement('summary');summary.textContent=title;section.append(summary);
 explanation.append(section);
 return section;
}
// The note that sat under a figure, now first in « Formules et détails » (same series, « Tous
// les outils » : « déplacer ces commentaires dans la section Formules et détails »).
function labtoolsFigureReading(explanation){return labtoolsSubsection(explanation,'reading','Lecture du schéma');}
const LabtoolsSubsectionOrder=['reading','formulas','results','remarks','notions'];
function labtoolsOrganizeDetails(explanation){
 if(!explanation||explanation.dataset.organized)return;
 explanation.dataset.organized='1';
 const children=()=>[...explanation.children].filter(child=>child.tagName!=='SUMMARY');
 const hasContent=element=>/\S/.test(element.textContent)||element.querySelector('input:not([type=hidden]),select,output,svg,img,canvas');
 for(const child of children()){
  if(child.matches('details.subsection'))continue;
  if(child.matches('.tool-title,.btn-row,button,.section-sep,.section-label')||child.matches('#sbs-out,#srs-out')){child.hidden=true;continue;}
  if(child.matches('details')&&child.querySelector(':scope > .tool-note')){
   const formulas=labtoolsSubsection(explanation,'formulas','Formules et hypothèses');
   formulas.append(...[...child.childNodes].filter(node=>node.nodeName!=='SUMMARY'));child.remove();continue;
  }
  if(child.matches('.tool-note')){labtoolsSubsection(explanation,'formulas','Formules et hypothèses').append(child);continue;}
  if(child.matches('details')&&child.querySelector(':scope > .glossary')){
   const notions=labtoolsSubsection(explanation,'notions','Notions');
   notions.append(...[...child.childNodes].filter(node=>node.nodeName!=='SUMMARY'));child.remove();continue;
  }
  if(child.matches('.fb-sub')){labtoolsSubsection(explanation,'formulas','Formules et hypothèses').append(child);continue;}
  if(child.matches('.small-note')&&!child.id){
   const remarks=labtoolsSubsection(explanation,'remarks','Remarques');
   // Said once: Étalement modal carried the same paragraph above and below its fields.
   const text=child.textContent.replace(/\s+/g,' ').trim();
   if([...remarks.querySelectorAll(':scope > .small-note')].some(other=>other.textContent.replace(/\s+/g,' ').trim()===text))child.hidden=true;
   remarks.append(child);continue;
  }
  if(!hasContent(child)){child.hidden=true;continue;}
  if(child.matches('p#export-help'))continue;
  labtoolsSubsection(explanation,'results','Résultats détaillés').append(child);
 }
 // Reading order, whatever order the Suite wrote its blocks in.
 for(const key of LabtoolsSubsectionOrder){const section=explanation.querySelector(':scope > details.subsection[data-subsection="'+key+'"]');if(section)explanation.append(section);}
 const help=explanation.querySelector(':scope > #export-help');if(help)explanation.append(help);
 // A sub-section whose content is all hidden (a results box the instrument replaced) is
 // not offered: an empty « Résultats détaillés » would be a door onto nothing.
 // Judged by style, not by layout: inside a closed <details> nothing has a box.
 const shown=(node,stop)=>{for(let element=node.nodeType===1?node:node.parentElement;element&&element!==stop;element=element.parentElement)
  if(element.hidden||getComputedStyle(element).display==='none')return false;return true;};
 const shownText=section=>{const walker=document.createTreeWalker(section,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode())if(/\S/.test(node.nodeValue)&&node.parentElement.tagName!=='SUMMARY'&&shown(node,section))return true;
  return [...section.querySelectorAll('svg,img,canvas,mjx-container')].some(element=>shown(element,section));};
 const refresh=()=>{for(const section of explanation.querySelectorAll(':scope > details.subsection'))section.hidden=!shownText(section);};
 refresh();document.addEventListener('labtools-values',refresh);
}
if(typeof module!=='undefined'&&module.exports)module.exports={labtoolsOrganizeDetails,labtoolsSubsection,labtoolsFigureReading};
