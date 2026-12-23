"""Blender worker for one frozen walkable gallery, including its shadow casters."""
import bpy as b
import json, sys, math
from pathlib import Path
from mathutils import Vector

path = Path(sys.argv[sys.argv.index('--')+1]).resolve()
data = json.loads(path.read_text())
name = data['id']
assert path.stem == name
op = b.ops
op.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
scene.render.engine = 'CYCLES'
prefs = b.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.refresh_devices()
gpu = [d for d in prefs.devices if d.type == 'METAL']
for d in prefs.devices:
    d.use = (d.type == 'METAL') if gpu else (d.type == 'CPU')
if gpu:
    scene.cycles.device = 'GPU'
print('Cycles device:', scene.cycles.device, [(d.name, d.type, d.use) for d in prefs.devices], flush=True)
scene.cycles.samples = 128
scene.cycles.seed = 42
scene.cycles.max_bounces = 7
scene.cycles.diffuse_bounces = 5
scene.world = b.data.worlds.new('Sky')
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value = (.87,.92,1,1)
bg.inputs[1].default_value = .34
size = 4096 if name in ('jobs','court','study') else 3072
img = b.data.images.new('irradiance',size,size,float_buffer=True)

def geometry(shell):
    verts, faces, labels = [], [], []
    for key,points,indices in data['mesh']:
        if bool(key) != shell:
            continue
        start = len(verts)
        verts.extend(points)
        for i in range(0,len(indices),3):
            faces.append(tuple(start+k for k in indices[i:i+3]))
            labels.append(key or 'fixtures')
    if not faces:
        return
    mesh = b.data.meshes.new(name if shell else 'fixtures')
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj = b.data.objects.new(mesh.name,mesh)
    scene.collection.objects.link(obj)
    for key in sorted(set(labels)):
        mat = b.data.materials.new(key)
        mat.use_nodes = True
        color = {'fixtures':(.29,.22,.16),'walnut':(.22,.11,.05),
                 'parquet':(.35,.18,.08),'ash':(.58,.44,.3),
                 'plaster':(.76,.73,.67),'cement':(.49,.45,.4)}.get(key,(.64,.56,.47))
        nodes = mat.node_tree.nodes
        nodes.get('Principled BSDF').inputs[0].default_value = (*color,1)
        if shell:
            tex = nodes.new('ShaderNodeTexImage')
            tex.image = img
            nodes.active = tex
        mesh.materials.append(mat)
    for face,key in zip(mesh.polygons,labels):
        face.material_index = mesh.materials.find(key)
    return obj

geometry(False)
obj = geometry(True)
mesh = obj.data
print(name, len(mesh.polygons), 'receiver triangles',size,flush=True)
b.context.view_layer.objects.active = obj
obj.select_set(True)
# Rejoin the indexed browser triangles before atlas packing. The second UV
# layer is for irradiance only. Project finish textures in physical metres.
op.object.mode_set(mode='EDIT')
op.mesh.select_all(action='SELECT')
op.mesh.remove_doubles(threshold=.00001)
op.object.mode_set(mode='OBJECT')
uv = mesh.uv_layers.new(name='Meters')
for f in mesh.polygons:
    axis = max(range(3),key=lambda j:abs(f.normal[j]))
    for i in f.loop_indices:
        x,y,z = mesh.vertices[mesh.loops[i].vertex_index].co
        uv.data[i].uv = ((-y,z),(x,z),(x,-y))[axis]
mesh.uv_layers.new(name='Light')
mesh.uv_layers.active_index = 1
op.object.mode_set(mode='EDIT')
op.mesh.select_all(action='SELECT')
op.uv.smart_project(island_margin=.0025,angle_limit=.95,margin_method='FRACTION')
op.object.mode_set(mode='OBJECT')

def source(kind,pos,direction,power,width=1,depth=1,color=(1,.84,.68)):
    lamp = b.data.lights.new(kind,kind)
    lamp.energy, lamp.color = power,color
    if kind == 'AREA':
        lamp.shape = 'RECTANGLE'
        lamp.size,lamp.size_y = width,depth
    else:
        lamp.angle = math.radians(1.45)
    light = b.data.objects.new(kind,lamp)
    scene.collection.objects.link(light)
    light.location = pos
    light.rotation_euler = Vector(direction).to_track_quat('-Z','Y').to_euler()

direction = {'jobs':(38,-8,-23),'cpi':(21,10,-42),'court':(-13,-40,-26),
             'study':(-13,-40,-26),'jolts':(-13,-40,-26),'pce':(-40,13,-26),'eci':(-40,13,-26)}
source('SUN',(0,0,24),direction.get(name,(-13,-40,-26)),2.2)
for x,y,z,w,h,intensity in data['lights']:
    source('AREA',(x,-z,y),(0,0,-1),w*h*min(9,intensity*1.5),w,h)
if name == 'jobs':
    # Light the passage and the balcony undersides separately.
    for x in (-13.7,13.7):
        source('AREA',(x,-31,.98),(0,0,-1),130,3,24)
    source('AREA',(0,-9,7),(0,0,-1),400,9,16)
elif name == 'cpi':
    for x in (-7,7):
        source('AREA',(x,-10,3.7),(0,0,-1),230,3,18)
elif name == 'study':
    # Soft recessed coffer fill inside the 6.8m Visiting Exhibits L-wings.
    source('AREA',(24,-31.5,6.4),(0,0,-1),420,18,6)
    source('AREA',(33,-4,6.4),(0,0,-1),420,8,22)
    source('AREA',(33,12,6.4),(0,0,-1),220,8,12)
mesh.uv_layers[1].active_render = True
print('Starting Cycles diffuse bake',flush=True)
op.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=6)
img.filepath_raw = str(path.with_suffix('.png'))
img.file_format = 'PNG'
img.save()
mesh.uv_layers[0].active_render = True
op.export_scene.gltf(filepath=str(path.with_suffix('.glb')),export_format='GLB',
                     use_selection=True,export_yup=True)
