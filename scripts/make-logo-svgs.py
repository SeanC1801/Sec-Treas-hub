# Builds the two logo files the hub uses (Sean, Dec 21, 2026), each a transparent lockup with its own fixed colours:
#   public/assets/logo-on-dark.svg   AUF CCS ("AUF DES") in white + the AUF-ACM mark in its light blue: the sidebar and any dark surface
#   public/assets/logo-on-light.svg  AUF CCS in navy + the AUF-ACM mark in stamp blue: the top bar, sign-in and any light surface
# The shapes are traced from the chapter's own files (auf-ccs.png, auf-acm.png); only the fill colours differ.
# Each file has a <view id="acm"> so the collapsed sidebar can show the AUF-ACM mark alone from the same file.
# Usage: python3 scripts/make-logo-svgs.py   (needs numpy and opencv-python)
import cv2, numpy as np, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
A = os.path.join(ROOT, "public/assets")

def load(name):
    im = cv2.imread(os.path.join(A, name), cv2.IMREAD_UNCHANGED).astype(int)
    b, g, r, a = (im[..., i] for i in range(4))
    return r, g, b, a

def smooth(mask, scale=4):
    # trace at 4x with a light blur, so curves come out smooth rather than stepped
    m = cv2.resize(mask.astype(np.uint8) * 255, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    m = cv2.GaussianBlur(m, (0, 0), scale * 0.6)
    return (m > 127).astype(np.uint8) * 255

def path(mask, scale=4, sx=1.0, ox=0.0, oy=0.0, eps=1.2):
    cs, _ = cv2.findContours(smooth(mask, scale), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        if cv2.contourArea(c) < (scale * 3) ** 2: continue  # specks
        c = cv2.approxPolyDP(c, eps, True)
        pts = [(ox + p[0][0] / scale * sx, oy + p[0][1] / scale * sx) for p in c]
        out.append("M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts) + "Z")
    return "".join(out)

# AUF CCS: the white letters (the blue glow is left out), and the two blue pupils inside the eyes
r, g, b, a = load("auf-ccs.png")
white = (a > 200) & (r > 225) & (g > 225) & (b > 225)
blue = (a > 200) & (r < 140) & (b > 230)
ff = white.astype(np.uint8) * 255; h, w = ff.shape
fill = ff.copy(); cv2.floodFill(fill, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 128)
pupil = (fill == 0) & blue
ccs_h, ccs_w = h, w

# AUF-ACM: the light-blue mark (its white sticker outline is left out)
r2, g2, b2, a2 = load("auf-acm.png")
acm = (a2 > 128) & (b2 > 200) & (r2 < 160)
ys, xs = np.nonzero(acm); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
acm = acm[y0:y1 + 1, x0:x1 + 1]

# the lockup: CCS 300 units tall, ACM 236 (as in the app: 30 px and about 24 px), centred, 72 units apart
S1 = 300 / ccs_h
ah, aw = acm.shape; S2 = 236 / ah
gap = 72
W = ccs_w * S1 + gap + aw * S2; H = 300
ax, ay = ccs_w * S1 + gap, (H - 236) / 2
ccs_d = path(white, sx=S1); pup_d = path(pupil, sx=S1); acm_d = path(acm, sx=S2, ox=ax, oy=ay)

def svg(letters, eyes, mark, title):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H}" width="{W:.0f}" height="{H}" role="img" aria-label="{title}">
<!-- built by scripts/make-logo-svgs.py from the chapter's auf-ccs.png and auf-acm.png; colours are fixed here and never changed by CSS -->
<view id="acm" viewBox="{ax - 8:.0f} 0 {aw * S2 + 16:.0f} {H}"/>
<path fill="{letters}" fill-rule="evenodd" d="{ccs_d}"/>
<path fill="{eyes}" fill-rule="evenodd" d="{pup_d}"/>
<path fill="{mark}" fill-rule="evenodd" d="{acm_d}"/>
</svg>
'''
NAVY, ACM_BLUE, STAMP = "#0A2342", "#67BFFA", "#1D4FA8"
open(os.path.join(A, "logo-on-dark.svg"), "w").write(svg("#FFFFFF", ACM_BLUE, ACM_BLUE, "AUF College of Computer Studies and AUF-ACM"))
open(os.path.join(A, "logo-on-light.svg"), "w").write(svg(NAVY, STAMP, STAMP, "AUF College of Computer Studies and AUF-ACM"))
print(f"lockup {W:.0f} x {H}; acm view x {ax:.0f}; sizes", [os.path.getsize(os.path.join(A, f)) for f in ("logo-on-dark.svg", "logo-on-light.svg")])
