#!/usr/bin/env python3
"""Regression checks for visible scientific notation and preserved TeX/identifiers."""
from pathlib import Path
import sys
import unittest

from bs4 import BeautifulSoup

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from glossary import format_glossaries, format_notation


class GlossaryTests(unittest.TestCase):
    def test_packaged_search_controls_only_the_main_glossary(self):
        path = Path(__file__).resolve().parents[3] / 'lip-android/src/main/assets/photonics/photonics_toolbox.html'
        soup = BeautifulSoup(path.read_text(), 'html.parser')
        search = soup.select_one('#panel-glossary input[type=search]')
        grid = soup.find(id=search['aria-controls'])
        terms = grid.select(':scope > details.glossary-item')
        self.assertEqual(len(terms), 56)
        self.assertTrue(all(item.summary and item.select_one('.glossary-def') for item in terms))
        fwhm = next(term for term in terms if term.summary.get_text().startswith('FWHM'))
        self.assertIn('mi-hauteur', fwhm.summary.get_text())
        self.assertTrue(fwhm.select_one('details.glossary-illustration svg'))
        self.assertEqual(len(soup.select('#glossary-search')), 1)
        self.assertFalse(soup.select('.tab-panel:not(#panel-glossary) details.glossary-item'))

    def test_plain_compound_notation(self):
        soup = BeautifulSoup('<p>E_pulse G_0 β_2 P_{avg} n_core² e^16 10^0.3 cm^-1</p>', 'html.parser')
        format_notation(soup, soup.p)
        self.assertEqual([s.text for s in soup.select('sub')], ['pulse', '0', '2', 'avg', 'core'])
        self.assertEqual([s.text for s in soup.select('sup')], ['16', '0.3', '-1'])
        self.assertNotIn('_', soup.p.text)
        self.assertIn('²', soup.p.text)

    def test_tex_and_existing_markup_are_preserved(self):
        soup = BeautifulSoup(r'<p id="E_pulse">\(E_{pulse}=P_{peak}\tau\) E<sub>pulse</sub> <a href="#G_0">G_0</a></p>', 'html.parser')
        format_notation(soup, soup.p)
        self.assertEqual(soup.p['id'], 'E_pulse')
        self.assertEqual(soup.a['href'], '#G_0')
        self.assertIn(r'\(E_{pulse}=P_{peak}\tau\)', soup.p.text)
        self.assertEqual([s.text for s in soup.select('sub')], ['pulse', '0'])

    def test_glossary_figures_are_optional_and_labelled(self):
        soup = BeautifulSoup(''.join('<div class="glossary-item"><span class="glossary-term">'+term+'</span><span class="glossary-def">Definition</span></div>' for term in ['FWHM', 'Lorentzian', 'E_pulse', 'L_D']), 'html.parser')
        format_glossaries(soup)
        self.assertEqual(len(soup.select('details.glossary-illustration')), 2)
        for details in soup.select('details'):
            self.assertFalse(details.has_attr('open'))
            self.assertIn('illustratif', details.get_text())
            self.assertIn('Aucune mesure expérimentale', details.get_text())
            self.assertTrue(details.svg.get('aria-label'))
        self.assertIn('FWHM τ₀', soup.select('.glossary-def')[-1].text)

    def test_every_existing_glossary_plain_notation(self):
        path = Path(__file__).resolve().parents[3] / 'lip-android/src/main/assets/photonics/photonics_toolbox.html'
        soup = BeautifulSoup(path.read_text(), 'html.parser')
        original_ids = [element.get('id') for element in soup.select('[id]')]
        original_scripts = [script.string for script in soup.select('script')]
        format_glossaries(soup)
        for node in soup.select('.glossary-term,.glossary-def'):
            self.assertNotIn('_', node.get_text(), node.get_text())
        self.assertEqual(original_ids, [element.get('id') for element in soup.select('[id]')])
        self.assertEqual(original_scripts, [script.string for script in soup.select('script')])


if __name__ == '__main__':
    unittest.main()
