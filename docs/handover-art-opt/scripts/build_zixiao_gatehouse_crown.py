import bpy
import bmesh
import math
import os
import mathutils

# Clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)

OUT_GLB = os.path.join(os.getcwd(), "public", "models", "zixiao_gatehouse_crown.glb")

def make_mat(name, base_col=(0.2, 0.4, 0.45, 1.0), rough=0.25, metal=0.08):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = base_col
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return mat

# Material slots mapped cleanly in Three.js to PBR ceramic tiles, antique gold chiwen, dark cedar soffit/rafters, polychrome dougong & caihua!
mat_tile    = make_mat("Gate_PeacockTile",  (0.14, 0.40, 0.44, 1.0), rough=0.18, metal=0.12)
mat_wood    = make_mat("Gate_CedarWood",    (0.14, 0.07, 0.04, 1.0), rough=0.78, metal=0.0)
mat_ridge   = make_mat("Gate_RidgeGlaze",   (0.18, 0.36, 0.38, 1.0), rough=0.24, metal=0.14)
mat_gold    = make_mat("Gate_GoldChiwen",   (0.68, 0.50, 0.20, 1.0), rough=0.30, metal=0.84)
mat_dougong = make_mat("Gate_DougongJade",  (0.14, 0.34, 0.34, 1.0), rough=0.58, metal=0.08)
mat_red_acc = make_mat("Gate_CrimsonBeam",  (0.36, 0.10, 0.07, 1.0), rough=0.68, metal=0.04)
mat_caihua  = make_mat("Gate_HexiCaihua",   (0.20, 0.36, 0.38, 1.0), rough=0.56, metal=0.10)

# Coordinate convention: Blender Z-up, export_yup=True maps Blender (X, Y, Z) -> Three.js (X, Z, -Y)!
# So Front facing Courtyard (+Z in Three.js) is Blender -Y!
# Origin (0, 0, 0) mounts directly at (0, TERRACE2_Y + 6.42, STAIR_Z1 - 0.36) in Three.js!

width = 17.6
hw = width * 0.5
half_z = 2.85   # Blender Y depth half-span (front = -half_z -> Three.js +half_z)
rise = 2.95
r_half = width * 0.31
corner_lift = 0.84
ridge_sag = 0.22
thick = 0.16

def eval_z_height(s, ef):
    sag = -ridge_sag * (1.0 - ef * ef) * (1.0 - s * 0.85)
    base = ((1.0 - s) ** 2.38) * rise + sag
    lip_t = max(0.0, (s - 0.50) / 0.50)
    ef_abs = abs(ef)
    kick = (0.18 + (ef_abs ** 2.4) * corner_lift) * (lip_t * lip_t)
    return base + kick

def eval_front(u, s):
    ef = u * 2.0 - 1.0
    flare = 1.0 + 0.055 * (abs(ef) ** 3) * (s ** 2)
    x = (ef * r_half * (1.0 - s) + ef * hw * s) * flare
    y = -s * half_z * flare  # Front faces Blender -Y -> Three.js +Z!
    return x, y, eval_z_height(s, ef)

def eval_back(u, s):
    x, y, z = eval_front(u, s)
    return x, -y, z

def eval_right(u, s):
    ef = u * 2.0 - 1.0
    flare = 1.0 + 0.055 * (abs(ef) ** 3) * (s ** 2)
    x = (r_half * (1.0 - s) + hw * s) * flare
    y = s * ef * half_z * flare
    return x, y, eval_z_height(s, ef)

def eval_left(u, s):
    x, y, z = eval_right(u, s)
    return -x, y, z

bm = bmesh.new()
uv_layer = bm.loops.layers.uv.new("UVMap")
seg_u = 28
seg_s = 12

