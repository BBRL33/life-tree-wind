# Height maps to tangent-space normal maps (wrapping at the edges), saved with the colour maps as JPEG for the app.
import bpy, sys, numpy as np
src, dst = sys.argv[sys.argv.index('--') + 1:][:2]
def load(p, cs):
    im = bpy.data.images.load(p); im.colorspace_settings.name = cs; w, h = im.size; a = np.empty(w * h * 4, dtype=np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4), w, h
def save(a, w, h, p, cs):
    im = bpy.data.images.new('o', w, h); im.colorspace_settings.name = cs; im.pixels.foreach_set(a.astype(np.float32).ravel()); sc = bpy.context.scene; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 90; sc.view_settings.view_transform = 'Standard'; im.save_render(p, scene=sc)
for kind, depth in [('furrow', 5.0), ('plate', 5.5), ('band', 1.6)]:
    hgt, w, h = load(f'{src}/{kind}-height.png', 'Non-Color'); z = hgt[:, :, 0]
    dx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) * depth; dy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) * depth * (w / h) / 2
    n = np.dstack([-dx, -dy, np.full_like(z, .12)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    out = np.dstack([n * .5 + .5, np.ones_like(z)]); save(out, w, h, f'{dst}/bark-{kind}-normal.jpg', 'Non-Color')
    col, _, _ = load(f'{src}/{kind}-colour.png', 'sRGB'); save(col, w, h, f'{dst}/bark-{kind}.jpg', 'sRGB'); print('wrote', kind)
