"""Build meter-scale shells in local gallery space. UV0 = metres, UV1 = Cycles irradiance."""
import bpy as b,json,sys,os
from math import *
from mathutils import Vector
sys.path.insert(0,os.path.abspath('scripts'))
from halls import halls
op=b.ops
root=os.path.abspath('public')
os.makedirs('.bakes',exist_ok=True)
layout=json.load(open(root+'/manifest.json'))
only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def build(r):
 op.wm.read_factory_settings(use_empty=True)
 scene=b.context.scene
 scene.render.engine='CYCLES'
 scene.cycles.samples=32 if 'flights' in r else 12
 scene.cycles.max_bounces=4
 scene.cycles.seed=42
 scene.world=b.data.worlds.new('Sky')
 scene.world.use_nodes=True
 scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.87,.92,1,1)
 scene.world.node_tree.nodes.get('Background').inputs[1].default_value=1.35
 name=r['id']
 out=root+'/'+name
 if name=='gdp':
  from atrium_light import daylight
  daylight(scene)
  scene.cycles.samples=int(os.getenv('GDP_SAMPLES','128'))
  scene.cycles.max_bounces=7
  scene.cycles.diffuse_bounces=5
 size=int(os.getenv('GDP_SIZE','3072')) if name=='gdp' else 1024
 img=b.data.images.new('irradiance',size,size,float_buffer=True)
 verts=[];faces=[];types=[];uv=[]
 def quad(m,a,c,d,e):
  i=len(verts);verts.extend((x,-z,y) for x,y,z in [a,c,d,e])
  faces.append([i,i+1,i+2,i+3]);types.append(m)
  w=(Vector(a)-Vector(c)).length;h=(Vector(a)-Vector(e)).length
  if name=='gdp':
   normal=(Vector(c)-Vector(a)).cross(Vector(e)-Vector(a))
   axis=max(range(3),key=lambda j:abs(normal[j]))
   uv.extend([((z,y),(x,z),(x,y))[axis] for x,y,z in [a,c,d,e]])
  elif m=='vault':
   uv.extend([(z,acos(max(-1,min(1,x/8)))/pi) for x,y,z in [a,c,d,e]])
  else:uv.extend([(0,0),(w,0),(w,h),(0,h)])
 def slab(m,x,X,z,Z,y,ceil=False):
  if ceil:z,Z=Z,z
  quad(m,(x,y,Z),(X,y,Z),(X,y,z),(x,y,z))
 w=r['w']/2;D=r['d'];h={'study':4.6,'cpi':4,'gdp':9}.get(name,4.5)
 mat={'study':'walnut','gdp':'cement'}.get(name,'stone')
 if 'flights' not in r:slab('parquet' if name=='study' else 'floor',-w,w,0,D,0)
 def wall(m,x,z,X,Z,y,H):
  quad(m,(x,y,z),(X,y,Z),(X,H,Z),(x,H,z))
 if 'flights' in r:halls(r,wall,slab,quad)
 else:
  for s in [-1,1]:
   wall(mat,s*w,D if s<0 else 0,s*w,0 if s<0 else D,0,h)
  wall(mat,w,D,-w,D,0,h)
 if name=='study':
  for i in range(6):slab('walnut',-w,w,i*D/5-.16,i*D/5+.16,h,True)
 elif 'flights' not in r:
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
  if name=='gdp':
   nodes.get('Principled BSDF').inputs[0].default_value=(*{'oak':(.46,.22,.079),'cement':(.49,.45,.4),'floor':(.64,.56,.47)}[m],1)
  tex=nodes.new('ShaderNodeTexImage');tex.image=img;nodes.active=tex
  mesh.materials.append(material)
 for f,m in zip(mesh.polygons,types):f.material_index=mesh.materials.find(m)
 layer=mesh.uv_layers.new(name='Meters')
 for u,p in zip(layer.data,uv):u.uv=p
 mesh.uv_layers.new(name='Light');mesh.uv_layers.active_index=1
 op.object.mode_set(mode='EDIT');op.mesh.select_all(action='SELECT')
 if name=='gdp':
  op.mesh.remove_doubles(threshold=.00001)
  op.uv.smart_project(island_margin=.0025,angle_limit=.95,margin_method='FRACTION')
 else:op.uv.smart_project(island_margin=.004,angle_limit=.8)
 op.object.mode_set(mode='OBJECT')
 mesh.uv_layers[1].active_render=True
 op.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=6 if name=='gdp' else 4)
 img.filepath_raw=os.path.abspath('.bakes/'+name+'.png');img.file_format='PNG';img.save()
 mesh.uv_layers[0].active_render=True
 op.export_scene.gltf(filepath=out+'.glb',export_format='GLB',use_selection=True,export_yup=True)
for room in layout['rooms']:
 if not only or room['id'] in only:build(room)
