# Bakes the courtyard's masonry for Life Tree: grey brick (青砖) for walls and square paving bricks (方砖) for the yard, each as a tileable colour map and normal map.
# The brick tile is 2 m square (8 bricks by 32 courses); the paving tile is 3.2 m square (8 by 8 bricks, every other row shifted half a brick), to match the ground's tiling.
import bpy, sys, numpy as np
out = sys.argv[sys.argv.index('--') + 1]; S = 1024; sc = bpy.context.scene; sc.view_settings.view_transform = 'Standard'; rng = np.random.default_rng(11)
def save(a, p, cs, q=90):
    h, w = a.shape[:2]; im = bpy.data.images.new('o', w, h); im.colorspace_settings.name = cs; im.pixels.foreach_set(np.dstack([a, np.ones((h, w), dtype=np.float32)]).astype(np.float32).ravel())
    sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = q; im.save_render(p, scene=sc); bpy.data.images.remove(im)
def normal(z, depth):
    dx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) * depth; dy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) * depth; n = np.dstack([-dx, -dy, np.full_like(z, .1)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return n * .5 + .5
def noise(beta, seed):  # tileable noise in 0..1; a larger beta is smoother
    r = np.random.default_rng(seed); f = np.fft.fftfreq(S)[:, None] ** 2 + np.fft.fftfreq(S)[None, :] ** 2; f[0, 0] = 1; a = np.fft.ifft2(np.fft.fft2(r.standard_normal((S, S))) / f ** (beta / 2)).real; a -= a.min(); return (a / a.max()).astype(np.float32)
yy, xx = np.mgrid[0:S, 0:S]
def bricks(nx, ny, joint, bevel, shift):
    bw, bh = S / nx, S / ny; row = (yy // bh).astype(int); x = (xx + (row % 2) * shift * bw) % S; col = (x // bw).astype(int); fx = x % bw; fy = yy % bh
    edge = np.minimum(np.minimum(fx, bw - fx), np.minimum(fy, bh - fy)); face = np.clip((edge - joint) / bevel, 0, 1); tone = rng.random((ny, nx)).astype(np.float32)[row % ny, col % nx]; return face.astype(np.float32), tone
fine, coarse, stain = noise(1.2, 1), noise(2.6, 2), noise(3.2, 3)
# Grey brick: blue-grey faces that differ a little from brick to brick, pale lime joints, rain stains running down.
face, tone = bricks(8, 32, 2.2, 3.0, .5); streak = np.repeat(noise(2.2, 4)[:1, :], S, 0) * .5 + stain * .5
v = (.47 + .16 * (tone - .5) + .1 * (fine - .5) + .08 * (coarse - .5)) * (1 - .14 * np.clip(streak * 2 - .9, 0, 1)); mortar = .66 + .1 * (fine - .5)
c = face * v + (1 - face) * mortar; rgb = np.dstack([c * .95, c * .99, c * 1.0]); rgb = rgb * face[..., None] + np.dstack([mortar, mortar * .985, mortar * .95]) * (1 - face[..., None])
save(np.clip(rgb, 0, 1), f'{out}/brick.jpg', 'sRGB'); save(normal(face * .7 + fine * .22 * face + coarse * .08, 2.6), f'{out}/brick-normal.jpg', 'Non-Color')
# Paving: pale worn squares (the stage tints them), darker in the joints, moss where the damp gathers.
face, tone = bricks(8, 8, 2.0, 5.0, .5); worn = .84 + .2 * (tone - .5) + .1 * (fine - .5) + .1 * (coarse - .5); joint = .5 + .1 * fine; c = face * worn + (1 - face) * joint
moss = np.clip((stain + .35 * coarse - .76) * 5, 0, 1) * (1 - .92 * face) + np.clip((stain - .86) * 6, 0, 1) * .14
rgb = np.dstack([c, c * .995, c * .97]) * (1 - moss[..., None]) + np.dstack([.4 + 0 * c, .45 + 0 * c, .3 + 0 * c]) * moss[..., None]
save(np.clip(rgb, 0, 1), f'{out}/paving.jpg', 'sRGB'); save(normal(face * .55 + fine * .2 * face + coarse * .25, 2.2), f'{out}/paving-normal.jpg', 'Non-Color')
print('courtyard baked')
