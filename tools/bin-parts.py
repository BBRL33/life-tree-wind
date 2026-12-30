"""Build Dodona's fixed-scale, ID-marked inventory from source.
Offline only. Python 3.13, numpy and manifold3d==4.0.0. Run from repo root.
Local Z zero is the face on the bed. Every port is measured at the shoulder.
"""
from math import cos, sin, radians, pi, sqrt
import json, struct, sys
from pathlib import Path
import numpy as np
import manifold3d as md

M = md.Manifold
TAU = 2*pi
OUT = Path("dist/parts")
OUT.mkdir(exist_ok=True)
POST, GAP, DEPTH = 4.55, .26, 5.2
def union(parts):
    return M.batch_boolean(parts, md.OpType.Add)
def ring(z,r,n=48,shift=0):
    return [((r(a) if callable(r) else r)*cos(a),(r(a) if callable(r) else r)*sin(a),z)
            for a in [TAU*i/n+shift for i in range(n)]]
def loft(rows):
    n=len(rows[0])
    faces=[]
    points=[p for row in rows for p in row]
    for j in range(len(rows)-1):
        for i in range(n):
            a=j*n+i
            b=j*n+(i+1)%n
            faces.extend([(a,b,b+n),(a,b+n,a+n)])
    for j,k in [(0,-1),(len(rows)-1,1)]:
        c=len(points)
        points.append(np.mean(rows[j],axis=0))
        for i in range(n):
            faces.append((c,j*n+i,j*n+(i+k)%n))
    return M(md.Mesh(np.array(points,np.float32),np.array(faces,np.uint32)))
def cyl(z,h,r,b=None,n=32):
    return M.cylinder(h,r,r if b is None else b,n).translate([0,0,z])
def ball(center,r,seg=12):
    return M.sphere(1,seg).scale(r).translate(center)
def polar(a,r,z=0):
    return (r*cos(radians(a)),r*sin(radians(a)),z)

# Dot-matrix engraving. Unite adjacent runs and overlap corners to avoid
# touching internal faces. A glyph cell is wider than a 0.4 mm nozzle.
glyphs={
 '0':'75557','1':'26227','2':'71747','3':'71717','4':'55711','5':'74717',
 '6':'74757','7':'71122','8':'75757','9':'75717','L':'44447','B':'65656',
 'T':'72222','S':'74717','P':'75744','V':'55552','J':'71156'}
def stamp(code,z):
    cells=[]
    for i,ch in enumerate(code):
        for j,row in enumerate(glyphs[ch]):
            for k in range(3):
                if int(row)&(4>>k):
                    cells.append(M.cube([.61,.68,.72],True).translate([(4*i+k-5)*.56,(2-j)*.63,z-.14]))
    return union(cells)
def peg(z):
    return loft([ring(z+d,r,12) for d,r in [(-.5,POST),(DEPTH-.8,POST),(DEPTH,POST-.54)]])
def socket():
    return loft([ring(z,POST+GAP+d,12) for z,d in [(-1,.7),(0,.48),(.65,0),(5.85,0)]])
def join(body,code,height,ports=(),lean=0):
    if code[0]!='L':
        body=body+peg(height).translate([lean,0,0])
        for x,y,z in ports:
            body=body+peg(z).translate([x,y,0])
    if code[0] not in 'VP':
        body=body-socket()
    return body-stamp(code,height+(0 if code[0]=='L' else DEPTH)).translate([lean,0,0])

