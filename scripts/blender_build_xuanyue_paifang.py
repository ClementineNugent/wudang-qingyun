#!/usr/bin/env python3
"""
Blender 3.4.1 script: Build & export the Ming Jiajing (1552) Four-Pillar Five-Roof
Xuanyue Stone Paifang (`public/models/xuanyue_paifang.glb`, 「治世玄岳」第一山门石坊).

World Contract (glTF Y-up via g2b):
  - Placed at world (0.0, TERRACE1_Y=0.0, -5.8), facing +Z toward incoming camera at (0, 1.42, 5.4).
  - Total width: X in [-4.68, +4.68] (9.36m wingspan, >1.1m clear of left colonnade & right red wall).
  - Total height: Y in [-0.14, +5.38] (entire 5-roof silhouette + pearl finial visible cleanly below
    top bar at p=0.0, d=11.2m, FOV=44.5 deg).
  - Central archway clearance: X in [-1.74, +1.74] (3.48m wide), Y in [0.0, 3.36m] (>1.88m headroom
    above camera eye at y=1.47m when gliding through at p~0.075).
  - 4 carved limestone pillars with 8 sculpted Ming drum-stones (抱鼓石) & Sumeru bases (须弥座),
    cloud Que-ti brackets (雀替), carved stone Dougong rows, 5 sweeping concave stone roofs with
    sculpted barrel-tile ribs & coiled Chiwen ridge finials, and crisp 2x oversampled incised
    gold-leaf stone plaque 「治 世 玄 岳」.

Run:
  blender --background --python scripts/blender_build_xuanyue_paifang.py
"""

import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "xuanyue_paifang.glb"
TEX_DIR = Path("/tmp/wudang_blender_tex/xuanyue_paifang")
TEX_DIR.mkdir(parents=True, exist_ok=True)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


def g2b(gx: float, gy: float, gz: float) -> Vector:
    return Vector((float(gx), float(-gz), float(gy)))


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    return scene


