"""`street_of_jobs` (docs/BLENDER_AREAS.md, section 5, "The City's extras"): Hallam Row's growing street, the manifest's `jobs` area, built from the
City's kits (world/kit/street_segment, bus_stop and depot_yard, made by tools/blender/build_city_kits.py) and a little art of its own.

    blender -b --factory-startup --python tools/blender/build_jobs_greybox.py -- [--no-render] [--work work/jobs]
    python tools/blender/jobs_pack.py [--work work/jobs]        then: world/street_of_jobs.glb (the kits' GLBs placed, and this scene's own art)

The street (`street`, code-first: shared/city.js, tools/make_street.mjs) ends at the railway viaduct, its north edge wall (z -150). This scene is
the Row going on north of it, IN THE STREET'S OWN FRAME (metres, y up, north = -z, x the street's x, floor y 0), so every number here is a street
number: a slot's door z is the z a `shared/city.js` BUILDINGS entry would carry. You come in through the gate in the viaduct's road arch.

    z -150 .. -158   the viaduct, 8 m deep; its road arch is a tunnel with the gate at its south end (the street's side of it)
    z -158 .. -278   three street segments, each 40 m with two job slots (six in all), placed with yaw 0 so the lamps run every 20 m
    z -278           the north edge: a row of back-street buildings across the end, the road closed by a steel gate (moved north when the
                     street grows: add a segment to SEGMENTS and the edge goes with END_Z)
    x +-60           the edge rows, as the street's (x 30 to 60 is back-lot concrete, the kits' yards stop at +-30)

The bus stop and the depot yard, and why there (KITS below; a kit point (x, z) lands at (at.x + x cos yaw + z sin yaw, at.z - x sin yaw + z cos yaw)):
  - bus_stop  at (7, 0, -176.2), yaw 0: on the east sidewalk in the first segment's 4 m gap between slot_E (z -160 to -174) and the filler
              (z -178 to -196), the only stretch of the east sidewalk near the way in with no building front at x 8 for the shelter's side panel
              (x 8.08 to 8.22); the same yaw and the same x as the street's own stop (BUS_STREET.shelter (7, 5)), so the shelter, the bench and
              the pole stand as they do there: back to the north, the pole by the kerb at x 5.45, 1.8 m clear of the lamp at z -178.
  - depot_yard at (-30, 0, -180), yaw 90: the yard (x -30 to -54, z -168 to -192) behind the first segment's west side, its gate facing east down
              the 4 m gap between the filler (z -160 to -178) and slot_W (z -182 to -196): the truck's way out is a straight 22 m run at z -180 to
              the road, as the kit README's placement behind 41 on the street (z -50, the gap between 41 and wfill1). At x -30, not -26, so
              the yard's floor meets the segment's yard (which ends at x -30) edge to edge instead of lying over it (two floors at y 0 would
              flicker), and its back wall (x -54) clears the edge row (x -60) by 6 m of back lot.

Coordinates are GAME coordinates; Blender (x, y, z) is game (x, -z, y). Nothing here touches the manifest, index.html or shared/: the joins onto
the street are tools/blender/wire_scenes.py's JOINS (city.street.viaduct>jobs and jobs.street_of_jobs.street).
"""
import json
import math
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SID = "street_of_jobs"
EYE = 1.55

# ---------------------------------------------------------------- the plan (pure Python: tools/blender/wire_scenes.py and jobs_pack.py import it)
VIADUCT_S, VIADUCT_N = -150.0, -158.0          # the viaduct's street face (the street's Wall_N, z -151 to -150) and its north face
GATE_Z = -151.0                                 # the road arch's gate, at the tunnel's south end
SEG_LEN = 40.0
SEGMENTS = [("s1", (0.0, 0.0, -158.0), 0.0), ("s2", (0.0, 0.0, -198.0), 0.0), ("s3", (0.0, 0.0, -238.0), 0.0)]
END_Z = SEGMENTS[-1][1][2] - SEG_LEN            # -278: the north edge
EDGE_X = 60.0                                   # the edge rows' faces (the street's WORLD.x)
KITS = [                                        # (piece, suffix, at, yaw_deg): the kit pieces besides the segments
    ("bus_stop", "north", (7.0, 0.0, -176.2), 0.0),
    ("depot_yard", "41", (-30.0, 0.0, -180.0), 90.0),
]
PLACEMENTS = [("street_segment", s, at, yaw) for s, at, yaw in SEGMENTS] + KITS
SKIP = {"bus_stop": {"COL_Edge_Ground_host"}}   # the kit's own stand-in floor: dropped when placing (its README)
DEPOT_RECT = (-54.0, -30.0, -192.0, -168.0)     # x0, x1, z0, z1 of the depot yard in this frame

# the way in and out: F in front of the arch's gate, arrive a metre further in, facing up the street
LINK_STREET = {"door": "street", "at": (0.0, 0.0, -151.6), "arrive": (0.0, 0.0, -152.6), "face": (0.0, -1.0)}
SPAWN = (0.0, 0.0, -163.0)


class Scene:
    def __init__(s, sid, title, levels=(0.0,)):
        s.id, s.title, s.levels = sid, title, list(levels)


def street_of_jobs():
    return Scene(SID, "Hallam Row, the street of jobs (north of the viaduct)")


