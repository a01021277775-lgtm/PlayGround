(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 1200, H = 675;
  const ui = {
    intro: document.getElementById('intro'), result: document.getElementById('result'),
    start: document.getElementById('startBtn'), again: document.getElementById('againBtn'),
    count: document.getElementById('shardCount'), fill: document.getElementById('chargeFill'),
    charge: document.getElementById('chargeText'), dots: [...document.querySelectorAll('.shard-dots i')],
    toast: document.getElementById('toast'), sound: document.getElementById('soundBtn')
  };
  const keys = new Set(), touch = { left:false, right:false };
  let running = false, won = false, paused = false, last = 0, toastTimer = 0;
  let audio = null, soundOn = false;
  const levelEnd = 2600;
  const player = { x:80, y:0, vx:0, vy:0, w:27, h:43, grounded:false, facing:1, coyote:0 };
  const grounds = [
    {x:0,y:535,w:450},{x:650,y:495,w:280},{x:1160,y:535,w:230},
    {x:1620,y:490,w:250},{x:2090,y:535,w:510}
  ];
  const bridges = [
    {x:450,y:480,w:200,label:'01 / THE FIRST SHADE'},
    {x:930,y:438,w:230,label:'02 / SALT MIRROR'},
    {x:1390,y:470,w:230,label:'03 / THE LONG GLOAM'},
    {x:1870,y:442,w:220,label:'04 / LAST LIGHT'}
  ];
  const shards = [
    {x:350,y:470,got:false},{x:1085,y:372,got:false},{x:1797,y:375,got:false}
  ];
  const gate = {x:2465,y:451,w:66,h:84};
  const world = { camera:0, eclipse:0, cooldown:0, pulse:0 };
  const stars = Array.from({length:65},(_,i)=>({x:(i*173+51)%1700,y:30+(i*79)%260,r:.5+(i%3)*.35,a:.18+(i%4)*.1}));
  const dunes = [
    {y:420,amp:33,freq:.0065,phase:0,color:'#b66f4c',parallax:.13},
    {y:468,amp:28,freq:.009,phase:1.9,color:'#a35d42',parallax:.24},
    {y:515,amp:20,freq:.012,phase:3.1,color:'#8b4e3e',parallax:.39}
  ];

  function resize(){
    const dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=W*dpr; canvas.height=H*dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  window.addEventListener('resize',resize); resize();
  function reset(){
    player.x=80;player.y=492;player.vx=player.vy=0;player.grounded=false;player.facing=1;player.coyote=0;
    shards.forEach(s=>s.got=false);world.camera=0;world.eclipse=0;world.cooldown=0;world.pulse=0;
    running=true;won=false;paused=false;last=performance.now();ui.result.classList.add('hidden');ui.intro.classList.add('hidden');syncHud();
  }
  function syncHud(){
    const got=shards.filter(s=>s.got).length;
    ui.count.innerHTML=`${got} <small>/ 3</small>`;
    ui.dots.forEach((d,i)=>d.classList.toggle('found',i<got));
    ui.fill.style.width=`${Math.max(0,world.eclipse/2.5*100)}%`;
    ui.charge.textContent=world.eclipse>0?'ACTIVE':world.cooldown>0?'REFRACTING':'READY';
  }
  function message(text){ui.toast.textContent=text;ui.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>ui.toast.classList.remove('show'),1900)}
  function startEclipse(){
    if(!running||paused||world.cooldown>0||world.eclipse>0)return;
    world.eclipse=2.5;world.cooldown=5.1;world.pulse=.8;message('ECLIPSE CHARGED — THE SHADOWS HOLD');beep(420,.12);
  }
  function beep(freq,duration){
    if(!soundOn)return;
    try{audio ||= new (window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration)}catch(_){ }
  }
  function keydown(e){
    const k=e.key.toLowerCase(); if([' ','arrowleft','arrowright','arrowup','arrowdown'].includes(k))e.preventDefault();
    if(k==='escape'&&running){paused=!paused;message(paused?'PAUSED — PRESS ESC TO RETURN':'THE CROSSING RESUMES');return}
    if(k===' '||k==='arrowup'||k==='w'){if(!keys.has('jump')){keys.add('jump');jump()}}
    if(k==='e'&&!keys.has('e'))startEclipse();
    keys.add(k);
  }
  function keyup(e){keys.delete(e.key.toLowerCase())}
  window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);
  function jump(){if(!running||paused)return;if(player.grounded||player.coyote>0){player.vy=-590;player.grounded=false;player.coyote=0;beep(240,.08)}}
  ui.start.addEventListener('click',()=>{reset();beep(330,.12)});
  ui.again.addEventListener('click',()=>{ui.intro.classList.remove('hidden');reset();ui.intro.classList.add('hidden')});
  ui.sound.addEventListener('click',()=>{soundOn=!soundOn;ui.sound.innerHTML=soundOn?'♫ <span>ON</span>':'♫ <span>SOUND</span>';if(soundOn)beep(440,.1)});
  document.querySelectorAll('.touch-controls button').forEach(btn=>{
    const action=btn.dataset.action;
    const down=e=>{e.preventDefault();btn.setPointerCapture?.(e.pointerId);if(action==='left'||action==='right')touch[action]=true;else if(action==='jump')jump();else startEclipse()};
    const up=e=>{e.preventDefault();if(action==='left'||action==='right')touch[action]=false};
    btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('lostpointercapture',up);
  });

  function update(dt){
    if(!running||paused||won)return;
    world.eclipse=Math.max(0,world.eclipse-dt);world.cooldown=Math.max(0,world.cooldown-dt);world.pulse=Math.max(0,world.pulse-dt);
    const left=keys.has('a')||keys.has('arrowleft')||touch.left,right=keys.has('d')||keys.has('arrowright')||touch.right;
    const target=(right?1:0)-(left?1:0);if(target)player.facing=target;
    player.vx += (target*255-player.vx)*Math.min(1,dt*11);
    if(!target)player.vx*=Math.pow(.001,dt);
    player.x=Math.max(0,Math.min(levelEnd-player.w,player.x+player.vx*dt));
    if(player.grounded)player.coyote=.11;else player.coyote=Math.max(0,player.coyote-dt);
    const oldBottom=player.y+player.h;
    player.vy=Math.min(900,player.vy+1450*dt);player.y+=player.vy*dt;player.grounded=false;
    const all=grounds.concat(world.eclipse>0?bridges:[]);
    for(const p of all){
      const overlap=player.x+player.w>p.x&&player.x<p.x+p.w;
      if(overlap&&player.vy>=0&&oldBottom<=p.y+5&&player.y+player.h>=p.y){player.y=p.y-player.h;player.vy=0;player.grounded=true;}
    }
    shards.forEach((s,i)=>{
      if(!s.got&&Math.abs((player.x+player.w/2)-s.x)<27&&Math.abs((player.y+player.h/2)-s.y)<32){s.got=true;world.cooldown=Math.max(0,world.cooldown-1.6);message(i===2?'FINAL SHARD — THE GATE IS YOURS':'SUN-SHARD FOUND — CHARGE RESTORED');beep(650+i*100,.22)}
    });
    if(player.y>H+180){player.x=Math.max(45,Math.floor(player.x/500)*500-35);player.y=grounds.reduce((best,p)=>Math.abs(p.x-player.x)<Math.abs(best.x-player.x)?p:best,grounds[0]).y-player.h-2;player.vy=0;player.vx=0;world.eclipse=0;world.cooldown=Math.max(world.cooldown,1.4);message('THE SALT TAKES YOU — TRY THE CROSSING AGAIN');}
    if(player.x+player.w>gate.x&&shards.every(s=>s.got)){won=true;running=false;document.getElementById('resultTitle').innerHTML='THE DAY<br><em>RETURNS</em>';document.getElementById('resultCopy').textContent='The basin remembers. You crossed the impossible at the last light.';ui.result.classList.remove('hidden');beep(790,.5)}
    const targetCam=Math.max(0,Math.min(levelEnd-W,player.x-W*.38));world.camera+=(targetCam-world.camera)*Math.min(1,dt*4.5);
    syncHud();
  }
  function draw(){
    const cam=world.camera;
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#604b56');sky.addColorStop(.42,'#bd795d');sky.addColorStop(.72,'#e3a469');sky.addColorStop(1,'#efbd7e');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    // High haze and distant sun disk.
    const sunX=920-cam*.055,sunY=210;
    const halo=ctx.createRadialGradient(sunX,sunY,5,sunX,sunY,200);halo.addColorStop(0,'#f9d99b58');halo.addColorStop(1,'#f9d99b00');ctx.fillStyle=halo;ctx.fillRect(sunX-200,sunY-200,400,400);
    ctx.fillStyle='#f6d29a';ctx.beginPath();ctx.arc(sunX,sunY,40,0,Math.PI*2);ctx.fill();ctx.fillStyle='#bc7659';ctx.fillRect(sunX-44,sunY+3,88,5);ctx.fillRect(sunX-40,sunY+14,80,4);ctx.fillRect(sunX-34,sunY+24,68,4);
    stars.forEach(s=>{let x=(s.x-cam*.04+1700)%1700;if(x<0)x+=1700;ctx.fillStyle=`rgba(255,230,197,${s.a})`;ctx.beginPath();ctx.arc(x,s.y,s.r,0,Math.PI*2);ctx.fill()});
    // Atmospheric dunes move at different rates for parallax depth.
    dunes.forEach((d,idx)=>{ctx.beginPath();ctx.moveTo(0,H);for(let sx=0;sx<=W+10;sx+=10){const wx=sx+cam*d.parallax;const yy=d.y+Math.sin(wx*d.freq+d.phase)*d.amp+Math.sin(wx*d.freq*.43+d.phase*1.7)*d.amp*.46;ctx.lineTo(sx,yy)}ctx.lineTo(W,H);ctx.closePath();ctx.fillStyle=d.color;ctx.fill();});
    // Faint distant mesas.
    for(let i=0;i<8;i++){const x=((i*230-cam*.19)%1600+1600)%1600-80;ctx.fillStyle=i%2?'#b97453':'#c9825d';ctx.beginPath();ctx.moveTo(x,449);ctx.lineTo(x+65,382+(i%3)*13);ctx.lineTo(x+142,449);ctx.fill()}
    // Salt flats, horizontal strata and scattered glints.
    const horizon=500;ctx.fillStyle='#dca36e';ctx.fillRect(0,horizon,W,H-horizon);
    for(let j=0;j<14;j++){const y=520+j*15;ctx.strokeStyle=`rgba(255,224,174,${.06+j*.002})`;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,y+Math.sin(j)*4);ctx.lineTo(W,y+Math.sin(j*.7)*3);ctx.stroke()}
    for(let i=0;i<45;i++){let x=(i*127-cam*.51+5000)%W,y=518+(i*43)%138;ctx.fillStyle=`rgba(255,239,205,${.10+(i%4)*.06})`;ctx.fillRect(x,y,1+(i%3),1)}
    // Ground platforms.
    grounds.forEach((p,i)=>{const x=p.x-cam;if(x+p.w<0||x>W)return;ctx.fillStyle='#4b3835';ctx.fillRect(x,p.y,p.w,H-p.y);ctx.fillStyle='#e7b577';ctx.fillRect(x,p.y,p.w,5);ctx.fillStyle='#f7d094';ctx.fillRect(x,p.y,p.w,1);ctx.fillStyle='#795044';for(let j=0;j<p.w;j+=34){ctx.fillRect(x+j+8,p.y+18+(j%3)*4,9,2)}});
    // Bridges exist only while eclipse charge remains. In their absence the gap is visually clear.
    bridges.forEach((p,i)=>{const x=p.x-cam;if(x+p.w<0||x>W)return;const active=world.eclipse>0;ctx.save();if(active){const alpha=.65+Math.sin(performance.now()*.012+i)*.15;ctx.globalAlpha=alpha;ctx.shadowColor='#eed294';ctx.shadowBlur=18;ctx.fillStyle='#e8ca9a';ctx.fillRect(x,p.y,p.w,4);ctx.shadowBlur=0;ctx.globalAlpha=.72;ctx.fillStyle='#f7dfa9';ctx.fillRect(x+5,p.y-2,p.w-10,1);ctx.globalAlpha=.45;ctx.fillStyle='#4d4647';ctx.fillRect(x,p.y+4,p.w,8);ctx.globalAlpha=1;ctx.fillStyle='#e8ca9a';ctx.font='8px monospace';ctx.letterSpacing='2px';ctx.fillText(p.label,x+8,p.y-10)}else{ctx.globalAlpha=.17;ctx.strokeStyle='#4a3339';ctx.setLineDash([5,8]);ctx.beginPath();ctx.moveTo(x,p.y+2);ctx.lineTo(x+p.w,p.y+2);ctx.stroke();ctx.setLineDash([])}ctx.restore()});
    // Ancient marker stones.
    [180,790,1310,1740,2300].forEach((wx,i)=>{const x=wx-cam;if(x< -40||x>W+40)return;const base=(i===1?495:i===3?490:535);ctx.fillStyle='#583e3c';ctx.beginPath();ctx.moveTo(x-12,base);ctx.lineTo(x-7,base-38-(i%2)*12);ctx.lineTo(x+7,base-44);ctx.lineTo(x+14,base);ctx.fill();ctx.strokeStyle='#d2935e';ctx.globalAlpha=.5;ctx.beginPath();ctx.moveTo(x,base-34);ctx.lineTo(x+2,base-8);ctx.stroke();ctx.globalAlpha=1});
    // Collectible shards shimmer just above their ledges.
    shards.forEach((s,i)=>{if(s.got)return;const x=s.x-cam,y=s.y+Math.sin(performance.now()*.003+i*2)*5;ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(performance.now()*.002+i)*.12);ctx.shadowColor='#ffe8a5';ctx.shadowBlur=18;ctx.fillStyle='#ffeab0';ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(9,0);ctx.lineTo(0,13);ctx.lineTo(-8,0);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#d78f4f';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(4,0);ctx.lineTo(0,7);ctx.lineTo(-3,0);ctx.fill();ctx.restore()});
    // Gate and activation glow.
    const gx=gate.x-cam;ctx.save();ctx.translate(gx,gate.y);ctx.strokeStyle=shards.every(s=>s.got)?'#ffdfa0':'#9e7659';ctx.lineWidth=3;ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=shards.every(s=>s.got)?23:3;ctx.beginPath();ctx.moveTo(0,84);ctx.lineTo(0,23);ctx.quadraticCurveTo(0,0,33,0);ctx.quadraticCurveTo(66,0,66,23);ctx.lineTo(66,84);ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle=shards.every(s=>s.got)?'#ffe3a322':'#24212728';ctx.fillRect(7,22,52,62);ctx.fillStyle='#e5c28d';ctx.font='8px monospace';ctx.textAlign='center';ctx.fillText(shards.every(s=>s.got)?'RETURN':'LOCKED',33,-9);ctx.restore();
    drawPlayer(cam);
    if(world.pulse>0){ctx.fillStyle=`rgba(255,237,182,${world.pulse*.12})`;ctx.fillRect(0,0,W,H)}
    if(paused){ctx.fillStyle='#17151a80';ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff0d3';ctx.textAlign='center';ctx.font='15px monospace';ctx.fillText('PAUSED',W/2,H/2)}
  }
  function drawPlayer(cam){
    const x=player.x-cam,y=player.y;ctx.save();ctx.translate(x+player.w/2,y+player.h/2);ctx.scale(player.facing,1);
    // Long sunset shadow beneath the little wanderer.
    ctx.globalAlpha=.2;ctx.fillStyle='#36292a';ctx.beginPath();ctx.ellipse(0,player.h/2+3,16,4,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    // Scarf flicks in the wind; body is a tiny desert traveler silhouette.
    const flutter=Math.sin(performance.now()*.014)*3;ctx.fillStyle='#b7523f';ctx.beginPath();ctx.moveTo(-2,-5);ctx.lineTo(-17-flutter,1);ctx.lineTo(-13,-1);ctx.lineTo(-20-flutter,5);ctx.lineTo(-3,2);ctx.fill();
    ctx.fillStyle='#27242a';ctx.beginPath();ctx.roundRect(-8,-8,16,23,5);ctx.fill();ctx.fillStyle='#d29c6d';ctx.beginPath();ctx.arc(0,-14,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#352b2c';ctx.beginPath();ctx.arc(0,-18,9,Math.PI,Math.PI*2);ctx.lineTo(8,-13);ctx.lineTo(-8,-13);ctx.fill();ctx.fillStyle='#f6d28e';ctx.fillRect(2,-14,2,2);
    ctx.strokeStyle='#282329';ctx.lineWidth=4;ctx.lineCap='round';const step=player.grounded?Math.sin(performance.now()*.018)*3:0;ctx.beginPath();ctx.moveTo(-4,12);ctx.lineTo(-5+step,20);ctx.moveTo(4,12);ctx.lineTo(5-step,20);ctx.stroke();ctx.restore();
  }
  function loop(now){const dt=Math.min(.034,(now-last)/1000||0);last=now;update(dt);draw();requestAnimationFrame(loop)}
  // Canvas starts atmospheric under the title card; animation begins with the expedition.
  player.y=492;draw();requestAnimationFrame(loop);
})();
