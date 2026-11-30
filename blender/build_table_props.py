"""
脆友美食地圖 v2：Blender 3D 三時段餐桌小物全面重設計版
空間構圖原則（圓桌半徑 2.55，中間扭蛋機半徑 1.24）：
  - 左側飲品區（高低錯落）：主杯 (-1.74, -0.58)，高配角瓶/壺 (-2.00, 0.08)
  - 右側主食區（主盤＋小配角）：主餐盤 (1.76, -0.44)，調味罐/小碟 (2.06, 0.24)
  - 晚間小燭台：移至右前桌緣 (0.86, -1.90)，與串燒餐盤拉開充分安全距離

三組內容：
  1. ☀️ 美食市集（props_day.glb）：中空拿鐵愛心杯碟 ＋ 玻璃手沖咖啡壺 ｜ 草莓奶油厚片吐司盤 ＋ 三齒叉 ＋ 迷你果醬罐
  2. 🌅 傍晚開市（props_sunset.glb）：高透明珍珠奶茶杯 ＋ 迷你檸檬冬瓜茶杯 ｜ 臭豆腐蒜泥醬油盤 ＋ 泡菜竹籤 ＋ 台味辣醬瓶
  3. 🏮 暖燈夜市（props_night.glb）：清透琥珀金黃生啤酒杯（含杯內升騰氣泡＋軟木杯墊）＋ 深綠玻璃啤酒瓶 ｜ 炭烤串燒盤 ＋ 沾醬小碟 ＋ 遠距小燭台
"""

import math
import os
import bpy
import bmesh


ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_MODELS_DIR = os.path.join(ROOT_DIR, "web", "models")
OUT_BLEND_PATH = os.path.join(ROOT_DIR, "blender", "gacha_table_props.blend")
os.makedirs(OUT_MODELS_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color, roughness=0.35, metallic=0.0, alpha=1.0, emission=None, emission_strength=0.0):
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


def add_bevel(obj, width=0.02, segments=3):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments


def create_collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_to_collection(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def add_hollow_cup(col, name, r_bottom, r_top, height, loc, wall=0.024, mat=None, vertices=32):
    bpy.ops.mesh.primitive_cone_add(
        vertices=vertices,
        radius1=r_bottom,
        radius2=r_top,
        depth=height,
        end_fill_type="NGON",
        location=(loc[0], loc[1], loc[2] + height / 2.0),
    )
    obj = bpy.context.active_object
    obj.name = name

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    top_faces = [f for f in bm.faces if f.normal.z > 0.85]
    if top_faces:
        bmesh.ops.delete(bm, geom=top_faces, context="FACES")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()

    solid = obj.modifiers.new(name="Solidify", type="SOLIDIFY")
    solid.thickness = wall
    solid.offset = -1.0
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    link_to_collection(obj, col)
    return obj


def add_cylinder(col, name, radius, depth, loc, rot=(0, 0, 0), mat=None, vertices=28, radius2=None):
    if radius2 is not None:
        bpy.ops.mesh.primitive_cone_add(
            vertices=vertices, radius1=radius, radius2=radius2, depth=depth, location=loc, rotation=rot
        )
    else:
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot
        )
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    link_to_collection(obj, col)
    return obj


def add_sphere(col, name, radius, loc, scale=(1, 1, 1), rot=(0, 0, 0), mat=None, segments=20, rings=14):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    link_to_collection(obj, col)
    return obj


def add_cube(col, name, size, loc, scale=(1, 1, 1), rot=(0, 0, 0), mat=None, bevel=0.025):
    bpy.ops.mesh.primitive_cube_add(size=size, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=3)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    link_to_collection(obj, col)
    return obj


def add_torus(col, name, major_r, minor_r, loc, rot=(0, 0, 0), mat=None, major_seg=28, minor_seg=14):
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
    link_to_collection(obj, col)
    return obj


