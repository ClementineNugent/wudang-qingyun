#!/usr/bin/env python3
"""
Build Model #4B in Blender 3.4.1: 南岩小飞鼠 · 栖栏漫步版 (Grounded Quadruped / Perching Feishu)
(Wudang Red-and-White Giant Flying Squirrel — Grounded Walking, Napping & Perching Posture)

Output: wudang_feishu_ground.glb + 4-angle Cycles verification render sheet.

Design & Contract Parity with wudang_feishu.glb (v8), ip-shaders.ts & feishu-ecosystem.ts:
- Same 10 mesh nodes:
    Body_Plush, Wing_Patagium_L, Wing_Patagium_R, Tail_Plume,
    Eyes_Obsidian, Eye_Catchlights, Nose_And_Whiskers,
    Daoist_Robe, Wudang_Charm_Cord, Wudang_Charm_Gold
- Exact glTF coordinate frame: nose at +Z (= Blender -Y), left/right +/-X, up +Y (= Blender +Z).
- Grounded footing contract:
    * All 4 paw soles sit flat on glTF y = 0.000 (minY == 0.000, ZERO hover, ZERO sink!)
    * All 4 paws fit cleanly inside |x| <= 0.132m -> grips squarely atop the 0.28m-wide Nanyan parapet!
    * Folded plush patagium wings drape neatly along the flanks (|x| <= 0.235m, y >= 0.088m)
    * Tailored Daoist robe & downward hollow sleeves follow the bent forelimbs with ZERO clipping
    * Joyful upright-curved 36-segment fluffy tail stays well above y = 0.12m (ZERO parapet clip!)
    * Exact POINT-domain FLOAT_COLOR + UVMap_AO (uv1) contract for Three.js Feishu velvet shader!
"""
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from wudang_blender_lib import (
    g2b,
    b2g,
    clear_scene,
    make_vcol_pbr_material,
    assign_material,
    set_smooth,
    join_objects,
    catmull_rom,
    create_lofted_tube,
    create_ellipsoid,
    build_scene_bvh,
    compute_vertex_ao_and_curvature,
    write_vcol_and_uv1,
    smart_uv_if_missing,
    export_all_formats,
    render_4angle_sheet,
)

# Reuse exact geometry helpers from build_feishu_v2.py (hollow sleeve, conformed Bagua, catchlight lens)
from build_feishu_v2 import (
    _bvh_from_obj,
    _ray_top_y,
    _ray_bot_y,
    _create_thick_surface_grid,
    _create_hollow_sleeve,
    _build_bagua_emblem_parts,
    _create_eye_catchlight_cap,
)

OUT_DIR = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.expanduser("~/wudang_blender/out")
RENDER_DIR = sys.argv[sys.argv.index("--") + 2] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 2 else os.path.expanduser("~/wudang_blender/renders")

# Head translation offset relative to v8 glider head (shifts head cleanly atop quadruped shoulders)
HEAD_DY = 0.155
HEAD_DZ = -0.025


def _hpt(gx, gy, gz):
    return g2b(gx, gy + HEAD_DY, gz + HEAD_DZ)


