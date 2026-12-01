"""Writes the layout files of Right Door, Wrong Exit's six god rooms, world/rdwe_god_<god>.json, from their saved .blend files through
tools/blender/export_scene.py, without touching the .blend or the GLB (the file is opened, named for the exporter in memory, and never saved).

    blender -b --factory-startup --python tools/blender/export_rdwe_gods.py [-- --only nyx,selene]

The rooms' builders (tools/blender/build_rdwe_<god>.py) put the exporter's objects in each .blend's `Layout` collection before export_scene.py
was on main, with cross-room names (`Link_Nyx_Star` with `to_scene` / `to_arrive` properties). The #134 format wants one `Link_<door>` and one
`Arrive_<door>` per door of the room, the other side named in tools/blender/build_rdwe_greybox.py's PAIRS. So, per room, in memory:

  - the `Export` collection (the GLB stage's applied copies, `*_x`) is dropped: the layout is the `Layout` collection and the art's own objects;
  - each way in (the one-way arrival from the room before) gets `Link_<God>_In`, on the room side of its door, its `Arrive_<God>_In` as built;
  - each way out keeps its `Link_` and gets an `Arrive_` on the room side, facing into the room (walk.js plays the exit from it through `at`);
  - Hypnos's four veils keep their `Link_` and `Arrive_` (each veil's arrive is where you land coming in through it); Oneiros's ivory gate
    lands at its way in (PAIRS), so `Arrive_Oneiros_S` is not a door;
  - three F spots move, to be clear of the art by the walker's radius (0.28 m) and on the floor: the bed's (Hypnos) from the mattress to the
    floor at its foot; Selene's painted door's 0.1 m back from its leaf (x 3.55); Morpheus's wardrobe's to Spot_cabinet, in front of its base
    (the wardrobe's zone, Zone_trigger_cabinet, is still where the exit starts);
  - `Marker_Entrance` and `Marker_Exit` stand at the way in's and the way on's F spots (the builders had them in a leaf, on the bed or in the
    star door's plug);
  - every door leaf gets its size and its closed yaw from the GLB node it names (the page builds the leaf's box from hinge, width and
    closed_yaw_deg, and turns the node to closed_yaw_deg at load, so the yaw is the node's as baked), and `exit` = the door it belongs to.

Colliders the room starts without (the scene code switches them in) go to `colliders_off`, each with the `set` it belongs to, not to
`colliders`: Oneiros's first wrong room (`COL_wrong1_*`) and Thanatos's growing hall (`COL_ext_<i>_*`). The page ignores keys it does not know.
"""
import json
import math
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import export_scene  # noqa: E402

GODS = ["nyx", "selene", "hypnos", "morpheus", "oneiros", "thanatos"]

# (door, Link position or None to keep the builder's, Arrive position, the way the arrival faces (Blender x, y)), per room, Blender metres.
# The ways in: `at` 0.4 m in front of the closed leaf, toward the arrival. The ways out: the arrival 0.8 m (or the gate's spot) on the room side.
# The first door is the room's way in, the second its way on to the next room.
DOORS = {
    "nyx": [("Nyx_In", (0.0, -4.55), None, None), ("Nyx_Star", None, (3.85, 1.2), (-1, 0))],
    "selene": [("Selene_In", (0.0, -5.0), None, None), ("Selene_Painted", (3.55, 13.5), (2.75, 13.5), (-1, 0))],
    "hypnos": [("Hypnos_In", (0.0, -3.7), None, None), ("Hypnos_Bed", "bed", "bed", (1, 0)),
               ("Hypnos_N", None, None, None), ("Hypnos_E", None, None, None), ("Hypnos_S", None, None, None), ("Hypnos_W", None, None, None)],
    "morpheus": [("Morpheus_In", (0.0, -8.55), None, None), ("Morpheus_Cabinet", (0.0, 6.848), (0.0, 6.05), (0, -1))],
    "oneiros": [("Oneiros_In", (0.0, -4.0), None, None), ("Oneiros_Ivory", None, "Spot_gate_ivory", (0, -1)),
                ("Oneiros_Horn", None, "Spot_gate_horn", (0, -1))],
    "thanatos": [("Thanatos_In", (0.0, -10.6), None, None), ("Thanatos_Exit", None, (0.0, 10.9), (0, -1))],
}
# collider name prefix -> the set it belongs to (not in the room at load)
OFF = {"oneiros": [("COL_wrong1_", lambda n: "wrong1")],
       "thanatos": [("COL_ext_", lambda n: "ext_" + n[len("COL_ext_"):].split("_")[0])]}


def glb_nodes(path):
    b = path.read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + n])
    out = {}
    for nd in j["nodes"]:
        if "mesh" not in nd:
            continue
        acc = j["accessors"][j["meshes"][nd["mesh"]]["primitives"][0]["attributes"]["POSITION"]]
        out[nd.get("name", "")] = (nd, acc["min"], acc["max"])
    return out


def empty(name, loc, face=None):
    ob = bpy.data.objects.new(name, None)
    ob.location = (loc[0], loc[1], loc[2] if len(loc) > 2 else 0.0)
    if face:
        ob.rotation_euler = (0, 0, math.atan2(face[0], -face[1]))          # its -Y axis along face
    bpy.context.scene.collection.objects.link(ob)
    return ob


