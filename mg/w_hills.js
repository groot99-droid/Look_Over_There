// What the four endless-hills views share (docs/MINIGAMES.md, "In-world activities"): a group of the view's own meshes in the scene, the ground under a point, a text texture,
// and taking it all down again. Not a game's view: mg/world.js only imports mg/w_<id>.js. The geometry that is not three.js is shared/mgw_hills.js.
// The hills have no Play_ parts for these games, so each view builds its own equipment near the spot, clear of the scene's own baked props (the stone tower, the mushroom ring, the
// door frame, the chalk grid), and removes it on leave.
export function kit(THREE, scene, site, name) {
  const mats = [], geos = [], texs = [], group = new THREE.Group();
  group.name = name; scene.add(group);
  let grass = null; site.root.traverse(o => { if (!grass && o.isMesh && /^Grass/.test(o.name)) grass = o; });
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
  // the grass's height at (x, z); the placement's own height where the scene has no grass to ask
  const ground = (x, z) => {
    if (!grass) return site.at[1];
    grass.updateWorldMatrix(true, false); ray.set(from.set(x, site.at[1] + 40, z), down);
    const h = ray.intersectObject(grass, false)[0]; return h ? h.point.y : site.at[1];
  };
  const mat = (color, o = {}) => { const m = new THREE.MeshLambertMaterial({color, ...o}); mats.push(m); return m; };
  const basic = (color, o = {}) => { const m = new THREE.MeshBasicMaterial({color, ...o}); mats.push(m); return m; };
  const geo = g => { geos.push(g); return g; };
  const add = (g, m, parent = group) => { const o = new THREE.Mesh(geo(g), m); parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z, parent = group) => { const o = add(new THREE.BoxGeometry(w, h, d), m, parent); o.position.set(x, y, z); return o; };
  // a canvas drawn by draw(ctx, w, h), as a texture; call redraw() after the drawing changes
  function canvasTex(w, h, draw) {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"), t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texs.push(t);
    const redraw = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; }; redraw();
    return {tex: t, redraw};
  }
  const destroy = () => {
    if (group.parent) group.parent.remove(group);
    for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); for (const t of texs) t.dispose();
  };
  return {group, ground, mat, basic, add, box, canvasTex, destroy, hasGrass: !!grass};
}
