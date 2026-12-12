// esc-ZINE99: one process that serves the game files and relays a room's players.
//   node server.js [port]        (default 8080; also PORT=...)
// Clients say where they are; the server runs each occupied floor's monsters (server/floorsim.js, the shared rules in shared/monsters.js), decides what they hit and what a
// shot does, and tells the floor where the monsters are. A floor exists while someone is on it.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {WebSocketServer} from "ws";
import {GATED, newFloor, act as fuseAct} from "../shared/fuses.js";
import {SWITCH_FLOORS, newSwitches, flip as flipSwitch} from "../shared/switches.js";
import {POWER_SOURCES, newPower, throwPower} from "../shared/power.js";
import {createMemoryStore} from "./store/memory.js";
import {createSessions} from "./auth/session.js";
import {createDiscord, SignInError} from "./auth/discord.js";
import {ALARM_MS, newRun, exitPlayer, done as runDone, finish, results as runResults, score, runRecord} from "../shared/finish.js";
import {LOOT_FLOORS, newLoot, takeLocker, takePack, takeBeacon, takeMed, putBack} from "../shared/loot.js";
import {MAX as KIT_MAX} from "../shared/consumables.js";
import {KEYPAD_FLOORS, newKeypad, view as keypadView, find as keypadFind, tryCode} from "../shared/keypad.js";
import {FLOORS} from "../shared/world.js";
import {REGISTRY} from "../shared/registry.js";
import {Floor} from "./floorsim.js";
import * as PS from "./playerstate.js";
import {shopItem} from "../shared/safehouse.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVE = new Set(["index.html", "privacy.html", "terms.html", "world", "monsters", "characters", "shared", "mg", "models", "audio", "games"]);            // nothing else in the repo is public
const TYPES = {".html": "text/html; charset=utf-8", ".json": "application/json", ".glb": "model/gltf-binary", ".jpg": "image/jpeg", ".js": "text/javascript", ".ogg": "audio/ogg", ".m4a": "audio/mp4"};
const RATE_BURST = 240, RATE_PER_S = 90, RATE_KICK = 600;                                   // messages: a burst of 240, 90 a second after (the game sends about 25 a second)
const NUM_CHARS = 5, DEFAULT_MODE = "original", MAX_PLAYERS = REGISTRY.maxPlayers(DEFAULT_MODE), COLORS = ["#e0a040", "#4fc3f7", "#9ccc65", "#f06292", "#ba68c8", "#ffd54f", "#4db6ac", "#ff8a65", "#7986cb", "#90a4ae"];
if (COLORS.length < MAX_PLAYERS) throw new Error(`the world manifest allows ${MAX_PLAYERS} players a room but the server has ${COLORS.length} player colours: add colours first`);
// a party is a room: the same mode and the same code. The original keeps its plain code as the key; any other mode is "mode:CODE".
const FIRST_UNIT = 301, APT_SCENE = "apartment";                                                                    // floor 3's apartments are 301 to 310 (shared/farway.scenes.js APARTMENT_UNITS); solo is 301
const partyKey = (mode, code) => mode === DEFAULT_MODE ? code : `${mode}:${code}`;

