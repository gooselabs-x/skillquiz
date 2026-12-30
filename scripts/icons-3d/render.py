"""SkillQuiz · 16 editable miniatures. Run with Blender 4.3's bpy, numpy, scipy, scikit-image."""
import sys, math, argparse
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes

parser=argparse.ArgumentParser()
parser.add_argument('--out',type=Path,default=Path('.cache/3d'))
parser.add_argument('--size',type=int,default=1024)
parser.add_argument('--samples',type=int,default=20)
parser.add_argument('--only',nargs='*')
parser.add_argument('--blend',action='store_true')
parser.add_argument('--palette',default='white',choices=['white','soft','ink','dark','sky'])
parser.add_argument('--compare',action='store_true')
parser.add_argument('--models-only',action='store_true')
args=parser.parse_args(sys.argv[1:])
out=args.out.resolve()
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='SkillQuiz • Studio'
sc.render.engine='CYCLES'
sc.cycles.samples=args.samples
sc.cycles.use_denoising=True
sc.cycles.max_bounces=4
sc.cycles.transparent_max_bounces=12
sc.render.resolution_x=sc.render.resolution_y=args.size
sc.render.resolution_percentage=100
sc.render.film_transparent=True
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='Standard'
sc.world=bpy.data.worlds.new('Cool studio')
sc.world.use_nodes=True
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.69,.78,.96,1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value=.33
sc.view_settings.exposure=.42
sc.render.use_persistent_data=True
sc.view_settings.view_transform="Khronos PBR Neutral"
def obj(name,data,col=None):
    o=bpy.data.objects.new(name,data)
    (col or sc.collection).objects.link(o)
    return o
def light(name,xyz,size,height,w,color):
    d=bpy.data.lights.new(name,'AREA')
    o=obj(name,d)
    o.location=xyz
    o.rotation_euler=Vector(xyz).to_track_quat('Z','Y').to_euler()
    d.shape='RECTANGLE'
    d.size=size
    d.size_y=height
    d.energy=w
    d.color=color
light('Key · silk',(-2.2,3.8,4.0),4,2.1,205,(1,.97,.92))
light('Fill · sky',(3,1.1,2.7),1.1,4,74,(.76,.86,1))
light('Rim · cool',(-2,-3,-1.4),3,.8,122,(.80,.91,1))
light('Strip',(-3.3,1,1.4),.65,3,46,(1,1,1))
cam=obj('Packshot',bpy.data.cameras.new('Orthographic'))
cam.data.type='ORTHO'
cam.location=(0,0,6)
cam.data.ortho_scale=2.09
sc.camera=cam

def mat(name,rgb,rough=.235):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=m.diffuse_color
    p.inputs['Roughness'].default_value=rough
    p.inputs['Coat Weight'].default_value=.5
    p.inputs['Coat Roughness'].default_value=.16
    return m
white=mat('Porcelain',(.72,.74,.78))
accent=mat('Accent',(.72,.74,.78))
detail=mat('Detail',(.009,.009,.012),.38)
PALETTES={
    'white': ((.76,.77,.79),(.76,.77,.79),(.009,.009,.012),1,.235),
    'soft': ((.78,.79,.80),(.52,.56,.63),(.06,.075,.09),0,.30),
    'ink': ((.80,.81,.82),(.032,.036,.048),(.012,.012,.014),.86,.22),
    'dark': ((.035,.04,.055),(.82,.83,.85),(.82,.83,.85),.56,.31),
    'sky': ((.78,.79,.81),(.16,.60,1.),(.012,.012,.014),1,.24),
}

