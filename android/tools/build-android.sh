#!/usr/bin/env bash
# lab-in-pocket 0.17.1 — verify the engines, build and deliver the Android application.
# Works from a plain clone: LABTOOLS_ONLINE=1 the first time, for Gradle to fetch what it lacks. On its author's
# station the package is also copied to Downloads by a shared function; elsewhere it stays where Gradle puts it.
set -euo pipefail
TASK_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
DELIVERY_HELPER="${LABTOOLS_DELIVERY_HELPER:-$TASK_ROOT/../../../loc_98_tools/chaine-empaquetage/packaging/livrer-telechargements.sh}"
OFFLINE='--offline'; [[ "${LABTOOLS_ONLINE:-0}" == 1 ]] && OFFLINE=''
if [[ -f "$DELIVERY_HELPER" ]]; then source "$DELIVERY_HELPER"; telechargements_dir >/dev/null
elif [[ -n "${LABTOOLS_DELIVERY_HELPER:-}" ]]; then printf 'Fonction de livraison absente : %s\n' "$DELIVERY_HELPER" >&2; exit 1
fi
cd "$TASK_ROOT"
# The checks of the field this version is about: here the two optical pages and their engine. A version made for
# another field (docs/ADAPTER.md) has no tools/photonics and goes straight to Gradle.
GESTURES_SKIPPED=''
RULE="$(printf '!%.0s' $(seq 74))"
if [[ -f tools/photonics/check-all.sh ]]; then source tools/photonics/check-all.sh; fi
./gradlew ${OFFLINE:+"$OFFLINE"} --no-daemon "$@" :lip-engine:check :lip-engine:publishLocal \
    :lip-android:assembleRelease :ticket-engine:assembleRelease \
    :integration-sample:compileDebugKotlin :app:assembleDebug \
    testDebugUnitTest lintDebug
# This also imports the ZIP produced by the Kotlin ticket tests.
python3 -B tools/tickets/test_merge.py
TASK_APK="$(python3 -B tools/verify-apk.py --print-path)"
python3 -B tools/verify-apk.py "$TASK_APK"
if ! declare -F livrer_telechargements >/dev/null; then printf '\nAPK : %s\n' "$TASK_APK"; LIVRE_AVANT=''
else livrer_telechargements "$TASK_APK"; printf '\nAPK livrée : %s\n' "$LIVRE"; fi
if [[ -n "$LIVRE_AVANT" ]]; then printf 'Ancienne copie conservée : %s\n' "$LIVRE_AVANT"; fi
if [[ -n "$GESTURES_SKIPPED" ]]; then
    {
        printf '%s\n' "$RULE"
        printf '!! CETTE APK A ÉTÉ LIVRÉE SANS LA CAMPAGNE DE GESTES (aucun navigateur).\n'
        printf '!! La sélection au toucher n’a pas été vérifiée pour cette livraison.\n'
        printf '%s\n' "$RULE"
    } >&2
fi