export function createServer({port = 0, root = ROOT, countdownMs = 10000, modes = REGISTRY.modes, rng = Math.random, simHz = Number(process.env.SIM_HZ) || 20, clock = () => Date.now() / 1000, registry = REGISTRY, log = line => console.log(line), store = createMemoryStore(), sessionSecret, discord: discordCfg = null, leaderboardPage = 20} = {}) {
  // accounts (docs/BACKEND.md): the page gets a session cookie, and a join that carries it has an account in the store. What the server itself sees that account
  // earn is kept there. With no secret given the cookies are good until this process ends, which is all the in-memory store lasts anyway.
  const sessions = createSessions(sessionSecret ? {secret: sessionSecret} : {});
  // "Continue with Discord" is there only when the server was given the application's id, secret and redirect address (and so a session secret)
  const discord = discordCfg ? createDiscord({...discordCfg, secret: sessionSecret}) : null;
  // a budget per address, refilled over a minute: one for the sign-in routes, one for the leaderboard
  const budget = perMin => { const hits = new Map(); return req => {
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress || "?", now = Date.now(), h = hits.get(ip) || {n: perMin, t: now};
    h.n = Math.min(perMin, h.n + (now - h.t) / 60000 * perMin); h.t = now; hits.set(ip, h);
    if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > 120000) hits.delete(k);
    if (h.n < 1) return false; h.n--; return true;
  }; };
  const authAllowed = budget(20), boardAllowed = budget(60);
  const isSecure = req => req.headers["x-forwarded-proto"] === "https";
  const sameOrigin = req => { const o = req.headers.origin; if (!o) return true; try { return new URL(o).host === req.headers.host; } catch { return false; } };          // a request another site's page made is refused
  const json = (res, code, body, headers = {}) => { res.writeHead(code, {"content-type": "application/json", "cache-control": "no-store", ...headers}); res.end(JSON.stringify(body)); };
  const redirect = (res, to, cookies = []) => { res.writeHead(302, {location: to, "cache-control": "no-store", ...(cookies.length ? {"set-cookie": cookies} : {})}); res.end(); };
  // the account routes: who am I, sign in with Discord (start and the way back), sign out. Returns true when the request was one of them.
  const BOARD_SIZES = {solo: "solo", "2-4": "small", "5-10": "large"};
  function accountRoute(req, res, url) {
    const p = url.pathname; if (p !== "/me" && p !== "/leaderboard" && !p.startsWith("/auth/") && !p.startsWith("/account/")) return false;
    const secure = isSecure(req), fail = (at, e) => log(JSON.stringify({event: "store_error", at, error: e.message}));
    if (p === "/leaderboard") {          // read only: a board is built from what the server stored at the end of rounds, never from a request (RND-26)
      if (req.method !== "GET") { json(res, 405, {error: "read_only"}, {allow: "GET"}); return true; }
      if (!boardAllowed(req)) { json(res, 429, {error: "slow_down"}); return true; }
      const q = url.searchParams, mode = q.get("mode"), size = q.get("players"), by = q.get("by"), page = q.get("page") === null ? 1 : Number(q.get("page"));
      if (!mode || !Object.hasOwn(modes, mode) || !Object.hasOwn(BOARD_SIZES, size || "") || (by !== "time" && by !== "score") || !Number.isInteger(page) || page < 1 || page > 100000) { json(res, 400, {error: "bad_query"}); return true; }
      (async () => {
        const key = sessions.read(req.headers.cookie), accountId = key ? await store.peekSession(key) : null;
        const b = await store.leaderboard({mode, bucket: BOARD_SIZES[size], by, limit: leaderboardPage, offset: (page - 1) * leaderboardPage, accountId});
        const row = r => r && {rank: r.rank, name: r.name, ms: r.ms, score: r.score, deaths: r.deaths, revives: r.revives, players: r.players, date: new Date(r.endedAt).toISOString().slice(0, 10), me: r.me};
        json(res, 200, {mode, players: size, by, page, pages: Math.max(1, Math.ceil(b.total / leaderboardPage)), total: b.total, rows: b.rows.map(row), me: row(b.me)});
      })().catch(e => { fail("leaderboard", e); json(res, 503, {error: "unavailable"}); });
      return true;
    }
    if (p === "/me" && req.method === "GET") {
      (async () => {
        const key = sessions.read(req.headers.cookie), id = key ? await store.peekSession(key) : null, a = id ? await store.getAccount(id) : null;
        json(res, 200, {account: !!a, linked: !!a && a.kind === "linked", adult: !!a && !!a.adultConfirmedAt, name: a && a.kind === "linked" ? a.displayName : null, flags: a ? await store.flagsOf(a.id) : [], discord: !!discord});
      })().catch(e => { fail("me", e); json(res, 200, {account: false, linked: false, adult: false, name: null, flags: [], discord: !!discord}); });
      return true;
    }
    if (!authAllowed(req)) { json(res, 429, {error: "slow_down"}); return true; }
    if (p === "/auth/logout" && req.method === "POST") {
      if (!sameOrigin(req)) { json(res, 403, {error: "origin"}); return true; }
      const key = sessions.read(req.headers.cookie);
      (key ? store.endSession(key) : Promise.resolve()).catch(e => fail("logout", e)).then(() => { res.writeHead(204, {"set-cookie": sessions.setCookie(sessions.issue().value, {secure}), "cache-control": "no-store"}); res.end(); });          // a new cookie: anonymous again
      return true;
    }
    // ---- privacy (build step 5): the 18+ confirmation and "delete my account". Both only from the game's own page, and only for a session this server issued.
    if (p === "/account/adult" || p === "/account/delete") {
      if (req.method !== "POST") { json(res, 405, {error: "post_only"}, {allow: "POST"}); return true; }
      if (!sameOrigin(req)) { json(res, 403, {error: "origin"}); return true; }
      const key = sessions.read(req.headers.cookie); if (!key) { json(res, 401, {error: "no_session"}); return true; }
      if (p === "/account/adult") {          // "I am 18 or older": stored with its time on the session's account (made now if this browser has not joined yet). It cannot verify an age.
        store.sessionAccount(key, {ttlMs: sessions.ttlMs}).then(id => store.confirmAdult(id)).then(() => { res.writeHead(204, {"cache-control": "no-store"}); res.end(); }, e => { fail("adult", e); json(res, 503, {error: "unavailable"}); });
        return true;
      }
      let body = ""; req.on("data", d => { body += d; if (body.length > 1024) req.destroy(); });
      req.on("end", () => {
        let said = null; try { said = JSON.parse(body).confirm; } catch {}
        if (said !== "delete") return json(res, 400, {error: "confirm"});          // it has to be said in so many words: {"confirm": "delete"}
        (async () => {
          const id = await store.peekSession(key);
          if (id) {
            await store.deleteAccount(id);
            for (const room of rooms.values()) { for (const pl of room.players.values()) if (pl.account === id) pl.account = null; for (const o of (room.out || new Map()).values()) if (o.account === id) o.account = null; }          // a round they are in goes on, tied to nobody
            log(JSON.stringify({event: "account_deleted"}));          // that one was, not whose
          }
          res.writeHead(204, {"set-cookie": sessions.setCookie(sessions.issue().value, {secure}), "cache-control": "no-store"}); res.end();
        })().catch(e => { fail("delete", e); json(res, 503, {error: "unavailable"}); });
      });
      return true;
    }
    if (!discord || req.method !== "GET") { res.writeHead(404); res.end("not found"); return true; }
    if (p === "/auth/discord") {
      let key = sessions.read(req.headers.cookie); const cookies = [];
      if (!key) { const c = sessions.issue(); key = c.key; cookies.push(sessions.setCookie(c.value, {secure})); }
      // an account that lasts is for adults: the 18+ confirmation comes first (the lobby asks for it), or it is back to the lobby
      store.peekSession(key).then(id => id ? store.getAccount(id) : null).then(a => {
        if (!a || !a.adultConfirmedAt) return redirect(res, "/?signin=adult", cookies);
        const go = discord.start(key, {secure}); redirect(res, go.url, [...cookies, go.cookie]);
      }, e => { fail("signin", e); redirect(res, "/?signin=failed", cookies); });
      return true;
    }
    if (p === "/auth/discord/callback") {
      const key = sessions.read(req.headers.cookie), clear = [discord.clearCookie({secure})];
      discord.finish({query: url.searchParams, cookieHeader: req.headers.cookie, sessionKey: key})
        .then(identity => store.signIn(key, identity, {ttlMs: sessions.ttlMs}))
        .then(r => { log(JSON.stringify({event: "signin", provider: "discord", merged: r.merged, created: r.created})); redirect(res, "/", clear); },          // no ids and no names in the log
              e => { if (e instanceof SignInError) log(JSON.stringify({event: "signin_failed", why: e.code})); else fail("signin", e); redirect(res, "/?signin=failed", clear); });
      return true;
    }
    res.writeHead(404); res.end("not found"); return true;
  }
  const accountOf = async req => {
    const key = sessions.read(req.headers.cookie); if (!key) return null;
    try { const id = await store.sessionAccount(key, {ttlMs: sessions.ttlMs}); return {id, flags: await store.flagsOf(id)}; }
    catch (e) { log(JSON.stringify({event: "store_error", at: "session", error: e.message})); return null; }          // the game goes on without the account
  };
  const docs = new Map(), readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
  const worldDoc = scene => { if (!docs.has(scene)) docs.set(scene, readJson(`world/${scene}.json`)); return docs.get(scene); };
  let monCfgCache = null; const monCfg = () => monCfgCache ||= readJson("world/monsters.json");
  const rooms = new Map();                                             // party key -> {players, hosts: {scene: id}, seq, phase: "lobby" | "playing", timer}
  const httpServer = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/rooms") {                                // open rooms of a mode (all modes with none given): no player names
      const mode = url.searchParams.get("mode");
      if (mode !== null && !Object.hasOwn(modes, mode)) { res.writeHead(400, {"content-type": "application/json"}); return res.end(JSON.stringify({error: "unknown_mode"})); }
      const list = [...rooms.values()].filter(r => (mode === null || r.mode === mode) && r.players.size < r.max).map(r => ({mode: r.mode, code: r.code, players: r.players.size, max: r.max, state: r.phase}));
      res.writeHead(200, {"content-type": "application/json", "cache-control": "no-store"}); return res.end(JSON.stringify({rooms: list}));
    }
    if (accountRoute(req, res, url)) return;
    if (url.pathname === "/health") { res.writeHead(200, {"content-type": "application/json"}); return res.end(JSON.stringify({ok: true, rooms: rooms.size})); }
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
    if (rel === "privacy" || rel === "terms") rel += ".html";
    const file = path.resolve(root, rel);
    if (!file.startsWith(root + path.sep) || !SERVE.has(rel.split("/")[0])) { res.writeHead(404); return res.end("not found"); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end("not found"); }
      if (rel === "index.html" && !sessions.read(req.headers.cookie)) res.setHeader("set-cookie", sessions.setCookie(sessions.issue().value, {secure: req.headers["x-forwarded-proto"] === "https"}));          // the page comes with a session; its account is made at the first join
      res.writeHead(200, {"content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": /\.(ogg|m4a)$/.test(file) ? "public, max-age=86400" : "no-cache"});
      res.end(buf);
    });
  });
  const wss = new WebSocketServer({server: httpServer, path: "/ws", maxPayload: 64 * 1024});

  const send = (p, msg) => { if (p.ws.readyState === 1) p.ws.send(JSON.stringify(msg)); };
  const broadcast = (room, msg, except, scene) => {
    for (const p of room.players.values()) if (p.id !== except && (scene === undefined || p.scene === scene)) send(p, msg);
  };
  // floors: one per scene that has players in this room; created when the first player arrives, dropped when the last leaves
  function ensureFloor(room, scene) {
    if (!scene || FLOORS[scene] === undefined || room.floors[scene]) return room.floors[scene] || null;
    try {
      return room.floors[scene] = new Floor({scene, room, doc: worldDoc(scene), monCfg: monCfg(), rnd: rng, chamber: room.gbi ? REGISTRY.chamber(scene) : null,
        io: {toFloor: (msg, except) => broadcast(room, msg, except, scene)},
        flags: p => ({dead: PS.isDown(p.ps), imm: PS.isImmune(p.ps, clock()), cloak: PS.cloakOn(p.ps), calm: PS.calmNow(p.ps, clock())}),
        onHit: (id, dmg) => hurtPlayer(room, room.players.get(id), dmg)});
    } catch (e) { console.error("floor", scene, e.message); return null; }
  }
  // what the server knows about each player (health, rounds, cloak, beacons): the client is told, and cannot say otherwise
  const sendMe = (p, extra = {}) => { p.ps.sent = JSON.stringify(PS.view(p.ps)); send(p, {t: "me", ...PS.view(p.ps), ...extra}); };
  function hurtPlayer(room, p, dmg) { if (p && p.ps && PS.hit(p.ps, dmg, clock())) sendMe(p); }
  function pruneFloors(room) { for (const scene of Object.keys(room.floors)) if (!room.floors[scene].keep && !room.floors[scene].players().length) delete room.floors[scene]; }          // a chamber is kept: its kills are for the life of the room
  // ---- Going back in rooms (session 16). A room of that mode has `room.gbi`; its scenes are the chambers, each run as a floor whose wave starts when the first player steps in.
  const newPlayerPS = room => room.gbi ? PS.newGbiPS() : PS.newPS();
  function gbiArrive(room, p, scene) {                                  // a player has just arrived in a chamber: start its wave if nobody has, and tell them what is in it
    const floor = room.floors[scene]; if (!room.gbi || !floor || !floor.chamber) return;
    if (floor.enterChamber(p)) broadcast(room, floor.waveMsg(room.gbi.waves, true), undefined, scene);
    else send(p, floor.waveMsg(room.gbi.waves));
  }
  function gbiDeath(room, p) { if (room.gbi) PS.gbiDied(p.ps); }           // nobody lifted them in time: the mode's death rule
  const tickStats = {n: 0, sum: 0, max: 0};                                          // how long the simulation tick takes (ms), for load checks
  const ticker = setInterval(() => {
    const t0 = performance.now();
    for (const room of rooms.values()) {
      for (const f of Object.values(room.floors)) if (!f.keep || f.players().length) f.step(1 / simHz);          // a kept chamber stands still while nobody is in it
      if (room.run && !room.run.ended) {                                // time on each floor: per player (until they leave the store) and per floor with anyone on it
        const seen = new Set();
        for (const p of room.players.values()) if (p.scene && room.floorNames.includes(p.scene) && !room.out.has(p.id)) { PS.onFloor(p.ps, p.scene, 1 / simHz); seen.add(p.scene); }
        for (const s of seen) room.floorMs[s] = (room.floorMs[s] || 0) + 1000 / simHz;
      }
      for (const p of room.players.values()) { const r = PS.tick(p.ps, 1 / simHz, clock()); if (r === "respawn") { gbiDeath(room, p); sendMe(p, {respawn: 1}); } else if (PS.changed(p.ps)) sendMe(p); }
    }
    const ms = performance.now() - t0; tickStats.n++; tickStats.sum += ms; if (ms > tickStats.max) tickStats.max = ms;
  }, 1000 / simHz);
  // fuses: one state array per gated floor, kept for the life of the room. Rules are in shared/fuses.js; this only relays them to the floor's players.
  const floorFuses = (room, scene) => room.fuses[scene] ||= newFloor();
  const sendFuses = (room, scene) => broadcast(room, {t: "fuses", scene, st: floorFuses(room, scene)}, undefined, scene);
  function releaseFuse(room, id, scene) {                              // a carrier who leaves a floor or the room puts the fuse back
    if (!GATED.includes(scene)) return;
    const next = fuseAct(floorFuses(room, scene), id, {a: "release"});
    if (next) { room.fuses[scene] = next; sendFuses(room, scene); }
  }
  // switches: the same idea for the floors that have them (state per floor, kept for the life of the room)
  const floorSwitches = (room, scene) => room.switches[scene] ||= newSwitches();
  const sendSwitches = (room, scene) => broadcast(room, {t: "switches", scene, st: floorSwitches(room, scene)}, undefined, scene);
  // keypads: the code is made here and never leaves; players only get the digits that have been found
  const floorKeypad = (room, scene) => room.keypads[scene] ||= newKeypad(rng);
  const keypadMsg = (room, scene) => ({t: "keypad", scene, ...keypadView(floorKeypad(room, scene), Date.now())});
  const sendKeypad = (room, scene) => broadcast(room, keypadMsg(room, scene), undefined, scene);
  // guns and ammo: one state per floor, kept for the life of the room; a player may carry one gun, and leaving puts their locker back
  const floorLoot = (room, scene) => room.loot[scene] ||= newLoot(scene);
  const sendLoot = (room, scene, extra = {}) => broadcast(room, {t: "loot", scene, st: floorLoot(room, scene), ...extra}, undefined, scene);
  function putBackLocker(room, id) {
    const held = room.armed.get(id); room.armed.delete(id); if (!held) return;
    const next = putBack(floorLoot(room, held), id); if (next) { room.loot[held] = next; sendLoot(room, held); }
  }
  // the finale: the alarm goes off once the doors are open and someone is in the store; everyone leaving through them ends the round
  const alarmMs = room => room.alarmAt ? Math.max(0, ALARM_MS - (Date.now() - room.alarmAt)) : 0;
  function maybeAlarm(room) {
    if (!room.finish || room.alarmAt || !room.power.on || ![...room.players.values()].some(p => p.scene === room.finish)) return;
    room.alarmAt = Date.now(); broadcast(room, {t: "alarm", ms: ALARM_MS});
  }
  // a row for the results screen: the old fields (id, name, place, ms) plus what the player did; stats were taken as they walked out
  const rowOf = (room, e) => { const s = room.out.get(e.id) || PS.newStats(); return {...e, char: s.char, downs: s.downs, deaths: s.deaths, revives: s.revives, shots: s.shots, hits: s.hits, beacons: s.beacons, score: score({deaths: s.deaths, revives: s.revives, ms: e.ms})}; };
  const resultsMsg = room => ({t: "results", rows: room.final, mode: room.mode, floors: room.floorList()});
  const inGame = p => typeof p.scene === "string" && Object.hasOwn(GAME_PLACES, p.scene);
  function checkDone(room) {
    if (!runDone(room.run, [...room.players.values()].filter(p => !inGame(p)).map(p => p.id))) return;          // a player inside a game does not hold the round: they are not ranked if it ends while they are in there
    room.run = finish(room.run); room.final = runResults(room.run).map(e => rowOf(room, e)); broadcast(room, resultsMsg(room));
    for (const r of room.final) earnFlag(room.players.get(r.id), "original_complete");          // everyone in the results finished the Original here: the server knows it without asking
    // one JSON line per finished round, with no player names; nothing is stored
    log(JSON.stringify({event: "run", ...runRecord({roomCode: room.code, mode: room.mode, startedAt: room.run.startedAt, endedAt: Date.now(), floors: room.floorList(),
      players: room.final.map(r => ({char: r.char, place: r.place, ms: r.ms, downs: r.downs, deaths: r.deaths, revives: r.revives, shots: r.shots}))})}));
    // and the record itself goes to the store, built here from what the server measured: who (by account, when they have one), their place, time and score
    store.saveRun({roomCode: room.code, mode: room.mode, startedAt: room.run.startedAt, endedAt: Date.now(), floors: room.floorList(),
      players: room.final.map(r => ({accountId: (room.out.get(r.id) || {}).account || null, name: r.name, char: r.char ?? 0, place: r.place, ms: Math.round(r.ms), downs: r.downs, deaths: r.deaths, revives: r.revives, shots: r.shots, score: r.score}))})
      .catch(e => log(JSON.stringify({event: "store_error", at: "run", error: e.message})));          // (no line on success: the round's one log line is the one above)
  }
  // ---- presence in page scenes (session 17). A scene the manifest marks `presence` (the parking lot, the street) is a place a room's players can be together. The
  // server runs nothing there: it knows who is in it and relays their position snapshots to the others of the room in the same scene. Each player's City clock, needs,
  // money, jobs and saves stay on their own page. A player may be in such a scene when the links a room can follow lead there with the flags they hold
  // (REGISTRY.canReach). The flags live in the browser until there are accounts (docs/BACKEND.md), so the server takes the client's word for them, except
  // `original_complete`, which it also knows for itself once the player has finished a round in this room.
  const PRESENCE = registry.presence, GAME_PLACES = registry.gamePlaces, FLAG_NAMES = new Set(registry.manifest.flags), PRESENCE_REACH = 2000;          // a presence scene can be long (Hallam Row runs 130 m); a position past this is not one
  function claimFlags(p, list) { p.claimed = new Set((Array.isArray(list) ? list : []).filter(f => FLAG_NAMES.has(f))); p.flags = new Set([...p.earned, ...p.claimed]); }
  function earnFlag(p, flag) {          // only the server's own round code comes here: a client's claim is never stored (RND-26)
    if (!p) return; p.earned.add(flag); p.flags.add(flag);
    if (p.account) store.setFlag(p.account, flag).catch(e => log(JSON.stringify({event: "store_error", at: "flag", error: e.message})));
  }
  // the presence scene a player asks to be in, or null (told why once, not with every snapshot)
  function presencePlace(room, p, wanted) {
    if (typeof wanted !== "string" || !(Object.hasOwn(PRESENCE, wanted) || Object.hasOwn(GAME_PLACES, wanted))) { p.noEntry = null; return null; }          // a game's room (`rdwe:teal`) is a place like the lot: relayed, not run (session 11)
    const r = registry.canReach(wanted, p.flags, room.mode);
    if (r.ok) { p.noEntry = null; return wanted; }
    if (p.noEntry !== wanted) { p.noEntry = wanted; send(p, {t: "noentry", scene: wanted, missing: r.missing}); }
    return null;
  }
  // what the others in a presence scene are sent about a player: where they are and how they move, and nothing a floor's rules would own
  const presenceSnap = (p, m) => ({t: "s", id: p.id, scene: p.scene, x: p.st.x, y: p.st.y, z: p.st.z, yaw: p.st.yaw, crouch: p.st.crouch ? 1 : 0, moving: p.st.moving ? 1 : 0, run: p.st.run ? 1 : 0,
    hp: Math.round(p.ps.hp.hp), ...(p.st.sub ? {sub: p.st.sub} : {}), ...(Number.isFinite(m.tod) && m.tod >= 0 && m.tod < 24 ? {tod: Math.round(m.tod * 100) / 100} : {})});

  // the room's host: the player who has been in it longest. They pick the next round at the store's doors for everyone (newround below).
  const hostOf = room => { let h = null; for (const p of room.players.values()) if (!h || p.seq < h.seq) h = p; return h ? h.id : null; };
  // the waiting room: everyone readies, then a countdown, then the round starts for the whole room (a round runs until the room empties)
  const lobbyMsg = room => ({t: "lobby", phase: room.phase, host: hostOf(room), countdownMs: room.timer ? countdownMs : null,
    players: [...room.players.values()].map(p => ({id: p.id, name: p.name, color: p.color, char: p.char, unit: p.unit, ready: p.ready}))});
  function lobbyChanged(room) {
    if (room.phase !== "lobby") return;
    clearTimeout(room.timer); room.timer = null;
    const all = [...room.players.values()];
    if (all.length && all.every(p => p.ready)) {
      room.timer = setTimeout(() => { room.timer = null; room.phase = "playing"; room.run = newRun(Date.now()); room.out = new Map(); room.floorMs = {}; room.final = null; for (const p of room.players.values()) { p.ps = newPlayerPS(room); sendMe(p); } broadcast(room, {t: "start"}); }, countdownMs);
    }
    broadcast(room, lobbyMsg(room));
  }
  wss.on("connection", (ws, req) => {
    let room = null, me = null;
    let account = null; const signedIn = sessions.read(req.headers.cookie) ? accountOf(req).then(a => { account = a; }) : null;          // a join with no cookie waits for nothing
    let tokens = RATE_BURST, lastMsg = Date.now(), dropped = 0;                // a message budget per connection: a burst, then RATE_PER_S; a flood is dropped, and a flooder is disconnected
    ws.on("message", async raw => {
      if (signedIn) await signedIn;          // messages keep their order: they all wait on the one lookup
      const nowMs = Date.now(); tokens = Math.min(RATE_BURST, tokens + (nowMs - lastMsg) / 1000 * RATE_PER_S); lastMsg = nowMs;
      if (tokens < 1) { if (++dropped > RATE_KICK) ws.close(1008, "too many messages"); return; }
      tokens--; dropped = Math.max(0, dropped - 0.1);
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m.t !== "string") return;
      if (!me) {
        if (m.t !== "join") return;
        const code = String(m.room || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "MAIN";
        const mode = m.mode === undefined ? DEFAULT_MODE : m.mode, def = typeof mode === "string" && Object.hasOwn(modes, mode) ? modes[mode] : null;
        if (!def) { send({ws}, {t: "refused", reason: "unknown_mode"}); return ws.close(); }
        if (def.status !== "built") { send({ws}, {t: "refused", reason: "soon", mode}); return ws.close(); }          // planned modes are listed but cannot be joined yet
        const key = partyKey(mode, code);
        const gbi = def.startChamber ? {waves: def.waves} : null;                   // Going back in: the room's scenes are the chambers the server can run, and it starts in the mode's first one
        room = rooms.get(key) || {code, mode, gbi, floorNames: gbi ? REGISTRY.chambers.filter(c => Object.hasOwn(FLOORS, c)) : def.floors, start: gbi ? def.startChamber : def.startScene, finish: def.finish ? def.finish.scene : null, max: def.players.max, players: new Map(), floors: {}, seq: 0, phase: "lobby", timer: null, fuses: {}, switches: {}, keypads: {}, power: newPower(), run: null, alarmAt: 0, loot: {}, armed: new Map(), out: new Map(), floorMs: {}, final: null, floorList() { return Object.entries(this.floorMs).map(([scene, ms]) => ({scene, ms})); }}; rooms.set(key, room);
        if (room.players.size >= room.max) { ws.send(JSON.stringify({t: "full", max: room.max})); return ws.close(); }
        const used = new Set([...room.players.values()].map(p => p.color));
        const taken = new Set([...room.players.values()].map(p => p.char));                    // a character you ask for is yours even if someone has it; with no choice you get one nobody has
        const char = Number.isInteger(m.char) && m.char >= 0 && m.char < NUM_CHARS ? m.char : ([...Array(NUM_CHARS).keys()].find(c => !taken.has(c)) ?? (room.seq % NUM_CHARS));
        me = {id: ++room.seq, seq: room.seq, ws, scene: null, ready: false, ps: newPlayerPS(room), st: null, char, earned: new Set(), claimed: new Set(), flags: new Set(), noEntry: null, name: String(m.name || "Player").replace(/[^\w .-]/g, "").slice(0, 16) || "Player",
              color: COLORS.find(c => !used.has(c)) || COLORS[0]};
        me.unit = FIRST_UNIT + COLORS.indexOf(me.color);                              // your own room on the hotel's floor 3: one per colour, so ten for ten players, and freed with the colour
        if (account) { me.account = account.id; for (const f of account.flags) if (FLAG_NAMES.has(f)) me.earned.add(f); }          // what the account holds, the server already knows
        claimFlags(me, m.flags);
        room.players.set(me.id, me);
        send(me, {t: "welcome", now: Date.now(), id: me.id, flags: [...me.earned].sort(), unit: me.unit, host: hostOf(room), room: code, mode: room.mode, floors: room.floorNames, start: room.start, max: room.max, finish: room.finish, phase: room.phase, power: room.power.on, alarmMs: alarmMs(room), exited: room.run ? room.run.exits : [], results: room.run?.ended ? room.final : null, players: [...room.players.values()].map(p => ({id: p.id, name: p.name, color: p.color, char: p.char, unit: p.unit, scene: p.scene}))});
        broadcast(room, {t: "join", id: me.id, name: me.name, color: me.color, char: me.char, unit: me.unit}, me.id);
        lobbyChanged(room);
        return;
      }
      if (room.closed) return;                                        // the host started a new round: this room is over, its players are on their way to the new one
      switch (m.t) {
        case "newround": {                                            // the host, at the store's doors, picks the next round for the whole room: a fresh room of that mode, same code
          const mode = m.mode, def = typeof mode === "string" && Object.hasOwn(modes, mode) ? modes[mode] : null;
          if (me.id !== hostOf(room)) { send(me, {t: "newround", refused: "not_host", host: hostOf(room)}); break; }
          if (!def || def.status !== "built") { send(me, {t: "newround", refused: "unknown_mode"}); break; }
          if (!me.flags.has("original_complete")) { send(me, {t: "newround", refused: "requires", missing: ["original_complete"]}); break; }
          const key = partyKey(room.mode, room.code);
          if (rooms.get(key) === room) rooms.delete(key);
          clearTimeout(room.timer); room.timer = null; room.closed = true;
          broadcast(room, {t: "newround", mode, code: room.code});
          break;
        }
        case "ready":
          me.ready = !!m.ready; lobbyChanged(room);
          break;
        case "flags": claimFlags(me, m.flags); break;                 // the flags this browser holds (see the presence notes above)
        case "s": {                                                   // a player's state goes only to those on the same floor; everyone else just learns which floor you are on
          const onFloor = typeof m.scene === "string" && Object.hasOwn(FLOORS, m.scene) && room.floorNames.includes(m.scene);          // the server runs only the mode's floors (the solo-only passages and games never reach a room)
          const scene = onFloor ? m.scene : presencePlace(room, me, m.scene), there = !onFloor && scene !== null, reach = there ? PRESENCE_REACH : 100;          // or a presence scene: relayed, not run
          const was = me.scene; me.scene = scene;
          const f = k => Number.isFinite(m[k]) ? m[k] : 0, inMap = Math.abs(f("x")) <= reach && Math.abs(f("z")) <= reach && f("y") > -20 && f("y") < 30;          // a position off the map (or not a number) is ignored: the player stays where they were
          if (!inMap && me.st) { m = {...m, x: me.st.x, y: me.st.y, z: me.st.z}; }
          me.st = {x: f("x"), y: f("y"), z: f("z"), yaw: f("yaw"), crouch: !!m.crouch, moving: !!m.moving, run: !!m.run, carry: !!m.carry, cloak: !!m.cloak, dead: !!m.dead, imm: !!m.imm, ...(there && typeof m.sub === "string" && /^\w{1,24}$/.test(m.sub) ? {sub: m.sub} : {})};          // sub: which room of a game's stage the spot is in (the Intern); a short name, relayed and not read
          if (there) { if (scene !== APT_SCENE) broadcast(room, presenceSnap(me, m), me.id, scene); }          // the apartment is everyone's own (a room number each): nobody is shown in yours
          else broadcast(room, {...m, id: me.id, hp: Math.round(me.ps.hp.hp), cloak: PS.cloakOn(me.ps) ? 1 : 0, gun: me.ps.gun ? 1 : 0, dead: PS.isDown(me.ps) ? 1 : 0, imm: PS.isImmune(me.ps, clock()) ? 1 : 0}, me.id, scene);          // health, cloak, gun and being down are the server's word, not the client's
          if (was !== scene) {
            ensureFloor(room, scene); pruneFloors(room);
            broadcast(room, {t: "p", id: me.id, scene}, me.id);
            if (was) releaseFuse(room, me.id, was);
            if (GATED.includes(scene)) send(me, {t: "fuses", scene, st: floorFuses(room, scene)});
            if (SWITCH_FLOORS.includes(scene)) send(me, {t: "switches", scene, st: floorSwitches(room, scene)});
            if (KEYPAD_FLOORS.includes(scene)) send(me, keypadMsg(room, scene));
            if (LOOT_FLOORS.includes(scene)) send(me, {t: "loot", scene, st: floorLoot(room, scene)});
            maybeAlarm(room);
            gbiArrive(room, me, scene);
            if (inGame(me)) checkDone(room);          // the last of the others may already be out: going into a game must not leave the round open
          }
          break;
        }
        case "goto": {                                                // jump to a friend: their place and spot, only for someone in this party who is standing on a floor or in a presence scene
          const to = room.players.get(m.to);
          if (!to || to === me || !to.scene || !to.st) break;
          if (to.scene === APT_SCENE && to.unit !== me.unit) { send(me, {t: "goto", id: to.id, scene: to.scene, refused: "private"}); break; }          // their own apartment: nobody else's door opens to it
          const may = registry.canReach(to.scene, me.flags, room.mode);          // a friend in a page scene (session 17): only if the links a room can follow let you in there too
          if (!may.ok) { send(me, {t: "goto", id: to.id, scene: to.scene, refused: "requires", missing: may.missing}); break; }
          send(me, {t: "goto", id: to.id, scene: to.scene, x: to.st.x, y: to.st.y, z: to.st.z, ...(to.st.sub ? {sub: to.st.sub} : {})});
          break;
        }
        case "keypad": {                                              // read a note ("find") or type the code ("try") on the floor you are on
          const scene = me.scene;
          if (!KEYPAD_FLOORS.includes(scene)) break;
          if (m.a === "find") { const next = keypadFind(floorKeypad(room, scene), m.i); if (next) { room.keypads[scene] = next; sendKeypad(room, scene); } }
          else if (m.a === "try") {
            const before = floorKeypad(room, scene).fails, r = tryCode(floorKeypad(room, scene), m.code, Date.now());
            if (r.st) { room.keypads[scene] = r.st; sendKeypad(room, scene); if (r.st.fails > before && me.st) room.floors[scene]?.alertNear(me.st.x, me.st.z); }          // a wrong code is loud
            else if (r.locked) send(me, keypadMsg(room, scene));       // tell them how long the lock has left
          }
          break;
        }
        case "power": {                                               // throw the building's power from the L3 box or the L4 far switch; everyone in the room hears of it
          const next = throwPower(room.power, me.scene);
          if (next) {
            room.power = next; broadcast(room, {t: "power", on: true, by: next.by}); maybeAlarm(room);
            room.floors.L4?.powerOn();                                // the store's glass doors open: a way through for monsters too
            if (next.by === "L4" && me.scene === "L4" && me.st) room.floors.L4?.alertNear(me.st.x, me.st.z);          // the far switch is loud
          }
          break;
        }
        case "shot": {                                                // a ray-gun shot: the floor's host (who runs the monsters) decides the hit; everyone else just sees the beam
          const scene = me.scene; if (!scene) break;
          const nums = (v, n) => Array.isArray(v) && v.length === n && v.every(x => typeof x === "number" && Number.isFinite(x)) ? v : null;
          const o = nums(m.o, 3), d = nums(m.d, 3); if (!o || !d) break;
          const e = nums(m.e, 3) || [o[0] + d[0] * 25, o[1] + d[1] * 25, o[2] + d[2] * 25];
          // a genuine shot with a round to spend: the server decides what it does (a banished monster sends the floor a zap)
          const shot = room.floors[scene]?.shot(me, o, d, () => PS.shoot(me.ps, clock()) && (sendMe(me), true));
          if (!shot) break;
          if (shot.r) PS.shotHit(me.ps);
          broadcast(room, {t: "beam", id: me.id, o, e}, me.id, scene);
          break;
        }
        case "bolt": {                                                // Going back in: a crossbow bolt. The server takes the bolt and decides the kill; the others see it fly
          const r = room.gbi && room.floors[me.scene]?.bolt(me, m.o, m.d, () => PS.shootBow(me.ps) && (sendMe(me), true));
          if (!r) break;
          if (r.m) PS.shotHit(me.ps);
          broadcast(room, {t: "beam", id: me.id, o: m.o, e: r.e, bolt: 1}, me.id, me.scene);
          break;
        }
        case "gear": if (room.gbi && (m.a === "e" ? PS.gbiSetE(me.ps, m.g) : PS.gbiGear(me.ps, m.a, m.g))) sendMe(me); break;
        case "buy": { const it = shopItem(m.id); if (room.gbi && it && PS.GBI_COUNTED.includes(it.id) && PS.gbiGive(me.ps, it.id, it.n)) sendMe(me); break; }          // the safe house's shop: the server adds what it owns; the page pays from its wallet
        case "stash": if (room.gbi && PS.GBI_COUNTED.includes(m.id) && (m.op === "take" ? PS.gbiGive(me.ps, m.id, 1) : m.op === "put" ? PS.gbiTake(me.ps, m.id, 1) : false)) sendMe(me); break;          // the stash (the browser's): one at a time          // Going back in, at the locker: take a piece of gear or leave it there; "e" chooses what the E slot holds
        case "use": {                                                 // Going back in: Q (slot 0, a flash-vial thrown to x, z) or E (slot 1, a land mine or tripwire where you stand)
          const f = room.gbi && room.floors[me.scene], slot = m.slot === 0 ? 0 : m.slot === 1 ? 1 : -1, kind = f ? PS.gbiSlot(me.ps, slot) : null;
          if (!kind || !me.st || (kind === "flash" && !f.flashOk(me, m.x, m.z)) || !PS.gbiUse(me.ps, slot)) break;
          sendMe(me);
          if (kind === "flash") f.flash(me, m.x, m.z); else f.setTrap(me, kind);
          break;
        }
        case "beacon": {                                              // a thrown AFK Beacon: everyone else on the floor learns where it lies (the host's monsters then swarm it)
          const scene = me.scene, x = Number(m.x), z = Number(m.z); if (!scene || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 500 || Math.abs(z) > 500) break;
          room.floors[scene]?.beacon(me, x, z, () => PS.throwBeacon(me.ps, clock()) && (sendMe(me), true));          // one you carry, a second apart                         // the monsters swarm it; the floor's players see where it lies
          break;
        }
        case "loot": {                                                // open a locker (a gun and a cloak), take an ammo pack or a beacon on the floor you are on
          const scene = me.scene; if (!LOOT_FLOORS.includes(scene) || !["locker", "pack", "beacon", "med"].includes(m.k) || PS.isDown(me.ps)) break;
          const st = floorLoot(room, scene);
          if (m.k === "locker") {
            const next = takeLocker(st, m.i, me.id, me.ps.gun);
            if (next) { room.loot[scene] = next; room.armed.set(me.id, scene); PS.gotLocker(me.ps); sendLoot(room, scene, {by: me.id, k: "locker"}); sendMe(me); }
          } else if (m.k === "med") {                                 // the first chamber's med kit (Going back in)
            const next = room.gbi && me.ps.gbi && takeMed(st, m.i, me.id, me.ps.gbi.kit.n.med || 0, KIT_MAX.med);
            if (next && PS.gbiGive(me.ps, "med", 1)) { room.loot[scene] = next; sendLoot(room, scene, {by: me.id, k: "med"}); sendMe(me); }
          } else if (m.k === "beacon") {
            const next = takeBeacon(st, m.i, me.id, me.ps.beacons);
            if (next) { room.loot[scene] = next; PS.gotBeacon(me.ps); sendLoot(room, scene, {by: me.id, k: "beacon"}); sendMe(me); }
          } else {
            const next = takePack(st, m.i, me.id, me.ps.rounds);
            if (next) { room.loot[scene] = next; PS.gotPack(me.ps); sendLoot(room, scene, {by: me.id, k: "pack"}); sendMe(me); }
          }
          break;
        }
        case "cloak": if (PS.toggleCloak(me.ps)) sendMe(me); break;
        case "cloak2": if (me.scene && PS.shortCircuit(me.ps)) { room.floors[me.scene]?.cloakBlast(me); sendMe(me); } break;          // the cloak's secondary: short-circuit it and stun the monsters round you
        case "beacon2": if (me.scene) room.floors[me.scene]?.reverseBeacon(me); break;                                                // a beacon's secondary: reverse its frequency       // switch the cloak on or off (it drains on the server's clock)
        case "exit": {                                                // walked out of the store onto the parking lot
          if (me.scene !== "L4" || !room.power.on || !room.run) break;
          const r = exitPlayer(room.run, me.id, Date.now(), me.name);
          if (r) { room.run = r.run; room.out.set(me.id, {...PS.statsOf(me.ps), char: me.char, account: me.account || null}); broadcast(room, {t: "exited", ...r.entry}); checkDone(room); }
          break;
        }
        case "switch": {                                              // flip one switch on the floor you are on
          const scene = me.scene;
          if (!SWITCH_FLOORS.includes(scene)) break;
          const next = flipSwitch(floorSwitches(room, scene), m.i);
          if (next) { room.switches[scene] = next; sendSwitches(room, scene); if (me.st) room.floors[scene]?.alertNear(me.st.x, me.st.z); }          // a flipped switch is loud
          break;
        }
        case "fuse": {                                                // take / slot / drop a fuse on the floor you are on
          const scene = me.scene;
          if (!GATED.includes(scene) || !["take", "slot", "drop"].includes(m.a)) break;
          const next = fuseAct(floorFuses(room, scene), me.id, {a: m.a, i: m.i, x: m.x, z: m.z});
          if (next) { room.fuses[scene] = next; sendFuses(room, scene); }
          break;
        }
        case "door": {                                                // open or shut a door near you (the floor checks)
          const scene = me.scene; if (typeof m.name !== "string") break;
          room.floors[scene]?.playerDoor(me, m.name.slice(0, 64), m.open);
          break;
        }
        case "drink": if (room.gbi && PS.drinkBrew(me.ps, m.kind, clock())) sendMe(me); break;          // Old Brew or Spicy Brew: the count, and what a hit costs
        case "trip": if (room.gbi && PS.takeTrip(me.ps, m.kind, clock())) sendMe(me); break;                     // one of the four trips: the count, and Green Leaf's calm
        case "starve": if (room.gbi && PS.starve(me.ps, clock())) sendMe(me); break;                     // the page's hunger ran out with a Spicy Brew running: the tick applies the death
        case "med":                                                   // the med kit on yourself: "start", "stop" (cancelled), "done" (2.5 s since the start)
          if (!room.gbi) break;
          if (m.a === "start") PS.medStart(me.ps, clock()); else if (m.a === "stop") PS.medStop(me.ps); else if (m.a === "done" && PS.medDone(me.ps, clock())) sendMe(me);
          break;
        case "revive": {                                              // a teammate within reach on the same floor lifts you: 50 HP and a few safe seconds
          const to = room.players.get(m.to);
          if (!to || !to.scene || to.scene !== me.scene || to === me || !me.st || !to.st || PS.isDown(me.ps) || !PS.isDown(to.ps)) break;
          if (Math.hypot(me.st.x - to.st.x, me.st.z - to.st.z) > PS.REVIVE_R || Math.abs(me.st.y - to.st.y) > 2) break;
          const kit = !!m.med && room.gbi && PS.liftWithKit(me.ps, to.ps, clock());          // with a med kit the lift is quicker and they stand at 100 (docs/ITEMS.md 6.1)
          if (kit || PS.lift(to.ps, clock())) { PS.gaveRevive(me.ps); send(to, {t: "revived", by: me.id}); sendMe(to); if (kit) sendMe(me); }
          break;
        }
      }
    });
    ws.on("close", () => {
      if (!room || !me) return;
      releaseFuse(room, me.id, me.scene);
      putBackLocker(room, me.id);
      room.players.delete(me.id); pruneFloors(room);
      broadcast(room, {t: "leave", id: me.id});
      const key = partyKey(room.mode, room.code);
      if (!room.players.size) { clearTimeout(room.timer); if (rooms.get(key) === room) rooms.delete(key); }          // (a room closed by a new round may share its key with the new one: leave that be)
      else if (!room.closed) { broadcast(room, {t: "host", id: hostOf(room)}); lobbyChanged(room); checkDone(room); }
    });
  });
  return new Promise(resolve => httpServer.listen(port, () => resolve({httpServer, wss, port: httpServer.address().port, rooms, tickStats,
    close: () => new Promise(r => { clearInterval(ticker); for (const c of wss.clients) c.terminate(); wss.close(); httpServer.close(r); })})));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] || process.env.PORT || 8080);
  // with DATABASE_URL the accounts live in PostgreSQL (pending migrations are applied first); without it they live in memory and end with the process
  const url = process.env.DATABASE_URL, secret = process.env.SESSION_SECRET;
  if (url && !secret) { console.error("DATABASE_URL is set but SESSION_SECRET is not: sessions would be lost at every restart. Set SESSION_SECRET (32 random bytes or more)."); process.exit(1); }
  const store = url ? await (await import("./store/index.js")).openPgStore(url, {log: l => console.log(l)}) : undefined;
  // Discord sign-in is on when all three are set (and the session secret): the application's id and secret, and the redirect address registered for it
  const d = {clientId: process.env.DISCORD_CLIENT_ID, clientSecret: process.env.DISCORD_CLIENT_SECRET, redirectUri: process.env.DISCORD_REDIRECT_URI}, dSet = Object.values(d).filter(Boolean).length;
  if (dSet && (dSet < 3 || !secret)) { console.error("Discord sign-in needs DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_REDIRECT_URI and SESSION_SECRET: set all four or none."); process.exit(1); }
  const s = await createServer({port, ...(store ? {store} : {}), ...(secret ? {sessionSecret: secret} : {}), ...(dSet ? {discord: d} : {})});
  console.log(`esc-ZINE99: http://localhost:${s.port}/   (rooms: ?room=CODE)`);
}
