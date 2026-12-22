"""
「真空技術の木」3D版のモデルとアニメーションを Blender でつくるスクリプト。

使い方（Blender 4.2 以降、または pip の bpy）:
    blender --background --python tools/tree3d/build_tree.py
    # または: python tools/tree3d/build_tree.py
出力: public/models/vacuum-tree.glb

木の実そのものは、ページ側（src/scripts/tree3d.ts）が
src/data/vacuumTree.ts のデータを読んで、このファイルの
「FruitRipe」「FruitUnripe」をコピーして並べます。
そのため、木の実を増やしても、このスクリプトを動かし直す必要はありません。
枝の数（12本）を変えたときだけ、動かし直してください。
"""
import math
import os
import random

import bpy
from mathutils import Vector

FPS = 24
N_BRANCH = 12
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'vacuum-tree.glb')

random.seed(8)

# ---------------- 下準備 ----------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS
scene.frame_start = 0
scene.frame_end = 156


def mat(name, color, rough=0.8, emit=None, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = rough
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*emit, 1)
        bsdf.inputs['Emission Strength'].default_value = 0.25
    if alpha < 1:
        bsdf.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    return m


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


M = {
    'bark': mat('Bark', srgb('#7a5c43')),
    'leaf': mat('Leaf', srgb('#7fb069')),
    'leaf2': mat('LeafDark', srgb('#5e9450')),
    'grass': mat('Grass', srgb('#a9cf8e')),
    'soil': mat('Soil', srgb('#a68a6d')),
    'stem': mat('Stem', srgb('#4f8a3c')),
    'bud': mat('Bud', srgb('#e8a23a'), 0.5),
    'can': mat('Can', srgb('#4dabf7'), 0.35),
    'canDark': mat('CanDark', srgb('#1971c2'), 0.35),
    'water': mat('Water', srgb('#74c0fc'), 0.1, alpha=0.85),
    'ripe': mat('FruitRipe', srgb('#f2b134'), 0.4, emit=srgb('#f2b134')),
    'unripe': mat('FruitUnripe', srgb('#dfe7d6'), 0.7),
}


def finish(obj, material, smooth=False):
    obj.data.materials.append(material)
    if smooth:
        bpy.ops.object.shade_smooth()
    else:
        bpy.ops.object.shade_flat()
    return obj


def key(obj, frame, **kw):
    """kw: loc=(x,y,z), rot=(x,y,z) 度, scale=(x,y,z) or float"""
    if 'loc' in kw:
        obj.location = kw['loc']
        obj.keyframe_insert('location', frame=frame)
    if 'rot' in kw:
        obj.rotation_euler = [math.radians(a) for a in kw['rot']]
        obj.keyframe_insert('rotation_euler', frame=frame)
    if 'scale' in kw:
        s = kw['scale']
        obj.scale = (s, s, s) if isinstance(s, (int, float)) else s
        obj.keyframe_insert('scale', frame=frame)


def set_origin(obj, point):
    """オブジェクトの原点を point（ワールド座標）に動かす"""
    bpy.context.scene.cursor.location = point
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')


def smooth_path(pts, per=8):
    """点の列を、なめらかに通る細かい点の列にする（Catmull-Rom）"""
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(per):
            t = k / per
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-2])
    return out


LAST_PATH = []  # 直前につくった管の中心線


def tube(name, pts, r0, r1, material, res=6):
    """点の列に沿って、根元 r0 から先 r1 へ細くなる管をつくる"""
    path = smooth_path(pts)
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 1.0
    cu.bevel_resolution = 1
    cu.use_fill_caps = True
    sp = cu.splines.new('POLY')
    sp.points.add(len(path) - 1)
    for i, p in enumerate(path):
        sp.points[i].co = (p.x, p.y, p.z, 1)
        sp.points[i].radius = r0 + (r1 - r0) * i / (len(path) - 1)
    ob = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.active_object
    ob.data.materials.append(material)
    bpy.ops.object.shade_flat()
    LAST_PATH[:] = path
    return ob


