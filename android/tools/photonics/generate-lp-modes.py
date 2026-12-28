#!/usr/bin/env python3
"""Generate the LP-mode thumbnails of the fibre figure: android/tools/photonics/web/lp-modes.js.

ℓouis's ticket of 22 November (second series, « Modes de fibres »): show small pictures of the
first LP modes guided at the current normalised frequency V, « précalculés une seule fois lors du
développement, puis intégrés comme images statiques ». This script is that one computation. It
runs AT DEVELOPMENT TIME, by hand, never during a build: its output is a checked-in source file,
injected into the page like every other file of web/, and its fingerprint is what the drift guard
of import-photonics.py compares. Regenerating writes the same bytes (no timestamp, deterministic
root finding, deterministic PNG encoding), so a rerun that changes the file means the physics or
the rendering below changed.

Physics: step-index fibre in the weak-guidance approximation (LP modes).
  · Cutoff of LP_lm: 0 for LP01; j_{1,m−1} for l = 0, m ≥ 2; j_{l−1,m} for l ≥ 1
    (j_{n,k} is the k-th positive zero of J_n). Every mode with a cutoff below V_TABLE is kept.
  · Eigenvalue at a representative V (V_rep, below): the root u of
        u·J_{l−1}(u)/J_l(u) = −w·K_{l−1}(w)/K_l(w),   u² + w² = V²,
    with J_{−1} = −J_1 and K_{−1} = K_1 for l = 0. The root of LP_lm lies strictly between its
    cutoff and j_{l,m} (where it tends as V → ∞), and below V; on that interval the left-hand
    side runs from 0 to −∞ while the right-hand side stays negative and bounded, so there is
    exactly ONE root there and it is the m-th — the bracket chooses it, never a starting guess.
  · Field: J_l(u r/a)/J_l(u) in the core, K_l(w r/a)/K_l(w) in the cladding (continuous at
    r = a), times cos(l φ) — one of the two degenerate orientations, the one drawn. Intensity is
    the field squared, normalised to 1.

Rendering: 56 × 56 px RGBA covering x, y ∈ [−1.8 a, 1.8 a]; RGB is white and ALPHA carries the
picture, so the page recolours it with a CSS mask in either theme. Alpha is intensity^GAMMA with
GAMMA = 0.8 (see its comment). Each pixel averages a 3 × 3 sub-grid, so the twelve thin lobes of
LP61 and the fourteen of LP71 do not alias at this size.

Graded index (third 22 November series, « Modes de fibres » point 2: « afficher les 10 premiers
modes Hermite-Gauss, précalculés »): the parabolic profile's modes are Hermite–Gauss,
H_m(√2 x/w) H_n(√2 y/w) exp(−(x² + y²)/w²), the ten of orders m + n ≤ 3, drawn over ±3.2 w (HG30
reaches ~2.65 w). w = a·√(2/V) for an infinite parabola; the picture is in units of w, so one
image serves every V. Mode group p = m + n holds p + 1 modes; counting groups up to V/2 gives the
classical V²/4 guided modes of a graded fibre (both polarisations), so group p is taken as guided
when V ≥ 2(p + 1), and the fundamental always: an estimate (WKB), which the page says.

Usage: python3 -B android/tools/photonics/generate-lp-modes.py [--check]
  --check  writes nothing and exits 1 if the file on disk differs from what would be written.
"""
import base64
import io
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.optimize import brentq
from scipy.special import jn_zeros, jv, kv

OUTPUT = Path(__file__).resolve().parent / 'web' / 'lp-modes.js'
GENERATOR = 'android/tools/photonics/generate-lp-modes.py'

# Every LP mode whose cutoff is below this V is in the table, and no other. Above it the table
# is NOT the full list of guided modes, which the page must say rather than imply.
V_TABLE = 10.0
# 128 since the fourth 22 November series: a touched mode opens enlarged (« possibilité de
# cliquer sur un mode pour l'agrandir »), and 56 px stretched to a screen width read blurred.
# The thumbnails draw the same picture at 40 px.
SIZE = 128         # pixels per side
EXTENT = 1.8       # half-width of the picture, in core radii
SUPERSAMPLE = 3    # sub-pixels per pixel per axis
# 0.8 rather than 1: with alpha = intensity the outer ring of LP02 (|J0| at its second extremum,
# 0.40 → 16 % of the peak intensity) and the outer lobes of LP12 and LP03 nearly vanish on a
# 56 px thumbnail, yet they are exactly what tells those modes from LP01 and LP11. 0.8 lifts the
# ring to 23 % without turning the picture into a field amplitude (0.5 would draw |E|, not the
# intensity a camera sees). The rendering is the only place this exponent acts; the data the
# page computes with (the cutoffs) is untouched by it.
GAMMA = 0.8