def add_grid(eval_fn, u_scale, v_scale, flip, mat_idx, z_off=0.0):
    verts = []
    for iu in range(seg_u + 1):
        u = iu / seg_u
        row = []
        for is_ in range(seg_s + 1):
            s = is_ / seg_s
            px, py, pz = eval_fn(u, s)
            row.append(bm.verts.new((px, py, pz + z_off)))
        verts.append(row)
    for iu in range(seg_u):
        u0, u1 = iu / seg_u, (iu + 1) / seg_u
        for is_ in range(seg_s):
            s0, s1 = is_ / seg_s, (is_ + 1) / seg_s
            a, b = verts[iu][is_], verts[iu + 1][is_]
            c, d = verts[iu + 1][is_ + 1], verts[iu][is_ + 1]
            try:
                f = bm.faces.new((a, d, c, b) if not flip else (a, b, c, d))
                f.material_index = mat_idx
                f.smooth = True
                uvs = [(u0 * u_scale, s0 * v_scale), (u0 * u_scale, s1 * v_scale),
                       (u1 * u_scale, s1 * v_scale), (u1 * u_scale, s0 * v_scale)]
                if flip:
                    uvs = [uvs[0], uvs[3], uvs[2], uvs[1]]
                for lp, uv in zip(f.loops, uvs):
                    lp[uv_layer].uv = uv
            except ValueError:
                pass

# 1. Glazed roof deck (mat 0) + cedar soffit underside (mat 1)
add_grid(eval_front, width * 0.24, half_z * 0.42, False, 0, 0.0)
add_grid(eval_back,  width * 0.24, half_z * 0.42, True,  0, 0.0)
add_grid(eval_right, half_z * 0.50, (hw - r_half) * 0.42, False, 0, 0.0)
add_grid(eval_left,  half_z * 0.50, (hw - r_half) * 0.42, True,  0, 0.0)

add_grid(eval_front, width * 0.4, 1.5, True,  1, -thick)
add_grid(eval_back,  width * 0.4, 1.5, False, 1, -thick)
add_grid(eval_right, half_z * 0.8, 1.5, True,  1, -thick)
add_grid(eval_left,  half_z * 0.8, 1.5, False, 1, -thick)

# 2. 60 Chunky sculpted 3D cylindrical barrel-tile ribs (筒瓦) + round wadang eave caps along front slope!
n_ribs = 60
for i in range(n_ribs):
    u = (i + 0.5) / n_ribs
    rib_r = 0.068
    ring_prev = None
    for k in range(9):
        s = k / 8.0
        px, py, pz = eval_front(u, s)
        ring = [
            bm.verts.new((px - rib_r, py, pz + 0.005)),
            bm.verts.new((px - rib_r * 0.5, py, pz + rib_r * 1.95)),
            bm.verts.new((px + rib_r * 0.5, py, pz + rib_r * 1.95)),
            bm.verts.new((px + rib_r, py, pz + 0.005)),
        ]
        if ring_prev is not None:
            for j in range(3):
                try:
                    f = bm.faces.new((ring_prev[j], ring_prev[j + 1], ring[j + 1], ring[j]))
                    f.material_index = 0
                    f.smooth = True
                    for lp in f.loops:
                        lp[uv_layer].uv = (u * width * 0.24, s * half_z * 0.42)
                except ValueError:
                    pass
        ring_prev = ring
    # Scalloped glazed wadang drip cap at front eave lip
    wx, wy, wz = eval_front(u, 1.0)
    ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.072, radius2=0.072, depth=0.11)
    bmesh.ops.rotate(bm, verts=ret["verts"], cent=(0, 0, 0), matrix=mathutils.Matrix.Rotation(math.pi / 2, 3, 'X'))
    bmesh.ops.translate(bm, verts=ret["verts"], vec=(wx, wy - 0.02, wz + 0.02))
    for v in ret["verts"]:
        for f in v.link_faces:
            f.material_index = 2

# 3. Exposed curve-hugging sculpted dark cedar rafters underneath front roof slope (stopping cleanly at s=0.95)
for i in range(44):
    u = 0.03 + 0.94 * (i / 43.0)
    r_w, r_h = 0.038, 0.062
    prev_r = None
    for k in range(5):
        s = 0.45 + 0.50 * (k / 4.0)
        px, py, pz = eval_front(u, s)
        rz = pz - thick - 0.04
        ring = [
            bm.verts.new((px - r_w, py, rz + r_h * 0.5)),
            bm.verts.new((px - r_w, py, rz - r_h * 0.5)),
            bm.verts.new((px + r_w, py, rz - r_h * 0.5)),
            bm.verts.new((px + r_w, py, rz + r_h * 0.5)),
        ]
        if prev_r is not None:
            for j in range(4):
                jn = (j + 1) % 4
                try:
                    f = bm.faces.new((prev_r[j], prev_r[jn], ring[jn], ring[j]))
                    f.material_index = 1
                except ValueError:
                    pass
        prev_r = ring