# Only the rear faces of the inflated shell are inked. Shells do not cast shadows.
edge=detail.copy()
edge.name='Ink · inverted hull'
nt=edge.node_tree
nodes=nt.nodes
mix=nodes.new('ShaderNodeMixShader')
em=nodes.new('ShaderNodeEmission')
em.inputs[0].default_value=(.005,.005,.006,1)
nt.links.new(nodes.new('ShaderNodeNewGeometry').outputs['Backfacing'],mix.inputs[0])
nt.links.new(nodes.new('ShaderNodeBsdfTransparent').outputs[0],mix.inputs[1])
nt.links.new(em.outputs[0],mix.inputs[2])
nt.links.new(mix.outputs[0],nodes['Material Output'].inputs[0])
def body(name,v,f,color,stroke=2.15):
    mesh=bpy.data.meshes.new(name)
    coords=(v-np.array([50,50,0]))*[.02,-.02,.02]
    mesh.from_pydata(coords.tolist(),[],f.tolist())
    mesh.update()
    if sum(p.normal.dot(p.center) * p.area for p in mesh.polygons)<0:
        mesh.flip_normals()
        mesh.update()
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
    o=obj(name,mesh,group)
    mesh.materials.append(color)
    o.parent=root
    if stroke:
        shell=obj(name+' · outline',mesh,group)
        shell.parent=o
        shell.location.z=.074 if name in {'Typing','Thread','Folds','Dial','Check','Inset','Face','Star','Bullseye','Spot','Pin','Flag','Collar'} else .045
        shell.material_slots[0].link='OBJECT'
        shell.material_slots[0].material=edge
        shell.visible_shadow=shell.visible_glossy=shell.visible_diffuse=shell.visible_transmission=False
        soft=shell.modifiers.new('Soften bevels','SMOOTH')
        soft.iterations=6
        soft.factor=.78
        disp=shell.modifiers.new('Contour','DISPLACE')
        disp.direction='NORMAL'
        disp.strength=stroke*.02
        shell['width']=disp.strength
        disp.mid_level=0
        soft=shell.modifiers.new('Silhouette','SMOOTH')
        soft.iterations=4
        soft.factor=.85
        shell.hide_set(True)
    return o

# Implicit solids with variable thickness. Coordinates in hundredths of the camera frame.
def sculpt(name,material,bounds,func,stroke=2.15,step=.74,smooth=.65):
    a,b,c,d,e,f=bounds
    x,y,z=np.ogrid[a:b:step,c:d:step,e:f:step]
    field=func(x.astype('f'),y.astype('f'),z.astype('f'))
    if smooth:field=gaussian_filter(field,smooth/step)
    if any((field.take(i,axis=j)<0).any() for j in range(3) for i in [0,-1]):
        raise ValueError('Surface outside bounds: '+name)
    verts,faces,_,_=marching_cubes(field,level=0,spacing=(step,)*3,allow_degenerate=False)
    return body(name,verts+[a,c,e],faces,material,stroke)

def union(a,b,k=2):
    if k==0:return np.minimum(a,b)
    return np.minimum(a,b)-np.maximum(k-np.abs(a-b),0)**2/(4*k)
def ball(x,y,z,c,r):
    return (np.sqrt(((x-c[0])/r[0])**2+((y-c[1])/r[1])**2+((z-c[2])/r[2])**2)-1)*min(r)
def capsule(x,y,z,p,q):
    u,v,w=[q[i]-p[i] for i in range(3)]
    x,y,z=x-p[0],y-p[1],z-p[2]
    h=np.clip((x*u+y*v+z*w)/(u*u+v*v+w*w),0.,1.)
    return np.sqrt((x-h*u)**2+(y-h*v)**2+(z-h*w)**2)-p[3]-(q[3]-p[3])*h
def tube(x,y,z,pts,k=1.5):
    h=capsule(x,y,z,pts[0],pts[1])
    for p,q in zip(pts[1:],pts[2:]):
        h=union(h,capsule(x,y,z,p,q),k)
    return h
def curve(a,b,c,d,n=10):
    return [(1-t)**3*np.array(a)+3*t*(1-t)**2*np.array(b)+3*t*t*(1-t)*np.array(c)+t**3*np.array(d) for t in np.linspace(0,1,n+1)]
def line(name,mat,pts,stroke=2.15,k=1.5,step=.73,smooth=.55):
    arr=np.array(pts)
    pad=arr[:,3,None]+3+k
    bounds=np.stack(((arr[:,:3]-pad).min(axis=0),(arr[:,:3]+pad).max(axis=0)),axis=-1).flatten()
    return sculpt(name,mat,bounds,lambda x,y,z:tube(x,y,z,pts,k),stroke,step,smooth)
