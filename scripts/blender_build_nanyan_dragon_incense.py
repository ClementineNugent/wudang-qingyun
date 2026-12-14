#!/usr/bin/env python3
r"""
Blender 5.3.1 script: Build & export `public/models/nanyan_dragon_incense.glb`
(南岩宫两仪殿 · 元代石雕龙头香 + 三足双耳青铜香炉与燃香)

Run:
  "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python scripts/blender_build_nanyan_dragon_incense.py
  npx --yes gltfpack -i public/models/nanyan_dragon_incense.raw.glb -o public/models/nanyan_dragon_incense.glb -cc -km -kn

Specs:
  - Origin (0, 0, 0): center of carved stone window sill inside NanyanDragonIncense open arch
  - Orientation: Blender -Y -> glTF/Three.js +Z (faces viewer in Shot A; dragon extends outward into canyon -Z / rises in +Y)
  - 4 clean named Meshes:
      1. DragonIncense_BronzeCenser  (antique patinated bronze tripod ding with twin upturned ears)
      2. DragonIncense_AshAndSticks  (incense ash mound + glowing red sandalwood incense sticks)
      3. DragonIncense_StoneDragon   (carved weathered Yuan mossy stone cantilevered dragon beam & head)
      4. DragonIncense_MiniBurner    (small antique bronze burner perched atop the stone dragon's head)
"""
import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_RAW = REPO_ROOT / "public" / "models" / "nanyan_dragon_incense.raw.glb"
OUT_RAW.parent.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. PURE NUMPY + BPY PROCEDURAL PBR TEXTURES (ZERO PIL DEPENDENCY!)
# ---------------------------------------------------------------------------
def _tileable_fbm(w: int, h: int, seed: int = 11) -> np.ndarray:
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), dtype=np.float32)
    amp = 0.55
    ys = np.linspace(0.0, 1.0, h, endpoint=False, dtype=np.float32)
    xs = np.linspace(0.0, 1.0, w, endpoint=False, dtype=np.float32)
    for g_sz in (8, 16, 32, 64):
        grid = rng.random((g_sz, g_sz), dtype=np.float32)
        gy = ys * g_sz
        gx = xs * g_sz
        y0 = np.floor(gy).astype(np.int32) % g_sz
        x0 = np.floor(gx).astype(np.int32) % g_sz
        y1 = (y0 + 1) % g_sz
        x1 = (x0 + 1) % g_sz
        fy = (gy - np.floor(gy))[:, None]
        fx = (gx - np.floor(gx))[None, :]
        fy = fy * fy * (3.0 - 2.0 * fy)
        fx = fx * fx * (3.0 - 2.0 * fx)
        v00 = grid[y0[:, None], x0[None, :]]
        v10 = grid[y0[:, None], x1[None, :]]
        v01 = grid[y1[:, None], x0[None, :]]
        v11 = grid[y1[:, None], x1[None, :]]
        val = (v00 * (1.0 - fx) + v10 * fx) * (1.0 - fy) + (v01 * (1.0 - fx) + v11 * fx) * fy
        acc += val * amp
        amp *= 0.5
    return (acc - acc.min()) / max(1e-5, float(acc.max() - acc.min()))


def _make_bpy_image(name: str, rgb: np.ndarray, is_data: bool = False):
    h, w, _ = rgb.shape
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb, 0.0, 1.0)
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=False)
    img.pixels.foreach_set(rgba.ravel())
    if is_data:
        img.colorspace_settings.name = "Non-Color"
    img.pack()
    return img


def _height_to_normal_rgb(hmap: np.ndarray, strength: float = 3.2) -> np.ndarray:
    dx = np.roll(hmap, -1, axis=1) - np.roll(hmap, 1, axis=1)
    dy = np.roll(hmap, -1, axis=0) - np.roll(hmap, 1, axis=0)
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(hmap)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    return np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)


