(function () {
  if (!W.renderer) return;

  const V = THREE.Vector3, G = THREE.Group, S = THREE.SphereGeometry, B = THREE.BoxGeometry;

  function deform(geo, fn) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = fn(x, y, z);
      p.setXYZ(i, r[0], r[1], r[2]);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  function taper(t) { // t: 0 nose .. 1 tail-root
    return Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.92 + 0.04))), 0.62);
  }

  function bodyGeo(len, h, w) {
    const g = new S(1, 28, 20);
    deform(g, (x, y, z) => {
      const t = (x + 1) * 0.5;
      const s = taper(t);
      const squash = 0.72 + 0.28 * Math.sin(Math.PI * t);
      return [x * len * 0.5, y * h * s * squash, z * w * s * squash];
    });
    return g;
  }

  function finGeo(len, h, spread, fork) {
    // flat tapered blade along -X, forked trailing edge
    const g = new THREE.BufferGeometry();
    const n = 10, verts = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = -t * len;
      const w = h * Math.pow(Math.sin(Math.PI * (0.15 + 0.85 * t)), 0.8) * spread;
      const f = fork ? Math.abs(Math.sin(t * Math.PI)) * 0 : 0;
      verts.push(x, w + f, 0, x, -w - f, 0);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function eye(parent, x, y, z, r) {
    const ring = new THREE.Mesh(new S(r, 14, 10), new THREE.MeshPhysicalMaterial({
      color: 0x101418, roughness: 0.12, metalness: 0.4, clearcoat: 1
    }));
    ring.position.set(x, y, z);
    ring.scale.set(0.6, 1, 1);
    parent.add(ring);
    const glint = new THREE.Mesh(new S(r * 0.34, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(x + r * 0.5, y + r * 0.35, z + r * 0.55);
    parent.add(glint);
  }

  const MAT = {
    tetra: () => new THREE.MeshPhysicalMaterial({
      color: 0x1e6fd0, roughness: 0.18, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1
    }),
    ram: () => new THREE.MeshPhysicalMaterial({
      color: 0xb5642a, roughness: 0.16, metalness: 0.95, clearcoat: 1
    }),
    cory: () => new THREE.MeshPhysicalMaterial({
      color: 0xb9a67c, roughness: 0.3, metalness: 0.15, clearcoat: 0.8
    })
  };

  W.makeFish = function (spec) {
    const kind = spec || 'tetra';
    const len = kind === 'ram' ? 0.9 : kind === 'cory' ? 0.75 : 0.58;
    const h = len * 0.42, w = len * 0.22;
    const root = new G();
    root.name = 'fish';

    const mat = MAT[kind] ? MAT[kind]() : MAT.tetra();

    // --- body ---
    const body = new THREE.Mesh(bodyGeo(len, h, w), mat);
    body.name = 'body';
    root.add(body);

    // --- side streaks / stripes (both sides) ---
    function addStreak(zs) {
      const g = new THREE.BufferGeometry();
      const n = 16, verts = [], idx = [];
      for (let i = 0; i <= n; i++) {
const t = i / n;
        const x = (t - 0.5) * len * 0.82;
        const y = h * 0.18 + Math.sin(t * Math.PI) * h * 0.22;
        const z = zs * w * 0.92 * taper(t) * 1.02;
        const hh = h * 0.16 * Math.pow(Math.sin(Math.PI * (0.1 + 0.85 * t)), 0.7);
        verts.push(x, y + hh, z, x, y - hh, z);
      }
      for (let i = 0; i < n; i++) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    }

    if (kind === 'tetra') {
      [1, -1].forEach(s => {
        const blue = new THREE.Mesh(addStreak(s), new THREE.MeshPhysicalMaterial({
          color: 0x2f9bff, roughness: 0.12, metalness: 0.5, clearcoat: 1, transparent: true, opacity: 0.92
        }));
        root.add(blue);
        const red = new THREE.Mesh(addStreak(s * 0.97), new THREE.MeshPhysicalMaterial({
          color: 0xff2f3e, roughness: 0.14, metalness: 0.4, clearcoat: 1, transparent: true, opacity: 0.85
        }));
        red.position.y = -h * 0.14;
        root.add(red);
      });
    } else if (kind === 'cory') {
      [1, -1].forEach(s => {
        for (let k = 0; k < 3; k++) {
          const st = new THREE.Mesh(addStreak(s), new THREE.MeshPhysicalMaterial({
            color: 0x3a3226, roughness: 0.35, metalness: 0.2, clearcoat: 0.6
          }));
          st.position.x = (k - 1) * len * 0.2;
          st.scale.y = 0.7;
          root.add(st);
        }
      });
    }

    // --- eye rings ---
    const ex = len * 0.36, ey = h * 0.32, ez = w * 0.72, er = len * 0.075;
    eye(root, ex, ey, ez, er);
    eye(root, ex, ey, -ez, er);

    // --- dorsal fin ---
    const dorsal = new THREE.Mesh(finGeo(len * 0.3, h * 0.55, 1, 0), new THREE.MeshPhysicalMaterial({
      color: kind === 'ram' ? 0xa85a24 : 0x7fd0e8, roughness: 0.25, metalness: 0.3,
      transparent: true, opacity: 0.72, side: THREE.DoubleSide
    }));
    dorsal.position.set(-len * 0.02, h * 0.8, 0);
    dorsal.rotation.z = Math.PI * 0.5;
    root.add(dorsal);

    // --- tail pivot ---
    const tailGroup = new G();
    tailGroup.name = 'tail';
    tailGroup.position.set(-len * 0.5, 0, 0);
    const tail = new THREE.Mesh(finGeo(len * 0.34, h * 0.85, 1, 1), new THREE.MeshPhysicalMaterial({
      color: kind === 'ram' ? 0xb5642a : 0x9fdcea, roughness: 0.2, metalness: 0.35,
      transparent: true, opacity: 0.66, side: THREE.DoubleSide
    }));
    tailGroup.add(tail);
    root.add(tailGroup);

    // --- pectoral fins (both sides) ---
    [1, -1].forEach(s => {
      const p = new THREE.Mesh(finGeo(len * 0.16, h * 0.28, 1, 0), new THREE.MeshPhysicalMaterial({
        color: 0x8fd0e0, roughness: 0.28, metalness: 0.25, transparent: true, opacity: 0.6,
        side: THREE.DoubleSide
      }));
      p.name = s > 0 ? 'pectoralR' : 'pectoralL';
      p.position.set(len * 0.18, -h * 0.25, s * w * 0.8);
      p.rotation.y = s * 0.5;
      p.rotation.z = -0.4;
      root.add(p);
    });

    root.userData.tail = tailGroup;
    return root;
  };
})();