# ---------------- 地面（ページの背景にそのまま生えるように、地面の円盤はつくらない） ----------------
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.75, depth=0.12, location=(0, 0, 0.02))
soil = finish(bpy.context.active_object, M['soil'])
soil.name = 'Soil'

# ---------------- つぼみ ----------------
bud_parts = []
bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.045, depth=0.6, location=(0, 0, 0.3))
bud_parts.append(finish(bpy.context.active_object, M['stem']))
for side in (-1, 1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.22, location=(0.2 * side, 0, 0.28 + (0.06 if side > 0 else 0)))
    lf = bpy.context.active_object
    lf.scale = (1.0, 0.45, 0.16)
    lf.rotation_euler = (0, math.radians(-25 * side), 0)
    bud_parts.append(finish(lf, M['stem'], True))
bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.2, location=(0, 0, 0.72))
head = bpy.context.active_object
head.scale = (1, 1, 1.45)
bud_parts.append(finish(head, M['bud'], True))
bpy.ops.object.select_all(action='DESELECT')
for p in bud_parts:
    p.select_set(True)
bpy.context.view_layer.objects.active = bud_parts[0]
bpy.ops.object.join()
bud = bpy.context.active_object
bud.name = 'Bud'
set_origin(bud, (0, 0, 0))

# ---------------- じょうろ ----------------
can_parts = []
bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.32, depth=0.5, location=(0, 0, 0))
can_parts.append(finish(bpy.context.active_object, M['can']))
bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.33, depth=0.08, location=(0, 0, 0.06))
can_parts.append(finish(bpy.context.active_object, M['canDark']))
# 注ぎ口（-X 方向に、少し上向き）
bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.05, depth=0.7, location=(-0.5, 0, 0.12))
sp = bpy.context.active_object
sp.rotation_euler = (0, math.radians(-62), 0)
can_parts.append(finish(sp, M['canDark']))
bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.12, radius2=0.05, depth=0.14, location=(-0.82, 0, 0.3))
rose = bpy.context.active_object
rose.rotation_euler = (0, math.radians(-62 + 180), 0)
can_parts.append(finish(rose, M['can']))
bpy.ops.mesh.primitive_torus_add(major_radius=0.24, minor_radius=0.04, major_segments=16, minor_segments=6, location=(0.22, 0, 0.18))
hd = bpy.context.active_object
hd.rotation_euler = (math.radians(90), 0, 0)
can_parts.append(finish(hd, M['canDark']))
bpy.ops.object.select_all(action='DESELECT')
for p in can_parts:
    p.select_set(True)
bpy.context.view_layer.objects.active = can_parts[0]
bpy.ops.object.join()
can = bpy.context.active_object
can.name = 'WateringCan'
set_origin(can, (0, 0, 0))
SPOUT = Vector((-0.86, 0, 0.32))  # じょうろの中での注ぎ口の先

# じょうろの動き：右上から入ってきて、傾けて、戻って、出ていく
HOVER = Vector((1.25, -0.1, 2.05))
key(can, 0, loc=(4.5, -1.0, 3.2), rot=(0, 0, 0), scale=0.001)
key(can, 1, scale=1)
key(can, 17, loc=tuple(HOVER), rot=(0, 0, 0))
key(can, 28, rot=(0, -38, 0))
key(can, 64, rot=(0, -38, 0), loc=tuple(HOVER))
key(can, 76, rot=(0, 0, 0))
key(can, 92, loc=(4.5, -1.0, 3.6), scale=1)
key(can, 93, scale=0.001)

# 注ぎ口の先（傾けたとき）のワールド位置
def spout_world(tilt_deg):
    t = math.radians(tilt_deg)
    # Y 軸まわりの回転（Blender の右手系）
    x = SPOUT.x * math.cos(t) + SPOUT.z * math.sin(t)
    z = -SPOUT.x * math.sin(t) + SPOUT.z * math.cos(t)
    return HOVER + Vector((x, SPOUT.y, z))


