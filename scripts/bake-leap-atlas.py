#!/usr/bin/env python3
"""
Bake the 64-frame Hakimi Universe "Orbital Sprint" dot-matrix sprite atlas
for Scene 3 ("星图归巢"): a cosmic cat galloping gracefully across a curved
starlight orbital bridge under a crescent moon, kicking up stardust sparks
with every paw strike and springing over a floating 4-point star crystal.

Outputs:
  - assets/terminal/hakimi-leap-atlas.webp (8x8 grid of 216x78 frames = 1728x624)
    Channel encoding:
      R = primary phosphor intensity (0..255): cat rim-lit body, orbital track, moon, stars
      G = accent phosphor intensity (0..255): golden eye glint, 4-point star crystal,
          paw-strike stardust puffs, shooting stars
      B = 0 (reserved)
"""
from pathlib import Path
import argparse
import math
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_ATLAS = REPO_ROOT / "assets" / "terminal" / "hakimi-leap-atlas.webp"

FW, FH = 216, 78
COLS, ROWS = 8, 8
FRAMES = COLS * ROWS

GX, GY = np.meshgrid(np.arange(FW, dtype=np.float32), np.arange(FH, dtype=np.float32))


def clamp(v, lo=0.0, hi=1.0):
    return np.clip(v, lo, hi)


def smoothstep(edge0, edge1, x):
    t = clamp((x - edge0) / (edge1 - edge0 + 1e-6))
    return t * t * (3.0 - 2.0 * t)


def smin(a, b, k=2.2):
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def sd_capsule(px, py, ax, ay, bx, by, r1, r2=None):
    if r2 is None:
        r2 = r1
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    denom = bax * bax + bay * bay + 1e-6
    h = np.clip((pax * bax + pay * bay) / denom, 0.0, 1.0)
    dx = pax - bax * h
    dy = pay - bay * h
    r = r1 + (r2 - r1) * h
    return np.sqrt(dx * dx + dy * dy + 1e-6) - r


def sd_triangle(px, py, ax, ay, bx, by, cx, cy):
    def edge(x0, y0, x1, y1):
        ex, ey = x1 - x0, y1 - y0
        wx, wy = px - x0, py - y0
        t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-6), 0.0, 1.0)
        dx, dy = wx - ex * t, wy - ey * t
        return dx * dx + dy * dy, ex * wy - ey * wx

    d0, c0 = edge(ax, ay, bx, by)
    d1, c1 = edge(bx, by, cx, cy)
    d2, c2 = edge(cx, cy, ax, ay)
    d = np.sqrt(np.minimum(np.minimum(d0, d1), d2) + 1e-6)
    inside = ((c0 >= 0) & (c1 >= 0) & (c2 >= 0)) | ((c0 <= 0) & (c1 <= 0) & (c2 <= 0))
    return np.where(inside, -d, d)


def rot_pt(cx, cy, lx, ly, ang):
    ca, sa = math.cos(ang), math.sin(ang)
    return cx + lx * ca - ly * sa, cy + lx * sa + ly * ca


def star4_glow(px, py, cx, cy, rx, ry, rot=0.0):
    dx, dy = px - cx, py - cy
    if rot != 0.0:
        ca, sa = math.cos(rot), math.sin(rot)
        dx, dy = dx * ca + dy * sa, -dx * sa + dy * ca
    ax = np.abs(dx) / (rx + 1e-6)
    ay = np.abs(dy) / (ry + 1e-6)
    d = np.power(ax + 1e-5, 0.44) + np.power(ay + 1e-5, 0.44)
    core = smoothstep(1.08, 0.46, d)
    center = np.exp(-((dx * dx + dy * dy) / (max(rx, ry) * 0.40 + 0.8))) * 0.55
    return clamp(np.maximum(core, center))


def track_y(x_arr):
    """Gentle arched starlight orbital bridge curving cleanly edge-to-edge."""
    u = (x_arr - FW * 0.5) / (FW * 0.5)
    return 62.5 + 8.5 * (u * u)