# =========================================================
# 1. 白天時段：☀️ 美食市集（獨立咖啡廳早午餐桌）
# =========================================================
def build_day_props():
    col = create_collection("Props_Day")

    ceramic = make_mat("CeramicCream", (0.98, 0.95, 0.90), roughness=0.18)
    ceramic_rim = make_mat("CeramicTerracotta", (0.86, 0.40, 0.18), roughness=0.26)
    coffee_mat = make_mat("CoffeeLatte", (0.24, 0.11, 0.04), roughness=0.10)
    black_coffee = make_mat("PourOverBlack", (0.14, 0.05, 0.015), roughness=0.06, alpha=0.90)
    carafe_glass = make_mat("CarafeGlass", (0.96, 0.98, 1.0), roughness=0.04, alpha=0.15)
    wood_collar = make_mat("CarafeWood", (0.62, 0.38, 0.18), roughness=0.58)
    foam_mat = make_mat("LatteFoam", (0.98, 0.94, 0.86), roughness=0.35)
    toast_crust = make_mat("ToastCrust", (0.58, 0.30, 0.10), roughness=0.65)
    toast_crumb = make_mat("ToastCrumb", (0.97, 0.88, 0.66), roughness=0.72)
    butter_mat = make_mat("ButterGold", (0.99, 0.82, 0.22), roughness=0.22)
    strawberry_mat = make_mat("StrawberryRed", (0.86, 0.10, 0.16), roughness=0.22)
    mint_mat = make_mat("MintLeaf", (0.16, 0.62, 0.24), roughness=0.45)
    silver_mat = make_mat("ForkSilver", (0.84, 0.86, 0.89), roughness=0.18, metallic=0.9)
    jam_jar_lid = make_mat("JamJarLid", (0.88, 0.22, 0.20), roughness=0.32)

    # 左前：中空拿鐵咖啡杯碟＋愛心拉花
    lx, ly = -1.70, -0.64
    add_cylinder(col, "SaucerBase", 0.34, 0.034, (lx, ly, 0.017), mat=ceramic, radius2=0.42)
    add_torus(col, "SaucerRim", 0.40, 0.02, (lx, ly, 0.04), mat=ceramic_rim)
    add_hollow_cup(col, "CoffeeCup", 0.20, 0.26, 0.36, (lx, ly, 0.036), wall=0.024, mat=ceramic)
    add_torus(col, "CoffeeCupRim", 0.252, 0.016, (lx, ly, 0.396), mat=ceramic_rim)
    add_torus(col, "CoffeeHandle", 0.115, 0.026, (lx - 0.255, ly, 0.22), rot=(math.radians(90), 0, 0), mat=ceramic)
    add_cylinder(col, "CoffeeLiquid", 0.225, 0.024, (lx, ly, 0.335), mat=coffee_mat)
    add_sphere(col, "LatteHeartL", 0.058, (lx - 0.034, ly + 0.018, 0.352), scale=(1.0, 1.0, 0.25), mat=foam_mat)
    add_sphere(col, "LatteHeartR", 0.058, (lx + 0.034, ly + 0.018, 0.352), scale=(1.0, 1.0, 0.25), mat=foam_mat)
    add_sphere(col, "LatteHeartTip", 0.052, (lx, ly - 0.042, 0.352), scale=(1.1, 1.3, 0.25), mat=foam_mat)

    # 左後：玻璃手沖分享壺（高配角，與咖啡杯形成高低層次）
    px, py = -2.02, 0.14
    add_cylinder(col, "CarafeCoffee", 0.23, 0.26, (px, py, 0.14), mat=black_coffee, radius2=0.17)
    add_hollow_cup(col, "CarafeBody", 0.245, 0.14, 0.44, (px, py, 0.0), wall=0.014, mat=carafe_glass)
    add_cylinder(col, "CarafeCollar", 0.152, 0.13, (px, py, 0.44), mat=wood_collar, radius2=0.158)
    add_hollow_cup(col, "CarafeTop", 0.145, 0.20, 0.22, (px, py, 0.48), wall=0.014, mat=carafe_glass)

    # 右前：草莓奶油厚片吐司餐盤＋三齒銀叉
    rx, ry = 1.72, -0.50
    add_cylinder(col, "PlateBase", 0.44, 0.036, (rx, ry, 0.018), mat=ceramic, radius2=0.54)
    add_torus(col, "PlateRim", 0.52, 0.024, (rx, ry, 0.044), mat=ceramic_rim)
    add_cube(col, "ToastOuter", 1.0, (rx - 0.05, ry, 0.135), scale=(0.48, 0.46, 0.155), rot=(0, 0, math.radians(14)), mat=toast_crust, bevel=0.034)
    add_cube(col, "ToastInner", 1.0, (rx - 0.05, ry, 0.152), scale=(0.41, 0.39, 0.14), rot=(0, 0, math.radians(14)), mat=toast_crumb, bevel=0.018)
    add_cube(col, "ToastButter", 1.0, (rx - 0.09, ry + 0.03, 0.245), scale=(0.145, 0.145, 0.055), rot=(0, 0, math.radians(32)), mat=butter_mat, bevel=0.014)
    add_cylinder(col, "Strawberry1", 0.065, 0.11, (rx + 0.06, ry - 0.04, 0.265), rot=(math.radians(24), math.radians(-18), 0), mat=strawberry_mat, radius2=0.015, vertices=18)
    add_cylinder(col, "Strawberry2", 0.055, 0.095, (rx - 0.01, ry - 0.11, 0.255), rot=(math.radians(-18), math.radians(25), 0), mat=strawberry_mat, radius2=0.012, vertices=18)
    add_sphere(col, "MintLeaf1", 0.055, (rx + 0.01, ry + 0.09, 0.242), scale=(1.35, 0.75, 0.22), rot=(0, 0, math.radians(35)), mat=mint_mat)

    fx, fy, fz = rx + 0.33, ry - 0.06, 0.075
    add_cylinder(col, "ForkHandle", 0.015, 0.36, (fx, fy - 0.06, fz), rot=(math.radians(82), math.radians(8), math.radians(22)), mat=silver_mat)
    add_cube(col, "ForkNeck", 1.0, (fx + 0.05, fy + 0.11, fz + 0.025), scale=(0.07, 0.04, 0.014), rot=(0, 0, math.radians(-22)), mat=silver_mat, bevel=0.004)
    for t_i, dx in enumerate([-0.026, 0.0, 0.026]):
        add_cylinder(col, f"ForkTine_{t_i}", 0.007, 0.11, (fx + 0.07 + dx, fy + 0.17, fz + 0.03), rot=(math.radians(84), 0, math.radians(22)), mat=silver_mat)

    # 右後：迷你草莓果醬玻璃小罐（與餐盤保持適當間距）
    jx, jy = 2.02, 0.24
    add_cylinder(col, "JamContent", 0.115, 0.17, (jx, jy, 0.095), mat=strawberry_mat)
    add_hollow_cup(col, "JamJarGlass", 0.13, 0.12, 0.22, (jx, jy, 0.0), wall=0.012, mat=carafe_glass)
    add_cylinder(col, "JamJarLid", 0.125, 0.05, (jx, jy, 0.23), mat=jam_jar_lid)
    return col


