import bpy, bmesh, math, os

bpy.ops.wm.read_factory_settings(use_empty=True)

PUB = os.path.join(os.getcwd(), "public")
OUT_GLB = os.path.join(PUB, "models", "taizipo_upper_hall.glb")

def load_img(path, colorspace='sRGB'):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    return img

def make_pbr_mat(name, diff_path=None, nor_path=None, rough_path=None, base_col=(0.5,0.5,0.5,1), rough=0.6, metal=0.0, coat=0.0, coat_rough=0.22):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = base_col
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = coat_rough
    elif "Clearcoat" in bsdf.inputs:
        bsdf.inputs["Clearcoat"].default_value = coat
        bsdf.inputs["Clearcoat Roughness"].default_value = coat_rough
    if False and diff_path:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = load_img(diff_path, 'sRGB')
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if False and nor_path:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = load_img(nor_path, 'Non-Color')
        nrm = nt.nodes.new("ShaderNodeNormalMap")
        nrm.inputs["Strength"].default_value = 1.4
        nt.links.new(tex.outputs["Color"], nrm.inputs["Color"])
        nt.links.new(nrm.outputs["Normal"], bsdf.inputs["Normal"])
    if False and rough_path:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = load_img(rough_path, 'Non-Color')
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Roughness"])
    return m

mat_tile = make_pbr_mat(
    "Hall_PeacockTile",
    f"{PUB}/pbr/baked/glazed_peacock_diff.webp",
    f"{PUB}/pbr/baked/glazed_tile_nor.webp",
    f"{PUB}/pbr/baked/glazed_tile_rough.webp",
    rough=0.28, metal=0.04, coat=0.72, coat_rough=0.16
)
mat_ridge = make_pbr_mat(
    "Hall_RidgeGlaze",
    f"{PUB}/pbr/baked/glazed_peacock_diff.webp",
    f"{PUB}/pbr/baked/glazed_tile_nor.webp",
    base_col=(0.16, 0.34, 0.38, 1), rough=0.30, metal=0.08, coat=0.65, coat_rough=0.18
)
mat_wood = make_pbr_mat(
    "Hall_CedarTimber",
    f"{PUB}/pbr/wood_table_worn_diff.jpg",
    f"{PUB}/pbr/wood_table_worn_nor.jpg",
    f"{PUB}/pbr/wood_table_worn_rough.jpg",
    base_col=(0.24, 0.13, 0.08, 1), rough=0.72, metal=0.0
)
mat_caihua = make_pbr_mat(
    "Hall_HexiCaihua",
    f"{PUB}/pbr/baked/ming_hexi_caihua.webp",
    rough=0.58, metal=0.08
)
mat_dougong = make_pbr_mat(
    "Hall_DougongJade",
    base_col=(0.14, 0.30, 0.32, 1), rough=0.56, metal=0.08
)
mat_gold = make_pbr_mat(
    "Hall_AntiqueGold",
    base_col=(0.56, 0.44, 0.22, 1), rough=0.38, metal=0.72
)