SCENES = {SID: street_of_jobs}
# one scene: no pairs inside the set. Its joins onto the street (code-first) are wire_scenes.py JOINS.
PAIRS = []
OUTSIDE = {
    (SID, "street"): "city.street, the viaduct's road arch (F at (0, -149.4) on the street, arrive (0, -148.6) facing south): wire_scenes.py JOINS",
    **{(SID, f"slot_{side}_{s}"): f"a job addon's door, segment {s}'s slot_{side}: planned until its job is unlocked (shared/city.js BUILDINGS)"
       for s, _, _ in SEGMENTS for side in "WE"},
    (SID, "bus_stop_north"): "the bus: a second stop on Hallam Row, planned (the bus has one stop on the street today, BUS_STREET)",
}


def kit_xz(at, yaw_deg, x, z):
    a = math.radians(yaw_deg)
    return at[0] + x * math.cos(a) + z * math.sin(a), at[2] - x * math.sin(a) + z * math.cos(a)


# ---------------------------------------------------------------- Blender
def B(p):
    from mathutils import Vector
    return Vector((p[0], -p[2], p[1]))


class Parts:
    """Meshes by name, built from quads in game coordinates with explicit UVs (metres over the texture's size)."""

    def __init__(s):
        s.meshes = {}           # name -> (material, verts, faces, uvs)

    def get(s, name, mat):
        if name not in s.meshes:
            s.meshes[name] = (mat, [], [], [])
        return s.meshes[name]

    def quad(s, name, mat, pts, nrm, uv):
        m = s.get(name, mat)
        p = [tuple(map(float, q)) for q in pts]
        e1 = [p[1][i] - p[0][i] for i in range(3)]
        e2 = [p[2][i] - p[0][i] for i in range(3)]
        n = (e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0])
        if sum(n[i] * nrm[i] for i in range(3)) < 0:
            p, uv = p[::-1], uv[::-1]
        k = len(m[1])
        m[1].extend(p)
        m[2].append(tuple(range(k, k + len(p))))
        m[3].append(list(uv))

    def poly(s, name, mat, pts, nrm, uv):
        s.quad(name, mat, pts, nrm, uv)

    def wall(s, name, mat, a, b, y0, y1, nrm, tu, tv, u0=0.0):
        """A vertical quad from (x, z) a to b, y0 to y1."""
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        s.quad(name, mat, [(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], nrm,
               [(u0, y0 / tv), (u0 + L / tu, y0 / tv), (u0 + L / tu, y1 / tv), (u0, y1 / tv)])

    def flat(s, name, mat, x0, x1, z0, z1, y, tile, up=True):
        s.quad(name, mat, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], (0, 1 if up else -1, 0),
               [(x0 / tile, z0 / tile), (x1 / tile, z0 / tile), (x1 / tile, z1 / tile), (x0 / tile, z1 / tile)])

    def box(s, name, mat, mn, mx, tile=1.0, skip=()):
        x0, y0, z0 = mn
        x1, y1, z1 = mx
        F = {"+x": ([(x1, y0, z0), (x1, y0, z1), (x1, y1, z1), (x1, y1, z0)], (1, 0, 0), (z1 - z0, y1 - y0)),
             "-x": ([(x0, y0, z1), (x0, y0, z0), (x0, y1, z0), (x0, y1, z1)], (-1, 0, 0), (z1 - z0, y1 - y0)),
             "+z": ([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), (x1 - x0, y1 - y0)),
             "-z": ([(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], (0, 0, -1), (x1 - x0, y1 - y0)),
             "+y": ([(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], (0, 1, 0), (x1 - x0, z1 - z0)),
             "-y": ([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), (x1 - x0, z1 - z0))}
        for k, (pts, n, (w, h)) in F.items():
            if k in skip:
                continue
            s.quad(name, mat, pts, n, [(0, 0), (w / tile, 0), (w / tile, h / tile), (0, h / tile)])


# own materials: (texture or None, colour, roughness, emit strength). Textures are the street's (blender/textures/street, claude/blender-street)
# and the City kits' copies of them (blender/textures/city_kits), unchanged.
MATS = {
    "Viaduct_Brick": ("street/brick_dark.jpg", (0.95, 0.9, 0.88), 0.9, 0.0),
    "Edge_Ground": ("street/edge_ground.jpg", (1, 1, 1), 0.85, 0.0),
    "Edge_Upper_A": ("street/edge_upper_a.jpg", (1, 1, 1), 0.85, 0.0),
    "Edge_Upper_B": ("street/edge_upper_b.jpg", (1, 1, 1), 0.85, 0.0),
    "Edge_Upper_C": ("street/edge_upper_c.jpg", (1, 1, 1), 0.85, 0.0),
    "Edge_Gate": ("street/gate.jpg", (1, 1, 1), 0.6, 0.0),
    "Backlot_Concrete": ("city_kits/concrete.jpg", (0.85, 0.85, 0.85), 0.92, 0.0),
    "Road_Asphalt": ("city_kits/road_asphalt.jpg", (1, 1, 1), 0.9, 0.0),
    "Trim_Stone": ("city_kits/concrete.jpg", (1, 1, 1), 0.85, 0.0),
    "Roof_Felt": (None, (0.05, 0.05, 0.055), 0.95, 0.0),
    "Window_Lit": ("street/window_lit.jpg", (1, 1, 1), 0.4, 2.2),
}
EDGE_BAY, EDGE_FLOOR = 3.4, 3.6                 # the street's edge rows: their textures are two bays by one floor
EDGE_TEX_W = 2 * EDGE_BAY


def build_viaduct(P, cols):
    """The viaduct's north face, as the street's south face (build_street.py build_viaduct): blind arches every 10 m, the one over the road
    a tunnel through to the gate. Colliders: Viaduct_W, Viaduct_E (the deck either side of the tunnel), Viaduct_Gate, Ground_Tunnel."""
    zf, zb = VIADUCT_N, VIADUCT_S
    x0, x1 = -EDGE_X - 1, EDGE_X + 1
    H, span, spring = 14.4, 7.6, 5.0
    rad = span / 2
    centres = [-50.0 + 10.0 * i for i in range(11)]
    edges = [x0] + [v for c in centres for v in (c - rad, c + rad)] + [x1]
    seg = 10
    nz = (0, 0, -1)
    tb = 2.5                                     # brick texture: 2.5 m
    for j, c in enumerate(centres):
        tunnel = abs(c) < 1e-6
        name = f"Viaduct_{j:02d}"
        piers = [(edges[2 * j], edges[2 * j + 1])] + ([(edges[-2], edges[-1])] if j == len(centres) - 1 else [])
        for a, b in piers:
            P.wall(name, "Viaduct_Brick", (a, zf), (b, zf), 0.0, H, nz, tb, tb, u0=a / tb)
        # a 1 cm sliver of the deck's back face (the street side), full height, so the piece's box spans the deck's depth (the layout check is on boxes)
        a = edges[2 * j]
        P.wall(name, "Viaduct_Brick", (a, zb), (a + 0.01, zb), 0.0, H, (0, 0, 1), tb, tb)
        arch = [(c + rad * math.cos(math.pi * (1 - t / seg)), spring + rad * math.sin(math.pi * (1 - t / seg))) for t in range(seg + 1)]
        d = (zb - zf) if tunnel else 0.45
        over = f"Viaduct_Tunnel_Arch" if tunnel else name
        for (xa, ya), (xb, yb) in zip(arch[:-1], arch[1:]):           # the spandrel over the arch, and the soffit
            P.quad(over, "Viaduct_Brick", [(xa, ya, zf), (xb, yb, zf), (xb, H, zf), (xa, H, zf)], nz,
                   [(xa / tb, ya / tb), (xb / tb, yb / tb), (xb / tb, H / tb), (xa / tb, H / tb)])
            L = math.hypot(xb - xa, yb - ya)
            P.quad(over, "Viaduct_Brick", [(xa, ya, zf), (xb, yb, zf), (xb, yb, zf + d), (xa, ya, zf + d)], (c - (xa + xb) / 2, spring - (ya + yb) / 2, 0),
                   [(0, 0), (L / tb, 0), (L / tb, d / tb), (0, d / tb)])
        # the jambs: the west one with this bay's pier, the east one with the next bay (whose pier starts at c + rad)
        P.wall(name, "Viaduct_Brick", (c - rad, zf), (c - rad, zf + d), 0.0, spring, (1, 0, 0), tb, tb)
        nxt = f"Viaduct_{j + 1:02d}" if j + 1 < len(centres) else name
        P.wall(nxt, "Viaduct_Brick", (c + rad, zf + d), (c + rad, zf), 0.0, spring, (-1, 0, 0), tb, tb)
        poly = [(c - rad, 0.0), (c + rad, 0.0), (c + rad, spring)] + [p for p in reversed(arch[1:-1])] + [(c - rad, spring)]
        if tunnel:
            # the gate closes the tunnel's south end (its face toward the player, -z), with a sliver at the deck's street face for its box
            P.poly("Viaduct_Gate", "Edge_Gate", [(px, py, GATE_Z) for px, py in poly], nz, [((px - c + rad) / span, py / (spring + rad)) for px, py in poly])
            P.wall("Viaduct_Gate", "Edge_Gate", (c - rad, zb), (c - rad + 0.01, zb), 0.0, spring + rad, (0, 0, 1), 1, 1)
            # the soffit's last strip meets the gate: the arch piece's spandrel at the gate's top is the deck over it (z -151 to -150)
            for (xa, ya), (xb, yb) in zip(arch[:-1], arch[1:]):
                P.quad("Viaduct_Tunnel_Arch", "Viaduct_Brick", [(xa, ya, zb), (xb, yb, zb), (xb, H, zb), (xa, H, zb)], (0, 0, 1),
                       [(xa / tb, ya / tb), (xb / tb, yb / tb), (xb / tb, H / tb), (xa / tb, H / tb)])
            P.flat("Tunnel_Road", "Road_Asphalt", c - rad, c + rad, zf, GATE_Z, 0.0, 4.0)
            P.wall("Tunnel_Road", "Road_Asphalt", (c - rad, GATE_Z), (c + rad, GATE_Z), -1.0, 0.0, (0, 0, 1), 4.0, 4.0)
        else:
            P.poly(name, "Viaduct_Brick", [(px, py, zf + d) for px, py in poly], nz, [(px / tb, py / tb) for px, py in poly])
        P.box("Viaduct_Trim", "Trim_Stone", (c - 0.25, spring + rad - 0.05, zf - 0.05), (c + 0.25, spring + rad + 0.55, zf), skip=("+z",))
    cuts = [x0] + [c + 5.0 for c in centres[:-1]] + [x1]
    for a, b in zip(cuts[:-1], cuts[1:]):
        P.box("Viaduct_Trim", "Trim_Stone", (a, 12.6, zf - 0.18), (b, 12.95, zf), skip=("+z",))
        P.box("Viaduct_Trim", "Trim_Stone", (a, H, zf - 0.12), (b, H + 0.12, zb + 0.0))
    t = rad
    cols.append(("Viaduct_W", (x0, 0.0, zf), (-t, H, zb)))
    cols.append(("Viaduct_E", (t, 0.0, zf), (x1, H, zb)))
    cols.append(("Viaduct_Gate", (-t, 0.0, GATE_Z), (t, H, zb)))
    cols.append(("Ground_Tunnel", (-t, -1.0, zf), (t, 0.0, GATE_Z)))


def edge_segments(rng, s_lo, s_hi):
    out, s = [], s_lo
    while s < s_hi - 1e-6:
        n = rng.randint(4, 8)
        s1 = min(s_hi, s + n * EDGE_BAY)
        if s_hi - s1 < 2 * EDGE_BAY:
            s1 = s_hi
        hfl = rng.randint(3, 6)
        out.append((s, s1, EDGE_FLOOR * (hfl + 1) + 0.6, "ABC"[rng.randrange(3)]))
        s = s1
    return out


def build_edges(P, cols):
    """The edge rows (as the street's: build_street.py build_edges): back-street buildings 15 to 26 m tall facing in, a metre deep (their colliders),
    with painted windows, a few lit ones (`Window_Lit`, the page's switch) and the road's gate in the north row."""
    rows = {"W": (-EDGE_X, (1, 0, 0), END_Z, VIADUCT_N), "E": (EDGE_X, (-1, 0, 0), END_Z, VIADUCT_N), "N": (END_Z, (0, 0, 1), -EDGE_X - 1, EDGE_X + 1)}
    for side, (plane, nrm, s_lo, s_hi) in rows.items():
        rng = random.Random(f"jobs-edge-{side}")
        thick = 1.0

        def pt(sv, y, d=0.0):
            if side in ("W", "E"):
                return (plane - nrm[0] * d, y, sv)
            return (sv, y, plane - nrm[2] * d)
        segs = edge_segments(rng, s_lo, s_hi)
        for i, (s0, s1, H, st) in enumerate(segs):
            g, u = f"EdgeG_{side}{i:02d}", f"EdgeU_{side}{i:02d}"
            back = tuple(-v for v in nrm)
            P.quad(g, "Edge_Ground", [pt(s0, 0.0, thick), pt(s0 + 0.01, 0.0, thick), pt(s0 + 0.01, H, thick), pt(s0, H, thick)], back,
                   [(0, 0), (0.001, 0), (0.001, 0.001), (0, 0.001)])
            nb = int(math.ceil((s1 - s0) / EDGE_BAY - 1e-6))
            nf = int(round((H - 0.6 - EDGE_FLOOR) / EDGE_FLOOR))
            for k in range(nb):
                b0, b1 = s0 + k * EDGE_BAY, min(s1, s0 + (k + 1) * EDGE_BAY)
                uv0, uv1 = (k % 2) * 0.5, (k % 2) * 0.5 + 0.5 * (b1 - b0) / EDGE_BAY
                P.quad(g, "Edge_Ground", [pt(b0, 0.0), pt(b1, 0.0), pt(b1, EDGE_FLOOR), pt(b0, EDGE_FLOOR)], nrm, [(uv0, 0), (uv1, 0), (uv1, 1), (uv0, 1)])
                for f in range(nf):
                    y0, y1 = EDGE_FLOOR * (f + 1), EDGE_FLOOR * (f + 2)
                    P.quad(u, f"Edge_Upper_{st}", [pt(b0, y0), pt(b1, y0), pt(b1, y1), pt(b0, y1)], nrm, [(uv0, 0), (uv1, 0), (uv1, 1), (uv0, 1)])
                    if b1 - b0 > EDGE_BAY - 0.01 and rng.random() < 0.28:
                        c = (b0 + b1) / 2
                        P.quad(f"EdgeLit_{side}", "Window_Lit", [pt(c - 0.62, y0 + 0.98, -0.012), pt(c + 0.62, y0 + 0.98, -0.012),
                                                                 pt(c + 0.62, y0 + 2.38, -0.012), pt(c - 0.62, y0 + 2.38, -0.012)], nrm,
                               [(0, 0), (0.5, 0), (0.5, 0.5), (0, 0.5)])
                yt = EDGE_FLOOR * (nf + 1)
                P.quad(u, f"Edge_Upper_{st}", [pt(b0, yt), pt(b1, yt), pt(b1, H), pt(b0, H)], nrm, [(uv0, 0), (uv1, 0), (uv1, 0.12), (uv0, 0.12)])
            P.quad(f"EdgeTop_{side}{i:02d}", "Roof_Felt", [pt(s0, H, 0.0), pt(s1, H, 0.0), pt(s1, H, thick), pt(s0, H, thick)], (0, 1, 0),
                   [(0, 0), (1, 0), (1, 1), (0, 1)])
            for j, sv, ns in ((i - 1, s0, -1), (i + 1, s1, 1)):
                hn = segs[j][2] if 0 <= j < len(segs) else 0.0
                if hn < H:
                    ndir = (0, 0, ns) if side in ("W", "E") else (ns, 0, 0)
                    P.quad(u, f"Edge_Upper_{st}", [pt(sv, hn, 0.0), pt(sv, hn, thick), pt(sv, H, thick), pt(sv, H, 0.0)], ndir,
                           [(0, 0), (0.15, 0), (0.15, 0.3), (0, 0.3)])
            a, b = pt(s0, H - 0.25, -0.18), pt(s1, H + 0.05, 0.0)
            P.box(f"EdgeCope_{side}", "Trim_Stone", tuple(min(a[k], b[k]) for k in range(3)), tuple(max(a[k], b[k]) for k in range(3)))
        if side == "N":                                  # the road ends at a steel gate (the street's south end has the same)
            P.quad("EdgeGate_N", "Edge_Gate", [pt(-4.5, 0.0, -0.015), pt(4.5, 0.0, -0.015), pt(4.5, 4.6, -0.015), pt(-4.5, 4.6, -0.015)], nrm,
                   [(0, 0), (2, 0), (2, 1), (0, 1)])
    cols.append(("Wall_W", (-EDGE_X - 1, 0.0, END_Z), (-EDGE_X, 14.0, VIADUCT_N)))
    cols.append(("Wall_E", (EDGE_X, 0.0, END_Z), (EDGE_X + 1, 14.0, VIADUCT_N)))
    cols.append(("Wall_N", (-EDGE_X - 1, 0.0, END_Z - 1), (EDGE_X + 1, 14.0, END_Z)))


def build_backlot(P, cols):
    """The back lot from the kits' yards (x +-30) out to the edge rows (x +-60): flat concrete at y 0, a skirt down to y -1 at the row (hidden),
    cut round the depot yard."""
    dx0, dx1, dz0, dz1 = DEPOT_RECT
    pieces = [("Backlot_W_south", -EDGE_X, -30.0, dz1, VIADUCT_N), ("Backlot_W_depot", -EDGE_X, dx0, dz0, dz1),
              ("Backlot_W_north", -EDGE_X, -30.0, END_Z, dz0), ("Backlot_E", 30.0, EDGE_X, END_Z, VIADUCT_N)]
    for name, x0, x1, z0, z1 in pieces:
        P.flat(name, "Backlot_Concrete", x0, x1, z0, z1, 0.0, 4.0)
        xo = x0 if x0 < 0 else x1
        P.wall(name, "Backlot_Concrete", (xo, z0), (xo, z1), -1.0, 0.0, (1 if xo < 0 else -1, 0, 0), 4.0, 4.0)
        cols.append(("Ground_" + name, (x0, -1.0, z0), (x1, 0.0, z1)))


def material(name, spec):
    import bpy
    tex, col, rough, emit = spec
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    if tex:
        im = bpy.data.images.load(str(ROOT / "blender/textures" / tex), check_existing=True)
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = im
        if col != (1, 1, 1):
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            sock = lambda socks, ident: next(x for x in socks if x.identifier == ident)
            sock(mix.inputs, "Factor_Float").default_value = 1.0
            nt.links.new(tn.outputs["Color"], sock(mix.inputs, "A_Color"))
            sock(mix.inputs, "B_Color").default_value = (*col, 1.0)
            nt.links.new(sock(mix.outputs, "Result_Color"), bsdf.inputs["Base Color"])
        else:
            nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
        if emit:
            nt.links.new(tn.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = emit
    return m


def make_meshes(P, coll):
    import bpy
    mats = {n: material(n, s) for n, s in MATS.items()}
    for name, (mat, verts, faces, uvs) in sorted(P.meshes.items()):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(B(v)) for v in verts], [], faces)
        uvl = me.uv_layers.new(name="UVMap")
        k = 0
        for poly, uv in zip(me.polygons, uvs):
            for li, c in zip(poly.loop_indices, uv):
                uvl.data[li].uv = c
            k += 1
        me.materials.append(mats[mat])
        me.validate()
        me.update()
        ob = bpy.data.objects.new(name, me)
        coll.objects.link(ob)


def col_box(name, mn, mx, coll):
    import bpy
    import bmesh
    me = bpy.data.meshes.new("COL_" + name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("COL_" + name, me)
    c = [(mn[i] + mx[i]) / 2 for i in range(3)]
    ob.location = B(c)
    ob.scale = (mx[0] - mn[0], mx[2] - mn[2], mx[1] - mn[1])
    ob.display_type = "WIRE"
    ob.hide_render = True
    coll.objects.link(ob)
    return ob


def empty(name, pos, coll):
    import bpy
    ob = bpy.data.objects.new(name, None)
    ob.location = B(pos)
    coll.objects.link(ob)
    return ob


def face_empty(ob, face):
    """Turn an empty so its -Y axis (export_scene.py facing()) is game (fx, fz): Blender direction (fx, -fz, 0)."""
    from mathutils import Vector
    want = Vector((face[0], -face[1], 0.0)).normalized()
    # -Y rotated by angle t about Z is (sin t, -cos t)
    ob.rotation_euler = (0.0, 0.0, math.atan2(want.x, -want.y))


LAYOUT_PREFIXES = ("COL_", "DoorLeaf_", "Link_", "Arrive_", "Spot_", "Zone_", "Marker_")


def place_kit(piece, suffix, at, yaw_deg, art_coll, lay_coll, moving_coll):
    """tools/blender/kit_place.py's placement, with the art's child collections (the segment's slots) and the depot's truck and gate leaves:
    every object appended, moved and turned, named <name>_<suffix>; layout objects to `lay_coll`, art (Art, Truck) to `art_coll`, the gate
    leaves to `moving_coll` (the page swings them as doors; the layout check skips them, as the kit's did)."""
    import bpy
    from mathutils import Matrix, Vector
    # relative to the saved .blend (blender/scenes/): Blender keeps the source's path in each appended datablock's weak library reference,
    # so an absolute path here would put the builder's folders in the saved file
    path = bpy.path.relpath(str(ROOT / f"blender/kit/{piece}.blend"))
    want = {"Layout": lay_coll, "Art": art_coll, "Truck": art_coll, "Leaves": moving_coll}
    with bpy.data.libraries.load(path, link=False, relative=True) as (src, dst):
        dst.collections = [c for c in src.collections if c in want or c.startswith("Slot_")]
    m = Matrix.Translation(Vector((at[0], -at[2], at[1]))) @ Matrix.Rotation(math.radians(yaw_deg), 4, "Z")
    made, top = [], [c for c in dst.collections if c.name.split(".")[0] in want]
    seen = set()
    for coll in top:
        target = want[coll.name.split(".")[0]]
        for ob in list(coll.all_objects):
            if ob.name in seen:
                continue
            seen.add(ob.name)
            base = ob.name.split(".")[0]
            if base in SKIP.get(piece, ()):
                continue
            if target is lay_coll and not base.startswith(LAYOUT_PREFIXES):
                continue
            ob.name = f"{base}_{suffix}"
            if ob.parent is None:
                ob.matrix_basis = m @ ob.matrix_basis
            if base.startswith("DoorLeaf_") and "closed_yaw_deg" in ob.keys():
                ob["closed_yaw_deg"] = round((float(ob["closed_yaw_deg"]) + yaw_deg + 180.0) % 360.0 - 180.0, 1)
            if base.startswith("DoorLeaf_") and "leaf" in ob.keys():          # the GLB node the page swings: jobs_pack.py names it <leaf>_<suffix>
                ob["leaf"] = f"{ob['leaf']}_{suffix}"
            target.objects.link(ob)
            made.append(ob.name)
    for c in list(dst.collections):
        bpy.data.collections.remove(c)
    for ob in list(bpy.data.objects):            # appended objects nobody kept (the skipped host floor, the layout's art helpers)
        if not ob.users_collection:
            bpy.data.objects.remove(ob)
    return made


def scrub_private(blend):
    """No user name, absolute path or session in the saved file: image paths relative to the .blend, render path and stamps cleared,
    the last-used operator paths emptied (as build_city_kits.py scrub_private)."""
    import os
    import bpy

    def set_path(owner, attr, value):          # overwrite the whole fixed-size buffer first: a shorter string leaves the old bytes after its end
        setattr(owner, attr, ("_" * 1000) if isinstance(getattr(owner, attr), str) else b"_" * 1000)
        setattr(owner, attr, value)
    for scr in bpy.data.screens:
        for area in scr.areas:
            for sp in area.spaces:
                if sp.type == "FILE_BROWSER" and getattr(sp, "params", None):
                    set_path(sp.params, "directory", b"//")
    for sc in bpy.data.scenes:
        set_path(sc.render, "filepath", "//")
        for p in sc.render.bl_rna.properties:
            if p.identifier.startswith("use_stamp") and not p.is_readonly:
                setattr(sc.render, p.identifier, False)
    for im in bpy.data.images:
        if im.packed_file or im.source != "FILE" or not im.filepath:
            continue
        p = Path(bpy.path.abspath(im.filepath))
        try:
            set_path(im, "filepath", "//" + os.path.relpath(p, blend.parent).replace("\\", "/"))
        except ValueError:
            set_path(im, "filepath", "//" + p.name)
    for lib in bpy.data.libraries:
        p = Path(bpy.path.abspath(lib.filepath))
        try:
            set_path(lib, "filepath", "//" + os.path.relpath(p, blend.parent).replace("\\", "/"))
        except ValueError:
            set_path(lib, "filepath", "//" + p.name)
    wm = bpy.context.window_manager
    for op in ("import_scene.gltf", "export_scene.gltf", "wm.save_as_mainfile", "wm.save_mainfile", "wm.open_mainfile", "image.save_as", "wm.append"):
        try:
            props = wm.operator_properties_last(op)
        except Exception:
            continue
        for attr in ("filepath", "directory", "filename"):
            if props is not None and hasattr(props, attr):
                try:
                    set_path(props, attr, "")
                except Exception:
                    pass


def render_views(out, art, moving):
    import bpy
    sc = bpy.context.scene
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            sc.render.engine = eng
            break
        except TypeError:
            continue
    sc.view_settings.view_transform = "AgX"
    w = bpy.data.worlds.new("Sky")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.55, 0.65, 0.8, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9
    sc.world = w
    sun = bpy.data.lights.new("Sun", "SUN")
    sun.energy = 3.5
    so = bpy.data.objects.new("Sun", sun)
    so.rotation_euler = (math.radians(40), math.radians(15), math.radians(35))
    sc.collection.objects.link(so)
    for c in bpy.data.collections:
        if c.name == "Layout":
            c.hide_render = True
    shots = []

    def cam(name, loc, target, fov=70.0, ortho=None, res=(1600, 900)):
        cd = bpy.data.cameras.new(name)
        cd.clip_start, cd.clip_end = 0.05, 800
        if ortho:
            cd.type = "ORTHO"
            cd.ortho_scale = ortho
        else:
            cd.sensor_fit = "VERTICAL"
            cd.angle_y = math.radians(fov)
        ob = bpy.data.objects.new(name, cd)
        sc.collection.objects.link(ob)
        ob.location = B(loc)
        if target is None:
            ob.rotation_euler = (0, 0, 0)
        else:
            ob.rotation_euler = (B(target) - B(loc)).to_track_quat("-Z", "Y").to_euler()
        shots.append((name, ob, res))
    # the plan: 10 px a metre, x -64..64, z -146..-282 (north up)
    cam("plan", (0.0, 120.0, -214.0), None, ortho=136.0, res=(1280, 1360))
    cam("still_arrival", (0.0, EYE, -153.4), (0.0, EYE, -200.0), fov=60.0)
    cam("still_depot", (-6.5, EYE, -180.0), (-30.0, 1.3, -180.0), fov=60.0)          # down the 4 m gap to the depot's gate
    cam("still_bus", (2.0, EYE, -168.5), (7.0, 1.4, -177.0), fov=60.0)
    for name, ob, res in shots:
        sc.camera = ob
        sc.render.resolution_x, sc.render.resolution_y = res
        sc.render.resolution_percentage = 100
        sc.render.image_settings.file_format = "PNG"
        sc.render.filepath = str(out / f"{SID}_{name}.png")
        bpy.ops.render.render(write_still=True)
        print("RENDERED", name)
        sc.render.filepath = "//"


def main(argv):
    import bpy
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import export_scene
    import check_layout
    work = Path(argv[argv.index("--work") + 1]) if "--work" in argv else ROOT / "work/jobs"
    work = work if work.is_absolute() else ROOT / work
    work.mkdir(parents=True, exist_ok=True)
    blend = ROOT / f"blender/scenes/{SID}.blend"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=False)      # first, so the kits' relative texture paths resolve from blender/scenes/
    sc = bpy.context.scene
    art = bpy.data.collections.new("Art")
    lay = bpy.data.collections.new("Layout")
    moving = bpy.data.collections.new("Moving")
    own = bpy.data.collections.new("Own")
    for c in (art, lay, moving):
        sc.collection.children.link(c)
    art.children.link(own)
    # this scene's own art first, so its materials keep their names (Window_Lit is the page's switch) and the kits' copies get the .001s
    P, cols = Parts(), []
    build_viaduct(P, cols)
    build_edges(P, cols)
    build_backlot(P, cols)
    make_meshes(P, own)
    kits = {}
    for piece, suffix, at, yaw in PLACEMENTS:
        sub = bpy.data.collections.new(f"Kit_{piece}_{suffix}")
        art.children.link(sub)
        kits[(piece, suffix)] = place_kit(piece, suffix, at, yaw, sub, lay, moving)
        print("PLACED", piece, suffix, at, yaw, len(kits[(piece, suffix)]), "objects")
    for name, mn, mx in cols:
        col_box(name, mn, mx, lay)
    L = LINK_STREET
    empty("Link_" + L["door"], L["at"], lay)
    face_empty(empty("Arrive_" + L["door"], L["arrive"], lay), L["face"])
    mk = empty("Marker_Spawn", SPAWN, lay)
    mk["kind"] = "Spawn"
    bpy.context.view_layer.update()
    doc = export_scene.write(SID, ROOT / f"world/{SID}.json")
    # the layout check (check_layout.py's rules) on Art, against the file just written
    world = json.loads((ROOT / f"world/{SID}.json").read_text())
    # to the millimetre, as export_scene.py rounds the colliders: the depot's fence sits exactly 5 cm (the check's tolerance) inside its collider's
    # face, and the kit turned by 90 degrees leaves float noise either side of that tie (unrounded, Fence_W_41 fails by 1e-7 m)
    parts = [dict(p, min=[round(v, 3) for v in p["min"]], max=[round(v, 3) for v in p["max"]]) for p in check_layout.blender_parts("Art")]
    # the art's boxes, so the check can be run again without Blender: python tools/blender/check_layout.py --scene street_of_jobs --boxes <this file>
    (work / f"{SID}_art_boxes.json").write_text(json.dumps(parts, indent=0))
    print(f"layout check: scene {SID}, {len(parts)} visible meshes, {len(world['colliders'])} colliders (the gate leaves skipped: the page's doors collide them)")
    bad = check_layout.report(check_layout.check(parts, world, {}))
    (work / "layout_check.txt").write_text(f"bad={bad}\n")
    # this scene's own art, for jobs_pack.py (the kits come from their own GLBs)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in own.objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = own.objects[0]
    scrub_private(blend)
    raw = work / f"{SID}_own_raw.glb"
    bpy.ops.export_scene.gltf(filepath=str(raw), export_format="GLB", use_selection=True, export_extras=False, export_yup=True, export_apply=True,
                              export_texcoords=True, export_normals=True, export_materials="EXPORT", export_image_format="AUTO",
                              export_cameras=False, export_lights=False, export_animations=False)
    print("EXPORTED", raw.name, raw.stat().st_size)
    scrub_private(blend)
    bpy.ops.wm.save_mainfile(compress=False)
    if "--no-render" not in argv:
        out = work / "renders"
        out.mkdir(parents=True, exist_ok=True)
        render_views(out, art, moving)          # not saved: the file stays as built (no cameras or sun)
    print("DONE", SID, "bad layout checks:", bad)
    return 1 if bad else 0


# ---------------------------------------------------------------- the plan's labels (plain Python, Pillow): python build_jobs_greybox.py --sheet <renders>
PLAN_PX, PLAN_W, PLAN_H, PLAN_CZ = 10.0, 1280, 1360, -214.0     # the plan render: 10 px a metre, centred on (0, -214), north up


def plan_px(x, z):
    return PLAN_W / 2 + x * PLAN_PX, PLAN_H / 2 + (z - PLAN_CZ) * PLAN_PX


def sheet(folder):
    """Labels on the plan (rooms, doors, links, the kits and their placements) and a scale bar; the stills as JPEG."""
    from PIL import Image, ImageDraw, ImageFont
    folder = Path(folder)
    try:
        font, small = ImageFont.truetype("arial.ttf", 17), ImageFont.truetype("arial.ttf", 13)
    except OSError:
        font = small = ImageFont.load_default()
    im = Image.open(folder / f"{SID}_plan.png").convert("RGB")
    d = ImageDraw.Draw(im)
    doc = json.loads((ROOT / f"world/{SID}.json").read_text())

    def text(x, z, t, f=font, fill=(255, 255, 255), anchor="mm"):
        px, py = plan_px(x, z)
        d.text((px, py), t, font=f, fill=fill, anchor=anchor, stroke_width=3, stroke_fill=(20, 20, 20))

    def dot(x, z, fill, r=5):
        px, py = plan_px(x, z)
        d.ellipse((px - r, py - r, px + r, py + r), fill=fill, outline=(0, 0, 0))
    for s, at, _ in SEGMENTS:
        text(-16.0, at[2] - 31.0, f"slot_W_{s}", small)
        text(16.0, at[2] - 9.0, f"slot_E_{s}", small)
        text(27.0, at[2] - 1.5, f"{s}  z {at[2]:g}", small, fill=(255, 230, 120), anchor="lm")
    for l in doc["links"]:
        dot(l["at"][0], l["at"][2], (255, 80, 80))
        dot(l["arrive"][0], l["arrive"][2], (80, 200, 255), 4)
    for m in doc["markers"]:
        dot(m["position"][0], m["position"][2], (255, 255, 0), 4)
    text(0.0, -154.0, "viaduct: the road arch, link `street` (to Hallam Row)", small)
    text(-42.0, -180.0, "depot_yard (41)", font)
    text(-42.0, -183.5, "at (-30, 0, -180), yaw 90", small)
    text(16.5, -176.2, "bus_stop  at (7, 0, -176.2), yaw 0", small, anchor="lm")
    text(0.0, END_Z + 3.0, "north edge (road gate): moves north as segments are added", small)
    text(-45.0, -230.0, "back lot", small)
    text(45.0, -230.0, "back lot", small)
    x0, y0 = 40, PLAN_H - 40
    d.rectangle((x0, y0 - 6, x0 + 20 * PLAN_PX, y0), fill=(255, 255, 255), outline=(0, 0, 0))
    d.text((x0 + 10 * PLAN_PX, y0 - 10), "20 m", font=small, fill=(255, 255, 255), anchor="mb", stroke_width=3, stroke_fill=(20, 20, 20))
    d.text((PLAN_W - 40, 40), "N (-z)", font=font, fill=(255, 255, 255), anchor="rm", stroke_width=3, stroke_fill=(20, 20, 20))
    d.text((40, 40), "red: F spots (links)  blue: arrivals  yellow: markers", font=small, fill=(255, 255, 255), anchor="lm", stroke_width=3,
           stroke_fill=(20, 20, 20))
    out = ROOT / f"docs/renders/{SID}"
    out.mkdir(parents=True, exist_ok=True)
    im.save(out / "0_plan.jpg", quality=88)
    for k, n in enumerate(("still_arrival", "still_bus", "still_depot"), 1):
        Image.open(folder / f"{SID}_{n}.png").convert("RGB").save(out / f"{k}_{n[6:]}.jpg", quality=88)
    print("wrote", ", ".join(sorted(p.name for p in out.glob("*.jpg"))))


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    try:
        import bpy  # noqa: F401
    except ImportError:
        if "--sheet" in args:
            sheet(args[args.index("--sheet") + 1])
        else:
            print(__doc__)
        sys.exit(0)
    sys.exit(main(args))