tip = spout_world(-38)
for k in range(9):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=0.05, location=(0, 0, 0))
    d = bpy.context.active_object
    d.scale = (1, 1, 1.8)
    finish(d, M['water'], True)
    d.name = f'Drop{k}'
    start = tip + Vector((random.uniform(-0.05, 0.05), random.uniform(-0.05, 0.05), 0))
    end = Vector((random.uniform(-0.12, 0.12), random.uniform(-0.1, 0.1), 1.02))
    key(d, 0, loc=tuple(start), scale=0.0)
    period = 12
    f = 30 + (k * 4) % period
    while f + period <= 66:
        key(d, f - 1, loc=tuple(start), scale=0.0)
        key(d, f, loc=tuple(start), scale=1.0)
        key(d, f + period - 1, loc=tuple(end), scale=1.0)
        key(d, f + period, loc=tuple(end), scale=0.0)
        f += period
    for fc in d.animation_data.action.fcurves if hasattr(d.animation_data.action, 'fcurves') else []:
        for kp in fc.keyframe_points:
            kp.interpolation = 'LINEAR'

# つぼみは水を飲んで、ふくらんで消える
key(bud, 0, scale=1)
key(bud, 66, scale=1)
key(bud, 74, scale=(1.25, 1.25, 1.4))
key(bud, 84, scale=0.001)
key(soil, 0, scale=1)
key(soil, 84, scale=1)
key(soil, 96, scale=0.001)

# ---------------- 幹 ----------------
TRUNK_TOP = 5.0
trunk = tube('Trunk', [(0, 0, -0.1), (0.05, 0.03, 1.6), (-0.04, 0, 3.2), (0, 0, TRUNK_TOP + 0.4)], 0.62, 0.38, M['bark'])
# 根っこ
roots = []
for i in range(5):
    a = i / 5 * math.tau + 0.3
    roots.append(tube(f'Root{i}', [(0, 0, 0.6), (0.6 * math.cos(a), 0.6 * math.sin(a), 0.12), (1.3 * math.cos(a), 1.3 * math.sin(a), -0.05)], 0.28, 0.08, M['bark']))
bpy.ops.object.select_all(action='DESELECT')
for r in roots:
    r.select_set(True)
trunk.select_set(True)
bpy.context.view_layer.objects.active = trunk
bpy.ops.object.join()
trunk = bpy.context.active_object
set_origin(trunk, (0, 0, 0))
key(trunk, 0, scale=(0.001, 0.001, 0.001))
key(trunk, 72, scale=(0.15, 0.15, 0.02))
key(trunk, 110, scale=(1, 1, 1))