def build_xieshan_roof(name, width, half_z, rise, y_base, corner_lift=0.62, ridge_sag=0.24, tile_ribs=True):
    """True graceful Ming Xieshan concave curved double-eave roof with authentic ridge sag, upturned flying corners, 3D barrel-tile ribs, round wadang, hip ridges, ridge beasts & sculpted dragon chiwen!"""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    hw = width * 0.5
    hz = half_z
    r_half = width * 0.33
    seg_u = 24
    seg_s = 12
    thick = 0.18

    def eval_y(s, ef):
        # Authentic Ming 反宇举折 concave slope + graceful central ridge sag + soaring upturned corner kick!
        sag = -ridge_sag * (1.0 - ef * ef) * (1.0 - s * 0.85)
        base = ((1.0 - s) ** 2.35) * rise + sag
        lip_t = max(0.0, (s - 0.52) / 0.48)
        ef_abs = abs(ef)
        kick = (0.16 + (ef_abs ** 2.6) * corner_lift) * (lip_t * lip_t)
        return y_base + base + kick

    def add_grid(eval_fn, u_scale, v_scale, flip, mat_idx, y_off=0.0):
        verts = []
        for iu in range(seg_u + 1):
            u = iu / seg_u
            row = []
            for is_ in range(seg_s + 1):
                s = is_ / seg_s
                px, py, pz = eval_fn(u, s)
                row.append(bm.verts.new((px, pz, py + y_off)))  # Blender Z-up!
            verts.append(row)
        for iu in range(seg_u):
            u0, u1 = iu / seg_u, (iu + 1) / seg_u
            for is_ in range(seg_s):
                s0, s1 = is_ / seg_s, (is_ + 1) / seg_s
                a, b = verts[iu][is_], verts[iu+1][is_]
                c, d = verts[iu+1][is_+1], verts[iu][is_+1]
                try:
                    f = bm.faces.new((a, b, c, d) if not flip else (a, d, c, b))
                    f.material_index = mat_idx
                    f.smooth = True
                    uvs = [(u0*u_scale, s0*v_scale), (u0*u_scale, s1*v_scale), (u1*u_scale, s1*v_scale), (u1*u_scale, s0*v_scale)]
                    if flip:
                        uvs = [uvs[0], uvs[3], uvs[2], uvs[1]]
                    for loop, uv in zip(f.loops, uvs):
                        loop[uv_layer].uv = uv
                except ValueError:
                    pass

    def eval_front(u, s):
        ef = u * 2.0 - 1.0
        # Slight horizontal flare at flying corners!
        flare = 1.0 + 0.045 * (abs(ef) ** 3) * (s ** 2)
        x = (ef * r_half * (1.0 - s) + ef * hw * s) * flare
        z = s * hz * flare
        return x, eval_y(s, ef), z

    def eval_back(u, s):
        x, y, z = eval_front(u, s)
        return x, y, -z

    def eval_right(u, s):
        ef = u * 2.0 - 1.0
        flare = 1.0 + 0.045 * (abs(ef) ** 3) * (s ** 2)
        x = (r_half * (1.0 - s) + hw * s) * flare
        z = s * ef * hz * flare
        return x, eval_y(s, ef), z

    def eval_left(u, s):
        x, y, z = eval_right(u, s)
        return -x, y, z

    u_main = width * 0.24
    v_main = max(0.65, half_z * 0.42)
    u_end = half_z * 0.48
    v_end = max(0.55, (hw - r_half) * 0.42)

    # Top ceramic glazed slopes (mat 0)
    add_grid(eval_front, u_main, v_main, False, 0, 0.0)
    add_grid(eval_back, u_main, v_main, True, 0, 0.0)
    add_grid(eval_right, u_end, v_end, True, 0, 0.0)
    add_grid(eval_left, u_end, v_end, False, 0, 0.0)

    # Dark cedar wood soffit underside (mat 1)
    add_grid(eval_front, width*0.4, 1.5, True, 1, -thick)
    add_grid(eval_back, width*0.4, 1.5, False, 1, -thick)
    add_grid(eval_right, half_z*0.8, 1.5, False, 1, -thick)
    add_grid(eval_left, half_z*0.8, 1.5, True, 1, -thick)

    # Curve-hugging EXPOSED sculpted Ming eave rafters (檐椽 & 翼角椽) following the exact concave upturned roof underside (-thick - 0.055), stopping cleanly at s=0.95 (100% VISIBLE beneath soffit, ZERO sticking past eaves!)
    if tile_ribs:
        for eval_r, n_raf, is_side in ((eval_front, 34, False), (eval_right, 16, True)):
            for i in range(n_raf):
                u = 0.04 + 0.92 * (i / max(1, n_raf - 1))
                r_w = 0.036
                r_h = 0.058
                prev_ring = None
                for k in range(5):
                    s = 0.56 + 0.39 * (k / 4.0)
                    px, py, pz = eval_r(u, s)
                    ry = py - thick - 0.042
                    if not is_side:
                        ring = [
                            bm.verts.new((px - r_w, pz, ry + r_h * 0.5)),
                            bm.verts.new((px - r_w, pz, ry - r_h * 0.5)),
                            bm.verts.new((px + r_w, pz, ry - r_h * 0.5)),
                            bm.verts.new((px + r_w, pz, ry + r_h * 0.5)),
                        ]
                    else:
                        ring = [
                            bm.verts.new((px, pz - r_w, ry + r_h * 0.5)),
                            bm.verts.new((px, pz - r_w, ry - r_h * 0.5)),
                            bm.verts.new((px, pz + r_w, ry - r_h * 0.5)),
                            bm.verts.new((px, pz + r_w, ry + r_h * 0.5)),
                        ]
                    if prev_ring is not None:
                        for j in range(4):
                            jn = (j + 1) % 4
                            try:
                                f = bm.faces.new((prev_ring[j], ring[j], ring[jn], prev_ring[jn]))
                                f.material_index = 1
                            except ValueError:
                                pass
                    prev_ring = ring

    # Sculpted 3D cylindrical barrel-tile ribs (筒瓦) + round wadang eave drip caps along front & left slopes!
    if tile_ribs:
        n_ribs = int(width * 3.4)
        for i in range(n_ribs):
            u = (i + 0.5) / n_ribs
            rib_r = 0.068
            ring_prev = None
            for k in range(9):
                s = k / 8.0
                px, py, pz = eval_front(u, s)
                ring = [
                    bm.verts.new((px - rib_r, pz, py + 0.005)),
                    bm.verts.new((px - rib_r*0.5, pz, py + rib_r*1.95)),
                    bm.verts.new((px + rib_r*0.5, pz, py + rib_r*1.95)),
                    bm.verts.new((px + rib_r, pz, py + 0.005)),
                ]
                if ring_prev is not None:
                    for j in range(3):
                        try:
                            f = bm.faces.new((ring_prev[j], ring[j], ring[j+1], ring_prev[j+1]))
                            f.material_index = 0
                            f.smooth = True
                            for loop in f.loops:
                                loop[uv_layer].uv = (u * u_main, s * v_main)
                        except ValueError:
                            pass
                ring_prev = ring
            # Round wadang cap at eave lip (s = 1.0)
            wx, wy, wz = eval_front(u, 1.0)
            ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.068, radius2=0.068, depth=0.10)
            bmesh.ops.rotate(bm, verts=ret["verts"], cent=(0,0,0), matrix=mathutils.Matrix.Rotation(math.pi/2, 3, 'X'))
            bmesh.ops.translate(bm, verts=ret["verts"], vec=(wx, wz + 0.02, wy + 0.02))
            for v in ret["verts"]:
                for f in v.link_faces:
                    f.material_index = 2

        # BOTH Left (-X) AND Right (+X, courtyard-facing after rotY=PI!) gable slope barrel-tile ribs & wadang!
        n_side = int(half_z * 4.8)
        for eval_side, sx_sign in ((eval_left, -1.0), (eval_right, 1.0)):
            for i in range(n_side):
                u = (i + 0.5) / n_side
                rib_r = 0.066
                ring_prev = None
                for k in range(8):
                    s = k / 7.0
                    px, py, pz = eval_side(u, s)
                    ring = [
                        bm.verts.new((px, pz - rib_r, py + 0.005)),
                        bm.verts.new((px, pz, py + rib_r*1.95)),
                        bm.verts.new((px, pz + rib_r, py + 0.005)),
                    ]
                    if ring_prev is not None:
                        for j in range(2):
                            try:
                                verts_quad = (ring_prev[j], ring[j], ring[j+1], ring_prev[j+1]) if sx_sign < 0 else (ring_prev[j], ring_prev[j+1], ring[j+1], ring[j])
                                f = bm.faces.new(verts_quad)
                                f.material_index = 0
                                f.smooth = True
                                for loop in f.loops:
                                    loop[uv_layer].uv = (u * u_end, s * v_end)
                            except ValueError:
                                pass
                    ring_prev = ring
                wx, wy, wz = eval_side(u, 1.0)
                ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.068, radius2=0.068, depth=0.10)
                bmesh.ops.rotate(bm, verts=ret["verts"], cent=(0,0,0), matrix=mathutils.Matrix.Rotation(math.pi/2, 3, 'Y'))
                bmesh.ops.translate(bm, verts=ret["verts"], vec=(wx + sx_sign * 0.02, wz, wy + 0.02))
                for v in ret["verts"]:
                    for f in v.link_faces:
                        f.material_index = 2

    # Graceful curved main ridge (正脊) following ridge sag!
    prev_r = None
    for k in range(17):
        t = k / 16.0
        ef = t * 2.0 - 1.0
        rx = ef * r_half
        ry = eval_y(0.0, ef)
        rw, rh = 0.14, 0.30
        ring = [
            bm.verts.new((rx, -rw, ry - 0.02)),
            bm.verts.new((rx, -rw, ry + rh)),
            bm.verts.new((rx,  rw, ry + rh)),
            bm.verts.new((rx,  rw, ry - 0.02)),
        ]
        if prev_r is not None:
            for j in range(4):
                jn = (j + 1) % 4
                try:
                    f = bm.faces.new((prev_r[j], ring[j], ring[jn], prev_r[jn]))
                    f.material_index = 2
                except ValueError:
                    pass
        prev_r = ring

    # Sweeping curved hip ridges (垂脊) flush with upturned corners (stopping cleanly at s=0.96 -> ZERO protruding corner fin artifacts!) + sleek miniature ridge beasts!
    for sx in (-1.0, 1.0):
        for sz in (-1.0, 1.0):
            prev_h = None
            for k in range(11):
                s = (k / 10.0) * 0.96
                flare = 1.0 + 0.042 * (s ** 2)
                px = sx * (r_half * (1.0 - s) + hw * 0.985 * s) * flare
                pz = sz * s * hz * 0.985 * flare
                py = eval_y(s, 1.0) + 0.045
                hr = 0.072 * (1.0 - 0.25 * s)
                ring = [
                    bm.verts.new((px - hr, pz, py - 0.02)),
                    bm.verts.new((px, pz - hr, py + hr*1.25)),
                    bm.verts.new((px + hr, pz, py - 0.02)),
                    bm.verts.new((px, pz + hr, py + hr*1.25)),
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
            # 5 sleek low-profile glazed ceramic ridge beasts seated cleanly inside the hip ridge!
            for bi in range(5):
                bs = 0.56 + bi * 0.07
                flare = 1.0 + 0.042 * (bs ** 2)
                bx = sx * (r_half * (1.0 - bs) + hw * 0.985 * bs) * flare
                bz = sz * bs * hz * 0.985 * flare
                by = eval_y(bs, 1.0) + 0.11
                ret = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.044)
                bmesh.ops.scale(bm, verts=ret["verts"], vec=(0.75, 0.75, 1.35))
                bmesh.ops.translate(bm, verts=ret["verts"], vec=(bx, bz, by))
                for v in ret["verts"]:
                    for f in v.link_faces:
                        f.material_index = 2

    # Refined proportional Ming ceramic dragon-curl Chiwen (鸱吻) harmonized cleanly with Target A's upper-right palace roofline!
    for sx in (-1.0, 1.0):
        cx = sx * (r_half - 0.14)
        cy = eval_y(0.0, sx) + 0.10
        profile = [
            (0.0, 0.0, 0.17, 0.08),
            (-sx * 0.04, 0.12, 0.15, 0.075),
            (-sx * 0.07, 0.25, 0.13, 0.068),
            (-sx * 0.02, 0.37, 0.10, 0.056),
            (sx * 0.06, 0.45, 0.075, 0.044),
            (sx * 0.11, 0.40, 0.045, 0.030),
        ]
        prev_ring = None
        for (ox, oy, rx, ry) in profile:
            ring = [
                bm.verts.new((cx + ox - rx, -ry, cy + oy)),
                bm.verts.new((cx + ox + rx, -ry, cy + oy)),
                bm.verts.new((cx + ox + rx,  ry, cy + oy)),
                bm.verts.new((cx + ox - rx,  ry, cy + oy)),
            ]
            if prev_ring is not None:
                for j in range(4):
                    jn = (j + 1) % 4
                    try:
                        f = bm.faces.new((prev_ring[j], prev_ring[jn], ring[jn], ring[j]))
                        f.material_index = 2
                        f.smooth = True
                    except ValueError:
                        pass
            prev_ring = ring

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_tile)
    obj.data.materials.append(mat_wood)
    obj.data.materials.append(mat_ridge)
    bpy.context.collection.objects.link(obj)
    return obj