def generate_textures():
    W, H = 512, 512

    # --- A. Antique Patinated Temple Bronze ---
    g1 = _tileable_fbm(W, H, seed=21)
    g2 = _tileable_fbm(W, H, seed=53)
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]
    band = np.exp(-(((yy - 0.52) / 0.08) ** 2)) * (0.5 + 0.5 * np.sin(xx * math.tau * 18.0))
    rim_ring = np.exp(-(((yy - 0.72) / 0.025) ** 2)) + np.exp(-(((yy - 0.34) / 0.025) ** 2))
    h_bronze = np.clip(g1 * 0.55 + band * 0.25 + rim_ring * 0.25, 0.0, 1.0)
    verdigris = np.clip((g2 - 0.52) * 2.2, 0.0, 1.0) * (1.0 - rim_ring * 0.6)

    br_r = np.clip(0.32 + 0.24 * g1 + 0.14 * rim_ring - 0.14 * verdigris, 0.08, 0.72)
    br_g = np.clip(0.25 + 0.19 * g1 + 0.11 * rim_ring + 0.05 * verdigris, 0.08, 0.62)
    br_b = np.clip(0.16 + 0.11 * g1 + 0.05 * rim_ring + 0.09 * verdigris, 0.06, 0.48)
    br_rough = np.clip(0.42 + 0.28 * verdigris - 0.14 * rim_ring + 0.10 * g2, 0.22, 0.85)
    br_metal = np.clip(0.84 - 0.42 * verdigris, 0.25, 0.92)

    # --- B. Carved Weathered Yuan Mossy Dragon Stone ---
    s1 = _tileable_fbm(W, H, seed=77)
    s2 = _tileable_fbm(W, H, seed=91)
    scales = (
        0.5
        + 0.5
        * np.sin(xx * math.tau * 12.0 + np.sin(yy * math.tau * 6.0) * 1.4)
        * np.cos(yy * math.tau * 12.0)
    )
    h_stone = np.clip(s1 * 0.62 + scales * 0.24 + s2 * 0.14, 0.0, 1.0)
    moss = np.clip((s2 - 0.54) * 2.4, 0.0, 1.0) * 0.55

    st_r = np.clip(0.36 + 0.24 * s1 + 0.08 * scales - 0.12 * moss, 0.12, 0.68)
    st_g = np.clip(0.37 + 0.23 * s1 + 0.08 * scales - 0.02 * moss, 0.14, 0.68)
    st_b = np.clip(0.34 + 0.20 * s1 + 0.06 * scales - 0.14 * moss, 0.12, 0.62)
    st_rough = np.clip(0.76 + 0.16 * s2 - 0.08 * scales, 0.58, 0.96)

    return {
        "bronze_diff": _make_bpy_image("bronze_diff", np.stack([br_r, br_g, br_b], axis=-1), False),
        "bronze_nor": _make_bpy_image("bronze_nor", _height_to_normal_rgb(h_bronze, 3.0), True),
        "bronze_orm": _make_bpy_image(
            "bronze_orm", np.stack([np.ones_like(br_rough), br_rough, br_metal], axis=-1), True
        ),
        "stone_diff": _make_bpy_image("stone_diff", np.stack([st_r, st_g, st_b], axis=-1), False),
        "stone_nor": _make_bpy_image("stone_nor", _height_to_normal_rgb(h_stone, 4.2), True),
        "stone_orm": _make_bpy_image(
            "stone_orm", np.stack([np.ones_like(st_rough), st_rough, np.zeros_like(st_rough)], axis=-1), True
        ),
    }