def representative_v(cutoff):
    """V at which a mode is drawn: two above its cutoff, and never below 2.4.

    Near its cutoff a mode spreads far into the cladding and its picture says little; two units
    above it, every mode is well guided yet still shows its cladding tail. LP01 is drawn at 2.4,
    just under the single-mode limit 2.405, the V of a standard single-mode fibre. One fixed V
    for all modes would not do: a V where LP71 is guided (> 9.94) confines LP01 to a dot."""
    return max(2.4, cutoff + 2.0)


def zeros(order, count):
    """The first `count` positive zeros of J_order, as plain floats."""
    return [float(z) for z in jn_zeros(order, count)]


def cutoff_of(l, m):
    if l == 0:
        return 0.0 if m == 1 else zeros(1, m - 1)[m - 2]
    return zeros(l - 1, m)[m - 1]


def mode_table():
    """(cutoff, l, m) of every mode below V_TABLE, by cutoff then l then m. Cutoffs grow with l
    at fixed m and with m at fixed l, so each loop stops at its first cutoff past the limit.
    Equal cutoffs are the SAME float (LP02 and LP21 both take j_{1,1}), so the tie is exact."""
    modes = []
    l = 0
    while cutoff_of(l, 1) < V_TABLE:
        m = 1
        while cutoff_of(l, m) < V_TABLE:
            modes.append((cutoff_of(l, m), l, m))
            m += 1
        l += 1
    modes.sort()
    return modes


def j(order, x):
    return -jv(1, x) if order == -1 else jv(order, x)


def k(order, x):
    return kv(1, x) if order == -1 else kv(order, x)


def characteristic(u, l, v):
    w = math.sqrt(max(v * v - u * u, 0.0))
    return u * j(l - 1, u) / j(l, u) + w * k(l - 1, w) / k(l, w)


def bracket(l, m, v):
    """The open interval holding the m-th root of LP_lm at this V, shrunk by a hair so that
    neither end sits on a zero of J_l (pole) nor at u = V (w = 0)."""
    lower = cutoff_of(l, m)
    upper = min(zeros(l, m)[m - 1], v)
    span = upper - lower
    return lower + 1e-9 * span, upper - 1e-9 * span


def eigenvalue(l, m, v):
    lo, hi = bracket(l, m, v)
    f_lo, f_hi = characteristic(lo, l, v), characteristic(hi, l, v)
    if not (f_lo > 0 > f_hi):
        raise ValueError(f'LP{l}{m} at V={v}: no sign change in its bracket ({f_lo}, {f_hi})')
    u = brentq(characteristic, lo, hi, args=(l, v), xtol=1e-15, rtol=4 * np.finfo(float).eps, maxiter=500)
    return u, math.sqrt(v * v - u * u)


def intensity(l, u, w, x, y):
    """Normalised-later intensity on arrays x, y in core radii."""
    r = np.hypot(x, y)
    phi = np.arctan2(y, x)
    inside = r <= 1.0
    radial = np.where(inside,
                      jv(l, u * np.where(inside, r, 0.0)) / jv(l, u),
                      kv(l, w * np.where(inside, 1.0, r)) / kv(l, w))
    field = radial * np.cos(l * phi)
    return field * field


def picture(l, u, w):
    n = SIZE * SUPERSAMPLE
    axis = (np.arange(n) + 0.5) / n * 2 * EXTENT - EXTENT
    x, y = np.meshgrid(axis, -axis)          # y upwards, as on a figure
    value = intensity(l, u, w, x, y)
    value = value.reshape(SIZE, SUPERSAMPLE, SIZE, SUPERSAMPLE).mean(axis=(1, 3))
    value = value / value.max()
    alpha = np.rint(255 * np.clip(value, 0, 1) ** GAMMA).astype(np.uint8)
    rgba = np.zeros((SIZE, SIZE, 4), dtype=np.uint8)
    rgba[..., :3] = 255
    rgba[..., 3] = alpha
    buffer = io.BytesIO()
    Image.fromarray(rgba, 'RGBA').save(buffer, format='PNG', optimize=True)
    return buffer.getvalue()


SUBSCRIPT = str.maketrans('0123456789', '₀₁₂₃₄₅₆₇₈₉')


def label(l, m):
    return 'LP' + f'{l}{m}'.translate(SUBSCRIPT)


HG_ORDER = 3       # every Hermite–Gauss mode with m + n ≤ this: 1 + 2 + 3 + 4 = 10 modes
HG_EXTENT = 3.2    # half-width of a Hermite–Gauss picture, in beam radii w


