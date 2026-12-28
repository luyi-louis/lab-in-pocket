// labtools 0.2.0 — import a numeric CSV into the original cross-section engine, no bundled curves.
function parseCurveCsv(text, unit) {
  if (!['×10⁻²⁵ m²','dB/m','rel.'].includes(unit)) throw new Error('Unité inconnue.');
  if (text.length > 1000000) throw new Error('Fichier trop grand (1 Mo maximum).');
  const lines = text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  const delimiter = lines[0]?.includes(';') ? ';' : ',';
  if (lines.shift()?.trim() !== ['wavelength_nm','absorption','emission'].join(delimiter))
    throw new Error('En-tête attendu : wavelength_nm,absorption,emission');
  const number = cell => {
    const raw=cell.trim().replace('−','-').replace(',','.');
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) throw new Error('Cellule non numérique.');
    const value=Number(raw); if(!Number.isFinite(value)) throw new Error('Valeur hors plage.');return value;
  };
  const data = lines.filter(line=>line.trim()).map(line=>{
    const cells=line.split(delimiter);if(cells.length!==3)throw new Error('Trois colonnes sont nécessaires.');
    const row=cells.map(number);if(row[0]<=0||row[1]<0||row[2]<0)throw new Error('λ > 0 ; absorption et émission ≥ 0.');
    return row;
  });
  if(data.length<2||data.length>10000)throw new Error('Il faut entre 2 et 10 000 lignes.');
  if(data.some((row,i)=>i>0&&row[0]<=data[i-1][0]))throw new Error('Longueurs d’onde strictement croissantes, sans doublon.');
  return {label:'Courbes importées',unit,range:[data[0][0],data[data.length-1][0]],data,kw:[],ref:'Import local choisi par l’utilisateur.',placeholder:false};
}
function labtoolsImportCsv(text) {
  const status=document.getElementById('import-status');
  try {
    const candidate=parseCurveCsv(text,document.getElementById('curve-unit').value);
    IONS.current=candidate;reloadAll();
    if(typeof labtoolsCrossRefresh==='function')labtoolsCrossRefresh();
    document.getElementById('curve-csv').value='';
    status.textContent=candidate.data.length+' points chargés en mémoire · '+candidate.unit;
    return true;
  } catch(error) {status.textContent=error.message+' Les courbes précédentes sont conservées.';return false;}
}
function labtoolsPasteCsv() { labtoolsImportCsv(document.getElementById('curve-csv').value); }
