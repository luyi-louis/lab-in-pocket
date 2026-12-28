// Android keeps the mounted document in memory for the lifetime of the host's session.
// Switching panels leaves each instrument's model, field adapters and units intact.
function labtoolsPresentTool(id) {
 if (id === 'cross_sections') return Boolean(document.getElementById('chart'));
 const panel = document.getElementById('panel-' + id);
 if (!panel) return false;
 if (!panel.classList.contains('active')) {
  document.activeElement?.blur();
  document.getElementById('tool-select').value = id;
  switchTabFromSelect(id);
  window.scrollTo(0, 0);
 }
 return true;
}