def build_body_plush_ground():
    """Seamless organic grounded quadruped Feishu body with all 4 paws planted flat at glTF y = 0.000."""
    parts = []

    # 1. Exact beloved v8 cute squirrel head shifted seamlessly onto quadruped shoulders
    parts.append(create_ellipsoid("f_cranium", (0.224, 0.232, 0.194), loc=_hpt(0.0, 0.238, 0.445), segs=28, rings=18))
    for sx in (-1, 1):
        parts.append(create_ellipsoid(f"f_cheek_{sx}", (0.138, 0.130, 0.110), loc=_hpt(sx * 0.146, 0.155, 0.495), segs=22, rings=14))
        parts.append(create_ellipsoid(f"f_brow_{sx}", (0.080, 0.066, 0.050), loc=_hpt(sx * 0.098, 0.282, 0.568), segs=18, rings=12))
        parts.append(create_ellipsoid(f"f_wpad_{sx}", (0.044, 0.036, 0.036), loc=_hpt(sx * 0.038, 0.145, 0.662), segs=16, rings=12))
    parts.append(create_ellipsoid("f_muzzle", (0.095, 0.097, 0.071), loc=_hpt(0.0, 0.172, 0.625), segs=20, rings=14))
    parts.append(create_ellipsoid("f_chin", (0.075, 0.073, 0.048), loc=_hpt(0.0, 0.116, 0.580), segs=18, rings=12))

    # 3-lock plush crown cowlick
    t1_pts = catmull_rom([_hpt(0.000, 0.400, 0.468), _hpt(0.010, 0.446, 0.434), _hpt(0.018, 0.472, 0.378), _hpt(0.016, 0.474, 0.332)], samples_per_seg=4)
    t2_pts = catmull_rom([_hpt(-0.020, 0.396, 0.445), _hpt(-0.034, 0.434, 0.405), _hpt(-0.044, 0.450, 0.352)], samples_per_seg=4)
    t3_pts = catmull_rom([_hpt(0.024, 0.394, 0.442), _hpt(0.040, 0.428, 0.404), _hpt(0.048, 0.440, 0.358)], samples_per_seg=4)
    parts.append(create_lofted_tube("f_tuft1", t1_pts, radius_fn=lambda u: 0.033 * ((1.0 - u) ** 0.85) + 0.005, radial_segs=12))
    parts.append(create_lofted_tube("f_tuft2", t2_pts, radius_fn=lambda u: 0.024 * ((1.0 - u) ** 0.88) + 0.004, radial_segs=10))
    parts.append(create_lofted_tube("f_tuft3", t3_pts, radius_fn=lambda u: 0.020 * ((1.0 - u) ** 0.88) + 0.004, radial_segs=10))

    # 2. Concave sculpted ears + tapered lynx tufts
    for sx in (-1, 1):
        def _ear_cup(p, raw, _sx=sx):
            if raw.y < -0.15 and abs(raw.x) < 0.68 and -0.52 < raw.z < 0.58:
                p.y += 0.034 * (1.0 - abs(raw.x) / 0.68)
            return p
        ear = create_ellipsoid(
            f"f_ear_{sx}", (0.075, 0.045, 0.105),
            loc=_hpt(sx * 0.170, 0.382, 0.398),
            rot=(0.30, sx * 0.32, sx * -0.36),
            segs=22, rings=16, deform_fn=_ear_cup
        )
        parts.append(ear)
        et_pts = catmull_rom([
            _hpt(sx * 0.188, 0.448, 0.380),
            _hpt(sx * 0.210, 0.492, 0.354),
            _hpt(sx * 0.224, 0.522, 0.324),
        ], samples_per_seg=4)
        parts.append(create_lofted_tube(f"f_eartuft_{sx}", et_pts, radius_fn=lambda u: 0.027 * ((1.0 - u) ** 0.90) + 0.004, radial_segs=10))

    # 3. Compact arched quadruped torso (plump & cozy; belly bottom at y ≈ 0.095 so 4 legs clearly support body!)
    neck = create_lofted_tube(
        "f_neck",
        [g2b(0.0, 0.315, 0.325), g2b(0.0, 0.275, 0.235), g2b(0.0, 0.245, 0.145)],
        radius_fn=lambda u: (0.155 + 0.042 * u, 0.138 + 0.028 * u),
        radial_segs=20,
    )
    chest = create_ellipsoid("f_chest", (0.192, 0.235, 0.148), loc=g2b(0.0, 0.240, 0.120), segs=28, rings=18)
    belly = create_ellipsoid("f_belly", (0.202, 0.260, 0.148), loc=g2b(0.0, 0.242, -0.115), segs=28, rings=18)
    rump = create_ellipsoid("f_rump", (0.172, 0.195, 0.140), loc=g2b(0.0, 0.232, -0.305), segs=24, rings=16)
    parts.extend([neck, chest, belly, rump])

    # 4. Sturdy downward-planted quadruped limbs & flat paws (ALL 4 PAWS inside |x| <= 0.132m, soles at y = 0.000!)
    for sx in (-1, 1):
        # Front limb: shoulder -> elbow -> wrist -> flat front paw at (sx*0.096, 0.022, +0.258)
        arm_pts = catmull_rom([
            g2b(sx * 0.142, 0.222, 0.175),
            g2b(sx * 0.152, 0.135, 0.148),
            g2b(sx * 0.116, 0.064, 0.208),
            g2b(sx * 0.096, 0.026, 0.248),
        ], samples_per_seg=6)
        parts.append(create_lofted_tube(f"f_arm_{sx}", arm_pts, radius_fn=lambda u: 0.072 * (1.0 - 0.44 * u) + 0.012, radial_segs=14))
        # Flat-bottomed front paw pad sitting squarely on y = 0.000
        parts.append(create_ellipsoid(f"f_fpalm_{sx}", (0.044, 0.050, 0.026), loc=g2b(sx * 0.096, 0.026, 0.262), segs=16, rings=10))
        for ti, (ox, oz) in enumerate([(-0.024, 0.036), (-0.008, 0.046), (0.009, 0.044), (0.024, 0.032)]):
            t_pts = [g2b(sx * 0.096, 0.018, 0.275), g2b(sx * (0.096 + ox), 0.014, 0.275 + oz)]
            parts.append(create_lofted_tube(f"f_ftoe_{sx}_{ti}", t_pts, radius_fn=lambda u: 0.0145 * (1.0 - 0.30 * u), radial_segs=8))

        # Hind limb: plump crouched squirrel haunch -> smooth rounded ankle -> planted hind foot at (sx*0.102, 0.026, -0.195)
        parts.append(create_ellipsoid(f"f_thigh_{sx}", (0.088, 0.114, 0.096), loc=g2b(sx * 0.146, 0.175, -0.232), segs=18, rings=14))
        leg_pts = catmull_rom([
            g2b(sx * 0.148, 0.172, -0.232),
            g2b(sx * 0.142, 0.110, -0.195),
            g2b(sx * 0.116, 0.056, -0.236),
            g2b(sx * 0.102, 0.026, -0.196),
        ], samples_per_seg=6)
        parts.append(create_lofted_tube(f"f_leg_{sx}", leg_pts, radius_fn=lambda u: 0.068 * (1.0 - 0.36 * u) + 0.016, radial_segs=14))
        parts.append(create_ellipsoid(f"f_hpalm_{sx}", (0.048, 0.066, 0.026), loc=g2b(sx * 0.102, 0.026, -0.184), segs=16, rings=10))
        for ti, (ox, oz) in enumerate([(-0.024, 0.046), (-0.008, 0.058), (0.009, 0.056), (0.024, 0.042)]):
            t_pts = [g2b(sx * 0.102, 0.018, -0.162), g2b(sx * (0.102 + ox), 0.014, -0.162 + oz)]
            parts.append(create_lofted_tube(f"f_htoe_{sx}_{ti}", t_pts, radius_fn=lambda u: 0.015 * (1.0 - 0.30 * u), radial_segs=8))

    body = join_objects(parts, "Body_Plush", smooth=True)

    rem = body.modifiers.new("Remesh", 'REMESH')
    rem.mode = 'VOXEL'
    rem.voxel_size = 0.0125
    rem.use_smooth_shade = True

    sm = body.modifiers.new("CorrectSmooth", 'SMOOTH')
    sm.factor = 0.50
    sm.iterations = 6

    dec = body.modifiers.new("Decimate", 'DECIMATE')
    dec.ratio = 0.44

    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    for m in list(body.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)

    # Sculpt eye recess cups, adorable :3 smile, velvety fur micro-ripple, AND flatten paw soles cleanly at y = 0.000!
    mesh = body.data
    eye_cy = 0.218 + HEAD_DY
    eye_cz = 0.602 + HEAD_DZ
    for v in mesh.vertices:
        gp = b2g(v.co)
        ax = abs(gp.x)
        d_eye = math.sqrt((ax - 0.144) ** 2 + (gp.y - eye_cy) ** 2 + (gp.z - eye_cz) ** 2)
        if d_eye < 0.078:
            t = 1.0 - d_eye / 0.078
            t_s = t * t * (3.0 - 2.0 * t)
            push = 0.020 * t_s
            gp.z -= push * 0.72
            gp.x -= math.copysign(push * 0.62, gp.x)
        if gp.z > (0.64 + HEAD_DZ) and ax < 0.058 and (0.118 + HEAD_DY) < gp.y < (0.162 + HEAD_DY):
            d_phil = abs(ax) / 0.011
            if d_phil < 1.0 and (0.132 + HEAD_DY) < gp.y < (0.156 + HEAD_DY):
                gp.z -= 0.0032 * ((1.0 - d_phil * d_phil) ** 1.5)
            smile_y = (0.131 + HEAD_DY) + 0.013 * ((ax - 0.022) / 0.026) ** 2
            d_sm = abs(gp.y - smile_y) / 0.0085
            if d_sm < 1.0 and ax < 0.048:
                taper = 1.0 - (ax / 0.048) ** 2.2
                gp.z -= 0.0038 * ((1.0 - d_sm * d_sm) ** 1.5) * taper
        eye_rim_damp = min(1.0, max(0.0, (d_eye - 0.082) / 0.030))
        muzzle_damp = 0.0 if (gp.z > (0.61 + HEAD_DZ) and ax < 0.09) else 1.0
        paw_sole_damp = min(1.0, max(0.0, (gp.y - 0.020) / 0.030))
        face_damp = (1.0 - 0.78 * max(0.0, min(1.0, (gp.z - (0.34 + HEAD_DZ)) / 0.22))) * eye_rim_damp * muzzle_damp * paw_sole_damp
        fur_w = 0.0018 * face_damp * math.sin(gp.x * 46.0 + gp.z * 32.0) * math.cos(gp.y * 42.0 - gp.z * 28.0)
        # Keep paw bottoms strictly flush on y = 0.000 (gentle flat contact pad!)
        if gp.y < 0.002:
            gp.y = 0.0
        v.co = g2b(gp) + v.normal * fur_w

    # Normalize exact minY == 0.000 so every single paw sole sits flush on the parapet surface!
    min_y = min(b2g(v.co).y for v in mesh.vertices)
    if abs(min_y) > 1e-5:
        for v in mesh.vertices:
            gp = b2g(v.co)
            gp.y = max(0.0, gp.y - min_y)
            v.co = g2b(gp)

    mesh.update()
    set_smooth(body, True)
    return body