def spark(x,y,r=8,z=2):
    # Four equal arms. The tiny star stays in the camera plane in all themes.
    def field(a,b,c):
        u,v,w=a-x,b-y,c-z
        t=r*.108
        return union(capsule(u,v,w,(0,-r*.87,0,t),(0,r*.87,0,t)),
                     capsule(u,v,w,(-r*.87,0,0,t),(r*.87,0,0,t)),r*.92)
    m=r+3
    sculpt('Spark',accent,(x-m,x+m,y-m,y+m,z-m,z+m),field,1.82,.31,.4)


def solid(name,color,center,size,fn,stroke=2.1,step=.8,smooth=.65):
    bounds=[v for c,r in zip(center,size) for v in (c-r-3,c+r+3)]
    def f(x,y,z):
        return fn(x-center[0],y-center[1],z-center[2])
    return sculpt(name,color,bounds,f,stroke,step,smooth)


def oval(name,color,center,r,stroke=1.9):
    return solid(name,color,center,r,lambda x,y,z:ball(x,y,z,(0,0,0),r),stroke,.57,.3)


def roundbox(x,y,z,w,h,d,r):
    a=abs(x)-w+r
    b=abs(y)-h+r
    c=abs(z)-d+r
    return (np.sqrt(np.maximum(a,0)**2+np.maximum(b,0)**2+np.maximum(c,0)**2)
            +np.minimum(0,np.maximum(a,np.maximum(b,c)))-r)


def box(name,color,center,r,bevel,stroke=2.1):
    return solid(name,color,center,r,lambda x,y,z:roundbox(x,y,z,*r,bevel),stroke,.68,.72)


def coin(name,color,center,r,h,bev,stroke=1.95):
    return solid(name,color,center,(r,r,h),lambda x,y,z:roundbox(np.hypot(x,y),y*0,z,r,2*r,h,bev),stroke)


def ring(name,color,center,r,t,stroke=1.8):
    return solid(name,color,center,(r+t,r+t,t),lambda x,y,z:np.hypot(np.hypot(x,y)-r,z)-t,stroke)


def relief(name,mat,path,z,depth,bevel,corner,stroke=2.05):
    """Signed distance to a closed profile, rounded in XY and bevelled in depth."""
    xy=np.array(path,dtype='f')
    lo=xy.min(axis=0)-4
    hi=xy.max(axis=0)+4
    def shape(x,y,w):
        d2=np.full((x.size,y.size,1),np.inf,dtype='f')
        inside=np.zeros_like(d2,dtype=bool)
        for (u,v),(s,t) in zip(xy,np.roll(xy,-1,axis=0)):
            dx,dy=s-u,t-v
            if dx==0 and dy==0:continue
            h=np.clip(((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy),0.,1.)
            d2=np.minimum(d2,(x-u-h*dx)**2+(y-v-h*dy)**2)
            if dy!=0:
                inside^=((y>v)!=(y>t)) & (x < (y-v)*dx/dy+u)
        signed=np.where(inside,-1,1)*np.sqrt(d2)
        a=gaussian_filter(signed,(corner/.56,corner/.56,0))+bevel
        b=np.abs(w-z)-depth+bevel
        return np.hypot(np.maximum(a,0),np.maximum(b,0))+np.minimum(np.maximum(a,b),0)-bevel
    sculpt(name,mat,(lo[0],hi[0],lo[1],hi[1],z-depth-3,z+depth+3),shape,stroke,.56,.54)


def bolt():
    relief('Lightning',white,[(53,4),(77,4),(57,39),(96,39),(39,96),(24,96),(43,61),(4,61)],0,11,9,3.2)
    spark(16,19,7.7)


def growth():
    # The Bezier tangent and the arrowhead share a bisector, 65 degrees above horizontal.
    theta=math.radians(65)
    a,b=71,19
    shaft=curve((17,81,0,9.3),(41,81,0,9.3),(a-34*math.cos(theta),b+34*math.sin(theta),0,9.3),(a,b,0,9.3),22)
    arms=[(a+34*math.cos(t),b+34*math.sin(t),0,9.3) for t in (math.pi-theta+math.pi/4,math.pi-theta-math.pi/4)]
    sculpt('Upswing',white,(0,100,0,100,-18,18),
           lambda x,y,z:union(tube(x,y,z,shaft,.01),tube(x,y,z,[arms[0],shaft[-1],arms[1]],1.5),3.2),
           smooth=1.45)
    spark(18,45,8)


def target():
    from mathutils import Matrix, Vector
    # Build along the board normal, then pose the whole assembly together.
    coin('Target',white,(50,50,0),35,7,5)
    ring('Bullseye',accent,(50,50,7),22,4.6,1.55)
    oval('Spot',accent,(50,50,7),(9,9,3),1.5)
    line('Point',detail,[(50,50,8,1.05),(50,50,19,3.15)],0)
    line('Dart',white,[(50,50,19,3.25),(50,50,65,3.25)],1.65)
    for i in range(3):
        relief('Flights',accent,[(51,6),(62,-3),(62,-22),(51,-14)],0,2.1,1.9,1.65,1.45)
        fin=next(o for o in reversed(list(group.objects)) if o.parent==root)
        fin.data.transform(Matrix.Rotation(i*math.tau/3-.26,4,'Z') @ Matrix.Rotation(math.pi/2,4,'X'))
    rotation=Vector((0,0,1)).rotation_difference(Vector((.53,.53,.66)))
    pose=Matrix.Translation((-.12,-.12,0)) @ rotation.to_matrix().to_4x4()
    for part in group.objects:
        if part.parent==root:
            part.data.transform(pose)
            part.data.update()


def medal():
    for s in (-1,1):
        ribbon=[(50+s*x,y) for x,y in [(2,48),(25,48),(37,94),(22,86),(11,99)]]
        relief('Ribbon',white,ribbon,-12,5,4,2.5,2)
    coin('Medallion',white,(50,39,0),31,9,7)
    coin('Inset',white,(50,39,10),23,3.2,3.1,1.4)
    path=[]
    for i in range(10):
        theta=i*math.pi/5
        r=20 if i%2==0 else 10.1
        path.append((50+math.sin(theta)*r,40-math.cos(theta)*r))
    relief('Star',accent,path,16,4.6,4.3,1.8,1.65)


def heart():
    pts=[]
    for t in np.linspace(0,2*math.pi,110,endpoint=False):
        pts.append((50+40*math.sin(t)**3,46-2.55*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))))
    relief('Heart',white,pts,0,16,15,2.8)
    spark(50,10,6.6)


