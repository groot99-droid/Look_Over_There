"""`street_of_jobs`, last step, in plain Python (needs Pillow): world/street_of_jobs.glb from the City's kit GLBs, placed, and this scene's own art.

    python tools/blender/jobs_pack.py [--work work/jobs] [--quality 90]

Reads <work>/street_of_jobs_own_raw.glb (the viaduct, the edge rows and the back lot, exported by tools/blender/build_jobs_greybox.py) and
world/kit/street_segment.glb, bus_stop.glb and depot_yard.glb, unchanged, and writes one GLB:
  - each kit's meshes, materials and textures once, shared by its placements (the three segments draw one segment's meshes three times);
  - each placement's nodes with the placement (build_jobs_greybox.PLACEMENTS: `at` and `yaw`) folded into its top-level nodes (and written in their
    extras as `placed`; a slot's node also gets `street`: its z0, z1 and door_z in this scene's frame, the street's), and every node named
    <name>_<suffix>, as tools/blender/kit_place.py names the layout: slot_W of segment s1 is `slot_W_s1` (its link `slot_W_s1`), the depot's gate
    leaves `Leaf_depot_gate_W_41` and `Leaf_depot_gate_E_41` (its doors `DoorLeaf_depot_gate_W_41`, `..._E_41`), the truck `trash_truck_41`;
  - the kits' materials keep their `aomap` extras (world/lightmaps/kit_*.webp: a segment is the same mesh with the same second UV set wherever it
    stands, so its bake holds); this scene's own materials are not baked (lit by the page's sun and sky, as the street's unbaked ones);
  - the own art's textures re-encoded as WebP (tools/webp_glb.py).
"""
import copy
import json
import math
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_jobs_greybox as G  # noqa: E402  (pure Python at import)


def read_glb(p):
    b = Path(p).read_bytes()
    assert b[:4] == b"glTF"
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + n])
    rest = b[20 + n:]
    bl = struct.unpack("<I", rest[:4])[0]
    assert rest[4:8] == b"BIN\x00"
    return j, rest[8:8 + bl]


def write_glb(p, j, binc):
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    binc = bytes(binc) + b"\x00" * (-len(binc) % 4)
    body = struct.pack("<I", len(js)) + b"JSON" + js + struct.pack("<I", len(binc)) + b"BIN\x00" + binc
    Path(p).write_bytes(b"glTF" + struct.pack("<II", 2, 12 + len(body)) + body)


def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]


