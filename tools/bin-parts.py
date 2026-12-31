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
 'T':'72222','S':'74717','P':'75744','V':'55552','J':'71156','R':'65655','C':'74447','G':'74557','F':'74744'}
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

# B limbs split along a shared curved stem. Preserve each number's name
# and tip count. Specify shoulder height, pitch, fork and leaf seats.
branches=[
 ('Reach','sweep',20,15,(16,-3,15),[(8,38,41,18)]),
 ('Wishbone','fork',22,12,(14,0,20),[(-38,39,34,34),(36,40,47,19)]),
 ('Hook','hook',19,10,(17,-4,14),[(29,38,32,37)]),
 ('Windward','sweep',21,14,(15,-5,17),[(-48,45,27,49),(20,47,44,27)]),
 ('Candelabra','arch',24,9,(13,0,19),[(-56,43,39,19),(1,45,56,14),(57,45,35,21)]),
 ('Diverge','split',19,16,(11,1,14),[(-52,43,47,22),(47,42,26,48)]),
 ('Lightning','zig',22,13,(19,7,22),[(-14,48,50,23)]),
 ('Fan','split',23,10,(14,3,18),[(-56,48,32,46),(2,43,48,20),(58,49,42,38)]),
 ('Elk','thorn',24,17,(19,1,21),[(-32,48,52,22),(32,49,40,33)]),
 ('Loop','loop',21,12,(13,0,14),[(-4,49,41,22)]),
 ('Crescent','hook',19,15,(17,2,16),[(-42,51,36,42),(27,46,51,17)]),
 ('Trident','fork',25,11,(20,0,21),[(-47,55,33,44),(0,54,56,16),(46,56,42,33)]),
 ('Sling','arch',21,16,(22,-2,27),[(6,55,34,51)]),
 ('Crosswind','zig',19,12,(16,-4,15),[(-46,46,42,19),(15,58,31,47)]),
 ('Stag','thorn',23,9,(16,0,22),[(-52,52,47,24),(-1,50,61,13),(52,55,39,36)]),
 ('Stream','sweep',20,14,(24,7,17),[(-10,63,39,40)]),
 ('Forked river','fork',23,17,(25,1,23),[(-24,58,38,43),(24,62,54,23)]),
 ('Reef','split',22,10,(14,-1,17),[(-59,47,42,33),(3,60,31,52),(56,51,55,18)]),
 ('Recurve','hook',24,14,(25,-7,18),[(7,65,63,15)]),
 ('Sails','arch',21,16,(18,-2,21),[(-36,59,56,27),(29,64,37,42)]),
 ('Canopy','sweep',19,12,(18,3,19),[(-48,60,34,48),(-1,65,44,36),(48,55,30,52)]),
 ('Thorn cane','thorn',25,11,(20,5,26),[(9,62,67,17)]),
 ('Harp','loop',23,15,(18,0,18),[(-33,56,35,46),(32,59,53,22)]),
 ('Wing','split',21,17,(12,2,16),[(-55,63,48,32),(46,66,38,42)]),
 ('Crown','zig',24,10,(17,0,20),[(-52,66,52,26),(2,72,64,19),(49,63,38,38)])]

