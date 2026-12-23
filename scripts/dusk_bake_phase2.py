"""Bake blue-hour dusk passes for Phase 2 rooms using existing shipped UV1.

blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/dusk_bake_phase2.py -- <edition_dir> court study eci jolts
"""
import bpy
import sys
from pathlib import Path
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
edition_dir = Path(args[0]).resolve()
rooms = args[1:]


def configure_device(scene):
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.refresh_devices()
    gpu = [d for d in prefs.devices if d.type == 'METAL']
    for d in prefs.devices:
        d.use = (d.type == 'METAL') if gpu else (d.type == 'CPU')
    if gpu:
        scene.cycles.device = 'GPU'
    print('Cycles device:', scene.cycles.device, [(d.name, d.type, d.use) for d in prefs.devices], flush=True)


def bake(room):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    configure_device(scene)
    scene.cycles.samples = 16
    scene.cycles.seed = 42
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 3
    scene.world = bpy.data.worlds.new('Blue hour')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes.get('Background')
    sky.inputs[0].default_value = (0.34, 0.44, 0.84, 1)
    sky.inputs[1].default_value = 0.21

    glb = edition_dir / f'{room}.glb'
    bpy.ops.import_scene.gltf(filepath=str(glb))
    obj, = [o for o in scene.objects if o.type == 'MESH']
    assert len(obj.data.uv_layers) == 2, f'{room}: expected 2 UV layers'
    obj.data.uv_layers.active_index = 1
    obj.data.uv_layers[1].active_render = True
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    size = 2048 if room in ('court', 'study') else 1536
    image = bpy.data.images.new(f'{room}-dusk', size, size, float_buffer=True)
    for mat in obj.data.materials:
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        bsdf = nodes.get('Principled BSDF')
        bsdf.inputs[0].default_value = (0.54, 0.46, 0.38, 1)
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = image
        nodes.active = tex

    def panel(x, z, height, watts, width, depth, aim=(0, 0, -1), color=(1, 0.72, 0.42)):
        lamp = bpy.data.lights.new('Gallery', 'AREA')
        lamp.shape = 'RECTANGLE'
        lamp.size, lamp.size_y = width, depth
        lamp.energy, lamp.color = watts, color
        light = bpy.data.objects.new('Gallery', lamp)
        scene.collection.objects.link(light)
        light.location = x, -z, height
        light.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()

    if room == 'court':
        # 4 warm portico ceiling washes matching main.js spare lights.
        panel(0, -11.6, 3.85, 240, 26, 1.2)
        panel(0, 11.6, 3.85, 240, 26, 1.2)
        panel(-17.6, 0, 3.85, 240, 1.2, 16)
        panel(17.6, 0, 3.85, 240, 1.2, 16)
    elif room == 'study':
        # Warm interior coffer washes inside Prices & Productivity.
        panel(0, 6.2, 5.5, 260, 10, 6, color=(1, 0.72, 0.44))
        panel(0, 13.4, 5.5, 260, 10, 6, color=(1, 0.72, 0.44))
        # Warm coffer grazing strips inside the 6.8m Visiting Exhibits L-wings.
        # Open-air River Overlook and River Walk stay lit by blue-hour sky.
        panel(24, 31.5, 6.2, 420, 18, 6, color=(1, 0.72, 0.44))
        panel(33, 4, 6.2, 420, 8, 22, color=(1, 0.72, 0.44))
        panel(33, -12, 6.2, 220, 8, 12, color=(1, 0.72, 0.44))
    elif room == 'eci':
        panel(0, 9, 5.6, 260, 10, 12, color=(1, 0.72, 0.42))
        panel(-6.5, 9, 3.4, 90, 1.5, 7.5, color=(1, 0.72, 0.42))
        panel(6.5, 9, 3.4, 90, 1.5, 7.5, color=(1, 0.72, 0.42))
    elif room == 'jolts':
        # Cool blue-hour skylight slits + warm gallery bay fill.
        panel(-4, 10, 6.7, 120, 1.2, 18, color=(0.45, 0.56, 1))
        panel(4, 10, 6.7, 120, 1.2, 18, color=(0.45, 0.56, 1))
        panel(-4, 10, 4.2, 240, 5, 16, color=(1, 0.70, 0.42))
        panel(4, 10, 4.2, 240, 5, 16, color=(1, 0.70, 0.42))

    print(f'Baking dusk {room} ({size}px)...', flush=True)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=3)
    image.filepath_raw = str(edition_dir / f'{room}-dusk.png')
    image.file_format = 'PNG'
    image.save()
    print(f'Finished dusk {room}', flush=True)


for name in rooms:
    bake(name)
