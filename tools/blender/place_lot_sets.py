"""Moves the Overworld's two lot sets into the parking lot's frame: world/table_and_chairs.glb and world/bus_station.glb, plain Python.

    python tools/blender/place_lot_sets.py            (both sets; run it after packing either set again with pack_scene.py)
    python tools/blender/place_lot_sets.py --check    (exit 1 when a set's GLB does not stand where the greybox's ATTACH puts it)

The two sets stay part of the lot (docs/BLENDER_AREAS.md, section 4): their colliders are in world/parking_lot.json (Set_<set>_<name>, the greybox's
lot_set_colliders), and the page draws their art by listing the GLB with the lot's (the manifest's `files`), which it loads where it stands.
dress_overworld.py builds each set in its own frame (its table, or its platform, at the origin, floor y 0), so this gives each GLB one root node,
Set_<set>, whose translation is the set's place in the lot (ATTACH: the table's centre at (-8, 9.6, 41), the station's at (-46, 9.6, 46)), with
the set's own nodes under it. Only the GLB's JSON chunk changes: the binary chunk (every mesh, UV and texture) is copied byte for byte, and
nothing is decimated or moved inside the set. Running it again sets the same translation (it does not move a placed set twice).
glTF is y up with the game's axes: a game point (x, y, z) is the glTF point (x, y, z).
"""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/blender"))
import build_overworld_greybox as G      # noqa: E402  the layout model (pure Python): ATTACH, SET_PREFIX

GLB_MAGIC, JSON_T, BIN_T = 0x46546C67, 0x4E4F534A, 0x004E4942


def read_glb(path):
    b = Path(path).read_bytes()
    magic, ver, total = struct.unpack_from("<III", b, 0)
    assert magic == GLB_MAGIC and ver == 2 and total == len(b), f"{path}: not a glTF 2 binary"
    chunks, off = [], 12
    while off < total:
        ln, typ = struct.unpack_from("<II", b, off)
        chunks.append((typ, b[off + 8:off + 8 + ln]))
        off += 8 + ln
    assert chunks[0][0] == JSON_T, f"{path}: the first chunk is not JSON"
    return json.loads(chunks[0][1]), chunks[1:]


def write_glb(path, doc, rest):
    js = json.dumps(doc, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    body = struct.pack("<II", len(js), JSON_T) + js
    for typ, data in rest:
        body += struct.pack("<II", len(data), typ) + data
    Path(path).write_bytes(struct.pack("<III", GLB_MAGIC, 2, 12 + len(body)) + body)


def root_of(doc, sid):
    """The set's placement node, when the GLB has one: the scene's only root, named Set_<set>."""
    sc = doc["scenes"][doc.get("scene", 0)]
    if len(sc["nodes"]) == 1 and doc["nodes"][sc["nodes"][0]].get("name") == f"{G.SET_PREFIX}{sid}":
        return sc["nodes"][0]
    return None


def place(sid):
    sc, off, yaw = G.ATTACH[sid]
    assert sc == "parking_lot" and yaw == 0.0, f"{sid}: only a set in parking_lot at yaw 0 is placed"
    path = ROOT / f"world/{sid}.glb"
    doc, rest = read_glb(path)
    scene = doc["scenes"][doc.get("scene", 0)]
    r = root_of(doc, sid)
    if r is None:
        doc["nodes"].append({"name": f"{G.SET_PREFIX}{sid}", "children": list(scene["nodes"])})
        r = len(doc["nodes"]) - 1
        scene["nodes"] = [r]
    doc["nodes"][r]["translation"] = [float(v) for v in off]
    doc["nodes"][r]["extras"] = {"placed_in": sc, "note": "the set's place in the lot (build_overworld_greybox.py ATTACH)"}
    write_glb(path, doc, rest)
    doc2, rest2 = read_glb(path)
    assert [d for _, d in rest2] == [d for _, d in rest], "the binary chunk changed"
    print(f"{path.relative_to(ROOT).as_posix()}: root {G.SET_PREFIX}{sid} at {tuple(off)} over {len(doc['nodes'][r]['children'])} nodes; "
          f"binary chunk unchanged ({sum(len(d) for _, d in rest)} bytes)")


def check():
    bad = []
    for sid, (_sc, off, _yaw) in G.ATTACH.items():
        doc, _ = read_glb(ROOT / f"world/{sid}.glb")
        r = root_of(doc, sid)
        t = doc["nodes"][r].get("translation") if r is not None else None
        ok = t is not None and all(abs(t[i] - off[i]) < 1e-6 for i in range(3))
        print(f"{'PASS' if ok else 'FAIL'}  world/{sid}.glb stands at {t} in parking_lot (ATTACH {tuple(off)})")
        bad += [] if ok else [sid]
    return not bad


if __name__ == "__main__":
    if "--check" in sys.argv:
        sys.exit(0 if check() else 1)
    for s in G.ATTACH:
        place(s)