def branch(spec,code):
    name,style,h,lean,fork,tips=spec
    k=branches.index(spec)
    end=(-4-k%4*.65,0,h,0,-lean)
    rows=[]
    for t in np.linspace(0,1,23):
        u=max(0,(t*h-6)/(h-6))
        b=-radians(lean)*u
        def bark(a):
            return 7.86+.48*sin(6*a+1.8*t)+.35*cos(9*a-4*t)+.25*cos(13*a+t)+.78*sin(pi*t)
        rows.append([(end[0]*u*u*(2-u)+x*cos(b),y+sin(k)*sin(pi*t)**2*1.6,z-x*sin(b))
                     for x,y,z in ring(t*h,bark,56)])
    solids=[loft(rows)]
    ports,paths=[],[]
    def limb(controls,r1,r2,steps=14):
        # A smooth tapered sweep with a transported cross-section gives
        # continuous grain right through each bend.
        A,B,C,D=controls
        rows=[]
        track=[]
        normal=np.array([0.,0.,1.])
        for t in np.linspace(0,1,steps+1):
            u=1-t
            p=A*u**3+3*B*u*u*t+3*C*u*t*t+D*t**3
            tangent=(B-A)*u*u+2*(C-B)*t*u+(D-C)*t*t
            tangent/=np.linalg.norm(tangent)
            normal-=tangent*np.dot(normal,tangent)
            normal/=np.linalg.norm(normal)
            side=np.cross(tangent,normal)
            r=r1*u+r2*t
            rows.append([p+x*normal+y*side for x,y,_ in
                         ring(0,lambda a:r*(1+.051*sin(5*a+3*t)+.029*cos(8*a-2*t)),24)])
            track.append(p)
        solids.append(loft(rows))
        return track
    root=np.array([1.,0.,9.1])
    fork=np.array(fork,dtype=float)
    start=limb([root,root+[5,0,.6],fork-[5,0,3.2],fork],6.15,4.6,8)
    solids.append(ball(fork,4.65,20))
    for j,(a,r,z,pitch) in enumerate(tips):
        port=(*polar(a,r,z),a,pitch)
        ports.append(port)
        axis=np.array(polar(a,sin(radians(pitch)),cos(radians(pitch))))
        # The high point of the collar is the seat, normal to the leaf axis.
        solids.append(orient(loft([ring(v,w,32) for v,w in
                     [(-10.4,2.45),(-6.6,3.53),(-3.2,4.6),(-1,5.95),(0,6.12)]]),port))
        tip=np.array(port[:3])-axis*8.3
        delta=tip-fork
        length=np.linalg.norm(delta)
        sign=-1 if a<0 else 1
        across=np.array(polar(a+90,sign))
        drift={'sweep':7,'fork':-4,'hook':-9,'arch':6,'split':3,'zig':-7,'thorn':4,'loop':7}[style]
        lift={'arch':5,'split':-2,'hook':-5,'zig':4,'sweep':-3}.get(style,1)
        outer=fork+.37*delta+across*min(.22*length,abs(drift))*np.sign(drift)+[0,0,lift]
        inner=tip-axis*min(.27*length,10.)
        if style=='zig':
            inner+=across*4
        track=limb([fork,outer,inner,tip],4.35,2.75)
        if style=='loop':
            # A second woody vein rejoins the first before the collar.
            alt=limb([fork,outer-14*across+[0,0,3],inner-7*across,tip],3.5,2.4)
            paths.append([list(np.round(p,2)) for p in alt[::2]])
        points=start[::2]+track[2::2]
        # Alternating tapered shoots follow the parent rather than jutting
        # sideways out of the hub.
        count=3 if style=='thorn' else 2 if length>37 else 1
        for m in range(count):
            p=track[4+m*2]
            side=across*(-1)**m
            q=p+axis*6+side*(6.3 if style=='thorn' else 4.5)+[0,0,2.8]
            limb([p,p+side*2+[0,0,2],q-axis*4,q],2.5,1.08,6)
            solids.append(ball(q,1.1))
            points.append(q)
        paths.append([list(np.round(p,2)) for p in points])
    body=union(solids)-socket()
    # A small recessed dot above the ID distinguishes the revised stock.
    mark=stamp(code,DEPTH)+cyl(DEPTH-.5,.7,.58).translate([0,2.64,0])
    for port in [end,*ports]:
        body=body-orient(cyl(0,12,9),port)
        body=body+orient(peg(0),port)
    return body-orient(mark,end),h,ports,end,paths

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

