(function(){
  var W = window.W;
  if (!W?.renderer || !window.THREE) return;
  var loader = new THREE.TextureLoader();

  var specs = {
    tetra: { w: 1.24, h: 0.54, path: 'assets/tetra.webp' },
    ram:   { w: 1.36, h: 1.03, path: 'assets/ram.webp' },
    cory:  { w: 1.19, h: 0.61, path: 'assets/cory.webp' }
  };

  var textures = {};
  W.fishPhotoReady = W.fishPhotoReady || 0;
  for (var k in specs) {
    (function(kind){
      var tex = loader.load(specs[kind].path, function(){
        W.fishPhotoReady = (W.fishPhotoReady || 0) + 1;
      });
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, W.renderer.capabilities.getMaxAnisotropy());
    textures[kind] = tex;
    })(k);
  }

  W.fishBasePositions = W.fishBasePositions || {};
  W.fish = [];

  W.makeFish = function(kind){
    var spec = specs[kind] || specs.tetra;
    var root = new THREE.Group();
    root.name = 'fish';

    var geo = new THREE.PlaneGeometry(spec.w, spec.h, 12, 3);
    var mat = new THREE.MeshBasicMaterial({
      map: textures[kind] || null,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false, alphaTest: .035
    });

    var mesh = new THREE.Mesh(geo, mat);
    root.add(mesh);

    var tail = new THREE.Object3D();
    root.add(tail);
    root.userData.tail = tail;

    root.userData.kind = kind;
    root.userData.mesh = mesh;
    root.userData.basePositions = geo.attributes.position.array.slice();
    root.userData.halfWidth = spec.w * 0.5;

    W.fishBasePositions[kind] = W.fishBasePositions[kind] || { w: spec.w, h: spec.h };

    W.fish.push(root);
    W.visualFishCount = W.fish.length;
    return root;
  };

  W.fishVisualTick = function(t){
    if (!W.scene) return;
    var time = (typeof t === 'number') ? t : (performance.now() * 0.001);
    var fish = W.fish || W.fishes || [];
    if (!fish.length) return;

    W.visualFishCount = fish.length;

    for (var i = 0; i < fish.length; i++){
      var root = fish[i];
      if (!root || !root.userData) continue;
      var mesh = root.userData.mesh;
      var tail = root.userData.tail;
      if (!mesh) continue;

      var steering = tail?.rotation.y || 0;

      var geo = mesh.geometry;
      var pos = geo.attributes.position;
      var arr = pos.array;
      var base = root.userData.basePositions;
      if (!base || base.length !== arr.length) continue;

      var halfW = root.userData.halfWidth || 1;
      var phase = time * 6.0 + i * 1.7;

      for (var v = 0; v < arr.length; v += 3){
        var bx = base[v];
        var by = base[v + 1];
        var bz = base[v + 2];

        var xn = bx / halfW;
        var w = Math.pow(Math.max(0,-xn),1.45);
        var bend = Math.sin(phase - xn * 2.2) * 0.06 * w;
        var flex = Math.cos(phase * 0.9 - xn * 1.6) * 0.02 * w;

        arr[v] = bx;
        arr[v + 1] = by + bend;
        arr[v + 2] = bz + flex + steering * w * .20;
      }

      pos.needsUpdate = true;

    }
  };
})();
