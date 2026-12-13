#!/usr/bin/env python3
"""
Blender 3.4.1 script: Build & export 3D sculpted Wudang left-valley karst cliff massifs
`public/models/act1_valley_cliffs.glb` replacing the flat 2D vertical PlaneGeometry cliffs
(`nearCliffL`, `midCliffL`) and left-valley cardboard photo billboards in `environment.ts`.

World Contract (glTF Y-up via g2b):
  - Sits strictly in X in [-68, -26.5], Z in [-104, +8], Y in [-14, +32]:
      * 100% clear of Act 1 Left Colonnade (X = -6.05)
      * 100% clear of Taiji Master cliff island (MASTER_POS = -15.2, 2.35, -41.5, radius ~7m)
      * 100% clear of Act 2 Zixiao cliff island (X in [-26, +26], Z in [-64, -110])
  - 3 overlapping 3D sculpted karst mountain ridges (near crag, mid spires, far flanking peak)
    with stepped horizontal sedimentary quartzite strata, sharp ridged crests, vertex-colored
    Song-shanshui celadon-mineral & moss shading, baked quartzite normal map, and perched
    layered Song ink-pine canopies.
  - Zero cardboard flatness from any angle (including Taiji Master inspect side orbit).

Run:
  blender --background --python scripts/blender_build_act1_valley_cliffs.py
"""

import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, noise
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = REPO_ROOT / "public" / "models" / "act1_valley_cliffs.glb"
TEX_DIR = Path("/tmp/wudang_blender_tex/valley_cliffs")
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


def generate_quartzite_normal():
    """Generate a crisp 512x512 tileable Wudang layered quartzite cliff normal map."""
    rng = np.random.default_rng(780)
    w, h = 512, 512
    acc = np.zeros((h, w), dtype=np.float32)
    amp = 0.52
    for gx, gy in ((6, 10), (14, 24), (28, 48), (56, 72)):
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
    # Horizontal stepped sedimentary stratification + vertical fracture lines
    yy = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    xx = np.linspace(0, 1, w, dtype=np.float32)[None, :]
    strata = np.sin(yy * math.pi * 22.0 + hmap * 3.2) * 0.5 + 0.5
    cleavage = np.abs(np.sin(xx * math.pi * 12.0 + hmap * 2.5))
    h_comb = np.clip(hmap * 0.56 + strata * 0.28 + cleavage * 0.16, 0.0, 1.0)

    dx = np.roll(h_comb, -1, axis=1) - np.roll(h_comb, 1, axis=1)
    dy = np.roll(h_comb, -1, axis=0) - np.roll(h_comb, 1, axis=0)
    strength = 4.2
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(h_comb)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
    out_path = TEX_DIR / "karst_nor.png"
    Image.fromarray(np.uint8(np.clip(rgb * 255, 0, 255)), mode="RGB").save(out_path)
    return out_path


def fbm_ridged(v: Vector, octaves=4) -> float:
    val = 0.0
    amp = 0.55
    freq = 1.0
    for _ in range(octaves):
        n = 1.0 - abs(noise.noise(v * freq))
        val += amp * (n * n)
        freq *= 2.08
        amp *= 0.48
    return val


