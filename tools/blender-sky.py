# Bakes the eight skies of Life Tree as panoramas (equirectangular, y up as in three.js: u = atan2(z, x) / 2pi + .5, v = asin(y) / pi + .5).
# The air is Blender's multiple-scattering sky for the sun's height; clouds are layered noise on a plane overhead, lit from the sun's side.
import bpy, math, sys, numpy as np
out = sys.argv[sys.argv.index('--') + 1]; only = sys.argv[sys.argv.index('--') + 2:] 
W, H = 2048, 1024
SKIES = {  # dir: where the app's sun stands. elev: the sun's height for the colour of the air. cloud: cover 0..1, scale, darkness of bases. gain: exposure.
 'clear':    dict(dir=(-.5, .62, .6), elev=38, air=1, dust=1, cloud=.34, scale=1.5, dark=.12, gain=.14, white=(1, 1, 1)),
 'golden':   dict(dir=(-.78, .2, .5), elev=5, air=1, dust=2.2, cloud=.42, scale=1.3, dark=.4, gain=.36, white=(1, .72, .46)),
 'overcast': dict(dir=(-.4, .8, .45), elev=50, air=1, dust=4, cloud=1, scale=1.1, dark=.42, gain=.13, white=(.82, .84, .86), flat=.85),
 'mist':     dict(dir=(-.5, .6, .6), elev=30, air=1, dust=8, cloud=.7, scale=.9, dark=.1, gain=.2, white=(.96, .96, .94), flat=.9, veil=.6),
 'rain':     dict(dir=(-.4, .8, .45), elev=45, air=1, dust=5, cloud=1, scale=1.2, dark=.62, gain=.085, white=(.7, .74, .78), flat=.9),
 'snow':     dict(dir=(-.5, .7, .5), elev=35, air=1, dust=6, cloud=1, scale=1.0, dark=.22, gain=.17, white=(.92, .94, .97), flat=.92),
 'storm':    dict(dir=(-.4, .8, .45), elev=40, air=1, dust=5, cloud=1, scale=1.6, dark=.86, gain=.055, white=(.6, .66, .74), flat=.8),
 'night':    dict(dir=(-.3, .36, -.88), elev=-12, air=1, dust=1, cloud=.16, scale=1.4, dark=.5, gain=1, white=(.3, .36, .5), night=True)}
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.cycles.device = 'CPU'
bpy.ops.mesh.primitive_plane_add(size=2); plane = bpy.context.active_object