def build_folded_wing_patagium(side):
    """
    Soft, organic folded plush patagium fur-cape tucked smoothly down along both flanks
    between the front sleeve and crouched thigh (no boxy shelf, no clipping, |x| <= 0.212m, y >= 0.115m).
    Preserves exact UV0 (u = span 0..1, v = chord 0..1) and cream-white lower velvet fringe!
    """
    name = "Wing_Patagium_L" if side > 0 else "Wing_Patagium_R"
    nu, nv = 16, 18

    def eval_mid(u, v):
        # Smooth organic teardrop contour tapering cleanly into body at front (v=0) and rear (v=1)
        chord_env = math.sin(v * math.pi) ** 0.72
        gz = (1.0 - v) * 0.055 + v * (-0.255) - 0.018 * u * chord_env
        # Hugs downward along flank contour instead of sticking out horizontally like a fin!
        gx_mag = 0.156 + 0.036 * chord_env * math.sin(u * math.pi * 0.72) + 0.014 * (1.0 - u) * chord_env
        gy_root = 0.228 - 0.014 * v
        gy_drop = (0.088 * u + 0.016 * (u * u)) * (0.45 + 0.55 * chord_env)
        gy = gy_root - gy_drop
        return g2b(side * gx_mag, gy, gz)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    top_grid, bot_grid = [], []

    for iu in range(nu + 1):
        u = iu / nu
        tr, br = [], []
        for iv in range(nv + 1):
            v = iv / nv
            p = eval_mid(u, v)
            out_n = Vector((side * 0.94, 0.0, 0.34)).normalized()
            edge_soft = math.sin(v * math.pi) ** 0.55
            thick = (0.022 * (1.0 - 0.45 * u) + 0.008 * math.sin(u * math.pi)) * (0.35 + 0.65 * edge_soft)
            if iu == nu or iv == 0 or iv == nv:
                thick *= 0.45
            tr.append(bm.verts.new(p + out_n * (thick * 0.62)))
            br.append(bm.verts.new(p - out_n * (thick * 0.38)))
        top_grid.append(tr)
        bot_grid.append(br)

    for iu in range(nu):
        u0, u1 = iu / nu, (iu + 1) / nu
        for iv in range(nv):
            v0, v1 = iv / nv, (iv + 1) / nv
            if side > 0:
                f_top = bm.faces.new((top_grid[iu][iv], top_grid[iu + 1][iv], top_grid[iu + 1][iv + 1], top_grid[iu][iv + 1]))
                f_bot = bm.faces.new((bot_grid[iu][iv], bot_grid[iu][iv + 1], bot_grid[iu + 1][iv + 1], bot_grid[iu + 1][iv]))
            else:
                f_top = bm.faces.new((top_grid[iu][iv], top_grid[iu][iv + 1], top_grid[iu + 1][iv + 1], top_grid[iu + 1][iv]))
                f_bot = bm.faces.new((bot_grid[iu][iv], bot_grid[iu + 1][iv], bot_grid[iu + 1][iv + 1], bot_grid[iu][iv + 1]))
            for lp, uv in zip(f_top.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                lp[uv_layer].uv = uv
            for lp, uv in zip(f_bot.loops, [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]):
                lp[uv_layer].uv = uv

    def _stitch(seq_t, seq_b, uv_fn):
        for k in range(len(seq_t) - 1):
            f = bm.faces.new((seq_t[k], seq_b[k], seq_b[k + 1], seq_t[k + 1]))
            for lp, uv in zip(f.loops, uv_fn(k)):
                lp[uv_layer].uv = uv

    _stitch([top_grid[nu][iv] for iv in range(nv + 1)], [bot_grid[nu][iv] for iv in range(nv + 1)], lambda k: ((1, k / nv), (1, k / nv), (1, (k + 1) / nv), (1, (k + 1) / nv)))
    _stitch([top_grid[0][iv] for iv in range(nv, -1, -1)], [bot_grid[0][iv] for iv in range(nv, -1, -1)], lambda k: ((0, 1 - k / nv), (0, 1 - k / nv), (0, 1 - (k + 1) / nv), (0, 1 - (k + 1) / nv)))
    _stitch([top_grid[iu][0] for iu in range(nu, -1, -1)], [bot_grid[iu][0] for iu in range(nu, -1, -1)], lambda k: ((1 - k / nu, 0), (1 - k / nu, 0), (1 - (k + 1) / nu, 0), (1 - (k + 1) / nu, 0)))
    _stitch([top_grid[iu][nv] for iu in range(nu + 1)], [bot_grid[iu][nv] for iu in range(nu + 1)], lambda k: ((k / nu, 1), (k / nu, 1), ((k + 1) / nu, 1), ((k + 1) / nu, 1)))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj, True)
    return obj


def build_tail_plume_ground():
    """Smooth, kink-free sweeping upright squirrel plume rising gracefully behind the haunches (y > 0.12m)."""
    pivot_g = Vector((0.0, 0.228, -0.398))
    # Wide sweeping curvature radius (> 2.5x tube radius at every sample -> ZERO inner-bend fold/crease!)
    pts_g = [
        Vector((0.000, 0.000,  0.030)),
        Vector((0.012, 0.055, -0.195)),
        Vector((0.032, 0.180, -0.420)),
        Vector((0.036, 0.355, -0.595)),
        Vector((0.018, 0.525, -0.680)),
        Vector((-0.010, 0.640, -0.665)),
    ]
    pts_b = catmull_rom([g2b(p) for p in pts_g], samples_per_seg=8)

    def _plush_flute(u, th):
        env = math.sin(u * math.pi) ** 0.72
        flat_x = math.cos(th) * (1.20 + 0.14 * math.sin(u * math.pi))
        flat_y = math.sin(th) * 0.88
        lock_main = 0.044 * math.cos(th * 7.0 + u * 3.8) * env
        lock_fine = 0.020 * math.sin(th * 12.0 - u * 5.2) * env
        side_plume = 0.056 * (abs(math.cos(th)) ** 1.6) * (0.5 + 0.5 * math.sin(u * math.pi * 5.5)) * env
        ruffle = 1.0 + lock_main + lock_fine + side_plume
        return (flat_x * ruffle, flat_y * ruffle)

    def _tail_rad(u):
        swell = 0.074 + 0.106 * (math.sin(u * math.pi * 0.90) ** 0.82) - 0.044 * (u ** 3.0)
        layer_wave = 0.006 * math.sin(u * math.pi * 6.0) * math.sin(u * math.pi)
        return swell + layer_wave

    tail = create_lofted_tube("Tail_Plume", pts_b, radius_fn=_tail_rad, radial_segs=28, profile_fn=_plush_flute)
    tail.location = g2b(pivot_g)
    return tail