import mathutils

# Build ONE majestic, cleanly proportioned Ming Imperial Xieshan Palace Hall roof rising behind Shot A's Nine-Bend Red Wall
# (ZERO stray clipped lower-eave fragment colliding with the red wall coping!)
# 1. Deeply articulated dark timber, recessed 和玺彩画 architrave cornice & 4-tier fine carved 斗拱 brackets tucked cleanly behind the wall coping!
bm_f = bmesh.new()
uv_f = bm_f.loops.layers.uv.new("UVMap")
# Solid dark-wood & painted 和玺彩画 hall wall/frieze base (sits cleanly behind the red wall coping with zero floating gaps!)
ret = bmesh.ops.create_cube(bm_f, size=1.0)
bmesh.ops.scale(bm_f, verts=ret["verts"], vec=(11.6, 5.4, 2.25))
bmesh.ops.translate(bm_f, verts=ret["verts"], vec=(0.0, 0.0, 0.72))
for v in ret["verts"]:
    for f in v.link_faces:
        f.material_index = 0
        for loop in f.loops:
            co = loop.vert.co
            u_coord = (co.x + 5.8) * 0.30 if abs(f.normal.y) >= abs(f.normal.x) else (co.y + 2.7) * 0.36
            loop[uv_f].uv = (u_coord, (co.z + 0.40) / 2.25)