# Different silhouettes, footprints and lip mouldings. Decks are solid
# planting surfaces, with a clear 46 mm diameter for a removable root flare.
vases=[
 ('Moon bowl','round',19,39,'cup'),('Orchid tray','oval',14,44,'rim'),('Lantern','hex',30,36,'foot'),
 ('Lotus basin','petal',17,40,'cup'),('Tea caddy','square',24,34,'waist'),
 ('Reed basket','flute',26,40,'rim'),('River stone','oval',22,41,'belly'),('Pagoda','oct',26,39,'step'),
 ('Temple well','square',17,37,'step'),('Acorn urn','round',33,33,'belly'),
 ('Conch','spiral',26,37,'waist'),('Daisy dish','gear',13,43,'rim'),('Kite','diamond',22,42,'foot'),
 ('Cloud cup','clover',27,36,'cup'),('Inkwell','hex',16,42,'belly'),
 ('Hearth','oblong',20,36,'rim'),('Rain barrel','oct',32,32,'band'),('Tidepool','wave',15,40,'belly'),
 ('Sun altar','round',27,39,'step'),('Peony','petal',34,35,'foot'),
 ('Bellflower','flute',35,34,'cup'),('Shell boat','oval',29,44,'waist'),('Salt box','square',28,30,'band'),
 ('Pinwheel','spiral',17,41,'rim'),('Crescent jar','clover',19,42,'band')]
plinths=[
 ('Slate','oblong',7,39,'slab'),('Rotunda','round',13,38,'step'),('Compass','oct',9,43,'bevel'),
 ('Cairn','wave',15,37,'step'),('Brick','square',11,36,'slab'),
 ('Coin','round',6,43,'double'),('Wind rose','gear',12,40,'bevel'),('Island','oval',8,44,'step'),
 ('Quartz','hex',16,37,'bevel'),('Eddy','spiral',11,40,'slab'),
 ('Lilypad','clover',7,40,'double'),('Gate','oblong',17,39,'waist'),('Thistle','petal',12,39,'step'),
 ('Sundial','flute',14,39,'waist'),('Tile','diamond',8,41,'slab'),
 ('Seal','square',17,35,'step'),('Shield','hex',8,42,'double'),('Milestone','oval',15,43,'bevel'),
 ('Dune','wave',8,43,'slab'),('Drum','round',19,35,'band'),
 ('Courtyard','oct',17,35,'waist'),('Cliff','spiral',17,40,'bevel'),('Clover table','clover',15,40,'waist'),
 ('Ripple','flute',7,42,'double'),('Keystone','diamond',16,43,'step')]
profiles={
 'slab':[(0,.95),(.17,1),(.79,1),(1,.94)],
 'double':[(0,.99),(.32,1),(.45,.91),(.67,.91),(.76,1),(1,1)],
 'bevel':[(0,1),(.25,1),(.85,.8),(1,.8)],
 'step':[(0,1),(.26,1),(.29,.91),(.59,.91),(.64,.82),(1,.82)],
 'cup':[(0,.56),(.1,.56),(.18,.65),(.4,.82),(.7,.96),(1,1)],
 'rim':[(0,.78),(.12,.78),(.76,.93),(.81,1),(1,1)],
 'foot':[(0,.72),(.14,.72),(.24,.58),(.37,.59),(.83,1),(1,1)],
 'belly':[(0,.7),(.17,.89),(.37,.98),(.6,1),(.9,.88),(.93,.92),(1,.92)],
 'waist':[(0,1),(.12,1),(.38,.79),(.61,.79),(.9,1),(1,1)],
 'band':[(0,.95),(.08,1),(.18,1),(.21,.94),(.77,.94),(.8,1),(.92,1),(1,.95)]}
def base(spec,vase):
    name,shape,h,r,profile=spec
    def footprint(a,t):
        c,s=abs(cos(a)),abs(sin(a))
        if shape in ['hex','oct','diamond']:
            k={'hex':6,'oct':8,'diamond':4}[shape]
            return cos(pi/k)/cos(a%(TAU/k)-pi/k)
        if shape in ['square','oblong']:
            return .92/(c**7+(s*(1.16 if shape=='oblong' else 1))**7)**(1/7)
        return {'round':1,'oval':1/sqrt(c*c+(s*1.32)**2),'wave':.91+.05*cos(3*a)+.036*sin(7*a),
                'flute':.94+.058*cos(24*a),'spiral':.91+.089*cos(9*a-3*t),'gear':.91+.087*cos(14*a),
                'clover':.91+.09*cos(4*a),'petal':.9+.095*sin(7*a)}[shape]
    profile=profiles[profile]
    rows=[ring(t*h,lambda a:r*f*footprint(a,t),144) for t,f in profile]
    if vase:
        def outer(a):return r*profile[-1][1]*footprint(a,1)
        rows.extend([ring(h+2,outer,144),ring(h+2,lambda a:outer(a)-2.25,144),
                     ring(h,lambda a:outer(a)-2.25,144)])
    return loft(rows),h,[]