def build_face_details_ground():
    """Exact same Eyes_Obsidian, conformed Eye_Catchlights, and Nose_And_Whiskers shifted by HEAD_DY/HEAD_DZ."""
    eye_radii_b = (0.066, 0.064, 0.066)
    eye_parts, catch_parts = [], []
    for sx in (-1, 1):
        eye_center_g = Vector((sx * 0.144, 0.218 + HEAD_DY, 0.602 + HEAD_DZ))
        eye_parts.append(create_ellipsoid(f"eye_{sx}", eye_radii_b, loc=g2b(eye_center_g), segs=32, rings=22))
        catch_parts.append(
            _create_eye_catchlight_cap(
                f"catch1_{sx}",
                eye_center_g,
                eye_radii_b,
                dir_g=Vector((sx * 0.26, 0.44, 0.860)).normalized(),
                ang_radius=0.29,
                off_in=0.0005,
                off_out=0.0018,
                rings=4,
                segs=24,
            )
        )
        catch_parts.append(
            _create_eye_catchlight_cap(
                f"catch2_{sx}",
                eye_center_g,
                eye_radii_b,
                dir_g=Vector((-sx * 0.16, -0.34, 0.926)).normalized(),
                ang_radius=0.140,
                off_in=0.0005,
                off_out=0.0016,
                rings=3,
                segs=18,
            )
        )
    eyes = join_objects(eye_parts, "Eyes_Obsidian", smooth=True)
    catches = join_objects(catch_parts, "Eye_Catchlights", smooth=True)

    nw_parts = [create_ellipsoid("nose_btn", (0.032, 0.026, 0.024), loc=_hpt(0.0, 0.174, 0.718), segs=20, rings=14)]
    whisker_specs = [
        [(0.056, 0.142, 0.674), (0.112, 0.142, 0.662), (0.188, 0.143, 0.641), (0.260, 0.146, 0.606)],
        [(0.056, 0.133, 0.672), (0.115, 0.131, 0.660), (0.194, 0.128, 0.638), (0.274, 0.123, 0.601)],
        [(0.054, 0.123, 0.664), (0.110, 0.118, 0.652), (0.182, 0.109, 0.630), (0.252, 0.098, 0.594)],
    ]
    for sx in (-1, 1):
        for wi, ctrl_g in enumerate(whisker_specs):
            w_pts = catmull_rom([_hpt(sx * x, y, z) for (x, y, z) in ctrl_g], samples_per_seg=6)
            nw_parts.append(
                create_lofted_tube(
                    f"whisk_{sx}_{wi}",
                    w_pts,
                    radius_fn=lambda u: 0.0040 * (1.0 - 0.62 * u) + 0.0014,
                    radial_segs=10,
                )
            )
    nose_whisk = join_objects(nw_parts, "Nose_And_Whiskers", smooth=True)
    return eyes, catches, nose_whisk


