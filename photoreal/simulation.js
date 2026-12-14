(function(){
  const W=window.W||(window.W={});
  if(!W.renderer)return;
  const S=W.scene, C=W.camera, R=W.renderer;
  const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd=W.rnd||((a,b)=>a+Math.random()*(b-a));
  W.paused=!!W.paused; W.night=!!W.night;
  const fish=[], pellets=[], bubbles=[];
  const status=document.getElementById('status');
  const say=m=>{if(status)status.textContent=m;};

  const tex=W.fishTexture||null;
  function mkFish(type,x,y,z,scale){
    const g=W.makeFish(type);
    g.position.set(x,y,z);
    g.scale.setScalar(scale||1);
    S.add(g);
    const f={
      g, type, scale:scale||1,
      base:{x,y,z},
      phase:rnd(0,Math.PI*2),
      speed:rnd(.35,.7),
      amp:{x:rnd(.4,1.2),y:rnd(.15,.45),z:rnd(.3,.9)},
      wander:rnd(.6,1.6),
      target:null, tail:g.userData.tail||null,
      tailPhase:rnd(0,Math.PI*2), bob:rnd(0,Math.PI*2),
      vel:new THREE.Vector3()
    };
    fish.push(f); return f;
  }

  const tetN=13, ramN=3, coryN=3;
  for(let i=0;i<tetN;i++) mkFish('tetra', rnd(-4.6,4.6), rnd(-2.2,2.2), rnd(-1.7,1.7), rnd(.55,.8));
  for(let i=0;i<ramN;i++) mkFish('ram', rnd(-4.4,4.4), rnd(-2.0,1.4), rnd(-1.6,1.6), rnd(.8,1.0));
  for(let i=0;i<coryN;i++) mkFish('cory', rnd(-4.4,4.4), rnd(-2.55,-2.1), rnd(-1.6,1.6), rnd(.7,.9));

  const bubGeo=new THREE.SphereGeometry(.05,6,6);
  const bubMat=new THREE.MeshBasicMaterial({color:0xbfeaff,transparent:true,opacity:.55});
  for(let i=0;i<26;i++){
    const m=new THREE.Mesh(bubGeo,bubMat);
    m.position.set(rnd(-5,5),rnd(-2.8,2.8),rnd(-2,2));
    m.userData.spd=rnd(.15,.5); m.userData.ph=rnd(0,6.28);
    S.add(m); bubbles.push(m);
  }
  const pelGeo=new THREE.SphereGeometry(.045,6,6);
  const pelMat=new THREE.MeshBasicMaterial({color:0xffcc44});

  let foodTimer=0;
  function feed(){
    foodTimer=reduce?4:7;
    const cx=rnd(-2.5,2.5), cy=rnd(-1.2,1.2), cz=rnd(-1,1);
    for(let i=0;i<18;i++){
      const p=new THREE.Mesh(pelGeo,pelMat);
      p.position.set(cx+rnd(-.8,.8), cy+rnd(-.5,.5), cz+rnd(-.6,.6));
      S.add(p); pellets.push({m:p,t:0,life:rnd(3,6)});
    }
    fish.forEach(f=>{ f.target=new THREE.Vector3(cx+rnd(-1,1), cy+rnd(-1,1), cz+rnd(-.8,.8)); });
    say('Корм добавлен. Рыбы собираются на кормление.');
  }
  const fb=document.getElementById('feed-btn');
  if(fb) fb.addEventListener('click',feed);

  const lb=document.getElementById('light-btn');
  if(lb) lb.addEventListener('click',()=>{ W.night=!W.night; W.aquascape?.setNight(W.night); lb.setAttribute('aria-pressed',String(W.night)); say(W.night?'Ночной режим включён.':'Дневной режим включён.'); });
  const pb=document.getElementById('pause-btn');
  if(pb) pb.addEventListener('click',()=>{ W.paused=!W.paused; pb.setAttribute('aria-pressed',String(W.paused)); say(W.paused?'Пауза.':'Запущено.'); });

  const clamp=(v,a,b)=>v<a?a:v>b?b:v;
  let t=0, last=performance.now();

  function update(dt){
    t += reduce ? dt * 0.5 : dt;
    W.t = t;
    // environment
    if(W.sun) W.sun.intensity += ((W.night?.15:1.0)-W.sun.intensity)*Math.min(1,dt*2);
    if(W.caustics&&W.caustics.uniforms&&W.caustics.uniforms.t) W.caustics.uniforms.t.value=t;
    if(W.sway) W.sway(t);
    // bubbles
for(let i=0;i<bubbles.length;i++){
      const b=bubbles[i], u=b.userData;
      b.position.y+=u.spd*dt;
      b.position.x+=Math.sin(t*1.3+u.ph)*.002;
      if(b.position.y>2.8){ b.position.y=-2.8; b.position.x=rnd(-5,5); b.position.z=rnd(-2,2); }
    }
    // pellets
    if(foodTimer>0){
      foodTimer-=dt;
      for(let i=pellets.length-1;i>=0;i--){
        const p=pellets[i];
        p.t+=dt;
        p.m.position.y-=dt*.12;
        p.m.rotation.y+=dt*2;
        if(p.t>p.life||p.m.position.y<-2.7){ S.remove(p.m); pellets.splice(i,1); }
      }
      if(foodTimer<=0) pellets.forEach(p=>{p.life=p.t;});
    }
    // fish
    const lim={x:5,y:2.8,z:2};
    for(let i=0;i<fish.length;i++){
      const f=fish[i], g=f.g;
      const tgt=f.target;
      let dx,dy,dz;
      if(tgt&&foodTimer>0){
        dx=tgt.x-g.position.x; dy=tgt.y-g.position.y; dz=tgt.z-g.position.z;
        const d=Math.hypot(dx,dy,dz)||1, sp=2.2;
        f.vel.x+=(dx/d*sp-f.vel.x)*Math.min(1,dt*3);
        f.vel.y+=(dy/d*sp-f.vel.y)*Math.min(1,dt*3);
        f.vel.z+=(dz/d*sp-f.vel.z)*Math.min(1,dt*3);
        if(d<.25){ f.target=null; }
      }else{
        const tt=t*f.speed+f.phase;
        const wx=f.base.x+Math.sin(tt)*f.amp.x*Math.sin(tt*f.wander*.3);
        const wy=f.base.y+Math.sin(tt*1.3+f.bob)*f.amp.y;
        const wz=f.base.z+Math.cos(tt*.9)*f.amp.z;
        const k=Math.min(1,dt*1.5);
        g.position.x+=(wx-g.position.x)*k;
        g.position.y+=(wy-g.position.y)*k;
        g.position.z+=(wz-g.position.z)*k;
        f.vel.set(Math.cos(tt)*f.amp.x*.3,Math.sin(tt*1.3+f.bob)*f.amp.y*.3,-Math.sin(tt*.9)*f.amp.z*.3);
      }
      g.position.x+=f.vel.x*dt; g.position.y+=f.vel.y*dt; g.position.z+=f.vel.z*dt;
      // wall avoidance
      if(f.type==='cory') g.position.y=clamp(g.position.y,-2.75,-1.9);
      g.position.x=clamp(g.position.x,-lim.x+.2,lim.x-.2);
      g.position.y=clamp(g.position.y,-lim.y+.15,lim.y-.15);
      g.position.z=clamp(g.position.z,-lim.z+.15,lim.z-.15);
      // tangent yaw toward local +X
      const vx=f.vel.x, vz=f.vel.z;
      if(vx*vx+vz*vz>1e-5) {
        const dest=Math.atan2(-vz,vx); const delta=Math.atan2(Math.sin(dest-g.rotation.y),Math.cos(dest-g.rotation.y));
        g.rotation.y += delta * (1-Math.exp(-dt*(f.type==='tetra'?4.5:3.2)));
      }
      // tail sway
      if(f.tail){ f.tailPhase+=dt*(6+f.speed*4); f.tail.rotation.y=Math.sin(f.tailPhase)*(reduce?.15:.35); }
      g.position.y+=Math.sin(t*2+f.bob)*.002*(reduce?0:1);
    }
  }

  function frame(now){
    requestAnimationFrame(frame);
    const dt=Math.min(.05,(now-last)/1000); last=now;
    if(!W.paused) update(dt);
    if(W.fishVisualTick) W.fishVisualTick(t);
    R.render(S,C);
  }
  say('Аквариум работает. 13 тетр, 3 рамирези, 3 коридораса.');
  requestAnimationFrame(frame);
})();
