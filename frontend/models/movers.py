"""Things that move: each is baked alone on the ground. blender -b -P models/movers.py -- <raw out> [draft] [only=car,plane]"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402

import kit  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
draft = "draft" in args
only = next((a[5:].split(",") for a in args if a.startswith("only=")), ["car", "plane", "people"])
t0 = time.time()


for name in only:
    kit.fresh()
    mod = __import__(name)
    if name == "people":
        mod.export(out, draft, next((a[6:].split(",") for a in args if a.startswith("looks=")), None))
        continue
    m = kit.Model(7)
    mod.build(m)
    obs = m.objects(name)
    print("==", name, "built", f"{time.time() - t0:.0f}s", flush=True)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    floor = bpy.context.object
    kit.shade_corners([o for o in obs.values()], 24 if draft else 128)
    print("==", name, "shaded", f"{time.time() - t0:.0f}s", flush=True)
    kit.save(list(obs.values()), f"{out}/{name}.glb")
print("== done", f"{time.time() - t0:.0f}s")