# Rising boughs. Central shoulders lean away from the fan. Every socket
# stays bed-down in the part file. A port is (x,y,z,yaw,pitch) in degrees,
# with yaw about local Z followed by pitch about the rotated Y axis.
# Each tip specifies its bearing, reach, elevation and inclination.
rises=[
 ('Snowdrop',18,12,[(-13,34,29,25)]),
 ('Quickstep',17,15,[(-42,33,19,38),(35,35,31,21)]),
 ('Twin flame',20,9,[(-36,38,38,24),(33,34,27,35)]),
 ('Wishing well',18,11,[(-47,40,29,33),(29,31,18,40)]),
 ('Fiddlehead',20,14,[(12,41,43,19)]),
 ('Night heron',21,16,[(-45,45,39,22),(16,40,24,32)]),
 ('Triptych',19,8,[(-58,46,24,42),(1,42,37,19),(59,41,28,37)]),
 ('Firefly',19,14,[(-26,52,31,31),(32,43,46,18)]),
 ('Parasol',17,10,[(-56,44,18,50),(-1,53,23,40),(54,47,18,45)]),
 ('Surge',20,12,[(-29,48,50,13),(41,50,30,27)]),
 ('Hawthorn',22,16,[(-55,48,38,33),(-2,55,51,18),(56,49,33,40)]),
 ('Canyon',19,9,[(-42,54,30,29),(19,61,43,23)]),
 ('Skylark',18,13,[(-51,56,43,16),(3,49,29,32),(54,53,48,16)]),
 ('Cloud ladder',22,12,[(-36,52,56,16),(33,60,37,26)]),
 ('West wind',18,14,[(-50,57,26,44),(-5,61,29,39),(43,57,37,33)]),
 ('Orchard',20,11,[(-49,55,49,23),(2,69,36,31),(51,55,30,43)]),
 ('Three peaks',22,15,[(-49,61,40,24),(0,64,58,15),(51,58,48,31)]),
 ('Swallowtail',18,9,[(-28,70,38,26),(21,67,50,18)]),
 ('Monsoon',19,13,[(-49,62,27,39),(-2,76,34,40),(42,69,24,50)]),
 ('Clifftop',21,10,[(-50,67,42,26),(0,73,56,21),(43,70,36,35)]),
 ('Stratus',19,14,[(-47,71,55,19),(1,78,47,32),(44,65,30,42)]),
 ('Two rivers',20,16,[(-22,82,45,24),(24,77,62,14)]),
 ('Sunbreak',22,10,[(-43,70,49,20),(1,84,64,20),(46,76,41,31)]),
 ('Longshore',18,12,[(-47,74,33,42),(-4,85,31,48),(42,71,25,52)]),
 ('Overlook',21,15,[(-41,81,37,34),(0,88,52,28),(44,73,61,16)])]

def orient(s,port):
    x,y,z,a,b=port
    return s.rotate((0,b,a)).translate((x,y,z))

def rising(spec,code):
    name,h,lean,tips=spec
    k=rises.index(spec)
    dx=-3.4-(k%4)*.75
    end=(dx,0,h,0,-lean)
    rows=[]
    # Keep a full socket wall through the first six millimetres.
    for t in np.linspace(0,1,19):
        u=max(0,(t*h-6)/(h-6))
        b=-radians(lean)*u
        x=dx*u*u*(2-u)
        rows.append([(x+p*cos(b),q+sin(pi*t)**2*sin(k)*1.4,z-p*sin(b))
          for p,q,z in ring(t*h,lambda a:7.8+.63*sin(pi*t)+.46*sin(5*a+2*t)+.32*cos(9*a-3*t)+.25*cos(13*a+3*t),48)])
    solids=[loft(rows)]
    ports=[]
    paths=[]
    for j,(a,r,z,pitch) in enumerate(tips):
        port=(*polar(a,r,z),a,pitch)
        ports.append(port)
        # The collar blends into the taper of the limb, below the shoulder.
        solids.append(orient(loft([ring(v,w,32) for v,w in
                      [(-10,2.25),(-6,3.9),(-2,5.6),(0,6.2)]]),port))
        b=radians(pitch)
        reach=r-8*cos(pi/2-b)
        lift=z-8*cos(b)
        def path(t):
            bend=(3.6+1.4*(k%3))*sin(pi*t)*sin(4*t+k+j)
            turn=-np.sign(a)*min(6,r*.12)*sin(pi*t)**2
            up=8+(lift-8)*t+(sin(k+j)*3-3)*sin(pi*t)+1.5*sin(TAU*t)
            return np.array([reach*t,bend+turn,up])
        def twig(p,q,w,v):
            solids.append(M.batch_hull([ball(p,w),ball(q,v)]).rotate([0,0,a]))
        spine=[]
        for i in range(11):
            t=i/10
            pt=path(t)
            x,y,u=pt
            c,s=cos(radians(a)),sin(radians(a))
            spine.append([round(float(v),2) for v in [x*c-y*s,x*s+y*c,u]])
            if i:twig(path(t-.1),pt,5.2-2.65*(t-.1),5.2-2.65*t)
        paths.append(spine)
        for side in [-1,1]:
            p=path(.43 if side==1 else .58)
            q=p+[reach*.17,side*6,4.3]
            twig(p,q,2.65,1.74)
            tip=q+[reach*.13,side*1.4,4.6]
            twig(q,tip,1.8,1.05)
            for x,y,u in (q,tip):
                spine.append([round(float(v),2) for v in [x*c-y*s,x*s+y*c,u]])
    body=union(solids)-socket()
    for port in [end,*ports]:
        body=body-orient(cyl(0,20,10),port)
        body=body+orient(peg(0),port)
    body=body-orient(stamp(code,DEPTH),end)
    return body,h,ports,end,paths

