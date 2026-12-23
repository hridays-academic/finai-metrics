"""Takes the grain out of a baked light picture with Blender's own denoiser."""
import os

import bpy
import numpy as np


def clean(npy):
    a = np.load(npy).astype(np.float32)
    h, w = a.shape[:2]
    src = npy.replace(".npy", "-in.exr")
    img = bpy.data.images.new("noisy", w, h, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.concatenate([a[::-1], np.ones((h, w, 1), np.float32)], -1).ravel())
    sc = bpy.data.scenes.new("clean")
    cam = bpy.data.objects.new("clean-cam", bpy.data.cameras.new("clean-cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 1
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.view_settings.view_transform = "Raw"
    t = bpy.data.node_groups.new("clean", "CompositorNodeTree")
    sc.compositing_node_group = t
    t.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    i = t.nodes.new("CompositorNodeImage")
    i.image = img
    d = t.nodes.new("CompositorNodeDenoise")
    d.inputs["HDR"].default_value = True
    o = t.nodes.new("NodeGroupOutput")
    t.links.new(i.outputs[0], d.inputs["Image"])
    t.links.new(d.outputs[0], o.inputs[0])
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.image_settings.color_depth = "16"
    sc.render.filepath = src
    bpy.ops.render.render(write_still=True, scene=sc.name)
    r = bpy.data.images.load(src)
    r.colorspace_settings.name = "Non-Color"
    b = np.empty(w * h * 4, np.float32)
    r.pixels.foreach_get(b)
    b = b.reshape(h, w, 4)[::-1, :, :3]
    np.save(npy, b.astype(np.float16))
    for q in (img, r):
        bpy.data.images.remove(q)
    bpy.data.scenes.remove(sc)
    os.remove(src)


if __name__ == "__main__":
    import sys
    f = sys.argv[-1]
    a = np.load(f).astype(float)
    clean(f)
    b = np.load(f).astype(float)
    g = lambda q: np.abs(np.diff(q, axis=0)).mean()
    print("== mean", a.mean(), b.mean(), "grain", g(a), g(b))
