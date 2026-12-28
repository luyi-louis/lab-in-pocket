#!/usr/bin/env python3
"""Verify labtools' installable shell, manifest and signature before delivery.
Durable build tool introduced for ℓouis's first Android labtools request (2026-11-18).
"""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SDK = Path(os.environ.get("ANDROID_HOME", Path.home() / "Android/Sdk"))


def declared():
    """Identity as the project declares it: written once, in app/build.gradle.kts and strings.xml."""
    gradle = (ROOT / "app/build.gradle.kts").read_text()
    texts = (ROOT / "app/src/main/res/values/strings.xml").read_text()
    found = {key: re.search(key + r'\s*=\s*"?([^"\s]+)', gradle).group(1) for key in ("namespace", "applicationId", "versionCode", "versionName")}
    return found | {"label": re.search(r'name="app_name"[^>]*>([^<]+)<', texts).group(1)}


def apk_path():
    metadata = json.loads((ROOT / "app/build/outputs/apk/debug/output-metadata.json").read_text())
    elements = metadata["elements"]
    if len(elements) != 1:
        raise ValueError("Une seule APK universelle est attendue.")
    return ROOT / "app/build/outputs/apk/debug" / elements[0]["outputFile"]


def run(*args):
    return subprocess.check_output([str(arg) for arg in args], text=True, stderr=subprocess.STDOUT)


def verify(path):
    aapt = SDK / "build-tools/36.0.0/aapt2"
    badging = run(aapt, "dump", "badging", path)
    app = declared()
    if f"package: name='{app['applicationId']}' versionCode='{app['versionCode']}' versionName='{app['versionName']}'" not in badging:
        raise ValueError("Identité ou version inattendue.")
    for expected in ("minSdkVersion:'26'", "targetSdkVersion:'36'", f"application-label:'{app['label']}'", f"launchable-activity: name='{app['namespace']}.MainActivity'"):
        if expected not in badging:
            raise ValueError(f"Manifeste inattendu : {expected}")
    permissions = re.findall(r"uses-permission: name='([^']+)'", badging)
    if set(permissions) - {app["applicationId"] + ".DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"}:
        raise ValueError(f"Permission inattendue : {permissions}")
    manifest = run(aapt, "dump", "xmltree", path, "--file", "AndroidManifest.xml")
    if not re.search(r"android:allowBackup[^\n]*=false(?:\s|$)", manifest):
        raise ValueError("La sauvegarde Android n’est pas désactivée.")
    if not re.search(r"android:screenOrientation[^\n]*=1(?:\s|$)",manifest):
        raise ValueError("L’activité doit démarrer en portrait verrouillé.")
    with zipfile.ZipFile(path) as archive:
        asset_root = ROOT / 'lip-android/src/main/assets/photonics'
        listed = asset_root / 'asset-manifest.json'  # absent from a version without the embedded pages
        allowed = json.loads(listed.read_text()) if listed.is_file() else {}
        expected_assets = {'assets/photonics/'+name for name in allowed} | ({'assets/photonics/asset-manifest.json'} if allowed else set()) | {'assets/licences/CMU-Bright-OFL.txt'}
        actual_assets = {name for name in archive.namelist() if name.startswith('assets/') and not name.endswith('/')}
        if actual_assets != expected_assets:
            raise ValueError('Les assets ne correspondent pas à la liste blanche.')
        for name, digest in allowed.items():
            if hashlib.sha256(archive.read('assets/photonics/'+name)).hexdigest() != digest:
                raise ValueError('Asset modifié sans relecture : '+name)
        for name in archive.namelist():
            if any(part in {"private", "sandbox-disposable", "texts"} for part in Path(name).parts):
                raise ValueError(f"Contenu interdit : {name}")
            if name.endswith((".pdf", ".csv", ".keystore", ".pem", ".jks")):
                raise ValueError(f"Contenu inattendu dans cette coquille : {name}")
    run(SDK / "build-tools/36.0.0/apksigner", "verify", "--verbose", path)
    print(f"APK vérifiée : {app['label']} {app['versionName']}, Android 8+, assets de code contrôlés, sans données métier.")
    print(f"Taille : {path.stat().st_size} octets")
    print(f"SHA-256 : {hashlib.file_digest(path.open('rb'), 'sha256').hexdigest()}")


if __name__ == "__main__":
    if sys.argv[1:] == ["--print-path"]:
        print(apk_path())
    else:
        verify(Path(sys.argv[1]) if len(sys.argv) > 1 else apk_path())
