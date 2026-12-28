// Keep the actual plot, editor and a related quantity within the visual viewport.
function labtoolsFigureViewport(host, plot, quantities, controls, config) {
 const result = document.createElement('div');
 result.className = 'instrument-edit-result';
 result.setAttribute('data-i18n-source', '');
 result.hidden = true;
 const pane = document.createElement('div');
 pane.className = 'instrument-editor-pane';
 quantities.before(pane);
 pane.append(result, quantities);
 let current, related, timer;
 const viewport = window.visualViewport;

 function findRelated(action) {
  const answers = typeof config.answers === 'function' ? config.answers() : config.answers || [];
  const paired = controls.get(config.relatedAnswer?.(action));
  if (paired && paired !== current && !paired.field.hidden) return paired;
  const keys = [...answers, ...controls.keys()];
  return keys.map(key => controls.get(key)).find(control => control && control !== current &&
   !control.field.hidden && (control.input.readOnly ||
    control.field.dataset.origin === 'calculated'));
 }

 function refresh() {
  if (!current || result.hidden) return;
  related = findRelated(current.field.dataset.action);
  if (!related) { result.textContent = ''; result.dataset.raw = ''; return; }
  // A RESULT, WRITTEN AS ONE — fourth 22 November series, gaussian beam: « lorsqu'on
  // sélectionne le waist w₀, l'interface indique Rayon w(z) ». This line shows the answer
  // the typing changes, which is ANOTHER quantity; written « Rayon w(z) · 142.6 µm » just
  // above the list, in the ink of a caption, it read as the name of the field being typed
  // in. It now reads « Résultat · w(z) = 142,6 µm »: the symbol the figure writes, an equals
  // sign, a value. And its index is rendered: written as text, the Brillouin threshold came
  // out « Seuil P_{th} · 2.75 W », braces and all (same series, « Seuil Brillouin »).
  const unit = related.unit.selectedOptions[0]?.textContent || '';
  const name = related.target.symbol || related.target.caption || related.target.label;
  const text = labtoolsI18nText('Résultat') + ' · ' + labtoolsI18nText(name) + ' = ' + (related.input.value || '…') + (unit ? ' ' + unit : '');
  if (result.dataset.raw !== text) { result.dataset.raw = text; result.replaceChildren(...labtoolsSymbolNodes(text, false, true)); }
 }

 function close() {
  clearTimeout(timer);
  // The native unit picker receives focus after the input blurs. Do not
  // move its select between pointerdown and click.
  timer = setTimeout(() => {
   if (current?.unit === document.activeElement) return;
   current = related = undefined;
   host.classList.remove('instrument-edit-window');
   result.hidden = true;
  }, 0);
 }

 function position() {
  if (!current || !current.field.contains(document.activeElement) || !plot.clientWidth) return;
  const top = viewport?.offsetTop || 0;
  const height = viewport?.height || window.innerHeight;
  const padding = 6;
  const available = height - 2 * padding;
  related = findRelated(current.field.dataset.action);
  // Measure the resting layout in the same task as any adjustment. Every field
  // remains mounted in its original position relative to its neighbours.
  const previousScroll = quantities.scrollTop;
  host.classList.remove('instrument-edit-window');
  result.hidden = true;
  const box = element => element.getBoundingClientRect();
  const groupBottom = () => Math.max(box(plot).bottom, box(current.field).bottom, related ? box(related.field).bottom : 0);
  let first = Math.min(box(plot).top, box(current.field).top, related ? box(related.field).top : Infinity);
  let last = groupBottom();
  // THE FIGURE NEVER CHANGES SIZE — ℓouis's third 22 November series, in five tickets at
  // once (coupleur, pulse, lentille, étalement modal, dispersion): « le dessin continue de
  // se rétrécir lors de la sélection des paramètres », « conserver une taille et une
  // échelle constantes ». Selecting a quantity focuses its field, the keyboard opens, and
  // until now this function shrank the plot to 208 px — or to 42 % of what the keyboard
  // left — whenever the field and its related answer did not fit, and re-laid the
  // drawing at that height. Now only the LIST of quantities becomes a scroller, below a
  // plot of unchanged height. If even one field cannot fit under the plot, nothing is
  // windowed: the page scrolls the field into view and the top of the figure goes out of
  // sight unchanged, rather than smaller.
  const active = box(current.field);
  const listRoom = available - (box(quantities).top - Math.min(box(plot).top, box(pane).top));
  if (last - first > available && listRoom >= active.height) {
   // A distant quantity can otherwise push the plot entirely above the IME.
   // The scroller only bounds the existing quantity list. Since the fourth 22 November
   // series it no longer chains to the document: a swipe begun in the list scrolls the
   // list, one begun on the figure scrolls the page (mobile.css draws the list's edges).
   host.style.setProperty('--editing-list-height', Math.max(1, listRoom) + 'px');
   host.classList.add('instrument-edit-window');
   const listHeight = () => Math.max(1, available - (box(quantities).top - Math.min(box(plot).top, box(pane).top)));
   const other = related && box(related.field);
   const low = Math.min(active.top, other?.top ?? Infinity);
   const high = Math.max(active.bottom, other?.bottom ?? -Infinity);
   result.hidden = !other || high - low <= listHeight();
   refresh();
   // The answer line costs a row of the list: never at the price of the field typed in.
   if (!result.hidden && listHeight() < active.height) result.hidden = true;
   host.style.setProperty('--editing-list-height', listHeight() + 'px');
   quantities.scrollTop = previousScroll;
   const list = box(quantities);
   const shown = [box(current.field)];
   if (related && result.hidden) shown.push(box(related.field));
   const from = Math.min(...shown.map(r => r.top)), to = Math.max(...shown.map(r => r.bottom));
   quantities.scrollTop += to > list.bottom ? to - list.bottom : Math.min(0, from - list.top);
   first = Math.min(box(plot).top, box(pane).top);
   last = Math.max(box(plot).bottom, box(quantities).bottom);
  } else if (last - first > available) {
   // Not one field fits under the full plot (largest text sizes): the field being typed
   // in wins, and the figure keeps its size above it, partly out of sight.
   first = Math.min(box(plot).top, active.top);
   last = active.bottom;
  }
  const topEdge = top + padding, bottomEdge = top + height - padding;
  // Never scroll the field below the keyboard to show more of the figure above it.
  const delta = last > bottomEdge ? last - bottomEdge : first < topEdge ? Math.max(first - topEdge, last - bottomEdge) : 0;
  if (Math.abs(delta) > 1) window.scrollBy({top: delta, behavior: 'instant'});
 }

 function reveal(action) {
  const control = controls.get(action) || current;
  if (!control || !control.field.contains(document.activeElement) || control.input.readOnly) return;
  current = control;
  clearTimeout(timer);
  // Android pans the caret and animates its keyboard before settling.
  timer = setTimeout(position, 90);
 }
 viewport?.addEventListener('resize', () => reveal());
 window.addEventListener('resize', () => reveal());
 quantities.addEventListener('focusout', event => { if (event.target === current?.unit) close(); });
 return {reveal, close, refresh};
}
