"""
Quick pictures of raw models, for checking shapes, one after another (the graphics card has room for one at a time).
blender -b -P models/look.py -- "<glb> <png> [az el dist x y z] [w h]" "<another>" ...
"""
import math
import sys

import bpy
from mathutils import Vector


def look(a):
    glb, png = a[:2]
    glb, only = (glb.split("@") + [""])[:2]  # "file.glb@car1": only the parts whose name has that in it
    az, el, dist, x, y, z = (float(v) for v in (a[2:8] + [20, 10, 60, 0, 5, 0][len(a[2:8]):]))
    w, h = (int(v) for v in (a[8:10] if len(a) > 9 else (1600, 900)))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=glb)
    for o in list(bpy.data.objects):
        if only and o.type == "MESH" and only not in o.name:
            bpy.data.objects.remove(o)
    for m in bpy.data.materials:
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        glass = m.name.startswith("glass")
        b = nt.nodes.new("ShaderNodeBsdfPrincipled")
        c = nt.nodes.new("ShaderNodeVertexColor")
        c.layer_name = next((k.name for o in bpy.data.meshes for k in o.color_attributes if k.name in ("Color", "Col", "COLOR_0")), "Color")
        nt.links.new(c.outputs[0], b.inputs["Base Color"])
        b.inputs["Roughness"].default_value = 0.1 if glass else 0.5
        if glass:
            b.inputs["Alpha"].default_value = 0.35
        nt.links.new(b.outputs[0], out.inputs[0])
    sc.world = bpy.data.worlds.new("w")
    sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.6, 0.75, 1, 1)
    sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.8
    bpy.ops.object.light_add(type="SUN", rotation=(math.radians(50), 0, math.radians(35)))
    bpy.context.object.data.energy = 3
    bpy.context.object.data.angle = 0.05
    bpy.ops.mesh.primitive_plane_add(size=2000, location=(0, 0, -0.02))
    at = Vector((x, -z, y))
    e, r = math.radians(el), math.radians(az)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    cam.location = at + Vector((math.sin(r) * math.cos(e), -math.cos(r) * math.cos(e), math.sin(e))) * dist
    cam.rotation_euler = (at - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 60
    cam.data.clip_end = 5000
    sc.camera = cam
    sc.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "METAL"
    p.get_devices()
    for d in p.devices:
        d.use = True
    sc.cycles.device = "GPU"
    sc.cycles.samples = 10
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = "Standard"
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.filepath = png
    bpy.ops.render.render(write_still=True)


for job in sys.argv[sys.argv.index("--") + 1:]:
    look(job.split())