# Trunks follow hand-defined centre lines. The straight end collars carry
# the full socket and the bark changes from ridged to braided to knotted.
trunks=[
 ('Sway',20,[(4,0)],'silk'),('Knee',24,[(-5,0),(-4,0)],'ridges'),
 ('Burl',18,[(0,0)],'burl'),('Twist',25,[(1,1)],'braid'),('Scallop',17,[(1,0)],'bell'),
 ('Two bends',32,[(5,0),(-5,0)],'silk'),('Crook',31,[(-7,0),(-7,3)],'bell'),
 ('Corkscrew',34,[(5,0),(0,5),(-5,0)],'braid'),('Pear',26,[(1,0)],'belly'),('Hammer',26,[(6,2)],'burl'),
 ('Climber',44,[(6,0),(6,-3),(1,-4)],'ridges'),('Elbow',40,[(-3,0),(-10,0),(-6,0)],'silk'),
 ('Bottleneck',34,[(0,0)],'bell'),('Scar',40,[(3,1),(-2,1)],'burl'),
 ('Serpent',46,[(-6,1),(-4,-1),(7,1)],'braid'),('Hourglass',28,[(0,0)],'waist'),
 ('Knuckle',31,[(3,1),(6,1)],'belly'),('Windbreak',48,[(-10,0),(-9,1),(-2,3)],'ridges'),
 ('Arch',54,[(7,0),(12,0),(7,0)],'silk'),('Rope',48,[(0,0)],'braid'),
 ('Zigzag',52,[(8,-2),(-5,2),(-3,-1)],'silk'),('Old oak',54,[(-4,0),(3,0),(4,0)],'burl'),
 ('Whorl',45,[(3,4),(-4,2),(-3,-5)],'belly'),('Flame',54,[(-8,0),(0,1),(6,1)],'bell'),
 ('Spindle',55,[(0,0)],'waist')]
def lean_for(spec):
    return [10,7,4,9,6,6,3,9,2,9,5,7,0,8,4,3,10,5,8,0,4,5,6,2,0][trunks.index(spec)]
def trunk(spec):
    name,h,spine,style=spec
    coords=np.array([(0,0)]+spine+[(0,0)])
    rows=[]
    for z in np.linspace(0,h,32):
        t=z/h
        t0=max(0,min(1,(z-6)/(h-8)))*(len(coords)-1)
        i=min(len(coords)-2,int(t0))
        u=t0-i
        A,B,C,D=coords[max(i-1,0)],coords[i],coords[i+1],coords[min(i+2,len(coords)-1)]
        x,y=.5*(2*B+(-A+C)*u+(2*A-5*B+4*C-D)*u*u+(-A+3*B-3*C+D)*u**3)
        x=x*.78+lean_for(spec)*t0/(len(coords)-1)
        def R(a):
            f=sin(pi*t)
            v=8.1-.55*t+.37*sin(7*a+3*t)+.22*cos(12*a-2*t)
            return v+{'bell':(1-t)**3*(4.1+1.4*cos(a*5+t*5)),
                       'ridges':.85*cos(8*a+t*1.3),'braid':1.15*cos(4*a+t*7.3),
                       'silk':.4*sin(4*a+t*4),'waist':1.75*cos(TAU*t),
                       'belly':f**2*4.4,'burl':5*(.5+.5*cos(a+1))**4*f**3+1.5*cos(3*a+5*t)*f}[style]
        rows.append([(u+x,v+y,w) for u,v,w in ring(z,R,56)])
    return loft(rows),h,[]
