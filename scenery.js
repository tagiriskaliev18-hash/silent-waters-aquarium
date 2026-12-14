(function (W) {
  if (!W || !W.renderer || !W.scene) return;
  const T = W.THREE || window.THREE, S = W.scene;
  const rnd = W.rnd || ((a, b) => a + Math.random() * (b - a));

  // ---------- shared helpers ----------
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const lam = (c, s) => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide, flatShading: !!s });
  const std = (c, r, m) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m || 0, side: T.DoubleSide, flatShading: true });

  // ---------- sand: instanced fine grains ----------
  const gGeo = new T.IcosahedronGeometry(0.022, 0);
  const gMat = new T.MeshLambertMaterial({ color: 0xd8c49a, flatShading: true });
  const N = 4200;
  const grains = new T.InstancedMesh(gGeo, gMat, N);
  const dummy = new T.Object3D(), col = new T.Color();
  for (let i = 0; i < N; i++) {
    const x = rnd(-5.4, 5.4), z = rnd(-2.7, 2.7);
    // gentle dune undulation
    const y = -2.7 + 0.035 * Math.sin(x * 1.3) * Math.cos(z * 1.1) + rnd(-0.012, 0.012);
    dummy.position.set(x, y, z);
    dummy.rotation.set(rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28));
    const s = rnd(0.6, 1.5); dummy.scale.set(s, s * 0.7, s);
    dummy.updateMatrix(); grains.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.11 + rnd(-0.02, 0.02), 0.32, 0.62 + rnd(-0.09, 0.09));
    grains.setColorAt(i, col);
  }
  grains.instanceMatrix.needsUpdate = true; grains.instanceColor.needsUpdate = true;
  S.add(grains);

  // ---------- slate clusters: broken faceted rocks ----------
  function slateCluster(cx, cz, n, scale) {
    const g = new T.Group();
    for (let i = 0; i < n; i++) {
      const r = rnd(0.18, 0.55) * scale;
      const geo = new T.IcosahedronGeometry(r, 0);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) {
        p.setXYZ(k, p.getX(k) * rnd(0.7, 1.3), p.getY(k) * rnd(0.35, 0.8), p.getZ(k) * rnd(0.7, 1.3));
      }
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, std(new T.Color().setHSL(0.6, 0.06, rnd(0.16, 0.3)), 0.85));
      m.position.set(rnd(-0.7, 0.7) * scale, rnd(-0.05, 0.15) * scale, rnd(-0.7, 0.7) * scale);
      m.rotation.set(rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28));
      m.scale.y = rnd(0.5, 0.9);
      g.add(m);
    }
    g.position.set(cx, -2.68, cz);
    S.add(g);
  }
  slateCluster(-4.2, -1.6, 9, 1.3);
  slateCluster(-4.9, 0.6, 6, 1.0);
  slateCluster(4.6, 1.5, 8, 1.15);
  slateCluster(3.9, -1.9, 5, 0.9);
  slateCluster(0.4, 2.1, 4, 0.7);

  // ---------- driftwood: branching tapered tubes ----------
  function branch(from, dir, len, rad, depth, parentMat) {
    const end = from.clone().addScaledVector(dir, len);
    const seg = new T.CylinderGeometry(rad * 0.6, rad, len, 6, 1);
    seg.translate(0, len / 2, 0);
const m = new T.Mesh(seg, parentMat);
    m.position.copy(from);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
    S.add(m);
    if (depth <= 0) return;
    const nb = 2 + (rnd(0, 1) > 0.5 ? 1 : 0);
    for (let i = 0; i < nb; i++) {
      const nd = dir.clone()
        .add(V(rnd(-0.8, 0.8), rnd(-0.1, 0.5), rnd(-0.8, 0.8)))
        .normalize();
      branch(end.clone(), nd, len * rnd(0.55, 0.8), rad * 0.62, depth - 1, parentMat);
    }
  }
  const woodMat = std(0x6b5236, 0.9);
  branch(V(-4.6, -2.6, -0.9), V(0.55, 0.5, 0.35).normalize(), 1.1, 0.14, 3, woodMat);
  branch(V(4.9, -2.6, 1.9), V(-0.5, 0.55, -0.3).normalize(), 1.0, 0.12, 2, woodMat);

  // ---------- ribbon-leaf plant clusters ----------
  function ribbonGeo(len, wid, curl, twist) {
    const segs = 10, pos = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const w = wid * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.05)) * (1 - u * 0.35);
      const bend = curl * u * u;
      const tw = twist * u;
      const cx = Math.sin(tw) * w, cy = len * u, cz = bend;
      pos.push(-w * Math.cos(tw) + cx, cy, cz - Math.sin(tw) * w);
      pos.push(w * Math.cos(tw) + cx, cy, cz + Math.sin(tw) * w);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const plants = [];
  function plantCluster(cx, cz, hue) {
    const grp = new T.Group();
    const topMat = std(new T.Color().setHSL(hue, 0.55, rnd(0.28, 0.42)), 0.7);
    const botMat = std(new T.Color().setHSL(hue, 0.5, rnd(0.14, 0.22)), 0.85);
    const nLeaf = 9 + Math.floor(rnd(0, 6));
    for (let i = 0; i < nLeaf; i++) {
      const len = rnd(1.1, 2.4), wid = rnd(0.07, 0.13);
      const geo = ribbonGeo(len, wid, rnd(-0.9, 0.9), rnd(-2.2, 2.2));
      const m = new T.Mesh(geo, [topMat, botMat]);
      m.material = topMat;
      m.position.set(rnd(-0.18, 0.18), 0, rnd(-0.18, 0.18));
      m.rotation.set(rnd(-0.35, 0.35), rnd(0, 6.28), rnd(-0.35, 0.35));
      grp.add(m);
    }
    grp.position.set(cx, -2.68, cz);
    S.add(grp);
    plants.push(grp);
  }
  // 18 clusters, dense at edges, asymmetric
  const edgeSpots = [
    [-5.0, -1.2, 0.28], [-4.6, 0.4, 0.3], [-5.2, 1.6, 0.26], [-4.1, -2.2, 0.32],
    [-4.8, -0.2, 0.24], [-3.7, 1.2, 0.33], [-5.1, 2.3, 0.27], [-4.3, -0.9, 0.29],
    [5.0, 1.1, 0.27], [4.7, -0.6, 0.31], [5.2, 2.1, 0.25], [4.2, 0.3, 0.34],
    [4.9, -1.8, 0.28], [3.8, 1.8, 0.3], [5.1, -2.4, 0.26], [4.4, 2.4, 0.32],
    [-2.6, -2.3, 0.29], [3.0, -2.4, 0.27]
  ];
  for (const [x, z, h] of edgeSpots) plantCluster(x, z, h);

  // ---------- per-frame sway ----------
  W.sway = W.sway || (() => {});
  W.plantSway = (t) => {
    for (let i = 0; i < plants.length; i++) {
      const g = plants[i];
      const ph = i * 1.7;
      g.rotation.z = Math.sin(t * 0.9 + ph) * 0.05;
      g.rotation.x = Math.cos(t * 0.7 + ph * 1.3) * 0.04;
    }
  };
  if (!W._aquaTick) {
    W._aquaTick = true;
    const loop = () => {
      if (W.plantSway) W.plantSway((W.t || 0));
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
})(window.W || (window.W = {}));
