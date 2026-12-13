"""Build meter-scale shells in local gallery space. UV0 = metres, UV1 = Cycles irradiance."""
import bpy as b,json,sys,os
from math import *
from mathutils import Vector
op=b.ops
root=os.path.abspath('public')
os.makedirs('.bakes',exist_ok=True)
layout=json.load(open(root+'/manifest.json'))
only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def build(r):
 op.wm.read_factory_settings(use_empty=True)
 scene=b.context.scene
 scene.render.engine='CYCLES'
 scene.cycles.samples=12
 scene.cycles.max_bounces=4
 scene.cycles.seed=42
 scene.world=b.data.worlds.new('Sky')
 scene.world.use_nodes=True
 scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.87,.92,1,1)
 scene.world.node_tree.nodes.get('Background').inputs[1].default_value=1.35
 name=r['id']
 out=root+'/'+name
 img=b.data.images.new('irradiance',1024,1024,float_buffer=True)
 verts=[];faces=[];types=[];uv=[]
 def quad(m,a,c,d,e):
  i=len(verts);verts.extend((x,-z,y) for x,y,z in [a,c,d,e])
  faces.append([i,i+1,i+2,i+3]);types.append(m)
  w=(Vector(a)-Vector(c)).length;h=(Vector(a)-Vector(e)).length
  uv.extend([(0,0),(w,0),(w,h),(0,h)])
 def slab(m,x,X,z,Z,y,ceil=False):
  if ceil:z,Z=Z,z
  quad(m,(x,y,Z),(X,y,Z),(X,y,z),(x,y,z))
 w=r['w']/2;D=r['d'];h={'study':4.6,'cpi':4,'gdp':9}.get(name,4.5)
 mat={'study':'walnut','gdp':'cement'}.get(name,'stone')
 slab('parquet' if name=='study' else 'floor',-w,w,0,D,0)
 def wall(m,x,z,X,Z,y,H):
  quad(m,(x,y,z),(X,y,Z),(X,H,Z),(x,H,z))
 if name!='cpi':
  for s in [-1,1]:
   wall(mat,s*w,D if s<0 else 0,s*w,0 if s<0 else D,0,h)
  wall(mat,w,D,-w,D,0,h)
 if name=='gdp':
  x,z,width,length,H,n=r['stairs']
  slab('cement',-w,w,0,z,H);slab('cement',-w,w,0,z,H-.36,True)
  wall('cement',-w,z,w,z,H-.36,H)
  for i in range(n):
   Z=z+length*(1-i/n);Y=H*(i+1)/n
   slab('cement',x-width/2,x+width/2,Z-length/n,Z,Y)
   wall('cement',x-width/2,Z,x+width/2,Z,0,Y)
  for a,A,l,L in [(-w,-6,0,D),(6,w,0,D),(-6,6,0,4),(-6,6,D-4,D)]:
   slab('cement',a,A,l,L,h,True)
  for a,A in [(-w,-4),(5,w)]:wall('cement',a,0,A,0,0,h)
 elif name=='study':
  for i in range(6):slab('walnut',-w,w,i*D/5-.16,i*D/5+.16,h,True)
 elif name!='cpi':
  bays=1 if name=='entry' else 2
  R=w/bays
  for j in range(bays):
   x=-w+R+2*j*R
   for s in [-1,1]:
    for i in range(24):
     def arc(k,z):
      t=k*acos(.46/R)/24
      return (x+s*R*cos(t),h+2.5*sin(t),z)
     l,L=(D,0) if s<0 else (0,D)
     quad('cement',arc(i,l),arc(i,L),arc(i+1,L),arc(i+1,l))
   if abs(x-r['door'])>1: wall('stone',x-R,0,x+R,0,0,h)
 if 'partition' in r:
  x,z,a,c=r['partition'];a/=2;c/=2
  wall('stone',a,z+c,a,z-c,0,3.7);wall('stone',-a,z-c,-a,z+c,0,3.7)
  wall('cement',-a,z+c,a,z+c,0,3.7);wall('cement',a,z-c,-a,z-c,0,3.7)
 mesh=b.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
 obj=b.data.objects.new(name,mesh);scene.collection.objects.link(obj)
 b.context.view_layer.objects.active=obj;obj.select_set(True)
 for m in sorted(set(types)):
  material=b.data.materials.new(m);material.use_nodes=True
  nodes=material.node_tree.nodes
  nodes.get('Principled BSDF').inputs[0].default_value=(.23,.11,.05,1) if m in ['walnut','parquet'] else (.66,.57,.46,1)
  tex=nodes.new('ShaderNodeTexImage');tex.image=img;nodes.active=tex
  mesh.materials.append(material)
 for f,m in zip(mesh.polygons,types):f.material_index=mesh.materials.find(m)
 layer=mesh.uv_layers.new(name='Meters')
 for u,p in zip(layer.data,uv):u.uv=p
 mesh.uv_layers.new(name='Light');mesh.uv_layers.active_index=1
 op.object.mode_set(mode='EDIT');op.mesh.select_all(action='SELECT')
 op.uv.smart_project(island_margin=.004,angle_limit=.8)
 op.object.mode_set(mode='OBJECT')
 mesh.uv_layers[1].active_render=True
 op.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=4)
 img.filepath_raw=os.path.abspath('.bakes/'+name+'.png');img.file_format='PNG';img.save()
 mesh.uv_layers[0].active_render=True
 op.export_scene.gltf(filepath=out+'.glb',export_format='GLB',use_selection=True,export_yup=True)
for room in layout['rooms']:
 if not only or room['id'] in only:build(room)
