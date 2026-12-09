# Bakes tileable ground for Life Tree (sand, snow, earth, rock) and the water's ripples: a height map from procedural nodes for each,
# then a pale colour map and a normal map from the height. Also draws the vein patterns of the leaves (pinnate, palmate, parallel).
import bpy, math, sys, numpy as np
out = sys.argv[sys.argv.index('--') + 1]; S = 1024
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 2; sc.cycles.device = 'CPU'; sc.view_settings.view_transform = 'Standard'
bpy.ops.mesh.primitive_plane_add(size=2); plane = bpy.context.active_object
def save(a, p, cs, q=88):
    h, w = a.shape[:2]; im = bpy.data.images.new('o', w, h); im.colorspace_settings.name = cs; im.pixels.foreach_set(np.dstack([a, np.ones((h, w), dtype=np.float32)]).astype(np.float32).ravel())
    sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = q; im.save_render(p, scene=sc); bpy.data.images.remove(im)
def normal(z, depth):
    dx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) * depth; dy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) * depth; n = np.dstack([-dx, -dy, np.full_like(z, .1)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return n * .5 + .5
def bake(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear()
    def node(t, **k):
        n = N.new(t)
        for a, b in k.items(): setattr(n, a, b)
        return n
    def M(op, a, b=None, clamp=False):
        n = node('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, x in enumerate([a, b]):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    uv = node('ShaderNodeTexCoord'); sep = node('ShaderNodeSeparateXYZ'); L.new(uv.outputs['UV'], sep.inputs[0]); u, v = sep.outputs[0], sep.outputs[1]
    def loop(r, off=0.0):
        au = M('MULTIPLY', u, 2 * math.pi); av = M('MULTIPLY', v, 2 * math.pi); c = node('ShaderNodeCombineXYZ')
        L.new(M('ADD', M('MULTIPLY', M('COSINE', au), r), off), c.inputs[0]); L.new(M('MULTIPLY', M('SINE', au), r), c.inputs[1]); L.new(M('MULTIPLY', M('COSINE', av), r), c.inputs[2]); return c.outputs[0], M('MULTIPLY', M('SINE', av), r)
    def noise(r, scale, detail=7, off=0.0, rough=.55):
        n = node('ShaderNodeTexNoise', noise_dimensions='4D'); vec, w = loop(r, off); L.new(vec, n.inputs['Vector']); L.new(w, n.inputs['W']); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; return n.outputs[0]
    def cells(r, scale, feature='DISTANCE_TO_EDGE', off=0.0):
        n = node('ShaderNodeTexVoronoi', voronoi_dimensions='4D', feature=feature); vec, w = loop(r, off); L.new(vec, n.inputs['Vector']); L.new(w, n.inputs['W']); n.inputs['Scale'].default_value = scale; return n.outputs[0]
    def step(lo, hi, x):
        n = node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); n.inputs[1].default_value = lo; n.inputs[2].default_value = hi; L.new(x, n.inputs[0]); return n.outputs[0]
    if kind == 'sand':     # wind ripples that wander, over a soft swell
        warp = noise(1.0, 1.6, 3); wave = M('SINE', M('MULTIPLY', M('ADD', M('MULTIPLY', v, 22), M('MULTIPLY', warp, 5.5)), 2 * math.pi))
        h = M('ADD', M('ADD', M('MULTIPLY', M('ADD', M('MULTIPLY', wave, .5), .5), .42), M('MULTIPLY', noise(.8, 1.2, 4, 3.0), .44)), M('MULTIPLY', noise(3, 9, 6, 1.0), .14))
    elif kind == 'snow':   # soft drift, a fine crust
        h = M('ADD', M('MULTIPLY', noise(.8, 1.4, 4), .8), M('MULTIPLY', noise(4, 9, 6, 2.0, .7), .2))
    elif kind == 'earth':  # clumps of soil, small stones
        stones = step(.0, .32, cells(3.2, 2.2, 'F1', 2.0)); h = M('ADD', M('MULTIPLY', noise(1.4, 2.6, 8, 0, .62), .7), M('MULTIPLY', M('SUBTRACT', 1, stones), .3))
    elif kind == 'rock':   # cracked rock and scree
        cr = step(0, .12, cells(1.6, 1.6)); h = M('ADD', M('MULTIPLY', M('MULTIPLY', cr, M('ADD', .55, M('MULTIPLY', noise(1.2, 2, 6, 4.0), .45))), .7), M('MULTIPLY', noise(3, 7, 7, 1.0, .65), .3))
    else:                  # water: two sets of ripples
        h = M('ADD', M('MULTIPLY', noise(1.4, 2.4, 3, 0, .5), .6), M('MULTIPLY', noise(3.4, 4.2, 3, 5.0, .5), .4))
    em = node('ShaderNodeEmission'); o = node('ShaderNodeOutputMaterial'); L.new(h, em.inputs[0]); L.new(em.outputs[0], o.inputs[0])
    img = bpy.data.images.new('b', S, S, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; t = N.new('ShaderNodeTexImage'); t.image = img; N.active = t; plane.data.materials.clear(); plane.data.materials.append(m); bpy.ops.object.bake(type='EMIT')
    a = np.empty(S * S * 4, dtype=np.float32); img.pixels.foreach_get(a); return a.reshape(S, S, 4)[:, :, 0]
for kind, depth, lo in [('sand', 3.0, .8), ('snow', 1.6, .9), ('earth', 4.0, .62), ('rock', 5.0, .58), ('water', 2.2, 0)]:
    z = bake(kind); z = (z - z.min()) / (z.max() - z.min()); save(normal(z, depth), f'{out}/ground-{kind}-normal.jpg', 'Non-Color', 90)
    if kind != 'water': c = lo + (1 - lo) * z; save(np.dstack([c, c * .985, c * .96]), f'{out}/ground-{kind}.jpg', 'sRGB')
    print('baked', kind)
# Leaf veins, in the leaf's own frame: the stem at the bottom centre, the tip at the top. Bright veins on a blade that darkens a little between them.
n = 256; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / (n - 1); x = xx - .5; y = yy
def line(d, w): return np.exp(-(d / w) ** 2)
mid = line(np.abs(x), .012 + .012 * (1 - y))
side = y - np.abs(x) * 1.15; pin = line(np.abs((side * 8) % 1 - .5), .1) * (np.abs(x) > .01) * .7
ang = np.arctan2(x, y + .02); pal = line(np.abs((ang * 5 / math.pi + .5) % 1 - .5), .07 + .1 / (1 + 30 * np.hypot(x, y))) * .9
par = line(np.abs((x * 14) % 1 - .5), .16) * .45
rng = np.random.default_rng(3); mott = rng.random((n // 8, n // 8)).astype(np.float32).repeat(8, 0).repeat(8, 1); mott = (mott + np.roll(mott, 4, 0) + np.roll(mott, 4, 1)) / 3
for name, veins in [('pinnate', np.maximum(mid, pin)), ('palmate', np.maximum(mid * .8, pal)), ('parallel', np.maximum(mid, par))]:
    tone = .86 + .14 * veins - .06 * mott - .1 * (1 - y) * 0; rim = .92 + .08 * y
    c = np.clip(tone * rim, 0, 1); save(np.dstack([c * .98, c, c * .93]), f'{out}/leaf-{name}.jpg', 'sRGB', 90); save(normal(veins * .6 + mott * .1, 2.5), f'{out}/leaf-{name}-normal.jpg', 'Non-Color', 90)
print('leaves done')