# 4. Graceful curved Main Ridge (正脊) following ridge sag!
prev_mr = None
for k in range(19):
    t = k / 18.0
    ef = t * 2.0 - 1.0
    rx = ef * r_half
    rz = eval_z_height(0.0, ef)
    rw, rh = 0.14, 0.30
    ring = [
        bm.verts.new((rx, -rw, rz - 0.02)),
        bm.verts.new((rx, -rw, rz + rh)),
        bm.verts.new((rx,  rw, rz + rh)),
        bm.verts.new((rx,  rw, rz - 0.02)),
    ]
    if prev_mr is not None:
        for j in range(4):
            jn = (j + 1) % 4
            try:
                f = bm.faces.new((prev_mr[j], ring[j], ring[jn], prev_mr[jn]))
                f.material_index = 2
            except ValueError:
                pass
    prev_mr = ring

# 5. Sweeping curved Hip Ridges (垂脊) + 5 miniature ridge guardian beasts (走兽) per corner!
for sx in (-1.0, 1.0):
    for sy in (-1.0, 1.0):
        prev_h = None
        for k in range(11):
            s = k / 10.0
            flare = 1.0 + 0.055 * (s ** 2)
            px = sx * (r_half * (1.0 - s) + hw * 1.01 * s) * flare
            py = sy * s * half_z * 1.01 * flare
            pz = eval_z_height(s, 1.0) + 0.06
            hr = 0.095
            ring = [
                bm.verts.new((px - hr, py, pz - 0.02)),
                bm.verts.new((px, py - hr, pz + hr * 1.45)),
                bm.verts.new((px + hr, py, pz - 0.02)),
                bm.verts.new((px, py + hr, pz + hr * 1.45)),
            ]
            if prev_h is not None:
                for j in range(4):
                    jn = (j + 1) % 4
                    try:
                        f = bm.faces.new((prev_h[j], ring[j], ring[jn], prev_h[jn]))
                        f.material_index = 2
                    except ValueError:
                        pass
            prev_h = ring
        for bi in range(5):
            bs = 0.62 + bi * 0.08
            flare = 1.0 + 0.055 * (bs ** 2)
            bx = sx * (r_half * (1.0 - bs) + hw * 1.01 * bs) * flare
            by = sy * bs * half_z * 1.01 * flare
            bz = eval_z_height(bs, 1.0) + 0.18
            ret = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.068)
            bmesh.ops.scale(bm, verts=ret["verts"], vec=(0.7, 0.7, 1.55))
            bmesh.ops.translate(bm, verts=ret["verts"], vec=(bx, by, bz))
            for v in ret["verts"]:
                for f in v.link_faces:
                    f.material_index = 2

# 6. Iconic Twin Sculpted Gilded Curled Dragon Chiwen Finials (鎏金鸱吻) crowning the main ridge with bold silhouette, dorsal spines & curled tail!
for sx in (-1.0, 1.0):
    cx = sx * (r_half - 0.14)
    cz = eval_z_height(0.0, sx) + 0.14
    profile = [
        (0.0, 0.0, 0.28, 0.12),
        (-sx * 0.08, 0.24, 0.26, 0.115),
        (-sx * 0.14, 0.50, 0.22, 0.105),
        (-sx * 0.05, 0.76, 0.19, 0.095),
        (sx * 0.12, 0.96, 0.14, 0.075),
        (sx * 0.25, 0.86, 0.09, 0.055),
        (sx * 0.19, 0.68, 0.055, 0.038),
    ]
    prev_ring = None
    for (ox, oz, rx, ry) in profile:
        ring = [
            bm.verts.new((cx + ox - rx, -ry, cz + oz)),
            bm.verts.new((cx + ox + rx, -ry, cz + oz)),
            bm.verts.new((cx + ox + rx,  ry, cz + oz)),
            bm.verts.new((cx + ox - rx,  ry, cz + oz)),
        ]
        if prev_ring is not None:
            for j in range(4):
                jn = (j + 1) % 4
                try:
                    f = bm.faces.new((prev_ring[j], prev_ring[jn], ring[jn], ring[j]))
                    f.material_index = 3  # Gold Chiwen!
                    f.smooth = True
                except ValueError:
                    pass
        prev_ring = ring
    # Sculpted dragon dorsal crest spines & jaw flare for crisp unmistakable carved Ming dragon-fish silhouette!
    for sp_z, sp_x, sp_r in [(0.34, -sx * 0.28, 0.08), (0.58, -sx * 0.26, 0.09), (0.82, -sx * 0.12, 0.085), (0.18, sx * 0.22, 0.095)]:
        ret = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=sp_r)
        bmesh.ops.scale(bm, verts=ret["verts"], vec=(1.35, 0.75, 1.4))
        bmesh.ops.translate(bm, verts=ret["verts"], vec=(cx + sp_x, 0.0, cz + sp_z))
        for v in ret["verts"]:
            for f in v.link_faces:
                f.material_index = 3

