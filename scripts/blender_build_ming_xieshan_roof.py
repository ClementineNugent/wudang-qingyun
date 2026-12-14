#!/usr/bin/env python3
r"""
Blender 5.3.1 script: Build & export `public/models/ming_xieshan_roof.glb`
(明制重檐歇山琉璃飞檐屋顶 — Authentic Concave Sweeping Ming Hip-and-Gable Glazed Roof
with Upturned Winged Corners, 3D Cylindrical Barrel-Tile Flutes, Round Wadang Drip-Ends,
Curved Hip Ridges + Ridge Beasts, Sculpted Dougong Brackets, Radiating Rafters & Dragon Chiwen)

Run:
  "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python scripts/blender_build_ming_xieshan_roof.py
  npx --yes gltfpack -i public/models/ming_xieshan_roof.raw.glb -o public/models/ming_xieshan_roof.glb -cc -km -kn

Specs (normalized canonical unit size: total eave width 10.0m, eave depth 2.6m, rise 1.65m):
  - Origin (0, 0, 0): center of eave base plane (sits directly atop gatehouse architrave!)
  - Scales cleanly across Yitianmen, Ertianmen, Santianmen lower/upper double eaves, and Dragon Shrine!
  - 3 clean named Meshes:
      1. MingXieshanRoof_Tiles   (4-sided concave hip-and-gable roof + 3D barrel-tile ribs + drip tiles + ridges + ridge beasts)
      2. MingXieshanRoof_Timber  (carved underside soffit + dense radiating eave rafters + multi-tier dougong bracket clusters)
      3. MingXieshanRoof_Bronze  (sculpted curled Ming dragon Chiwen ridge finials + subtle antique-bronze main ridge crest)
"""
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_RAW = REPO_ROOT / "public" / "models" / "ming_xieshan_roof.raw.glb"
OUT_RAW.parent.mkdir(parents=True, exist_ok=True)