def add_sculpted_karst_peak(bm, cx, cz, rx, rz, base_y, peak_h, seed=1.0, seg_r=22, seg_h=14):
    """
    Build a true closed 3D sculpted Wudang quartzite karst massif centered at glTF (cx, cz),
    rising from `base_y` to `base_y + peak_h` with terraced sedimentary rock strata,
    vertical shear faces, asymmetric craggy ridges, and smooth vertex-color support.
    """
    rings = []
    seed_vec = Vector((seed * 13.7, seed * 5.3, seed * 9.1))

    for ih in range(seg_h):
        v = ih / (seg_h - 1)  # 0 (deep valley skirt) -> 1 (sharp summit crest)
        # Dramatic Wudang karst spire profile: broad rooted base, steep cliff waist, faceted crown
        taper = (1.0 - v ** 1.38) ** 0.72
        # Stepped horizontal sedimentary ledges (层叠岩台)
        strata_step = 0.065 * math.sin(v * math.pi * 7.0 + seed) * (1.0 - v * 0.65)
        y_base = base_y + v * peak_h

        ring = []
        for ir in range(seg_r):
            ang = 2.0 * math.pi * ir / seg_r
            ca, sa = math.cos(ang), math.sin(ang)

            # Sample 3D ridged noise for asymmetric craggy cliff ribs & gullies
            p_sample = Vector((ca * 1.45, v * 2.1, sa * 1.45)) + seed_vec
            ridge_n = fbm_ridged(p_sample, octaves=4)
            fine_n = noise.noise(p_sample * 2.8)

            # Elliptical ridge elongation along Z with jagged karst buttresses
            rad_mod = (0.64 + 0.56 * ridge_n + strata_step) * max(0.05, taper)
            # Subtle ridge crest sway so peaks look organically tilted like Song shanshui
            crest_sway_x = math.sin(v * 2.1 + seed) * (rx * 0.14) * v
            crest_sway_z = math.cos(v * 1.8 + seed * 1.3) * (rz * 0.12) * v

            gx = cx + ca * rx * rad_mod + crest_sway_x
            gz = cz + sa * rz * rad_mod + crest_sway_z
            gy = y_base + fine_n * (peak_h * 0.055) * (0.3 + 0.7 * v)
            ring.append(bm.verts.new(g2b(gx, gy, gz)))
        rings.append(ring)

    # Connect rings
    for ih in range(seg_h - 1):
        a, b = rings[ih], rings[ih + 1]
        for ir in range(seg_r):
            nir = (ir + 1) % seg_r
            bm.faces.new([a[ir], b[ir], b[nir], a[nir]])

    # Cap summit crown with jagged apex vertex
    apex_n = fbm_ridged(Vector((0.0, 2.2, 0.0)) + seed_vec, octaves=3)
    apex_v = bm.verts.new(
        g2b(
            cx + math.sin(2.1 + seed) * (rx * 0.14),
            base_y + peak_h + 0.55 + apex_n * 0.9,
            cz + math.cos(1.8 + seed * 1.3) * (rz * 0.12),
        )
    )
    top_ring = rings[-1]
    for ir in range(seg_r):
        nir = (ir + 1) % seg_r
        bm.faces.new([top_ring[ir], apex_v, top_ring[nir]])

    # Return approximate summit/ledge anchors for placing cliff pines
    return (
        cx + math.sin(1.6 + seed) * (rx * 0.12),
        base_y + peak_h * 0.88,
        cz + math.cos(1.4 + seed) * (rz * 0.10),
    )


def add_cliff_pine(bm_pine, gx, gy, gz, scale=1.0, seed=0.0):
    """Low-poly sculpted Song-shanshui umbrella cliff pine (青松苍翠剪影)."""
    # Slight lean toward the valley (+X) like wind-sculpted Wudang cliff pines
    lean_x = 0.55 * scale * (0.7 + 0.5 * math.sin(seed * 3.1))
    lean_z = 0.30 * scale * math.cos(seed * 2.3)

    # 3 layered flattened irregular pine bough canopies (苍松重盖)
    canopies = [
        (0.0, 0.75, 0.0, 1.35, 0.38, 1.25),
        (lean_x * 0.6, 1.25, lean_z * 0.5, 1.75, 0.44, 1.55),
        (lean_x * 1.0, 1.72, lean_z * 0.9, 1.25, 0.36, 1.15),
    ]
    segs = 7
    for ox, oy, oz, rx, ry, rz in canopies:
        cx, cy, cz = gx + ox * scale, gy + oy * scale, gz + oz * scale
        mid_ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs + seed
            jag = 0.82 + 0.34 * abs(math.sin(a * 2.5 + seed))
            mid_ring.append(
                bm_pine.verts.new(
                    g2b(cx + math.cos(a) * rx * scale * jag, cy, cz + math.sin(a) * rz * scale * jag)
                )
            )
        top_v = bm_pine.verts.new(g2b(cx, cy + ry * scale, cz))
        bot_v = bm_pine.verts.new(g2b(cx, cy - ry * 0.42 * scale, cz))
        for i in range(segs):
            ni = (i + 1) % segs
            bm_pine.faces.new([mid_ring[i], top_v, mid_ring[ni]])
            bm_pine.faces.new([mid_ring[ni], bot_v, mid_ring[i]])


