import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {fileURLToPath} from "node:url";
import {ZINE_DOORS, ZINE_AREA, zineDoorName, zinePlace, zineRoom, zineByRoom, zinePanel, routeSlug} from "./zine99.js";
import {REGISTRY} from "./registry.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ZINE = path.join(ROOT, "games/zine99");
const catalog = (await import(path.join(ZINE, "data/catalog.js"))).default;
const worldDoc = id => JSON.parse(fs.readFileSync(path.join(ROOT, "world", `${id}.json`), "utf8"));
const R = 0.28, H = 1.7;          // the player's body (index.html)
const inside = (c, x, y, z) => x + R > c.min[0] && x - R < c.max[0] && z + R > c.min[2] && z - R < c.max[2] && y + H > c.min[1] && y + 0.05 < c.max[1];

test("every game in the copied esc-ZINE99 build has a door, and every door opens one of its games", () => {
  const slugs = catalog.games.map(g => g.slug);
  assert.deepEqual(ZINE_DOORS.map(z => z.slug).sort(), [...slugs].sort());
  assert.equal(new Set(ZINE_DOORS.map(z => z.slug)).size, ZINE_DOORS.length);
  for (const z of ZINE_DOORS) assert.equal(z.title, catalog.games.find(g => g.slug === z.slug).title, `${z.slug}: the door's title is the game's`);
  assert.equal(ZINE_DOORS.length, 14, "eleven games: Dr. Tox's four episodes are four doors");
});

test("each door stands in a built scene of its area, on its floor, and clear of the scene's walls", () => {
  for (const z of ZINE_DOORS) {
    const pg = REGISTRY.pageScenes[z.scene];
    assert.ok(pg, `${z.slug}: ${z.scene} is a scene of the game`);
    assert.equal(REGISTRY.manifest.areas.find(a => (a.scenes || []).some(s => s.id === z.scene)).id, z.area, `${z.slug}: ${z.scene} is in ${z.area}`);
    assert.ok(Math.abs(z.at[1] - pg.floor) < 0.15, `${z.slug}: stands on ${z.scene}'s floor (${pg.floor})`);
    assert.equal(Math.abs(z.face[0]) + Math.abs(z.face[1]), 1, `${z.slug}: faces along an axis`);
    const doc = worldDoc(z.scene), hit = doc.colliders.find(c => inside(c, z.at[0], z.at[1], z.at[2]));
    assert.ok(!hit, `${z.slug}: the spot in front of the door is inside ${hit && hit.name}`);
    const p = zinePanel(z);
    assert.ok(Math.hypot(p[0] - z.at[0], p[2] - z.at[2]) <= 1.4, `${z.slug}: the door is within reach of its spot`);
  }
});

test("a door is 3 m or more from its scene's other ways in, and from every other door", () => {
  for (const z of ZINE_DOORS) {
    for (const l of worldDoc(z.scene).links || []) if (Array.isArray(l.at)) assert.ok(Math.hypot(l.at[0] - z.at[0], l.at[2] - z.at[2]) >= 3, `${z.slug}: too near ${z.scene}'s ${l.door}`);
    for (const o of ZINE_DOORS) if (o !== z && o.scene === z.scene) assert.ok(Math.hypot(o.at[0] - z.at[0], o.at[2] - z.at[2]) >= 2.5, `${z.slug} and ${o.slug} are too close`);
  }
});

test("the manifest: an esc-ZINE99 area with one place per door, and each door a built link to its place that brings you back where you stood", () => {
  const area = REGISTRY.manifest.areas.find(a => a.id === ZINE_AREA);
  assert.ok(area && area.status === "built" && area.coop === true);
  for (const z of ZINE_DOORS) {
    assert.ok(REGISTRY.gamePlaces[zinePlace(z.slug)], `${z.slug}: a place`);
    assert.equal(zineByRoom(zineRoom(z.slug)), z);
    const l = REGISTRY.links.find(x => x.status === "built" && x.from.scene === z.scene && x.from.door === zineDoorName(z.slug));
    assert.ok(l, `${z.slug}: a built link`);
    assert.deepEqual([l.to.area, l.to.room], [ZINE_AREA, zineRoom(z.slug)]);
    assert.deepEqual([l.returnTo.scene, l.returnTo.arrive, l.returnTo.face], [z.scene, z.at, z.face]);
    assert.equal(!!l.soloOnly, !!z.solo, `${z.slug}: solo exactly where its scene is a solo place`);
  }
});

test("a frame's route names its game: a mode's route is the game's, and the hub's is none", () => {
  assert.equal(routeSlug("#lira-calyx"), "lira-calyx");
  assert.equal(routeSlug("#lira-calyx--map"), "lira-calyx");
  assert.equal(routeSlug(""), "");
  assert.equal(routeSlug("#"), "");
});

test("games/zine99 is the synced copy, whole and unedited (tools/sync_zine99.py)", () => {
  const src = JSON.parse(fs.readFileSync(path.join(ZINE, "SOURCE.json"), "utf8"));
  assert.equal(src.repo, "groot99-droid/esc-ZINE99"); assert.match(src.commit, /^[0-9a-f]{40}$/);
  const have = {}, walk = d => { for (const e of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name !== "SOURCE.json") have[path.relative(ZINE, p).split(path.sep).join("/")] = crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"); } };
  walk(ZINE);
  assert.deepEqual(Object.keys(have).sort(), Object.keys(src.files).sort());
  for (const [k, v] of Object.entries(src.files)) assert.equal(have[k], v, `${k} was changed by hand: sync again from esc-ZINE99`);
});