def make_simple_mat(name, rgba, rough=0.4, metal=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return mat


def ensure_uvs(bm, scale=0.8):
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
    ensure_uvs(bm, scale=0.75)
    for f in bm.faces:
        f.smooth = smooth
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def add_box(bm, size, loc, rot=(0.0, 0.0, 0.0)):
    mat = (
        Matrix.Translation(Vector(loc))
        @ Euler(rot, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    )
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)


def add_tube(bm, pts_r, segs=8, cap=True):
    rings = []
    pts = [Vector((p[0], p[1], p[2])) for p in pts_r]
    rads = [p[3] for p in pts_r]
    n = len(pts)
    for i in range(n):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
        side = t.cross(up).normalized()
        ortho = side.cross(t).normalized()
        ring = []
        r = rads[i]
        for s in range(segs):
            a = (s / segs) * math.tau
            ring.append(bm.verts.new(pts[i] + (side * math.cos(a) + ortho * math.sin(a)) * r))
        rings.append(ring)
    for i in range(n - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            try:
                bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
            except ValueError:
                pass
    if cap and len(rings) >= 2:
        try:
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
        except ValueError:
            pass


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    tile_mat = make_simple_mat("MingPeacockTile", (0.14, 0.46, 0.48, 1.0), rough=0.18, metal=0.06)
    timber_mat = make_simple_mat("MingCedarTimber", (0.28, 0.17, 0.12, 1.0), rough=0.78, metal=0.0)
    bronze_mat = make_simple_mat("MingAntiqueBronze", (0.50, 0.40, 0.22, 1.0), rough=0.44, metal=0.68)

    # Canonical Ming Xieshan roof geometry (Blender Z-up, X = width [-5..+5], Y = depth [-1.35..+1.35], Z = height [0..1.65])
    HW = 5.0
    HY = 1.38
    RIDGE_HW = 3.15
    RISE = 1.48
    UPKICK = 0.22
    CORNER_KICK = 0.44
    THICK = 0.13

    def eval_corner_lift(ef: float) -> float:
        a = abs(ef)
        return (a * a * a) * CORNER_KICK

    def eval_z(s: float, ef: float) -> float:
        # Concave Ming Juezhe curve (反宇举折) + graceful upturned flying eaves at outer edge & corners
        base = ((1.0 - s) ** 2.35) * RISE
        lip = max(0.0, (s - 0.50) / 0.50)
        return base + (lip * lip) * (UPKICK + eval_corner_lift(ef))

    def eval_front(u: float, s: float):
        ef = u * 2.0 - 1.0
        # Slight horizontal flare at outer upturned corners!
        flare = 1.0 + (s * s) * (abs(ef) ** 3) * 0.055
        x = (ef * RIDGE_HW * (1.0 - s) + ef * HW * s) * flare
        y = -s * HY * flare
        return (x, y, eval_z(s, ef))

    def eval_back(u: float, s: float):
        x, y, z = eval_front(u, s)
        return (x, -y, z)

    def eval_right(u: float, s: float):
        ef = u * 2.0 - 1.0
        flare = 1.0 + (s * s) * (abs(ef) ** 3) * 0.055
        x = (RIDGE_HW * (1.0 - s) + HW * s) * flare
        y = s * ef * HY * flare
        return (x, y, eval_z(s, ef))

    def eval_left(u: float, s: float):
        x, y, z = eval_right(u, s)
        return (-x, y, z)

    bm_tiles = bmesh.new()
    bm_timber = bmesh.new()
    bm_bronze = bmesh.new()

    def build_slope(bm, eval_fn, nu, ns, u_scale, v_scale, z_off=0.0, flip=False):
        uv_layer = bm.loops.layers.uv.verify()
        grid = []
        for iu in range(nu + 1):
            u = iu / nu
            col = []
            for is_ in range(ns + 1):
                s = is_ / ns
                px, py, pz = eval_fn(u, s)
                col.append(bm.verts.new((px, py, pz + z_off)))
            grid.append(col)
        for iu in range(nu):
            for is_ in range(ns):
                a, b = grid[iu][is_], grid[iu + 1][is_]
                c, d = grid[iu + 1][is_ + 1], grid[iu][is_ + 1]
                verts = (a, b, c, d) if not flip else (a, d, c, b)
                u0, u1 = (iu / nu) * u_scale, ((iu + 1) / nu) * u_scale
                v0, v1 = (is_ / ns) * v_scale, ((is_ + 1) / ns) * v_scale
                uvs = ((u0, v0), (u1, v0), (u1, v1), (u0, v1)) if not flip else ((u0, v0), (u0, v1), (u1, v1), (u1, v0))
                try:
                    f = bm.faces.new(verts)
                    for lp, uv in zip(f.loops, uvs):
                        lp[uv_layer].uv = uv
                except ValueError:
                    pass

    # 1. Main 4-sided concave glazed roof slopes (top tiles + thick fascia rim)
    build_slope(bm_tiles, eval_front, 20, 10, 4.2, 1.4, z_off=0.0, flip=True)
    build_slope(bm_tiles, eval_back, 20, 10, 4.2, 1.4, z_off=0.0, flip=False)
    build_slope(bm_tiles, eval_right, 10, 10, 1.4, 1.3, z_off=0.0, flip=False)
    build_slope(bm_tiles, eval_left, 10, 10, 1.4, 1.3, z_off=0.0, flip=True)

    # Underside dark-cedar timber soffit closely following the upturned curved roof!
    build_slope(bm_timber, eval_front, 14, 8, 3.6, 1.2, z_off=-THICK, flip=False)
    build_slope(bm_timber, eval_back, 14, 8, 3.6, 1.2, z_off=-THICK, flip=True)
    build_slope(bm_timber, eval_right, 8, 8, 1.2, 1.2, z_off=-THICK, flip=True)
    build_slope(bm_timber, eval_left, 8, 8, 1.2, 1.2, z_off=-THICK, flip=False)

    # Outer glazed eave fascia edge connecting top tiles to soffit cleanly around all 4 sides
    for eval_fn, n_edge, flip_e in [
        (eval_front, 20, False),
        (eval_back, 20, True),
        (eval_right, 10, True),
        (eval_left, 10, False),
    ]:
        top_v = []
        bot_v = []
        for i in range(n_edge + 1):
            u = i / n_edge
            px, py, pz = eval_fn(u, 1.0)
            top_v.append(bm_tiles.verts.new((px, py, pz)))
            bot_v.append(bm_tiles.verts.new((px, py, pz - THICK)))
        for i in range(n_edge):
            vs = (top_v[i], top_v[i + 1], bot_v[i + 1], bot_v[i]) if not flip_e else (
                top_v[i],
                bot_v[i],
                bot_v[i + 1],
                top_v[i + 1],
            )
            try:
                bm_tiles.faces.new(vs)
            except ValueError:
                pass

    # 2. 3D Cylindrical Barrel-Tile Flutes (筒瓦) + Round Eave Drip-Tile Ends (瓦当) on front & back!
    n_ribs = 28
    for i in range(n_ribs):
        u = (i + 0.5) / n_ribs
        pts_f = []
        pts_b = []
        for k in range(7):
            s = k / 6.0
            xf, yf, zf = eval_front(u, s)
            pts_f.append((xf, yf, zf + 0.032, 0.044))
            xb, yb, zb = eval_back(u, s)
            pts_b.append((xb, yb, zb + 0.032, 0.044))
        add_tube(bm_tiles, pts_f, segs=6, cap=True)
        add_tube(bm_tiles, pts_b, segs=6, cap=True)
        # Round glazed ceramic drip tile-end (瓦当) crowning the front eave lip
        xfe, yfe, zfe = eval_front(u, 1.0)
        add_tube(
            bm_tiles,
            [(xfe, yfe + 0.02, zfe + 0.02, 0.056), (xfe, yfe - 0.05, zfe + 0.02, 0.058)],
            segs=8,
            cap=True,
        )

    # 3. Sculpted Curved Main Ridge (正脊) + 4 Sweeping Upturned Corner Hip Ridges (垂脊) + 5 Ridge Beasts (脊兽) per corner!
    add_box(bm_tiles, (RIDGE_HW * 2.0 + 0.24, 0.24, 0.24), (0.0, 0.0, RISE + 0.11))
    add_box(bm_bronze, (RIDGE_HW * 2.0 + 0.28, 0.14, 0.09), (0.0, 0.0, RISE + 0.26))

    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            hip_pts = []
            for k in range(8):
                s = k / 7.0
                flare = 1.0 + (s * s) * 0.055
                px = sx * (RIDGE_HW * (1.0 - s) + HW * s) * flare
                py = sy * (s * HY) * flare
                pz = eval_z(s, 1.0) + 0.09
                hip_pts.append((px, py, pz, 0.072 - s * 0.012))
            # Swept upturned flying-eave corner horn (翘角) extending past corner!
            px_end, py_end, pz_end, _ = hip_pts[-1]
            hip_pts.append((px_end + sx * 0.22, py_end + sy * 0.12, pz_end + 0.20, 0.052))
            hip_pts.append((px_end + sx * 0.34, py_end + sy * 0.18, pz_end + 0.34, 0.030))
            add_tube(bm_tiles, hip_pts, segs=7, cap=True)

            # 5 sculpted ceramic hip-ridge beasts (脊兽 / 仙人走兽) marching along each corner hip!
            for bi in range(5):
                bs = 0.62 + bi * 0.088
                flare = 1.0 + (bs * bs) * 0.055
                bx = sx * (RIDGE_HW * (1.0 - bs) + HW * bs) * flare
                by = sy * (bs * HY) * flare
                bz = eval_z(bs, 1.0) + 0.18
                sc = 1.0 + (0.28 if bi == 4 else 0.0)
                mat_b = Matrix.Translation((bx, by, bz)) @ Matrix.Diagonal((0.055 * sc, 0.055 * sc, 0.105 * sc, 1.0))
                bmesh.ops.create_uvsphere(bm_tiles, u_segments=7, v_segments=5, radius=1.0, matrix=mat_b)

        # Curled Ming Dragon Chiwen (正脊大鸱吻) crowning both ends of the main ridge!
        cx = sx * (RIDGE_HW + 0.06)
        cz = RISE + 0.22
        chiwen_pts = [
            (cx, 0.0, cz, 0.12),
            (cx + sx * 0.04, 0.0, cz + 0.20, 0.115),
            (cx + sx * 0.01, 0.0, cz + 0.42, 0.10),
            (cx - sx * 0.10, 0.0, cz + 0.56, 0.085),
            (cx - sx * 0.22, 0.0, cz + 0.52, 0.065),
            (cx - sx * 0.18, 0.0, cz + 0.40, 0.048),
        ]
        add_tube(bm_bronze, chiwen_pts, segs=8, cap=True)
        # Small dorsal crest spikes along Chiwen curve
        for sp_i in range(3):
            add_box(
                bm_bronze,
                (0.06, 0.09, 0.08),
                (cx + sx * (0.12 - sp_i * 0.03), 0.0, cz + 0.18 + sp_i * 0.13),
                (0.0, sx * 0.4, 0.0),
            )

    # 4. Dense Exposed Dark-Cedar Eave Rafters (檐椽) + Sculpted Multi-Tier Dougong Brackets (斗拱) beneath Eaves!
    # Main structural perimeter architrave beam
    add_box(bm_timber, (HW * 1.56, HY * 1.12, 0.24), (0.0, 0.0, -0.10))

    # Dense radiating rafters under front & back curved eaves
    n_raf = 22
    for i in range(n_raf):
        u = (i + 0.5) / n_raf
        ef = u * 2.0 - 1.0
        for side_fn, sy in [(eval_front, -1.0), (eval_back, 1.0)]:
            x0, y0, z0 = side_fn(u, 0.48)
            x1, y1, z1 = side_fn(u, 0.96)
            mid = ((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5 - THICK - 0.035)
            dx, dy, dz = x1 - x0, y1 - y0, z1 - z0
            rlen = math.sqrt(dx * dx + dy * dy + dz * dz)
            pitch = math.atan2(dz, math.sqrt(dx * dx + dy * dy))
            yaw = math.atan2(dx, -dy) if sy < 0 else math.atan2(-dx, dy)
            add_box(bm_timber, (0.068, rlen, 0.072), mid, (sy * -pitch, 0.0, yaw))

    # Multi-tier sculpted Ming Dougong bracket sets (一斗三升斗拱) along front & back eaves!
    n_dg = 11
    for i in range(n_dg):
        bx = -3.65 + (i / (n_dg - 1)) * 7.30
        for sy in (-1.0, 1.0):
            by = sy * (HY * 0.56)
            # Lower seat block (坐斗)
            add_box(bm_timber, (0.20, 0.20, 0.12), (bx, by, -0.18))
            # Lower transverse arm (泥道拱)
            add_box(bm_timber, (0.48, 0.14, 0.09), (bx, by + sy * 0.06, -0.09))
            # Projecting cantilevered arm (华拱)
            add_box(bm_timber, (0.13, 0.42, 0.10), (bx, by + sy * 0.16, -0.06))
            # Upper flared gong arm + 3 sheng caps (三升)
            add_box(bm_timber, (0.62, 0.15, 0.09), (bx, by + sy * 0.18, 0.03))
            for sx_off in (-0.22, 0.0, 0.22):
                add_box(bm_timber, (0.10, 0.12, 0.07), (bx + sx_off, by + sy * 0.20, 0.10))

    create_mesh("MingXieshanRoof_Tiles", bm_tiles, tile_mat, smooth=True)
    create_mesh("MingXieshanRoof_Timber", bm_timber, timber_mat, smooth=False)
    create_mesh("MingXieshanRoof_Bronze", bm_bronze, bronze_mat, smooth=True)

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
