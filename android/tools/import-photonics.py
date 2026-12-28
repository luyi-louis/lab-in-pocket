#!/usr/bin/env python3
"""Build data-free mobile adapters from the two pages of Photonics Suite, ℓouis's private project.
0.17.1 (2026-12-28). Without that project (the case of anyone who cloned this repository), the pages
are used as they are: --verify still checks every other input, and the import refuses to run. Source files remain read-only; the fingerprint of every injected
input is written into each page, so --verify can refuse a delivery that has drifted.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from bs4 import BeautifulSoup, Comment
from glossary import format_glossaries, prepare_glossary_search

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(os.environ.get('PHOTONICS_SUITE') or ROOT.parents[2] / 'photonics-suite')
NAMES = ROOT.parent / 'private/photonics/names-kept-out.json'
OUT = ROOT / 'lip-android/src/main/assets/photonics'
SUPPORT = ROOT / 'tools/photonics'
WEB = SUPPORT / 'web'
ENGINE = ROOT.parent / 'engines/javascript'


# --- Drift guard --------------------------------------------------------------
# One question only: is the page embedded in the APK still the one this import
# would produce? The import writes the answer into the page; --verify recomputes
# it. The lists below are declared once and read twice, so a file added to the
# injection is fingerprinted the same day it is injected.
PAGES = [('photonics_toolbox.html', False), ('cross_sections.html', True)]
ENGINE_MODULES = ['relations.js', 'diagnostics.js', 'index.js']
LATE_SCRIPTS = ['session-tools.js', 'mobile.js']
# The adaptation is an input of the page too: changed here, the same sources make
# a different page, so a page imported before the change has drifted exactly as
# much as one whose injected scripts changed.
ADAPTERS = [('tools/import-photonics.py', Path(__file__).resolve()),
            ('tools/glossary.py', ROOT / 'tools/glossary.py'),
            ('tools/photonics/filter-js.cjs', SUPPORT / 'filter-js.cjs'),
            ('tools/photonics/diagnostics-adapter.js', SUPPORT / 'diagnostics-adapter.js')]
FINGERPRINT = 'lab-in-pocket import inputs sha256 '
# The two translation tables (fourth 22 November series, French / English). Embedded in
# both pages as LabtoolsI18nTables before web/i18n.js, so a page carries its own language.
I18N = [('i18n/' + lang + '.json', SUPPORT / 'i18n' / (lang + '.json')) for lang in ('fr', 'en')]


def prelude_scripts(cross):
    return ['cross-import.js'] if cross else []


def support_scripts(cross):
    return (['i18n.js', 'select-menu.js', 'linked-calculators.js'] + (['cross-linked.js'] if cross else [])
            + ['power-units.js', 'field-adapters.js', 'figure-viewport.js', 'interactive-figure.js']
            + (['cross-instrument.js'] if cross else ['lp-modes.js', 'instrument-diagrams.js']) + ['schematics.js'])


def support_styles(cross):
    return ['mobile.css', 'figure-actions.css'] + (['cross-instrument.css'] if cross else [])


def web_inputs(cross):
    """Every file of tools/photonics/web/ whose bytes are copied into the page."""
    return prelude_scripts(cross) + support_scripts(cross) + support_styles(cross) + LATE_SCRIPTS


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def page_inputs(filename, cross):
    """Label -> SHA-256 of every file the generated page is made of."""
    source, recorded = SOURCE / 'apps/photonique' / filename, (recorded_inputs().get(filename) or {}).get('sha256')
    table = {'suite/' + filename: sha256(source) if source.is_file() or not recorded else recorded}
    table.update({'engine/' + name: sha256(ENGINE / name) for name in ENGINE_MODULES})
    table.update({'web/' + name: sha256(WEB / name) for name in web_inputs(cross)})
    table.update({label: sha256(path) for label, path in ADAPTERS})
    table.update({label: sha256(path) for label, path in I18N})
    return table


def inputs_digest(table):
    """One number for the whole set: a renamed, added or dropped input moves it."""
    return hashlib.sha256(''.join('%s %s\n' % item for item in sorted(table.items())).encode()).hexdigest()


def recorded_inputs():
    """What the last import wrote down. Used only to name the files that moved."""
    try:
        return json.loads((SUPPORT / 'provenance.json').read_text())
    except (OSError, ValueError):
        return {}


def page_drift():
    """Why the pages in the assets are not what an import would produce now."""
    problems = []
    recorded = recorded_inputs()
    for filename, cross in PAGES:
        page = OUT / filename
        try:
            table = page_inputs(filename, cross)
        except OSError as error:
            problems.append(filename + ' : une entrée de l’import est illisible : ' + str(error.filename))
            continue
        if not page.exists():
            problems.append(filename + ' : la page est absente de ' + str(OUT) + '.')
            continue
        current = inputs_digest(table)
        found = re.search(FINGERPRINT + '([0-9a-f]{64})', page.read_text())
        if found is None:
            problems.append(filename + ' : la page ne porte aucune empreinte d’import. Elle a été '
                            'produite avant ce contrôle, ou écrite à la main.')
        elif found.group(1) != current:
            problems.append(filename + ' : page produite avec d’autres entrées (empreinte inscrite '
                            + found.group(1)[:12] + '…, entrées d’aujourd’hui ' + current[:12] + '…).')
        else:
            continue
        before = (recorded.get(filename) or {}).get('inputs') or {}
        if not before:
            problems.append('    aucun détail par fichier : le dernier import n’a pas enregistré ses '
                            'entrées dans tools/photonics/provenance.json.')
            continue
        for label in sorted(set(table) | set(before)):
            if before.get(label) != table.get(label):
                problems.append('    ' + label + ' : importé '
                                + (before[label][:12] + '…' if label in before else 'absent')
                                + ', aujourd’hui ' + (table[label][:12] + '…' if label in table else 'absent'))
    return problems


def manifest_drift():
    """asset-manifest.json is the exact allowlist verify-apk.py enforces on the APK
    and LegacyWebSession reads at runtime. A page reimported without regenerating
    it stops the delivery at its very last step, after the whole build."""
    name = 'asset-manifest.json'
    try:
        allowed = json.loads((OUT / name).read_text())
    except (OSError, ValueError):
        return [name + ' : liste blanche des assets absente ou illisible.']
    # The allowlist excludes ITSELF, which is the file at the relative path
    # "asset-manifest.json" and nothing else. Comparing the BASE name instead
    # excluded any file so named at any depth — vendor/asset-manifest.json would
    # have ridden into the APK unlisted, through the one guard meant to catch it.
    present = {str(path.relative_to(OUT)): sha256(path) for path in sorted(OUT.rglob('*'))
               if path.is_file() and str(path.relative_to(OUT)) != name}
    problems = []
    for asset in sorted(set(allowed) | set(present)):
        if asset not in present:
            problems.append(name + ' : ' + asset + ' est listé mais absent des assets.')
        elif asset not in allowed:
            problems.append(name + ' : ' + asset + ' est embarqué mais hors de la liste blanche.')
        elif allowed[asset] != present[asset]:
            problems.append(name + ' : ' + asset + ' a changé depuis la dernière relecture.')
    return problems


def verify():
    """Refuse a delivery whose embedded pages no longer match their sources.
    This mode never writes: regenerating the pages stays deliberate and reviewed.
    """
    pages = page_drift()
    manifest = manifest_drift()
    if not pages and not manifest:
        counts = ', '.join('%s %d entrées' % (filename, len(page_inputs(filename, cross)))
                           for filename, cross in PAGES)
        print('Pages embarquées conformes à leurs entrées : ' + counts + '.')
        if not SOURCE.is_dir():
            print('Photonics Suite absente : ses deux pages d’origine sont prises telles que le dernier import les a lues.')
        print('Liste blanche des assets à jour : %d ressources.'
              % len(json.loads((OUT / 'asset-manifest.json').read_text())))
        return 0
    rule = '!' * 74
    lines = [rule]
    if pages:
        lines.append('!! LES PAGES EMBARQUÉES NE CORRESPONDENT PLUS À LEURS SOURCES.')
        lines += ['!! ' + problem for problem in pages]
        lines.append('!! L’APK construite maintenant embarquerait l’ancien code. Les recettes de')
        lines.append('!! tools/photonics/checks/ mesurent les sources, pas la page livrée : sans ce')
        lines.append('!! contrôle, elles passent au vert en décrivant un assemblage absent de l’APK.')
    if manifest:
        lines.append('!! LA LISTE BLANCHE DES ASSETS N’EST PLUS À JOUR.')
        lines += ['!! ' + problem for problem in manifest]
    lines.append('!! À FAIRE, dans cet ordre, depuis la racine du dépôt :')
    lines.append('!!   1. python3 -B android/tools/import-photonics.py      (relancer l’import)')
    lines.append('!!   2. relire les deux pages produites : l’import suit une copie vivante de')
    lines.append('!!      photonics-suite et peut faire entrer autre chose que la couche web.')
    lines.append('!!   3. python3 -B android/tools/photonics/manifest.py    (régénérer le manifeste)')
    lines.append('!!   4. relancer android/tools/build-android.sh')
    lines.append('!! Ce contrôle refuse de livrer ; il n’importe jamais de lui-même, parce que la')
    lines.append('!! régénération des pages et du manifeste est un geste délibéré et relu.')
    lines.append(rule)
    print('\n'.join(lines), file=sys.stderr)
    return 1


# THE REFERENCES OF ONE TOOL — ℓouis's fourth 22 November series, « Références
# bibliographiques » : « n'afficher que les références pertinentes pour l'outil » ; in Pump
# Absorption, « supprimer Loss analysis of single-mode fiber splices [Marcuse] » and prefer
# « l'article de Paschotta sur les amplificateurs à fibre dopée ytterbium ». The Suite keeps one
# list of eight for the whole page, shown under every tool. Each tool now gets its own list,
# in its own panel: what its text cites (renumbered from [1] in the order cited), then the
# works its model comes from. The Suite's list is the source of the cited entries; the
# others are written here, in the same style.
EXTRA_REFERENCES = {
    'kogelnik': 'H. Kogelnik and T. Li, "Laser beams and resonators," <em>Appl. Opt.</em>, vol. 5, no. 10, pp. 1550–1567, 1966. DOI: 10.1364/AO.5.001550',
    'siegman': 'A. E. Siegman, <em>Lasers</em>. Mill Valley, CA: University Science Books, 1986.',
    'saleh': 'B. E. A. Saleh and M. C. Teich, <em>Fundamentals of Photonics</em>, 2nd ed. Hoboken, NJ: Wiley, 2007.',
    'bornwolf': 'M. Born and E. Wolf, <em>Principles of Optics</em>, 7th ed. Cambridge: Cambridge University Press, 1999.',
    'agrawal': 'G. P. Agrawal, <em>Nonlinear Fiber Optics</em>, 5th ed. Oxford: Academic Press, 2013.',
    'gloge': 'D. Gloge, "Weakly guiding fibers," <em>Appl. Opt.</em>, vol. 10, no. 10, pp. 2252–2258, 1971. DOI: 10.1364/AO.10.002252',
    'marcuse78': 'D. Marcuse, "Gaussian approximation of the fundamental modes of graded-index fibers," <em>J. Opt. Soc. Am.</em>, vol. 68, no. 1, pp. 103–109, 1978. DOI: 10.1364/JOSA.68.000103',
}
# Beyond what the text cites: an entry of the Suite's list by its number, or a key above.
TOOL_REFERENCES = {
    'snell': ['bornwolf'], 'gbeam': ['kogelnik', 'siegman'], 'lens': ['saleh'],
    'fibre': ['gloge', 'marcuse78'], 'proptime': ['saleh'], 'linewidth': ['saleh'],
    'dispersion': ['agrawal'], 'energy': ['siegman'], 'pumpabs': [5, 4],
    'sbs': ['agrawal'], 'srs': ['agrawal'],
}


def tool_references(soup, references):
    entries = {int(item['id'][3:]): item for item in references.select('li[id^=ref]')}
    for panel in soup.select('.tab-panel'):
        tool = panel['id'][6:]
        numbers = {}
        for cite in panel.select('a.cite'):
            number = int(re.fullmatch(r'#ref(\d+)', cite['href']).group(1))
            numbers.setdefault(number, len(numbers) + 1)
        extra = [key for key in TOOL_REFERENCES.get(tool, []) if key not in numbers]
        if not numbers and not extra:
            continue
        for cite in panel.select('a.cite'):
            k = numbers[int(cite['href'][4:])]
            cite['href'] = '#ref-%s-%d' % (tool, k)
            cite.string = '[%d]' % k
        # A bibliographic entry is cited as published, in its own language: never translated
        # (web/i18n.js skips what is marked data-i18n-skip). Only « Références » is.
        listing = soup.new_tag('ol'); listing['data-i18n-skip'] = ''
        for key in [*numbers, *extra]:
            if isinstance(key, int):
                item = BeautifulSoup(str(entries[key]), 'html.parser').li
            else:
                item = BeautifulSoup('<li>' + EXTRA_REFERENCES[key] + '</li>', 'html.parser').li
            item['id'] = 'ref-%s-%d' % (tool, len(listing.find_all('li', recursive=False)) + 1)
            listing.append(item)
        details = soup.new_tag('details'); details['class'] = 'references'
        summary = soup.new_tag('summary'); summary.string = 'Références'
        details.append(summary); details.append(listing)
        panel.append(details)
    references.decompose()


def filtered(source, replace):
    result = subprocess.check_output(['node', str(SUPPORT/'filter-js.cjs')], input=json.dumps({'source':source,'replace':replace}), text=True)
    return json.loads(result)['source']


def prepare(filename, cross=False):
    source = SOURCE / 'apps/photonique' / filename
    names = json.loads(NAMES.read_text())
    soup = BeautifulSoup(source.read_text(), 'html.parser')
    soup.html['lang']='fr'
    for comment in soup.find_all(string=lambda value:isinstance(value,Comment)):
        comment.extract()
    for tag in soup.select('link[href]'):
        tag.decompose()
    for tag in soup.select('script[src]'):
        tag['src'] = 'vendor/chart.umd.min.js' if cross else 'vendor/mathjax/tex-svg.js'
    for field in soup.select('input'):
        if not field.has_attr('readonly'): field.attrs.pop('value', None)
        field.attrs.pop('placeholder',None)
    # Only field-reset commands are removed; import/export and useful settings
    # keep their own controls. Historical functions remain available internally.
    for command in soup.select('button,input[type=reset]'):
        if command.get('type') == 'reset' or re.search(r'\breset\w*\s*\(',command.get('onclick',''),re.I):
            command.decompose()
    if cross:
        for selector in ['.ion-selector','.yb-src-selector','.tm-src-selector','.bi-host-selector']:
            for tag in soup.select(selector): tag.decompose()
        soup.h1.clear();soup.h1.string='Sections efficaces · courbes locales'
        # No supplier, literature curve, or dataset identifier crosses this boundary.
        replace={
            'IONS':"const IONS={current:{label:'Aucune courbe chargée',unit:'×10⁻²⁵ m²',range:[0,1],data:[],kw:[],ref:'Importez vos courbes CSV.',placeholder:true}};",
            'currentIon':'','currentBiHost':'','currentYbSrc':'','currentTmSrc':'',
            'activeKey':"function activeKey(){return 'current';}",
            'setIon':'','setYbSrc':'','setTmSrc':'','setBiHost':'',
            'reloadKW':"function reloadKW(){document.getElementById('kw-title').textContent=ionData().label;document.getElementById('kw-grid').textContent=isPlaceholder()?'Aucune donnée embarquée. Importez un CSV pour utiliser le visualiseur.':'';document.getElementById('fibre-info').style.display='none';}",
            'reloadRef':"function reloadRef(){document.getElementById('ref-box').textContent=ionData().ref+' Unité : '+ionData().unit+'. Interpolation linéaire ; aucune extrapolation.';}",
        }
        intro=BeautifulSoup('''<div class="import-panel"><p>Aucune courbe embarquée. Choisissez l’unité, puis « Importer CSV » en haut de l’écran, ou collez le contenu ci-dessous.</p><label for="curve-unit">Unité des deux courbes</label><select id="curve-unit"><option>×10⁻²⁵ m²</option><option>dB/m</option><option>rel.</option></select><p>Trois colonnes : wavelength_nm,absorption,emission. Points ordonnés ; séparateur virgule ou point-virgule. Une unité commune aux deux courbes.</p><label for="curve-csv">Contenu CSV</label><textarea id="curve-csv"></textarea><button type="button" onclick="labtoolsPasteCsv()">Charger le texte</button><p id="import-status" role="status">Les courbes restent en mémoire tant que cet écran est ouvert.</p></div>''','html.parser')
        soup.h1.insert_after(intro)
        area=soup.select_one('#curve-csv')
        paste=soup.new_tag('details');summary=soup.new_tag('summary');summary.string='Coller un CSV'
        label=soup.select_one('label[for="curve-csv"]');button=area.find_next_sibling('button')
        label.insert_before(paste);paste.append(summary);paste.append(label);paste.append(area);paste.append(button)
    else:
        replace={'couplerExportCSV':'', 'couplerAddRow':'', 'couplerDeleteRow':'', 'couplerClearTable':'', 'renderCouplerTable':'',
                 'setToolMenuMode':"function setToolMenuMode(){renderToolMenu('alpha');}",
                 'renderToolMenu':"function renderToolMenu(){const s=document.getElementById('tool-select'); const current=s.value||DEFAULT_TOOL;s.innerHTML=TOOLS.slice().sort((a,b)=>a.label.localeCompare(b.label,'fr')).map(t=>optionHTML(t,current)).join('');s.value=current;}"}
        # Keep the original signed length inputs and their unit selectors. The
        # mobile imaging tool uses the pure reciprocal engine for all results.
        lens=soup.select_one('#panel-lens')
        lens_fields=[lens.select_one('#'+key).find_parent(class_='field').extract() for key in ['ln-f','ln-s']]
        for element in lens_fields:
            for control in element.select('input,select'):
                control.attrs.pop('oninput',None)
                control.attrs.pop('onchange',None)
        lens.clear()
        lens.extend(lens_fields)
        note=soup.new_tag('div',id='note-lens')
        note['class']='tool-note'
        note.string='Lentille mince dans un même milieu, approximation paraxiale. La lumière va de gauche à droite. Une focale f positive désigne une lentille convergente, une focale négative une divergente. Un objet réel à gauche a s > 0, un objet virtuel à droite a s < 0. Une image réelle à droite a s′ > 0, une image virtuelle à gauche a s′ < 0. Conjugaison : 1/f = 1/s + 1/s′. Grandissement transversal : γ = −s′/s. Une image est droite pour γ > 0 et renversée pour γ < 0. Un objet au foyer donne des rayons émergents parallèles.'
        lens.append(note)
        for item in soup.select('#panel-gbeam li'):
            if 'Thin Lens tool' in item.get_text():
                item.string='Collimation : le mode de la fibre est placé au foyer objet. Le calcul suppose une focale grande devant la longueur de Rayleigh du mode.'
        replace.update({'lnSyncMode':'','computeLens':''})
        # Replace only the named DOM adapters. Numerical diagnostics live in one reusable module.
        adapters = subprocess.check_output(['node', '-e',
            "const a=require(process.argv[1]);process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(a).map(([k,v])=>[k,v.toString()]))));",
            str(SUPPORT/'diagnostics-adapter.js')], text=True)
        replace.update(json.loads(adapters))
        replace.update({name:'' for name in ['marcuseWoverA','_J0','_J1','_K0','_K1','FB_NCL']})
        for tool,title in [('dispersion','Dispersion chromatique'),('pulsedmg','Paramètres de pulse')]:
            soup.select_one('#panel-'+tool+' .tool-title').string=title
        # The preserved engine converts FWHM to the 1/e intensity half-width.
        # Correct the explanatory text to use the same convention, not a new model.
        dispersion_note=soup.select_one('#panel-dispersion .tool-note')
        dispersion_note.clear()
        dispersion_note.string=r'''Impulsion gaussienne initialement sans chirp, durée d’intensité FWHM τ₀.
\[ t_0 = \frac{\tau_0}{2\sqrt{\ln 2}},\quad L_D = \frac{t_0^2}{|\beta_2|},\quad
\tau_{\mathrm{out}} = \tau_0\sqrt{1+(L/L_D)^2}. \]
La durée reste inchangée pour β₂ = 0. Le calcul conserve l’énergie de l’impulsion ; il ne décrit ni pertes, ni non-linéarité, ni dispersion d’ordre supérieur.
\[ \beta_2=-\frac{\lambda_0^2 D}{2\pi c},\quad
D\ [\mathrm{ps/(nm\cdot km)}],\quad\beta_2\ [\mathrm{ps^2/km}]. \]
D ou β₂ : la dernière saisie fait autorité à la longueur d’onde λ₀ choisie.
L’estimation séparée Δτ = |D| L Δλ utilise la largeur spectrale d’une source non limitée par transformée de Fourier. Elle n’est pas ajoutée au résultat gaussien.'''
        modal=soup.select_one('#panel-proptime')
        modal.select_one('.tool-title').string='Étalement modal'
        modal.select_one('#pt-n').find_parent(class_='field').find('label').string='Indice de phase du cœur n₁'
        modal.select_one('#note-proptime').clear()
        modal.select_one('#note-proptime').string='Fibre à saut d’indice, modèle géométrique : n₂ = √(n₁² − NA²), tₐ = n₁L/c, Δt = (Ln₁/c)(n₁ − n₂)/n₂, tₘₐₓ = tₐ + Δt. c = 299 792 458 m/s. n₁ est l’indice de phase du cœur. Pour le temps de vol réel d’une impulsion, utiliser l’outil Délai de propagation et son indice de groupe. Ce modèle ne décrit ni la dispersion chromatique ni une fibre monomode.'
        notes=modal.select('.small-note')
        for note in notes:
            note.clear()
            note.string='Longueur, étalement, ouverture et indice se déduisent des dernières saisies. Modèle de rayons pour fibre multimode à saut d’indice.'
        for item in modal.select('.glossary-item'):
            term=item.select_one('.glossary-term').get_text()
            definition=item.select_one('.glossary-def')
            if term.startswith('n₁'):
                definition.string='Indice de phase du cœur utilisé dans ce modèle géométrique. Il est distinct de l’indice de groupe qui détermine le temps de vol d’une impulsion.'
            elif term.startswith('t_axis'):
                definition.string='Temps du rayon axial dans ce modèle : tₐ = n₁L/c. Le temps réel d’une impulsion se calcule avec son indice de groupe dans l’outil Délai de propagation.'
        name=soup.select_one('#cp-name')
        if name: name.find_parent(class_='field').decompose()
        count=soup.select_one('#cp-db-count')
        if count: count.parent.parent.decompose()
        for selector in ['#cp-db-wrap', '#cp-table-wrap', '#cp-export-btn', '#cp-clear-btn', 'button[onclick="couplerAddRow()"]', '#sort-family', '#sort-alpha']:
            for tag in soup.select(selector): tag.decompose()
        # One alphabetic glossary, also inside each tool; no family headings.
        for glossary in soup.select('.glossary, #panel-glossary'):
            items=list(glossary.select('.glossary-item'))
            if not items: continue
            for item in items: item.extract()
            for group in glossary.select('.section-label,.section-sep,.glossary-grid'): group.decompose()
            grid=soup.new_tag('div');grid['class']='glossary-grid'
            import unicodedata
            def alpha(item):
                return ''.join(c for c in unicodedata.normalize('NFKD',item.select_one('.glossary-term').get_text()) if not unicodedata.combining(c)).casefold()
            for item in sorted(items,key=alpha): grid.append(item)
            glossary.append(grid)
        for glossary in soup.select('.tab-panel:not(#panel-glossary) > .glossary'):
            details=soup.new_tag('details');summary=soup.new_tag('summary');summary.string='Notions'
            glossary.wrap(details);details.insert(0,summary)
        for select in soup.select('select'):
            if re.search(r'load\w*Preset',select.get('onchange','')):
                container=select.find_parent(class_='field')
                if container: container.decompose()
                elif select.parent.find('label'): select.parent.decompose()
                else: select.decompose()
        for field in soup.select('input[type=text][readonly]'):
            if 'A ≈' not in field.get('value',''): field.attrs.pop('value',None)
        # Both original engines consume MFD in micrometres: 1 mm = 1000 µm.
        for option in soup.select('#sbs-mfdUnit option, #srs-mfdUnit option'):
            if option.get_text(strip=True)=='mm': option['value']='1000'
        # These anonymous fixed selectors are labels in the historical renderer.
        # The linked adapter needs a numeric scale, while the engine still owns
        # the cm⁻¹ -> m⁻¹ and percent -> fraction conversions.
        for field_id, unit in [('eb-g0', 'cm⁻¹'), ('eb-loss', '%')]:
            select=soup.select_one('#'+field_id).find_next_sibling('select')
            options=select.find_all('option',recursive=False) if select else []
            if len(options)!=1 or options[0].get_text(strip=True)!=unit:
                raise ValueError('Unexpected fixed energy unit for '+field_id)
            options[0]['value']='1'
        # computeEnergy multiplies these factors directly into SI units.
        # 10⁻²⁰ cm² = 10⁻²⁴ m²; 1 mJ/cm² = 10 J/m². Keep distinct numeric
        # strings for the equivalent sigma choices so their labels stay selectable.
        for selector, index, unit, factor in [
            ('#eb-sigmaUnit', 0, '×10⁻²⁰ cm²', '1.0e-24'),
            ('#eb-FinUnit', 1, 'mJ/cm²', '10'),
        ]:
            options=soup.select_one(selector).find_all('option',recursive=False)
            if len(options)<=index or options[index].get_text(strip=True)!=unit:
                raise ValueError('Unexpected energy unit for '+selector)
            options[index]['value']=factor
        for node in soup.select('li,.glossary-def'):
            if re.search(names['efficiency_of'],node.get_text()):
                node.clear();node.string='Le rendement de conversion rapporte la puissance de signal convertie à la puissance de pompe absorbée. Utiliser la valeur mesurée ou estimée pour le système étudié.'
            if re.search(names['attenuation_of'],node.get_text()):
                node.clear();node.string='Use the actual background attenuation at the operating wavelength.'
            if re.search(names['example_fibre'],node.get_text()):
                text=node.get_text(' ',strip=True)
                if 'β₂ < 0' in text: replacement='β₂ < 0 : anomalous dispersion.'
                elif 'β₂ > 0' in text: replacement='β₂ > 0 : normal dispersion.'
                elif text.startswith('Single-Mode'): replacement='Single-Mode Fibre. Guides only LP01 at the operating wavelength.'
                else: replacement='Use the actual parameters of your fibre for quantitative estimates.'
                node.clear();node.string=replacement
        # Keep glossary typography native and local; TeX expressions already
        # handled by MathJax are preserved, including their internal identifiers.
        format_glossaries(soup)
        prepare_glossary_search(soup)
        references=soup.select_one('#references')
        if references:
            footer=references.find_next_sibling('div')
            if footer and footer.find('a',href=re.compile('orcid.org')): footer.decompose()
            tool_references(soup,references)
        for note in soup.select('.tab-panel:not(#panel-lens) > .tool-note'):
            details=soup.new_tag('details');summary=soup.new_tag('summary');summary.string='Formules et hypothèses'
            note.wrap(details);details.insert(0,summary)
        note=soup.new_tag('p',id='export-help');note['role']='status'
        soup.select_one('#panel-coupler').append(note)
    # The author signs with a first name; no link to an identity page.
    for link in soup.find_all('a', href=re.compile('orcid.org')): link.replace_with('ℓouis')
    for span in soup.select('footer span'):
        if '& Claude' in span.get_text(): span.string = 'ℓouis &' + span.get_text().split('&', 1)[1]
    # The same rule in the notes: P<sub>th</sub><sup>SRS</sup> becomes P<sub>th,SRS</sub>.
    for sup in soup.find_all('sup'):
        index=sup.find_previous_sibling()
        if sup.get_text() in ('SBS','SRS') and index is not None and index.name=='sub' and index.get_text()=='th' and index.next_sibling is sup:
            index.string='th,'+sup.get_text();sup.decompose()
    for script in soup.find_all('script',src=False):
        code=filtered(script.string or script.get_text(), replace)
        code=code.replace("window.addEventListener('load',", "document.addEventListener('DOMContentLoaded',")
        code=code.replace("document.getElementById('sp-gamma').value = '0.8';", "document.getElementById('sp-gamma').value = '';" )
        code=code.replace("document.getElementById('sp-preset').value = '';",'')
        code=re.sub(r'(?m)^[ \t]*lnSyncMode\(\); computeLens\(\);[ \t]*\n','',code)
        # A qualifying letter is a subscript (third 22 November series, notations): the
        # Brillouin and Raman thresholds are P_th,SBS and P_th,SRS, not P_th^SBS.
        for effect in ('SBS','SRS'):
            code=code.replace(f'P<sub>th</sub><sup>{effect}</sup>',f'P<sub>th,{effect}</sub>')
        code=code.replace('Thin Lens / Collimation','Lentille mince')
        code=code.replace('Select a preset or enter parameters','Enter parameters')
        code=code.replace('Pulse Dispersion & Broadening in Optical Fibre','Dispersion chromatique')
        code=code.replace('Pulse Dispersion & Broadening','Dispersion chromatique')
        code=code.replace('Pulse Parameters & Damage (LIDT)','Paramètres de pulse')
        code=code.replace('Pulse Parameters & Damage','Paramètres de pulse')
        code=code.replace('No data for this source yet — coming soon. Pick another source to run this tool.','Aucune courbe chargée. Importez un CSV pour utiliser cet outil.')
        script.string=code
    for prelude in prelude_scripts(cross):
        script=soup.new_tag('script');script.string=(WEB/prelude).read_text();soup.body.append(script)
    for module in ENGINE_MODULES:
        script=soup.new_tag('script');script.string=(ENGINE/module).read_text();soup.body.append(script)
    tables={lang: json.loads(path.read_text()) for (label, path), lang in zip(I18N, ('fr', 'en'))}
    script=soup.new_tag('script');script.string='const LabtoolsI18nTables='+json.dumps(tables,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')+';'
    soup.body.append(script)
    for support in support_scripts(cross):
        script=soup.new_tag('script');script.string=(WEB/support).read_text();soup.body.append(script)
    for sheet in support_styles(cross):
        style=soup.new_tag('style');style.string=(WEB/sheet).read_text();soup.head.append(style)
    # Parse the requested theme before any original style or body can paint.
    early=soup.new_tag('script');early.string="""{
      const params = new URLSearchParams(location.search);
      const root = document.documentElement;
      root.dataset.theme = params.get('theme') === 'dark' ? 'dark' : 'light';
      const scale = Number(params.get('textScale'));
      if (Number.isFinite(scale) && scale > 0) {
        root.style.setProperty('--text-scale', String(scale));
        root.classList.toggle('large-text', scale > 1.4);
      }
    }"""
    soup.head.insert(0,early)
    for support in LATE_SCRIPTS:
        script=soup.new_tag('script');script.string=(WEB/support).read_text();soup.body.append(script)
    # The shipped page has a small local-only policy. Inline handlers belong to the original engine.
    meta=soup.new_tag('meta');meta['http-equiv']='Content-Security-Policy'
    meta['content']="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"
    soup.head.insert(0,meta)
    icon=soup.new_tag('link',rel='icon',href='data:,');soup.head.append(icon)
    header=Comment(' lab-in-pocket mobile adapter 0.17.1 | Author: ℓouis | Date: 2026-12-28\nSource: '+filename+' (SHA-256 '+hashlib.sha256(source.read_bytes()).hexdigest()+')\nSummary: local-only calculator component. Scope: reusable pure equations, preserved forward engines, direct interactive instruments, reciprocal quantities and logarithmic power display units.\nKnown limits: original engineering approximations; inverse roots require a unique solution in the declared domain; generic editable parameters, no supplier catalogue. ')
    soup.html.insert_before(header)
    # Nothing reads this at runtime; the delivery reads it, and refuses to build an
    # APK whose pages no longer match tools/photonics/web/ and the adaptation.
    table=page_inputs(filename,cross)
    soup.html.insert_before(Comment(' '+FINGERPRINT+inputs_digest(table)
        +'\nInputs and their SHA-256: tools/photonics/provenance.json'
        +'\nCheck: python3 -B android/tools/import-photonics.py --verify '))
    result=str(soup)
    # Fail closed instead of silently shipping a product catalogue or supplier curve.
    if re.search(names['forbidden'],result,re.I):
        raise ValueError('Product data or supplier reference remains in '+filename)
    (OUT/filename).write_text(result)
    return {'source':'photonics-suite/apps/photonique/'+filename,'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),
            'inputs_sha256':inputs_digest(table),'inputs':table}


if __name__=='__main__':
    if sys.argv[1:]==['--verify']:
        raise SystemExit(verify())
    if sys.argv[1:]:
        raise SystemExit('Usage : import-photonics.py [--verify]')
    for needed in (SOURCE, NAMES):
        if not needed.exists(): raise SystemExit('Import impossible, absent : '+str(needed)+'. Les pages déjà importées servent telles quelles.')
    OUT.mkdir(parents=True,exist_ok=True)
    provenance={name:prepare(name,cross) for name,cross in PAGES}
    vendor=OUT/'vendor';vendor.mkdir(exist_ok=True)
    shutil.copyfile(SOURCE/'lib/vendor/chart.umd.min.js',vendor/'chart.umd.min.js')
    mathjax=vendor/'mathjax';mathjax.mkdir(exist_ok=True)
    shutil.copyfile(SOURCE/'lib/vendor/mathjax/es5/tex-svg.js',mathjax/'tex-svg.js')
    # Explicit library path only; no recursive source-project copy.
    ext=mathjax/'input/tex/extensions';ext.mkdir(parents=True,exist_ok=True)
    for path in sorted((SOURCE/'lib/vendor/mathjax/es5/input/tex/extensions').glob('*.js')):
        shutil.copyfile(path,ext/path.name)
    (ROOT/'tools/photonics/provenance.json').write_text(json.dumps(provenance,ensure_ascii=False,indent=2)+'\n')
    print('Imported two data-free pages and local rendering libraries.')
