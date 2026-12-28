// lab-in-pocket 0.6.0 — numerical diagnostics extracted from the preserved Photonics Toolbox.
// Original formulas/approximations: photonics_toolbox.html, fbBending/fbSpliceLoss/computeSnell/computePropTime.
// No DOM, storage, rendering, imported dataset or manufacturer preset belongs in this module.
const LipDiagnostics = (() => {
  const C = 299792458;
  class DiagnosticError extends Error {
    constructor(code, message) { super(message); this.name = 'DiagnosticError'; this.code = code; }
  }
  const fail = (code, message) => { throw new DiagnosticError(code, message); };
  const finite = (x, label) => Number.isFinite(x) ? x : fail('DOMAIN', label + ' doit être fini.');
  const positive = (x, label) => finite(x, label) > 0 ? x : fail('DOMAIN', label + ' doit être positif.');
  const nonnegative = (x, label) => finite(x, label) >= 0 ? x : fail('DOMAIN', label + ' doit être positif ou nul.');
  const range = (x, low, high, label) => finite(x, label) >= low && x <= high ? x : fail('DOMAIN', label + ' hors domaine.');
  const close = (a,b) => Math.abs(a-b) <= 1e-10 * Math.max(Math.abs(a),Math.abs(b),1e-300);
  const degrees = x => x * 180 / Math.PI;
  const radians = x => x * Math.PI / 180;

  function marcuseWaistRatio(v) {
    positive(v, 'V');
    return finite(0.65 + 1.619 / Math.pow(v, 1.5) + 2.879 / Math.pow(v, 6),'Approximation de Marcuse');
  }
  function modeField({coreRadiusMicrometres:a, numericalAperture:na, wavelengthMicrometres:lambda}) {
    positive(a,'Rayon du cœur'); positive(na,'NA'); positive(lambda,'Longueur d’onde');
    const normalizedFrequencyV = (2 * Math.PI * a * na) / lambda;
    return {normalizedFrequencyV, modeFieldDiameterMicrometres:finite(2 * marcuseWaistRatio(normalizedFrequencyV) * a,'MFD'),
      approximateModeCount:finite(normalizedFrequencyV * normalizedFrequencyV / 2,'Nombre de modes')};
  }

  // These polynomial/asymptotic approximations are preserved, not replaced by a new Bessel library.
  function J0(x) {
    if (x < 3) {
      const t=x/3,t2=t*t;
      return 1-2.2499997*t2+1.2656208*t2*t2-0.3163866*t2*t2*t2+0.0444479*Math.pow(t2,4)-0.0039444*Math.pow(t2,5)+0.00021*Math.pow(t2,6);
    }
    const f0=1-0.79788456/x/x,theta=x-Math.PI/4-0.07739*(1/x);
    return Math.sqrt(0.79788456/x)*Math.cos(theta)*f0;
  }
  function J1(x) {
    if(x<3) {
      const t=x/3,t2=t*t;
      return x*(0.5-0.56249985*t2+0.21093573*t2*t2-0.03954289*t2*t2*t2+0.00443319*Math.pow(t2,4)-0.00031761*Math.pow(t2,5)+0.0000109*Math.pow(t2,6));
    }
    const f1=1+0.79788456/x/x,theta=x-3*Math.PI/4-0.07739*(1/x);
    return Math.sqrt(0.79788456/x)*Math.cos(theta)*f1;
  }
  function K0(x) {
    if(x<=2) {
      const t=x/2,t2=t*t;
      return -(Math.log(t)+0.57721566)+0.42278420*t2+0.23069756*t2*t2+0.03488590*t2*t2*t2+0.00262698*Math.pow(t2,4)+0.0001075*Math.pow(t2,5)+2.74e-6*Math.pow(t2,6);
    }
    const t=2/x;
    return Math.exp(-x)/Math.sqrt(x)*(1.25331414-0.07832358*t+0.02189568*t*t-0.01062446*t*t*t+0.00587872*Math.pow(t,4)-0.00251540*Math.pow(t,5)+0.00053208*Math.pow(t,6));
  }
  function K1(x) {
    if(x<=2) {
      const t=x/2,t2=t*t;
      return 1/x+x*(Math.log(t)+0.57721566-0.5)-(-0.57721566+0.30273178)*x+x*x*x*(0.03731562/4)
        +(1/x)*(0.15443144-0.67278579*t2-0.18156897*t2*t2-0.01919402*t2*t2*t2-0.00110404*Math.pow(t2,4)-4.686e-5*Math.pow(t2,5));
    }
    const t=2/x;
    return Math.exp(-x)/Math.sqrt(x)*(1.25331414+0.23498619*t-0.03655620*t*t+0.01504268*t*t*t-0.00780353*Math.pow(t,4)+0.00325614*Math.pow(t,5)-0.00068245*Math.pow(t,6));
  }

  function bending({coreRadiusMicrometres, numericalAperture:na, wavelengthNanometres,
    bendRadiusMetres:R, turns:N=1, claddingIndex:ncl=1.444, stressFactor=1.28}) {
    const a=positive(coreRadiusMicrometres,'Rayon du cœur')*1e-6,lam=positive(wavelengthNanometres,'Longueur d’onde')*1e-9;
    positive(na,'NA'); positive(R,'Rayon de courbure'); nonnegative(N,'Nombre de tours'); positive(ncl,'Indice de gaine'); positive(stressFactor,'Facteur de contrainte');
    const nco=Math.sqrt(ncl*ncl+na*na),k0=2*Math.PI/lam,V=k0*a*na;
    for(const value of [a,lam,nco,k0,V])positive(value,'Paramètre de courbure');
    const base={normalizedFrequencyV:V,coreIndex:nco,claddingIndex:ncl,bendRadiusMetres:R,turns:N,stressFactor};
    if(V>=2.405)return {...base,status:'multimode'};
    function residual(beta) {
      const kap2=k0*k0*nco*nco-beta*beta,gam2=beta*beta-k0*k0*ncl*ncl;
      if(kap2<=0||gam2<=0)return NaN;
      const kap=Math.sqrt(kap2),gam=Math.sqrt(gam2),ka=kap*a,ga=gam*a;
      const j0=J0(ka),j1=J1(ka),k0v=K0(ga),k1=K1(ga);
      if(Math.abs(j0)<1e-30||Math.abs(k0v)<1e-30)return NaN;
      return kap*j1/j0-gam*k1/k0v;
    }
    let bLo=k0*ncl*(1+1e-8),bHi=k0*nco*(1-1e-8),fLo=residual(bLo),fHi=residual(bHi),beta;
    let eigenvalueMethod='bisection';
    if(!isFinite(fLo)||!isFinite(fHi)||fLo*fHi>0) {
      beta=k0*(0.5*(nco+ncl));eigenvalueMethod='midpoint-fallback';
    } else {
      for(let i=0;i<120;i++) {
        const bMid=(bLo+bHi)/2,fMid=residual(bMid);
        if(!isFinite(fMid)||Math.abs(bHi-bLo)<1e-3){beta=bMid;break;}
        if(fLo*fMid<=0){bHi=bMid;fHi=fMid;}else{bLo=bMid;fLo=fMid;}
        beta=bMid;
      }
    }
    const kap2=k0*k0*nco*nco-beta*beta,gam2=beta*beta-k0*k0*ncl*ncl;
    const kap=Math.sqrt(Math.max(kap2,0)),gam=Math.sqrt(Math.max(gam2,0));
    const resolved={...base,eigenvalueMethod,betaPerMetre:beta,kappaPerMetre:kap,gammaPerMetre:gam,effectiveIndex:beta/k0};
    if(gam<1e2)return {...resolved,status:'weakly-guided'};
    const effectiveRadiusMetres=stressFactor*R;
    const exponent=(-2*Math.pow(gam,3)*effectiveRadiusMetres)/(3*beta*beta);
    const prefactor=(Math.sqrt(Math.PI)*kap*kap)/(Math.pow(gam,1.5)*beta*Math.sqrt(2));
    const attenuationNepersPerMetre=prefactor*Math.exp(exponent);
    const attenuationDbPerMetre=attenuationNepersPerMetre*10*Math.log10(Math.E);
    const lossDbPerTurn=attenuationDbPerMetre*(2*Math.PI*R),lossDbTotal=lossDbPerTurn*N;
    for(const value of [attenuationDbPerMetre,lossDbPerTurn,lossDbTotal])finite(value,'Résultat de courbure');
    return {...resolved,status:'guided',effectiveRadiusMetres,attenuationNepersPerMetre,attenuationDbPerMetre,lossDbPerTurn,lossDbTotal,
      attenuationPrefactorDbPerMetre:prefactor*10*Math.log10(Math.E),radiusDecayPerMetre:2*Math.pow(gam,3)*stressFactor/(3*beta*beta)};
  }

  function splice({mfd1Micrometres:mfd1,mfd2Micrometres:mfd2,wavelengthMicrometres:lambda,
    offsetMicrometres:d=0,angleDegrees:angle=0,processLossDb:process=0,pm1=false,pm2=false,pmAngleDegrees:pmAngle=0,phaseIndex:n=1.468}) {
    positive(mfd1,'MFD₁');positive(mfd2,'MFD₂');positive(lambda,'Longueur d’onde');positive(n,'Indice de phase');
    nonnegative(d,'Décalage');nonnegative(angle,'Inclinaison');nonnegative(process,'Perte de procédé');nonnegative(pmAngle,'Angle PM');
    if(typeof pm1!=='boolean'||typeof pm2!=='boolean')fail('DOMAIN','Les états PM doivent être booléens.');
    const w1=mfd1/2,w2=mfd2/2,w=(w1+w2)/2;
    const etaMFD=Math.pow((2*w1*w2)/(w1*w1+w2*w2),2),lossMismatchDb=-10*Math.log10(etaMFD);
    const lossOffsetDb=d>0?4.343*Math.pow(d/w,2):0;
    const lossAngleDb=angle>0?4.343*Math.pow(Math.PI*n*w*radians(angle)/lambda,2):0;
    let lossPmDb=0,extinctionRatioDb=null,pmAngleUsedDegrees=0;
    if(pm1&&pm2&&pmAngle>0) {
      pmAngleUsedDegrees=((pmAngle%360)+360)%360;
      const theta=radians(pmAngleUsedDegrees),c2=Math.cos(theta)*Math.cos(theta),t2=Math.tan(theta)*Math.tan(theta);
      lossPmDb=c2>0?-10*Math.log10(c2):Infinity;
      extinctionRatioDb=t2>0?-10*Math.log10(t2):Infinity;
    }
    const lossProcessDb=process>0?process:0,totalLossDb=lossMismatchDb+lossOffsetDb+lossAngleDb+lossPmDb+lossProcessDb;
    finite(totalLossDb,'Perte de soudure');
    const couplingEfficiency=Math.pow(10,-totalLossDb/10),lostPercent=(1-couplingEfficiency)*100;
    return {mfd1Micrometres:mfd1,mfd2Micrometres:mfd2,averageModeRadiusMicrometres:w,
      lossMismatchDb,lossOffsetDb,lossAngleDb,lossPmDb,lossProcessDb,totalLossDb,couplingEfficiency,lostPercent,
      pmAngleUsedDegrees,extinctionRatioDb,bothPm:pm1&&pm2,mixedPm:pm1!==pm2};
  }

  function fresnel({incidentIndex:n1,transmittedIndex:n2,incidentDegrees:angle}) {
    positive(n1,'Indice incident');positive(n2,'Indice transmis');range(angle,0,90,'Angle incident');
    const thi=radians(angle),sinI=Math.sin(thi),cosI=Math.cos(thi);
    const brewsterDegrees=degrees(Math.atan2(n2,n1)),criticalDegrees=n1>n2?degrees(Math.asin(n2/n1)):null;
    const sinT=(n1/n2)*sinI,totalInternalReflection=sinT>1;
    let reflectanceS,reflectanceP,reflectance,transmittance,transmittedDegrees;
    if(totalInternalReflection){reflectanceS=reflectanceP=reflectance=1;transmittance=0;transmittedDegrees=null;}
    else {
      const transmitted=Math.asin(sinT),cosT=Math.cos(transmitted);
      transmittedDegrees=degrees(transmitted);
      const rs=(n1*cosI-n2*cosT)/(n1*cosI+n2*cosT),rp=(n1*cosT-n2*cosI)/(n1*cosT+n2*cosI);
      reflectanceS=rs*rs;reflectanceP=rp*rp;reflectance=.5*(reflectanceS+reflectanceP);transmittance=1-reflectance;
    }
    for(const value of [reflectanceS,reflectanceP,reflectance,transmittance])finite(value,'Coefficient de Fresnel');
    return {incidentDegrees:angle,transmittedDegrees,brewsterDegrees,criticalDegrees,totalInternalReflection,
      reflectanceS,reflectanceP,reflectance,transmittance};
  }

  function propagation({coreIndex:n1,lengthMetres,axialSeconds,numericalAperture:na=null}) {
    positive(n1,'Indice de cœur');
    if(lengthMetres!==undefined&&axialSeconds!==undefined)fail('OVERDETERMINED','Donnez une longueur ou un temps axial, pas les deux.');
    let L,t;
    if(axialSeconds!==undefined){t=positive(axialSeconds,'Temps axial');L=t*C/n1;}
    else{L=positive(lengthMetres,'Longueur');t=n1*L/C;}
    positive(L,'Longueur calculée');positive(t,'Temps calculé');
    const result={coreIndex:n1,lengthMetres:L,axialSeconds:t,vacuumSpeedMetresPerSecond:C,velocityMetresPerSecond:C/n1,delayPerMetreSeconds:n1/C,modal:null,modalStatus:'not-requested'};
    positive(result.velocityMetresPerSecond,'Vitesse');positive(result.delayPerMetreSeconds,'Retard par mètre');
    if(na!==null&&na!==undefined) {
      nonnegative(na,'NA');
      if(na>=n1)return {...result,modalStatus:'invalid-aperture'};
      const n2=Math.sqrt(n1*n1-na*na),spread=(L*n1/C)*(n1-n2)/n2;
      positive(n2,'Indice de gaine calculé');nonnegative(spread,'Étalement calculé');finite(t+spread,'Temps du rayon extrême');
      result.modal={claddingIndex:n2,modalSpreadSeconds:spread,extremeRaySeconds:t+spread,criticalDegrees:degrees(Math.asin(n2/n1))};
      result.modalStatus='computed';
    }
    return result;
  }

  function solveSplice(target,values,options={}) {
    const expected=nonnegative(values.totalLossDb,'Perte totale'),input={...values};delete input.totalLossDb;
    if(!['offsetMicrometres','angleDegrees','processLossDb','pmAngleDegrees','wavelengthMicrometres'].includes(target))fail('UNSUPPORTED_INVERSE','Choisissez un décalage, un angle, une longueur d’onde ou une perte de procédé.');
    if(target==='pmAngleDegrees'&&(!values.pm1||!values.pm2))fail('AMBIGUOUS','L’angle PM ne détermine aucune perte sans deux fibres PM.');
    if(target==='pmAngleDegrees'&&options.pmBranch!=='0-90')fail('AMBIGUOUS','Angle PM périodique : précisez la branche 0–90°.');
    let baseline;
    if(target==='wavelengthMicrometres')baseline=splice({...input,wavelengthMicrometres:1,angleDegrees:0});
    else baseline=splice({...input,[target]:0});
    let remainder=expected-baseline.totalLossDb;
    if(remainder<0&&!close(expected,baseline.totalLossDb))fail('NO_SOLUTION','La perte demandée est inférieure aux autres contributions.');
    remainder=Math.max(0,remainder);
    const w=baseline.averageModeRadiusMicrometres,n=values.phaseIndex??1.468;
    let answer;
    if(target==='processLossDb')answer=remainder;
    if(target==='offsetMicrometres')answer=w*Math.sqrt(remainder/4.343);
    if(target==='angleDegrees')answer=degrees(Math.sqrt(remainder/4.343)*positive(values.wavelengthMicrometres,'Longueur d’onde')/(Math.PI*n*w));
    if(target==='pmAngleDegrees')answer=degrees(Math.acos(Math.sqrt(Math.pow(10,-remainder/10))));
    if(target==='wavelengthMicrometres') {
      if(!(values.angleDegrees>0)||remainder===0)fail('AMBIGUOUS','La perte angulaire doit être non nulle pour déterminer la longueur d’onde.');
      answer=Math.PI*n*w*radians(values.angleDegrees)/Math.sqrt(remainder/4.343);
    }
    finite(answer,'Solution');
    if(!close(splice({...input,[target]:answer}).totalLossDb,expected))fail('NO_SOLUTION','Résultat inverse non représentable.');
    return answer;
  }

  function solveBending(target,values,options={}) {
    const sample=bending({...values,bendRadiusMetres:target==='bendRadiusMetres'?1:values.bendRadiusMetres,turns:1});
    if(sample.status!=='guided')fail('MODEL_DOMAIN','Le modèle de courbure ne donne pas de perte dans ce domaine.');
    if(target==='turns') {
      const expected=nonnegative(values.lossDbTotal,'Perte totale');
      if(sample.lossDbPerTurn===0)fail(expected===0?'AMBIGUOUS':'NO_SOLUTION','Perte par tour nulle ou sous la précision numérique.');
      return finite(expected/sample.lossDbPerTurn,'Nombre de tours');
    }
    if(target!=='bendRadiusMetres')fail('UNSUPPORTED_INVERSE','Seuls le rayon de courbure et le nombre de tours sont inversés.');
    const A=positive(sample.attenuationPrefactorDbPerMetre,'Préfacteur'),b=positive(sample.radiusDecayPerMetre,'Décroissance');
    if(values.attenuationDbPerMetre!==undefined) {
      const expected=positive(values.attenuationDbPerMetre,'Atténuation par mètre'),answer=-Math.log(expected/A)/b;
      return positive(answer,'Rayon inverse');
    }
    let loss;
    if(values.lossDbPerTurn!==undefined)loss=positive(values.lossDbPerTurn,'Perte par tour');
    else loss=nonnegative(values.lossDbTotal,'Perte totale')/positive(values.turns??1,'Nombre de tours');
    const q=loss*b/(2*Math.PI*A),maximum=1/Math.E;
    if(q>maximum&&!close(q,maximum))fail('NO_SOLUTION','La perte dépasse le maximum de ce modèle.');
    if(close(q,maximum))return 1/b;
    if(!(q>0))fail('NO_SOLUTION','Une perte nulle ne détermine pas de rayon fini dans ce modèle.');
    if(!['tight','loose'].includes(options.radiusBranch))fail('AMBIGUOUS','Deux rayons possibles : précisez la branche tight ou loose.');
    let lo=options.radiusBranch==='tight'?0:1,hi=1;
    if(options.radiusBranch==='loose'){hi=2;while(hi*Math.exp(-hi)>q&&hi<2048)hi*=2;}
    const increasing=options.radiusBranch==='tight';
    for(let i=0;i<160;i++) {const mid=(lo+hi)/2,y=mid*Math.exp(-mid);if((y<q)===increasing)lo=mid;else hi=mid;}
    const answer=(lo+hi)/2/b;
    const check=bending({...values,bendRadiusMetres:answer,turns:1}).lossDbPerTurn;
    if(!close(check,loss))fail('NO_SOLUTION','Rayon inverse hors de la précision du modèle.');
    return positive(answer,'Rayon inverse');
  }

  function solvePropagation(target,values) {
    const n=values.coreIndex,L=values.lengthMetres,t=values.axialSeconds,spread=values.modalSpreadSeconds;
    if(target==='coreIndex') {
      if(t!==undefined)return positive(positive(t,'Temps axial')*C/positive(L,'Longueur'),'Indice calculé');
      const na=nonnegative(values.numericalAperture,'NA'),expected=nonnegative(spread,'Étalement');positive(L,'Longueur');
      if(na===0)fail(expected===0?'AMBIGUOUS':'NO_SOLUTION','NA nulle : aucun étalement ne détermine l’indice.');
      if(expected===0)fail('NO_SOLUTION','Un étalement nul ne donne pas d’indice fini pour une NA non nulle.');
      const at=index=>propagation({coreIndex:index,lengthMetres:L,numericalAperture:na}).modal.modalSpreadSeconds;
      let low=na*(1+Number.EPSILON),high=na*2;
      if(at(low)<expected)fail('NO_SOLUTION','Étalement hors de la précision numérique près de NA.');
      for(let i=0;at(high)>expected&&i<1024;i++)high*=2;
      for(let i=0;i<160;i++){const mid=(low+high)/2;if(at(mid)>expected)low=mid;else high=mid;}
      const answer=(low+high)/2;
      if(!close(at(answer),expected))fail('NO_SOLUTION','Indice inverse hors de la précision du modèle.');
      return answer;
    }
    positive(n,'Indice de cœur');
    if(target==='lengthMetres'&&t!==undefined)return positive(positive(t,'Temps axial')*C/n,'Longueur calculée');
    if(target==='lengthMetres') {
      const perMetre=propagation({coreIndex:n,lengthMetres:1,numericalAperture:values.numericalAperture});
      if(perMetre.modalStatus!=='computed')fail('DOMAIN','NA nécessaire et inférieure à l’indice de cœur.');
      if(perMetre.modal.modalSpreadSeconds===0)fail('AMBIGUOUS','NA nulle : aucun étalement ne détermine la longueur.');
      return positive(positive(spread,'Étalement')/perMetre.modal.modalSpreadSeconds,'Longueur calculée');
    }
    if(target==='numericalAperture') {
      const axial=propagation({coreIndex:n,lengthMetres:positive(L,'Longueur')}).axialSeconds;
      const ratio=1+nonnegative(spread,'Étalement')/axial,n2=n/ratio,answer=Math.sqrt(n*n-n2*n2);
      if(spread>0&&answer===0)fail('NO_SOLUTION','Étalement sous la précision numérique.');
      range(answer,0,n,'NA calculée');
      if(answer===n)fail('NO_SOLUTION','NA inverse hors de la précision près de l’indice de cœur.');
      if(!close(propagation({coreIndex:n,lengthMetres:L,numericalAperture:answer}).modal.modalSpreadSeconds,spread))fail('NO_SOLUTION','NA inverse hors de la précision du modèle.');
      return answer;
    }
    const result=propagation({coreIndex:n,lengthMetres:L,numericalAperture:values.numericalAperture});
    if(target==='axialSeconds')return result.axialSeconds;
    if(target==='modalSpreadSeconds'&&result.modalStatus==='computed')return result.modal.modalSpreadSeconds;
    if(target==='extremeRaySeconds'&&result.modalStatus==='computed')return result.modal.extremeRaySeconds;
    fail('UNSUPPORTED_INVERSE','Grandeur de propagation non résolue.');
  }

  function bisect(fn,expected,lo,hi) {
    const a=fn(lo),b=fn(hi);
    if(close(a,b))fail('AMBIGUOUS','Le résultat ne détermine pas un angle unique.');
    if(expected<Math.min(a,b)&&!close(expected,Math.min(a,b))||expected>Math.max(a,b)&&!close(expected,Math.max(a,b)))fail('NO_SOLUTION','Coefficient hors de cette branche.');
    if(close(expected,a))return lo;if(close(expected,b))return hi;
    for(let i=0;i<100;i++){const mid=(lo+hi)/2;if((fn(mid)<expected)===(a<b))lo=mid;else hi=mid;}
    const answer=(lo+hi)/2;if(!close(fn(answer),expected))fail('NO_SOLUTION','Angle inverse hors précision.');return answer;
  }
  function solveFresnel(target,values,options={}) {
    const n1=values.incidentIndex,n2=values.transmittedIndex;
    if(target==='incidentIndex'||target==='transmittedIndex') {
      let ratio;
      if(values.brewsterDegrees!==undefined){const angle=range(values.brewsterDegrees,0,90,'Angle de Brewster');if(angle===0||angle===90)fail('DOMAIN','Angle de Brewster strictement entre 0° et 90°.');ratio=Math.tan(radians(angle));}
      else if(values.criticalDegrees!==undefined){const angle=range(values.criticalDegrees,0,90,'Angle critique');if(angle===0||angle===90)fail('DOMAIN','Angle critique strictement entre 0° et 90°.');ratio=Math.sin(radians(angle));}
      else fail('UNSUPPORTED_INVERSE','Donnez un angle de Brewster ou critique pour résoudre un indice.');
      return positive(target==='transmittedIndex'?positive(n1,'Indice incident')*ratio:positive(n2,'Indice transmis')/ratio,'Indice calculé');
    }
    if(target!=='incidentDegrees')fail('UNSUPPORTED_INVERSE','Cette grandeur se lit dans le résultat direct de Fresnel.');
    positive(n1,'Indice incident');positive(n2,'Indice transmis');
    if(values.transmittedDegrees!==undefined) {
      const s=n2/n1*Math.sin(radians(range(values.transmittedDegrees,0,90,'Angle transmis')));
      if(s>1)fail('NO_SOLUTION','Aucun angle incident pour cette réfraction.');return degrees(Math.asin(s));
    }
    const key=['reflectanceS','reflectanceP','reflectance'].find(k=>values[k]!==undefined);
    if(!key)fail('UNSUPPORTED_INVERSE','Donnez un coefficient de réflexion.');
    const expected=range(values[key],0,1,'Réflectance');
    if(n1===n2)fail(expected===0?'AMBIGUOUS':'NO_SOLUTION','Indices égaux : aucun angle ne se déduit de la réflexion.');
    if(expected===1){if(n1>n2)fail('AMBIGUOUS','La réflexion totale correspond à plusieurs angles.');return 90;}
    const upper=n1>n2?degrees(Math.asin(n2/n1)):90,brewster=degrees(Math.atan2(n2,n1));
    const fn=angle=>fresnel({incidentIndex:n1,transmittedIndex:n2,incidentDegrees:angle})[key];
    if(key==='reflectanceP') {
      if(expected===0)return brewster;
      const normal=fn(0);
      if(expected<=normal&&!options.angleBranch)fail('AMBIGUOUS','Deux angles possibles autour de Brewster.');
      if(options.angleBranch&& !['below-brewster','above-brewster'].includes(options.angleBranch))fail('DOMAIN','Branche de Fresnel inconnue.');
      return options.angleBranch==='below-brewster'?bisect(fn,expected,0,brewster):bisect(fn,expected,brewster,upper);
    }
    return bisect(fn,expected,0,upper);
  }
  function solve(kind,target,values,options={}) {
    const fn={bending:solveBending,splice:solveSplice,fresnel:solveFresnel,propagation:solvePropagation}[kind];
    if(!fn)fail('UNKNOWN_MODEL','Diagnostic inconnu.');return fn(target,values,options);
  }
  return {version:'0.6.0',DiagnosticError,marcuseWaistRatio,modeField,bending,splice,fresnel,propagation,solve};
})();
if(typeof module!=='undefined')module.exports=LipDiagnostics;