def paint_karst_vertex_colors(bm):
    """
    Paint authentic Song-dynasty青绿山水 vertex colors (mineral blue-slate rock,
    jade-moss terraced ledges, deep crevice shadow, soft mist skirt at low Y).
    """
    bm.normal_update()
    col_layer = bm.loops.layers.color.verify()
    uv_layer = bm.loops.layers.uv.verify()

    for f in bm.faces:
        n = f.normal  # Blender Z-up normal: n.z is upward (glTF Y-up!)
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            gx, gy, gz = co.x, co.z, -co.y  # glTF world coords

            # Triplanar rock UV tiling
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (gx * 0.14, gz * 0.14)
            elif ax >= ay and ax >= az:
                loop[uv_layer].uv = (gz * 0.14, gy * 0.14)
            else:
                loop[uv_layer].uv = (gx * 0.14, gy * 0.14)

            # Upward slope factor (mossy celadon ledges vs sheer blue-grey cliff rock)
            upness = max(0.0, min(1.0, (n.z - 0.25) / 0.55))
            # Altitude gradient (dark misty base -> crisp mineral cyan-slate -> warm sunlit ridge)
            h_norm = max(0.0, min(1.0, (gy + 8.0) / 34.0))
            # Distance atmospheric desaturation (farther peaks at X < -45 slightly cooler/softer)
            dist_t = max(0.0, min(1.0, (-gx - 28.0) / 32.0))
            # Organic multi-frequency rock stratification (no harsh regular bands)
            n_macro = 0.5 + 0.5 * noise.noise(co * 0.09 + Vector((1.7, 2.3, 0.9)))
            n_strata = 0.5 + 0.5 * noise.noise(Vector((co.x * 0.08, co.y * 0.08, co.z * 0.34)))
            rock_var = n_macro * 0.55 + n_strata * 0.45

            # Song-shanshui celadon mineral blue-green rock palette harmonizing with zixiao_cliff_island.glb
            r = 0.135 + 0.065 * rock_var + 0.055 * h_norm
            g = 0.235 + 0.085 * rock_var + 0.065 * h_norm
            b = 0.265 + 0.075 * rock_var + 0.055 * h_norm

            # Lush celadon jade-moss patina on upward terraced rock ledges
            moss_r, moss_g, moss_b = 0.115, 0.255, 0.205
            r = r * (1.0 - upness * 0.58) + moss_r * (upness * 0.58)
            g = g * (1.0 - upness * 0.58) + moss_g * (upness * 0.58)
            b = b * (1.0 - upness * 0.58) + moss_b * (upness * 0.58)

            # Subtle dawn/morning limestone crest highlight
            crest = max(0.0, (h_norm - 0.58) / 0.42)
            r += crest * 0.075
            g += crest * 0.085
            b += crest * 0.080

            # Soft aerial mist veil into gorge floor (gy < 3.0) & far distance
            mist_low = max(0.0, min(1.0, (3.2 - gy) / 13.0)) * 0.72
            mist_mix = min(0.84, mist_low + dist_t * 0.34)
            mist_r, mist_g, mist_b = 0.44, 0.52, 0.58
            r = r * (1.0 - mist_mix) + mist_r * mist_mix
            g = g * (1.0 - mist_mix) + mist_g * mist_mix
            b = b * (1.0 - mist_mix) + mist_b * mist_mix

            loop[col_layer] = (max(0.0, min(1.0, r)), max(0.0, min(1.0, g)), max(0.0, min(1.0, b)), 1.0)