def graph(S, turn, w, h, clouds=True):
    m = bpy.data.materials.new('sky'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear()
    def node(t, **k):
        n = N.new(t)
        for a, b in k.items(): setattr(n, a, b)
        return n
    def M(op, a, b=None, c=None, clamp=False):
        if op == 'SMOOTHSTEP':
            n = node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
            for i, x in [(1, a), (2, b), (0, c)]:
                if isinstance(x, (int, float)): n.inputs[i].default_value = x
                else: L.new(x, n.inputs[i])
            return n.outputs[0]
        n = node('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, x in enumerate([a, b, c]):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    def V(x, y, z):
        c = node('ShaderNodeCombineXYZ')
        for i, q in enumerate([x, y, z]):
            if isinstance(q, (int, float)): c.inputs[i].default_value = q
            else: L.new(q, c.inputs[i])
        return c.outputs[0]
    def mix(f, a, b):
        n = node('ShaderNodeMix', data_type='RGBA')
        for sock, x in [(n.inputs[0], f), (n.inputs[6], a), (n.inputs[7], b)]:
            if isinstance(x, (int, float)): sock.default_value = x
            elif isinstance(x, tuple): sock.default_value = (*x, 1)
            else: L.new(x, sock)
        return n.outputs[2]
    def scale(col, k):
        n = node('ShaderNodeVectorMath', operation='SCALE'); L.new(col, n.inputs[0])
        if isinstance(k, (int, float)): n.inputs['Scale'].default_value = k
        else: L.new(k, n.inputs['Scale'])
        return n.outputs[0]
    uv = node('ShaderNodeTexCoord'); sep = node('ShaderNodeSeparateXYZ'); L.new(uv.outputs['UV'], sep.inputs[0])
    th = M('MULTIPLY', M('SUBTRACT', sep.outputs[0], .5), 2 * math.pi); ph = M('MULTIPLY', M('SUBTRACT', sep.outputs[1], .5), math.pi)
    cp = M('COSINE', ph); dx = M('MULTIPLY', cp, M('COSINE', th)); dz = M('MULTIPLY', cp, M('SINE', th)); dy = M('SINE', ph); up = M('ABSOLUTE', dy)
    sx, sy, sz = S['dir']; k = math.hypot(sx, sz); ax, az = sx / k, sz / k
    if S.get('night'):   # no sun: a deep gradient, a glow round the moon, stars
        # A night worth looking at: a deep blue that lightens to the horizon, the Milky Way across it (a band of cloudy light with a dark lane and its own crowd of stars), a moon with a halo, and stars.
        base = mix(M('POWER', M('SUBTRACT', 1, up, clamp=True), 3), (.012, .022, .06), (.07, .1, .18))
        d = M('ADD', M('ADD', M('MULTIPLY', dx, sx), M('MULTIPLY', dy, sy)), M('MULTIPLY', dz, sz)); nrm = math.sqrt(sx * sx + sy * sy + sz * sz); cosang = M('DIVIDE', d, nrm)
        mx, my, mz = .395 / .99, -.636 / .99, -.65 / .99; off = M('ADD', M('ADD', M('MULTIPLY', dx, mx), M('MULTIPLY', dy, my)), M('MULTIPLY', dz, mz))
        band = M('EXPONENT', M('MULTIPLY', M('POWER', M('DIVIDE', off, .17), 2), -1)); lane = M('EXPONENT', M('MULTIPLY', M('POWER', M('DIVIDE', M('ADD', off, .02), .035), 2), -1))
        cl = node('ShaderNodeTexNoise', noise_dimensions='3D'); L.new(V(dx, dy, dz), cl.inputs['Vector']); cl.inputs['Scale'].default_value = 7; cl.inputs['Detail'].default_value = 9; cl.inputs['Roughness'].default_value = .62
        dust = node('ShaderNodeTexNoise', noise_dimensions='3D'); L.new(V(M('ADD', dx, 3.1), dy, dz), dust.inputs['Vector']); dust.inputs['Scale'].default_value = 11; dust.inputs['Detail'].default_value = 6
        milk = M('MULTIPLY', M('MULTIPLY', band, M('SMOOTHSTEP', .3, .75, cl.outputs[0])), M('SUBTRACT', 1, M('MULTIPLY', M('MULTIPLY', lane, M('SMOOTHSTEP', .35, .6, dust.outputs[0])), .85)))
        milk = M('MULTIPLY', milk, M('SMOOTHSTEP', 0.0, .2, dy)); base = mix(M('MULTIPLY', milk, .9, clamp=True), base, (.56, .58, .74)); base = mix(M('MULTIPLY', M('MULTIPLY', milk, M('SMOOTHSTEP', .55, .8, cl.outputs[0])), .3, clamp=True), base, (.8, .66, .56))
        def stars(scale, power, gain):
            vo = node('ShaderNodeTexVoronoi', feature='F1'); L.new(V(dx, dy, dz), vo.inputs['Vector']); vo.inputs['Scale'].default_value = scale
            tw = node('ShaderNodeTexWhiteNoise', noise_dimensions='3D'); L.new(vo.outputs['Position'], tw.inputs['Vector'])
            return M('MULTIPLY', M('MULTIPLY', M('SUBTRACT', 1, M('SMOOTHSTEP', .03, .1, vo.outputs['Distance'])), M('POWER', tw.outputs['Value'], power)), gain)
        star = M('ADD', stars(120, 5, 1.0), M('MULTIPLY', stars(330, 2.5, .7), M('ADD', .12, band)))
        air = mix(M('MULTIPLY', M('MULTIPLY', star, M('SMOOTHSTEP', .01, .2, dy)), 1.0, clamp=True), base, (1.5, 1.6, 1.9))
        air = mix(M('MULTIPLY', M('POWER', M('MAXIMUM', cosang, 0), 30), .45), air, (.34, .42, .6)); air = mix(M('MULTIPLY', M('POWER', M('MAXIMUM', cosang, 0), 900), .8, clamp=True), air, (.8, .85, 1))
        mare = node('ShaderNodeTexNoise', noise_dimensions='3D'); L.new(V(dx, dy, dz), mare.inputs['Vector']); mare.inputs['Scale'].default_value = 60; mare.inputs['Detail'].default_value = 3
        air = mix(M('SMOOTHSTEP', .99915, .99935, cosang), air, mix(M('SMOOTHSTEP', .42, .62, mare.outputs[0]), (1.0, .97, .86), (.78, .78, .74)))
    else:
        sky = node('ShaderNodeTexSky', sky_type='MULTIPLE_SCATTERING', sun_disc=False); sky.sun_elevation = math.radians(S['elev']); sky.sun_rotation = turn
        sky.air_density = S['air']; sky.aerosol_density = S['dust']; sky.ozone_density = 1; L.new(V(dx, M('MULTIPLY', dz, -1), M('MAXIMUM', up, .004)), sky.inputs[0]); air = scale(sky.outputs[0], S['gain'])
        if S.get('flat'):   # under full cloud the air's own colour hardly shows
            air = mix(S['flat'], air, tuple(c * (.55 + .2 * S['gain'] / .13) * .5 for c in S['white']))
    if clouds:
        den = M('ADD', up, .24); px = M('MULTIPLY', M('DIVIDE', dx, den), S['scale']); pz = M('MULTIPLY', M('DIVIDE', dz, den), S['scale'])
        def puff(ox, oz, sc_=1.0, seed=0.0):
            n = node('ShaderNodeTexNoise', noise_dimensions='3D'); L.new(V(M('ADD', px, ox), M('ADD', pz, oz), seed), n.inputs['Vector']); n.inputs['Scale'].default_value = 1.6 * sc_; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .56; return n.outputs[0]
        c = S['cloud']; lo = .62 - .34 * c; n0 = puff(0, 0); dens = M('SMOOTHSTEP', lo, lo + .2, n0); toward = puff(ax * .22, az * .22)   # thicker toward the sun means this part is in shade
        shade = M('SMOOTHSTEP', lo - .05, lo + .32, toward); wisps = M('SMOOTHSTEP', .5, .8, puff(3, 7, 2.6, 4.0))
        lit = tuple(min(1.6, v * (1.0 if S.get('night') else .98)) for v in S['white']); under = tuple(v * (1 - S['dark']) * .62 for v in S['white'])
        body = mix(M('MULTIPLY', shade, .85 if c < 1 else 1, clamp=True), lit, under)
        cover = M('MULTIPLY', M('MAXIMUM', dens, M('MULTIPLY', wisps, .25 * (1 - c))), M('SMOOTHSTEP', 0.02, .2, up), clamp=True)
        if c >= 1: cover = M('MAXIMUM', cover, M('MULTIPLY', M('SMOOTHSTEP', 0.0, .14, up), .93 if not S.get('veil') else .8))
        air = mix(M('MULTIPLY', cover, 1.0 if c < 1 else 1.0), air, body)
    if S.get('veil'): air = mix(M('MULTIPLY', M('SUBTRACT', 1, M('SMOOTHSTEP', 0.0, .5, up)), S['veil']), air, tuple(v * .92 for v in S['white']))
    em = node('ShaderNodeEmission'); o = node('ShaderNodeOutputMaterial'); L.new(air, em.inputs[0]); L.new(em.outputs[0], o.inputs[0])
    img = bpy.data.images.new('bake', w, h, float_buffer=True); t = N.new('ShaderNodeTexImage'); t.image = img; N.active = t
    plane.data.materials.clear(); plane.data.materials.append(m); bpy.ops.object.bake(type='EMIT')
    a = np.empty(w * h * 4, dtype=np.float32); img.pixels.foreach_get(a); bpy.data.images.remove(img); bpy.data.materials.remove(m); return a.reshape(h, w, 4)[:, :, :3]

for name, S in SKIES.items():
    if only and name not in only: continue
    turn = 0.0
    if not S.get('night'):   # find how the sky node must be turned for its sun to stand at the app's azimuth
        want = math.atan2(S['dir'][2], S['dir'][0])
        def azimuth(t):
            p = graph(S, t, 256, 128, clouds=False); row = p[70:100].sum(axis=(0, 2)); return (int(row.argmax()) + .5) / 256 * 2 * math.pi - math.pi
        a0 = azimuth(0.0); best = min([a0 - want, want - a0], key=lambda t: abs(math.remainder(azimuth(t) - want, 2 * math.pi))); turn = best
    p = graph(S, turn, W, H)
    p = 1 - np.exp(-p * 1.5) if not S.get('night') else np.clip(p, 0, 1)   # roll off the brightest air
    p = np.clip(p, 0, 1); rgba = np.dstack([p, np.ones(p.shape[:2], dtype=np.float32)])
    im = bpy.data.images.new(name, W, H); im.pixels.foreach_set(rgba.ravel()); sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88; sc.view_settings.view_transform = 'Standard'; im.save_render(f'{out}/sky-{name}.jpg', scene=sc)
    print('baked', name, 'turn', round(turn, 3), 'mean', p.mean(axis=(0, 1)).round(3))
