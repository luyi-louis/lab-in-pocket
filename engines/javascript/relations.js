// Reciprocal equations, independent of the DOM. Quantities use each engine's base units.
// The newest edits are held; a missing or oldest quantity is solved. No rounded text is an input.
const LabtoolsRelations = (() => {
  const C = 299792458, H = 6.62607015e-34, EV = 1.602176634e-19;
  function checked(value) {
    if(!Number.isFinite(value)) throw Error('Résultat hors domaine.');
    return value;
  }
  function positive(v) { if(!(v > 0)) throw Error('Valeur strictement positive attendue.'); return v; }
  function nonnegative(v) { if(!(v >= 0)) throw Error('Valeur positive ou nulle attendue.'); return v; }
  function interval(v,a,b) { if(!(v>=a && v<=b)) throw Error(`Valeur entre ${a} et ${b} attendue.`); return v; }
  const close = (a,b) => Math.abs(a-b) <= 1e-9*Math.max(Math.abs(a),Math.abs(b),1e-300);
  // A bounded logarithmic search detects multiple roots. Discontinuities are rejected
  // by substitution. Signed quantities opt in; positive lengths use the positive branch.
  function inverse(fn, expected, domain = [1e-30,1e30]) {
    const [lo,hi] = domain, samples = [lo,hi];
    if(lo <= 0 && hi >= 0) samples.push(0);
    for(let e=-30;e<=30;e+=.125) {
      const x=10**e;
      if(x>lo && x<hi)samples.push(x);
      if(-x>lo && -x<hi)samples.push(-x);
    }
    samples.sort((a,b)=>a-b);
    const roots=[];
    const add=x=>{if(!roots.some(r=>close(r,x)))roots.push(x);};
    const residual=x=>{try {const y=fn(x);return Number.isFinite(y)?y-expected:NaN;}catch{return NaN;}};
    let previous=null;
    for(const x of samples) {
      const f=residual(x);
      if(!Number.isFinite(f)){previous=null;continue;}
      if(f===0)add(x);
      if(previous && Math.sign(f)!==Math.sign(previous.f) && f!==0 && previous.f!==0) {
        let a=previous.x,b=x,fa=previous.f;
        for(let i=0;i<160;i++) {const m=a+(b-a)/2,fm=residual(m);if(!Number.isFinite(fm))break;if(fm===0){a=b=m;break;}if(Math.sign(fm)===Math.sign(fa)){a=m;fa=fm;}else b=m;}
        const candidate=a+(b-a)/2;
        try { if(close(fn(candidate),expected))add(candidate); } catch {}
      }
      previous={x,f};
    }
    if(roots.length!==1)throw Error(roots.length?'Plusieurs solutions : précisez une autre grandeur.':'Aucune solution dans ce domaine.');
    return checked(roots[0]);
  }
  function equation(keys, output, forward, domains={}, inverses={}) {
    return {keys,output,solve(target,v) {
      let answer;
      if(target===output)answer=forward(v);
      else if(inverses[target])answer=inverses[target](v);
      else answer=inverse(x=>forward({...v,[target]:x}),v[output],domains[target]);
      checked(answer);
      if(domains[target])interval(answer,...domains[target]);
      if(target!==output && !close(forward({...v,[target]:answer}),v[output]))throw Error('Valeurs incompatibles.');
      return answer;
    }};
  }
  function product(keys, exponents, coefficient=1, domains={}) {
    return {keys,solve(target,v) {
      let result=typeof coefficient==='function'?coefficient():coefficient;
      for(let i=0;i<keys.length;i++)if(keys[i]!==target)result*=positive(v[keys[i]])**exponents[i];
      const power=exponents[keys.indexOf(target)];
      const answer=checked((1/result)**(1/power));
      if(domains[target])interval(answer,...domains[target]);
      return answer;
    }};
  }
  function solve(given, order, relations, source) {
    if(relations.solveState)return relations.solveState(given,order,source);
    const values={...given},held={...given},done=new Set(),locked=new Set(source?[source]:[]),errors=[],ranks=new Map();
    const rank=k=>ranks.get(k)??order.indexOf(k);
    for(let pass=0;pass<relations.length+1;pass++) {
      let progress=false;
      // A FALLBACK relation is the composition of others, written so that a quantity the
      // others cannot reach in one step is still reached (w₀ from λ, z and w(z), which
      // otherwise needs z_R first). It only ever FILLS a missing value, and only once no
      // ordinary relation can progress. Left to the rule below — every key present, so
      // recompute the oldest — it recomputed the oldest key of the composition, M², a
      // hidden constant, dropped it from the givens, and the gaussian beam computed
      // nothing after the first edit, without a word (third 22 November series).
      const pending=relations.filter(r=>!done.has(r)).sort((a,b)=>(a.fallback?1:0)-(b.fallback?1:0)||Math.max(...b.keys.map(rank))-Math.max(...a.keys.map(rank)));
      for(const r of pending) {
        const missing=r.keys.filter(k=>!Number.isFinite(values[k]));
        if(missing.length>1)continue;
        if(r.fallback&&missing.length!==1)continue;
        let candidates=r.keys.filter(k=>!locked.has(k));
        // Equivalent representations (e.g. D and β₂) exchange authority without
        // changing their shared physical parameter (wavelength). Missing values
        // still use the ordinary reciprocal equation, including a missing λ.
        if(r.preferredTargets && !missing.length) {
          const preferred=candidates.filter(k=>r.preferredTargets.includes(k));
          if(preferred.length)candidates=preferred;
        }
        // A CONSTANT OF THE MATERIAL YIELDS LAST — fourth 22 November series, Brillouin
        // threshold: « permettre de déterminer les paramètres manquants ». Given L, the MFD and
        // a threshold, the oldest key of L, α and L_eff was the proposed α, so the threshold
        // came back as α = 131,7 dB/km and the length the user asked about never moved.
        // lastTargets names the keys recomputed only when nothing else of the relation can be
        // (an attenuation, a gain coefficient, a linewidth): the length answers instead.
        if(r.lastTargets && !missing.length) {
          const rest=candidates.filter(k=>!r.lastTargets.includes(k));
          if(rest.length)candidates=rest;
        }
        const target=missing.length===1?missing[0]:candidates.sort((a,b)=>rank(a)-rank(b))[0];
        if(!target || locked.has(target))continue;
        done.add(r);
        try {
          const answer=r.solve(target,values);
          ranks.set(target,Math.max(...r.keys.filter(k=>k!==target).map(rank)));
          values[target]=answer;delete held[target];locked.add(target);progress=true;
        } catch(error) { delete values[target];errors.push({target,message:error.message});progress=true; }
        // A newly inferred value must propagate before an older branch is evaluated.
        break;
      }
      if(!progress)break;
    }
    return {values,given:held,errors};
  }
  return {C,H,EV,checked,positive,nonnegative,interval,inverse,equation,product,solve};
})();
if(typeof module!=='undefined')module.exports=LabtoolsRelations;
