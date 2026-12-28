// Pure-engine adapters for preserved historical HTML renderers; generated once and maintained here.
// Extraction source SHA-256: a1db1a563c405e03a1b74bbbb40a6447faa1f45e60d41e03764e62e12814bf4f
// Import replacement names are the exported functions below. Remove original Bessel/Marcuse helpers and FB_NCL.
function computeSnell() {
  const out = document.getElementById('res-snell');
  const n1  = parseFloat(document.getElementById('sn-n1').value);
  const n2  = parseFloat(document.getElementById('sn-n2').value);
  const thi_deg = parseFloat(document.getElementById('sn-theta').value);

  if (!isFinite(n1) || !isFinite(n2) || n1 <= 0 || n2 <= 0 ||
      !isFinite(thi_deg) || thi_deg < 0 || thi_deg > 90) {
    out.innerHTML = `<div class="empty-state">Enter n₁, n₂ and an angle in 0–90° — results update live.</div>`;
    return;
  }

  const calculation=LipDiagnostics.fresnel({incidentIndex:n1,transmittedIndex:n2,incidentDegrees:thi_deg});
  const {brewsterDegrees:thB_deg,totalInternalReflection:tir,reflectanceS:Rs,reflectanceP:Rp,reflectance:R,transmittance:T}=calculation;
  const thc_deg=calculation.criticalDegrees??NaN,tht_deg=calculation.transmittedDegrees??NaN;

  let p, pt;
  if (tir) {
    p = 'bad'; pt = `Total internal reflection (θ ≥ θ_c = ${fmtNum(thc_deg)}°)`;
  } else if (Math.abs(thi_deg - thB_deg) < 0.05) {
    p = 'ok';  pt = `At Brewster angle — R_p ≈ 0, reflected light fully s-polarised`;
  } else {
    p = 'ok';  pt = 'Refraction (partial reflection)';
  }

  const critCard = isFinite(thc_deg)
    ? kpiCard('Critical angle θ_c', fmtUnit(thc_deg, '°'), 'TIR beyond this (n₁ > n₂)')
    : kpiCard('Critical angle θ_c', '—', 'n₁ ≤ n₂ → no TIR');

  out.innerHTML = `
    ${pill(p, pt)}
    <div class="kpi-grid cols3" style="margin-top:0.5rem;">
      ${kpiCard('Refracted angle θ_t', tir ? '— (TIR)' : fmtUnit(tht_deg, '°'), 'n₁sinθ_i = n₂sinθ_t')}
      ${kpiCard('Brewster angle θ_B', fmtUnit(thB_deg, '°'), 'R_p = 0')}
      ${critCard}
    </div>
    <hr class="section-sep">
    <div class="section-label">Power coefficients</div>
    <div class="kpi-grid cols3">
      ${kpiCard('R_s (s / TE)', fmtUnit(Rs * 100, '%'))}
      ${kpiCard('R_p (p / TM)', fmtUnit(Rp * 100, '%'))}
      ${kpiCard('R (unpolarised)', fmtUnit(R * 100, '%'), 'T = ' + fmtNum(T * 100) + ' %')}
    </div>
  `;
  MathJax.typesetPromise([out]);
}

function fbMarcuse(a_um, na, lam_um) {
  const out = document.getElementById('res-marcuse');
  if (!isFinite(a_um)||!isFinite(na)||!isFinite(lam_um)||a_um<=0||na<=0||lam_um<=0) {
    out.innerHTML = `<div class="empty-state">Enter a, NA and λ above — results update live.</div>`;
    return;
  }
  const {normalizedFrequencyV:V,modeFieldDiameterMicrometres:mfd_um,approximateModeCount:M_tot}=
    LipDiagnostics.modeField({coreRadiusMicrometres:a_um,numericalAperture:na,wavelengthMicrometres:lam_um});

  const modes = ['LP01'];
  if (V >= 2.405) modes.push('LP11');
  if (V >= 3.832) modes.push('LP02', 'LP21');
  if (V >= 5.136) modes.push('LP31');
  const moreNote = V >= 5.52 ? ' <span style="color:var(--bad)">+ more (list incomplete)</span>' : '';

  let p = 'warn', pt = 'Multimode (partial list)';
  if (V < 0.8)        { p = 'warn'; pt = 'V very low — check units'; }
  else if (V < 2.405) { p = 'ok';   pt = 'Single-mode (LP01 only)'; }
  else if (V < 5.52)  { p = 'warn'; pt = 'Few-mode'; }

  out.innerHTML = `
    ${pill(p, pt)}
    <div class="kpi-grid cols3" style="margin-top:0.5rem;">
      ${kpiCard('MFD (Marcuse)', fmtUnit(mfd_um, 'µm'))}
      ${kpiCard('V-number', fmtNum(V))}
      ${kpiCard('Mode count — \\(M \\approx V^2/2\\)', fmtNum(M_tot))}
    </div>
    <hr class="section-sep">
    <div class="section-label">Guided modes (LP cutoff thresholds)</div>
    <div style="font-size:0.82rem;">${modes.map(m=>`<code>${m}</code>`).join('&ensp;·&ensp;')}${moreNote}</div>`;
  MathJax.typesetPromise([out]);
}