def render_running_cat(u, phase):
    """
    Render an articulated cosmic cat running across the curved starlight track.
    Full 64-frame seamless loop = 4 full gallop strides:
      - Strides 0, 1, 3: silky 4-beat feline gallop right along the starlight bridge
      - Stride 2 (u in [0.46, 0.74]): joyful high bound over a passing 4-point star crystal!
    """
    # 4 seamless gallop cycles across u in [0..1)
    stride_ph = u * 4.0 * 2.0 * math.pi

    # Joyful mid-cycle bound envelope (smooth parabolic hop in u in [0.46, 0.74])
    if 0.46 <= u <= 0.74:
        bu = (u - 0.46) / 0.28
        bound = 4.0 * bu * (1.0 - bu)
        bound_slope = 4.0 * (1.0 - 2.0 * bu)
    else:
        bound = 0.0
        bound_slope = 0.0

    # Cat center stays near visual golden-ratio center-left (x ~ 92) with subtle forward surge on bound
    cx = 92.0 + 10.0 * math.sin(u * 2.0 * math.pi) + 6.0 * bound
    ground_y = float(track_y(cx))

    # Natural vertical gallop bob + high graceful bound
    bob = 2.6 * math.sin(stride_ph - 0.4)
    cy = ground_y - 14.5 + bob - 19.5 * (bound ** 0.9)

    # Dynamic spinal pitch (slight rocking during gallop, sleek arc during bound)
    pitch = -0.10 * math.cos(stride_ph) - 0.24 * bound_slope

    # Spine flexion: stretches out during airborne extension, gathers tight during collection
    ext = math.sin(stride_ph)  # +1 = extended flight, -1 = gathered coil
    body_len = 22.0 + 4.0 * ext + 2.2 * bound
    arch = 0.55 - 0.45 * ext + 0.35 * bound  # higher arch when gathered or bounding

    # Spine points in local cat space (facing +X, dorsal up = -Y)
    chest_l = (body_len * 0.38, -1.6 * arch)
    waist_l = (-body_len * 0.05, -3.6 * arch)
    hip_l = (-body_len * 0.45, 0.6 * arch)
    neck_l = (body_len * 0.58, -4.4 - 1.0 * arch)
    head_l = (body_len * 0.75, -5.8 - 0.8 * arch)
    muzzle_l = (body_len * 0.95, -4.8 - 0.5 * arch)

    P = lambda pt: rot_pt(cx, cy, pt[0], pt[1], pitch)
    chest, waist, hip = P(chest_l), P(waist_l), P(hip_l)
    neck, head, muzzle = P(neck_l), P(head_l), P(muzzle_l)

    d = sd_capsule(GX, GY, chest[0], chest[1], waist[0], waist[1], 5.1, 3.6)
    d = smin(d, sd_capsule(GX, GY, waist[0], waist[1], hip[0], hip[1], 3.6, 4.7), 2.8)
    d = smin(d, sd_capsule(GX, GY, chest[0], chest[1], neck[0], neck[1], 4.4, 3.3), 2.3)
    d = smin(d, sd_capsule(GX, GY, neck[0], neck[1], head[0], head[1], 3.3, 4.6), 1.9)
    d = smin(d, sd_capsule(GX, GY, head[0], head[1], muzzle[0], muzzle[1], 4.0, 2.1), 1.5)

    # Crisp pointed cat ears (forward-alert while sprinting!)
    head_ang = pitch - 0.08
    ear_tw = 0.08 * math.sin(phase * 3.0)
    for e_off_x, e_off_y, e_h, e_w, tilt in [
        (-1.0, -3.2, 6.8, 3.1, -0.24 + ear_tw),
        (1.8, -3.4, 6.3, 2.8, 0.14 - ear_tw * 0.7),
    ]:
        eb1 = rot_pt(head[0], head[1], e_off_x - e_w * 0.6, e_off_y, head_ang)
        eb2 = rot_pt(head[0], head[1], e_off_x + e_w * 0.6, e_off_y, head_ang)
        etip = rot_pt(head[0], head[1], e_off_x + math.sin(tilt) * e_h, e_off_y - math.cos(tilt) * e_h, head_ang)
        d = smin(d, sd_triangle(GX, GY, eb1[0], eb1[1], eb2[0], eb2[1], etip[0], etip[1]), 0.7)

    # Articulated 4-beat gallop legs (leading & trailing forelegs, leading & trailing hindlegs)
    paw_strikes = []

    def add_foreleg(phase_off, is_near):
        nonlocal d
        a = stride_ph + phase_off
        # During high bound, stretch forelegs gracefully forward
        sw = math.sin(a) * (1.0 - 0.55 * bound) + 0.85 * bound
        lift = max(0.0, -math.cos(a))
        sh = P((body_len * 0.40, 2.0))
        el = P((body_len * 0.44 + sw * 5.2, 7.2 - lift * 2.2 - bound * 1.5))
        pw = P((body_len * 0.52 + sw * 11.2, 13.0 - lift * 5.2 - bound * 4.5))
        r_scale = 1.0 if is_near else 0.88
        d = smin(d, sd_capsule(GX, GY, sh[0], sh[1], el[0], el[1], 2.1 * r_scale, 1.45 * r_scale), 1.3)
        d = smin(d, sd_capsule(GX, GY, el[0], el[1], pw[0], pw[1], 1.35 * r_scale, 1.15 * r_scale), 0.9)
        if pw[1] >= float(track_y(pw[0])) - 2.4 and bound < 0.15:
            paw_strikes.append((pw[0], float(track_y(pw[0]))))
        return pw

    def add_hindleg(phase_off, is_near):
        nonlocal d
        a = stride_ph + phase_off
        sw = math.sin(a) * (1.0 - 0.55 * bound) - 0.92 * bound
        lift = max(0.0, -math.cos(a))
        hp = P((-body_len * 0.42, 2.2))
        kn = P((-body_len * 0.48 + sw * 5.0, 6.8 - lift * 1.5))
        hk = P((-body_len * 0.62 + sw * 8.5, 9.5 - lift * 3.0))
        pw = P((-body_len * 0.56 + sw * 12.2, 13.4 - lift * 4.8 - bound * 2.5))
        r_scale = 1.0 if is_near else 0.88
        d = smin(d, sd_capsule(GX, GY, hp[0], hp[1], kn[0], kn[1], 3.0 * r_scale, 1.9 * r_scale), 1.6)
        d = smin(d, sd_capsule(GX, GY, kn[0], kn[1], hk[0], hk[1], 1.8 * r_scale, 1.35 * r_scale), 1.1)
        d = smin(d, sd_capsule(GX, GY, hk[0], hk[1], pw[0], pw[1], 1.3 * r_scale, 1.15 * r_scale), 0.85)
        if pw[1] >= float(track_y(pw[0])) - 2.4 and bound < 0.15:
            paw_strikes.append((pw[0], float(track_y(pw[0]))))

    f_lead = add_foreleg(0.0, True)
    add_foreleg(0.55, False)
    add_hindleg(math.pi - 0.25, True)
    add_hindleg(math.pi + 0.35, False)

    # Long sinuous streaming cosmic tail (whipping cleanly behind while sprinting!)
    prev = P((-body_len * 0.54, -0.8))
    tail_len = 26.0
    for seg in range(1, 7):
        su = seg / 6.0
        wave_lat = math.sin(su * 4.2 - stride_ph * 1.0) * (4.2 * su) - 3.6 * su * su
        nxt = P((-body_len * 0.54 - tail_len * su, -0.8 + wave_lat))
        ra = 1.8 * (1.0 - 0.55 * ((seg - 1) / 6.0))
        rb = 1.8 * (1.0 - 0.55 * su)
        d = smin(d, sd_capsule(GX, GY, prev[0], prev[1], nxt[0], nxt[1], ra, rb), 0.85)
        prev = nxt

    # Smooth volumetric rim lighting from upper-right crescent moon (178, 17)
    mask = smoothstep(0.95, -0.55, d)
    gx_n = np.zeros_like(d)
    gy_n = np.zeros_like(d)
    gx_n[:, 1:-1] = (d[:, 2:] - d[:, :-2]) * 0.5
    gy_n[1:-1, :] = (d[2:, :] - d[:-2, :]) * 0.5
    nlen = np.sqrt(gx_n * gx_n + gy_n * gy_n + 1e-5)
    nx, ny = gx_n / nlen, gy_n / nlen
    lx, ly = 178.0 - GX, 17.0 - GY
    llen = np.sqrt(lx * lx + ly * ly + 1e-5)
    ndotl = np.clip((nx * lx + ny * ly) / llen, 0.0, 1.0)
    rim = smoothstep(-3.4, -0.15, d) * (0.45 + 0.55 * ndotl)
    primary_cat = clamp((0.26 + 0.32 * ndotl + 0.42 * rim) * mask)

    # ONE crisp gleaming golden heterochromia eye glint
    eye_pt = rot_pt(head[0], head[1], 2.2, -0.5, head_ang)
    eye_glint = np.exp(-((GX - eye_pt[0]) ** 2 + (GY - eye_pt[1]) ** 2) / 1.7) * 0.96
    accent_cat = clamp(eye_glint * mask)

    return primary_cat, accent_cat, (cx, cy), f_lead, paw_strikes, bound


