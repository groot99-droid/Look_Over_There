# `street_of_jobs`: Hallam Row goes on north

`docs/BLENDER_AREAS.md` section 5: the street segment kit used to build `street_of_jobs`, "so the street can grow as addons unlock", with the bus stop and the depot yard for 41 Hallam Row placed on it. The manifest's `jobs` area (a stub today: `stub("jobs", "Hallam Row (street of jobs)", "planned", ["street_of_jobs"])`).

| File | What it is |
|---|---|
| `world/street_of_jobs.json` | the layout, written by `tools/blender/export_scene.py` from the `.blend`: 62 colliders, 2 doors, 2 markers, 8 links, 8 spots |
| `world/street_of_jobs.glb` | the art: the three kit GLBs placed (meshes shared, so the three segments draw one segment's meshes) and this scene's own art; 7.34 MB, 15,857 triangles stored |
| `blender/scenes/street_of_jobs.blend` | the saved scene (Git LFS): `Art` (one collection a kit placement, and `Own`), `Layout`, `Moving` (the depot's gate leaves) |
| `tools/blender/build_jobs_greybox.py` | the build: SCENES, PAIRS (none: one scene) and OUTSIDE for `wire_scenes.py`; the placements; the own art; export, layout check, renders |
| `tools/blender/jobs_pack.py` | plain Python: the kit GLBs and the own art into `world/street_of_jobs.glb` |
| `tools/blender/wire_scenes.py` | `jobs` added to AREAS; two JOINS onto the street |

## The frame

**The street's own frame** (metres, y up, north = -z, floor y 0), so every number is a street number: a slot's door z here is the z a `shared/city.js` `BUILDINGS` entry would carry. The street ends at its railway viaduct (`Wall_N`, z -151 to -150); this scene starts on the viaduct's far side.

| z | What |
|---|---|
| -150 to -158 | the viaduct, 8 m deep, blind arches every 10 m as on the street's side; the road's arch is a tunnel with a steel gate at its south end (z -151) |
| -158 to -198 | segment `s1` (kit `at` (0, 0, -158), yaw 0) |
| -198 to -238 | segment `s2` (`at` (0, 0, -198), yaw 0) |
| -238 to -278 | segment `s3` (`at` (0, 0, -238), yaw 0) |
| -278 | the north edge: back-street buildings across the end, the road closed by a steel gate |

x: the road -5 to 5, the building fronts at +-8, the kits' yards to +-30, back-lot concrete from +-30 to the edge rows at +-60 (the street's `WORLD.x`).

All three segments are at yaw 0: at yaw 180 a segment's lamps (kit z 0 and -20) land on its north end, so two lamps stand together at one joint and the next joint has none. Yaw 0 keeps the lamps every 20 m from the viaduct to the end, as on the street.

**Growing it.** Add a segment to `SEGMENTS` in `build_jobs_greybox.py` (`at` z = the last one's minus 40); `END_Z`, the edge rows and the back lot follow. Six slots now: `slot_W_s1..s3` (west, z -24 to -38 of each segment: doors at z -189, -229, -269) and `slot_E_s1..s3` (east, z -2 to -16: doors at z -167, -207, -247).

## Where the kit pieces go

A kit point (x, z) lands at (at.x + x cos yaw + z sin yaw, at.z - x sin yaw + z cos yaw).

| Piece | `at` | `yaw` | Why there |
|---|---|---|---|
| `street_segment` x 3 | (0, 0, -158), (0, 0, -198), (0, 0, -238) | 0 | the kit's origin is the road's centre line at its south end: placed at (0, 0, z) it continues the street north of z. The first starts on the viaduct's north face |
| `bus_stop` (suffix `north`) | (7, 0, -176.2) | 0 | the east sidewalk in `s1`'s 4 m gap between `slot_E` (z -160 to -174) and the filler (z -178 to -196): near the way in, and the only stretch there with no building front at x 8 for the shelter's side panel (x 8.08 to 8.22). Same x and yaw as the street's stop (`BUS_STREET.shelter` (7, 5)): back to the north, pole by the kerb at (5.45, -175.8), 1.8 m from the lamp at z -178. Its link `bus_stop_north`: F at (6.2, -177.2), arrive (3.6, 0, -177.2) facing north |
| `depot_yard` (suffix `41`) | (-30, 0, -180) | 90 | the yard (x -30 to -54, z -168 to -192) behind `s1`'s west side; the gate faces east down the 4 m gap between the filler (z -160 to -178) and `slot_W_s1` (z -182 to -196), so the truck's way out is a straight 22 m run at z -180 to the road: the kit README's own arrangement behind 41 on the street (the gap between 41 and `wfill1`). At x -30, not -26 as on the street, so its floor meets the segment's yard (which ends at x -30) edge to edge instead of lying over it at the same height; its back wall (x -54) clears the edge row by 6 m |

The depot in this frame: gate hinges (-30, 0, -177) and (-30, 0, -183) (`DoorLeaf_depot_gate_W_41`, `closed_yaw_deg` 90; `..._E_41`, -90), `Marker_Gate_41` (-29, 0, -180), `Spot_clock_1_41` (-49.1, 0, -170.4), `Spot_bins_1_41` (-40, 0, -190.14), the truck's pivot (-43, 0, -183.5) facing east (+x), the gate.

## The layout

| Name | Box / point | What |
|---|---|---|
| `Viaduct_W`, `Viaduct_E` | x -61 to -3.8 and 3.8 to 61, y 0 to 14.4, z -158 to -150 | the deck either side of the road's arch |
| `Viaduct_Gate` | x -3.8 to 3.8, z -151 to -150 | the gate and the deck over it |
| `Ground_Tunnel` | x -3.8 to 3.8, y -1 to 0, z -158 to -151 | the road through the arch |
| `Wall_W`, `Wall_E`, `Wall_N` | a metre thick at x -61 to -60, 60 to 61, z -279 to -278; 14 m | the edge rows (art 15 to 26 m tall) |
| `Ground_Backlot_*` | y -1 to 0: x 30 to 60 east; x -60 to -30 west, cut round the depot | the back lot |
| `*_s1`, `*_s2`, `*_s3` | the kit's 9 colliders each, moved | ground, four buildings, four lamps |
| `*_north` | 4 colliders (the kit's host floor `Edge_Ground_host` dropped, as its README says) | the bench, the shelter's back and side, the pole |
| `*_41` | the kit's 20 colliders, turned and moved | the yard, its walls, the office, the bins, the parked truck |
| link `street` | `at` (0, 0, -151.6), `arrive` (0, 0, -152.6) facing (0, -1) | the way back to the street: F 0.6 m in front of the gate |
| links `slot_W_s1` .. `slot_E_s3` | `at` 0.6 m in front of each door, `arrive` 0.5 m further out | the six job slots |
| link `bus_stop_north` | above | the bus |
| `Marker_Spawn` | (0, 0, -163) | the road, 5 m north of the viaduct |
| `Spot_bin_*_s*` | six | the trash route's bins at the kerb |

## The joins (`tools/blender/wire_scenes.py` JOINS; the street is code-first)

- `city.street.viaduct>jobs`: from the street, door `viaduct`, F at (0, 0, -149.4) (0.6 m in front of the street's gate), to `street_of_jobs` arriving at (0, 0, -152.6) facing north.
- `jobs.street_of_jobs.street`: back to the street, arriving at (0, 0, -148.6) facing south.

The manifest's `plan("city.street>jobs", ...)` is the planned form of the first; it can go when these are wired. The slots and the bus stop are OUTSIDE notes, not links: they wait for their jobs and for a second bus stop.

## Light

The kit pieces keep their own ambient occlusion: each kit material carries its `aomap` (`world/lightmaps/kit_*.webp`) in its extras, on the second UV set. A placed copy is the same mesh with the same UVs, so its bake holds wherever it stands. The segments were baked alone, so the end walls at the joints are a little lighter than they would be in a row (the kit README says the same). This scene's own art (viaduct, edge rows, back lot) is not baked: like the street's unbaked materials, it is lit by the page's sun and sky. The lit windows in the edge rows are `Window_Lit` (the page's switch, 2.2 times their picture).

## Renders (Eevee on the laptop, a plain sun and sky, by day; review only)

| | |
|---|---|
| `0_plan.jpg` | top-down, 10 px a metre, north up, labelled: links (red F spots, blue arrivals), markers, the placements |
| `1_arrival.jpg` | where you arrive, eye height 1.55 m, facing up the street |
| `2_bus.jpg` | the bus stop on the east sidewalk |
| `3_depot.jpg` | down the 4 m gap to the depot's gate |

![plan](0_plan.jpg)
![arrival](1_arrival.jpg)
![bus](2_bus.jpg)
![depot](3_depot.jpg)

## Sources

Nothing new from outside. The kits are `world/kit/*.glb` unchanged (their READMEs list their sources). The own art uses the street's textures (`blender/textures/street/`: `brick_dark.jpg`, `edge_ground.jpg`, `edge_upper_a/b/c.jpg`, `gate.jpg`, `window_lit.jpg`) and the City kits' copies (`blender/textures/city_kits/`: `concrete.jpg`, `road_asphalt.jpg`), CC0 or own work as their READMEs say. All geometry is own work by `build_jobs_greybox.py`. No Meshy, no Higgsfield, nothing bought.

## Rebuild

```
blender -b --factory-startup --python tools/blender/build_jobs_greybox.py -- --work work/jobs
python tools/blender/jobs_pack.py --work work/jobs
python tools/blender/build_jobs_greybox.py --sheet work/jobs/renders
python tools/blender/check_layout.py --scene street_of_jobs --boxes work/jobs/street_of_jobs_art_boxes.json
```
