#!/usr/bin/env python3
"""
Blender 3.4.1 script: Build & export the shared Ming Architectural Reuse Kit
`public/models/ming_arch_kit.glb` containing 5 sculpted, instancing-ready meshes:

  1. `dougong`              — Ming 5-step cantilevered Dougong bracket set (明式五踩重昂斗拱)
  2. `chiwen`               — Ming coiled-tail dragon-fish roof ridge finial (明式琉璃卷尾鸱吻)
  3. `lotus_finial`         — Carved 8-petal Ming balustrade lotus finial (雕花莲瓣望柱头)
  4. `palace_lantern_frame` — Hexagonal upturned-eave bronze palace lantern frame (六角飞檐宫灯框)
     `palace_lantern_core`  — Tapered hexagonal silk/amber lantern screen (宫灯透光灯芯)
  5. `cloud_bridge_step`    — Chamfered bluestone floating stair slab with Sumeru waist &
                              carved scrolling-cloud front frieze (倒角雕云青石浮阶)

Conventions:
  - Authored via g2b(gx, gy, gz) -> Blender (gx, -gz, gy) so glTF export (export_yup=True)
    matches Three.js Y-up local coordinates with exact millimeter accuracy.
  - Run: blender --background --python scripts/blender_build_ming_arch_kit.py
"""

import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "ming_arch_kit.glb"
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


def g2b(gx: float, gy: float, gz: float) -> Vector:
    """Convert glTF Y-up (gx, gy, gz) -> Blender Z-up (gx, -gz, gy)."""
    return Vector((float(gx), float(-gz), float(gy)))


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    return scene


def make_mat(name: str, rgba, metallic=0.1, roughness=0.45):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    return mat