stumps=[
 ('Mangrove',6,28,'stilt'),('Twin ridge',2,17,'buttress'),('Star roots',5,14,'star'),
 ('Fluted oak',9,25,'pillar'),('Clawed',4,20,'hook'),('Tidal',7,16,'curl'),
 ('Octopus',8,23,'star'),('Three sisters',3,29,'buttress'),('Fountain',5,33,'pillar'),
 ('Spokes',12,13,'star'),('Cypress knees',5,19,'stilt'),('Undertow',4,26,'curl'),
 ('Conch root',9,28,'hook'),('Splayed fan',3,14,'star'),('Buttress',6,21,'buttress'),
 ('Stair root',4,34,'stilt'),('Woven',10,17,'curl'),('Anchor',2,26,'hook'),
 ('Strangler',6,30,'curl'),('Flare',12,32,'pillar'),('Heron',3,22,'stilt'),
 ('Rock grip',7,13,'hook'),('Bridge',2,34,'buttress'),('Coral',8,33,'stilt'),('Trumpet',4,14,'pillar')]
def stump(spec):
    name,n,h,style=spec
    rows=[]
    twist={'star':.12,'hook':-.76,'curl':1.48,'buttress':.02,'pillar':.32,'stilt':-.22}[style]
    for t in np.linspace(0,1,23):
        def R(a):
            lobe=(.5+.5*cos(n*(a+twist*t)))**(2.9 if style=='buttress' else 1.6)
            f={'star':(1-t)**4,'hook':(1-t)**2,'curl':(1-t)**2,
               'pillar':(1-t)**1.3,'buttress':1-t**.68,'stilt':(1-t)**2.4}[style]
            return 8.3-.6*t+f*(2.7+9.9*lobe)+.39*sin(9*a+2*t)
        rows.append(ring(t*h,R,120))
    body=loft(rows)
    if style=='stilt':
        body=union([body]+[M.batch_hull([ball(polar(q*360/n+5,18,2.1),[2.7,2.7,2.1]),
                                        ball(polar(q*360/n,6,h*.72),3.2)]) for q in range(n)])
    return body,h,[]

# Ends sit at different elevations. A fixed clear sector behind the bough
# leaves room for the next tier. Terminal leaf seats take the same post.
branches=[
 ('Reach','sweep',[(0,37,12)]),('Wishbone','fork',[(-34,38,12),(34,38,12)]),
 ('Hook','hook',[(23,39,14)]),('Windward','sweep',[(-44,38,10),(20,42,15)]),
 ('Candelabra','arch',[(-54,45,11),(0,43,15),(54,45,11)]),
 ('Diverge','split',[(-47,42,15),(46,40,10)]),('Lightning','zig',[(-9,47,10)]),
 ('Fan','split',[(-54,48,15),(3,39,10),(55,46,14)]),
 ('Elk','thorn',[(-31,47,11),(35,47,14)]),('Loop','loop',[(0,45,15)]),
 ('Crescent','hook',[(-40,48,11),(25,45,13)]),('Trident','fork',[(-43,55,14),(0,52,13),(43,55,14)]),
 ('Sling','arch',[(0,55,10)]),('Crosswind','zig',[(-46,40,14),(14,56,10)]),
 ('Stag','thorn',[(-50,51,11),(0,48,15),(50,54,12)]),('Stream','sweep',[(-8,62,12)]),
 ('Forked river','fork',[(-22,58,10),(22,61,15)]),('Reef','split',[(-54,42,14),(4,58,10),(56,49,15)]),
 ('Recurve','hook',[(0,65,14)]),('Sails','arch',[(-36,58,15),(27,63,11)]),
 ('Canopy','sweep',[(-46,60,13),(-2,63,10),(46,53,15)]),
 ('Thorn cane','thorn',[(7,63,12)]),('Harp','loop',[(-36,55,12),(36,58,14)]),
 ('Wing','split',[(-52,61,11),(48,63,15)]),('Crown','zig',[(-52,62,13),(0,65,15),(52,62,10)])]