def brain():
    # Smooth furrows in the surface, continuous around the sides of each lobe.
    folds=[curve((12,-40),(9,-18),(27,-25),(26,-12)),
           curve((0,-11),(13,-14),(9,1),(20,1)),
           curve((46,-6),(28,-10),(34,11),(20,11)),
           curve((13,39),(23,22),(6,21),(11,12))]
    for s in (-1,1):
        def hemisphere(x,y,z):
            x=x*s
            d=ball(x,y,z,(15,0,0),(14,32,16))
            for a,b,r in [(14,-25,12.8),(28,-15,11.8),(32,0,11.5),(28,15,11.8),(14,25,12.8)]:
                d=union(d,ball(x,y,z,(a,b,0),(r,r,15.2)),6.2)
            dist=np.inf
            for path in folds:
                for a,b in zip(path,path[1:]):
                    dx,dy=b-a
                    t=np.clip(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy),0,1)
                    dist=np.minimum(dist,(x-a[0]-t*dx)**2+(y-a[1]-t*dy)**2)
            return np.maximum(d+6.25*np.exp(-dist/8.2)*np.clip((abs(z)-2)/6,0,1),.98-x)
        solid('Hemisphere',white,(50,50,0),(46,41,20),hemisphere,1.85,.64,.85)


def shield():
    outline=[(50,5),(85,18),(85,43)]
    outline.extend(curve((85,43),(85,69),(68,86),(50,95),22)[1:])
    outline.extend(curve((50,95),(32,86),(15,69),(15,43),22)[1:])
    outline.append((15,18))
    relief('Shield',white,outline,0,12,10,3.8)
    line('Check',accent,[(32,49,14,5.2),(45,62,14,5.2),(69,38,14,5.2)],1.82,smooth=.9)


def chat():
    def bubble(x,y,z):
        return union(roundbox(x,y,z,38,29,14,13.5),capsule(x,y,z,(-9,21,0,10),(-20,42,0,3.8)),5)
    solid('Message',white,(50,42,0),(41,49,18),bubble,2.15,.72,1.75)
    for i in (-1,0,1):
        oval('Typing',accent,(50+18*i,42,15),(5.4,5.4,5),1.53)