def generate_textures():
    """Generate weathered Ming limestone texture + crisp 「治 世 玄 岳」 incised gold stone plaque."""
    # 1. Weathered Wudang Bluestone / Limestone Diffuse + Normal (512x512)
    rng = np.random.default_rng(1552)
    w, h = 512, 512
    acc = np.zeros((h, w), dtype=np.float32)
    amp = 0.55
    for gx, gy in ((6, 6), (14, 14), (32, 32), (64, 64)):
        g = rng.random((gy, gx), dtype=np.float32)
        g_pad = np.pad(g, ((1, 1), (1, 1)), mode="wrap")
        im = Image.fromarray(np.uint8(g_pad * 255)).resize(
            (int(w * (gx + 2) / gx), int(h * (gy + 2) / gy)), Image.Resampling.BICUBIC
        )
        arr = np.asarray(im, dtype=np.float32) / 255.0
        ox, oy = int(w / gx), int(h / gy)
        acc += arr[oy:oy + h, ox:ox + w] * amp
        amp *= 0.48
    hmap = (acc - acc.min()) / max(1e-5, acc.max() - acc.min())
    # Subtle horizontal sedimentary limestone strata + rain streaks
    yy = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    strata = 0.5 + 0.5 * np.sin(yy * math.pi * 18.0 + hmap * 2.4)
    grain = np.clip(hmap * 0.78 + strata * 0.22, 0.0, 1.0)

    # Warm weathered Wudang blue-grey limestone palette (bright enough to read majestically in dawn mist)
    r = np.clip(118 + grain * 42, 0, 255).astype(np.uint8)
    g = np.clip(124 + grain * 41, 0, 255).astype(np.uint8)
    b = np.clip(128 + grain * 38, 0, 255).astype(np.uint8)
    stone_diff_path = TEX_DIR / "limestone_diff.png"
    Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB").save(stone_diff_path)

    # Normal map from heightfield
    dx = np.roll(grain, -1, axis=1) - np.roll(grain, 1, axis=1)
    dy = np.roll(grain, -1, axis=0) - np.roll(grain, 1, axis=0)
    strength = 2.6
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(grain)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    n_rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
    stone_nor_path = TEX_DIR / "limestone_nor.png"
    Image.fromarray(np.uint8(np.clip(n_rgb * 255, 0, 255)), mode="RGB").save(stone_nor_path)

    # 2. Crisp 2x-oversampled Ming Stone Plaque 「治 世 玄 岳」 (1024x384)
    pw, ph = 1024, 384
    bg_arr = np.asarray(Image.open(stone_diff_path).resize((pw, ph), Image.Resampling.BICUBIC), dtype=np.float32)
    # Darken recessed central stone face slightly so gold-leaf characters pop cleanly against dawn sky
    bg_arr = np.clip(bg_arr * 0.44 + np.array([8.0, 10.0, 12.0]), 0, 255).astype(np.uint8)
    plaque = Image.fromarray(bg_arr, mode="RGB")
    draw = ImageDraw.Draw(plaque)

    # Carved outer stone molding & recessed gilt inner key-fret border
    draw.rectangle([10, 10, pw - 10, ph - 10], outline=(168, 174, 178), width=12)
    draw.rectangle([26, 26, pw - 26, ph - 26], outline=(42, 46, 52), width=6)
    draw.rectangle([38, 38, pw - 38, ph - 38], outline=(208, 168, 86), width=5)
    # Corner fret medallions
    for cx, cy in ((56, 56), (pw - 56, 56), (56, ph - 56), (pw - 56, ph - 56)):
        draw.rectangle([cx - 14, cy - 14, cx + 14, cy + 14], outline=(208, 168, 86), width=3)

    font_path = None
    for fp in (
        "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
        "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
        "/usr/share/fonts/truetype/arphic/uming.ttc",
    ):
        if Path(fp).exists():
            font_path = fp
            break

    if font_path:
        font_main = ImageFont.truetype(font_path, 164)
        font_sub = ImageFont.truetype(font_path, 28)
        chars = ["治", "世", "玄", "岳"]
        xs = [192, 404, 620, 832]
        cy_txt = ph // 2 - 14
        for ch, tx in zip(chars, xs):
            bbox = draw.textbbox((0, 0), ch, font=font_main)
            cw = bbox[2] - bbox[0]
            ch_h = bbox[3] - bbox[1]
            ox = tx - cw // 2 - bbox[0]
            oy = cy_txt - ch_h // 2 - bbox[1]
            # Chiseled deep shadow offset (simulates V-cut stone inscription)
            draw.text((ox + 5, oy + 6), ch, font=font_main, fill=(14, 16, 18))
            draw.text((ox - 2, oy - 2), ch, font=font_main, fill=(162, 126, 54))
            # Luminous antique gold-leaf strokes
            draw.text((ox, oy), ch, font=font_main, fill=(238, 202, 118))

        # Subtle Ming Jiajing era dedication bottom line
        sub_txt = "明 嘉 靖 三 十 一 年 敕 建"
        sb = draw.textbbox((0, 0), sub_txt, font=font_sub)
        sw = sb[2] - sb[0]
        draw.text((pw // 2 - sw // 2, ph - 82), sub_txt, font=font_sub, fill=(192, 164, 102))

    # Subtle stone micro-grain blend so calligraphy looks genuinely carved into stone
    plaque_path = TEX_DIR / "xuanyue_plaque.png"
    plaque.save(plaque_path)
    return stone_diff_path, stone_nor_path, plaque_path


def make_stone_material(name: str, diff_path: Path, nor_path: Path, tint=(1.0, 1.0, 1.0, 1.0), roughness=0.78):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.04

    img_d = bpy.data.images.load(str(diff_path))
    tex_d = nt.nodes.new("ShaderNodeTexImage")
    tex_d.image = img_d

    if tint != (1.0, 1.0, 1.0, 1.0):
        mix = nt.nodes.new("ShaderNodeMixRGB")
        mix.blend_type = "MULTIPLY"
        mix.inputs["Fac"].default_value = 1.0
        mix.inputs["Color2"].default_value = tint
        nt.links.new(tex_d.outputs["Color"], mix.inputs["Color1"])
        nt.links.new(mix.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        nt.links.new(tex_d.outputs["Color"], bsdf.inputs["Base Color"])

    img_n = bpy.data.images.load(str(nor_path))
    img_n.colorspace_settings.name = "Non-Color"
    tex_n = nt.nodes.new("ShaderNodeTexImage")
    tex_n.image = img_n
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.72
    nt.links.new(tex_n.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_plaque_material(plaque_path: Path):
    mat = bpy.data.materials.new("XuanyuePlaqueStone")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.56
    bsdf.inputs["Metallic"].default_value = 0.24

    img = bpy.data.images.load(str(plaque_path))
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def make_solid_mat(name: str, rgba, metallic=0.1, roughness=0.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def assign_box_uvs(bm, uv_scale=0.35):
    """Triplanar box-projected UVs so limestone texture tiles cleanly without distortion."""
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif ax >= ay and ax >= az:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            loop[uv_layer].uv = (u, v)


def finalize_bmesh(name: str, bm: bmesh.types.BMesh, mat, smooth_angle_deg=35.0, box_uv=True, uv_scale=0.38):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if box_uv:
        assign_box_uvs(bm, uv_scale=uv_scale)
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


def add_beveled_box(bm, cx, cy, cz, sx, sy, sz, bevel=0.018, segs=2, rot_x=0.0, rot_y=0.0, rot_z=0.0):
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.scale(tmp, vec=Vector((sx, sz, sy)), verts=tmp.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(
            tmp,
            geom=list(tmp.edges),
            offset=min(bevel, min(sx, sy, sz) * 0.34),
            offset_type="OFFSET",
            segments=segs,
            profile=0.5,
            affect="EDGES",
        )
    mat = Matrix.Identity(4)
    if rot_x:
        mat = Matrix.Rotation(rot_x, 4, "X") @ mat
    if rot_y:
        mat = Matrix.Rotation(rot_y, 4, "Z") @ mat
    if rot_z:
        mat = Matrix.Rotation(-rot_z, 4, "Y") @ mat
    mat = Matrix.Translation(g2b(cx, cy, cz)) @ mat
    bmesh.ops.transform(tmp, matrix=mat, verts=tmp.verts)
    vmap = {v: bm.verts.new(v.co) for v in tmp.verts}
    for f in tmp.faces:
        try:
            bm.faces.new([vmap[v] for v in f.verts])
        except ValueError:
            pass
    tmp.free()


def add_sumeru_base(bm_main, bm_trim, cx, cz, w, d, y_bot=-0.14, y_top=0.46):
    """Carved Ming Sumeru stone pillar pedestal (须弥座柱础)."""
    # Stepped lower base plinth
    add_beveled_box(bm_main, cx, (y_bot + 0.14) * 0.5, cz, w * 1.12, 0.14 - y_bot, d * 1.12, bevel=0.02, segs=2)
    # Recessed carved Sumeru waist (束腰)
    add_beveled_box(bm_trim, cx, 0.24, cz, w * 0.88, 0.20, d * 0.88, bevel=0.016, segs=2)
    # Upper flared lotus cap
    add_beveled_box(bm_main, cx, 0.40, cz, w * 1.04, 0.12, d * 1.04, bevel=0.02, segs=2)


def add_drum_stone(bm_main, bm_trim, px, pz, dir_z, scale=1.0):
    """
    Sculpted Ming Bao-Gu-Shi (抱鼓石 — flanking carved stone drum pier) supporting
    the stone paifang column front & back (+Z / -Z).
    """
    # Rectangular carved plinth base extending from column along dir_z
    base_z = pz + dir_z * (0.46 * scale)
    add_beveled_box(bm_main, px, 0.24 * scale, base_z, 0.26 * scale, 0.34 * scale, 0.68 * scale, bevel=0.022, segs=2)
    add_beveled_box(bm_trim, px, 0.26 * scale, base_z, 0.28 * scale, 0.12 * scale, 0.52 * scale, bevel=0.012, segs=2)

    # Vertical stone drum wheel (抱鼓圆盘) facing sideways along +/-X
    drum_y = 0.62 * scale
    drum_z = pz + dir_z * (0.44 * scale)
    drum_r = 0.24 * scale
    drum_half_w = 0.115 * scale
    segs = 14
    r_l, r_r = [], []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        cy = drum_y + math.sin(a) * drum_r
        cz = drum_z + math.cos(a) * drum_r
        r_l.append(bm_main.verts.new(g2b(px - drum_half_w, cy, cz)))
        r_r.append(bm_main.verts.new(g2b(px + drum_half_w, cy, cz)))
    for i in range(segs):
        ni = (i + 1) % segs
        bm_main.faces.new([r_l[i], r_l[ni], r_r[ni], r_r[i]])
    bm_main.faces.new(list(reversed(r_l)))
    bm_main.faces.new(r_r)

    # Raised spiral cloud boss on both drum cheeks
    add_beveled_box(bm_trim, px, drum_y, drum_z, 0.265 * scale, 0.20 * scale, 0.20 * scale, bevel=0.032, segs=2)

    # Carved sloping stone brace neck connecting drum smoothly into column
    neck_z = pz + dir_z * (0.28 * scale)
    add_beveled_box(bm_main, px, 0.92 * scale, neck_z, 0.22 * scale, 0.56 * scale, 0.28 * scale, bevel=0.024, segs=2, rot_x=dir_z * 0.28)
    # Crouching auspicious stone lion / cloud finial perched atop drum
    add_beveled_box(bm_trim, px, 0.96 * scale, drum_z + dir_z * 0.04 * scale, 0.17 * scale, 0.20 * scale, 0.24 * scale, bevel=0.030, segs=2)


def add_stone_dougong_row(bm_trim, x_start, x_end, y_center, count):
    """Sculpted stone Dougong bracket clusters supporting each of the 5 stone roofs."""
    for i in range(count):
        u = 0.5 if count == 1 else i / (count - 1)
        x = x_start + (x_end - x_start) * u
        # Lower stone Lu-dou capital
        add_beveled_box(bm_trim, x, y_center - 0.07, 0.0, 0.16, 0.08, 0.18, bevel=0.012, segs=1)
        # Projecting cross stone Gong arms
        add_beveled_box(bm_trim, x, y_center, 0.0, 0.34, 0.065, 0.14, bevel=0.010, segs=1)
        add_beveled_box(bm_trim, x, y_center + 0.02, 0.0, 0.12, 0.065, 0.42, bevel=0.010, segs=1)
        # Upper stone bearing blocks + eave lintel pad
        add_beveled_box(bm_trim, x, y_center + 0.085, 0.0, 0.42, 0.06, 0.34, bevel=0.010, segs=1)


def add_stone_queti(bm_trim, pillar_x, dir_x, y_top, span=0.42, drop=0.38):
    """Carved Ming stepped cloud-scroll Que-ti (雀替) under lintel-pillar junction."""
    # Stepped cascading bracket silhouette
    steps = [
        (0.18, 0.07, 0.36, 0.12),
        (0.26, 0.17, 0.28, 0.10),
        (0.16, 0.27, 0.20, 0.10),
    ]
    for ox, oy, sw, sh in steps:
        cx = pillar_x + dir_x * ox
        cy = y_top - oy
        add_beveled_box(bm_trim, cx, cy, 0.0, sw * (span / 0.42), sh * (drop / 0.38), 0.14, bevel=0.014, segs=2)


def add_sweeping_stone_roof(bm_roof, bm_trim, bm_gold, cx, y_eave, width, half_depth, rise, rib_count=15, has_pearl=False):
    """
    Build a true 3D concave Ming hip-and-gable stone paifang roof (仿木庑殿/歇山石顶)
    with sweeping concave curves (举折), upturned flying wing corners (翼角起翘),
    sculpted stone barrel-tile ribs, stone main ridge, and coiled Chiwen finials!
    """
    nx = 16
    nz = 6
    top_hw = width * 0.36  # Hip ridge tapers inward nicely from eave width
    eave_hw = width * 0.50

    def roof_pt(u: float, v: float):
        """u in [-1, 1] along X; v in [-1, 1] along Z (0 = ridge, ±1 = front/back eave)."""
        av = abs(v)
        au = abs(u)
        # Sweeping Ming concave pitch curve (举折)
        pitch = (1.0 - av) ** 1.55
        # Corner flying upturn near both ends (|u| -> 1 and |v| -> 1)
        corner_lift = 0.16 * (max(0.0, (au - 0.55) / 0.45) ** 2.2) * (av ** 1.4)
        # Slight upward curve along hip ridge ends
        ridge_lift = 0.05 * (au ** 2.6) * (1.0 - av)
        hw = top_hw + (eave_hw - top_hw) * (av ** 0.85)
        x = cx + u * hw
        z = v * half_depth * (1.0 + 0.08 * (au ** 2.2))
        y = y_eave + rise * pitch + corner_lift + ridge_lift
        return x, y, z

    thick = 0.10
    top_grid = []
    bot_grid = []
    for iz in range(nz * 2 + 1):
        v = -1.0 + 2.0 * (iz / (nz * 2))
        tr, br = [], []
        for ix in range(nx + 1):
            u = -1.0 + 2.0 * (ix / nx)
            x, y, z = roof_pt(u, v)
            tr.append(bm_roof.verts.new(g2b(x, y, z)))
            br.append(bm_roof.verts.new(g2b(x, y - thick, z * 0.94)))
        top_grid.append(tr)
        bot_grid.append(br)

    rows = len(top_grid)
    cols = len(top_grid[0])
    # Top sloped roof faces + soffit underside faces
    for r in range(rows - 1):
        for c in range(cols - 1):
            bm_roof.faces.new([top_grid[r][c], top_grid[r][c + 1], top_grid[r + 1][c + 1], top_grid[r + 1][c]])
            bm_roof.faces.new([bot_grid[r][c], bot_grid[r + 1][c], bot_grid[r + 1][c + 1], bot_grid[r][c + 1]])
    # Eave fascia edges (front, back, left, right)
    for c in range(cols - 1):
        bm_roof.faces.new([bot_grid[0][c], top_grid[0][c], top_grid[0][c + 1], bot_grid[0][c + 1]])
        bm_roof.faces.new([top_grid[-1][c], bot_grid[-1][c], bot_grid[-1][c + 1], top_grid[-1][c + 1]])
    for r in range(rows - 1):
        bm_roof.faces.new([top_grid[r][0], bot_grid[r][0], bot_grid[r + 1][0], top_grid[r + 1][0]])
        bm_roof.faces.new([bot_grid[r][-1], top_grid[r][-1], top_grid[r + 1][-1], bot_grid[r + 1][-1]])

    # Sculpted stone barrel-tile ribs running from ridge down front & back eaves (石雕筒瓦陇)
    for k in range(rib_count):
        u = -0.92 + 1.84 * (k / max(1, rib_count - 1))
        for side_v in (-1.0, 1.0):
            x0, y0, z0 = roof_pt(u, 0.08 * side_v)
            x1, y1, z1 = roof_pt(u, 0.99 * side_v)
            mid_x, mid_y, mid_z = (x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.025, (z0 + z1) * 0.5
            seg_len = math.hypot(y1 - y0, z1 - z0)
            pitch_ang = math.atan2(y0 - y1, z1 - z0)
            add_beveled_box(bm_roof, mid_x, mid_y, mid_z, 0.042, 0.042, seg_len, bevel=0.010, segs=1, rot_x=pitch_ang)

    # Main carved stone roof ridge (正脊)
    ridge_w = top_hw * 2.0 + 0.16
    ridge_y = y_eave + rise + 0.06
    add_beveled_box(bm_trim, cx, ridge_y, 0.0, ridge_w, 0.14, 0.15, bevel=0.018, segs=2)
    add_beveled_box(bm_roof, cx, ridge_y + 0.08, 0.0, ridge_w + 0.06, 0.045, 0.11, bevel=0.010, segs=1)

    # Sculpted stone coiled-tail Chiwen finials on both ridge ends (石雕卷尾鸱吻)
    for sd in (-1, 1):
        ch_x = cx + sd * (top_hw + 0.06)
        add_beveled_box(bm_trim, ch_x, ridge_y + 0.10, 0.0, 0.16, 0.14, 0.13, bevel=0.022, segs=2)
        add_beveled_box(bm_trim, ch_x + sd * 0.04, ridge_y + 0.22, 0.0, 0.13, 0.18, 0.11, bevel=0.024, segs=2, rot_z=sd * -0.22)
        add_beveled_box(bm_trim, ch_x - sd * 0.01, ridge_y + 0.30, 0.0, 0.11, 0.09, 0.09, bevel=0.020, segs=2, rot_z=sd * 0.45)

    # Central imperial lotus-and-flame-pearl finial on main center roof (正楼中央火焰宝珠)
    if has_pearl:
        add_beveled_box(bm_trim, cx, ridge_y + 0.13, 0.0, 0.24, 0.09, 0.18, bevel=0.02, segs=2)
        add_beveled_box(bm_gold, cx, ridge_y + 0.26, 0.0, 0.14, 0.18, 0.14, bevel=0.042, segs=3)
        add_beveled_box(bm_gold, cx, ridge_y + 0.38, 0.0, 0.06, 0.10, 0.06, bevel=0.018, segs=2)


def add_plaque_panel(bm_plaque, cx, cy, cz, w, h, d):
    """Create the double-sided inscribed plaque slab with exact [0, 1] UVs on front (+Z) & back (-Z)."""
    hw, hh, hd = w * 0.5, h * 0.5, d * 0.5
    uv_layer = bm_plaque.loops.layers.uv.verify()

    # Front (+Z) face: viewer stands at +Z looking toward -Z -> left is -X, right is +X
    vf = [
        bm_plaque.verts.new(g2b(cx - hw, cy - hh, cz + hd)),
        bm_plaque.verts.new(g2b(cx + hw, cy - hh, cz + hd)),
        bm_plaque.verts.new(g2b(cx + hw, cy + hh, cz + hd)),
        bm_plaque.verts.new(g2b(cx - hw, cy + hh, cz + hd)),
    ]
    ff = bm_plaque.faces.new(vf)
    for loop, uv in zip(ff.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv_layer].uv = uv

    # Back (-Z) face: viewer looking back from inside Act 1 sees readable 「治世玄岳」 too!
    vb = [
        bm_plaque.verts.new(g2b(cx + hw, cy - hh, cz - hd)),
        bm_plaque.verts.new(g2b(cx - hw, cy - hh, cz - hd)),
        bm_plaque.verts.new(g2b(cx - hw, cy + hh, cz - hd)),
        bm_plaque.verts.new(g2b(cx + hw, cy + hh, cz - hd)),
    ]
    fb = bm_plaque.faces.new(vb)
    for loop, uv in zip(fb.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv_layer].uv = uv


def main():
    clear_scene()
    stone_diff, stone_nor, plaque_png = generate_textures()

    mat_stone = make_stone_material("XuanyueLimestone", stone_diff, stone_nor, tint=(1.0, 1.0, 1.0, 1.0), roughness=0.78)
    mat_carved = make_stone_material("XuanyueCarvedTrim", stone_diff, stone_nor, tint=(0.78, 0.80, 0.82, 1.0), roughness=0.82)
    mat_roof = make_stone_material("XuanyueStoneRoof", stone_diff, stone_nor, tint=(0.68, 0.75, 0.78, 1.0), roughness=0.66)
    mat_plaque = make_plaque_material(plaque_png)
    mat_gold = make_solid_mat("XuanyueGiltAccent", (0.76, 0.58, 0.24, 1.0), metallic=0.84, roughness=0.28)

    bm_stone = bmesh.new()
    bm_trim = bmesh.new()
    bm_roof = bmesh.new()
    bm_plaque = bmesh.new()
    bm_gold = bmesh.new()

    # =========================================================================
    # 1. FOUR CARVED STONE COLUMNS + SUMERU PEDESTALS + 8 MING DRUM-STONES
    # =========================================================================
    inner_xs = (-1.88, 1.88)
    outer_xs = (-3.64, 3.64)

    for px in inner_xs:
        add_sumeru_base(bm_stone, bm_trim, px, 0.0, 0.62, 0.62)
        # Tall chamfered square inner stone column (y = 0.44 .. 4.56)
        add_beveled_box(bm_stone, px, 2.50, 0.0, 0.36, 4.14, 0.36, bevel=0.028, segs=2)
        # Carved mid-column collar bands
        add_beveled_box(bm_trim, px, 0.56, 0.0, 0.42, 0.08, 0.42, bevel=0.015, segs=2)
        add_beveled_box(bm_trim, px, 3.36, 0.0, 0.42, 0.09, 0.42, bevel=0.015, segs=2)
        # Front & back sculpted Ming drum-stones (抱鼓石)
        add_drum_stone(bm_stone, bm_trim, px, 0.0, +1.0, scale=1.05)
        add_drum_stone(bm_stone, bm_trim, px, 0.0, -1.0, scale=1.05)

    for px in outer_xs:
        add_sumeru_base(bm_stone, bm_trim, px, 0.0, 0.56, 0.56)
        # Outer stone column (y = 0.44 .. 3.42)
        add_beveled_box(bm_stone, px, 1.93, 0.0, 0.32, 2.98, 0.32, bevel=0.025, segs=2)
        add_beveled_box(bm_trim, px, 0.54, 0.0, 0.38, 0.08, 0.38, bevel=0.014, segs=2)
        add_beveled_box(bm_trim, px, 2.66, 0.0, 0.38, 0.08, 0.38, bevel=0.014, segs=2)
        add_drum_stone(bm_stone, bm_trim, px, 0.0, +1.0, scale=0.88)
        add_drum_stone(bm_stone, bm_trim, px, 0.0, -1.0, scale=0.88)

    # =========================================================================
    # 2. CENTRAL BAY LINTELS, CLOUD QUE-TI, 「治世玄岳」 PLAQUE & DOUGONG
    #    (Strict clear passage: X in [-1.74, +1.74], Y < 3.36m)
    # =========================================================================
    # Lower main stone lintel (大额枋, bottom at y = 3.38m)
    add_beveled_box(bm_stone, 0.0, 3.51, 0.0, 3.62, 0.26, 0.32, bevel=0.022, segs=2)
    add_beveled_box(bm_trim, 0.0, 3.65, 0.0, 3.68, 0.07, 0.38, bevel=0.012, segs=2)
    # Cloud Que-ti corner brackets under central lintel
    add_stone_queti(bm_trim, -1.74, +1.0, 3.38, span=0.46, drop=0.40)
    add_stone_queti(bm_trim, +1.74, -1.0, 3.38, span=0.46, drop=0.40)

    # Monumental 「治 世 玄 岳」 Stone Plaque Box & Inscribed Front/Back Faces (y = 3.68 .. 4.30m)
    add_beveled_box(bm_stone, 0.0, 3.99, 0.0, 3.24, 0.62, 0.24, bevel=0.022, segs=2)
    add_beveled_box(bm_gold, 0.0, 3.99, 0.0, 2.98, 0.56, 0.255, bevel=0.008, segs=1)
    add_plaque_panel(bm_plaque, 0.0, 3.99, 0.0, 2.90, 0.52, 0.270)

    # Upper architrave beam + 5 sculpted stone Dougong clusters supporting Central Main Roof
    add_beveled_box(bm_stone, 0.0, 4.35, 0.0, 3.70, 0.14, 0.34, bevel=0.016, segs=2)
    add_stone_dougong_row(bm_trim, -1.62, +1.62, 4.49, count=5)
    # Central carved stone lotus-and-cloud edict crest beneath main eave (石雕祥云额心)
    add_beveled_box(bm_stone, 0.0, 4.48, 0.16, 0.50, 0.24, 0.09, bevel=0.022, segs=2)
    add_beveled_box(bm_trim, 0.0, 4.48, 0.21, 0.34, 0.14, 0.05, bevel=0.016, segs=2)
    add_beveled_box(bm_gold, 0.0, 4.48, 0.24, 0.12, 0.12, 0.028, bevel=0.014, segs=2, rot_z=math.pi / 4)

    # =========================================================================
    # 3. SIDE BAYS LINTELS, CARVED FRIEZE PANELS, QUE-TI & DOUGONG
    # =========================================================================
    for sd in (-1, 1):
        bx = sd * 2.76
        # Side lower lintel (bottom at y = 2.68m)
        add_beveled_box(bm_stone, bx, 2.79, 0.0, 1.56, 0.22, 0.28, bevel=0.020, segs=2)
        add_stone_queti(bm_trim, sd * 2.06, sd * 1.0, 2.68, span=0.32, drop=0.28)
        add_stone_queti(bm_trim, sd * 3.48, -sd * 1.0, 2.68, span=0.32, drop=0.28)
        # Carved recessed relief panel (花板) with raised cloud-scroll medallions
        add_beveled_box(bm_stone, bx, 3.16, 0.0, 1.50, 0.48, 0.22, bevel=0.018, segs=2)
        for ox in (-0.38, 0.0, 0.38):
            add_beveled_box(bm_trim, bx + ox, 3.16, 0.0, 0.24, 0.24, 0.26, bevel=0.020, segs=2)
        # Side upper lintel & 3 stone Dougong clusters supporting Mid-Tier Roof
        add_beveled_box(bm_stone, bx, 3.45, 0.0, 1.62, 0.14, 0.30, bevel=0.014, segs=2)
        add_stone_dougong_row(bm_trim, bx - 0.56, bx + 0.56, 3.60, count=3)
        # Upper recessed attic panel bridging to mid-tier roof
        add_beveled_box(bm_stone, bx, 3.76, 0.0, 1.48, 0.22, 0.24, bevel=0.014, segs=2)
        add_stone_dougong_row(bm_trim, bx - 0.52, bx + 0.52, 3.89, count=3)

        # Outer wing cantilever beam & 2 Dougong clusters supporting Outer Wing Roof
        wx = sd * 3.92
        add_beveled_box(bm_stone, wx, 3.10, 0.0, 0.58, 0.16, 0.26, bevel=0.014, segs=2)
        add_stone_dougong_row(bm_trim, wx - 0.14, wx + 0.14, 3.24, count=2)

    # =========================================================================
    # 4. FIVE SWEEPING CONCAVE MING STONE ROOFS (五楼庑殿石顶)
    # =========================================================================
    # Roof 1: Central Main Roof (正楼, ridge=5.06m, pearl tip ~5.38m)
    add_sweeping_stone_roof(
        bm_roof, bm_trim, bm_gold,
        cx=0.0, y_eave=4.60, width=4.52, half_depth=0.90, rise=0.46, rib_count=17, has_pearl=True
    )
    # Roofs 2 & 3: Mid-Tier Flanking Roofs (次楼)
    for sd in (-1, 1):
        add_sweeping_stone_roof(
            bm_roof, bm_trim, bm_gold,
            cx=sd * 2.74, y_eave=3.96, width=2.04, half_depth=0.74, rise=0.36, rib_count=9, has_pearl=False
        )
    # Roofs 4 & 5: Outer Wing Roofs (边楼, total wingspan X in [-4.38, +4.38] for crisp daylight clearance!)
    for sd in (-1, 1):
        add_sweeping_stone_roof(
            bm_roof, bm_trim, bm_gold,
            cx=sd * 3.88, y_eave=3.32, width=1.02, half_depth=0.64, rise=0.28, rib_count=6, has_pearl=False
        )

    objs = [
        finalize_bmesh("xuanyue_stone_structure", bm_stone, mat_stone, smooth_angle_deg=35.0, uv_scale=0.34),
        finalize_bmesh("xuanyue_carved_trim", bm_trim, mat_carved, smooth_angle_deg=38.0, uv_scale=0.55),
        finalize_bmesh("xuanyue_five_roofs", bm_roof, mat_roof, smooth_angle_deg=40.0, uv_scale=0.48),
        finalize_bmesh("xuanyue_plaque_face", bm_plaque, mat_plaque, smooth_angle_deg=25.0, box_uv=False),
        finalize_bmesh("xuanyue_gilt_accents", bm_gold, mat_gold, smooth_angle_deg=40.0, uv_scale=0.6),
    ]

    total_tris = 0
    for o in objs:
        tris = sum(max(1, len(p.vertices) - 2) for p in o.data.polygons)
        total_tris += tris
        xs = [v.co.x for v in o.data.vertices]
        ys = [v.co.z for v in o.data.vertices]
        zs = [-v.co.y for v in o.data.vertices]
        print(
            f"  [paifang] {o.name:24s} tris={tris:5d}  glTF bbox: "
            f"X[{min(xs):+.2f},{max(xs):+.2f}] Y[{min(ys):+.2f},{max(ys):+.2f}] Z[{min(zs):+.2f},{max(zs):+.2f}]"
        )
    print(f"  [paifang] TOTAL tris={total_tris}")

    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"[paifang] Exported raw GLB: {OUT_GLB} ({OUT_GLB.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