function fbBending(a_um, na, lam_nm) {
  const out = document.getElementById('res-bending');

  const a   = a_um  * 1e-6;   
  const lam = lam_nm * 1e-9;  
  const R   = parseFloat(document.getElementById('fb-R').value) * parseFloat(document.getElementById('fb-RUnit').value);
  const N   = parseFloat(document.getElementById('fb-N').value) || 1;

  if ([a,na,lam,R].some(v => !isFinite(v) || v <= 0)) {
    out.innerHTML = `<div class="empty-state">Enter a, NA, λ and a bend radius R — results update live.</div>`;
    return;
  }

  const calculation=LipDiagnostics.bending({coreRadiusMicrometres:a_um,numericalAperture:na,wavelengthNanometres:lam_nm,bendRadiusMetres:R,turns:N});
  const {normalizedFrequencyV:V,coreIndex:nco,effectiveIndex:neff,gammaPerMetre:gam,effectiveRadiusMetres:Reff,
    attenuationDbPerMetre:alpha_dB_m,lossDbPerTurn:alpha_dB_turn,lossDbTotal:alpha_dB_N}=calculation;
  if(calculation.status==='multimode') {
    out.innerHTML = `${pill('warn','Multimode warning')}<div class="small-note" style="margin-top:0.5rem;">V = ${fmtNum(V)} ≥ 2.405 — the Marcuse LP01 bend formula is not reliable for multimode fibre. Reduce a or NA, or increase λ.</div>`;
    return;
  }
  if(calculation.status==='weakly-guided') {
    out.innerHTML = `${pill('bad','Weakly guided')}<div class="small-note" style="margin-top:0.5rem;">γ ≈ 0 — the mode is barely guided. The Marcuse formula diverges; bending loss is essentially total for any finite bend radius.</div>`;
    return;
  }

  let p = 'ok', pt = 'Guided';
  if (alpha_dB_turn > 10)       { p = 'bad';  pt = 'Severe loss (>10 dB/turn)'; }
  else if (alpha_dB_turn > 1)   { p = 'warn'; pt = 'Significant loss (>1 dB/turn)'; }
  else if (alpha_dB_turn > 0.1) { p = 'warn'; pt = 'Moderate loss (>0.1 dB/turn)'; }

  out.innerHTML = `
    ${pill(p, pt)}
    <div class="kpi-grid" style="margin-top:0.5rem;">
      ${kpiCard('V-number', fmtNum(V))}
      ${kpiCard('n_co (derived)', fmtNum(nco))}
      ${kpiCard('n_eff (LP01)', fmtNum(neff))}
      ${kpiCard('γ (evanescent decay)', fmtNum(gam/1000) + ' mm⁻¹')}
      ${kpiCard('R_eff (with stress)', fmtUnit(Reff*1e3,'mm'))}
      ${kpiCard('α (dB/m)', fmtNum(alpha_dB_m))}
      ${kpiCard('Loss per turn', fmtNum(alpha_dB_turn) + ' dB/turn')}
      ${kpiCard('Loss for ' + fmtNum(N) + ' turn(s)', fmtNum(alpha_dB_N) + ' dB')}
    </div>`;
  MathJax.typesetPromise([out]);
}

function fbResolveMFD2(lam_um) {
  const mode = document.getElementById('fb-src2').value;
  if (mode === 'params') {
    const a  = parseFloat(document.getElementById('fb-a2').value);
    const na = parseFloat(document.getElementById('fb-na2').value);
    if (!isFinite(a) || !isFinite(na) || !isFinite(lam_um) || a <= 0 || na <= 0 || lam_um <= 0) return null;
    return LipDiagnostics.modeField({coreRadiusMicrometres:a,numericalAperture:na,wavelengthMicrometres:lam_um}).modeFieldDiameterMicrometres;
  }
  const mfd = parseFloat(document.getElementById('fb-mfd2').value);
  return (isFinite(mfd) && mfd > 0) ? mfd : null;
}

