"""Builds the studio's models. blender -b -P models/studio.py -- <raw out> [draft] [only=a,b]"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402

import ground  # noqa: E402
import kit  # noqa: E402
import lamp  # noqa: E402
import plants  # noqa: E402
import store  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
draft = "draft" in args
only = next((a[5:].split(",") for a in args if a.startswith("only=")), None)
want = lambda n: only is None or n in only
os.makedirs(out, exist_ok=True)
t0 = time.time()
say = lambda *a: print("==", *a, f"{time.time() - t0:.0f}s", flush=True)

kit.fresh()
made = {}


def make(name, fn, at=(0, 0, 0), seed=1, **k):
    m = kit.Model(seed)
    with m.at(*at):
        fn(m, **k)
    made[name] = m.objects(name)
    kit.lights(m)
    say(name)


make("store", store.build, seed=53)
make("ground", ground.build, seed=3)
make("lamp", lamp.build, (ground.LAMP[0], 0, ground.LAMP[1]))
make("lamp2", lamp.build, (12.4, 0, 5.9))
x, z = ground.TREES["round"]
make("tree-round", plants.broadleaf, (x, -0.1, z), seed=8, s=1.0)
x, z = ground.TREES["birch"]
make("tree-birch", plants.birch, (x, -0.05, z), seed=5, s=1.05)
x, z = ground.TREES["pine"]
make("tree-pine", plants.pine, (x, -0.05, z), seed=4, s=1.0)
make("grass", ground.grass, seed=6)

# A big plain so light bounces as it would outdoors.
bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, -0.24))
plain = bpy.context.object
plain.data.materials.append(bpy.data.materials.new("plain"))
plain.data.materials[0].diffuse_color = (0.25, 0.3, 0.16, 1)

info = json.load(open(f"{out}/studio.json")) if only else {"max": {}}
corners = [o for n in made if n not in ("store", "ground") and want(n) for o in made[n].values()]
_ = [o for n in ("lamp", "lamp2", "tree-round", "tree-birch", "tree-pine", "grass") for o in made[n].values()]
corners += [v for k, v in made["store"].items() if k != "body" and want("store")]
corners += [made["ground"]["far"]] if want("ground") else []
if corners:
    kit.shade_corners([o for o in corners if o.type == "MESH"], 16 if draft else 96)
say("corner shade")
for n, size in (("store", 1024 if draft else 2048), ("ground", 1024 if draft else 2048)):
    if not want(n):
        continue
    kit.light_map(made[n]["body"], f"{out}/{n}", size, 24 if draft else 144, night=3)
    kit.webp(f"{out}/{n}-day.npy", f"{out}/{n}-day.webp")
    info["max"][n] = kit.webp(f"{out}/{n}-night.npy", f"{out}/{n}-night.webp")
    say("light on", n)
for n, o in made.items():
    if not want(n):
        continue
    kit.save(list(o.values()), f"{out}/{n}.glb")
json.dump(info, open(f"{out}/studio.json", "w"))
say("done")