# ---------------------------------------------------------------------------
# 2. BLENDER HELPERS
# ---------------------------------------------------------------------------
def make_pbr_mat(
    name: str,
    base_rgba=(0.5, 0.5, 0.5, 1.0),
    roughness=0.5,
    metallic=0.0,
    base_tex=None,
    orm_tex=None,
    nor_tex=None,
    nor_strength=1.0,
    emission_rgba=None,
    emission_strength=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = base_rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    if emission_rgba is not None and emission_strength > 0:
        em_inp = bsdf.inputs.get("Emission Color") or bsdf.inputs.get("Emission")
        if em_inp:
            em_inp.default_value = emission_rgba
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength

    if base_tex is not None:
        t = nodes.new("ShaderNodeTexImage")
        t.image = base_tex
        links.new(t.outputs["Color"], bsdf.inputs["Base Color"])

    if orm_tex is not None:
        t = nodes.new("ShaderNodeTexImage")
        t.image = orm_tex
        sep = nodes.new("ShaderNodeSeparateColor")
        links.new(t.outputs["Color"], sep.inputs["Color"])
        links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    if nor_tex is not None:
        t = nodes.new("ShaderNodeTexImage")
        t.image = nor_tex
        nmap = nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = nor_strength
        links.new(t.outputs["Color"], nmap.inputs["Color"])
        links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def ensure_uvs(bm, scale=1.4):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        uvs = [lp[uv_layer].uv for lp in f.loops]
        du = max(u.x for u in uvs) - min(u.x for u in uvs)
        dv = max(u.y for u in uvs) - min(u.y for u in uvs)
        if du < 1e-4 or dv < 1e-4:
            n = f.normal
            an = (abs(n.x), abs(n.y), abs(n.z))
            for lp in f.loops:
                co = lp.vert.co
                if an[2] >= an[0] and an[2] >= an[1]:
                    lp[uv_layer].uv = (co.x * scale, co.y * scale)
                elif an[0] >= an[1]:
                    lp[uv_layer].uv = (co.y * scale, co.z * scale)
                else:
                    lp[uv_layer].uv = (co.x * scale, co.z * scale)


def create_mesh(name, bm, mat, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ensure_uvs(bm, scale=1.4)
    for f in bm.faces:
        f.smooth = smooth
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def add_lathe(bm, profile_rz, segs=32, center=(0.0, 0.0, 0.0)):
    cx, cy, cz = center
    uv_layer = bm.loops.layers.uv.verify()
    rings = []
    n_p = len(profile_rz)
    for r, z in profile_rz:
        ring = []
        for s in range(segs):
            ang = (s / segs) * math.tau
            ring.append(bm.verts.new((cx + math.cos(ang) * r, cy + math.sin(ang) * r, cz + z)))
        rings.append(ring)
    for pi in range(n_p - 1):
        v0 = pi / max(1, n_p - 1)
        v1 = (pi + 1) / max(1, n_p - 1)
        for s in range(segs):
            sn = (s + 1) % segs
            u0, u1 = s / segs, (s + 1) / segs
            try:
                f = bm.faces.new((rings[pi][s], rings[pi][sn], rings[pi + 1][sn], rings[pi + 1][s]))
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass


def add_swept_tube(bm, points_r, segs=12, cap_ends=True):
    """Sweep a circular cross-section along 3D (x, y, z, radius) control points."""
    rings = []
    pts = [Vector((p[0], p[1], p[2])) for p in points_r]
    rads = [p[3] for p in points_r]
    n = len(pts)
    for i in range(n):
        if i == 0:
            tang = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            tang = (pts[-1] - pts[-2]).normalized()
        else:
            tang = (pts[i + 1] - pts[i - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tang.z) < 0.92 else Vector((1, 0, 0))
        side = tang.cross(up).normalized()
        ortho = side.cross(tang).normalized()
        ring = []
        r = rads[i]
        for s in range(segs):
            a = (s / segs) * math.tau
            p = pts[i] + (side * math.cos(a) + ortho * math.sin(a)) * r
            ring.append(bm.verts.new(p))
        rings.append(ring)
    for i in range(n - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            try:
                bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
            except ValueError:
                pass
    if cap_ends and len(rings) >= 2:
        try:
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
        except ValueError:
            pass


def add_ellipsoid(bm, center, radii, u_segs=14, v_segs=10, rot_euler=(0.0, 0.0, 0.0)):
    mat = Matrix.Translation(Vector(center)) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal(
        (radii[0], radii[1], radii[2], 1.0)
    )
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=1.0, matrix=mat)


# ---------------------------------------------------------------------------
# 3. BUILD SCENE GEOMETRY (Blender Z-up; -Y faces viewer / +Z in Three.js)
# ---------------------------------------------------------------------------
def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex = generate_textures()

    bronze_mat = make_pbr_mat(
        "NanyanBronzeMat",
        base_rgba=(0.42, 0.34, 0.22, 1.0),
        roughness=0.45,
        metallic=0.76,
        base_tex=tex["bronze_diff"],
        orm_tex=tex["bronze_orm"],
        nor_tex=tex["bronze_nor"],
        nor_strength=1.4,
    )
    stone_mat = make_pbr_mat(
        "NanyanDragonStoneMat",
        base_rgba=(0.48, 0.48, 0.44, 1.0),
        roughness=0.84,
        metallic=0.0,
        base_tex=tex["stone_diff"],
        orm_tex=tex["stone_orm"],
        nor_tex=tex["stone_nor"],
        nor_strength=1.8,
    )
    ash_mat = make_pbr_mat("IncenseAshMat", base_rgba=(0.56, 0.54, 0.50, 1.0), roughness=0.95, metallic=0.0)
    stick_mat = make_pbr_mat(
        "IncenseStickMat",
        base_rgba=(0.72, 0.14, 0.10, 1.0),
        roughness=0.72,
        metallic=0.0,
        emission_rgba=(0.85, 0.18, 0.08, 1.0),
        emission_strength=0.35,
    )
    ember_mat = make_pbr_mat(
        "IncenseEmberMat",
        base_rgba=(1.0, 0.48, 0.12, 1.0),
        roughness=0.4,
        emission_rgba=(1.0, 0.42, 0.08, 1.0),
        emission_strength=4.5,
    )

    # =========================================================================
    # A. FOREGROUND ANTIQUE BRONZE TRIPOD CENSER (centered at x=0, y=-0.04, z=0..0.68)
    # =========================================================================
    bm_censer = bmesh.new()
    cy_off = -0.02
    # Main bulbous Ming ding bowl profile (r, z)
    bowl_profile = [
        (0.02, 0.13),
        (0.18, 0.14),
        (0.28, 0.19),
        (0.35, 0.28),
        (0.37, 0.37),
        (0.34, 0.46),
        (0.27, 0.53),
        (0.255, 0.57),
        (0.31, 0.61),
        (0.315, 0.635),
        (0.27, 0.645),
        (0.245, 0.615),
        (0.23, 0.52),
        (0.02, 0.50),
    ]
    add_lathe(bm_censer, bowl_profile, segs=36, center=(0.0, cy_off, 0.0))

    # Decorative equatorial relief collar ring around belly
    collar_profile = [(0.365, 0.345), (0.388, 0.362), (0.388, 0.388), (0.365, 0.402)]
    add_lathe(bm_censer, collar_profile, segs=36, center=(0.0, cy_off, 0.0))

    # 3 stout curved tripod lion-paw legs grounding firmly at z = 0.0
    for li in range(3):
        ang = math.radians(-90 + li * 120)
        ca, sa = math.cos(ang), math.sin(ang)
        leg_pts = [
            (ca * 0.24, cy_off + sa * 0.24, 0.21, 0.068),
            (ca * 0.27, cy_off + sa * 0.27, 0.14, 0.056),
            (ca * 0.26, cy_off + sa * 0.26, 0.07, 0.048),
            (ca * 0.28, cy_off + sa * 0.28, 0.022, 0.058),
            (ca * 0.29, cy_off + sa * 0.29, 0.0, 0.062),
        ]
        add_swept_tube(bm_censer, leg_pts, segs=12)

    # 2 sweeping upturned S-curved dragon-ear handles (冲天耳) on left & right!
    for sd in (-1.0, 1.0):
        ear_pts = [
            (sd * 0.31, cy_off, 0.44, 0.036),
            (sd * 0.41, cy_off, 0.46, 0.034),
            (sd * 0.47, cy_off, 0.55, 0.032),
            (sd * 0.48, cy_off, 0.68, 0.030),
            (sd * 0.44, cy_off, 0.78, 0.028),
            (sd * 0.51, cy_off, 0.84, 0.034),
        ]
        add_swept_tube(bm_censer, ear_pts, segs=12)
        # Scroll finial curl at tip of ear handle
        add_ellipsoid(bm_censer, (sd * 0.52, cy_off, 0.85), (0.042, 0.032, 0.042), 10, 8)

    # Central raised lion-mask / taotie front medallion boss facing viewer (-Y)
    add_ellipsoid(bm_censer, (0.0, cy_off - 0.365, 0.37), (0.095, 0.048, 0.082), 14, 10)
    add_ellipsoid(bm_censer, (-0.04, cy_off - 0.395, 0.39), (0.025, 0.022, 0.022), 8, 6)
    add_ellipsoid(bm_censer, (0.04, cy_off - 0.395, 0.39), (0.025, 0.022, 0.022), 8, 6)

    create_mesh("DragonIncense_BronzeCenser", bm_censer, bronze_mat, smooth=True)

    # =========================================================================
    # B. ASH MOUND + 7 GLOWING RED INCENSE STICKS
    # =========================================================================
    bm_ash = bmesh.new()
    ash_profile = [(0.005, 0.595), (0.10, 0.588), (0.19, 0.568), (0.245, 0.545)]
    add_lathe(bm_ash, ash_profile, segs=24, center=(0.0, cy_off, 0.0))
    create_mesh("DragonIncense_Ash", bm_ash, ash_mat, smooth=True)

    bm_sticks = bmesh.new()
    bm_embers = bmesh.new()
    stick_offsets = [
        (0.0, 0.0, 0.26, 0.0, 0.0),
        (-0.048, 0.015, 0.24, 0.04, -0.06),
        (0.052, -0.01, 0.25, -0.03, 0.07),
        (-0.025, -0.042, 0.23, -0.06, -0.03),
        (0.032, 0.044, 0.24, 0.05, 0.04),
        (-0.078, -0.015, 0.22, -0.02, -0.09),
        (0.082, 0.018, 0.22, 0.03, 0.08),
    ]
    for sx, sy, sh, rx, ry in stick_offsets:
        p0 = Vector((sx, cy_off + sy, 0.57))
        p1 = Vector((sx + ry * 0.25, cy_off + sy + rx * 0.25, 0.57 + sh))
        add_swept_tube(
            bm_sticks,
            [(p0.x, p0.y, p0.z, 0.009), (p1.x, p1.y, p1.z, 0.0075)],
            segs=6,
            cap_ends=True,
        )
        add_ellipsoid(bm_embers, (p1.x, p1.y, p1.z + 0.006), (0.012, 0.012, 0.015), 8, 6)
    create_mesh("DragonIncense_Sticks", bm_sticks, stick_mat, smooth=True)
    create_mesh("DragonIncense_Embers", bm_embers, ember_mat, smooth=True)

    # =========================================================================
    # C. CARVED WEATHERED YUAN STONE DRAGON BEAM & HEAD (rising & cantilevering behind censer!)
    #    Sharp sculpted Yuan stone carving: undulating tapered serpentine dragon neck & torso
    #    rising from carved cloud pedestal with angular dorsal ridge plates, flared shoulder claws,
    #    and an unmistakable roaring Chinese stone dragon head (projecting snout, open jaw,
    #    bold furrowed brows, deep eyes, sweeping whiskers, and forked dragon antlers!).
    # =========================================================================
    bm_dragon = bmesh.new()

    # Carved stepped cloud-base stone plinth anchoring the dragon solidly to the cantilevered sill
    plinth_prof = [(0.30, 0.0), (0.28, 0.12), (0.25, 0.22), (0.21, 0.28)]
    add_lathe(bm_dragon, plinth_prof, segs=16, center=(0.0, 0.40, 0.0))

    # Undulating S-curved serpentine dragon body column tapering cleanly toward the neck
    body_spine = [
        (0.0, 0.40, 0.14, 0.22),
        (-0.04, 0.44, 0.40, 0.195),
        (0.04, 0.49, 0.68, 0.18),
        (-0.05, 0.52, 0.96, 0.165),
        (0.02, 0.50, 1.22, 0.15),
        (0.0, 0.44, 1.44, 0.14),
    ]
    add_swept_tube(bm_dragon, body_spine, segs=16)

    # Crisp angular carved dragon belly plates & dorsal ridge spines (NOT puffy spheres!)
    for k in range(8):
        t_k = k / 7.0
        kz = 0.24 + t_k * 1.12
        kx = math.sin(k * 1.25) * 0.045
        ky = 0.42 + math.sin(t_k * math.pi) * 0.10
        sw = 0.19 - t_k * 0.045
        # Chiseled flat belly rib bar facing viewer (-Y)
        add_ellipsoid(bm_dragon, (kx, ky - sw * 0.72, kz), (sw * 0.85, 0.055, 0.048), 10, 6)
        # Flanking carved stone cloud/fin ridges flaring sharply left & right
        for sd in (-1.0, 1.0):
            fin_pts = [
                (kx + sd * (sw * 0.75), ky - 0.02, kz - 0.02, 0.042),
                (kx + sd * (sw * 1.18), ky + 0.03, kz + 0.03, 0.030),
                (kx + sd * (sw * 1.38), ky + 0.08, kz + 0.07, 0.016),
            ]
            add_swept_tube(bm_dragon, fin_pts, segs=6)

    # Carved front dragon forelimbs / claws gripping the cloud column below the head
    for sd in (-1.0, 1.0):
        arm_pts = [
            (sd * 0.15, 0.44, 1.08, 0.055),
            (sd * 0.26, 0.36, 1.02, 0.046),
            (sd * 0.22, 0.26, 0.94, 0.040),
        ]
        add_swept_tube(bm_dragon, arm_pts, segs=8)
        for ci in (-1, 0, 1):
            claw_pts = [
                (sd * 0.22, 0.26, 0.94, 0.022),
                (sd * (0.20 + ci * 0.035), 0.18, 0.90 - abs(ci) * 0.01, 0.012),
            ]
            add_swept_tube(bm_dragon, claw_pts, segs=6)

    # =========================================================================
    # ICONIC SCULPTED YUAN STONE DRAGON HEAD (龙头) at z = 1.44..1.86
    # Clear projecting snout, open roaring jaw, bold brows, sweeping whiskers & antlers!
    # =========================================================================
    hy = 0.40
    hz = 1.56
    # Broad imperial dragon cranium
    add_ellipsoid(bm_dragon, (0.0, hy + 0.02, hz + 0.05), (0.19, 0.21, 0.15), 14, 10)
    # Long projecting squared upper dragon snout extending boldly forward (-Y -> +Z in Three.js!)
    snout_pts = [
        (0.0, hy - 0.04, hz + 0.02, 0.135),
        (0.0, hy - 0.18, hz + 0.01, 0.115),
        (0.0, hy - 0.31, hz + 0.03, 0.095),
        (0.0, hy - 0.36, hz + 0.06, 0.072),
    ]
    add_swept_tube(bm_dragon, snout_pts, segs=10)
    # Upturned bridge-of-nose dragon crest ridge
    add_ellipsoid(bm_dragon, (0.0, hy - 0.32, hz + 0.085), (0.085, 0.065, 0.048), 10, 6)
    # Open lower jaw angled slightly downward so roaring mouth shadow reads cleanly!
    jaw_pts = [
        (0.0, hy - 0.02, hz - 0.07, 0.11),
        (0.0, hy - 0.16, hz - 0.11, 0.09),
        (0.0, hy - 0.27, hz - 0.12, 0.068),
    ]
    add_swept_tube(bm_dragon, jaw_pts, segs=8)
    # Carved dragon beard scroll beneath lower jaw
    add_swept_tube(
        bm_dragon,
        [
            (0.0, hy - 0.22, hz - 0.15, 0.045),
            (0.0, hy - 0.18, hz - 0.24, 0.032),
            (0.0, hy - 0.12, hz - 0.31, 0.018),
        ],
        segs=6,
    )

    # Bold furrowed brow ridges, deep eyes, flared nostrils, fangs, sweeping whiskers & forked antlers!
    for sd in (-1.0, 1.0):
        # Sharp angled imperial brow crest over eye socket
        brow_pts = [
            (sd * 0.04, hy - 0.14, hz + 0.11, 0.036),
            (sd * 0.13, hy - 0.10, hz + 0.15, 0.042),
            (sd * 0.21, hy - 0.02, hz + 0.16, 0.032),
        ]
        add_swept_tube(bm_dragon, brow_pts, segs=8)
        # Bulging dragon eyeball tucked under brow
        add_ellipsoid(bm_dragon, (sd * 0.115, hy - 0.12, hz + 0.08), (0.042, 0.040, 0.038), 10, 8)
        # Flared nostrils on tip of snout
        add_ellipsoid(bm_dragon, (sd * 0.055, hy - 0.33, hz + 0.045), (0.036, 0.034, 0.030), 8, 6)
        # Carved fangs inside open mouth
        add_swept_tube(
            bm_dragon,
            [
                (sd * 0.062, hy - 0.24, hz - 0.02, 0.018),
                (sd * 0.060, hy - 0.25, hz - 0.085, 0.008),
            ],
            segs=6,
        )
        # Sweeping S-curved Ming dragon whiskers flaring widely for unmistakable silhouette!
        whisker_pts = [
            (sd * 0.09, hy - 0.26, hz + 0.01, 0.024),
            (sd * 0.22, hy - 0.22, hz - 0.01, 0.020),
            (sd * 0.32, hy - 0.12, hz + 0.04, 0.016),
            (sd * 0.36, hy - 0.04, hz + 0.11, 0.011),
        ]
        add_swept_tube(bm_dragon, whisker_pts, segs=8)
        # Swept back flared cheek mane flames
        mane_pts = [
            (sd * 0.17, hy + 0.02, hz + 0.02, 0.048),
            (sd * 0.28, hy + 0.08, hz + 0.06, 0.036),
            (sd * 0.33, hy + 0.14, hz + 0.11, 0.020),
        ]
        add_swept_tube(bm_dragon, mane_pts, segs=8)
        # Prominent swept-back forked Yuan dragon antlers (鹿角) silhouetted boldly against canyon sky!
        antler_main = [
            (sd * 0.09, hy + 0.02, hz + 0.15, 0.034),
            (sd * 0.17, hy + 0.10, hz + 0.27, 0.026),
            (sd * 0.24, hy + 0.18, hz + 0.39, 0.019),
            (sd * 0.28, hy + 0.22, hz + 0.46, 0.012),
        ]
        add_swept_tube(bm_dragon, antler_main, segs=8)
        antler_tine = [
            (sd * 0.17, hy + 0.10, hz + 0.27, 0.022),
            (sd * 0.25, hy + 0.06, hz + 0.35, 0.014),
            (sd * 0.29, hy + 0.04, hz + 0.40, 0.009),
        ]
        add_swept_tube(bm_dragon, antler_tine, segs=6)

    # Lotus-carved flat stone platform atop the dragon's crown supporting the mini dragon-head incense burner!
    crown_pad = [(0.14, 1.72), (0.18, 1.76), (0.16, 1.80), (0.01, 1.80)]
    add_lathe(bm_dragon, crown_pad, segs=20, center=(0.0, hy + 0.03, 0.0))

    create_mesh("DragonIncense_StoneDragon", bm_dragon, stone_mat, smooth=True)

    # =========================================================================
    # D. ICONIC MINI BRONZE BURNER PERCHED ATOP THE DRAGON'S HEAD (z = 1.80..2.08)
    # =========================================================================
    bm_mini = bmesh.new()
    mcy = hy + 0.02
    mini_prof = [
        (0.01, 1.83),
        (0.075, 1.84),
        (0.115, 1.89),
        (0.105, 1.96),
        (0.088, 1.99),
        (0.108, 2.015),
        (0.082, 2.015),
        (0.01, 1.98),
    ]
    add_lathe(bm_mini, mini_prof, segs=24, center=(0.0, mcy, 0.0))
    for li in range(3):
        ang = math.radians(-90 + li * 120)
        ca, sa = math.cos(ang), math.sin(ang)
        add_swept_tube(
            bm_mini,
            [(ca * 0.08, mcy + sa * 0.08, 1.85, 0.022), (ca * 0.095, mcy + sa * 0.095, 1.795, 0.020)],
            segs=8,
        )
    for sd in (-1.0, 1.0):
        add_swept_tube(
            bm_mini,
            [
                (sd * 0.095, mcy, 1.94, 0.014),
                (sd * 0.14, mcy, 2.01, 0.013),
                (sd * 0.135, mcy, 2.11, 0.012),
            ],
            segs=8,
        )
    create_mesh("DragonIncense_MiniBurner", bm_mini, bronze_mat, smooth=True)

    # Export raw GLB (to be compressed via gltfpack -cc -km -kn)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_RAW),
        export_format="GLB",
        export_yup=True,
        export_normals=True,
        export_texcoords=True,
        export_materials="EXPORT",
    )
    print(f"Exported {OUT_RAW} ({OUT_RAW.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