def render_frame(fi):
    u = fi / float(FRAMES)
    phase = u * 2.0 * math.pi

    R = np.zeros((FH, FW), dtype=np.float32)
    G = np.zeros((FH, FW), dtype=np.float32)

    # 1. Scrolling Parallax Deep-Space Starfield (rushing right-to-left for crisp speed sense!)
    rng = np.random.default_rng(20261216)
    for idx in range(44):
        speed = 0.25 if idx % 3 == 0 else (0.55 if idx % 3 == 1 else 1.0)
        sx = (float(rng.uniform(0, FW)) - u * FW * speed) % FW
        sy = float(rng.uniform(3, 56))
        tw = 0.28 + 0.56 * (0.5 + 0.5 * math.sin(phase * 2.0 + idx * 1.9))
        ix, iy = int(round(sx)), int(round(sy))
        if 0 <= ix < FW and 0 <= iy < FH:
            R[iy, ix] = max(R[iy, ix], tw)
            if idx % 6 == 0 and tw > 0.6:
                G[iy, ix] = max(G[iy, ix], tw * 0.9)
            # Fast foreground stars leave a subtle 2px motion streak
            if speed >= 1.0 and ix + 1 < FW:
                R[iy, ix + 1] = max(R[iy, ix + 1], tw * 0.45)

    # Occasional diagonal shooting star gliding across upper-left sky
    su = (u + 0.18) % 1.0
    if su < 0.24:
        st = su / 0.24
        shx = 68.0 - st * 58.0
        shy = 8.0 + st * 22.0
        for k in range(10):
            px = shx + k * 1.9
            py = shy - k * 0.72
            if 0 <= px < FW and 0 <= py < FH:
                fade = (1.0 - k / 10.0) * math.sin(st * math.pi)
                if k < 3:
                    G[int(py), int(px)] = max(G[int(py), int(px)], fade * 0.95)
                else:
                    R[int(py), int(px)] = max(R[int(py), int(px)], fade * 0.75)

    # 2. Crisp Luminous Crescent Moon (upper-right at 180, 17, NO muddy disk halo)
    mx, my, mr = 180.0, 17.0, 9.6
    d_moon = np.sqrt((GX - mx) ** 2 + (GY - my) ** 2 + 1e-5) - mr
    d_cut = np.sqrt((GX - (mx - 4.0)) ** 2 + (GY - (my - 1.5)) ** 2 + 1e-5) - (mr * 0.90)
    crescent = smoothstep(0.85, -0.55, d_moon) * smoothstep(-0.45, 0.85, d_cut)
    R = np.maximum(R, clamp(crescent * 0.96))
    G = np.maximum(G, clamp(crescent * 0.46))

    # 3. Edge-to-Edge Curved Starlight Orbital Bridge (double glowing rail + scrolling distance ticks!)
    ty_row = track_y(GX)
    rail_top = smoothstep(1.3, 0.0, np.abs(GY - ty_row))
    rail_bot = smoothstep(1.1, 0.0, np.abs(GY - (ty_row + 5.2))) * 0.42
    # Scrolling orbital milestone ticks rushing right-to-left along the bridge
    tick_phase = (GX + u * FW * 3.0) % 18.0
    is_tick = (tick_phase < 2.2) & (GY >= ty_row) & (GY <= ty_row + 5.0)
    # Soft luminous under-glow beneath the bridge
    under = smoothstep(ty_row - 0.5, ty_row + 1.0, GY) * np.exp(-np.maximum(0.0, GY - ty_row) / 6.5) * 0.24
    R = np.maximum(R, clamp(rail_top * 0.88 + rail_bot + under + is_tick.astype(np.float32) * 0.55))
    # Subtle golden energy pulses travelling left along the top rail
    pulse_x = (FW - (u * FW * 2.0) % FW)
    pulse_g = np.exp(-((GX - pulse_x) / 14.0) ** 2) * rail_top * 0.85
    G = np.maximum(G, clamp(pulse_g))

    # 4. Passing Floating 4-Point Star Crystal (synced with the joyful mid-cycle bound!)
    # Enters from right around u=0.35, passes right beneath the cat's reaching paw at u=0.60, exits left
    star_u = (u - 0.35) % 1.0
    if star_u < 0.52:
        st = star_u / 0.52
        stx = 212.0 - st * 218.0
        sty = float(track_y(np.clip(stx, 0, FW - 1))) - 18.0 - 5.0 * math.sin(st * math.pi)
        # Blooms bright right as the cat leaps over & taps it near st ~ 0.48!
        tap = math.exp(-((st - 0.48) / 0.12) ** 2)
        srad = 4.2 + 5.0 * tap
        sg = star4_glow(GX, GY, stx, sty, srad, srad * 1.18, st * 4.5)
        G = np.maximum(G, clamp(sg * (0.78 + 0.22 * tap)))
        R = np.maximum(R, clamp(sg * 0.65))
        if tap > 0.12:
            ring_r = 4.0 + max(0.0, st - 0.40) * 95.0
            dr = np.abs(np.sqrt((GX - stx) ** 2 + (GY - sty) ** 2 + 1e-5) - ring_r)
            G = np.maximum(G, smoothstep(0.95, 0.0, dr) * tap * 0.65)

    # 5. Render the Galloping Cosmic Cat
    cat_r, cat_g, _cat_c, _paw, paw_strikes, bound = render_running_cat(u, phase)
    R = np.maximum(R, cat_r)
    G = np.maximum(G, cat_g)

    # 6. Trailing Stardust Wind Sparks & Paw-Strike Sparkle Puffs (blowing right-to-left behind her!)
    # Persistent wind-swept stardust ribbon streaming behind her tail & paws
    for k in range(18):
        age = (k + (u * 18.0) % 1.0) / 18.0
        sx = 78.0 - age * 72.0
        base_y = float(track_y(np.clip(sx, 0, FW - 1))) - 11.0 - 12.0 * bound * (1.0 - age)
        sy = base_y + math.sin(k * 2.3 + phase * 4.0) * (5.5 + 3.0 * age) - age * 4.0
        if 0 <= sx < FW and 0 <= sy < FH:
            fade = (1.0 - age) ** 0.75 * 0.88
            d2 = (GX - sx) ** 2 + (GY - sy) ** 2
            sp = np.exp(-d2 / 0.85) * fade
            if k % 2 == 0:
                G = np.maximum(G, sp)
            else:
                R = np.maximum(R, sp * 0.82)

    # Bright golden stardust burst right where paws touch the orbital rail!
    for px0, py0 in paw_strikes:
        prng = np.random.default_rng(int(px0 * 13) + fi)
        for p in range(7):
            dx = -float(prng.uniform(1.0, 14.0))
            dy = -float(prng.uniform(0.5, 8.5))
            d2 = (GX - (px0 + dx)) ** 2 + (GY - (py0 + dy)) ** 2
            G = np.maximum(G, np.exp(-d2 / 0.9) * 0.92)
        # Glowing contact spark on the rail itself
        cd2 = ((GX - px0) / 6.0) ** 2 + ((GY - py0) / 1.8) ** 2
        G = np.maximum(G, np.exp(-cd2) * 0.90)

    return clamp(R), clamp(G)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--contact-sheet", type=Path, default=None)
    scratch_sheet = parser.parse_args().contact_sheet
    atlas = np.zeros((ROWS * FH, COLS * FW, 3), dtype=np.uint8)
    for fi in range(FRAMES):
        r, g = render_frame(fi)
        c, row = fi % COLS, fi // COLS
        y0, x0 = row * FH, c * FW
        atlas[y0 : y0 + FH, x0 : x0 + FW, 0] = np.round(r * 255.0).astype(np.uint8)
        atlas[y0 : y0 + FH, x0 : x0 + FW, 1] = np.round(g * 255.0).astype(np.uint8)

    OUT_ATLAS.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(atlas, mode="RGB").save(OUT_ATLAS, format="WEBP", quality=86, method=6)
    print(f"Baked {OUT_ATLAS} ({COLS*FW}x{ROWS*FH}, {FRAMES} frames): {OUT_ATLAS.stat().st_size / 1024:.1f} KB")

    if scratch_sheet is None:
        return
    scratch_sheet.parent.mkdir(parents=True, exist_ok=True)
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], dtype=np.float32)
    bayer_t = (np.tile(bayer, (FH // 4 + 1, FW // 4 + 1))[:FH, :FW] + 0.5) / 16.0
    bg = np.array([9, 29, 56], dtype=np.uint8)
    pri = np.array([[20, 66, 118], [38, 124, 192], [103, 204, 255], [255, 255, 255]], dtype=np.uint8)
    acc = np.array([[56, 122, 192], [120, 194, 255], [194, 232, 255], [255, 255, 255]], dtype=np.uint8)
    picks = [0, 6, 12, 20, 32, 38, 44, 54]
    sheet = np.zeros((2 * FH * 2, 4 * FW * 2, 3), dtype=np.uint8)
    for idx, fi in enumerate(picks):
        c, row = fi % COLS, fi // COLS
        tile = atlas[row * FH : (row + 1) * FH, c * FW : (c + 1) * FW]
        rf = tile[:, :, 0].astype(np.float32) / 255.0
        gf = tile[:, :, 1].astype(np.float32) / 255.0
        use_acc = (gf > rf * 0.65) & (gf > 0.05)
        val = np.where(use_acc, gf, rf)
        lvl = np.clip(np.floor(3.0 * val + 1.0 - bayer_t).astype(np.int32), 0, 3)
        lit = val > 0.04
        out = np.where(use_acc[:, :, None], acc[lvl], pri[lvl])
        out = np.where(lit[:, :, None], out, bg[None, None, :])
        up = np.repeat(np.repeat(out, 2, axis=0), 2, axis=1)
        sy, sx = (idx // 4) * FH * 2, (idx % 4) * FW * 2
        sheet[sy : sy + FH * 2, sx : sx + FW * 2] = up
    Image.fromarray(sheet, mode="RGB").save(scratch_sheet)
    print(f"Saved sprint visual sheet: {scratch_sheet}")


if __name__ == "__main__":
    main()
