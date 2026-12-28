// labtools 0.4.0 — theme before first paint, reciprocal inputs and session-only curves.
function labtoolsActivate() {
  const parameters = new URLSearchParams(location.search);
  document.documentElement.dataset.theme = parameters.get('theme') === 'dark' ? 'dark' : 'light';
  labtoolsApplyTheme(document.documentElement.dataset.theme);
  const id = parameters.get('tool');
  if (typeof TOOLS !== 'undefined' && TOOLS.some(t => t.value === id)) {
    document.getElementById('tool-select').value = id;
    switchTabFromSelect(id);
  }
  labtoolsAddLinkedOutputs();
  labtoolsPrepareFields();
  labtoolsInitLinked();
  labtoolsBuildSchematics();
  if(typeof labtoolsBuildCrossInstrument==='function')labtoolsBuildCrossInstrument();
  labtoolsInitGlossarySearch();
  const largeText=()=>document.documentElement.classList.toggle('large-text',parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--text-scale'))>1.4);
  largeText();new MutationObserver(largeText).observe(document.documentElement,{attributes:true,attributeFilter:['style']});
  document.documentElement.classList.add('labtools-ready');
  document.querySelectorAll('input,select,textarea').forEach(element => {
    if (!element.id) return;
    const label = element.closest('.field')?.querySelector('label');
    if (label && element.tagName==='INPUT' && !element.hidden) label.htmlFor = element.id;
    if (element.type === 'number') element.inputMode = 'decimal';
  });
  // Normalize a decimal comma on paste for HTML number fields without changing unit values.
  document.addEventListener('paste', event => {
    if (event.target.type !== 'number') return;
    const raw = event.clipboardData?.getData('text')?.trim().replace('−','-').replace(',','.');
    if (raw && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) {
      event.preventDefault();event.target.value=raw;
      event.target.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
}
document.addEventListener('DOMContentLoaded', labtoolsActivate);

// ALPHABETICAL IN THE LANGUAGE READ — import-photonics.py sorts each glossary once, on the
// Suite's English terms; translated into French at load, they would keep the English order.
// Every glossary of the page is sorted again by its translated terms, in the page language
// (fourth 22 November series, French / English).
function labtoolsSortGlossaries(locale) {
  const term = item => (item.querySelector('.glossary-term')?.textContent || '').trim();
  for (const grid of document.querySelectorAll('.glossary-grid, #glossary-terms')) {
    const items = [...grid.children].filter(item => item.matches('.glossary-item'));
    items.sort((a, b) => term(a).localeCompare(term(b), locale, {sensitivity: 'base', numeric: true}));
    for (const item of items) grid.append(item);
  }
}
function labtoolsInitGlossarySearch() {
  const input = document.getElementById('glossary-search');
  if (!input) return;
  const grid = document.getElementById('glossary-terms');
  const count = document.getElementById('glossary-count');
  const locale = typeof LabtoolsI18n !== 'undefined' ? LabtoolsI18n.locale : 'fr';
  const t = text => typeof labtoolsT === 'function' ? labtoolsT(text) : text;
  labtoolsSortGlossaries(locale);
  const normalize = text => text.toLocaleLowerCase(locale).normalize('NFKD')
    .replace(/\p{M}/gu, '').replace(/[_{}]/g, '').replace(/[-‑–’']/g, ' ');
  const terms = [...grid.querySelectorAll('.glossary-item')].map(item => ({
    item, text: normalize(['.glossary-term', '.glossary-def']
      .map(selector => item.querySelector(selector).textContent).join(' ')),
  }));
  function filter() {
    const words = normalize(input.value).trim().split(/\s+/).filter(Boolean);
    let matches = 0;
    for (const {item, text} of terms) {
      item.hidden = !words.every(word => text.includes(word));
      if (item.hidden) item.open = false;
      else matches++;
    }
    count.textContent = t(matches === 0 ? 'Aucun terme trouvé.' :
      matches === 1 ? '1 terme' : matches + ' termes');
  }
  input.addEventListener('input', filter);
  grid.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const open = event.target.closest('details[open]');
    if (!open) return;
    event.preventDefault();
    open.open = false;
    open.querySelector('summary').focus();
  });
  filter();
}


function labtoolsApplyTheme(theme) {
  document.documentElement.dataset.theme=theme;
  if(typeof myChart==='undefined')return;
  // Render numeric curves immediately, including after an Android theme recreation.
  myChart.options.animation=false;
  const dark=theme==='dark',ink=dark?'#9ba7a0':'#58665f',grid=dark?'#2e3733':'#dcdfd3';
  Chart.defaults.font.family='CMU Bright';
  for(const axis of ['x','y']){myChart.options.scales[axis].ticks.color=ink;myChart.options.scales[axis].title.color=ink;myChart.options.scales[axis].grid.color=grid;}
  myChart.options.plugins.legend.labels.color=ink;
  myChart.data.datasets[0].borderColor=dark?'#8bbdff':'#2a5fa8';
  myChart.data.datasets[1].borderColor=dark?'#ffb4ab':'#c0392b';
  Object.assign(myChart.options.plugins.tooltip,{backgroundColor:dark?'#1a1f1d':'#fcf7ec',titleColor:ink,bodyColor:ink});
  myChart.update();
}

// The Android export button reads this function only after an explicit user action.
function labtoolsExport() {
  if (typeof ionData === 'function' && !isPlaceholder()) {
    return 'wavelength_nm,absorption,emission\n'+ionData().data.map(row=>row.join(',')).join('\n');
  }
  return '';
}
