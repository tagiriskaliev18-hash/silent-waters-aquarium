(function(){
'use strict';
var W=window.W;if(!W||!W.scene||!W.renderer)return;
var scene=W.scene,renderer=W.renderer;
var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
scene.background=null;
renderer.setClearAlpha(0);
renderer.setClearColor(0x000000,0);
var canvas=renderer.domElement,parent=canvas.parentNode;
if(!parent)return;
if(getComputedStyle(parent).position==='static')parent.style.position='relative';

var img=document.createElement('img');
img.src='./aquascape.webp';img.alt='';img.decoding='async';
img.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;z-index:0;pointer-events:none;user-select:none;';
canvas.style.position='relative';canvas.style.zIndex='1';
parent.insertBefore(img,canvas);
window.aquascapeReady=new Promise(function(res,rej){
  img.onload=function(){res(img);};
  img.onerror=function(){rej(new Error('aquascape.webp failed'));};
  if(img.complete&&img.naturalWidth)res(img);
});

function dispose(o){
  if(!o)return;
  o.parent&&o.parent.remove(o);
  if(o.geometry)o.geometry.dispose();
  if(o.material){
    var m=o.material;
    (Array.isArray(m)?m:[m]).forEach(function(x){x.dispose&&x.dispose();});
  }
}
var kill=[];
scene.traverse(function(o){
  if(!o||o===scene)return;
  var n=(o.name||'').toLowerCase();
  if(/substrate|sand|gravel|caustic|aquascape_floor/.test(n)){kill.push(o);return;}
  if(o.isMesh&&o.parent===scene){
    var g=o.geometry&&o.geometry.type;
    if(o.geometry&&/Sphere/.test(g)&&o.material&&o.material.transparent&&o.material.opacity<1&&o.material.opacity>0){
      if(!o.userData||!o.userData.keep)kill.push(o);
    }
  }
});
kill.forEach(dispose);

var aspect=1,tankW=6,tankH=3.4;
function fit(){
  var r=parent.getBoundingClientRect();
  aspect=r.width/Math.max(1,r.height);
  tankW=Math.min(8,Math.max(4,aspect*2.4));
  tankH=tankW/aspect;
}
fit();
var ro=window.ResizeObserver?new ResizeObserver(fit):null;
ro&&ro.observe(parent);

var floorGeo=new THREE.PlaneGeometry(tankW*0.92,tankH*0.34);
var floorMat=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  uniforms:{uTime:{value:0},uRes:{value:new THREE.Vector2(tankW,tankH)},uAmt:{value:reduce?0.35:1}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:[
    'precision highp float;',
    'varying vec2 vUv;uniform float uTime;uniform vec2 uRes;uniform float uAmt;',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);',
    'float a=hash(i),b=hash(i+vec2(1.0,0.0)),c=hash(i+vec2(0.0,1.0)),d=hash(i+vec2(1.0,1.0));',
    'return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}',
    'void main(){',
    'vec2 uv=vUv;',
    'float t=uTime*0.12;',
    'float n=noise(uv*vec2(6.0,3.0)+vec2(t,-t*0.6));',
    'float n2=noise(uv*vec2(11.0,5.0)-vec2(t*0.7,t*0.4));',
    'float caust=pow(abs(sin((uv.x*9.0+uv.y*5.0)+n*3.0+n2*2.0+t*2.0)),6.0);',
    'caust+=0.6*pow(abs(sin((uv.x*13.0-uv.y*7.0)+n2*4.0-t*1.6)),8.0);',
    'float edge=smoothstep(0.0,0.28,uv.x)*smoothstep(0.0,0.28,1.0-uv.x);',
'float fall=smoothstep(0.0,0.5,uv.y)*smoothstep(0.0,0.35,1.0-uv.y);',
    'float a=caust*edge*fall*0.065*uAmt;',
    'vec3 col=vec3(0.72,0.88,1.0);',
    'gl_FragColor=vec4(col,a);',
    '}'
  ].join('\n')
});
var floor=new THREE.Mesh(floorGeo,floorMat);
floor.name='aquascape_floor';floor.renderOrder=2;
floor.position.set(0,-2.15,0.02);
floor.rotation.x=-.40;
scene.add(floor);

var shafts=document.createElement('div');
shafts.style.cssText='position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;mix-blend-mode:screen;opacity:'+(reduce?0.12:0.22)+';';
parent.insertBefore(shafts,canvas);
var shaftEls=[];
for(var i=0;i<4;i++){
  var s=document.createElement('div');
  var x=(12+i*22+Math.random()*8);
  s.style.cssText='position:absolute;top:-20%;left:'+x+'%;width:'+(6+i*2)+'%;height:140%;'+
    'background:linear-gradient(180deg,rgba(200,230,255,0.22),rgba(200,230,255,0.05) 60%,transparent);'+
    'transform:rotate('+(8+i*3)+'deg);filter:blur('+(6+i*2)+'px);opacity:'+(0.5+Math.random()*0.4)+';';
  shafts.appendChild(s);shaftEls.push(s);
}
var night=false;
var nightLayer=document.createElement('div');
nightLayer.style.cssText='position:absolute;inset:0;z-index:0;pointer-events:none;opacity:0;transition:opacity 1.2s ease;'+
  'background:radial-gradient(ellipse at 50% 120%,rgba(30,60,110,0.35),rgba(6,14,30,0.75));';
parent.insertBefore(nightLayer,canvas);
var stars=document.createElement('div');
stars.style.cssText='position:absolute;inset:0;z-index:0;pointer-events:none;opacity:0;transition:opacity 1.2s ease;';
for(var j=0;j<26;j++){
  var st=document.createElement('div');
  var sz=Math.random()*1.6+0.6;
  st.style.cssText='position:absolute;border-radius:50%;background:rgba(220,235,255,0.9);width:'+sz+'px;height:'+sz+
    'px;left:'+(Math.random()*100)+'%;top:'+(Math.random()*45)+'%;box-shadow:0 0 4px rgba(200,225,255,0.8);';
  stars.appendChild(st);
}
parent.insertBefore(stars,canvas);

function tick(){
  var t=(W.t||0);
  floorMat.uniforms.uTime.value=t;
  if(W.fish) for(const f of W.fish){const m=f.userData.mesh?.material; if(m) m.color.lerp(new THREE.Color(night?0x8bb2c3:0xffffff),0.035);}
  if(!reduce){
    for(var k=0;k<shaftEls.length;k++){
      var e=shaftEls[k];
      e.style.transform='rotate('+(8+k*3+Math.sin(t*0.15+k)*1.5)+'deg) translateX('+(Math.sin(t*0.2+k*1.7)*8)+'px)';
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

var api={
  setNight:function(v){
    night=!!v;
    nightLayer.style.opacity=night?1:0;
    stars.style.opacity=0;
    shafts.style.opacity=night?(reduce?0.06:0.1):(reduce?0.12:0.22);
    floorMat.uniforms.uAmt.value=(night?0.5:1)*(reduce?0.35:1);
  },
  isNight:function(){return night;},
  toggle:function(){api.setNight(!night);},
  dispose:function(){
    dispose(floor);
    if(ro)ro.disconnect();
    [img,shafts,nightLayer,stars].forEach(function(el){el.parentNode&&el.parentNode.removeChild(el);});
    delete window.aquascapeReady;
  }
};
W.aquascape=api;
if(W.onResize)W.onResize.push(fit);
})();
