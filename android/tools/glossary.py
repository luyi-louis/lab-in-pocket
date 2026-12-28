"""Native scientific typography and optional explanatory figures for mobile glossaries.

Only visible text is transformed; IDs, JavaScript, links and TeX stay intact.
"""
import math
import re

MARK = re.compile(r'(?<=[\w])(?P<kind>[_^])(?:\{(?P<braced>[^{}]+)\}|(?P<simple>[+−-]?\d+(?:\.\d+)?|[A-Za-zΑ-Ωα-ω]+))')
TEX = re.compile(r'(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])')


def format_notation(soup, node):
    """Replace plain-text subscripts/exponents while preserving existing markup."""
    for text in list(node.find_all(string=True)):
        if text.parent.name in {'script', 'style', 'sub', 'sup', 'code'}:
            continue
        if '_' not in text and '^' not in text:
            continue
        fragments = []
        for section in TEX.split(str(text)):
            if section.startswith(('\\(', '\\[')):
                fragments.append(soup.new_string(section))
                continue
            start = 0
            for match in MARK.finditer(section):
                fragments.append(soup.new_string(section[start:match.start()]))
                tag = soup.new_tag('sub' if match['kind'] == '_' else 'sup')
                tag.string = match['braced'] or match['simple']
                fragments.append(tag)
                start = match.end()
            fragments.append(soup.new_string(section[start:]))
        text.replace_with(*fragments)


def _figure(soup, term):
    """Small normalized explanatory profiles, never measured or user data."""
    details = soup.new_tag('details', attrs={'class': 'glossary-illustration'})
    summary = soup.new_tag('summary')
    summary.string = 'Voir la définition sur une courbe'
    details.append(summary)
    svg = soup.new_tag('svg', attrs={'viewBox': '0 0 320 170', 'role': 'img',
                                     'aria-label': 'Profil normalisé illustratif : largeur à mi-hauteur',
                                     'style': 'width:100%;max-width:32rem;color:var(--text)'})
    def add(name, **attrs):
        element = soup.new_tag(name, attrs=attrs)
        svg.append(element)
        return element
    add('path', d='M35 25 V135 H305', fill='none', stroke='currentColor')
    lorentz = term.startswith('Lorentzian')
    points = []
    for i in range(161):
        x = (i - 80) / 32
        amplitude = 1 / (1 + 4*x*x) if lorentz else math.exp(-4*math.log(2)*x*x)
        points.append(f'{170+48*x:.2f},{135-100*amplitude:.2f}')
    add('polyline', points=' '.join(points), fill='none', stroke='var(--accent)', **{'stroke-width': '2'})
    add('path', d='M35 85 H194 M146 79 V91 M194 79 V91', fill='none', stroke='currentColor', **{'stroke-dasharray': '3 3'})
    for x, y, label in [(3, 18, 'I / Imax'), (8, 89, '½'), (139, 72, 'FWHM'), (104, 158, 'écart au centre (u.a.)')]:
        add('text', x=str(x), y=str(y), fill='currentColor', **{'font-size': '12'}).string = label
    details.append(svg)
    caption = soup.new_tag('p', attrs={'class': 'small-note'})
    caption.string = ('Profil lorentzien' if lorentz else 'Profil gaussien') + ' normalisé, illustratif : la largeur FWHM se mesure à la moitié du maximum. Aucune mesure expérimentale.'
    details.append(caption)
    return details


def format_glossaries(soup):
    for item in soup.select('.glossary-item'):
        title = item.select_one('.glossary-term')
        definition = item.select_one('.glossary-def')
        if not title or not definition:
            continue
        term = title.get_text(strip=True)
        if term == 'L_D':
            definition.string = 'Longueur de dispersion : L_D = t₀²/|β₂|, avec t₀ la demi-largeur à 1/e de l’intensité. Pour une durée FWHM τ₀, t₀ = τ₀/(2√ln 2). Une impulsion gaussienne initialement sans chirp s’élargit de √2 à cette distance.'
        format_notation(soup, title)
        format_notation(soup, definition)
        if term == 'FWHM' or term == 'Lorentzian':
            item.append(_figure(soup, term))


def prepare_glossary_search(soup):
    panel = soup.select_one('#panel-glossary')
    if panel is None:
        return
    grid = panel.select_one('.glossary-grid')
    if grid is None:
        return
    old_note = panel.select_one(':scope > .tool-note')
    if old_note:
        old_note.decompose()
    search = soup.new_tag('input', attrs={
        'id': 'glossary-search', 'type': 'search', 'autocomplete': 'off',
        'aria-label': 'Rechercher un terme ou une définition',
        'placeholder': 'Rechercher un terme ou une définition',
        'aria-controls': 'glossary-terms',
    })
    status = soup.new_tag('p', attrs={'id': 'glossary-count', 'role': 'status', 'class': 'figure-note'})
    grid['id'] = 'glossary-terms'
    grid.insert_before(search)
    grid.insert_before(status)
    names = {
        'FWHM': 'Largeur à mi-hauteur', 'MFD': 'Diamètre de champ de mode',
        'NA': 'Ouverture numérique', 'GVD': 'Dispersion de vitesse de groupe',
        'GDD': 'Dispersion du délai de groupe', 'IL': 'Perte d’insertion',
        'LIDT': 'Seuil de dommage laser', 'Lorentzian': 'Profil lorentzien',
    }
    for item in grid.select('.glossary-item'):
        item.name = 'details'
        item['name'] = 'glossary-definition'
        term = item.select_one('.glossary-term')
        term.name = 'summary'
        translation = names.get(term.get_text(strip=True))
        if translation:
            term.append(' · ' + translation)