def lathe(name,color,center,r,h,bev,stroke=1.65):
    return solid(name,color,center,(r,h,r),lambda x,y,z:roundbox(np.hypot(x,z),z*0,y,r,2*r,h,bev),stroke,.65,.45)


def bulb():
    def glass(x,y,z):
        return union(ball(x,y,z,(0,0,0),(28,28,28)),capsule(x,y,z,(0,10,0,18),(0,26,0,13)),9)
    solid('Bulb',white,(50,35,0),(30,42,30),glass,2.1)
    oval('Foot',detail,(50,85,0),(10,7,10),1.25)
    for i in range(2):
        lathe('Thread',accent,(50,71+i*9,0),16-1.6*i,5.1,4.9)


def puzzle():
    def shape(x,y,z):
        d=roundbox(x,y,z,32,32,10.6,8.5)
        for a,b in [(0,-36),(36,0)]:
            d=union(d,ball(x,y,z,(a,b,0),(11.5,11.5,10)),4)
        for a,b in [(-28,0),(0,28)]:
            d=-union(-d,np.sqrt((x-a)**2+(y-b)**2)-11.1,3)
        return d
    solid('Puzzle',white,(42.5,57.5,0),(49,49,13),shape,2.1,.72,1.3)
    spark(79,20,8)


def timer():
    coin('Case',accent,(50,50,0),40,10,7)
    coin('Dial',white,(50,50,9),33.5,4,3.5,1.55)
    for i in range(12):
        a=i*math.pi/6
        def tick(r):
            return (50+r*math.sin(a),50-r*math.cos(a),13.3,1.55 if i%3==0 else 1.18)
        line('Tick',detail,[tick(24 if i%3==0 else 26.5),tick(28)],0,step=.42,smooth=.32)
    for angle,length,z,r in [(305,15.5,15,2.45),(60,21,16,2)]:
        a=math.radians(angle)
        line('Hand',detail,[(50,50,z,r),(50+length*math.sin(a),50-length*math.cos(a),z,r)],0)
    coin('Pin',detail,(50,50,17),4.3,2.1,1.8,0)
    oval('Cap',white,(50,50,19),(1.85,1.85,1),0)


def search():
    line('Handle',accent,[(58,58,-4,8.2),(84,84,-4,8.2)])
    oval('Lens',white,(41,41,0),(28,28,5),0)
    ring('Rim',white,(41,41,0),26,7.15,2.05)
    spark(41,41,11,9)


def sprout():
    line('Stem',white,[(50,68,-5,3.5),(50,34,-5,3.5)],1.6)
    for s in (-1,1):
        pts=[(50+s*x,y) for x,y in [(0,48),(3,21),(18,11),(39,10),(38,30),(29,45)]]
        relief('Leaf',accent,pts,0,9,8.6,5)
        line('Vein',detail,[(50+7*s,42,9,1.6),(50+23*s,26,9,1.6)],0,step=.4)
    def pot(x,y,z):
        return np.maximum(np.sqrt(x*x+z*z)-19+.23*y,abs(y)-13)
    solid('Pot',white,(50,76,0),(24,15,24),pot,2,.75,2)
    solid('Collar',white,(50,61,0),(27,6,27),
          lambda x,y,z:roundbox(np.hypot(x,z)-21,0*y,y,5.3,10,5.6,3.6),1.95,.62)
    lathe('Soil',detail,(50,62,0),17.6,2.15,1.9,0)


def chart():
    for i,(h,color) in enumerate([(16,white),(27,white),(38,accent)]):
        box('Column '+str(i+1),color,(22+28*i,88-h,0),(10,h,10),6.5,1.95)


def compass():
    coin('Compass',white,(50,50,0),40,12,10)
    coin('Face',white,(50,50,12),31,4,3.8,1.6)
    for dx,dy in [(0,-1),(0,1),(1,0),(-1,0)]:
        line('Marker',detail,[(50+dx*23,50+dy*23,17,1.7),(50+dx*26,50+dy*26,17,1.7)],0,step=.47)
    for s,color in [(1,accent),(-1,white)]:
        pts=[(50+s*x,50+s*y) for x,y in [(-7,-7),(23,-23),(7,7)]]
        relief('Needle',color,pts,19,3.8,3.6,1.55,1.55)
    oval('Pin',detail,(50,50,23),(4.5,4.5,3),0)