class Merge:
    def __init__(s):
        s.j = {"asset": {"version": "2.0", "generator": "tools/blender/jobs_pack.py"}, "scene": 0, "scenes": [{"name": G.SID, "nodes": []}],
               "nodes": [], "meshes": [], "materials": [], "textures": [], "images": [], "samplers": [], "accessors": [], "bufferViews": [],
               "buffers": [{"byteLength": 0}]}
        s.bin = bytearray()
        s.used, s.req = set(), set()

    def add_source(s, j, binc):
        """Appends a GLB's data (not its nodes); returns the index maps."""
        assert not j.get("skins") and not j.get("animations") and len(j["buffers"]) == 1
        off = {k: len(s.j[k]) for k in ("meshes", "materials", "textures", "images", "samplers", "accessors", "bufferViews")}
        for v in j["bufferViews"]:
            while len(s.bin) % 4:
                s.bin.append(0)
            o = v.get("byteOffset", 0)
            nv = dict(v, buffer=0, byteOffset=len(s.bin))
            s.bin += binc[o:o + v["byteLength"]]
            s.j["bufferViews"].append(nv)
        for a in j["accessors"]:
            na = dict(a)
            if "bufferView" in na:
                na["bufferView"] += off["bufferViews"]
            assert "sparse" not in na
            s.j["accessors"].append(na)
        for im in j.get("images", []):
            s.j["images"].append(dict(im, bufferView=im["bufferView"] + off["bufferViews"]))
        s.j["samplers"] += copy.deepcopy(j.get("samplers", []))
        for t in j.get("textures", []):
            nt = copy.deepcopy(t)
            if "source" in nt:
                nt["source"] += off["images"]
            if "sampler" in nt:
                nt["sampler"] += off["samplers"]
            for e in nt.get("extensions", {}).values():
                if "source" in e:
                    e["source"] += off["images"]
            s.j["textures"].append(nt)

        def fix_tex(o):
            if isinstance(o, dict):
                for k, v in o.items():
                    if k.endswith("Texture") and isinstance(v, dict) and "index" in v:
                        v["index"] += off["textures"]
                    fix_tex(v)
            elif isinstance(o, list):
                for v in o:
                    fix_tex(v)
        for m in j.get("materials", []):
            nm = copy.deepcopy(m)
            fix_tex(nm)
            nm["name"] = nm.get("name", "").split(".")[0]          # Blender's .001 copies: the page switches Window_Lit, Lamp_Emit by name
            s.j["materials"].append(nm)
        for me in j["meshes"]:
            nme = copy.deepcopy(me)
            for pr in nme["primitives"]:
                pr["attributes"] = {k: v + off["accessors"] for k, v in pr["attributes"].items()}
                if "indices" in pr:
                    pr["indices"] += off["accessors"]
                if "material" in pr:
                    pr["material"] += off["materials"]
                assert "targets" not in pr
            s.j["meshes"].append(nme)
        s.used |= set(j.get("extensionsUsed", []))
        s.req |= set(j.get("extensionsRequired", []))
        return off

    def add_nodes(s, j, off, suffix=None, at=(0.0, 0.0, 0.0), yaw_deg=0.0, kit=None):
        """Copies the source scene's node trees, the placement folded into each root."""
        a = math.radians(yaw_deg)
        q = [0.0, math.sin(a / 2), 0.0, math.cos(a / 2)]
        c, sn = math.cos(a), math.sin(a)

        def copy_node(i):
            n = copy.deepcopy(j["nodes"][i])
            if "mesh" in n:
                n["mesh"] += off["meshes"]
            assert "matrix" not in n and "skin" not in n and "camera" not in n
            if suffix:
                n["name"] = f"{n.get('name', 'node')}_{suffix}"
            kids = n.pop("children", [])
            k = len(s.j["nodes"])
            s.j["nodes"].append(n)
            if kids:
                n["children"] = [copy_node(ch) for ch in kids]
            return k
        roots = []
        for i in j["scenes"][j.get("scene", 0)]["nodes"]:
            k = copy_node(i)
            n = s.j["nodes"][k]
            t = n.get("translation", [0.0, 0.0, 0.0])
            # three.js rotation.y = yaw: (x, z) -> (x cos + z sin, -x sin + z cos), then moved by `at`
            n["translation"] = [round(at[0] + t[0] * c + t[2] * sn, 6), round(at[1] + t[1], 6), round(at[2] - t[0] * sn + t[2] * c, 6)]
            if yaw_deg:
                n["rotation"] = [round(v, 9) for v in qmul(q, n.get("rotation", [0.0, 0.0, 0.0, 1.0]))]
            if n["translation"] == [0.0, 0.0, 0.0]:
                del n["translation"]
            if suffix:
                ex = n.setdefault("extras", {})
                ex["placed"] = {"kit": kit, "at": list(at), "yaw_deg": yaw_deg}
                if "slot" in ex and not yaw_deg:          # the slot in the street's frame: what a shared/city.js BUILDINGS entry would carry
                    ex["street"] = {"z0": round(at[2] + ex["z0"], 3), "z1": round(at[2] + ex["z1"], 3), "door_z": round(at[2] + ex["door_z"], 3),
                                    "front_x": ex["front_x"]}
            roots.append(k)
        s.j["scenes"][0]["nodes"] += roots
        return roots

    def finish(s):
        s.j["buffers"][0]["byteLength"] = len(s.bin) + (-len(s.bin) % 4)
        if s.used:
            s.j["extensionsUsed"] = sorted(s.used)
        if s.req:
            s.j["extensionsRequired"] = sorted(s.req)
        for k in ("textures", "images", "samplers"):
            if not s.j[k]:
                del s.j[k]
        return s.j, s.bin


def main(argv):
    work = Path(argv[argv.index("--work") + 1]) if "--work" in argv else ROOT / "work/jobs"
    q = argv[argv.index("--quality") + 1] if "--quality" in argv else "90"
    raw = work / f"{G.SID}_own_raw.glb"
    assert raw.exists(), "run build_jobs_greybox.py in Blender first"
    with tempfile.TemporaryDirectory() as td:
        webp = Path(td) / "own.glb"
        subprocess.run([sys.executable, str(ROOT / "tools/webp_glb.py"), str(raw), str(webp), q], check=True, stdout=subprocess.DEVNULL)
        own = read_glb(webp)
    M = Merge()
    off = M.add_source(*own)
    for m in M.j["materials"]:
        m.pop("extras", None)
    M.add_nodes(own[0], off)
    loaded = {}
    for piece, suffix, at, yaw in G.PLACEMENTS:
        if piece not in loaded:
            src = read_glb(ROOT / f"world/kit/{piece}.glb")
            loaded[piece] = (src[0], M.add_source(*src))
        j, o = loaded[piece]
        M.add_nodes(j, o, suffix=suffix, at=at, yaw_deg=yaw, kit=piece)
    j, binc = M.finish()
    out = ROOT / f"world/{G.SID}.glb"
    write_glb(out, j, binc)
    tris = 0
    for me in j["meshes"]:
        for pr in me["primitives"]:
            tris += j["accessors"][pr["indices"]]["count"] // 3
    drawn = 0
    def count(i):
        n = j["nodes"][i]
        return (1 if "mesh" in n else 0) + sum(count(k) for k in n.get("children", []))
    drawn = sum(count(i) for i in j["scenes"][0]["nodes"])
    print(f"{out.relative_to(ROOT).as_posix()}: {out.stat().st_size / 1e6:.2f} MB, {len(j['nodes'])} nodes ({drawn} drawn meshes), "
          f"{len(j['meshes'])} meshes ({tris} triangles stored), {len(j['materials'])} materials, {len(j.get('images', []))} images")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