function fbSpliceLoss(a_um, na, lam_um) {
  const out = document.getElementById('res-mfd-loss');

  
  let mfd1 = null;
  if (isFinite(a_um) && isFinite(na) && isFinite(lam_um) && a_um>0 && na>0 && lam_um>0) {
    mfd1 = LipDiagnostics.modeField({coreRadiusMicrometres:a_um,numericalAperture:na,wavelengthMicrometres:lam_um}).modeFieldDiameterMicrometres;
  }
  const mfd2 = fbResolveMFD2(lam_um);

  const pm1 = document.getElementById('fb-pm1').value === '1';
  const pm2 = document.getElementById('fb-pm2').value === '1';
  const bothPM  = pm1 && pm2;
  const mixedPM = pm1 !== pm2;
  document.getElementById('fb-pmangle-field').style.opacity = bothPM ? '1' : '0.5';

  if (mfd1 === null || mfd2 === null) {
    out.innerHTML = `<div class="empty-state">Fibre 1 needs a, NA & λ above; set Fibre 2 (MFD directly, or core radius + NA) — results update live.</div>`;
    return;
  }

  const d_um=parseFloat(document.getElementById('fb-offset').value);
  const th_deg=parseFloat(document.getElementById('fb-angle').value);
  const L_spl=parseFloat(document.getElementById('fb-splice').value);
  const pm_deg=parseFloat(document.getElementById('fb-pmangle').value);
  // Optional historical fields treat absent/nonpositive values as zero.
  const nonnegativeInput=value=>isFinite(value)&&value>0?value:0;
  const calculation=LipDiagnostics.splice({mfd1Micrometres:mfd1,mfd2Micrometres:mfd2,wavelengthMicrometres:lam_um,
    offsetMicrometres:nonnegativeInput(d_um),angleDegrees:nonnegativeInput(th_deg),processLossDb:nonnegativeInput(L_spl),
    pm1,pm2,pmAngleDegrees:nonnegativeInput(pm_deg)});
  const {averageModeRadiusMicrometres:w,lossMismatchDb:L_mfd,lossOffsetDb:L_off,lossAngleDb:L_ang,lossPmDb:L_pm,
    lossProcessDb:L_process,totalLossDb:L_total,couplingEfficiency:eta_tot,lostPercent:lossPct,
    pmAngleUsedDegrees:pmAngUsed,extinctionRatioDb:per}=calculation;

  let p = 'ok', pt = 'Negligible loss';
  if (L_total > 0.3) { p = 'warn'; pt = 'Noticeable loss'; }
  if (L_total > 1)   { p = 'bad';  pt = 'High loss'; }

  const mixedWarn = mixedPM
    ? `<div class="pill bad">PM ↔ non-PM: polarisation not maintained</div>` : '';
  const perLine = (bothPM && per !== null)
    ? `<div class="kpi-sub" style="margin-top:0.4rem;">Resulting polarisation extinction ratio PER ≈ ${isFinite(per) ? fmtNum(per) + ' dB' : '0 dB (axes crossed)'} at θ_PM = ${fmtNum(pmAngUsed)}°.</div>`
    : '';

  out.innerHTML = `
    <div class="total-box ${p}">
      <div>
        <div class="total-name">Total splice loss</div>
        <div class="total-sub">${pt}</div>
      </div>
      <div style="text-align:right;">
        <div class="total-val">${fmtNum(L_total)} dB</div>
        <div class="total-sub">η = ${fmtNum(eta_tot * 100)} % · ${fmtNum(lossPct)} % lost</div>
      </div>
    </div>
    ${mixedWarn ? mixedWarn + '<div style="margin-bottom:0.75rem;"></div>' : ''}
    <div class="kpi-grid">
      ${kpiCard('Power lost', fmtUnit(lossPct, '%'))}
      ${kpiCard('Coupling efficiency η', fmtUnit(eta_tot * 100, '%'))}
    </div>
    <hr class="section-sep">
    <div class="section-label">Resolved mode-field diameters</div>
    <div class="kpi-grid cols3">
      ${kpiCard('MFD₁ (shared fibre)', fmtUnit(mfd1, 'µm'), pm1 ? 'PM' : 'non-PM')}
      ${kpiCard('MFD₂', fmtUnit(mfd2, 'µm'), pm2 ? 'PM' : 'non-PM')}
      ${kpiCard('Avg mode radius w', fmtUnit(w, 'µm'))}
    </div>
    <hr class="section-sep">
    <div class="section-label">Loss breakdown</div>
    <div class="kpi-grid cols3">
      ${kpiCard('MFD mismatch — \\(L_\\mathrm{MFD}\\)', fmtUnit(L_mfd, 'dB'))}
      ${kpiCard('Lateral offset — \\(L_\\mathrm{offset}\\)', fmtUnit(L_off, 'dB'))}
      ${kpiCard('Angular tilt — \\(L_\\mathrm{angle}\\)', fmtUnit(L_ang, 'dB'))}
      ${kpiCard('PM axis — \\(L_\\mathrm{PM}\\)', isFinite(L_pm) ? fmtUnit(L_pm, 'dB') : '∞ dB', bothPM ? '' : 'n/a')}
      ${kpiCard('Splice process — \\(L_\\mathrm{splice}\\)', fmtUnit(L_process, 'dB'))}
    </div>
    ${perLine}
  `;
  MathJax.typesetPromise([out]);
}