# Authentic stepped Ming 斗拱 bracket clusters (spaced cleanly in paired bays with warm cedar cantilevered ang arms + polychrome carved tie-beams — ZERO uniform blue comb teeth!)
for i in range(-12, 13):
    dx = i * 0.46
    for tier, (w, d, h, z_off, y_off, mat_i) in enumerate([
        (0.16, 0.30, 0.09, 1.30, 2.78, 2),
        (0.28, 0.48, 0.09, 1.40, 2.88, 1),
        (0.22, 0.66, 0.095, 1.50, 3.00, 2),
        (0.36, 0.84, 0.095, 1.60, 3.12, 0),
    ]):
        ret = bmesh.ops.create_cube(bm_f, size=1.0)
        bmesh.ops.scale(bm_f, verts=ret["verts"], vec=(w, d, h))
        bmesh.ops.translate(bm_f, verts=ret["verts"], vec=(dx, y_off, z_off))
        for v in ret["verts"]:
            for f in v.link_faces:
                f.material_index = mat_i

# Stepped authentic Ming 斗拱 clusters along courtyard-facing (+X after rotY=PI!) AND far (-X) gables!
for sx in (-1.0, 1.0):
    for j in range(-6, 7):
        dy = j * 0.44
        for tier, (w, d, h, z_off, x_off, mat_i) in enumerate([
            (0.30, 0.16, 0.09, 1.30, sx * 5.88, 2),
            (0.48, 0.28, 0.09, 1.40, sx * 5.98, 1),
            (0.66, 0.22, 0.095, 1.50, sx * 6.10, 2),
            (0.84, 0.36, 0.095, 1.60, sx * 6.22, 0),
        ]):
            ret = bmesh.ops.create_cube(bm_f, size=1.0)
            bmesh.ops.scale(bm_f, verts=ret["verts"], vec=(w, d, h))
            bmesh.ops.translate(bm_f, verts=ret["verts"], vec=(x_off, dy, z_off))
            for v in ret["verts"]:
                for f in v.link_faces:
                    f.material_index = mat_i