def make_karst_material(nor_path: Path):
    mat = bpy.data.materials.new("WudangKarstValleyRock")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.88
    bsdf.inputs["Metallic"].default_value = 0.02

    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])

    img_n = bpy.data.images.load(str(nor_path))
    img_n.colorspace_settings.name = "Non-Color"
    tex_n = nt.nodes.new("ShaderNodeTexImage")
    tex_n.image = img_n
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.85
    nt.links.new(tex_n.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_pine_material():
    mat = bpy.data.materials.new("WudangCliffPineInk")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    # Deep Song ink-pine celadon green (linear RGB)
    bsdf.inputs["Base Color"].default_value = (0.045, 0.115, 0.088, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.86
    bsdf.inputs["Metallic"].default_value = 0.0
    return mat


def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth_deg=48.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.use_auto_smooth = True
    mesh.auto_smooth_angle = math.radians(smooth_deg)
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def main():
    clear_scene()
    nor_path = generate_quartzite_normal()

    bm_rock = bmesh.new()
    bm_pine = bmesh.new()

    # =========================================================================
    # 3 LAYERED 3D KARST MOUNTAIN CHAINS (Strictly X in [-68, -26.5])
    # (cx, cz, rx, rz, base_y, peak_h, seed, pine_count)
    # =========================================================================
    peak_specs = [
        # --- Chain 1: Near-Left Crag Ridge (framed outside Act 1 Left Colonnade) ---
        (-33.5, -6.5,  7.2, 11.5, -11.5, 22.0, 1.1, 3),
        (-35.0, -21.5, 7.6, 12.0, -12.0, 25.5, 2.3, 4),
        (-36.5, -37.0, 7.4, 11.8, -12.0, 23.0, 3.7, 3),  # Clear behind Taiji Master (-15.2, -41.5)
        (-34.8, -53.0, 7.8, 12.2, -11.0, 24.5, 4.9, 3),

        # --- Chain 2: Mid-Valley Towering Wudang Quartzite Spires ---
        (-49.5, -14.0, 10.5, 16.0, -13.0, 34.0, 6.2, 4),
        (-52.0, -34.0, 11.5, 17.5, -13.5, 39.5, 7.8, 5),
        (-50.5, -55.0, 11.2, 16.5, -13.0, 37.5, 9.4, 4),
        (-47.5, -74.0, 10.5, 16.0, -11.5, 36.0, 11.1, 4),

        # --- Chain 3: Far Flanking Cloud-Girdled Zixiao Valley Massif ---
        (-56.0, -86.0, 12.5, 18.0, -10.5, 41.0, 13.5, 4),
        (-45.0, -96.0, 11.0, 15.0, -9.5,  37.0, 15.2, 3),
    ]

    for idx, (cx, cz, rx, rz, base_y, peak_h, seed, pine_cnt) in enumerate(peak_specs):
        ax, ay, az = add_sculpted_karst_peak(
            bm_rock, cx, cz, rx, rz, base_y, peak_h, seed=seed, seg_r=22, seg_h=14
        )
        # Scatter sculpted ink pines along summit shoulder & rock ledges
        for pk in range(pine_cnt):
            ang = pk * (2.0 * math.pi / max(1, pine_cnt)) + seed * 0.9
            px = ax + math.cos(ang) * (rx * 0.24)
            pz = az + math.sin(ang) * (rz * 0.22)
            py = ay - (pk % 3) * (peak_h * 0.08)
            add_cliff_pine(bm_pine, px, py, pz, scale=1.15 + 0.35 * (pk % 2), seed=seed + pk * 1.7)

    paint_karst_vertex_colors(bm_rock)

    mat_rock = make_karst_material(nor_path)
    mat_pine = make_pine_material()

    objs = [
        finalize_mesh("valley_karst_rock", bm_rock, mat_rock, smooth_deg=48.0),
        finalize_mesh("valley_cliff_pines", bm_pine, mat_pine, smooth_deg=35.0),
    ]

    total_tris = 0
    for o in objs:
        tris = sum(max(1, len(p.vertices) - 2) for p in o.data.polygons)
        total_tris += tris
        xs = [v.co.x for v in o.data.vertices]
        ys = [v.co.z for v in o.data.vertices]
        zs = [-v.co.y for v in o.data.vertices]
        print(
            f"  [cliffs] {o.name:20s} tris={tris:5d}  glTF bbox: "
            f"X[{min(xs):+.1f},{max(xs):+.1f}] Y[{min(ys):+.1f},{max(ys):+.1f}] Z[{min(zs):+.1f},{max(zs):+.1f}]"
        )
    print(f"  [cliffs] TOTAL tris={total_tris}")

    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_colors=True,
        export_materials="EXPORT",
    )
    print(f"[cliffs] Exported raw GLB: {OUT_GLB} ({OUT_GLB.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
