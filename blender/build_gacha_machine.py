"""
脆友美食地圖 v2：Blender 3D 台味復古夜市扭蛋機本體精模腳本
座標嚴格對齊 web/gacha.js（Blender Z-up → glTF Y-up）：
  - 圓桌桌面：Blender z = -0.77（Three.js y = -0.77）
  - 球倉中心：Blender z = 1.38（Three.js y = 1.38），半徑 1.08
  - 可旋轉旋鈕：物件名稱 `GachaKnob`，原點位於 (0, -1.16, 0.22)（對應 Three.js (0, 0.22, 1.16)）
  - 出蛋口中心：Blender (0, -1.08, -0.26)（對應 Three.js (0, -0.26, 1.08)）

輸出：
  - web/models/gacha_machine.glb
  - blender/gacha_machine.blend
"""

import math
import os
import bpy


ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_GLB = os.path.join(ROOT_DIR, "web", "models", "gacha_machine.glb")
OUT_BLEND = os.path.join(ROOT_DIR, "blender", "gacha_machine.blend")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)


def make_mat(name, base_color, roughness=0.3, metallic=0.0, alpha=1.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    if emission is not None and emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = (*emission, 1.0)
    return mat


def set_smooth(obj):
    if obj.type == "MESH":
        for poly in obj.data.polygons:
            poly.use_smooth = True


def add_bevel(obj, width=0.03, segments=4):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments


def link_to_col(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def add_cyl(col, name, r1, depth, loc, rot=(0, 0, 0), mat=None, verts=36, r2=None):
    if r2 is not None:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r1, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    link_to_col(obj, col)
    return obj


def add_box(col, name, loc, scale=(1, 1, 1), rot=(0, 0, 0), mat=None, bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=4)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    link_to_col(obj, col)
    return obj


def add_torus(col, name, major_r, minor_r, loc, rot=(0, 0, 0), mat=None, major_seg=40, minor_seg=16):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r,
        minor_radius=minor_r,
        major_segments=major_seg,
        minor_segments=minor_seg,
        location=loc,
        rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    link_to_col(obj, col)
    return obj


def add_sphere(col, name, r, loc, scale=(1, 1, 1), mat=None, seg=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    link_to_col(obj, col)
    return obj


def build_gacha_machine():
    col = bpy.data.collections.new("GachaMachine")
    bpy.context.scene.collection.children.link(col)

    # 復古台味烤漆與金屬材質
    red_enamel = make_mat("VintageRed", (0.82, 0.14, 0.12), roughness=0.20, metallic=0.15)
    red_deep = make_mat("VintageRedDark", (0.62, 0.09, 0.08), roughness=0.26, metallic=0.18)
    cream_enamel = make_mat("CreamEnamel", (0.98, 0.94, 0.87), roughness=0.26, metallic=0.05)
    brass_gold = make_mat("BrassGold", (0.92, 0.66, 0.18), roughness=0.22, metallic=0.82)
    chrome_metal = make_mat("ChromeSilver", (0.86, 0.88, 0.91), roughness=0.14, metallic=0.92)
    dark_iron = make_mat("DarkIron", (0.14, 0.13, 0.14), roughness=0.42, metallic=0.55)
    flap_clear = make_mat("ChuteFlapGlass", (0.96, 0.98, 1.0), roughness=0.10, alpha=0.35)
    bulb_glow = make_mat("TopFinialGlow", (1.0, 0.88, 0.48), roughness=0.15, emission=(1.0, 0.78, 0.28), emission_strength=1.4)

    # 1. 四顆防滑橡膠腳墊（貼在桌面 z = -0.77）
    for i in range(4):
        ang = math.radians(45 + i * 90)
        fx = math.cos(ang) * 0.95
        fy = math.sin(ang) * 0.95
        add_cyl(col, f"RubberFoot_{i}", 0.14, 0.08, (fx, fy, -0.73), mat=dark_iron, verts=20)

    # 2. 底部復古厚金屬底座＋階梯線條
    add_cyl(col, "BasePlinth", 1.24, 0.14, (0, 0, -0.64), mat=dark_iron, r2=1.18, verts=48)
    add_torus(col, "BaseGoldTrim", 1.19, 0.036, (0, 0, -0.57), mat=brass_gold, major_seg=48)

    # 3. 復古圓潤烤漆紅主機身（下窄上微收，有優雅弧度）
    add_cyl(col, "MainBodyLower", 1.14, 1.14, (0, 0, 0.0), mat=red_enamel, r2=1.06, verts=48)
    # 機身中段裝飾細溝環
    add_torus(col, "BodyAccentRingLow", 1.12, 0.022, (0, 0, -0.36), mat=red_deep, major_seg=48)
    add_torus(col, "BodyAccentRingMid", 1.09, 0.022, (0, 0, 0.34), mat=red_deep, major_seg=48)

    # 4. 球倉下座金色寬頸環＋8 顆小銅鉚釘
    add_cyl(col, "CollarBase", 1.08, 0.14, (0, 0, 0.62), mat=brass_gold, r2=1.04, verts=48)
    add_torus(col, "CollarRing", 1.08, 0.048, (0, 0, 0.60), mat=brass_gold, major_seg=48)
    for i in range(8):
        ang = (i / 8) * math.pi * 2
        add_sphere(col, f"LowerRivet_{i}", 0.032, (math.cos(ang) * 1.11, math.sin(ang) * 1.11, 0.60), mat=chrome_metal, seg=12, rings=8)

    # 5. 正面奶油白琺瑯儀表板（面朝 Blender -Y，對應 Three.js +Z）
    add_box(col, "FrontPlateFrame", (0, -1.01, -0.02), scale=(1.04, 0.16, 1.04), mat=brass_gold, bevel=0.04)
    add_box(col, "FrontPlateInner", (0, -1.04, -0.02), scale=(0.94, 0.14, 0.94), mat=cream_enamel, bevel=0.035)
    # 儀表板四角銅鉚釘
    for idx, (rx, rz) in enumerate([(-0.39, 0.38), (0.39, 0.38), (-0.39, -0.42), (0.39, -0.42)]):
        add_sphere(col, f"PlateRivet_{idx}", 0.028, (rx, -1.11, rz), mat=brass_gold, seg=12, rings=8)

    # 投幣口細節（面板右上方）
    add_box(col, "CoinPlate", (0.30, -1.11, 0.24), scale=(0.18, 0.04, 0.26), mat=chrome_metal, bevel=0.015)
    add_box(col, "CoinSlot", (0.30, -1.13, 0.24), scale=(0.035, 0.03, 0.14), mat=dark_iron, bevel=0.005)
    # 退幣小鈕（面板左上方）
    add_cyl(col, "ReturnBtn", 0.055, 0.04, (-0.30, -1.12, 0.24), rot=(math.radians(90), 0, 0), mat=red_enamel, verts=20)
    add_torus(col, "ReturnBtnRing", 0.06, 0.014, (-0.30, -1.11, 0.24), rot=(math.radians(90), 0, 0), mat=chrome_metal, major_seg=20)

    # 6. 旋鈕基座＋獨立可旋轉的 `GachaKnob`（原點在 (0, -1.17, 0.22)）
    add_cyl(col, "KnobBezel", 0.25, 0.08, (0, -1.11, 0.22), rot=(math.radians(90), 0, 0), mat=chrome_metal, r2=0.22, verts=32)
    add_torus(col, "KnobBezelRing", 0.24, 0.024, (0, -1.13, 0.22), rot=(math.radians(90), 0, 0), mat=brass_gold, major_seg=32)

    # 用 Empty 當作旋鈕旋轉軸心（名稱 GachaKnob，Three.js 直接旋轉它的 rotation.z！）
    knob_pivot = bpy.data.objects.new("GachaKnob", None)
    knob_pivot.location = (0, -1.17, 0.22)
    col.objects.link(knob_pivot)

    knob_bar = add_box(col, "KnobHandleBar", (0, -1.18, 0.22), scale=(0.40, 0.10, 0.095), mat=chrome_metal, bevel=0.028)
    knob_bar.parent = knob_pivot
    knob_bar.matrix_parent_inverse = knob_pivot.matrix_world.inverted()

    knob_hub = add_cyl(col, "KnobCenterHub", 0.095, 0.11, (0, -1.19, 0.22), rot=(math.radians(90), 0, 0), mat=red_enamel, verts=24)
    knob_hub.parent = knob_pivot
    knob_hub.matrix_parent_inverse = knob_pivot.matrix_world.inverted()

    knob_dot = add_sphere(col, "KnobCenterDot", 0.042, (0, -1.24, 0.22), scale=(1, 0.5, 1), mat=brass_gold, seg=16, rings=10)
    knob_dot.parent = knob_pivot
    knob_dot.matrix_parent_inverse = knob_pivot.matrix_world.inverted()

    # 7. 立體拱門出蛋口＋透明小擋板＋接蛋小托盤
    add_box(col, "ChuteOuterFrame", (0, -1.10, -0.24), scale=(0.58, 0.10, 0.44), mat=brass_gold, bevel=0.03)
    add_box(col, "ChuteRecess", (0, -1.11, -0.25), scale=(0.46, 0.12, 0.34), mat=dark_iron, bevel=0.02)
    add_box(col, "ChuteClearFlap", (0, -1.16, -0.22), scale=(0.42, 0.025, 0.24), rot=(math.radians(-12), 0, 0), mat=flap_clear, bevel=0.008)
    # 下方弧形接蛋小托盤
    add_box(col, "ChuteTray", (0, -1.18, -0.45), scale=(0.60, 0.20, 0.055), mat=chrome_metal, bevel=0.018)

    # 8. 球倉外圍 4 根復古金立柱（包圍透明球倉但不擋正面視線，放在 45° / 135° / 225° / 315°）
    for i in range(4):
        ang = math.radians(45 + i * 90)
        px = math.cos(ang) * 1.07
        py = math.sin(ang) * 1.07
        add_cyl(col, f"GlobePillar_{i}", 0.032, 1.62, (px, py, 1.40), mat=brass_gold, verts=16)

    # 9. 頂部台味夜市紅白條紋遮雨棚拱頂＋一圈可愛紅白波浪棚裙（Scalloped Awning）
    canopy_z = 2.38
    stripe_count = 12
    seg_angle = (math.pi * 2) / stripe_count
    for i in range(stripe_count):
        ang = i * seg_angle
        # 每片扇形拱頂用高段數薄楔塊表現
        bpy.ops.mesh.primitive_cone_add(
            vertices=4,
            radius1=1.08,
            radius2=0.14,
            depth=0.46,
            location=(0, 0, canopy_z),
            rotation=(0, 0, ang),
        )
        # 改用標準 12 等分圓弧扇片（用圓柱切片更精準無縫）
        bpy.data.objects.remove(bpy.context.active_object, do_unlink=True)

    # 精準無縫 12 色紅白條紋夜市遮雨棚（用 12 塊圓弧頂蓋 + 12 顆波浪小棚裙）
    import bmesh
    for i in range(stripe_count):
        a0 = i * seg_angle
        a1 = (i + 1) * seg_angle
        amid = (a0 + a1) * 0.5
        mat = red_enamel if i % 2 == 0 else cream_enamel

        mesh = bpy.data.meshes.new(f"CanopySlice_{i}")
        bm = bmesh.new()
        steps = 4
        r_outer = 1.12
        r_inner = 0.12
        z_bot = canopy_z - 0.20
        z_top = canopy_z + 0.28

        ring_bot = []
        ring_mid = []
        ring_top = []
        for s in range(steps + 1):
            a = a0 + (a1 - a0) * (s / steps)
            ring_bot.append(bm.verts.new((math.cos(a) * r_outer, math.sin(a) * r_outer, z_bot)))
            ring_mid.append(bm.verts.new((math.cos(a) * (r_outer * 0.68), math.sin(a) * (r_outer * 0.68), canopy_z + 0.12)))
            ring_top.append(bm.verts.new((math.cos(a) * r_inner, math.sin(a) * r_inner, z_top)))

        for s in range(steps):
            bm.faces.new((ring_bot[s], ring_bot[s + 1], ring_mid[s + 1], ring_mid[s]))
            bm.faces.new((ring_mid[s], ring_mid[s + 1], ring_top[s + 1], ring_top[s]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()

        slice_obj = bpy.data.objects.new(f"CanopySlice_{i}", mesh)
        slice_obj.data.materials.append(mat)
        solid = slice_obj.modifiers.new(name="Solidify", type="SOLIDIFY")
        solid.thickness = 0.035
        set_smooth(slice_obj)
        col.objects.link(slice_obj)

        # 每一條紋下方垂掛一顆圓潤波浪棚裙（夜市攤位靈魂細節！）
        sx = math.cos(amid) * 1.10
        sy = math.sin(amid) * 1.10
        add_sphere(col, f"AwningScallop_{i}", 0.16, (sx, sy, z_bot - 0.03), scale=(0.95, 0.95, 0.72), mat=mat, seg=14, rings=10)

    # 頂棚金色外圈飾條＋頂端復古皇冠發光圓珠
    add_torus(col, "CanopyGoldRim", 1.10, 0.042, (0, 0, canopy_z - 0.18), mat=brass_gold, major_seg=48)
    add_cyl(col, "TopCrownBase", 0.20, 0.08, (0, 0, canopy_z + 0.29), mat=brass_gold, r2=0.14, verts=28)
    add_sphere(col, "TopFinialBulb", 0.15, (0, 0, canopy_z + 0.44), mat=bulb_glow, seg=20, rings=14)

    return col


def export_machine(col):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in col.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    size_kb = os.path.getsize(OUT_GLB) / 1024.0
    print(f"Exported {OUT_GLB} ({size_kb:.1f} KB)")
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"Saved {OUT_BLEND}")


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    c = build_gacha_machine()
    export_machine(c)