# =========================================================
# 2. 傍晚時段：🌅 傍晚開市（台灣手搖飲＆街邊小吃桌）
# =========================================================
def build_sunset_props():
    col = create_collection("Props_Sunset")

    cup_clear = make_mat("BobaCupClear", (1.0, 0.99, 0.97), roughness=0.04, alpha=0.12)
    tea_mat = make_mat("MilkTeaCaramel", (0.72, 0.44, 0.20), roughness=0.20)
    lemon_tea_mat = make_mat("WintermelonTea", (0.68, 0.34, 0.06), roughness=0.08, alpha=0.84)
    lemon_slice = make_mat("LemonYellow", (0.98, 0.86, 0.18), roughness=0.35)
    pearl_mat = make_mat("BobaPearlGloss", (0.04, 0.02, 0.015), roughness=0.08)
    straw_mat = make_mat("BobaStrawOrange", (0.96, 0.34, 0.10), roughness=0.25)
    label_mat = make_mat("BobaLabel", (0.99, 0.94, 0.84), roughness=0.45)
    lid_mat = make_mat("BobaLid", (0.98, 0.96, 0.92), roughness=0.14, alpha=0.30)

    plate_mat = make_mat("StreetPlate", (0.98, 0.95, 0.88), roughness=0.22)
    plate_stripe = make_mat("StreetRed", (0.86, 0.16, 0.14), roughness=0.28)
    tofu_mat = make_mat("CrispyTofuDeep", (0.86, 0.50, 0.10), roughness=0.52)
    sauce_mat = make_mat("GarlicSauce", (0.26, 0.11, 0.04), roughness=0.16)
    chili_bottle = make_mat("ChiliBottleRed", (0.84, 0.14, 0.10), roughness=0.24)
    pickle_mat = make_mat("TaiwanPickle", (0.68, 0.86, 0.38), roughness=0.42)
    carrot_mat = make_mat("PickleCarrot", (0.94, 0.38, 0.12), roughness=0.42)
    skewer_mat = make_mat("BambooStick", (0.88, 0.72, 0.44), roughness=0.65)

    # 左前：高透明台味珍珠奶茶杯
    lx, ly = -1.68, -0.62
    add_cylinder(col, "BobaTea", 0.182, 0.47, (lx, ly, 0.255), mat=tea_mat, radius2=0.242)
    for i in range(16):
        ang = (i / 16) * math.pi * 2
        row = i % 2
        rad = 0.162 if row == 0 else 0.148
        pz = 0.055 if row == 0 else 0.115
        add_sphere(col, f"Pearl_{i}", 0.042, (lx + math.cos(ang) * rad, ly + math.sin(ang) * rad, pz), mat=pearl_mat, segments=12, rings=8)
    add_hollow_cup(col, "BobaCup", 0.205, 0.268, 0.58, (lx, ly, 0.0), wall=0.011, mat=cup_clear)
    add_cylinder(col, "BobaBandLabel", 0.238, 0.13, (lx, ly, 0.34), mat=label_mat, radius2=0.252)
    add_torus(col, "BobaRim", 0.268, 0.02, (lx, ly, 0.58), mat=plate_mat)
    add_sphere(col, "BobaDomeLid", 0.26, (lx, ly, 0.58), scale=(1, 1, 0.38), mat=lid_mat)
    add_cylinder(col, "BobaStraw", 0.036, 0.78, (lx + 0.06, ly, 0.50), rot=(0, math.radians(15), 0), mat=straw_mat)

    # 左後：清爽冬瓜檸檬小杯（增添街邊手搖雙杯感）
    tx, ty = -2.06, 0.14
    add_cylinder(col, "LemonTeaLiquid", 0.14, 0.36, (tx, ty, 0.19), mat=lemon_tea_mat, radius2=0.18)
    add_hollow_cup(col, "LemonTeaCup", 0.155, 0.195, 0.44, (tx, ty, 0.0), wall=0.010, mat=cup_clear)
    add_cylinder(col, "LemonSlice", 0.10, 0.022, (tx + 0.08, ty - 0.04, 0.40), rot=(math.radians(55), math.radians(20), 0), mat=lemon_slice)

    # 右前：復古小吃盤＋金黃臭豆腐＋蒜泥醬油洞＋泡菜＋竹籤
    rx, ry = 1.72, -0.50
    add_cylinder(col, "SnackPlate", 0.44, 0.04, (rx, ry, 0.02), mat=plate_mat, radius2=0.54)
    add_torus(col, "SnackPlateRim", 0.52, 0.024, (rx, ry, 0.046), mat=plate_stripe)
    tofu_specs = [
        ((rx - 0.14, ry + 0.07, 0.13), (0, 0, math.radians(18))),
        ((rx + 0.13, ry + 0.06, 0.13), (0, 0, math.radians(-14))),
        ((rx - 0.01, ry - 0.14, 0.14), (math.radians(7), 0, math.radians(32))),
    ]
    for idx, (pos, rot) in enumerate(tofu_specs):
        add_cube(col, f"Tofu_{idx}", 1.0, pos, scale=(0.24, 0.24, 0.16), rot=rot, mat=tofu_mat, bevel=0.028)
        add_cylinder(col, f"TofuSauce_{idx}", 0.055, 0.018, (pos[0], pos[1], pos[2] + 0.082), mat=sauce_mat)

    for idx, (ox, oy) in enumerate([(-0.24, -0.15), (-0.16, -0.23), (-0.27, -0.07), (-0.19, -0.12)]):
        add_sphere(col, f"Pickle_{idx}", 0.062, (rx + ox, ry + oy, 0.088), scale=(1.25, 0.85, 0.52), mat=pickle_mat, segments=12, rings=8)
    add_cube(col, "CarrotBit1", 1.0, (rx - 0.21, ry - 0.17, 0.125), scale=(0.08, 0.022, 0.018), rot=(0, 0, math.radians(35)), mat=carrot_mat, bevel=0.004)
    add_cube(col, "CarrotBit2", 1.0, (rx - 0.25, ry - 0.10, 0.12), scale=(0.07, 0.022, 0.018), rot=(0, 0, math.radians(-20)), mat=carrot_mat, bevel=0.004)
    add_cylinder(col, "TofuStick", 0.012, 0.56, (rx + 0.18, ry - 0.05, 0.32), rot=(math.radians(18), math.radians(26), 0), mat=skewer_mat)

    # 右後：台味小吃攤經典紅色辣椒醬尖嘴瓶
    cx, cy = 2.04, 0.24
    add_cylinder(col, "ChiliBottleBody", 0.105, 0.32, (cx, cy, 0.16), mat=chili_bottle, radius2=0.10)
    add_cylinder(col, "ChiliBottleNeck", 0.10, 0.08, (cx, cy, 0.36), mat=chili_bottle, radius2=0.045)
    add_cylinder(col, "ChiliNozzle", 0.045, 0.12, (cx, cy, 0.45), mat=plate_mat, radius2=0.014)
    return col