def branch(spec):
    name,style,tips=spec
    h=16+(branches.index(spec)%4)*.85
    sway=branches.index(spec)%5-2
    core=loft([[(x+sway*sin(t*pi)**2,y,z) for x,y,z in
               ring(t*h,lambda a:7.85+.53*cos(6*a+2*t)+.3*sin(9*a-3*t)+sin(t*pi)*1.1,48)]
               for t in np.linspace(0,1,16)])
    pieces=[core]
    ports=[]
    for j,(a,r,z) in enumerate(tips):
        x,y,_=polar(a,r)
        ports.append((x,y,z))
        pieces.append(loft([ring(zz,rr,32) for zz,rr in [(z-7.8,2.1),(z-5.6,4.7),(z-2,6.05),(z,6.05)]]).translate([x,y,0]))
        for side in ([-1,1] if style=='loop' else [1]):
            def path(t):
                lateral={'sweep':5*sin(pi*t),'fork':-np.sign(a)*6*sin(pi*t)**2,
                         'arch':2*sin(TAU*t),'hook':9*sin(TAU*t)*sin(pi*t),
                         'zig':5*sin(3*pi*t),'loop':side*7*sin(pi*t),'split':0,
                         'thorn':3*sin(2*pi*t)}[style]
                height=7+(z-4-7)*t+(4.2 if style=='arch' else 1.6)*sin(pi*t)+1.35*sin(TAU*t+1.8*j)*sin(pi*t)
                return np.array([t*r,lateral,height])
            def limb(p,q,r1,r2):
                pieces.append(M.batch_hull([ball(p,r1),ball(q,r2)]).rotate([0,0,a]))
            samples=4 if style in ['split','zig'] else 9
            for k in range(samples):
                t=k/samples
                limb(path(t),path(t+1/samples),4.3-2.1*t,4.3-2.1*(t+1/samples))
            for k in range(4 if style=='thorn' else 2 if style in ['zig','split'] else 1):
                t=.32+.125*k
                p=path(t)
                q=p+[6,(-1)**(j+k)*min(7,r*.14),2.8]
                limb(p,q,2.35,1.25)
                limb(q,q+[3,-1,1.8],1.35,.85)
    # Prune raised spurs flush under the actual collar footprint, before
    # adding the peg. Preserve the full shoulder on the branch tip.
    body=union(pieces)
    for x,y,z in ports:
        body=body-cyl(z,10,9).translate([x,y,0])
        body=body-cyl(z+.6,10,17).translate([x,y,0])
    return body,h,ports

# (blade count, length, half width, pitch, sweep, silhouette).
leaves=[
 ('Willow',7,16,1.9,3,360,'spear'),('Maple',5,16,4.2,6,360,'lobed'),
 ('Ginkgo',4,15,5.8,4,290,'fan'),('Lotus',9,15,4.3,6,360,'round'),
 ('Bamboo',5,17,1.95,8,145,'spear'),('Sage',3,15,4.6,3,360,'round'),
 ('Oak',4,16,3.7,7,360,'scallop'),('Clover',3,14,6,3,360,'heart'),
 ('Palm',11,16,1.6,3,360,'spear'),('Pine',15,13,1.35,9,360,'spike'),
 ('Ivy',5,15,5,4,230,'heart'),('Yucca',6,13,2.7,9,360,'spike'),
 ('Fern',8,16,2.3,4,235,'scallop'),('Aster',12,16,2.25,3,360,'round'),
 ('Chestnut',7,17,2.9,5,240,'lobed'),('Birch',4,14,4,2,360,'diamond'),
 ('Cherry',5,14,4.9,4,360,'heart'),('Magnolia',6,14,4.7,9,360,'round'),
 ('Foxtail',9,13,1.35,9,170,'spike'),('Holly',6,16,4,3,360,'diamond'),
 ('Aloe',4,17,3.3,5,360,'spear'),('Sweetgum',7,16,3.4,4,360,'diamond'),
 ('Iris',3,16,2.8,8,150,'fan'),('Butterfly',2,15,6.3,5,230,'scallop'),
 ('Sea grape',5,13,4.1,3,360,'round')]