def flag():
    line('Mast',white,[(25,13,1,4.5),(25,84,1,4.5)])
    def cloth(x,y,z):
        return roundbox(x,y,z-4*np.cos(np.pi*x/26),27,18,5,4.8)
    solid('Flag',accent,(56,32,0),(30,21,11),cloth,2.03,.72,1.35)
    box('Base',white,(25,85,0),(16,5.5,9),5.4)
    spark(72,73,9)


def warning():
    # A bent porcelain tube. The centre and gaps around the mark stay transparent.
    def rim(x,y,z):
        corners=[(50,22),(81,76),(19,76)]
        dist=np.inf
        inside=True
        for (u,v),(a,b) in zip(corners,corners[1:]+corners[:1]):
            dx,dy=a-u,b-v
            t=np.clip(((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy),0,1)
            dist=np.minimum(dist,(x-u-t*dx)**2+(y-v-t*dy)**2)
            inside=inside & ((y-v)*dx>=(x-u)*dy)
        signed=np.where(inside,-1,1)*np.sqrt(dist)
        return np.hypot(signed-8.3,z)-5.25
    sculpt('Warning rim',white,(1,99,4,94,-10,10),rim,2.1,.57,.45)
    line('Mark',white,[(50,38,0,5.15),(50,52.5,0,4.35)],1.8,step=.5)
    oval('Dot',white,(50,68,0),(5.15,5.15,5.15),1.8)


MODELS=[('lightning',bolt),('growth',growth),('target',target),('medal',medal),('heart',heart),('brain',brain),('shield',shield),('chat',chat),('idea',bulb),
        ('puzzle',puzzle),('timer',timer),('search',search),('sprout',sprout),
        ('chart',chart),('compass',compass),('flag',flag)]
# The alert is exported separately to keep the 4 × 4 pack intact.
if args.only and 'warning' in args.only:
    MODELS.append(('warning',warning))


def apply_palette(key):
    main,secondary,line_color,stroke,rough=PALETTES[key]
    sc.view_settings.exposure=.12 if key=='soft' else .42
    for material,rgb in [(white,main),(accent,secondary),(detail,line_color)]:
        material.diffuse_color=(*rgb,1)
        p=material.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value=material.diffuse_color
        p.inputs['Roughness'].default_value=rough
    for o in group.objects:
        if 'Contour' in o.modifiers:
            o.hide_render=not stroke
            o.modifiers['Contour'].strength=o['width']*stroke


def generate():
    global root,group
    groups=[]
    for number,(key,fn) in enumerate(MODELS):
        if args.only and key not in args.only:continue
        print('Model',key,flush=True)
        group=bpy.data.collections.new(f'{number+1:02d} · {key}')
        sc.collection.children.link(group)
        root=obj(key,None,group)
        root.empty_display_size=.1
        fn()
        for palette in (PALETTES if args.compare else [args.palette]):
            apply_palette(palette)
            if not args.models_only:
                folder=out/palette if args.compare else out
                folder.mkdir(parents=True,exist_ok=True)
                sc.render.filepath=str(folder/(key+'.png'))
                bpy.ops.render.render(write_still=True)
        if args.compare:apply_palette(args.palette)
        group.hide_render=True
        groups.append((group,root))
    if args.blend:
        for i,(g,o) in enumerate(groups):
            g.hide_render=False
            o.location=((i%4-1.5)*2.22,(1.5-i//4)*2.22,0)
        cam.data.ortho_scale=9
        cam.location.z=20
        for o in sc.objects:
            if o.type=='LIGHT':
                o.location*=4.5
                o.data.energy*=4.5**2
                o.data.size*=4.5
                o.data.size_y*=4.5
        for area in bpy.context.screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False
                area.spaces.active.shading.color_type='MATERIAL'
        sc.render.resolution_x=sc.render.resolution_y=3200
        sc.render.filepath='//SkillQuiz.png'
        bpy.ops.wm.save_as_mainfile(filepath=str(out/'SkillQuiz.blend'),compress=True)
if __name__=='__main__':generate()