# Canopy sprays. Stagger the flushes and bend each blade along its midrib.
# The recessed centre carries the same readable mark as the smaller leaves.
crowns=[
 ('Rain willow',9,21,3,20,'lance'),('Red maple',7,21,6,23,'lobed'),
 ('Maidenhair',7,19,6,22,'fan'),('Dogwood',8,20,5,20,'heart'),
 ('Bamboo mist',10,20,2.8,27,'lance'),('Hornbeam',6,21,6.5,23,'oval'),
 ('White oak',8,20,5,24,'scallop'),('Catalpa',6,20,7,21,'heart'),
 ('Date palm',12,22,2.5,19,'lance'),('Silver spruce',14,18,2.5,28,'needle'),
 ('Poplar',8,20,6,26,'diamond'),('Cedar tuft',11,21,3,22,'needle'),
 ('Rowan',10,19,3.5,23,'scallop'),('Azalea',9,19,4,20,'fan'),
 ('Buckeye',8,22,4,26,'lobed'),('Aspen',7,18,5,24,'diamond'),
 ('Plum blossom',7,18,5,19,'heart'),('Evergreen magnolia',6,21,5.3,28,'oval'),
 ('Larch',13,16,2.8,24,'needle'),('Holly spray',7,21,5.4,20,'scallop'),
 ('Olive',8,20,3.7,25,'lance'),('Plane leaf',6,22,6,21,'lobed'),
 ('Golden fans',5,22,7,25,'fan'),('Fig',6,21,6.6,25,'lobed'),
 ('Crabapple',9,18,4.3,22,'oval')]
def canopy(spec,code):
    name,n,L,W,H,style=spec
    k=crowns.index(spec)
    h=H-5
    pieces=[loft([ring(z,r,40) for z,r in [(0,6.5),(3,6.95),(6.7,6.85),(h,4.1)]])]
    for layer in range(4):
        count=n-max(0,layer-1)
        for j in range(count):
            seed=1.73*j+layer*5.23+.75*k
            angle=360*(j+.4*layer)/count+9*sin(seed)
            R=L*[.92,1,.92,.65][layer]*(.92+.08*sin(seed*7))
            z0=[3.2,5.3,8,h-3][layer]
            z1=[3.95,.48*H,.79*H,H][layer]+sin(seed)*2.45
            rows=[]
            for t in np.linspace(.01,.995,13):
                f=sin(pi*t)
                width=W*(.94+.11*cos(seed))*[.92,1,.94,.81][layer]
                w=max(.64,width*{'oval':f**.56,'heart':f**.55*(.5+t),
                     'fan':t**.88,'lobed':f**.56*(1+.31*sin(5*pi*t)),
                     'scallop':f**.63*(1+.23*sin(7*pi*t)),'lance':f**.87,
                     'diamond':(1-abs(2*t-1))**.82,'needle':(1-t)**.6}[style])
                z=z0+(z1-z0)*t+f*(2.55+1.25*sin(seed))
                x=3.55+(R-3.55)*t
                rows.append([(x,w*cos(b)+sin(seed)*2.8*t*t,
                       z+(.72+.64*f)*sin(b)-f*abs(cos(b))+cos(seed)*f*cos(b))
                       for b in np.arange(10)*TAU/10])
            pieces.append(loft(rows).rotate([0,0,angle]))
    return union(pieces)-socket()-stamp(code,h),h

