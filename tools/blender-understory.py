"""Run Blender in background with --factory-startup --python tools/blender-understory.py.
Offline, seeded mesh library for Life Tree. Values are stored in stage units (Y up).
Normals are computed by Blender before quantization. No external asset dependencies.
"""
import bpy
import bmesh
from mathutils import Vector as V, noise
from random import Random
from math import cos, sin, pi, tau
from pathlib import Path
import json

out = Path(__file__).resolve().parents[1] / 'dist' / 'vendor' / 'habitat'
out.mkdir(parents=True, exist_ok=True)
up = V((0, 1, 0))
root = V((0, 0, 0))

def ray(angle):
    return V((sin(angle), 0, cos(angle)))

def vertex(p, color, value=1):
    coords.append(p)
    colors.append(tuple(min(255, max(0, round(v * value))) for v in color))
    return len(coords)-1

def tube(points, radii, color, sides=5, bark=False):
    forward = (points[-1] - points[0]).normalized()
    side = forward.orthogonal().normalized()
    axis = side.cross(forward)
    grooves = [rand(.77,1.14) for _ in range(sides)]
    n = len(coords)
    for j, (pt, radius) in enumerate(zip(points, radii)):
        for i in range(sides):
            a = tau*i/sides
            v = grooves[i] if bark else 1
            p = pt+(side*cos(a)+axis*sin(a))*v*radius
            c = vertex(p, color, (.78+rand(0,.2))*v)
            k = n+j*sides+(i+1)%sides
            if j:
                faces.append((c-sides,c,k,k-sides))
    faces.append(tuple(range(n,n+sides)))
    faces.append(tuple(reversed(range(len(coords)-sides,len(coords)))))

def blade(base, end, width, color, n=4, droop=.14):
    direction = end-base
    lateral = direction.cross(up).normalized()
    first = vertex(base, color, .56)
    for j in range(1,n):
        t = j/n
        center = base+direction*t+up*(sin(pi*t)*direction.length*droop)
        r = width*sin(pi*t)**.78
        row = [vertex(center+lateral*i*r-up*(abs(i)*.35*r), color, (.67+rand(0,.2)+.29*t) if i else 1.08) for i in (-1,0,1)]
        if j == 1:
            faces.extend([(first,row[0],row[1]),(first,row[1],row[2])])
        else:
            for k in range(2):
                faces.append((prev[k],row[k],row[k+1],prev[k+1]))
        prev = row
    last = vertex(end,color,1.12)
    faces.extend([(prev[0],last,prev[1]),(prev[1],last,prev[2])])

def fern(detail):
    for i in range(8 if detail else 5):
        angle = 2.4*i
        v, s = ray(angle), ray(angle+pi/2)
        size = rand(.6,1.2)
        count = 12 if detail else 6
        def stem(t):
            return v*(t**1.24*size*.7)+up*(size*(.96*t-.67*t*t)-.021)
        points = [stem(j/count) for j in range(count+1)]
        tube(points,[.009*(1-.91*j/count) for j in range(count+1)],(110,131,49),4)
        for j in range(2,count):
            t = j/count
            for sign in [-1,1]:
                length=.155*size*sin(t*pi)**.77
                start=stem(t)
                tip=start+s*(sign*length)+v*(.74*length)+up*(length*rand(-.29,.45))
                blade(start,tip,.026 if detail else .049,(83,135,47),3 if detail else 2,.125)
        blade(stem(.88),stem(1.04),.023,(101,142,57),3)

def reeds(detail):
    for j in range(21 if detail else 9):
        v=ray(j*2.4)
        p=v*rand(.02,.155)-up*.03
        q=p+v*rand(.09,.43)+up*rand(.17,.72)
        blade(p,q,rand(.012,.026),(116,136,61),6 if detail else 3,.24)
        if j%5==1:
            a=p+v*.095+up*rand(.66,.95)
            tube([p,a],[.008,.003],(123,125,69),4)
            tube([a,a+up*.07,a+v*.042+up*.17],[.012,.022,.003],(141,92,52),6)

def flower(detail):
    for j in range(6 if detail else 3):
        d=ray(2.4*j)
        p=d*rand(.02,.15)-up*.02
        q=p+d*.09+up*rand(.18,.49)
        tube([p,q],[.007,.002],(91,126,52),4)
        for k in range(3):
            a=p.lerp(q,k*.23+.1)
            blade(a,a+ray(k*2.4+j)*.125+up*.036,.032,(78,124,55),3)
        for k in range(7 if detail else 5):
            blade(q,q+ray(k*tau/(7 if detail else 5))*.056+up*rand(.01,.032),.022,(242,230,193),3)
        tube([q,q+up*.023],[.02,.013],(237,169,64),7)

