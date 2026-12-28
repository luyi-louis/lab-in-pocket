#!/usr/bin/env python3
"""Record the exact packaged HTML/library allowlist after an intentional import (labtools 0.2.0)."""
from pathlib import Path
import hashlib
import json

root = Path(__file__).resolve().parents[2] / 'lip-android/src/main/assets/photonics'
# The allowlist excludes ITSELF, which is the file at the relative path
# "asset-manifest.json" and nothing else. Excluding every BASE name so called left this
# generator blind at depth — vendor/asset-manifest.json would have been embedded unlisted
# — while import-photonics.py, which checks the list, already compares the relative path:
# the generator and its guard now ask the same question.
manifest = {name:hashlib.sha256(path.read_bytes()).hexdigest()
            for path, name in ((path, str(path.relative_to(root))) for path in sorted(root.rglob('*')))
            if path.is_file() and name != 'asset-manifest.json'}
(root/'asset-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(f'{len(manifest)} packaged resources recorded.')
