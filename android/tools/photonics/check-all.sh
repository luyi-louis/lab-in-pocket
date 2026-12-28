# Checks of the optical tools, sourced by tools/build-android.sh from android/ (set -euo pipefail, RULE and GESTURES_SKIPPED are its own).
# Every recipe below measures tools/photonics/web/ and the engines; not one of
# them opens the two HTML pages that actually ship inside the APK. Until this
# guard, a fully green run could describe an assembly absent from the delivered
# APK — which is precisely what 0.11.0 shipped. The guard reads the pages and
# never writes them: regenerating them stays a deliberate, reviewed act, so it
# refuses to deliver instead of importing by itself.
python3 -B tools/import-photonics.py --verify
node tools/photonics/checks/check-engines.cjs
node tools/photonics/checks/check-reciprocal.cjs
node ../engines/javascript/test-api.cjs
node tools/photonics/checks/check-diagnostics.cjs
# The gesture campaign of check-figures.cjs is gated on --browser by the recipe
# itself. Called bare, as it was until now, no touch-selection, keyboard or
# accessibility check runs at all — which is how selection defects reached an APK.
# A missing browser stops the delivery; LABTOOLS_ALLOW_NO_BROWSER=1 is the only
# way past it, and it shouts both here and in the final summary.
BROWSER="${LABTOOLS_BROWSER:-}"
# The list is overridable so that the branch below can be exercised on a station
# that does have a browser.
read -r -a BROWSER_CANDIDATES <<<"${LABTOOLS_BROWSER_CANDIDATES:-chromium chromium-browser \
google-chrome google-chrome-stable brave-browser microsoft-edge /snap/bin/chromium /snap/bin/brave}"
if [[ -z "$BROWSER" ]]; then
    for candidate in "${BROWSER_CANDIDATES[@]}"; do
        if resolved="$(command -v "$candidate" 2>/dev/null)"; then BROWSER="$resolved"; break; fi
    done
fi
if [[ -n "$BROWSER" ]]; then
    printf 'Campagne de gestes : %s\n' "$BROWSER"
    node tools/photonics/checks/check-figures.cjs --browser "$BROWSER"
else
    node tools/photonics/checks/check-figures.cjs
    {
        printf '%s\n' "$RULE"
        printf '!! AUCUN NAVIGATEUR SUR CE POSTE : la campagne de gestes ne peut pas tourner.\n'
        printf '!! Les contrôles de sélection tactile, de clavier et d’accessibilité sont les\n'
        printf '!! seuls à toucher un dessin. Sans eux, la livraison ne prouve rien de la\n'
        printf '!! sélection, qui est précisément ce qui a été livré en défaut.\n'
        printf '!! Installer un navigateur Chromium, ou indiquer le chemin :\n'
        printf '!!   LABTOOLS_BROWSER=/chemin/vers/chromium %s\n' "$0"
        printf '!! Passer outre en connaissance de cause : LABTOOLS_ALLOW_NO_BROWSER=1\n'
        printf '%s\n' "$RULE"
    } >&2
    if [[ "${LABTOOLS_ALLOW_NO_BROWSER:-0}" != 1 ]]; then exit 1; fi
    GESTURES_SKIPPED='oui'
fi
node tools/photonics/checks/check-instrument-relations.cjs
node tools/photonics/checks/check-cross-instrument.cjs
node tools/photonics/checks/check-power-units.cjs
node tools/photonics/checks/check-energy-units.cjs
node tools/photonics/checks/check-lp-modes.cjs
node tools/photonics/checks/check-unit-menus.cjs
node tools/photonics/checks/check-display-prefix.cjs
# The round trip from a field's displayed text back to the engine. The four
# significant digits introduced in 0.12.0 are a rule of READING: a field's text
# is a rendering of its canonical quantity, never the quantity itself. Until this
# line, no recipe put many-digit values through display-then-reread, and the
# rounding rode back down into the engine. check-unit-menus.cjs ran this recipe
# from its own tail; it reads this file and stops that second run now the line is
# here. A failure here stops the delivery, measured on a truncated copy of this
# script: green reaches the delivery, red exits 1 before it.
node tools/photonics/checks/check-display-roundtrip.cjs
# One language per screen (fourth 22 November series). Statically, the two
# translation tables are whole; with a browser, the two SHIPPED pages are opened
# on every tool in French and in English and nothing may be left in the other
# language, nor any index shown as raw markup. The pages it opens are those the
# drift guard above has just matched to their sources.
if [[ -n "$BROWSER" ]]; then
    node tools/photonics/checks/check-i18n.cjs --browser "$BROWSER"
    # What only an assembled page does under a finger: the application's menus in
    # place of the system picker, the enlarged fibre mode, one reference list per
    # tool, no comment under a figure while typing, the threshold that computes L.
    node tools/photonics/checks/check-shipped-pages.cjs --browser "$BROWSER"
else
    node tools/photonics/checks/check-i18n.cjs
fi
python3 -B tools/photonics/checks/test-glossary.py