# ---------------- 枝・葉・木の実をつける場所 ----------------
tips = []
for i in range(N_BRANCH):
    # 枝の長さ・高さ・向きをばらけさせて、木の実が重なって見えないようにする
    az = (i + random.uniform(-0.18, 0.18)) / N_BRANCH * math.tau
    h0 = TRUNK_TOP - 1.4 + (i % 3) * 0.55
    rad = (5.0, 6.6, 5.8)[i % 3] + random.uniform(-0.4, 0.4)
    h1 = (7.4, 8.4, 9.3)[(i * 2) % 3] + random.uniform(-0.3, 0.3)
    d = Vector((math.cos(az), math.sin(az), 0))
    p0 = Vector((0, 0, h0))
    p1 = d * 0.9 + Vector((0, 0, h0 + 1.2))
    p2 = d * (rad * 0.6) + Vector((0, 0, h1 - 0.6))
    p3 = d * rad + Vector((0, 0, h1))
    br = tube(f'Branch{i}', [tuple(p0), tuple(p1), tuple(p2), tuple(p3)], 0.24, 0.1, M['bark'])
    path = list(LAST_PATH)
    set_origin(br, tuple(p0))
    start = 96 + (i % 4) * 4
    key(br, 0, scale=0.001)
    key(br, start, scale=0.001)
    key(br, start + 26, scale=1)

    # 枝先の葉のかたまり（木の実より少し内側）
    # 葉は枝の上側にのせて、木の実は枝の下にぶら下がるようにする
    clump_c = p3 - d * 0.5 + Vector((0, 0, 0.75))
    mid = path[len(path) * 2 // 3]
    leaves = []
    for k in range(4):
        base = clump_c if k < 3 else mid + Vector((0, 0, 0.7))
        off = Vector((random.uniform(-0.35, 0.35), random.uniform(-0.35, 0.35), random.uniform(-0.1, 0.25)))
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=random.uniform(0.5, 0.68), location=tuple(base + off))
        leaves.append(finish(bpy.context.active_object, M['leaf'] if k % 2 == 0 else M['leaf2']))
    bpy.ops.object.select_all(action='DESELECT')
    for lf in leaves:
        lf.select_set(True)
    bpy.context.view_layer.objects.active = leaves[0]
    bpy.ops.object.join()
    clump = bpy.context.active_object
    clump.name = f'Leaves{i}'
    set_origin(clump, tuple(clump_c))
    ls = start + 14
    key(clump, 0, scale=0.001)
    key(clump, ls, scale=0.001)
    key(clump, ls + 12, scale=1.15)
    key(clump, ls + 18, scale=1)

    # 木の実を並べる基準点（ページ側で使う）。外向きの向きも一緒に入れる
    e = bpy.data.objects.new(f'Tip{i}', None)
    e.location = tuple(p3)
    e['dir'] = [d.x, d.y, 0.0]
    # 木の実をぶら下げる場所：枝の後ろ半分の中心線（Blender の座標、Z が上）
    half = path[len(path) // 3:]
    e['path'] = [[round(v.x, 3), round(v.y, 3), round(v.z, 3)] for v in half]
    scene.collection.objects.link(e)
    tips.append(e)

# 真ん中の大きな葉のかたまり
crown = []
for k in range(7):
    a = k / 7 * math.tau
    c = Vector((1.1 * math.cos(a), 1.1 * math.sin(a), 7.9 + random.uniform(-0.4, 0.5)))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=random.uniform(1.0, 1.3), location=tuple(c))
    crown.append(finish(bpy.context.active_object, M['leaf'] if k % 2 else M['leaf2']))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.4, location=(0, 0, 9.0))
crown.append(finish(bpy.context.active_object, M['leaf']))
bpy.ops.object.select_all(action='DESELECT')
for c in crown:
    c.select_set(True)
bpy.context.view_layer.objects.active = crown[0]
bpy.ops.object.join()
crown = bpy.context.active_object
crown.name = 'Crown'
set_origin(crown, (0, 0, 6.5))
key(crown, 0, scale=0.001)
key(crown, 104, scale=0.001)
key(crown, 132, scale=1.1)
key(crown, 140, scale=1)

# ---------------- 木の実のひな形 ----------------
def fruit(name, material, ripe):
    parts = []
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.34, location=(0, 0, 0))
    parts.append(finish(bpy.context.active_object, material, True))
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.035, depth=0.5, location=(0, 0, 0.55))
    parts.append(finish(bpy.context.active_object, M['bark']))
    if ripe:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=0.13, location=(0.13, 0, 0.5))
        lf = bpy.context.active_object
        lf.scale = (1.2, 0.5, 0.18)
        parts.append(finish(lf, M['stem'], True))
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = name
    set_origin(ob, (0, 0, 0.75))  # 原点は柄の先（枝にくっつく所）
    ob.location = (0, 0, -50)  # 見えない場所に置いておく
    return ob


fruit('FruitRipe', M['ripe'], True)
fruit('FruitUnripe', M['unripe'], False)

# ---------------- 書き出し ----------------
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    export_extras=True,
    export_animations=True,
    export_animation_mode='SCENE',
    export_frame_range=True,
    export_force_sampling=True,
    export_apply=True,
    export_yup=True,
)
print('wrote', OUT)
