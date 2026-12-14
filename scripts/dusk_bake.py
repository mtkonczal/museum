"""blender -b -t 6 --python-exit-code 1 -P scripts/dusk_bake.py -- gdp jobs cpi entry
Use shipped UV1, without repacking the atlas or exporting new geometry.
"""
import bpy
import sys
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = root / '.bakes/dusk'
out.mkdir(parents=True, exist_ok=True)


def bake(room):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 16
    scene.cycles.seed = 42
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 3
    scene.world = bpy.data.worlds.new('Blue hour')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes.get('Background')
    sky.inputs[0].default_value = (.34, .44, .84, 1)
    sky.inputs[1].default_value = .21
    base = root / 'public'
    if room != 'gdp':
        base = base / 'shell/20261213-014043'
    bpy.ops.import_scene.gltf(filepath=str(base / (room+'.glb')))
    obj, = [o for o in scene.objects if o.type == 'MESH']
    assert len(obj.data.uv_layers) == 2
    obj.data.uv_layers.active_index = 1
    obj.data.uv_layers[1].active_render = True
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    size = dict(entry=1024, jobs=2048, gdp=2048, cpi=1536)[room]
    image = bpy.data.images.new('Dusk', size, size, float_buffer=True)
    for mat in obj.data.materials:
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        bsdf = nodes.get('Principled BSDF')
        bsdf.inputs[0].default_value = (.54,.46,.38,1)
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = image
        nodes.active = tex

    def panel(x, z, height, watts, width, depth, aim=(0,0,-1), color=(1,.67,.39)):
        lamp = bpy.data.lights.new('Gallery', 'AREA')
        lamp.shape = 'RECTANGLE'
        lamp.size, lamp.size_y = width, depth
        lamp.energy, lamp.color = watts, color
        light = bpy.data.objects.new('Gallery', lamp)
        scene.collection.objects.link(light)
        light.location = x, -z, height
        light.rotation_euler = Vector(aim).to_track_quat('-Z','Y').to_euler()

    if room == 'gdp':
        panel(2,13,13.4,390,10,14,color=(.43,.55,1))
        for x in (-2,2,6):
            panel(x,21,9,85,3,2,(0,-.65,-1))
        for y in (3.7,7.9,12.1):
            panel(0,2.6,y,85,9,2)
            for z in (9,17,22):
                panel(-7,z,y,33,2,3)
        for z in (9,13.55,18.2):
            panel(-3.7,z,3.45,20,1,2.8,(-.4,0,-1))
        panel(8,19,4.6,85,2,10)
        panel(5.4,10,8,100,3,9)
    elif room == 'jobs':
        for sign in (-1,1):
            for z in (3,9,15):
                panel(sign*6.55,z,3.5,32,1,4, (sign*.56,0,-1))
            for z in (23,39):
                panel(sign*10.55,z,8.18,325,4,5)
            panel(sign*13.7,31,1,135,3,24)
        panel(0,31,12,520,12,14)
        panel(0,41,10,410,19,2,(0,-.45,-1))
        panel(0,9,6.8,175,8,15)
    elif room == 'cpi':
        for x in (-6,0,6):
            panel(x,17.6,8.4,123,4,2,(0,-.5,-1))
            panel(x,3,8.4,60,4,2)
        for sign in (-1,1):
            panel(sign*7,10.5,3.8,160,3,18)
        panel(1,11,8.7,210,9,10,color=(.53,.62,1))
    elif room == 'entry':
        for z in (1.7,5,9,13):
            panel(0,z,4.1,68,4,2)
    print('Baking', room, flush=True)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT','INDIRECT'}, margin=3)
    image.filepath_raw = str(out / (room+'.png'))
    image.file_format = 'PNG'
    image.save()
    print('Finished', room, flush=True)


for name in sys.argv[sys.argv.index('--')+1:]:
    bake(name)