def prepare(god):
    """The .blend's objects, named as export_scene.py and the #134 links want (in memory only)."""
    exp = bpy.data.collections.get("Export")
    if exp:
        for ob in list(exp.all_objects):
            bpy.data.objects.remove(ob, do_unlink=True)
    obs = bpy.data.objects
    for door, at, arrive, face in DOORS[god]:
        link = obs.get(f"Link_{door}")
        arr = obs.get(f"Arrive_{door}")
        if at == "bed":          # Hypnos: F beside the bed, on the floor, west of its collider, at the middle of its length
            col = obs["COL_HY-05_bed"]
            pts = [col.matrix_world @ Vector(c) for c in col.bound_box]
            x0 = min(p.x for p in pts)
            yc = (min(p.y for p in pts) + max(p.y for p in pts)) / 2
            at, arrive = (x0 - 0.35, yc), (x0 - 1.15, yc)
            link.location = (at[0], at[1], 0.0)
        elif at is not None and link is not None:          # the builder's F spot, moved clear of the art
            link.location = (at[0], at[1], 0.0)
        elif at is not None:
            link = empty(f"Link_{door}", at)
        assert link is not None, f"no Link_{door}"
        if isinstance(arrive, str):
            arrive = tuple(obs[arrive].matrix_world.translation)[:2]
        if arrive is not None:
            assert arr is None, f"Arrive_{door} is already there"
            arr = empty(f"Arrive_{door}", arrive, face)
        assert arr is not None, f"no Arrive_{door}"
        for k in ("to_scene", "to_arrive"):          # the other side is the greybox builder's PAIRS now
            if k in link.keys():
                del link[k]
    for marker, (door, *_) in zip(("Marker_Entrance", "Marker_Exit"), DOORS[god]):
        obs[marker].location = obs[f"Link_{door}"].location.copy()
    stray = obs.get("Arrive_Oneiros_S")          # the ivory loop lands at Arrive_Oneiros_In (PAIRS): the same point, not a door
    if stray:
        bpy.data.objects.remove(stray, do_unlink=True)
    bpy.context.view_layer.update()          # the new and moved empties' world matrices, which collect() reads


def doors_from_glb(god, doc):
    """Each leaf's width, height and closed yaw from its GLB node: the yaw the node stands at (three's rotation.y), the width along its mesh."""
    nodes = glb_nodes(ROOT / f"world/rdwe_god_{god}.glb")
    ids = [d for d, *_ in DOORS[god]]
    for d in doc["doors"]:
        nd, mn, mx = nodes[d["name"]]
        q = nd.get("rotation", [0, 0, 0, 1])
        assert abs(q[0]) < 1e-6 and abs(q[2]) < 1e-6, f"{d['name']}: not a pure yaw"
        d["closed_yaw_deg"] = round(math.degrees(2 * math.atan2(q[1], q[3])), 1) + 0.0
        d["width"] = round(max(mx[0] - mn[0], mx[2] - mn[2]), 3)
        d["height"] = round(mx[1], 3)
        door = d["name"][len("DoorLeaf_"):]
        d["exit"] = next((i for i in ids if door == i or door.startswith(i + "_")), door)


STATES = ("open", "ajar", "closed")
ZONE_KINDS = ("water", "safe", "restricted", "trigger", "hazard")


def tidy(god, doc):
    """What the page's format (tools/worlddoc.mjs) asks of the builders' free text, keeping the text: a leaf's state is open, ajar or closed
    (the builder's words go to `state_note`); a zone of another kind is a trigger (its name keeps what it is for); the bed's spot stands on the
    floor at its link (the mattress point stays in `on`). Oneiros's two gate passages get the floor box the builder left out (the room's floor
    box stops at the north wall), so the walker who steps through a gate has a floor."""
    for d in doc["doors"]:
        words = str(d["state"])
        st = next((s for s in STATES if words.startswith(s)), "closed")
        if words != st:
            d["state"], d["state_note"] = st, words
    for z in doc["zones"]:
        if z["kind"] not in ZONE_KINDS:
            z["kind"] = "trigger"
    for sp in doc["spots"]:
        if sp["name"] == "Spot_bed":
            at = next(l["at"] for l in doc["links"] if l["door"] == "Hypnos_Bed")
            sp["on"] = sp["position"]
            sp["position"] = list(at)
    if god == "oneiros":
        box = {c["s"]: c for c in doc["colliders"]}
        for gate in ("ivory", "horn"):
            w, e = box[f"passage_{gate}_W"], box[f"passage_{gate}_E"]
            doc["colliders"].append({"s": f"passage_{gate}_floor", "min": [w["max"][0], -0.2, w["min"][2]], "max": [e["min"][0], 0.0, w["max"][2]]})


def export(god):
    scene = f"rdwe_god_{god}"
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / f"blender/scenes/{scene}.blend"))
    prepare(god)
    doc = export_scene.collect(scene)
    doors_from_glb(god, doc)
    tidy(god, doc)
    off = []
    for pre, setof in OFF.get(god, []):
        for c in [c for c in doc["colliders"] if ("COL_" + c["s"]).startswith(pre)]:
            doc["colliders"].remove(c)
            off.append({**c, "set": setof("COL_" + c["s"])})
    keys = list(doc)
    doc["colliders_off"] = off
    doc = {k: doc[k] for k in keys[:2] + ["colliders_off"] + keys[2:]}
    path = ROOT / f"world/{scene}.json"
    path.write_text(json.dumps(doc, indent=1) + "\n")
    print(f"EXPORT_SCENE {path.name}: {len(doc['colliders'])} colliders (+{len(off)} off at load), {len(doc['doors'])} doors, "
          f"{len(doc['markers'])} markers, {len(doc['links'])} links ({', '.join(l['door'] for l in doc['links'])}), {len(doc['zones'])} zones, "
          f"{len(doc['spots'])} spots")


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = a[a.index("--only") + 1].split(",") if "--only" in a else GODS
    for g in only:
        export(g)