# 7. Deeply Sculpted 23-Cluster 3-Tier Ming Polychrome Dougong Brackets (斗拱) + Recessed 和玺彩画 Frieze underneath!
# Mounted at Blender z = -0.78 .. -0.04, projecting cleanly toward front (-Y = -0.58 .. -1.35) beneath the eave overhang!
def add_bm_box(cx, cy, cz, sx, sy, sz, mat_idx, rot_x=0.0):
    ret = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=ret["verts"], vec=(sx, sy, sz))
    if abs(rot_x) > 1e-4:
        bmesh.ops.rotate(bm, verts=ret["verts"], cent=(0, 0, 0), matrix=mathutils.Matrix.Rotation(rot_x, 3, 'X'))
    bmesh.ops.translate(bm, verts=ret["verts"], vec=(cx, cy, cz))
    for v in ret["verts"]:
        for f in v.link_faces:
            f.material_index = mat_idx
            for lp in f.loops:
                co = lp.vert.co
                lp[uv_layer].uv = ((co.x + 7.0) * 0.25, (co.z + 0.90) * 1.1)

# Recessed polychrome architrave beam (额枋和玺彩画) + dark shadow backing + crimson/gold lintel rails
add_bm_box(0.0, -0.44, -0.44, 13.5, 0.56, 0.54, 6)  # Caihua frieze
add_bm_box(0.0, -0.54, -0.74, 13.6, 0.66, 0.08, 5)  # Lower crimson lintel rail
add_bm_box(0.0, -0.82, -0.10, 14.4, 0.72, 0.14, 1)  # Dark cedar eave purlin (撩檐枋)

# 23 True 3-Tier Sculpted Ming Dougong Bracket Clusters (坐斗 + 华拱 + 翘昂 + 散斗!)
for i in range(-11, 12):
    dx = i * 0.58
    # Tier 0: Dark cedar capital block (坐斗)
    add_bm_box(dx, -0.56, -0.54, 0.22, 0.26, 0.12, 1)
    # Tier 1: Jade-green bracket arm (泥道拱 + 华拱)
    add_bm_box(dx, -0.70, -0.40, 0.44, 0.46, 0.11, 4)
    # Tier 2: Wider crimson-accent bracket + downward-sloping cantilevered Ang beak (斜昂!)
    add_bm_box(dx, -0.84, -0.26, 0.52, 0.66, 0.10, 5)
    add_bm_box(dx, -1.06, -0.30, 0.12, 0.42, 0.09, 3, rot_x=0.28)
    # Tier 3: Top eave support cradling dark cedar purlin + gilded Sandou cap blocks
    add_bm_box(dx, -0.98, -0.14, 0.56, 0.78, 0.10, 4)
    for sx_d in (-0.19, 0.0, 0.19):
        add_bm_box(dx + sx_d, -1.02, -0.20, 0.085, 0.10, 0.06, 3)

mesh = bpy.data.meshes.new("ZixiaoGatehouseCrown")
bm.to_mesh(mesh)
bm.free()
obj = bpy.data.objects.new("ZixiaoGatehouseCrown", mesh)
for m in (mat_tile, mat_wood, mat_ridge, mat_gold, mat_dougong, mat_red_acc, mat_caihua):
    obj.data.materials.append(m)
bpy.context.collection.objects.link(obj)

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_yup=True,
    export_normals=True,
    export_texcoords=True,
    export_materials='EXPORT',
    export_image_format='AUTO',
)
print("Exported:", OUT_GLB, "size:", os.path.getsize(OUT_GLB))