# Broad compound foliage. Two bent stems grow away from the socket and
# carry alternating individual blades, a terminal blade and a lower pair.
# Corresponds to the C family by species, with much more lateral reach.
# Name, stem pairs per side, span radius, blade width, lift, sweep, blade.
fronds=[
 ('Weeping willow',4,46,3.9,12,16,'lance'),('Sugar maple',3,43,8.7,15,7,'lobed'),
 ('Ginkgo grove',3,39,8.8,19,19,'fan'),('Silky dogwood',3,41,7.3,10,5,'heart'),
 ('River bamboo',4,47,4.6,24,15,'lance'),('Carpinus',3,44,7.7,15,25,'oval'),
 ('Bur oak',3,46,8.6,18,11,'scallop'),('Indian bean',2,39,10.3,15,10,'heart'),
 ('Coconut frond',5,50,3.4,10,6,'lance'),('Norway spruce',6,42,2.9,22,24,'needle'),
 ('Tulip poplar',3,41,8.3,24,13,'diamond'),('Atlas cedar',5,45,3.4,13,10,'needle'),
 ('Mountain ash',5,47,4.6,15,18,'scallop'),('Wild azalea',4,39,5.6,12,27,'fan'),
 ('Red buckeye',4,45,6.6,21,22,'lobed'),('Quaking aspen',3,38,6.7,16,8,'diamond'),
 ('Wild plum',3,40,7.2,13,22,'heart'),('Southern magnolia',2,44,9.4,25,17,'oval'),
 ('Alpine larch',5,38,3.1,21,18,'needle'),('Winter holly',4,43,6.1,12,7,'scallop'),
 ('Wild olive',4,42,4.8,19,25,'lance'),('Sycamore',3,47,8.2,18,15,'lobed'),
 ('Autumn gold',2,45,10,23,8,'fan'),('Fiddle leaf',2,43,9.8,16,22,'lobed'),
 ('Apple bower',4,38,6.2,13,14,'oval')]