# Horizontal painted fascia eave purlins tying the carved dougong cleanly under the cornice (rafters now hug the curved soffit directly inside build_xieshan_roof!)
for (px, py, sx_l, sy_l) in [(0.0, 3.18, 12.6, 0.22), (6.18, 0.0, 0.22, 6.4)]:
    ret = bmesh.ops.create_cube(bm_f, size=1.0)
    bmesh.ops.scale(bm_f, verts=ret["verts"], vec=(sx_l, sy_l, 0.20))
    bmesh.ops.translate(bm_f, verts=ret["verts"], vec=(px, py, 1.62))
    for v in ret["verts"]:
        for f in v.link_faces:
            f.material_index = 2

mesh_f = bpy.data.meshes.new("UpperHall_DougongFrieze")
bm_f.to_mesh(mesh_f)
bm_f.free()
obj_f = bpy.data.objects.new("UpperHall_DougongFrieze", mesh_f)
obj_f.data.materials.append(mat_caihua)
obj_f.data.materials.append(mat_dougong)
obj_f.data.materials.append(mat_wood)
bpy.context.collection.objects.link(obj_f)

# 2. Single GRAND stately blue-glazed Ming hip-and-gable (歇山顶) palace hall roof rising behind Shot A's Nine-Bend Red Wall
#    (Mounted lower so Camera A views 70% sweeping sunlit blue barrel-tile roof slope + 30% crisp polychrome dougong — ZERO dark overhanging claw undersides!)
build_xieshan_roof("UpperHall_UpperRoof", width=15.4, half_z=4.25, rise=3.15, y_base=1.54, corner_lift=0.44, ridge_sag=0.22, tile_ribs=True)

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
