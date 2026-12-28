#!/usr/bin/env python3
"""Start the same application for another field: copy this project without its optics, with one working tool of chemistry to imitate.

python3 -B android/tools/new-field.py ../chem-in-pocket --name "Chem in Pocket" --id org.example.cheminpocket
                                       (a folder that does not exist yet)
Another field: add --field Computing (one English word; it names fields/Computing.kt and computing.xml).

Then docs/ADAPTER.md, in the copy, says what to write next. Nothing here is modified.
"""
# Copyright 2026 ℓouis
# SPDX-License-Identifier: Apache-2.0
import argparse
import datetime
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXAMPLE = ROOT / "docs/exemple-chimie"
# Everything that is optics, whole files only. The rest knows nothing of the field.
OPTICS = re.compile(r"""^(?:engines/ | docs/(?:exemple-chimie|images|checklist)/ | android/tools/photonics/ | android/tools/(?:import-photonics|glossary|new-field)\.py$
  | android/lip-android/src/main/assets/photonics/ | android/[^/]+/src/main/(?:java|kotlin)/fr/labtools/app/tools/
  | .*/fields/Optics\.kt$ | .*/ui/(?:Fiber|Ray|Snell)\w+\.kt$ | .*/values(?:-fr)?/optics\.xml$ | .*/lip-engine/README\.md$ | .*/lip-android/README\.md$
  | android/lip-android/src/test/(?!.*(?:ResourceStrings|WorkspaceStabilityTest)\.kt$)
  | android/lip-engine/src/test/(?!.*UnitMenuTest\.kt$))""", re.X)


def main():
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    options.add_argument("folder", type=Path)
    options.add_argument("--name", default="Chem in Pocket", help="name under the icon")
    options.add_argument("--id", default="org.example.cheminpocket", help="Android identifier, yours alone: it never changes afterwards")
    options.add_argument("--field", default="Chemistry", help="the field in one English word, e.g. Computing, Fluids, Biology")
    options = options.parse_args()
    if not re.fullmatch(r"[A-Z][A-Za-z0-9]*", options.field) or options.field in ("Field", "Optics"):
        raise SystemExit("--field : un mot anglais, sans accent, avec une majuscule : Computing, Fluids, Biology")
    if not re.fullmatch(r"[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+", options.id):
        raise SystemExit("--id : de la forme org.example.monlabo")
    if re.search(r"[<>&'\"\\]", options.name):
        raise SystemExit("--name : sans < > & ni guillemets")
    if options.folder.exists():
        raise SystemExit(f"{options.folder} existe déjà : choisir un dossier neuf")
    files = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=ROOT, check=True, capture_output=True, text=True).stdout.splitlines()
    kept = [name for name in files if not OPTICS.search(name) and (ROOT / name).is_file()]
    for source, name in [(ROOT, n) for n in kept] + [(EXAMPLE, str(f.relative_to(EXAMPLE))) for f in EXAMPLE.rglob("*") if f.is_file()]:
        target = options.folder / (name.replace("Chemistry", options.field).replace("chemistry", options.field.lower()) if source is EXAMPLE else name)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(source / name, target)
        if source is EXAMPLE:
            target.write_text(target.read_text(encoding="utf-8").replace("Chemistry", options.field).replace("chemistry", options.field.lower()), encoding="utf-8")

    def edit(name, *pairs):
        text = (options.folder / name).read_text(encoding="utf-8")
        for old, new in pairs:
            if old not in text:
                raise SystemExit(f"{name} a changé : « {old} » introuvable")
            text = text.replace(old, new)
        (options.folder / name).write_text(text, encoding="utf-8")

    edit("android/lip-android/src/main/java/fr/labtools/app/ui/ToolRegistry.kt", ("fields.Optics", f"fields.{options.field}"),
         ("ONE OF OPTICS", f"ONE OF {options.field.upper()}"), ("Field = Optics", f"Field = {options.field}"))
    gradle = "android/app/build.gradle.kts"
    text = (ROOT / gradle).read_text(encoding="utf-8")
    code, version, date = (re.search(rule, text)[0] for rule in (r"versionCode = \d+", r'versionName = "[\d.]+"', r'\\"\d{4}-\d\d-\d\d\\"'))
    slug = re.sub(r"[^a-z0-9]+", "-", options.name.lower()).strip("-") or "app"
    edit(gradle, ('applicationId = "fr.labtools.app"', f'applicationId = "{options.id}"'), (code, "versionCode = 1"), (version, 'versionName = "0.1.0"'),
         (date, f'\\"{datetime.date.today()}\\"'), ('archivesName = "lab-in-pocket-', f'archivesName = "{slug}-'))
    number = re.search(r'"([\d.]+)"', version)[1]
    for module in ("lip-android", "lip-engine"):
        edit(f"android/{module}/build.gradle.kts", (f'version = "{number}"', 'version = "0.1.0"'))
    edit("android/settings.gradle.kts", ('rootProject.name = "lab-in-pocket"', f'rootProject.name = "{slug}"'))
    edit("android/tools/build-android.sh", (f"# lab-in-pocket {number} —", f"# {options.name} —"))
    edit("android/app/src/main/res/values/strings.xml", (">lab-in-pocket<", f">{options.name}<"), (">lab-in-pocket ·", f">{options.name} ·"), ("\\nby ℓouis<", "\\nMade from lab-in-pocket, by ℓouis<"))
    edit("android/app/src/main/res/values-fr/strings.xml", (">lab-in-pocket ·", f">{options.name} ·"), ("\\npar ℓouis<", "\\nD’après lab-in-pocket, de ℓouis<"))
    edit("android/app/src/main/java/fr/labtools/app/tickets/TicketsScreen.kt", ('appLabel = "lab-in-pocket"', f'appLabel = "{options.name}"'))
    edit("docs/ADAPTER.md", ("Chemistry.kt", f"{options.field}.kt"), ("chemistry.xml", f"{options.field.lower()}.xml"), ("Field = Chemistry", f"Field = {options.field}"), ("`Chemistry` est dans", f"`{options.field}` est dans"))
    guide = options.folder / "docs/ADAPTER.md"  # in the copy, the copy is made: neither how to make one, nor how to keep the optics
    text = guide.read_text(encoding="utf-8")
    start, build = text.index("## 1."), text.index("La copie compile telle quelle")
    text = text[:start] + "## 1. La copie\n\nElle est faite : ce dossier. " + text[build:text.index("## Garder l'optique")].rstrip() + "\n"
    guide.write_text(text.replace("La commande du § 1 fait une copie propre, qui compile. La construire", "C'est déjà fait ici. Construire la copie"), encoding="utf-8")
    edit("README.md", ("@NAME@", options.name))
    edit("AGENTS.md", ("@NAME@", options.name))
    edit("NOTICE", ("@NAME@", options.name))
    print(f"{options.folder} : {sum(1 for f in options.folder.rglob('*') if f.is_file())} fichiers, sans l'optique. Construire : android/tools/build-android.sh")


main()
