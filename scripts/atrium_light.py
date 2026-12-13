"""Bake the atrium with the actual browser fixtures and unprinted chart frames."""
from math import radians
from mathutils import Vector
import bpy,json,subprocess

def daylight(scene):
    subprocess.run(['node','scripts/furnish.mjs'],check=True)
    with open('.bakes/furnish.json') as f:
        objects=json.load(f)
    vertices,faces,materials=[],[],[]
    for name,vs,indices in objects:
        start=len(vertices)
        vertices.extend(vs)
        for i in range(0,len(indices),3):
            faces.append(tuple(start+k for k in indices[i:i+3]))
            materials.append(name)
    mesh=bpy.data.meshes.new('Fixtures')
    mesh.from_pydata(vertices,[],faces)
    obj=bpy.data.objects.new('Shadow casters',mesh)
    scene.collection.objects.link(obj)
    for name in sorted(set(materials)):
        mat=bpy.data.materials.new('fixture_'+name)
        mat.diffuse_color=(*{'oak':(.44,.23,.09),'walnut':(.15,.065,.03),
          'cement':(.47,.41,.35),'stone':(.74,.68,.58)}.get(name,(.09,.06,.03)),1)
        mesh.materials.append(mat)
    for poly,kind in zip(mesh.polygons,materials):
        poly.material_index=mesh.materials.find('fixture_'+kind)
    def source(kind,pos,direction,power,color=(1,.72,.46),width=1,depth=1):
        lamp=bpy.data.lights.new(kind,kind)
        lamp.energy=power;lamp.color=color
        if kind=='AREA':
            lamp.shape='RECTANGLE';lamp.size=width;lamp.size_y=depth
        else:lamp.angle=radians(1.45)
        light=bpy.data.objects.new(kind,lamp)
        scene.collection.objects.link(light)
        light.location=pos
        light.rotation_euler=Vector(direction).to_track_quat('-Z','Y').to_euler()
    # Keep diffuse radiance below clipping in the sRGB delivery texture.
    scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.34
    source('SUN',(8,-18,21),(-.49,.32,-1),2.2,(1,.85,.66))
    source('AREA',(1,1,2.7),(0,-1,-.12),55,(1,.94,.81),9,3)
    for y in (4.2,8.4):
        for x in [-3,1,5]:
            source('AREA',(x,-2.45,y+3.72),(0,.24,-1),13,width=2,depth=1)
        for z in (3,8,12,16.47,19.91,23.31):
            source('AREA',(-7.25,-z,y+3.75),(-.52,0,-1),15,width=.55,depth=1.75)
    for z in [18.2,13.55,8.9]:
        source('AREA',(-4.54,-z,2.95),(.15,0,-1),3.5,width=.08,depth=2.65)
