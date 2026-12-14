(function(){
const canvas=document.getElementById('view');
const status=document.getElementById('status');
function fail(msg){
  window.W=window.W||{renderer:null};
  if(status){status.textContent=msg;status.style.display='block';}
}
if(typeof THREE==='undefined'){fail('Three.js not available');return;}
let renderer;
try{
  renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true});
}catch(e){fail('WebGL not available');return;}
if(!renderer||!renderer.getContext()){fail('WebGL not available');return;}

const rng=(function(){
  let s=1234567;
  return function(){s=(s*16807)%2147483647;return (s-1)/2147483646;};
})();

const scene=new THREE.Scene();
const teal=new THREE.Color(0x053a3d);
scene.background=teal;
scene.fog=new THREE.FogExp2(0x053a3d,0.035);

const camera=new THREE.PerspectiveCamera(50,1,0.1,200);
camera.position.set(0,1.2,11);
camera.lookAt(0,0,0);

renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.1;

const ambient=new THREE.AmbientLight(0x88ccdd,0.35);
scene.add(ambient);
const hemi=new THREE.HemisphereLight(0x9fe8ff,0x062a2a,0.6);
scene.add(hemi);

const sun=new THREE.DirectionalLight(0xffd9a0,1.6);
sun.position.set(2,12,4);
scene.add(sun);

const side=new THREE.DirectionalLight(0x00e5ff,0.9);
side.position.set(-8,3,-5);
scene.add(side);

const causticsMat=new THREE.ShaderMaterial({
  uniforms:{t:{value:0}},
  transparent:true,
  depthWrite:false,
  blending:THREE.AdditiveBlending,
  vertexShader:[
    'varying vec2 vUv;',
    'void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}'
  ].join('\n'),
  fragmentShader:[
    'uniform float t;',
    'varying vec2 vUv;',
    'float caustic(vec2 p,float time){',
    '  vec2 q=p;',
    '  float v=0.0;',
    '  for(int i=0;i<3;i++){',
    '    float fi=float(i)+1.0;',
    '    q+=vec2(sin(q.y*fi+time*0.7),cos(q.x*fi-time*0.6))*0.35;',
    '    v+=abs(sin(q.x*fi+time)*cos(q.y*fi-time*0.8));',
    '  }',
    '  return pow(v/3.0,2.0);',
    '}',
    'void main(){',
    '  float c=caustic(vUv*8.0,t);',
    '  vec3 col=vec3(0.35,0.95,1.0)*c;',
    '  float edge=smoothstep(0.0,0.15,vUv.x)*smoothstep(1.0,0.85,vUv.x)*smoothstep(0.0,0.15,vUv.y)*smoothstep(1.0,0.85,vUv.y);',
    '  gl_FragColor=vec4(col,0.55*edge*c+0.08*edge);',
    '}'
  ].join('\n')
});

const causticsGeo=new THREE.PlaneGeometry(11,4,1,1);
causticsGeo.rotateX(-Math.PI/2);
const caustics=new THREE.Mesh(causticsGeo,causticsMat);
caustics.position.set(0,-2.65,0);
caustics.name="caustics";
scene.add(caustics);

const sandMat=new THREE.MeshStandardMaterial({color:0x2a5a52,roughness:1.0,metalness:0.0});
const sand=new THREE.Mesh(new THREE.PlaneGeometry(11,4),sandMat);
sand.rotation.x=-Math.PI/2;
sand.position.y=-2.66;
sand.name="aquascape_floor";
scene.add(sand);

function resize(){
  const w=canvas.clientWidth||window.innerWidth;
  const h=canvas.clientHeight||window.innerHeight;
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h,false);
}
window.addEventListener('resize',resize);
resize();

const W={
  scene:scene,
  camera:camera,
  renderer:renderer,
  rng:rng,
  rnd:function(a,b){return a+(b-a)*rng();},
  t:0,
  night:false,
  paused:false,
  caustics:causticsMat,
  sun:sun,
  side:side,
  ambient:ambient,
  hemi:hemi,
  resize:resize
};
window.W=W;
window.addEventListener('resize',function(){
  try{resize();}catch(e){}
});
if(typeof window.matchMedia==='function'){
  try{
    if(window.matchMedia('(pointer:coarse)').matches){
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
      resize();
    }
  }catch(e){}
}
window.addEventListener('webglcontextlost',function(ev){
  ev.preventDefault();
  fail('WebGL context lost');
},false);
})();