def finalize_bmesh(name: str, bm: bmesh.types.BMesh, mat, smooth_angle_deg=38.0, uv_scale=1.6):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * uv_scale, co.y * uv_scale)
            elif ax >= ay and ax >= az:
                loop[uv_layer].uv = (co.y * uv_scale, co.z * uv_scale)
            else:
                loop[uv_layer].uv = (co.x * uv_scale, co.z * uv_scale)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.use_auto_smooth = True
    mesh.auto_smooth_angle = math.radians(smooth_angle_deg)
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_beveled_box(bm, cx, cy, cz, sx, sy, sz, bevel=0.012, segs=2, rot_x=0.0, rot_y=0.0, rot_z=0.0):
    """Create a beveled box in glTF coords (cx, cy, cz) with size (sx, sy, sz)."""
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    # Scale in glTF space -> Blender space (sx, sz, sy)
    bmesh.ops.scale(tmp, vec=Vector((sx, sz, sy)), verts=tmp.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(
            tmp,
            geom=list(tmp.edges),
            offset=min(bevel, min(sx, sy, sz) * 0.35),
            offset_type="OFFSET",
            segments=segs,
            profile=0.5,
            affect="EDGES",
        )
    # Build glTF rotation converted to Blender coords:
    # rx around X -> rx around Blender X
    # ry around glTF Y -> ry around Blender Z
    # rz around glTF Z -> -rz around Blender Y
    mat = Matrix.Identity(4)
    if rot_x:
        mat = Matrix.Rotation(rot_x, 4, "X") @ mat
    if rot_y:
        mat = Matrix.Rotation(rot_y, 4, "Z") @ mat
    if rot_z:
        mat = Matrix.Rotation(-rot_z, 4, "Y") @ mat
    mat = Matrix.Translation(g2b(cx, cy, cz)) @ mat
    bmesh.ops.transform(tmp, matrix=mat, verts=tmp.verts)

    # Copy tmp into bm
    vert_map = {}
    for v in tmp.verts:
        vert_map[v] = bm.verts.new(v.co)
    for f in tmp.faces:
        try:
            bm.faces.new([vert_map[v] for v in f.verts])
        except ValueError:
            pass
    tmp.free()


def add_trapezoid_dou(bm, cx, cy, cz, top_w, top_d, bot_w, bot_d, h, notch_x=False, notch_z=False):
    """Sculpt a classic Ming Dou (斗) capital block with tapered waist (欹) & rim (平)."""
    # 3 vertical rings: bottom (bot), waist (mid), top (top)
    y0 = cy - h * 0.5
    y1 = cy - h * 0.08
    y2 = cy + h * 0.5
    rings = [
        (y0, bot_w * 0.5, bot_d * 0.5),
        (y1, top_w * 0.46, top_d * 0.46),
        (y2, top_w * 0.5, top_d * 0.5),
    ]
    v_rings = []
    for y, hw, hd in rings:
        pts = [
            g2b(cx - hw, y, cz - hd),
            g2b(cx + hw, y, cz - hd),
            g2b(cx + hw, y, cz + hd),
            g2b(cx - hw, y, cz + hd),
        ]
        v_rings.append([bm.verts.new(p) for p in pts])
    for r in range(len(v_rings) - 1):
        a, b = v_rings[r], v_rings[r + 1]
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new([a[i], a[ni], b[ni], b[i]])
    bm.faces.new(list(reversed(v_rings[0])))
    bm.faces.new(v_rings[-1])


def add_curved_gong_arm(bm, cx, cy, cz, length, height, thickness, along="X", steps=10):
    """
    Sculpt a Ming Gong (拱) curved wooden bracket arm with authentic Juansha (卷杀)
    upturned arc ends along X or Z.
    """
    half_l = length * 0.5
    half_t = thickness * 0.5
    rings = []
    for i in range(steps + 1):
        u = -1.0 + 2.0 * (i / steps)  # -1..+1
        au = abs(u)
        # Authentic Juansha curved underside lifting sharply near ends
        lift = height * 0.58 * (max(0.0, (au - 0.32) / 0.68) ** 2.1)
        y_bot = cy - height * 0.5 + lift
        y_top = cy + height * 0.5
        # Slight horizontal bevel taper at outer tips
        ht = half_t * (1.0 - 0.14 * (au ** 3))
        pos = u * half_l
        if along == "X":
            pts = [
                g2b(cx + pos, y_bot, cz - ht),
                g2b(cx + pos, y_bot, cz + ht),
                g2b(cx + pos, y_top, cz + ht),
                g2b(cx + pos, y_top, cz - ht),
            ]
        else:
            pts = [
                g2b(cx - ht, y_bot, cz + pos),
                g2b(cx + ht, y_bot, cz + pos),
                g2b(cx + ht, y_top, cz + pos),
                g2b(cx - ht, y_top, cz + pos),
            ]
        rings.append([bm.verts.new(p) for p in pts])
    for r in range(len(rings) - 1):
        a, b = rings[r], rings[r + 1]
        for k in range(4):
            nk = (k + 1) % 4
            bm.faces.new([a[k], b[k], b[nk], a[nk]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


def add_tube_loft(bm, profile_fn, steps=24, ring_segs=12, cap_start=True, cap_end=True):
    """Generic smooth lofted tube along parameter t in [0, 1].
    profile_fn(t) -> (center_gltf: Vector, rx, ry, tangent_gltf: Vector, up_hint: Vector)
    """
    rings = []
    for i in range(steps + 1):
        t = i / steps
        c, rx, ry, tang, up = profile_fn(t)
        tang = tang.normalized()
        side = tang.cross(up)
        if side.length < 1e-5:
            side = tang.cross(Vector((0, 0, 1)))
        side.normalize()
        binorm = side.cross(tang).normalized()
        ring = []
        for j in range(ring_segs):
            ang = 2.0 * math.pi * j / ring_segs
            pt = c + side * (math.cos(ang) * rx) + binorm * (math.sin(ang) * ry)
            ring.append(bm.verts.new(g2b(pt.x, pt.y, pt.z)))
        rings.append(ring)

    for i in range(steps):
        a, b = rings[i], rings[i + 1]
        for j in range(ring_segs):
            nj = (j + 1) % ring_segs
            bm.faces.new([a[j], a[nj], b[nj], b[j]])
    if cap_start:
        bm.faces.new(list(reversed(rings[0])))
    if cap_end:
        bm.faces.new(rings[-1])


# =============================================================================
# 1. MING DOUGONG BRACKET SET (明式五踩重昂斗拱)
# =============================================================================
def build_dougong(mat):
    bm = bmesh.new()

    # Base Lu-dou (坐斗 / 栌斗)
    add_trapezoid_dou(bm, 0.0, -0.105, 0.0, 0.21, 0.21, 0.145, 0.145, 0.095)

    # Tier 1: Transverse Zheng-xin Gua-gong (正心瓜拱) + Forward-Back Hua-gong (头翘华拱)
    add_curved_gong_arm(bm, 0.0, -0.025, 0.0, length=0.46, height=0.072, thickness=0.078, along="X", steps=10)
    add_curved_gong_arm(bm, 0.0, -0.025, 0.03, length=0.38, height=0.074, thickness=0.078, along="Z", steps=10)

    # Tier 1 Xiao-dou (小斗 / 十八斗) seated on ends of Gua-gong & Hua-gong
    for sx in (-0.19, 0.19):
        add_trapezoid_dou(bm, sx, 0.028, 0.0, 0.088, 0.088, 0.062, 0.062, 0.044)
    for sz in (-0.125, 0.185):
        add_trapezoid_dou(bm, 0.0, 0.028, sz, 0.092, 0.092, 0.064, 0.064, 0.044)

    # Tier 2: Upper Wan-gong (正心万拱) spanning full 0.78m + Forward Xiang-gong (单才厢拱)
    add_curved_gong_arm(bm, 0.0, 0.082, 0.0, length=0.78, height=0.076, thickness=0.082, along="X", steps=12)
    add_curved_gong_arm(bm, 0.0, 0.082, 0.185, length=0.52, height=0.068, thickness=0.070, along="X", steps=10)

    # Tier 2 Diagonal Ming Xia-ang (下昂) cantilevers boldly toward +Z with carved beak tip
    add_beveled_box(bm, 0.0, 0.078, 0.135, 0.076, 0.072, 0.34, bevel=0.010, segs=2, rot_x=0.34)
    # Beak tip (昂嘴) chiselled downward-forward
    add_beveled_box(bm, 0.0, 0.015, 0.285, 0.066, 0.048, 0.085, bevel=0.009, segs=2, rot_x=0.62)

    # Tier 2 Top San-dou (散斗) bearing blocks + Upper Eave Tie Beam Cushion (挑檐枋 / 耍头)
    for sx in (-0.34, 0.0, 0.34):
        add_trapezoid_dou(bm, sx, 0.135, 0.0, 0.092, 0.092, 0.066, 0.066, 0.042)
    for sx in (-0.21, 0.21):
        add_trapezoid_dou(bm, sx, 0.132, 0.185, 0.082, 0.082, 0.058, 0.058, 0.040)

    # Top bearing lintel plate (撩檐枋垫块) tying the bracket cleanly under the eave beam
    add_beveled_box(bm, 0.0, 0.172, 0.075, 0.76, 0.046, 0.24, bevel=0.008, segs=2)

    return finalize_bmesh("dougong", bm, mat, smooth_angle_deg=35.0)


# =============================================================================
# 2. MING COILED-TAIL DRAGON-FISH CHIWEN (明式琉璃卷尾鸱吻)
# =============================================================================
def build_chiwen(mat):
    bm = bmesh.new()

    # Clamping base collar over roof ridge (吞脊底座)
    add_beveled_box(bm, 0.02, 0.04, 0.0, 0.24, 0.11, 0.19, bevel=0.018, segs=2)

    # Dragon head swallowing the ridge toward -X (吞脊龙首)
    add_beveled_box(bm, -0.07, 0.10, 0.0, 0.14, 0.11, 0.17, bevel=0.022, segs=2, rot_z=0.14)
    # Upper snout crest & flared brow
    add_beveled_box(bm, -0.11, 0.16, 0.0, 0.11, 0.065, 0.13, bevel=0.015, segs=2, rot_z=-0.22)
    # Cheek mane bosses (龙腮)
    for sz in (-0.088, 0.088):
        add_beveled_box(bm, -0.02, 0.125, sz, 0.10, 0.075, 0.036, bevel=0.012, segs=2, rot_z=0.25)

    # Sweeping S-curve dragon-fish spine curling into coiled tail (S形卷尾主体)
    def chiwen_spine(t: float):
        if t < 0.55:
            u = t / 0.55
            # Rise steeply from head (+0.03, 0.12) bowing outward to (+0.15, 0.38)
            x = 0.02 + 0.13 * math.sin(u * math.pi * 0.72)
            y = 0.11 + 0.34 * u
            rx = 0.082 * (1.0 - 0.18 * u)
            ry = 0.095 * (1.0 - 0.20 * u)
        else:
            u = (t - 0.55) / 0.45
            # Curl tightly inward toward -X like a classic Ming curled fish-tail (卷尾)
            ang = u * math.pi * 1.18
            x = 0.055 + 0.095 * math.cos(ang)
            y = 0.425 + 0.095 * math.sin(ang)
            rx = 0.066 * (1.0 - 0.52 * u)
            ry = 0.076 * (1.0 - 0.42 * u)
        # Numeric tangent
        eps = 0.01
        t2 = min(1.0, t + eps)
        if t2 < 0.55:
            u2 = t2 / 0.55
            x2 = 0.02 + 0.13 * math.sin(u2 * math.pi * 0.72)
            y2 = 0.11 + 0.34 * u2
        else:
            u2 = (t2 - 0.55) / 0.45
            ang2 = u2 * math.pi * 1.18
            x2 = 0.055 + 0.095 * math.cos(ang2)
            y2 = 0.425 + 0.095 * math.sin(ang2)
        tang = Vector((x2 - x, y2 - y, 0.0))
        if tang.length < 1e-5:
            tang = Vector((-1.0, 0.0, 0.0))
        return Vector((x, y, 0.0)), rx, ry, tang, Vector((0.0, 0.0, 1.0))

    add_tube_loft(bm, chiwen_spine, steps=22, ring_segs=10, cap_start=True, cap_end=True)

    # Dorsal serrated ridge fins along the outer spine curve (背鳍锯齿)
    fin_specs = [
        (0.145, 0.20, 0.075, 0.048, -0.35),
        (0.175, 0.28, 0.088, 0.052, -0.18),
        (0.180, 0.36, 0.092, 0.054, 0.05),
        (0.155, 0.44, 0.082, 0.048, 0.42),
        (0.085, 0.515, 0.072, 0.044, 1.15),
    ]
    for fx, fy, fw, fh, frot in fin_specs:
        add_beveled_box(bm, fx, fy, 0.0, fw, fh, 0.042, bevel=0.008, segs=2, rot_z=frot)

    # Classic Ming Chiwen "sword-hilt" dorsal pin (剑把) projecting from outer back
    add_beveled_box(bm, 0.185, 0.22, 0.0, 0.12, 0.036, 0.042, bevel=0.007, segs=2, rot_z=0.52)
    add_beveled_box(bm, 0.235, 0.255, 0.0, 0.036, 0.068, 0.052, bevel=0.008, segs=2, rot_z=0.52)

    # Flared bifurcated tail scroll crest at top-inner tip (分叉卷尾梢)
    add_beveled_box(bm, -0.025, 0.485, 0.0, 0.085, 0.052, 0.058, bevel=0.010, segs=2, rot_z=0.68)

    return finalize_bmesh("chiwen", bm, mat, smooth_angle_deg=45.0)


# =============================================================================
# 3. CARVED LOTUS BALUSTRADE FINIAL (雕花莲瓣望柱头)
# =============================================================================
def build_lotus_finial(mat):
    bm = bmesh.new()

    # Turned octagonal-to-round stepped pedestal & central lotus bud crown (Lathe profile)
    lathe_profile = [
        (0.000, 0.112),
        (0.024, 0.112),
        (0.036, 0.094),
        (0.058, 0.072),  # Sumeru waist constriction
        (0.082, 0.095),  # Upper lotus seat ring
        (0.105, 0.082),
        (0.145, 0.088),  # Lotus bud belly
        (0.195, 0.074),
        (0.235, 0.044),
        (0.262, 0.022),  # Neck under jewel
        (0.280, 0.032),  # Top pearl jewel (宝珠)
        (0.305, 0.006),  # Sharp finial tip
    ]
    segs = 12
    rings = []
    for y, rad in lathe_profile:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ring.append(bm.verts.new(g2b(math.cos(a) * rad, y, math.sin(a) * rad)))
        rings.append(ring)
    for r in range(len(rings) - 1):
        a, b = rings[r], rings[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new([a[i], b[i], b[ni], a[ni]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    # 8 sculpted outward-curving Ming lotus petals around the calyx (八瓣仰莲)
    for k in range(8):
        ang = k * (math.pi * 0.25)
        ca, sa = math.cos(ang), math.sin(ang)
        # Build each petal as a curved pointed 3-ring shell
        p_layers = [
            (0.078, 0.078, 0.038, 0.016),
            (0.125, 0.112, 0.044, 0.015),
            (0.168, 0.104, 0.028, 0.011),
            (0.198, 0.082, 0.008, 0.006),
        ]
        prings = []
        for py, prad, pw, pth in p_layers:
            # Radial direction (ca, sa), tangent (-sa, ca)
            tx, tz = -sa, ca
            pts = [
                g2b(ca * (prad - pth) - tx * pw, py, sa * (prad - pth) - tz * pw),
                g2b(ca * (prad + pth), py, sa * (prad + pth)),  # raised central petal spine
                g2b(ca * (prad - pth) + tx * pw, py, sa * (prad - pth) + tz * pw),
                g2b(ca * (prad - pth * 1.6), py, sa * (prad - pth * 1.6)),
            ]
            prings.append([bm.verts.new(p) for p in pts])
        for r in range(len(prings) - 1):
            a, b = prings[r], prings[r + 1]
            for i in range(4):
                ni = (i + 1) % 4
                bm.faces.new([a[i], a[ni], b[ni], b[i]])
        bm.faces.new(list(reversed(prings[0])))
        bm.faces.new(prings[-1])

    return finalize_bmesh("lotus_finial", bm, mat, smooth_angle_deg=42.0)


# =============================================================================
# 4. HEXAGONAL UPTURNED-EAVE PALACE LANTERN (明式六角飞檐宫灯)
# =============================================================================
def build_palace_lantern(frame_mat, core_mat):
    bm_f = bmesh.new()
    bm_c = bmesh.new()

    N = 6  # Classic Ming hexagonal palace lantern

    # A. Hexagonal concave sweeping canopy roof (六角攒尖飞檐灯盖)
    roof_rings = [
        (0.145, 0.228, 0.018),  # Wide flared eave lip with upturned corners
        (0.172, 0.176, 0.008),
        (0.215, 0.118, 0.002),
        (0.258, 0.056, 0.000),
        (0.292, 0.022, 0.000),
    ]
    rrings_top = []
    rrings_bot = []
    for y, rad, tip_lift in roof_rings:
        rt, rb = [], []
        for i in range(N):
            a = 2.0 * math.pi * i / N
            # Upturned flying corners (飞角)
            rt.append(bm_f.verts.new(g2b(math.cos(a) * rad, y + tip_lift, math.sin(a) * rad)))
            rb.append(bm_f.verts.new(g2b(math.cos(a) * (rad * 0.94), y + tip_lift - 0.022, math.sin(a) * (rad * 0.94))))
        rrings_top.append(rt)
        rrings_bot.append(rb)
    for r in range(len(rrings_top) - 1):
        a, b = rrings_top[r], rrings_top[r + 1]
        for i in range(N):
            ni = (i + 1) % N
            bm_f.faces.new([a[i], b[i], b[ni], a[ni]])
    # Eave outer fascia lip & soffit underside
    for i in range(N):
        ni = (i + 1) % N
        bm_f.faces.new([rrings_bot[0][i], rrings_top[0][i], rrings_top[0][ni], rrings_bot[0][ni]])
    bm_f.faces.new(rrings_top[-1])
    bm_f.faces.new(list(reversed(rrings_bot[0])))

    # 6 sculpted corner hip-ridge scrolls (六条飞檐戗脊翘角)
    for i in range(N):
        a = 2.0 * math.pi * i / N
        ca, sa = math.cos(a), math.sin(a)
        # Curled eave tip finial
        add_beveled_box(bm_f, ca * 0.225, 0.172, sa * 0.225, 0.028, 0.042, 0.028, bevel=0.006, segs=1, rot_y=-a)

    # Top lotus finial & suspension ring (顶珠吊环)
    add_beveled_box(bm_f, 0.0, 0.312, 0.0, 0.044, 0.046, 0.044, bevel=0.012, segs=2)
    add_beveled_box(bm_f, 0.0, 0.348, 0.0, 0.024, 0.036, 0.024, bevel=0.006, segs=2)

    # Upper & lower hexagonal filigree collar rings (上下雕花框圈)
    for y_ring, r_in, r_out, h_r in ((0.128, 0.126, 0.152, 0.026), (-0.132, 0.102, 0.132, 0.026)):
        top_o, bot_o = [], []
        for i in range(N):
            a = 2.0 * math.pi * i / N
            top_o.append(bm_f.verts.new(g2b(math.cos(a) * r_out, y_ring + h_r * 0.5, math.sin(a) * r_out)))
            bot_o.append(bm_f.verts.new(g2b(math.cos(a) * r_out, y_ring - h_r * 0.5, math.sin(a) * r_out)))
        for i in range(N):
            ni = (i + 1) % N
            bm_f.faces.new([bot_o[i], top_o[i], top_o[ni], bot_o[ni]])
        bm_f.faces.new(top_o)
        bm_f.faces.new(list(reversed(bot_o)))

    # 6 tapered hexagonal corner mullions (六棱瘦骨灯柱)
    for i in range(N):
        a = 2.0 * math.pi * i / N
        ca, sa = math.cos(a), math.sin(a)
        r_mid = 0.132
        add_beveled_box(
            bm_f,
            ca * r_mid,
            -0.002,
            sa * r_mid,
            0.018,
            0.268,
            0.018,
            bevel=0.004,
            segs=1,
            rot_y=-a,
        )

    # Lower lotus-petal drop bowl + pendant bead finial (下莲托与垂珠)
    bot_profile = [
        (-0.145, 0.126),
        (-0.172, 0.095),
        (-0.195, 0.052),
        (-0.222, 0.036),
        (-0.258, 0.024),
        (-0.295, 0.008),
    ]
    brings = []
    for y, rad in bot_profile:
        brings.append([bm_f.verts.new(g2b(math.cos(2 * math.pi * i / N) * rad, y, math.sin(2 * math.pi * i / N) * rad)) for i in range(N)])
    for r in range(len(brings) - 1):
        a, b = brings[r], brings[r + 1]
        for i in range(N):
            ni = (i + 1) % N
            bm_f.faces.new([a[i], a[ni], b[ni], b[i]])
    bm_f.faces.new(brings[0])
    bm_f.faces.new(list(reversed(brings[-1])))

    # B. Tapered hexagonal glowing silk/amber core (宫灯透光灯芯)
    c_top = [bm_c.verts.new(g2b(math.cos(2 * math.pi * i / N) * 0.122, 0.122, math.sin(2 * math.pi * i / N) * 0.122)) for i in range(N)]
    c_bot = [bm_c.verts.new(g2b(math.cos(2 * math.pi * i / N) * 0.104, -0.124, math.sin(2 * math.pi * i / N) * 0.104)) for i in range(N)]
    for i in range(N):
        ni = (i + 1) % N
        bm_c.faces.new([c_bot[i], c_top[i], c_top[ni], c_bot[ni]])
    bm_c.faces.new(c_top)
    bm_c.faces.new(list(reversed(c_bot)))

    obj_f = finalize_bmesh("palace_lantern_frame", bm_f, frame_mat, smooth_angle_deg=35.0)
    obj_c = finalize_bmesh("palace_lantern_core", bm_c, core_mat, smooth_angle_deg=25.0)
    return obj_f, obj_c


# =============================================================================
# 5. CHAMFERED CARVED-CLOUD BLUESTONE FLOATING STEP (倒角雕云青石浮阶)
# =============================================================================
def build_cloud_bridge_step(mat):
    bm = bmesh.new()

    # Normalized unit width=1.0, depth=1.0, top surface at y=0.0, bottom at y=-0.205
    # A. Main bluestone tread slab with generous 45-deg stone bevels (zero razor edges)
    add_beveled_box(bm, 0.0, -0.064, 0.0, 1.0, 0.128, 1.0, bevel=0.022, segs=3)

    # B. Recessed Sumeru-waist underside molding (须弥座束腰托座)
    # Tapered 4-layer cornice underneath
    tiers = [
        (-0.122, 0.455, 0.445),
        (-0.148, 0.415, 0.390),  # waist inset
        (-0.176, 0.430, 0.405),  # lower lip flare
        (-0.205, 0.380, 0.355),  # tapered bottom shadow base
    ]
    trings = []
    for y, hw, hd in tiers:
        pts = [
            g2b(-hw, y, -hd),
            g2b(hw, y, -hd),
            g2b(hw, y, hd),
            g2b(-hw, y, hd),
        ]
        trings.append([bm.verts.new(p) for p in pts])
    for r in range(len(trings) - 1):
        a, b = trings[r], trings[r + 1]
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new([a[i], a[ni], b[ni], b[i]])
    bm.faces.new(trings[0])
    bm.faces.new(list(reversed(trings[-1])))

    # C. Sculpted Ming scrolling-cloud relief medallions along front (+Z) riser face (卷云纹浮雕)
    for sx in (-0.34, -0.17, 0.0, 0.17, 0.34):
        # Central raised cloud-head boss
        add_beveled_box(bm, sx, -0.064, 0.498, 0.095, 0.056, 0.028, bevel=0.011, segs=2)
        # Flanking scrolled cloud curls
        for dx in (-0.052, 0.052):
            add_beveled_box(bm, sx + dx, -0.072, 0.494, 0.036, 0.034, 0.022, bevel=0.008, segs=2)

    # Corner carved Ruyi brackets under front left & right edges (拐角如意云耳)
    for sx in (-0.45, 0.45):
        add_beveled_box(bm, sx, -0.142, 0.435, 0.072, 0.055, 0.078, bevel=0.010, segs=2)

    return finalize_bmesh("cloud_bridge_step", bm, mat, smooth_angle_deg=36.0)


def main():
    clear_scene()

    timber_mat = make_mat("MingCedarTimber", (0.14, 0.07, 0.04, 1.0), metallic=0.05, roughness=0.58)
    bronze_mat = make_mat("MingGiltBronze", (0.52, 0.38, 0.15, 1.0), metallic=0.82, roughness=0.30)
    dark_bronze_mat = make_mat("MingDarkBronze", (0.16, 0.12, 0.08, 1.0), metallic=0.78, roughness=0.36)
    amber_mat = make_mat("MingAmberLantern", (0.95, 0.72, 0.34, 1.0), metallic=0.04, roughness=0.40)
    stone_mat = make_mat("WudangBluestone", (0.34, 0.38, 0.42, 1.0), metallic=0.05, roughness=0.76)

    objs = [
        build_dougong(timber_mat),
        build_chiwen(bronze_mat),
        build_lotus_finial(bronze_mat),
        *build_palace_lantern(dark_bronze_mat, amber_mat),
        build_cloud_bridge_step(stone_mat),
    ]

    # Print triangle & bounds report for exact Three.js integration verification
    total_tris = 0
    for o in objs:
        tris = sum(max(1, len(p.vertices) - 2) for p in o.data.polygons)
        total_tris += tris
        xs = [v.co.x for v in o.data.vertices]
        ys = [v.co.z for v in o.data.vertices]   # glTF Y = Blender Z
        zs = [-v.co.y for v in o.data.vertices]  # glTF Z = -Blender Y
        print(
            f"  [kit] {o.name:22s} tris={tris:4d}  glTF bbox: "
            f"X[{min(xs):+.3f},{max(xs):+.3f}] Y[{min(ys):+.3f},{max(ys):+.3f}] Z[{min(zs):+.3f},{max(zs):+.3f}]"
        )
    print(f"  [kit] TOTAL tris={total_tris}")

    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"[kit] Exported raw GLB: {OUT_GLB} ({OUT_GLB.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
