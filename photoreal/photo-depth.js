(function(){
  if(!window.W?.renderer || !window.THREE)return;
  var W=window.W;
  var IMG_W=1672, IMG_H=941;
  var POLY=[[566,610],[661,586],[759,581],[804,557],[874,513],[935,476],[1051,470],[1172,447],[1240,420],[1290,390],[1300,408],[1246,441],[1178,465],[1053,485],[945,491],[888,534],[810,580],[761,595],[673,602],[578,625]];
  var mesh=null, pts=null, geo=null, pgeo=null;
  var lastKey="";

  function viewEl(){
    var c=W.canvas||document.querySelector('canvas');
    return (c&&c.parentElement)||document.querySelector('.glass-view');
  }
  function imgEl(){
    return document.querySelector('.glass-view img')||document.querySelector('.glass-view .photo')||null;
  }

  function coverRect(pw,ph){
    var iw=IMG_W, ih=IMG_H;
    var s=Math.max(pw/iw, ph/ih);
    var w=iw*s, h=ih*s;
    return {x:(pw-w)/2, y:(ph-h)/2, w:w, h:h, s:s};
  }

  function imageToNDC(px,py,pw,ph){
    var r=coverRect(pw,ph);
    var x=r.x+px*r.s, y=r.y+py*r.s;
    return {x:(x/pw)*2-1, y:-(y/ph)*2+1};
  }

  function unproject(ndcX,ndcY,cam){
    var v=new THREE.Vector3(ndcX,ndcY,0.5);
    v.unproject(cam);
    var origin=cam.position.clone();
    var dir=v.sub(origin).normalize();
    var t=-origin.z/dir.z;
    if(!isFinite(t)||t<=0)return null;
    return origin.add(dir.multiplyScalar(t));
  }

  function build(){
    var cam=W.camera;
    if(!cam)return;
    var cv=W.canvas||document.querySelector('canvas');
    if(!cv)return;
    var pw=cv.clientWidth||cv.width, ph=cv.clientHeight||cv.height;
    if(!pw||!ph)return;

    cam.updateMatrixWorld(true);
    if(cam.updateProjectionMatrix)cam.updateProjectionMatrix();

    var key=pw+"x"+ph+"|"+cam.position.x.toFixed(3)+","+cam.position.y.toFixed(3)+","+cam.position.z.toFixed(3)+"|"+cam.rotation.x.toFixed(4)+","+cam.rotation.y.toFixed(4)+","+cam.rotation.z.toFixed(4)+"|"+(cam.fov||0);
    if(key===lastKey&&mesh&&mesh.parent)return;
    lastKey=key;

    var pts2=[];
    for(var i=0;i<POLY.length;i++){
      var n=imageToNDC(POLY[i][0],POLY[i][1],pw,ph);
      var w=unproject(n.x,n.y,cam);
      if(!w)return;
      pts2.push(new THREE.Vector2(w.x,w.y));
    }
    var tris=THREE.ShapeUtils.triangulateShape(pts2,[]);
    if(!tris||!tris.length)return;

    var pos=new Float32Array(tris.length*9), k=0;
    for(const face of tris) for(const idx of face){
      var p=pts2[idx];
      pos[k++]=p.x; pos[k++]=p.y; pos[k++]=0;
    }
    var ng=new THREE.BufferGeometry();
    ng.setAttribute('position',new THREE.BufferAttribute(pos,3));
    ng.computeBoundingSphere();

    var mat=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:true,depthTest:true,side:THREE.DoubleSide,transparent:false,opacity:1});
    var nm=new THREE.Mesh(ng,mat);
    nm.renderOrder=5;
    nm.frustumCulled=false;
    nm.name='photoOccluder';

    var scene=W.scene||(cam.parent&&cam.parent.isScene?cam.parent:null);
    if(!scene)return;

    if(mesh&&mesh.parent){
      mesh.parent.remove(mesh);
      if(mesh.geometry)mesh.geometry.dispose();
      if(mesh.material)mesh.material.dispose();
    }
    mesh=nm; geo=ng;
    scene.add(mesh);
    W.photoOcclusion=mesh;
  }


function rebuild(){build();}
  function raf(){requestAnimationFrame(function(){build();});}
  if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',raf);}else{raf();}
  var par=viewEl();
  if(window.ResizeObserver&&par){new ResizeObserver(function(){raf();}).observe(par);}
  else{window.addEventListener('resize',raf);}
  window.addEventListener('load',raf);
})();