function computePropTime() {
  if (_ptLock) return;
  const out = document.getElementById('res-proptime');
  const n1  = parseFloat(document.getElementById('pt-n').value);
  const na  = parseFloat(document.getElementById('pt-na').value);   

  if (!isFinite(n1) || n1 <= 0) {
    out.innerHTML = `<div class="empty-state">Enter a valid core index n₁ (default 1.468).</div>`;
    return;
  }

  const Lraw = parseFloat(document.getElementById('pt-L').value);
  const traw = parseFloat(document.getElementById('pt-t').value);
  const Lfac = parseFloat(document.getElementById('pt-LUnit').value);
  const tfac = parseFloat(document.getElementById('pt-tUnit').value);

  let calculation;
  const sourceValue=_ptSource==='t'?traw:Lraw;
  if(!isFinite(sourceValue)||sourceValue<=0) {
    out.innerHTML = `<div class="empty-state">Enter a fibre length or an axial delay (n₁ defaults to 1.468) — results update live. Add NA for the modal spread Δt.</div>`;
    return;
  }
  const input={coreIndex:n1,numericalAperture:isFinite(na)&&na>0?na:null};
  calculation=LipDiagnostics.propagation({...input,...(_ptSource==='t'?{axialSeconds:traw*tfac}:{lengthMetres:Lraw*Lfac})});
  const {lengthMetres:L_m,axialSeconds:t_s,vacuumSpeedMetresPerSecond:c_ms,velocityMetresPerSecond:v_ms,delayPerMetreSeconds:dpl}=calculation;
  _ptLock=true;
  if(_ptSource==='t')document.getElementById('pt-L').value=fmtNum(L_m/Lfac);
  else document.getElementById('pt-t').value=fmtNum(t_s/tfac);
  _ptLock=false;

  const fmtTime = t => t >= 1 ? fmtUnit(t, 's')
                     : t >= 1e-3 ? fmtUnit(t * 1e3, 'ms')
                     : t >= 1e-6 ? fmtUnit(t * 1e6, 'µs')
                     : t >= 1e-9 ? fmtUnit(t * 1e9, 'ns')
                     : fmtUnit(t * 1e12, 'ps');

  let modalHTML = '';
  const haveNA = isFinite(na) && na > 0;
  if (haveNA) {
    if (na >= n1) {
      modalHTML = `
        <hr class="section-sep">
        ${pill('bad', 'Invalid NA')}
        <div class="small-note" style="margin-top:0.4rem;">NA must be smaller than the core index n₁ (n₂ = √(n₁²−NA²) would be imaginary).</div>`;
    } else {
      const {claddingIndex:n2,modalSpreadSeconds:dt_s,extremeRaySeconds:tmax,criticalDegrees:thetaC}=calculation.modal;
      modalHTML = `
        <hr class="section-sep">
        <div class="section-label">Extreme ray (critical angle) — step-index modal spread</div>
        <div class="kpi-grid cols3">
          ${kpiCard('Modal spread Δt', fmtTime(dt_s), 'axis ↔ critical angle')}
          ${kpiCard('Extreme-ray time t_max', fmtTime(tmax), 't_axis + Δt')}
          ${kpiCard('Cladding index n₂', fmtNum(n2), 'θ_c = ' + fmtNum(thetaC) + '°')}
        </div>`;
    }
  }

  out.innerHTML = `
    ${pill('ok', 'On-axis time of flight')}
    <div class="kpi-grid cols3" style="margin-top:0.5rem;">
      ${kpiCard('Axial time t_axis', fmtTime(t_s), 't = n₁·L/c')}
      ${kpiCard('Velocity in fibre v', fmtNum(v_ms) + ' m/s', fmtNum(v_ms / c_ms * 100) + ' % of c')}
      ${kpiCard('Delay per length t/L', fmtNum(dpl * 1e9) + ' ns/m', fmtNum(dpl * 1e9) + ' µs/km')}
    </div>
    ${modalHTML}
  `;
  MathJax.typesetPromise([out]);
}

if(typeof module!=='undefined')module.exports={computeSnell,fbMarcuse,fbBending,fbResolveMFD2,fbSpliceLoss,computePropTime};