def frond(spec,code):
    name,pairs,reach,width,lift,sweep,kind=spec
    k=fronds.index(spec)
    h=12.8
    pieces=[loft([ring(z,r,40) for z,r in [(0,6.45),(5,6.9),(7.1,6.6),(h,4.24)]])]
    def blade(pt,angle,length,w,rise,sway,seed):
        rows=[]
        for t in np.linspace(0,1,23):
            f=sin(pi*t)
            v={'oval':f**.59,'heart':f**.5*(1.21-.57*t),
               'fan':t**.82*(1-.48*t**12),'lobed':f**.55*(1+.34*sin(5*pi*t)),
               'scallop':f**.64*(1+.22*sin(7*pi*t)),'lance':f**.88,
               'diamond':(1-abs(2*t-1))**.67,'needle':(1-t)**.68}[kind]
            span=max(.82,w*v)
            z=rise*t+f*(2.8+1.2*sin(seed))
            row=[]
            for b in np.arange(16)*TAU/16:
                edge=cos(b)
                # Crown the rib, turn the edges down, twist the tip.
                fold=1.45*f*abs(edge)+.9*t*edge*cos(seed)
                thick=.78+.45*f+.48*(1-abs(edge))**5
                row.append((t*length,sway*t*t+span*edge,z-fold+thick*sin(b)))
            rows.append(row)
        pieces.append(loft(rows).rotate([0,0,angle]).translate(pt))
    for side in (-1,1):
        seed=k*1.94+side*1.73
        yaw=side*(90+sweep*.6+10*sin(seed))
        r=reach*(.94+.06*cos(seed))
        def axis(t):
            a=yaw+side*12*sin(pi*t+seed)
            return np.array(polar(a,t*r*.64,7.6+lift*(.87+.14*sin(seed))*t+3*sin(pi*t)))
        for i in range(7):
            pieces.append(M.batch_hull([ball(axis(j/7),2.6-1.03*j/7) for j in (i,i+1)]))
        for i in range(pairs*2):
            t=.18+.75*i/(pairs*2-1)
            sign=(-1)**i
            pt=axis(t)
            steer=yaw+sign*side*(74-34*t)+6*sin(i+seed)
            length=r*(.49-.09*t+.05*cos(i+seed))
            blade(pt,steer,length,width*(1.06-.26*t),
                  3.5+4*sin(seed+i*2.5),sign*2.8,seed+i)
        blade(axis(1),yaw+side*11,r*.43,width*.84,3+3*cos(seed),side*2.7,seed)
        # A shorter shoot climbs diagonally through the centre of the fan.
        # Three curved blades give the spray depth when seen edge-on.
        base=axis(.23)
        direction=(0 if side==1 else 180)+side*(19+9*sin(seed))
        bud=base+np.array(polar(direction,9,7.5))
        pieces.append(M.batch_hull([ball(base,2.2),ball(bud,1.68)]))
        for j in [-1,0,1]:
            blade(bud,direction+48*j,reach*(.4-.07*abs(j)),width*(.9-.1*abs(j)),
                  7+5*cos(j*2+seed),2.4*sin(seed+j),seed+2*j)
        # A lower pair fills the gap immediately above the wooden joint.
        blade(np.array([0.,0.,4.8]),(0 if side==1 else 180)+12*sin(seed),
              reach*.55,width*1.1,3.2+2.4*cos(seed),2*sin(seed),seed+.6)
    return union(pieces)-socket()-stamp(code,h),h

def spray_stock():
    assert len(fronds)==25
    for i,spec in enumerate(fronds):
        code='F'+str(i+1).zfill(2)
        body,h=frond(spec,code)
        part=output(code,spec[0],body,h,[])
        # Cover the actual blade surfaces in local coordinates. Store small
        # rounded clusters so the browser can check clearance before meshing.
        xyz=np.asarray(body.to_mesh().vert_properties[:,:3],dtype=float)
        _,index=np.unique(np.floor(xyz/10),axis=0,return_inverse=True)
        cover=[]
        for j in range(index.max()+1):
            pts=xyz[index.ravel()==j]
            center=np.round((pts.min(axis=0)+pts.max(axis=0))/2,1)
            radius=round(np.linalg.norm(pts-center,axis=1).max()+1.0,1)
            cover.append([*center,radius])
        yield dict(part,cover=cover)

# Tapered leaders. Offset the grain around knots and carry the bend into
# the joint, instead of bending back to vertical at the end of each piece.
# height, offset, sweep, side bow, exit pitch, number of ridges, knot azimuth
leaders=[
 ('Foothill',18,3,0,1,7,7,None),('Hollow bend',24,8,-1,2,15,6,165),
 ('Riverbank',24,7,1,-1,9,10,None),('Ridgeback',21,4,1,1,12,5,10),
 ('Zephyr',26,10,-2,1,14,7,None),('Oxbow',29,9,2,-1,9,5,210),
 ('Spring knot',30,2,2,1,6,9,65),('Herringbone',29,3,-1,-2,6,6,None),
 ('Wind flute',35,8,-2,3,15,10,None),('Copper twist',32,6,3,2,10,7,295),
 ('Long wave',40,12,1,-3,12,5,None),('Lightning scar',36,6,2,-3,6,12,300),
 ('Hillside',35,15,-1,1,16,7,84),('North face',39,3,2,2,5,10,15),
 ('Brocade',42,5,-3,1,11,6,None),('Rain shadow',42,13,2,-2,12,8,160),
 ('Climbing grain',46,6,-2,-3,6,9,None),('Sentinel',49,3,-1,1,5,12,220),
 ('Westerly',45,16,-2,2,17,5,None),('Stone pine',46,5,3,1,6,8,310),
 ('Driftwood',47,12,3,-4,8,6,60),('Upland',51,5,-2,3,7,11,None),
 ('Old growth',52,9,-3,-1,13,5,120),('Long vein',54,4,3,-3,4,7,None),
 ('Dawn redwood',55,2,-2,2,5,8,275)]
