"""Render an embedded-texture GLB into transparent Owlbear angle views.
Run with Blender: blender -b -t 6 --python scripts/render-glb.py -- INPUT OUTPUT [COUNT]
"""
import bpy, math, sys, json
from pathlib import Path
from mathutils import Vector

source, destination, *rest = sys.argv[sys.argv.index('--')+1:]
count = int(rest[0]) if rest else 72
out = Path(destination); out.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=source)
objects = [o for o in bpy.context.scene.objects if o.type == 'MESH']
points = [o.matrix_world @ Vector(p) for o in objects for p in o.bound_box]
lo = Vector([min(p[i] for p in points) for i in range(3)])
hi = Vector([max(p[i] for p in points) for i in range(3)])
root = bpy.data.objects.new('Miniature rotation', None); bpy.context.collection.objects.link(root)
offset = Vector((-(lo.x+hi.x)/2, -(lo.y+hi.y)/2, -lo.z))
for obj in objects:
    obj.location += offset
    obj.parent = root
# Normalize height to the existing feet anchor and framing, preserving proportions.
root.scale = (1.9/(hi.z-lo.z),)*3
scene = bpy.context.scene
scene.render.engine = rest[1] if len(rest)>1 else 'CYCLES'; scene.cycles.samples = 64
scene.cycles.use_denoising = False
scene.render.resolution_x = scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.use_persistent_data = True
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
scene.world.color = (.18,.18,.18)
def area(name, location, energy, size, color):
    data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.shape='DISK';data.size=size;data.color=color
    obj=bpy.data.objects.new(name,data);scene.collection.objects.link(obj);obj.location=location
    obj.rotation_euler=(Vector((0,0,.9))-obj.location).to_track_quat('-Z','Y').to_euler()
area('Key',(-3,-4,6),220,5,(1,.95,.9));area('Fill',(3,1,4),140,4,(.83,.91,1))
data=bpy.data.cameras.new('Camera');camera=bpy.data.objects.new('Camera',data);scene.collection.objects.link(camera)
camera.location=(0,-5.4,4.3);camera.rotation_euler=(Vector((0,0,.78))-camera.location).to_track_quat('-Z','Y').to_euler()
data.type='ORTHO';data.ortho_scale=2.6;scene.camera=camera
for i in range(count):
    angle=i*5 if count==72 else i*360/count
    if (out/f'chibi-{int(round(angle/5))%72:02d}.png').exists(): continue
    root.rotation_euler.z=-math.radians(angle)
    scene.render.filepath=str(out/f'chibi-{int(round(angle/5))%72:02d}.png')
    bpy.ops.render.render(write_still=True)
    print('FRAME_READY',angle,flush=True)
print('RENDER_COMPLETE',json.dumps({'frames':count,'source':Path(source).name}),flush=True)