def hg_picture(m, n):
    from numpy.polynomial.hermite import hermval
    size = SIZE * SUPERSAMPLE
    axis = (np.arange(size) + 0.5) / size * 2 * HG_EXTENT - HG_EXTENT
    x, y = np.meshgrid(axis, -axis)
    hm = hermval(math.sqrt(2) * x, [0] * m + [1])
    hn = hermval(math.sqrt(2) * y, [0] * n + [1])
    value = (hm * hn) ** 2 * np.exp(-2 * (x * x + y * y))
    value = value.reshape(SIZE, SUPERSAMPLE, SIZE, SUPERSAMPLE).mean(axis=(1, 3))
    value = value / value.max()
    alpha = np.rint(255 * np.clip(value, 0, 1) ** GAMMA).astype(np.uint8)
    rgba = np.zeros((SIZE, SIZE, 4), dtype=np.uint8)
    rgba[..., :3] = 255
    rgba[..., 3] = alpha
    buffer = io.BytesIO()
    Image.fromarray(rgba, 'RGBA').save(buffer, format='PNG', optimize=True)
    return buffer.getvalue()


def hg_rows():
    rows = []
    for order in range(HG_ORDER + 1):
        for m in range(order, -1, -1):
            n = order - m
            uri = 'data:image/png;base64,' + base64.b64encode(hg_picture(m, n)).decode('ascii')
            rows.append(f" {{m:{m},n:{n},group:{order},label:'HG{f'{m}{n}'.translate(SUBSCRIPT)}',image:'{uri}'}},")
    return rows


def build():
    rows = []
    for cutoff, l, m in mode_table():
        v = representative_v(cutoff)
        u, w = eigenvalue(l, m, v)
        uri = 'data:image/png;base64,' + base64.b64encode(picture(l, u, w)).decode('ascii')
        rows.append(f" {{l:{l},m:{m},label:'{label(l, m)}',cutoff:{cutoff!r},vRep:{v!r},image:'{uri}'}},")
    return '\n'.join([
        f'// GENERATED by {GENERATOR} — do not edit; rerun the generator instead.',
        '// LP modes of a step-index fibre (weak guidance), every mode whose cutoff is below',
        f'// LabtoolsLpModeTableLimit, sorted by cutoff then l then m. Each image is the intensity of',
        '// the cos(lφ) orientation at vRep, over ±1.8 core radii, as a white RGBA picture whose alpha',
        f'// is intensity^{GAMMA}: the page recolours it with a CSS mask. Above the limit the table is',
        '// not the full list of guided modes.',
        f'const LabtoolsLpModeTableLimit={V_TABLE!r};',
        'const LabtoolsLpModes=Object.freeze([',
        *rows,
        '].map(Object.freeze));',
        '// The modes guided at normalised frequency v: those whose cutoff is strictly below v. A V',
        '// at or below zero, or not a finite number, guides nothing that can be named.',
        'function labtoolsGuidedLpModes(v){',
        " if(typeof v!=='number'||!Number.isFinite(v)||v<=0)return [];",
        ' return LabtoolsLpModes.filter(mode=>mode.cutoff<v);',
        '}',
        '// Graded index: the ten Hermite–Gauss modes of orders m + n ≤ 3, by order then m descending,',
        f'// each over ±{HG_EXTENT} beam radii, same rendering as above.',
        'const LabtoolsHgModes=Object.freeze([',
        *hg_rows(),
        '].map(Object.freeze));',
        '// Mode group p = m + n is taken as guided when V ≥ 2(p + 1) — groups up to V/2, the V²/4',
        '// guided modes of a parabolic profile — and the fundamental always. An estimate (WKB).',
        'function labtoolsHgModeGuided(mode,v){',
        " return mode.group===0||(typeof v==='number'&&Number.isFinite(v)&&v>=2*(mode.group+1));",
        '}',
        "if(typeof module!=='undefined'&&module.exports)module.exports={LabtoolsLpModes,LabtoolsLpModeTableLimit,labtoolsGuidedLpModes,LabtoolsHgModes,labtoolsHgModeGuided};",
        '',
    ])


def main():
    text = build()
    if '--check' in sys.argv[1:]:
        current = OUTPUT.read_text(encoding='utf-8') if OUTPUT.exists() else None
        if current != text:
            print(f'DIFFERS {OUTPUT}')
            return 1
        print(f'UNCHANGED {OUTPUT} ({len(text.encode("utf-8"))} bytes)')
        return 0
    OUTPUT.write_text(text, encoding='utf-8')
    print(f'WROTE {OUTPUT} ({len(text.encode("utf-8"))} bytes, {text.count("label:")} modes)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