def foliage(spec):
    name,n,L,W,pitch,sweep,kind=spec
    h=14.5
    parts=[loft([ring(z,r,48) for z,r in [(0,6.45),(3,6.9),(5.5,7.1),(10.4,5.6),(h,4.15)]])]
    low_count=max(4,min(n,9))
    high_count=max(3,min(7,n-1))
    for j in range(n+low_count+high_count):
        low=n<=j<n+low_count
        high=j>=n+low_count
        if low:
            a=360*(j+.4)/low_count
        elif high:
            a=360*(j+.23)/high_count
        else:
            a=360*j/n if sweep==360 else sweep*(j/(n-1)-.5)
        length=(L-(j%2)*1.35)*(.85 if low else .66 if high else 1)
        rows=[]
        for t in np.linspace(.01,.994,18 if kind in ['scallop','lobed'] else 12):
            f=sin(t*pi)
            w=W*{'round':f**.52,'spear':f**.95,'scallop':f**.55*(1+.25*sin(7*pi*t)),
                 'heart':f**.55*(.55+t),'spike':(1-t)**.75,'fan':t**1.1,
                 'lobed':f**.48*(1+.35*sin(5*pi*t)),'diamond':(1-abs(2*t-1))**.78}[kind]
            w=max(.6,w*(.68 if high else .97 if low else 1))
            z=6.8+(j%2)*1.12+t*pitch+1.7*f
            if low:z=3.8+1.15*f+.8*sin(j)+t*(.6*cos(2*j)-.45)
            if high:z=10.5+t*(5.3+sin(j))+1.35*f
            x=3.9+(length-3.9)*t
            rows.append([(x,w*cos(b),z+(.68+.53*f)*sin(b)-.84*f*abs(cos(b))) for b in np.arange(12)*TAU/12])
        parts.append(loft(rows).rotate([0,0,a]))
    return union(parts),h,[]

# Write only the finished solid. A zero-based uint16 vertex table keeps the
# viewer small and shares the exact geometry with the printable STL files.
def output(code,name,solid,h,ports):
    if code[0] in 'LB':
        solid=solid.simplify(.008)
    mesh=solid.to_mesh()
    vertices=np.asarray(mesh.vert_properties[:,:3],'<f4')
    faces=np.asarray(mesh.tri_verts,'<u2')
    assert solid.status()==md.Error.NoError and len(vertices)<65536,code
    assert len(solid.decompose())==1 and solid.volume()>0,code
    assert abs(vertices[:,2].min())<1e-5,code
    assert len(np.unique(vertices,axis=0))==len(vertices),code
    p,q,r=vertices[faces].transpose((1,0,2))
    assert np.min(np.linalg.norm(np.cross(q-p,r-p),axis=1))>1e-9,code
    if code.startswith('L'):
        assert np.linalg.norm(vertices[:,:2],axis=1).max()<18 and vertices[:,2].max()<18.5
    (OUT/(code+'.bin')).write_bytes(struct.pack('<II',len(vertices),len(faces))+vertices.tobytes()+faces.tobytes())
    return dict(id=code,name=name,height=h,ports=ports,lo=vertices.min(axis=0).tolist(),
                bounds=np.ptp(vertices,axis=0).tolist(),volume=round(solid.volume()),area=round(solid.surface_area()))
def build():
    inventory=[]
    for prefix,table,maker in [('L',leaves,foliage),('B',branches,branch),('T',trunks,trunk),
                               ('S',stumps,stump),('V',vases,lambda x:base(x,True)),('P',plinths,lambda x:base(x,False))]:
        assert len(table)==25
        for i,spec in enumerate(table):
            code=prefix+str(i+1).zfill(2)
            body,h,ports=maker(spec)
            part=join(body,code,h,ports,lean_for(spec) if prefix=='T' else 0)
            item=output(code,spec[0],part,h,ports)
            if prefix=='T':item['lean']=lean_for(spec)
            inventory.append(item)
        print('Built',prefix,flush=True)
    # A small male and female pair with the production socket, seat and lead-in.
    for i in [1,2]:
        code='J0'+str(i)
        test=cyl(0,9,8)
        test=test+peg(9) if i==1 else test-socket()
        inventory.append(output(code,'Fit test',test-stamp(code,9+(DEPTH if i==1 else 0)),9,[]))
    (OUT/'inventory.json').write_text(json.dumps(inventory,separators=(',',':'))+'\n')
if __name__=='__main__':
    build()