def leader(spec,code):
    name,h,dx,bow,sway,pitch,ridges,knot=spec
    k=leaders.index(spec)
    end=(dx,0,h,0,pitch)
    rows=[]
    pieces=[]
    def axis(t):
        u=max(0,(t*h-6)/(h-6))
        return np.array([dx*u*u*(2-u)+bow*sin(pi*u)**2,
                         sway*sin(pi*u)**2,t*h])
    for t in np.linspace(0,1,39):
        u=max(0,(t*h-6)/(h-6))
        b=radians(pitch)*u
        def bark(a):
            g=a+sin(4*t+k)*.22+(.5 if k%2 else -.5)*t
            f=sin(pi*t)
            d=1+.18*cos(3*a-4*t)
            return 7.9-.19*t+f*(.35+.35*cos(2*a+k))+.26*cos(11*a+3*t)+d*(.34+.47*f)*cos(ridges*g)+.22*cos(17*g)
        rows.append([axis(t)+[x*cos(b),y,-x*sin(b)] for x,y,z in ring(0,bark,88)])
    pieces.append(loft(rows))
    if knot is not None:
        pt=axis(.54)
        q=pt+polar(knot,8)
        bud=ball([0,0,0],[3.5,3.2,5.4],20).rotate([0,25,knot]).translate(q)
        scar=ball([0,0,0],[2.9,1.65,2.5],20).rotate([0,26,knot]).translate(q+polar(knot,3.8,.8))
        pieces.append(bud-scar)
    return union(pieces)-socket()+orient(peg(0)-stamp(code,DEPTH),end),h,end

def grow_stock(inventory):
    for i,spec in enumerate(leaders):
        code='G'+str(i+1).zfill(2)
        body,h,end=leader(spec,code)
        inventory.append(dict(output(code,spec[0],body,h,[]),out=end))
    print('Built G',flush=True)
    for i,spec in enumerate(rises):
        code='R'+str(i+1).zfill(2)
        body,h,ports,end,paths=rising(spec,code)
        inventory.append(dict(output(code,spec[0],body,h,ports),out=end,paths=paths))
    print('Built R',flush=True)
    for i,spec in enumerate(crowns):
        code='C'+str(i+1).zfill(2)
        body,h=canopy(spec,code)
        inventory.append(output(code,spec[0],body,h,[]))
    print('Built C',flush=True)

# Write only the finished solid. A zero-based uint16 vertex table keeps the
# viewer small and shares the exact geometry with the printable STL files.
def output(code,name,solid,h,ports):
    if code[0] in 'LBRCF':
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
def make_branch(spec,code):
    body,h,ports,end,paths=branch(spec,code)
    return dict(output(code,spec[0],body,h,ports),out=end,paths=paths,revision=2)

def build():
    inventory=[]
    for prefix,table,maker in [('L',leaves,foliage),('B',branches,branch),('T',trunks,trunk),
                               ('S',stumps,stump),('V',vases,lambda x:base(x,True)),('P',plinths,lambda x:base(x,False))]:
        assert len(table)==25
        for i,spec in enumerate(table):
            code=prefix+str(i+1).zfill(2)
            if prefix=='B':
                inventory.append(make_branch(spec,code))
                continue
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
    grow_stock(inventory)
    inventory.extend(spray_stock())
    (OUT/'inventory.json').write_text(json.dumps(inventory,separators=(',',':'))+'\n')
if __name__=='__main__':
    build()
