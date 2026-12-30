"""Optional solid interference audit. Run with the tools/bin-parts.py dependencies."""
from pathlib import Path
import json
import struct
import subprocess

import manifold3d as md
import numpy as np

root = Path(__file__).resolve().parents[1]
parts = root / "dist" / "parts"
# Use production placement including story selection and every indexed turn.
source = """
const P = require('./dist/part-bank'), M = require('./dist/model');
P.inventory().then(() => {
 for (const example of require('./dist/examples')) {
  const d = M.plant(example.plan);
  M.grow(d, example.entries, {node:null,port:0});
  for (const shape of ['bonsai','full']) {
   d.print.shape = shape;
   console.log(JSON.stringify([example.id,shape,P.recipe(d)]));
  }
 }
});
"""

def read_part(code):
    data = (parts / (code + '.bin')).read_bytes()
    n, m = struct.unpack_from('<II', data)
    points = np.frombuffer(data, '<f4', 3*n, 8).reshape(-1, 3).copy()
    faces = np.frombuffer(data, '<u2', 3*m, 8+12*n).reshape(-1, 3).astype('uint32')
    mesh = md.Manifold(md.Mesh(points, faces))
    assert mesh.status() == md.Error.NoError, code
    return mesh

def check_assembly(name, shape, slots, meshes):
    solids = []
    for slot in slots:
        code = slot['id']
        if code not in meshes:
            meshes[code] = read_part(code)
        rotation = np.array(slot['axes']).reshape(3, 3)
        transform = np.column_stack([rotation, [slot[k] for k in 'xyz']])
        body = meshes[code].transform(transform)
        box = body.bounding_box()
        for other, prior, bounds in solids:
            if any(box[j] > bounds[j+3] or bounds[j] > box[j+3] for j in range(3)):
                continue
            # A seated peg shares a contact face. Allow numerical residue in mm³.
            overlap = (body ^ prior).volume()
            assert overlap <= .005, (name, shape, slot['slot'], code, other, overlap)
        solids.append((slot['slot']+' '+code, body, box))

if __name__ == '__main__':
    records = subprocess.check_output(['node', '-e', source], cwd=root).splitlines()
    assert records
    cache = {}
    for record in records:
        check_assembly(*json.loads(record), cache)
    print(f'PASS solid fit for {len(records)} assemblies')