# =========================================================
# 3. 晚間時段：🏮 暖燈夜市（清透金黃生啤酒＋深綠玻璃酒瓶｜串燒盤＋沾醬碟｜遠距小燭台）
# =========================================================
def build_night_props():
    col = create_collection("Props_Night")

    # 生啤酒玻璃杯：極清透外殼 + 厚底微透玻璃 + 真實清透琥珀金黃啤酒（無自發光、帶杯內浮動氣泡！）
    glass_ultra_clear = make_mat("BeerGlassUltraClear", (1.0, 0.99, 0.95), roughness=0.03, alpha=0.10)
    glass_base_clear = make_mat("BeerGlassThickBase", (0.98, 0.96, 0.90), roughness=0.06, alpha=0.28)
    beer_amber_clear = make_mat("RealAmberBeer", (0.88, 0.42, 0.015), roughness=0.04, alpha=0.84)
    beer_bubble_mat = make_mat("BeerBubble", (1.0, 0.94, 0.72), roughness=0.08, alpha=0.72, emission=(1.0, 0.88, 0.55), emission_strength=0.4)
    foam_mat = make_mat("BeerFoamWhite", (0.99, 0.97, 0.91), roughness=0.45)
    cork_mat = make_mat("CorkCoaster", (0.66, 0.44, 0.24), roughness=0.82)

    # 台味深翠綠玻璃啤酒瓶
    bottle_green = make_mat("BeerBottleGreen", (0.04, 0.28, 0.09), roughness=0.07, alpha=0.82)
    bottle_label = make_mat("BeerBottleLabel", (0.98, 0.93, 0.80), roughness=0.42)
    bottle_stripe = make_mat("BeerBottleGoldBand", (0.86, 0.18, 0.14), roughness=0.30)
    bottle_cap = make_mat("BeerBottleCap", (0.92, 0.70, 0.20), roughness=0.22, metallic=0.85)

    # 炭烤串燒與沾醬小碟
    dish_mat = make_mat("IzakayaDish", (0.16, 0.14, 0.16), roughness=0.24)
    dish_rim = make_mat("IzakayaGold", (0.82, 0.58, 0.22), roughness=0.28, metallic=0.55)
    meat_mat = make_mat("GrilledMeatGlaze", (0.44, 0.15, 0.04), roughness=0.18)
    scallion_mat = make_mat("GrilledScallion", (0.18, 0.58, 0.16), roughness=0.38)
    skewer_mat = make_mat("SkewerWood", (0.86, 0.70, 0.44), roughness=0.62)
    dip_sauce = make_mat("SpicyDipSauce", (0.72, 0.12, 0.06), roughness=0.12)

    # 遠距暖黃小燭台（放在右前桌緣，與串燒盤拉開距離）
    candle_holder = make_mat("CandleAmberGlass", (0.96, 0.58, 0.18), roughness=0.12, alpha=0.34)
    candle_wax = make_mat("CandleWax", (0.98, 0.92, 0.78), roughness=0.55)
    flame_mat = make_mat("CandleFlame", (1.0, 0.88, 0.36), roughness=0.1, emission=(1.0, 0.72, 0.18), emission_strength=4.5)

    # ---- 左前：軟木杯墊 ＋ 清透琥珀生啤酒杯（含杯內浮動氣泡！） ----
    lx, ly = -1.66, -0.72
    add_cylinder(col, "BeerCoaster", 0.29, 0.022, (lx, ly, 0.011), mat=cork_mat)
    # 厚玻璃杯底
    add_cylinder(col, "BeerBaseGlass", 0.21, 0.075, (lx, ly, 0.06), mat=glass_base_clear)
    # 真實清透琥珀金黃啤酒液體（直接清楚透出深金黃色！）
    add_cylinder(col, "BeerLiquid", 0.196, 0.43, (lx, ly, 0.31), mat=beer_amber_clear, radius2=0.212)
    # 杯內 14 顆微亮啤酒升騰小氣泡（沿外圈貼近玻璃壁，讓視覺看得出冰涼氣泡感！）
    for i in range(14):
        ang = (i / 14) * math.pi * 2 + (i % 3) * 0.2
        rad = 0.155 + (i % 2) * 0.022
        bz = 0.15 + (i % 7) * 0.052
        add_sphere(col, f"BeerBubble_{i}", 0.014 + (i % 3) * 0.004, (lx + math.cos(ang) * rad, ly + math.sin(ang) * rad, bz), mat=beer_bubble_mat, segments=8, rings=6)
    # 極清透中空玻璃杯壁＋厚實握把
    add_hollow_cup(col, "BeerMug", 0.214, 0.232, 0.53, (lx, ly, 0.095), wall=0.012, mat=glass_ultra_clear)
    add_torus(col, "BeerHandle", 0.15, 0.032, (lx - 0.24, ly, 0.34), rot=(math.radians(90), 0, 0), mat=glass_base_clear)
    # 頂部蓬鬆雪白啤酒泡沫
    add_cylinder(col, "BeerFoamBase", 0.218, 0.10, (lx, ly, 0.56), mat=foam_mat)
    for i in range(8):
        ang = (i / 8) * math.pi * 2
        rad = 0.12 if i < 7 else 0.0
        fz = 0.615 if i < 7 else 0.658
        add_sphere(col, f"FoamPuff_{i}", 0.09, (lx + math.cos(ang) * rad, ly + math.sin(ang) * rad, fz), scale=(1, 1, 0.75), mat=foam_mat, segments=14, rings=10)

    # ---- 左後：台味深翠綠玻璃啤酒瓶（高挑經典酒瓶造型＋復古酒標＋金瓶蓋） ----
    bx, by = -2.04, 0.04
    add_cylinder(col, "BeerBottleBody", 0.175, 0.56, (bx, by, 0.28), mat=bottle_green, vertices=32)
    add_cylinder(col, "BeerBottleShoulder", 0.175, 0.22, (bx, by, 0.67), mat=bottle_green, radius2=0.072, vertices=32)
    add_cylinder(col, "BeerBottleNeck", 0.072, 0.30, (bx, by, 0.93), mat=bottle_green, radius2=0.064, vertices=24)
    add_torus(col, "BeerBottleLip", 0.068, 0.014, (bx, by, 1.07), mat=bottle_green, major_seg=24)
    add_cylinder(col, "BeerBottleCap", 0.070, 0.038, (bx, by, 1.10), mat=bottle_cap, vertices=20)
    # 瓶身復古米白＋紅條酒標
    add_cylinder(col, "BeerBottleLabel", 0.179, 0.24, (bx, by, 0.30), mat=bottle_label, vertices=32)
    add_cylinder(col, "BeerBottleStripe", 0.181, 0.048, (bx, by, 0.30), mat=bottle_stripe, vertices=32)
    # 瓶頸小金標
    add_cylinder(col, "BeerBottleNeckFoil", 0.072, 0.075, (bx, by, 0.96), mat=bottle_cap, radius2=0.068, vertices=24)

    # ---- 右側：深釉陶盤＋兩支油亮炭烤串燒 ----
    rx, ry = 1.78, -0.34
    add_cylinder(col, "IzakayaPlate", 0.42, 0.04, (rx, ry, 0.02), mat=dish_mat, radius2=0.50)
    add_torus(col, "IzakayaPlateRim", 0.48, 0.022, (rx, ry, 0.044), mat=dish_rim)
    for s_idx, (dy, rot_z) in enumerate([(-0.09, math.radians(15)), (0.11, math.radians(27))]):
        sx, sy, sz = rx, ry + dy, 0.135
        add_cylinder(col, f"SkewerStick_{s_idx}", 0.013, 0.82, (sx, sy, sz), rot=(0, math.radians(90), rot_z), mat=skewer_mat)
        for k, offset in enumerate([-0.20, -0.065, 0.065, 0.20]):
            px = sx + math.cos(rot_z) * offset
            py = sy + math.sin(rot_z) * offset
            if k % 2 == 0:
                add_sphere(col, f"MeatBall_{s_idx}_{k}", 0.082, (px, py, sz), scale=(1.08, 0.92, 0.84), mat=meat_mat, segments=14, rings=10)
            else:
                add_cylinder(col, f"Scallion_{s_idx}_{k}", 0.052, 0.105, (px, py, sz), rot=(0, math.radians(90), rot_z), mat=scallion_mat)

    # ---- 右後：小碟台式辣醬沾醬 ----
    dx, dy = 2.02, 0.40
    add_cylinder(col, "DipDish", 0.14, 0.032, (dx, dy, 0.016), mat=dish_mat, radius2=0.18)
    add_torus(col, "DipDishRim", 0.175, 0.012, (dx, dy, 0.034), mat=dish_rim)
    add_cylinder(col, "DipSauce", 0.135, 0.018, (dx, dy, 0.030), mat=dip_sauce)

    # ---- 遠距氛圍小物：琥珀玻璃小燭台移至右前桌緣（與串燒盤拉開足夠安全距離！） ----
    cx, cy = 0.86, -1.88
    add_cylinder(col, "CandleWaxBase", 0.095, 0.09, (cx, cy, 0.055), mat=candle_wax)
    add_hollow_cup(col, "CandleCup", 0.115, 0.14, 0.21, (cx, cy, 0.0), wall=0.014, mat=candle_holder)
    add_sphere(col, "CandleFlame", 0.048, (cx, cy, 0.165), scale=(0.72, 0.72, 1.5), mat=flame_mat, segments=12, rings=10)
    return col


def export_collection_glb(col, filepath):
    bpy.ops.object.select_all(action="DESELECT")
    col.hide_viewport = False
    col.hide_render = False
    for obj in col.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    size_kb = os.path.getsize(filepath) / 1024.0
    print(f"Exported {filepath} ({size_kb:.1f} KB)")


def main():
    clear_scene()
    day_col = build_day_props()
    sunset_col = build_sunset_props()
    night_col = build_night_props()

    export_collection_glb(day_col, os.path.join(OUT_MODELS_DIR, "props_day.glb"))
    export_collection_glb(sunset_col, os.path.join(OUT_MODELS_DIR, "props_sunset.glb"))
    export_collection_glb(night_col, os.path.join(OUT_MODELS_DIR, "props_night.glb"))

    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND_PATH)
    print(f"Saved Blender source file: {OUT_BLEND_PATH}")


if __name__ == "__main__":
    main()