def litter(detail):
    for i in range(12 if detail else 7):
        a=2.4*i
        p=ray(a)*rand(.01,.3)+up*rand(.006,.023)
        blade(p,p+ray(2.73*a)*rand(.12,.37)+up*.012,rand(.018,.048),(149,106,55),4,.056)
    tube([ray(.1)*-.3,up*.032,ray(.34)*.3],[.013,.016,.004],(89,55,30),5)

def shoot(detail):
    pts=[up*(j*.085-.026)+ray(.6)*(.002*j*j) for j in range(8)]
    tube(pts,[.093,.095,.088,.083,.069,.049,.032,.003],(125,143,61),11)
    for j in range(6):
        for k in range(3):
            d=ray(j*2.4+k*2.094)
            p=pts[j]+d*(.082-j*.007)
            blade(p,p+d*rand(.046,.105)+up*rand(.11,.23),.08-.008*j,(155,125,68),5 if detail else 3)

def fallen(detail, bamboo):
    axis=ray(1.43)
    pts=[axis*(i*.26-1.04)+up*(.094+.034*sin(i*.83)) for i in range(9)]
    tube(pts,[.074 if bamboo else (.154-.004*j) for j in range(9)],(127,118,63) if bamboo else (88,56,38),18 if detail else 10,not bamboo)
    if bamboo:
        for p in pts[1:-1]:
            tube([p,p+axis*.025],[.083,.081],(89,86,39),12)
    else:
        for i in [2,5,7]:
            v=ray(i*1.52)+up
            tube([pts[i],pts[i]+v*.16,pts[i]+v*.24],[.062,.043,.024],(92,63,28),7,True)
        for i in range(23 if detail else 8):
            p=pts[i%8]+axis*rand(0,.23)+up*.105
            blade(p,p+ray(i)*.17+up*rand(.016,.073),.077,(86,107,44),3)
    p=pts[-1]
    for i in range(11):
        off=V((0,cos(i),sin(i)))*(.063 if bamboo else .095)
        tube([p+off,p+off+axis*rand(.01,.15)],[.021,.003],(173,130,69),4)

def rock(detail,variant):
    bm=bmesh.new()
    bmesh.ops.create_icosphere(bm,subdivisions=4 if detail else 3,radius=1.)
    for v in bm.verts:
        x,y,z=v.co
        broad=noise.fractal(v.co*1.52+V((variant,3,7)),.87,2.2,4)
        seam=sin(11*y+1.3*x+.46*broad)
        scale=1+.16*broad+.031*seam
        # Clip at opposing beds instead of cutting every crown horizontally.
        # The medium-frequency relief continues over each fracture face.
        h=y*scale+.029*seam
        if variant==6:
            h=min(h,.56+.29*x-.13*z,.74-.44*x+.09*z)
            v.co=V((x*scale-.18*y,(h+.093*broad)*.66,z*scale*.68+.08*x))
        else:
            h=min(h,.86-.22*x+.24*z,.95+.35*x-.13*z)
            v.co=V((x*scale-.085*y,(h+.065*broad)*.87,z*scale*.86))
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    for v in bm.verts:
        m=noise.fractal(v.co*3.7,.93,2.,3)
        vertex(v.co.copy(),(109,132,66) if v.normal.y>.38 and m>.11 else (157,148,131),.91+.15*m)
    for f in bm.faces:
        faces.append(tuple(v.index for v in f.verts))
    bm.free()

def bake(gen, detail):
    global coords,colors,faces,rand
    rand=Random(183).uniform
    coords,colors,faces=[],[],[]
    gen(detail)
    mesh=bpy.data.meshes.new('Understory')
    mesh.from_pydata(coords,[],faces)
    mesh.validate()
    mesh.update()
    mesh.calc_loop_triangles()
    rows=[]
    for i,v in enumerate(mesh.vertices):
        rows.extend([round(x*10000) for x in v.co])
        rows.extend([round(n*127) for n in v.normal])
        rows.extend(colors[i])
    tris=[i for f in mesh.loop_triangles for i in f.vertices]
    bpy.data.meshes.remove(mesh)
    return [rows,tris]

for name,gen in {'fern':fern,'reeds':reeds,'bloom':flower,'litter':litter,'shoot':shoot,
                 'log':lambda d:fallen(d,False),'cane':lambda d:fallen(d,True),
                 'granite':lambda d:rock(d,1),'slate':lambda d:rock(d,6)}.items():
    data=[bake(gen,False),bake(gen,True)]
    (out/(name+'.json')).write_text(json.dumps(data,separators=(',',':'))+'\n')
    print(name, len(data[1][1])//3, 'triangles')