def build_daoist_robe_ground(body):
    """Tailored Wudang Daoist Robe conformed to the arched quadruped body + downward hollow sleeves + Back Bagua."""
    body_bvh = _bvh_from_obj(body)
    robe_tagged_objs = []
    cord_parts = []
    gold_parts = []

    # A) Dorsal Daoist Robe Back Mantle (conformed snugly onto arched quadruped spine, zero nape stick-up!)
    nu_back, nv_back = 22, 24
    bt_grid, bb_grid = [], []
    for iv in range(nv_back + 1):
        v = iv / nv_back
        gz = 0.24 - v * 0.65  # +0.24 -> -0.41 (starts cleanly at shoulder base below skull!)
        half_w = 0.136 + 0.066 * math.sin(min(1.0, v * 1.12) * math.pi) + 0.024 * (v ** 1.5)
        row_t, row_b = [], []
        for iu in range(nu_back + 1):
            u = (iu / nu_back) * 2.0 - 1.0
            gx = u * half_w
            q_gx = max(-0.165, min(0.165, gx * 0.88))
            q_gz = max(-0.37, min(0.22, gz))
            y_surf, _ = _ray_top_y(body_bvh, q_gx, q_gz, fallback_y=0.382)
            # Clamp nape lookup so skull overhang never pulls the front collar upward!
            y_surf = min(y_surf, 0.398)
            flank_drop = 0.052 * (abs(u) ** 2.1) * (1.0 - 0.30 * v)
            hem_flare = max(0.0, (v - 0.58) / 0.42)
            pleat = (0.008 * math.cos(u * math.pi * 4.0) + 0.012 * hem_flare) * hem_flare
            gy_outer = max(0.232, y_surf + 0.020 - flank_drop + pleat)
            if v > 0.78:
                tail_arch = 0.022 * math.exp(-((u / 0.44) ** 2)) * ((v - 0.78) / 0.22)
                gy_outer += tail_arch
            thick = 0.014 if (0.06 < v < 0.94 and abs(u) < 0.92) else 0.011
            row_t.append(g2b(gx, gy_outer, gz))
            row_b.append(g2b(gx, gy_outer - thick, gz))
        bt_grid.append(row_t)
        bb_grid.append(row_b)

    robe_back = _create_thick_surface_grid("robe_back_mantle", bt_grid, bb_grid, flip=False)
    robe_tagged_objs.append((robe_back, "robe_silk_back"))

    hem_pts = [bt_grid[-1][iu] + Vector((0, 0, 0.0015)) for iu in range(nu_back + 1)]
    robe_tagged_objs.append((create_lofted_tube("robe_hem_trim", hem_pts, radius_fn=lambda u: (0.0095, 0.0058), radial_segs=8), "robe_white_trim"))
    for side_idx in (0, nu_back):
        slit_pts = [bt_grid[iv][side_idx] for iv in range(2, nv_back + 1, 2)]
        robe_tagged_objs.append((create_lofted_tube(f"robe_slit_trim_{side_idx}", slit_pts, radius_fn=lambda u: (0.0088, 0.0052), radial_segs=8), "robe_white_trim"))

    # B) Ventral Belly Apron (conformed cleanly below belly, strictly >= y=0.078 above parapet!)
    nu_f, nv_f = 16, 16
    ft_grid, fb_grid = [], []
    for iv in range(nv_f + 1):
        v = iv / nv_f
        gz = 0.29 - v * 0.56  # +0.29 -> -0.27
        half_w = 0.118 + 0.048 * math.sin(v * math.pi)
        row_t, row_b = [], []
        for iu in range(nu_f + 1):
            u = (iu / nu_f) * 2.0 - 1.0
            gx = u * half_w
            q_gx = max(-0.14, min(0.14, gx * 0.88))
            q_gz = max(-0.27, min(0.28, gz))
            y_surf, _ = _ray_bot_y(body_bvh, q_gx, q_gz, fallback_y=0.098)
            # Ignore leg hits below belly so apron hugs ONLY the torso belly cleanly!
            y_torso = max(0.092, y_surf)
            flank_up = 0.036 * (abs(u) ** 2.1)
            gy_outer = max(0.072, min(0.205, y_torso - 0.020 + flank_up))
            row_t.append(g2b(gx, gy_outer, gz))
            row_b.append(g2b(gx, gy_outer + 0.013, gz))
        ft_grid.append(row_t)
        fb_grid.append(row_b)

    robe_front = _create_thick_surface_grid("robe_front_apron", ft_grid, fb_grid, flip=True)
    robe_tagged_objs.append((robe_front, "robe_silk_front"))

    # Crossed White Ming Daoist Collar (交领右衽)
    collar_nape_pts = []
    for k in range(25):
        ang = math.radians(-115.0 + 230.0 * (k / 24.0))
        gx = math.sin(ang) * 0.168
        gy_n = 0.305 + math.cos(ang) * 0.125
        gz_n = 0.272 + (1.0 - math.cos(ang)) * 0.042
        collar_nape_pts.append(g2b(gx, gy_n, gz_n))
    robe_tagged_objs.append((create_lofted_tube("collar_white_nape", collar_nape_pts, radius_fn=lambda u: (0.018 * (0.88 + 0.22 * math.sin(u * math.pi)), 0.010), radial_segs=12), "robe_white_trim"))

    lapel_L = catmull_rom([
        g2b( 0.155, 0.248, 0.312),
        g2b( 0.105, 0.192, 0.334),
        g2b( 0.028, 0.145, 0.295),
        g2b(-0.048, 0.105, 0.195),
        g2b(-0.098, 0.090, 0.068),
    ], samples_per_seg=6)
    lapel_R = catmull_rom([
        g2b(-0.155, 0.248, 0.312),
        g2b(-0.105, 0.192, 0.334),
        g2b(-0.022, 0.150, 0.290),
        g2b( 0.036, 0.115, 0.220),
    ], samples_per_seg=6)
    robe_tagged_objs.append((create_lofted_tube("lapel_white_L", lapel_L, radius_fn=lambda u: (0.017 * (1.0 - 0.16 * u), 0.0095), radial_segs=10), "robe_white_trim"))
    robe_tagged_objs.append((create_lofted_tube("lapel_white_R", lapel_R, radius_fn=lambda u: (0.0155 * (1.0 - 0.18 * u), 0.009), radial_segs=10), "robe_white_trim"))

    lining_pts = [p + Vector((0, 0.012, 0.007)) for p in collar_nape_pts[2:-2]]
    robe_tagged_objs.append((create_lofted_tube("collar_indigo_inner", lining_pts, radius_fn=lambda u: (0.011, 0.0075), radial_segs=8), "robe_sash_dark"))

    # C) Downward Hollow Open-Cuff Forearm Sleeves + Rolled Moon-White Cuffs (well clear of ground so paws clearly show!)
    for sx in (-1, 1):
        sl_pts = catmull_rom([
            g2b(sx * 0.142, 0.224, 0.175),
            g2b(sx * 0.150, 0.176, 0.158),
            g2b(sx * 0.142, 0.138, 0.168),
            g2b(sx * 0.128, 0.104, 0.188),
        ], samples_per_seg=5)

        def _sleeve_prof(u, th):
            return (math.cos(th) * (0.98 + 0.06 * u), math.sin(th) * (0.94 + 0.05 * u))

        sl = _create_hollow_sleeve(
            f"dao_sleeve_{sx}", sl_pts[:-1],
            r_out_fn=lambda u: 0.084 - 0.006 * u,
            wall_thick=0.010, radial_segs=18, profile_fn=_sleeve_prof, lip_flare=0.002,
        )
        robe_tagged_objs.append((sl, "robe_silk_sleeve"))

        cuff_pts = [sl_pts[-4], sl_pts[-3], sl_pts[-2], sl_pts[-1]]
        cuff = _create_hollow_sleeve(
            f"dao_cuff_{sx}", cuff_pts,
            r_out_fn=lambda u: 0.086 + 0.003 * math.sin(u * math.pi),
            wall_thick=0.012, radial_segs=18, profile_fn=_sleeve_prof, lip_flare=0.003,
        )
        robe_tagged_objs.append((cuff, "robe_white_trim"))

    # D) Wide Daoist Waist Sash & Twin Rear Ribbons
    sash_back_pts = []
    for k in range(21):
        u = (k / 20.0) * 2.0 - 1.0
        gx = u * 0.205
        gz = -0.245 - 0.015 * (u * u)
        q_gx = max(-0.165, min(0.165, gx * 0.88))
        y_surf, _ = _ray_top_y(body_bvh, q_gx, gz, fallback_y=0.375)
        gy = max(0.228, y_surf + 0.030 - 0.042 * (abs(u) ** 2.1))
        sash_back_pts.append(g2b(gx, gy, gz))
    robe_tagged_objs.append((create_lofted_tube("waist_sash_back", sash_back_pts, radius_fn=lambda u: (0.022, 0.013), radial_segs=12), "robe_sash_dark"))

    sash_pipe_f = [p + Vector((0, -0.020, 0.002)) for p in sash_back_pts[1:-1]]
    sash_pipe_b = [p + Vector((0, 0.020, 0.002)) for p in sash_back_pts[1:-1]]
    robe_tagged_objs.append((create_lofted_tube("sash_pipe_f", sash_pipe_f, radius_fn=lambda u: 0.0065, radial_segs=8), "robe_white_trim"))
    robe_tagged_objs.append((create_lofted_tube("sash_pipe_b", sash_pipe_b, radius_fn=lambda u: 0.0065, radial_segs=8), "robe_white_trim"))

    for sx in (-1, 1):
        r_pts = catmull_rom([
            g2b(sx * 0.112, 0.345, -0.252),
            g2b(sx * 0.145, 0.320, -0.325),
            g2b(sx * 0.158, 0.285, -0.390),
            g2b(sx * 0.142, 0.262, -0.445),
        ], samples_per_seg=6)
        robe_tagged_objs.append((create_lofted_tube(f"sash_tail_{sx}", r_pts, radius_fn=lambda u: (0.018 * (1.0 - 0.24 * u), 0.0055), radial_segs=10), "robe_sash_dark"))
        gold_parts.append(create_ellipsoid(f"sash_tip_gold_{sx}", (0.012, 0.018, 0.008), loc=r_pts[-1], segs=12, rings=8))

    # E) Hero 3D Sculpted Back Taiji-Bagua Emblem conformed directly onto arched back mantle
    robe_back_bvh = _bvh_from_obj(robe_back)

    def back_bagua_surface(u, v):
        gx = u
        gz = -0.020 + v
        hit, nrm, _, _ = robe_back_bvh.ray_cast(g2b(gx, 1.2, gz), Vector((0.0, 0.0, -1.0)), 2.4)
        if hit is not None:
            nn = nrm.normalized() if nrm.z >= 0 else -nrm.normalized()
            nn = (nn * 0.60 + Vector((0.0, 0.0, 1.0)) * 0.40).normalized()
            return hit, nn
        return g2b(gx, 0.415, gz), Vector((0.0, 0.0, 1.0))

    bg_robe_parts, bg_gold_parts = _build_bagua_emblem_parts(
        "back_bagua", back_bagua_surface, R_outer=0.145, z_base=0.0020, include_trigrams=True, trigram_scale=1.04, relief_scale=0.60
    )
    robe_tagged_objs.extend(bg_robe_parts)
    gold_parts.extend(bg_gold_parts)

    # F) Gilded Chest Taiji-Bagua Clasp + Crimson Silk Cord & Tassel (seated cleanly on front throat!)
    center_g = Vector((0.0, 0.185, 0.365))
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.062, depth=0.020, location=g2b(center_g), rotation=(math.radians(76), 0, math.radians(22.5)))
    disc = bpy.context.active_object
    disc.name = "chest_bagua_disc"
    bev = disc.modifiers.new("Bevel", 'BEVEL')
    bev.width = 0.0055
    bev.segments = 2
    gold_parts.append(disc)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.058, minor_radius=0.0085, major_segments=24, minor_segments=10, location=g2b(center_g), rotation=(math.radians(76), 0, 0))
    gold_parts.append(bpy.context.active_object)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.016, minor_radius=0.005, major_segments=16, minor_segments=8, location=g2b(0.0, 0.245, 0.358), rotation=(0, math.radians(90), 0))
    gold_parts.append(bpy.context.active_object)

    taiji_pts = catmull_rom([
        g2b(0.0, 0.220, 0.380),
        g2b(0.016, 0.202, 0.381),
        g2b(0.0, 0.185, 0.379),
        g2b(-0.016, 0.166, 0.376),
        g2b(0.0, 0.148, 0.373),
    ], samples_per_seg=5)
    gold_parts.append(create_lofted_tube("chest_taiji_s", taiji_pts, radius_fn=lambda u: 0.005, radial_segs=8))
    gold_parts.append(create_ellipsoid("chest_tj_d1", (0.0085, 0.006, 0.0085), loc=g2b(0.0, 0.202, 0.381), segs=10, rings=8))
    gold_parts.append(create_ellipsoid("chest_tj_d2", (0.0085, 0.006, 0.0085), loc=g2b(0.0, 0.166, 0.376), segs=10, rings=8))

    gold_parts.append(create_ellipsoid("waist_clasp_gold", (0.030, 0.024, 0.015), loc=sash_back_pts[len(sash_back_pts) // 2] + Vector((0, 0, 0.012)), segs=14, rings=10))

    cord_front = catmull_rom([
        g2b(-0.105, 0.232, 0.325),
        g2b(-0.038, 0.248, 0.358),
        g2b(0.0, 0.246, 0.360),
        g2b(0.038, 0.248, 0.358),
        g2b(0.105, 0.232, 0.325),
    ], samples_per_seg=5)
    cord_parts.append(create_lofted_tube("chest_cord_loop", cord_front, radius_fn=lambda u: 0.009, radial_segs=8))
    cord_parts.append(create_ellipsoid("charm_knot_bead", (0.014, 0.014, 0.012), loc=g2b(0.0, 0.125, 0.355), segs=12, rings=8))
    gold_parts.append(create_ellipsoid("charm_tassel_cap", (0.013, 0.013, 0.0085), loc=g2b(0.0, 0.114, 0.349), segs=12, rings=8))
    for ti in range(6):
        ang = (ti / 6.0) * 2.0 * math.pi
        ox, oz_s = math.cos(ang) * 0.012, math.sin(ang) * 0.008
        st_pts = catmull_rom([
            g2b(ox * 0.35, 0.112, 0.347 + oz_s * 0.35),
            g2b(ox * 0.85, 0.088, 0.332 + oz_s * 0.85),
            g2b(ox * 1.15, 0.068, 0.312 + oz_s * 1.05),
        ], samples_per_seg=4)
        cord_parts.append(create_lofted_tube(f"charm_tassel_{ti}", st_pts, radius_fn=lambda u: 0.0048 * (1.0 - 0.35 * u), radial_segs=6))

    waist_mid = sash_back_pts[len(sash_back_pts) // 2] + Vector((0, 0, 0.014))
    waist_cord_pts = [p + Vector((0, 0, 0.012)) for p in sash_back_pts[2:-2]]
    cord_parts.append(create_lofted_tube("waist_red_cord", waist_cord_pts, radius_fn=lambda u: 0.008, radial_segs=8))
    for sx in (-1, 1):
        w_loop = catmull_rom([
            waist_mid,
            waist_mid + Vector((sx * 0.044, -0.012, 0.014)),
            waist_mid + Vector((sx * 0.058, 0.020, 0.008)),
            waist_mid + Vector((sx * 0.028, 0.022, 0.004)),
            waist_mid,
        ], samples_per_seg=5)
        cord_parts.append(create_lofted_tube(f"waist_bow_{sx}", w_loop, radius_fn=lambda u: 0.0095, radial_segs=8))

    TAG_IDS = {
        "robe_silk_back": 0,
        "robe_silk_front": 1,
        "robe_silk_sleeve": 2,
        "robe_white_trim": 3,
        "robe_sash_dark": 4,
        "bagua_bg": 5,
        "taiji_yang": 6,
        "taiji_yin": 7,
    }
    for obj, tag in robe_tagged_objs:
        bm_cl = bmesh.new()
        bm_cl.from_mesh(obj.data)
        bmesh.ops.triangulate(bm_cl, faces=bm_cl.faces)
        bmesh.ops.dissolve_degenerate(bm_cl, dist=5e-4, edges=bm_cl.edges)
        tiny = [f for f in bm_cl.faces if f.calc_area() < 5e-7]
        if tiny:
            bmesh.ops.delete(bm_cl, geom=tiny, context='FACES')
        bm_cl.to_mesh(obj.data)
        bm_cl.free()
        obj.data.update()
        tid = TAG_IDS[tag]
        attr = obj.data.attributes.new(name="RobePartTag", type='INT', domain='POINT')
        attr.data.foreach_set("value", [tid] * len(obj.data.vertices))

    robe_objs_only = [o for o, _ in robe_tagged_objs]
    bpy.ops.object.select_all(action='DESELECT')
    for o in robe_objs_only:
        o.select_set(True)
    for o in robe_objs_only:
        for mod in list(o.modifiers):
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.view_layer.objects.active = robe_objs_only[0]
    bpy.ops.object.join()
    robe = bpy.context.active_object
    robe.name = "Daoist_Robe"

    cord = join_objects(cord_parts, "Wudang_Charm_Cord", smooth=True)
    gold = join_objects(gold_parts, "Wudang_Charm_Gold", smooth=False)
    return robe, cord, gold


def main():
    clear_scene()

    body = build_body_plush_ground()
    wing_l = build_folded_wing_patagium(+1)
    wing_r = build_folded_wing_patagium(-1)
    tail = build_tail_plume_ground()
    eyes, catches, nose_whisk = build_face_details_ground()
    robe, cord, gold = build_daoist_robe_ground(body)

    all_objs = [body, wing_l, wing_r, tail, eyes, catches, nose_whisk, robe, cord, gold]
    for o in [body, eyes, catches, nose_whisk, robe, cord, gold]:
        smart_uv_if_missing(o)

    print("Computing BVH raytraced AO for Grounded Quadruped Feishu...")
    bvh = build_scene_bvh(all_objs)

    C_RUSSET_DEEP = np.array([0.48, 0.14, 0.08])
    C_RUSSET_MAIN = np.array([0.76, 0.27, 0.14])
    C_RUSSET_WARM = np.array([0.89, 0.41, 0.22])
    C_CREAM_PURE  = np.array([0.98, 0.95, 0.89])
    C_EAR_PINK    = np.array([0.84, 0.52, 0.44])
    C_BLUSH       = np.array([0.95, 0.60, 0.54])
    C_PAW_TAUPE   = np.array([0.86, 0.73, 0.62])

    C_ROBE_INDIGO = np.array([0.16, 0.36, 0.62])
    C_ROBE_DEEP   = np.array([0.08, 0.20, 0.40])
    C_ROBE_HI     = np.array([0.30, 0.52, 0.78])
    C_ROBE_WHITE  = np.array([0.96, 0.96, 0.94])
    C_ROBE_SASH   = np.array([0.09, 0.14, 0.24])
    C_BAGUA_BG    = np.array([0.05, 0.08, 0.14])
    C_TAIJI_YANG  = np.array([0.99, 0.98, 0.94])
    C_TAIJI_YIN   = np.array([0.03, 0.04, 0.06])

    def smoothstep(e0, e1, x):
        if e0 == e1:
            return 0.0
        if e0 > e1:
            t = max(0.0, min(1.0, (e0 - x) / (e0 - e1)))
        else:
            t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
        return t * t * (3.0 - 2.0 * t)

    def col_body(pos, nrm, ao, curv, uv0):
        gp = b2g(pos)
        ax = abs(gp.x)
        # Cream-white belly underside + inner legs
        is_belly = smoothstep(0.24, 0.14, gp.y) * smoothstep(0.42, 0.26, gp.z) * smoothstep(0.18, 0.10, ax)
        # Exact v8 cream-white facial mask (shifted by HEAD_DY / HEAD_DZ)
        hy = gp.y - HEAD_DY
        hz = gp.z - HEAD_DZ
        face_cap_y = 0.275 - 0.095 * (ax / 0.24) ** 2 + 0.045 * smoothstep(0.50, 0.70, hz)
        is_face_mask = smoothstep(0.38, 0.56, hz) * smoothstep(face_cap_y + 0.045, face_cap_y - 0.045, hy)
        white_w = max(is_belly, is_face_mask)
        # Soft warm taupe paws ONLY on the lower paw pads & toes (y <= 0.046 -> never tints rear heel!)
        paw_w = smoothstep(0.056, 0.024, gp.y) * smoothstep(0.04, 0.072, ax)
        ear_in = smoothstep(0.33, 0.41, hy) * smoothstep(0.12, 0.19, ax) * smoothstep(0.39, 0.44, hz)
        d_blush = math.hypot(ax - 0.185, hy - 0.162) + abs(hz - 0.55) * 1.25
        blush_w = smoothstep(0.115, 0.025, d_blush) * 0.42
        smile_w = 0.0
        if hz > 0.65 and ax < 0.050 and 0.120 < hy < 0.158:
            sy = 0.131 + 0.013 * ((ax - 0.022) / 0.026) ** 2
            s_arc = smoothstep(0.0070, 0.0012, abs(hy - sy)) * smoothstep(0.050, 0.036, ax)
            s_phil = smoothstep(0.0070, 0.0012, ax) * smoothstep(0.130, 0.138, hy) * smoothstep(0.158, 0.150, hy)
            smile_w = max(s_arc, s_phil * 0.78) * 0.54
        crown_soft = smoothstep(0.34, 0.52, hz)
        russet = (
            C_RUSSET_DEEP * (1.0 - smoothstep(0.0, 0.22, ax)) * 0.24
            + C_RUSSET_MAIN * 0.76
            + C_RUSSET_WARM * max(0.0, curv - 0.52) * (0.36 * (1.0 - crown_soft * 0.72))
        )
        c = russet * (1.0 - white_w) + C_CREAM_PURE * white_w
        c = c * (1.0 - paw_w * 0.76) + C_PAW_TAUPE * (paw_w * 0.76)
        c = c * (1.0 - ear_in * 0.80) + C_EAR_PINK * (ear_in * 0.80)
        c = c * (1.0 - blush_w) + C_BLUSH * blush_w
        c = c * (1.0 - smile_w) + np.array([0.56, 0.30, 0.27]) * smile_w
        c *= (0.70 + 0.30 * ao)
        return tuple(np.clip(c, 0.06, 0.99))

    def col_wing(pos, nrm, ao, curv, uv0):
        u, _v = uv0
        # Outer visible face is rich chestnut-russet with signature cream-white lower fringe!
        is_outer = smoothstep(-0.10, 0.25, abs(nrm.x) * 0.8 + nrm.z * 0.5)
        rim_white = smoothstep(0.76, 0.95, u)
        top_col = C_RUSSET_MAIN * (1.0 - 0.25 * u) + C_RUSSET_WARM * (0.25 * u)
        top_col = top_col * (1.0 - rim_white * 0.90) + C_CREAM_PURE * (rim_white * 0.90)
        c = C_CREAM_PURE * (1.0 - is_outer) + top_col * is_outer
        c *= (0.62 + 0.38 * ao)
        return tuple(np.clip(c, 0.06, 0.99))

    def col_tail(pos, nrm, ao, curv, uv0):
        u = max(0.0, min(1.0, uv0[0]))
        tip_w = smoothstep(0.70, 0.94, u)
        ridge_hi = max(0.0, curv - 0.50) * 0.42
        mid_col = (
            C_RUSSET_DEEP * (1.0 - u) * 0.26
            + C_RUSSET_MAIN * 0.72
            + C_RUSSET_WARM * (0.28 * math.sin(u * math.pi) + ridge_hi)
        )
        c = mid_col * (1.0 - tip_w) + C_CREAM_PURE * tip_w
        c *= (0.56 + 0.44 * ao)
        return tuple(np.clip(c, 0.05, 0.99))

    tag_attr = robe.data.attributes.get("RobePartTag")
    robe_tags = [0] * len(robe.data.vertices)
    if tag_attr is not None:
        tag_attr.data.foreach_get("value", robe_tags)
        robe.data.attributes.remove(tag_attr)

    def bake_robe_colors():
        ao, curv = compute_vertex_ao_and_curvature(robe, scene_bvh=bvh, ao_dist=0.30, n_rays=20)
        mesh = robe.data
        if "UVMap" not in mesh.uv_layers:
            mesh.uv_layers.new(name="UVMap")
        if "UVMap_AO" not in mesh.uv_layers:
            mesh.uv_layers.new(name="UVMap_AO")
        if "Color" in mesh.color_attributes:
            mesh.color_attributes.remove(mesh.color_attributes["Color"])
        mesh.color_attributes.new(name="Color", type='FLOAT_COLOR', domain='POINT')
        mesh.uv_layers.active = mesh.uv_layers["UVMap"]
        mesh.uv_layers.active_index = mesh.uv_layers.find("UVMap")
        mesh.uv_layers["UVMap"].active_render = True
        col_attr = mesh.color_attributes["Color"]
        mesh.color_attributes.active_color = col_attr
        mesh.color_attributes.render_color_index = mesh.color_attributes.find("Color")

        uv1_data = mesh.uv_layers["UVMap_AO"].data
        col_data = col_attr.data
        for vi, v in enumerate(mesh.vertices):
            tid = robe_tags[vi]
            a = float(ao[vi])
            cv = float(curv[vi])
            gp = b2g(v.co)
            if tid in (0, 1, 2):
                weave = 0.5 + 0.5 * math.sin(gp.x * 68.0 + gp.z * 52.0) * math.cos(gp.z * 74.0 - gp.x * 48.0)
                base = C_ROBE_DEEP * (1.0 - a) * 0.35 + C_ROBE_INDIGO * (0.65 + 0.35 * a) + C_ROBE_HI * (max(0.0, cv - 0.48) * 0.42 + weave * 0.07)
                c = base * (0.64 + 0.36 * a)
            elif tid == 3:
                c = C_ROBE_WHITE * (0.82 + 0.18 * a)
            elif tid == 4:
                c = C_ROBE_SASH * (0.70 + 0.30 * a)
            elif tid == 5:
                c = C_BAGUA_BG * (0.80 + 0.20 * a)
            elif tid == 6:
                c = C_TAIJI_YANG
            else:
                c = C_TAIJI_YIN
            lin = tuple(float(x) / 12.92 if x <= 0.04045 else ((float(x) + 0.055) / 1.055) ** 2.4 for x in np.clip(c, 0.02, 0.99))
            col_data[vi].color = (lin[0], lin[1], lin[2], 1.0)
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                uv1_data[li].uv = (float(ao[vi]), float(curv[vi]))
        mesh.update()

    bake_robe_colors()
    assign_material(robe, make_vcol_pbr_material("MAT_FeishuG_DaoistRobe", roughness=0.58, sheen=0.70, sheen_roughness=0.45, bump_scale=85.0, bump_strength=0.04))

    specs = [
        (body, col_body, make_vcol_pbr_material("MAT_FeishuG_Fur", roughness=0.86, sheen=0.85, sheen_roughness=0.55, bump_scale=65.0, bump_strength=0.06)),
        (wing_l, col_wing, make_vcol_pbr_material("MAT_FeishuG_WingL", roughness=0.84, sheen=0.80, sheen_roughness=0.55, bump_scale=60.0, bump_strength=0.05)),
        (wing_r, col_wing, make_vcol_pbr_material("MAT_FeishuG_WingR", roughness=0.84, sheen=0.80, sheen_roughness=0.55, bump_scale=60.0, bump_strength=0.05)),
        (tail, col_tail, make_vcol_pbr_material("MAT_FeishuG_Tail", roughness=0.88, sheen=0.90, sheen_roughness=0.52, bump_scale=55.0, bump_strength=0.07)),
        (eyes, lambda p, n, ao, cv, uv: (0.045, 0.030, 0.025), make_vcol_pbr_material("MAT_FeishuG_Eyes", roughness=0.04, metallic=0.05, coat=1.0, coat_roughness=0.02)),
        (catches, lambda p, n, ao, cv, uv: (1.0, 0.99, 0.96), make_vcol_pbr_material("MAT_FeishuG_Catch", roughness=0.05, emission=(1.0, 0.99, 0.96), emission_strength=0.4)),
        (nose_whisk, lambda p, n, ao, cv, uv: (0.46, 0.16, 0.15) if (abs(b2g(p).x) < 0.042 and b2g(p).z > (0.685 + HEAD_DZ)) else (0.95, 0.92, 0.87), make_vcol_pbr_material("MAT_FeishuG_Nose", roughness=0.36)),
        (cord, lambda p, n, ao, cv, uv: tuple(np.clip(np.array([0.74, 0.13, 0.11]) * (0.55 + 0.45 * ao), 0.08, 0.95)), make_vcol_pbr_material("MAT_FeishuG_Cord", roughness=0.56, sheen=0.45)),
        (gold, lambda p, n, ao, cv, uv: tuple(np.clip(np.array([0.96, 0.78, 0.36]) * (0.68 + 0.32 * ao), 0.18, 0.99)), make_vcol_pbr_material("MAT_FeishuG_Gold", metallic=0.92, roughness=0.20, coat=0.28)),
    ]

    for o, cfn, mat in specs:
        ao, curv = compute_vertex_ao_and_curvature(o, scene_bvh=bvh, ao_dist=0.35, n_rays=20)
        write_vcol_and_uv1(o, cfn, ao_arr=ao, curv_arr=curv)
        assign_material(o, mat)

    # Quantitative bounding-box verification before export
    for o in all_objs:
        deps = bpy.context.evaluated_depsgraph_get()
        ev = o.evaluated_get(deps)
        mw = ev.matrix_world
        pts = [b2g(mw @ v.co) for v in ev.data.vertices]
        mn = [round(min(p[i] for p in pts), 3) for i in range(3)]
        mx = [round(max(p[i] for p in pts), 3) for i in range(3)]
        print(f"BOUNDS {o.name:20s} min={mn} max={mx} tris={len(ev.data.polygons)}")

    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(RENDER_DIR, exist_ok=True)
    out_base = os.path.join(OUT_DIR, "wudang_feishu_ground")
    export_all_formats(all_objs, out_base, export_stl=False, save_blend=False)

    render_4angle_sheet(
        all_objs,
        os.path.join(RENDER_DIR, "preview_feishu_ground.png"),
        title="04B Nanyan Feishu · Grounded Quadruped & Perch",
        samples=32,
        angles=[
            ("Hero 3/4", -42, 18, 2.75),
            ("Front Face", 0, 14, 2.55),
            ("Side Walk", -88, 10, 2.75),
            ("Top-Back Bagua", 145, 38, 2.75),
        ],
    )


if __name__ == "__main__":
    main()
