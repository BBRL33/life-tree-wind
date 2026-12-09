# Bakes tileable bark for Life Tree: a height map and a pale colour map for each kind of bark, from procedural nodes.
# u runs along the limb and v around it; both wrap, because the nodes are fed points on two circles (4D noise).
import bpy, math, sys
out = sys.argv[sys.argv.index('--') + 1]
W, H = 1024, 512
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.cycles.device = 'CPU'
sc.view_settings.view_transform = 'Standard'
bpy.ops.mesh.primitive_plane_add(size=2); plane = bpy.context.active_object

def build(kind, what):
    m = bpy.data.materials.new(kind + what); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear()
    def node(t, **k):
        n = N.new(t)
        for a, b in k.items(): setattr(n, a, b)
        return n
    def math_(op, a, b=None, clamp=False):
        n = node('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, x in enumerate([a, b]):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    uv = node('ShaderNodeTexCoord'); sep = node('ShaderNodeSeparateXYZ'); L.new(uv.outputs['UV'], sep.inputs[0])
    u, v = sep.outputs[0], sep.outputs[1]
    def loop(ru, rv, off=0.0):
        au = math_('MULTIPLY', u, 2 * math.pi); av = math_('MULTIPLY', v, 2 * math.pi)
        c = node('ShaderNodeCombineXYZ')
        L.new(math_('ADD', math_('MULTIPLY', math_('COSINE', au), ru), off), c.inputs[0]); L.new(math_('MULTIPLY', math_('SINE', au), ru), c.inputs[1]); L.new(math_('MULTIPLY', math_('COSINE', av), rv), c.inputs[2])
        return c.outputs[0], math_('MULTIPLY', math_('SINE', av), rv)
    def noise(ru, rv, scale, detail=6, off=0.0):
        n = node('ShaderNodeTexNoise', noise_dimensions='4D'); vec, w = loop(ru, rv, off); L.new(vec, n.inputs['Vector']); L.new(w, n.inputs['W'])
        n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; return n.outputs[0], n.outputs['Color']
    def cells(ru, rv, scale, feature='DISTANCE_TO_EDGE', warp=None, off=0.0):
        n = node('ShaderNodeTexVoronoi', voronoi_dimensions='4D', feature=feature); vec, w = loop(ru, rv, off)
        if warp is not None:
            mix = node('ShaderNodeVectorMath', operation='ADD'); L.new(vec, mix.inputs[0]); L.new(warp, mix.inputs[1]); vec = mix.outputs[0]
        L.new(vec, n.inputs['Vector']); L.new(w, n.inputs['W']); n.inputs['Scale'].default_value = scale; return n.outputs[0]
    def ramp(x, stops):
        r = node('ShaderNodeValToRGB'); L.new(x, r.inputs[0]); e = r.color_ramp.elements
        e[0].position, e[0].color = stops[0][0], (stops[0][1],) * 3 + (1,); e[1].position, e[1].color = stops[-1][0], (stops[-1][1],) * 3 + (1,)
        for p, c in stops[1:-1]: x_ = e.new(p); x_.color = (c,) * 3 + (1,)
        return r.outputs[0]
    def warpvec(ru, rv, scale, amt):
        _, col = noise(ru, rv, scale, 3, 5.0); s = node('ShaderNodeVectorMath', operation='SUBTRACT'); L.new(col, s.inputs[0]); s.inputs[1].default_value = (.5, .5, .5)
        k = node('ShaderNodeVectorMath', operation='SCALE'); L.new(s.outputs[0], k.inputs[0]); k.inputs['Scale'].default_value = amt; return k.outputs[0]
    fine, _ = noise(1.0, 3.0, 9, 8)          # grain everywhere
    if kind == 'furrow':   # long interlacing ridges with deep furrows between: oak, apple, willow
        edge = cells(.55, 2.6, 1.6, warp=warpvec(.6, 2.0, 2.2, .55)); big = ramp(edge, [(0, 0), (.06, .25), (.3, .82), (1, 1)])
        edge2 = cells(.9, 4.2, 2.4, warp=warpvec(1, 3, 3, .4), off=3.0); small = ramp(edge2, [(0, .35), (.2, 1)])
        height = math_('ADD', math_('MULTIPLY', math_('MULTIPLY', big, small), .86), math_('MULTIPLY', fine, .14))
        tone = math_('ADD', math_('MULTIPLY', ramp(edge, [(0, .22), (.1, .5), (.45, .92)]), .82), math_('MULTIPLY', fine, .2))
    elif kind == 'plate':  # scaly plates, flat on top, split by cracks: pine
        edge = cells(1.5, 2.6, 1.5, warp=warpvec(1.2, 2, 2.5, .3)); plate = ramp(edge, [(0, 0), (.05, .2), (.14, .9), (1, 1)])
        flakes = ramp(cells(2.5, 5, 2.2, feature='F1', off=2.0), [(.2, 1), (.75, .72)])
        height = math_('ADD', math_('MULTIPLY', math_('MULTIPLY', plate, flakes), .88), math_('MULTIPLY', fine, .12))
        tone = math_('ADD', math_('MULTIPLY', ramp(edge, [(0, .16), (.07, .5), (.2, .9)]), .8), math_('MULTIPLY', math_('MULTIPLY', flakes, fine), .26))
    else:                  # smooth pale bark ringed with dark lenticels and a few black scars: birch, cherry
        dash = cells(7.0, .9, 1.7, feature='F1', warp=warpvec(2, 1, 2, .25)); lent = ramp(dash, [(.1, 0), (.22, 1)])
        scar = ramp(cells(1.6, .8, 1.1, feature='F1', off=4.0), [(.07, 0), (.16, 1)]); peel, _ = noise(.5, 2.5, 2.5, 4, 2.0)
        height = math_('ADD', math_('MULTIPLY', math_('MULTIPLY', lent, scar), .2), math_('ADD', math_('MULTIPLY', ramp(peel, [(.42, .5), (.6, .8)]), 1.0), math_('MULTIPLY', fine, .05)))
        tone = math_('MULTIPLY', math_('MULTIPLY', ramp(dash, [(.1, .3), (.24, 1)]), ramp(scar, [(0, .12), (1, 1)])), math_('ADD', .86, math_('MULTIPLY', peel, .2)))
    em = node('ShaderNodeEmission'); o = node('ShaderNodeOutputMaterial')
    if what == 'height': L.new(height, em.inputs[0])
    else:
        warm = node('ShaderNodeCombineColor'); L.new(math_('MULTIPLY', tone, 1.0, True), warm.inputs[0]); L.new(math_('MULTIPLY', tone, .965, True), warm.inputs[1]); L.new(math_('MULTIPLY', tone, .92, True), warm.inputs[2]); L.new(warm.outputs[0], em.inputs[0])
    L.new(em.outputs[0], o.inputs[0]); return m

for kind in ['furrow', 'plate', 'band']:
    for what in ['height', 'colour']:
        m = build(kind, what); plane.data.materials.clear(); plane.data.materials.append(m)
        img = bpy.data.images.new(kind + what, W, H); img.colorspace_settings.name = 'Non-Color' if what == 'height' else 'sRGB'
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t
        bpy.ops.object.bake(type='EMIT'); img.filepath_raw = f'{out}/{kind}-{what}.png'; img.file_format = 'PNG'; img.save(); print('baked', kind, what)
