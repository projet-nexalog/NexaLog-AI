(function (N) {
  'use strict';
  const motionOn = () => N.motion.enabled();
  const raf = requestAnimationFrame.bind(window);
  const caf = cancelAnimationFrame.bind(window);

  // Repère de la photo (1983 × 793). Calage visuel, sans télémétrie.
  const W = 1983, H = 793;
  const L=N.logistics, {road,config:{slope}}=L;
  const vanBody = { width:1902, nose:48, rear:[1220,823] };
  const truckBody = { width:1774, nose:58, front:[515,869], rear:[1380,856] };
  const clamp = x => Math.min(1, Math.max(0, x));
  const mix = (a,b,t) => a + (b-a)*t;
  function smooth(t) { t = clamp(t); return t*t*(3-2*t); }

  function position(v,alpha) {
    const body=v.type==='truck'?truckBody:vanBody;
    const p=L.pose(v,alpha);
    const scale=p.span/(body.width-body.nose);
    const x=p.nose+(body.rear[0]-body.nose)*scale;
    const dx=(body.rear[0]-(body.front?.[0]||220))*scale;
    return {...p,x,y:road(x),scale,tilt:(road(x)-road(x-dx))/dx,
      stop:v.acceleration<-.16 || v.velocity<.08,turn:Math.abs(v.heading)>.014};
  }

  const files = ['depot-nexashop','fourgon-depart','porteur-quai','chariot-quai'];
  const pictures = files.map(file => {
    const image = new Image();
    image.src = ''+file+'.png';
    return image;
  });
  const [photo,van,truck,lift] = pictures;
  // Assombrir la tôle une seule fois par changement d'éclairage.
  const paintCache = new WeakMap();
  function vehiclePaint(image,night) {

    const level = Math.round(night*10);
    const cached = paintCache.get(image);
    if (cached?.level === level) return cached.canvas;
    const c = buffer(image.naturalWidth,image.naturalHeight);
    c.filter='saturate(.94) contrast(.97)';
    c.drawImage(image,0,0);
    c.filter='none';
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(18,16,55,'+(.032+level*.034)+')';
    c.fillRect(0,0,c.canvas.width,c.canvas.height);
    paintCache.set(image,{level,canvas:c.canvas});
    return c.canvas;
  }
  const ready = Promise.allSettled(pictures.map(image => image.decode()));
  const pool = new WeakMap();
  function buffer(w,h) {
    const surface = document.createElement('canvas');
    surface.width = w;
    surface.height = h;
    return surface.getContext('2d');
  }
  // Préparer une seule fois les reflets flous et les atténuer vers le premier plan.
  function reflection(image) {
    if (pool.has(image)) return pool.get(image);
    const c = buffer(380,62);
    c.save();
    c.translate(0,62);
    c.scale(1,-1);
    c.filter = 'blur(1.6px)';
    // Fines irrégularités du sol humide, calculées une seule fois.
    for (let i=0;i<31;i++) {
      const h=image.naturalHeight||image.height;
      c.drawImage(image,0,i*h/31,image.naturalWidth||image.width,h/31,2*Math.sin(i*7),2*i,380,2);
    }
    c.restore();
    const fade = c.createLinearGradient(0,0,0,62);
    fade.addColorStop(0,'rgba(0,0,0,.24)');
    fade.addColorStop(1,'transparent');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = fade;
    c.fillRect(0,0,380,62);
    pool.set(image,c.canvas);
    return c.canvas;
  }

  // Textures radiales réutilisées pour les feux, ombres de contact et halos.
  const lights=new Map();
  function light(ctx,x,y,rx,ry,color) {
    let stamp=lights.get(color);
    if (!stamp) {
      const c=buffer(96,96);
      const g=c.createRadialGradient(48,48,0,48,48,48);
      g.addColorStop(0,color);
      g.addColorStop(1,'transparent');
      c.fillStyle=g;
      c.fillRect(0,0,96,96);
      stamp=c.canvas;
      lights.set(color,stamp);
    }
    ctx.drawImage(stamp,x-rx,y-ry,rx*2,ry*2);
  }

  // Rotation dans le plan de la jante, puis projection elliptique.
  function wheel(ctx,image,x,y,rx,ry,angle,destY=y,stretch=1) {
    ctx.save();
    ctx.translate(x,destY);
    ctx.scale(rx,ry*stretch);
    ctx.beginPath();
    ctx.arc(0,0,1,0,Math.PI*2);
    ctx.clip();
    ctx.rotate(angle);
    ctx.drawImage(image,x-rx,y-ry,2*rx,2*ry,-1,-1,2,2);
    ctx.restore();
  }

  function drawVan(ctx,p,v,time,night) {
    if (!van.naturalWidth) return;
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.transform(1,p.tilt-75/1000,0,1,0,0);
    ctx.scale(p.scale,p.scale);
    ctx.translate(-vanBody.rear[0],-vanBody.rear[1]);
    ctx.save();
    ctx.translate(220,748);
    ctx.rotate(Math.atan2(75,1000));
    ctx.drawImage(reflection(van),-220,0,1902,264);
    light(ctx,790,-20,1130,150,'#130b2799');
    light(ctx,740,-35,915,81,'#070511fa');
    for (const axle of [0,1003]) light(ctx,axle,-2,176,22,'#050309ff');
    light(ctx,-300,4,480,88,'#ffda9a85');
    light(ctx,1470,8,260,52,'#fd452b70');
    ctx.restore();
    // Débattement inférieur à un pixel à l'écran. Les moyeux restent au sol.
    const bob = 1.1*Math.sin(p.spin*.63)*Math.sin(p.spin*.21)+.32*Math.sin(time*21);
    const paint=vehiclePaint(van,night);
    ctx.save();
    ctx.transform(1,v.acceleration*.00048,0,1,0,bob-v.acceleration*.52);
    ctx.drawImage(paint,0,0);
    ctx.restore();
    wheel(ctx,paint,211,652,51,70,p.spin);
    wheel(ctx,paint,1204,706,72,85,p.spin);
    ctx.globalCompositeOperation = 'screen';
    light(ctx,101,479,154,92,'#ffe1b0b0');
    light(ctx,1550,436,83,100,p.stop?'#ff3812ff':'#ff3e1666');
    if (p.stop) light(ctx,1570,878,295,43,'#f82b2277');
    if (p.turn && Math.sin(time*7+v.id)>0) {
      light(ctx,1545,479,88,65,'#ff9500ec');
      light(ctx,229,379,48,37,'#ffc356e8');
    }
    // Reflet des plafonniers sur la tôle, en coordonnées du bâtiment.
    const lampX = 1220+(1146-p.x)/p.scale;
    if (lampX>400 && lampX<1390) light(ctx,lampX,126,194,93,'#ffbd7345');
    ctx.restore();
  }

  // Projeter la caisse une fois par éclairage. Montants verticaux,
  // toit quasi horizontal et bas de caisse parallèle à la bordure.
  const projections = new WeakMap();
  function truckColumn(x,y) {
    const u = (x-515)/865;
    const ground = 869-13*u;
    return 856+slope*(x-1380)+(y-ground)*(1+.123*(u-1));
  }
  function projectedTruck(image) {
    if (projections.has(image)) return projections.get(image);
    const c = buffer(truckBody.width,980);
    for (let x=0;x<truckBody.width;x++) {
      const top = truckColumn(x,0)+48;
      c.drawImage(image,x,0,1,887,x,top,1,truckColumn(x,887)+48-top);
    }
    projections.set(image,c.canvas);
    return c.canvas;
  }

  function drawTruck(ctx,p,v,time,night) {
    if (!truck.naturalWidth) return;
    const [fx] = truckBody.front, [rx,ry] = truckBody.rear;
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.transform(1,p.tilt-slope,0,1,0,0);
    ctx.scale(p.scale,p.scale);
    ctx.translate(-rx,-ry);
    ctx.save();
    ctx.translate(fx,ry+slope*(fx-rx));
    ctx.transform(1,slope,0,1,0,0);
    ctx.drawImage(reflection(truck),-fx,0,1774,240);
    light(ctx,380,-24,1060,130,'#130b2799');
    light(ctx,380,-36,890,83,'#070511fa');
    for (const axle of [0,rx-fx]) light(ctx,axle,-2,180,26,'#050309ff');
    light(ctx,-560,4,510,84,'#ffda9a85');
    light(ctx,1150,4,240,48,'#fd452b70');
    ctx.restore();
    const bob = .85*Math.sin(p.spin*.61)*Math.sin(p.spin*.23)+.36*Math.sin(time*17);
    const paint = vehiclePaint(truck,night);
    ctx.save();
    ctx.transform(1,v.acceleration*.0005,0,1,0,bob-v.acceleration*.5);
    ctx.drawImage(projectedTruck(paint),0,-48);
    ctx.restore();
    wheel(ctx,paint,515,747,71,83,p.spin,truckColumn(515,747),.877);
    wheel(ctx,paint,1380,739,65,76,p.spin);
    ctx.globalCompositeOperation='screen';
    light(ctx,225,truckColumn(225,678),160,95,'#ffe5b5c0');
    light(ctx,1665,truckColumn(1665,643),79,72,p.stop?'#ff361aff':'#ff331966');
    if (p.stop) light(ctx,1660,892,245,48,'#ff301986');
    const lamp=1380+(1146-p.x)/p.scale;
    if (lamp>130 && lamp<1550) light(ctx,lamp,157,241,158,'#ffbd7329');
    if (p.turn && Math.sin(time*7+v.id)>0)
      light(ctx,202,truckColumn(202,742),64,45,'#ff9500ec');
    ctx.restore();
  }

  // Découpe de la palette et des fourches au niveau du tablier du mât.
  function drawLift(ctx,f,alpha,time,night) {
    if (!lift.naturalWidth) return;
    const image=vehiclePaint(lift,night);
    const s=mix(f.previous,f.position,alpha);
    const active=f.state!=='PARKED';
    const carried=['RAISING','CARRYING','LOWERING'].includes(f.state);
    const x=L.apron(s), y=L.liftFloor(x), k=L.liftScale(x);
    const raise=91*smooth(f.height);
    const spin=s/L.config.lift.radius;
    ctx.save();
    ctx.translate(x,y);
    ctx.transform(k,.06*k,0,k,-322*k,-(872+322*.06)*k);
    light(ctx,642,851,650,79,'#120d20dd');
    for (const axle of [322,944]) light(ctx,axle,870,128,17,'#060510ff');
    ctx.drawImage(image,0,0,1195,887,0,0,1195,887);
    wheel(ctx,image,322,770,70,70,spin);
    wheel(ctx,image,944,744,85,85,s/.32);
    ctx.fillStyle='#242134';
    ctx.fillRect(1155,850-raise,487,14);
    ctx.fillRect(1155,762-raise,23,96);
    if (active) {
      ctx.globalAlpha=.48+.45*Math.cos(time*9);
      light(ctx,367,32,165,110,'#ffa422');
      ctx.globalAlpha=1;
      if (f.velocity<-.03) light(ctx,202,556,110,75,'#fff5ceec');
    }
    ctx.restore();
    const px=L.apron(carried?s:f.pallet), pk=L.liftScale(px);
    ctx.save();
    ctx.translate(px,L.liftFloor(px));
    ctx.transform(pk,.06*pk,0,pk,-322*pk,-(872+322*.06)*pk);
    light(ctx,1445,865,350,42,'#0d0718c9');
    ctx.drawImage(image,1195,448,515,375,1195,487-raise,515,375);
    ctx.restore();
  }

  function diagnostic(ctx,engine,items,fps) {
    ctx.save();
    ctx.font='bold 24px monospace';
    ctx.lineWidth=3;
    const line=(points,color)=>{
      ctx.strokeStyle=color;
      ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.stroke();
    };
    ctx.fillStyle='#ee444438';
    ctx.fillRect(0,0,W,465);
    for(const [x,end,bottom] of L.config.fixed) ctx.fillRect(x,317,end-x,bottom-317);
    for(const offset of [-35,0,35]) {
      line(Array.from({length:51},(_,i)=>[40*i,road(40*i)+offset]),offset?'#4ddcd5':'white');
    }
    line([[770,556],[1160,580]],'#ffed64');
    for(const s of L.waypoints) {
      const x=L.project(s);
      ctx.fillStyle='#ecfeff';
      ctx.fillRect(x-6,road(x)-6,12,12);
    }
    for (const {v,p} of items) {
      const x=p.nose,b=p.end;
      line([[x,road(x)-25],[b,road(b)-25],[b,road(b)+5],[x,road(x)+5],[x,road(x)-25]],'#78ffaa');
    }
    ctx.fillStyle='#090920dc';
    ctx.fillRect(375,25,1590,115+items.length*31);
    ctx.fillStyle='#fff';
    const d=engine.docks.transfer;
    ctx.fillText('← Fuite ('+Math.round(-L.point)+',448)   '+fps+' FPS   Entrée à droite · Sortie à gauche',405,59);
    ctx.fillText('Quai central '+d.state+'   Chariot '+engine.lift.state+'   Rouge = interdit',405,92);
    ctx.fillText('Jaune = manutention   Bleu = voie commune   Vert = emprise',405,123);
    items.forEach(({v},i)=>ctx.fillText('#'+v.id+' '+v.currentLane+' → '+v.destination+'   '+v.currentState+'   '+(v.velocity*3.6).toFixed(1)+' km/h',405,154+i*31));
    ctx.restore();
  }

  const localTime = new Intl.DateTimeFormat('en-GB', {
    timeZone:'Africa/Casablanca',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  });
  const options = {auto:'Automatique · Casablanca',morning:'Matin',day:'Journée',evening:'Coucher du soleil',night:'Nuit'};
  const hours = { morning:7,day:13,evening:18.5,night:23 };
  function lighting(mode) {
    const [h,m] = localTime.format(new Date()).split(':').map(Number);
    const hour = hours[mode] ?? h+m/60;
    const day = smooth((hour-7)/2)*(1-smooth((hour-16)/2.5));
    const night = 1-smooth((hour-5)/2)+smooth((hour-18.5)/2);
    return {day,night,morning:hour<12 ? 1-day-night : 0};
  }

  // L'image d'origine reste intacte. Préparer l'étalonnage uniquement aux
  // changements d'heure, de thème ou de préférence, hors de la boucle de dessin.
  function backdrop({day,night,morning}) {
    const c = buffer(W,H);
    const dark = document.documentElement.dataset.theme==='dark';
    c.filter = 'brightness('+(1+.24*day-.42*night+.08*morning+(dark?0:.04))+') saturate('+(1-.53*day-.22*night)+')';
    c.drawImage(photo,0,0);
    c.filter = 'none';
    function tint(color,strength) {
      c.globalAlpha = strength;
      c.fillStyle = color;
      c.fillRect(0,0,W,H);
    }
    tint('#151644',night*.38);
    tint('#ffb45b',morning*.12);
    c.save();
    c.beginPath();
    c.moveTo(0,0); c.lineTo(1380,0); c.lineTo(170,381); c.lineTo(0,407); c.closePath();
    c.clip();
    for (const [amount,top,bottom] of [[day,'#3989ce','#eaf8ff'],[night,'#080a23','#352f66'],[morning,'#75a9dc','#ffe0ac']]) {
      const sky = c.createLinearGradient(0,0,0,390);
      sky.addColorStop(0,top);
      sky.addColorStop(1,bottom);
      tint(sky,amount*.87);
    }
    c.restore();
    c.globalAlpha = 1;
    return c.canvas;
  }

  function atmosphere(ctx,time,night) {
    // Légère dérive des nuages au-dessus des palmiers.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0,0); ctx.lineTo(1380,0); ctx.lineTo(170,380); ctx.lineTo(0,340); ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = 1-night*.7;
    for (let i=0;i<9;i++) {
      const x = (i*319 + time*5)%1820-280;
      light(ctx,x,70+(i*57)%210,204,24,'#ffece820');
    }
    ctx.restore();
    ctx.save();
    ctx.strokeStyle='#24172b';
    ctx.lineWidth=2.6;
    for (const [x,y] of [[50,357],[144,351],[100,387]]) {
      for(let i=-2;i<=2;i++) {
        const wind = 3*Math.sin(time*1.6+x+i*.4);
        ctx.beginPath(); ctx.moveTo(x,y+5);
        ctx.quadraticCurveTo(x+i*6,y-13,x+i*12+wind,y-1+wind);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function docks(ctx,time,opening,alert,delivered,night) {
    // Porte centrale, sur le panneau de 46 × 88 px entre les deux montants.
    if (opening>0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(957,389,45,88); ctx.clip();
      ctx.fillStyle='#211932'; ctx.fillRect(957,389,45,88);
      light(ctx,977,463,42,70,'#f99c437d');
      ctx.fillStyle='#aa6c44'; ctx.fillRect(960,450,18,25);
      ctx.fillStyle='#dc9c65'; ctx.fillRect(980,456,12,19);
      ctx.drawImage(photo,957,389,45,88,957,389-opening*88,45,88);
      ctx.restore();
      ctx.globalAlpha=opening*.49;
      light(ctx,980,530,115,20,'#ffb758');
      ctx.globalAlpha=1;
    }
    for (const [x,y,green] of [[1019,377,opening>.94],[1090,362,delivered]]) {
      const color=green?'#50ffac':'#ff483a';
      ctx.fillStyle='#1a1623'; ctx.fillRect(x-5,y-7,10,15);
      light(ctx,x,y,14,14,color);
      ctx.fillStyle=color; ctx.beginPath(); ctx.arc(x,y,3,0,Math.PI*2); ctx.fill();
    }
    if (alert) {
      light(ctx,908,401,30,27,'#ffb72add');
      ctx.fillStyle='#ffbf3c'; ctx.fillRect(904,396,8,10);
    }
    ctx.save();
    ctx.globalCompositeOperation='screen';
    ctx.globalAlpha=.16+.84*night;
    for (const [x,y] of [[450,315],[660,258],[941,182],[1655,10],[970,325],[1146,304],[1619,253]]) {
      light(ctx,x,y,105,90,'#ffa448b0');
      light(ctx,x-12,505+x*.046,48,94,'#ff8e323c');
    }
    for (const [delay,left,right,y,r] of [[3.3,1190,1290,499,42],[5.4,599,635,479,23],[7.1,365,392,466,16]]) {
      const blink = (time+delay)%1.1 < .5;
      ctx.globalAlpha = .16+night*.22;
      for (const x of [left,right]) {
        const h = y+(x===left?-4:3);
        light(ctx,x,h,r,r*.7,'#ffbd65ed');
        light(ctx,x,h,r*.32,r*.15,'#fffbe4ff');
        light(ctx,x-r*.75,h+r*1.85,r*1.6,r*.45,'#ffc17c90');
        if (blink) {
          ctx.save();
          ctx.globalAlpha=.95;
          const signal=x+(x===left?-1:1)*r*.19;
          light(ctx,signal,h-3,r*.85,r*.62,'#ff7800ff');
          light(ctx,signal,h-3,r*.28,r*.16,'#ffde6aff');
          light(ctx,x-r*.35,h+r*1.55,r*1.4,r*.32,'#ff8100c9');
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  const actions = new Map([
    ['Confirmée',['dock','Commande confirmée']],
    ['préparer',['lift','Préparation en cours']],
    ['expédier',['van','Expédition créée']],
    ['Réception',['truck','Réception de stock']],
    ['livrer',['delivered','Livraison enregistrée']]
  ]);
  // Seule la dernière action pertinente reste en attente pendant la navigation.
  let pending, active;
  function record(state,entry) {
    if (!entry || entry.action==='annuler') { pending=null; return; }
    const effect = actions.get(entry.action);
    if (!effect) return;
    pending = {state,effect};
    if (active) active.consume();
  }
  function mount(canvas,warehouse) {
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    let visible, stopped=false, loaded=false, frame=0, last=0, clock=0, moving=false;
    let width,height,scale,offsetX,offsetY;
    let background, previous, blend=1, tone, minute=-1, stockOut=false;
    let effect, effectAt=-Infinity;
    const debug=new URLSearchParams(location.search).get('depotDebug')==='1';
    const engine=new L.LogisticsSimulationEngine(pending?.state===N.app.state?pending.effect[0]:'van');
    let alpha=1, fps=0, frames=0, measure=0, initial=true;
    const label = canvas.parentElement.querySelector('.heading-kicker');
    const title = label?.textContent;
    const lightMode = () => {
      try { return localStorage.getItem('nexalog-depot-light') || 'auto'; }
      catch { return 'auto'; }
    };
    let preference = lightMode();

    function consume() {
      if (!pending || pending.state !== N.app.state) { pending=null; return; }
      effect=pending.effect;
      pending=null;
      effectAt=clock;
      if (!initial) engine.request(effect[0]);
      if (label) {
        label.textContent=title+' · '+effect[1];
        label.classList.toggle('depot-delivered',effect[0]==='delivered');
      }
      if (loaded && !moving) paint();
    }
    function update(site) {
      stockOut = N.app.state.tables.Fact_Stocks.some(row =>
        (!site || row.EntrepotID===site) && N.available(row)===0);
      if (loaded && !moving) paint();
    }
    function grade() {
      if (!loaded || stopped) return;
      const next=lighting(preference);
      const nextMinute=Math.floor(Date.now()/60000);
      if (minute!==nextMinute && tone && next.day===tone.day && next.night===tone.night && next.morning===tone.morning) {
        minute=nextMinute;
        return;
      }
      minute=nextMinute;
      previous=moving?background:null;
      background=backdrop(next);
      tone=next;
      blend=previous ? 0 : 1;
      if (!moving) paint();
    }
    function paint() {
      if (!background || !width || stopped) return;

      const elapsed=clock-effectAt;
      const zoom = moving ? 1.008+.006*Math.sin(clock*.19) : 1;
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      ctx.translate(width/2,height/2);
      ctx.scale(zoom,zoom);
      ctx.translate(offsetX-width/2,offsetY-height/2);
      ctx.scale(scale,scale);
      if (previous) {
        ctx.drawImage(previous,0,0);
        ctx.globalAlpha=smooth(blend);
      }
      ctx.drawImage(background,0,0);
      ctx.globalAlpha=1;
      atmosphere(ctx,clock,tone.night);

      const door = t => smooth(t/1.4)*(1-smooth((t-5.8)/1.4));
      const open = Math.max(engine.docks.open,effect?.[0]==='dock' ? door(elapsed) : 0);
      docks(ctx,clock,open,stockOut,effect?.[0]==='delivered' && elapsed<6,tone.night);
      // Du plus éloigné au plus proche. Les masques statiques restent derrière
      // le parvis, dans lequel le chariot est strictement cantonné.
      drawLift(ctx,engine.lift,alpha,clock,tone.night);
      const visibleItems=[];
      for (const v of engine.traffic.vehicles) {
        const p=position(v,alpha);
        if (p.end < -180 || p.nose>W+440) continue;
        visibleItems.push({v,p});
      }
      visibleItems.sort((a,b)=>a.p.y-b.p.y);
      for (const {p,v} of visibleItems) {
        (v.type==='truck'?drawTruck:drawVan)(ctx,p,v,clock,tone.night);
      }
      if (debug) diagnostic(ctx,engine,visibleItems,fps);
      if (tone.night) {
        ctx.fillStyle='rgba(14,14,48,'+tone.night*.11+')';
        ctx.fillRect(0,0,W,H);
      }
    }
    function tick(now) {
      frame=0;
      if (stopped || !visible.visible()) return;
      if (document.documentElement.dataset.reduceMotion) { sync(); return; }
      const delta = last ? Math.min(.1,(now-last)/1000) : 0;
      last=now;
      clock+=delta;
      if (previous && (blend+=delta/1.3)>=1) previous=null;
      alpha=engine.advance(delta);
      if (debug) {
        frames++;
        if (now-measure>=1000) {
          fps=Math.round(1000*frames/(now-measure));
          frames=0;
          measure=now;
        }
      }
      if (effect && clock-effectAt>7.5) {
        effect=null;
        if (label) {
          label.textContent=title;
          label.classList.remove('depot-delivered');
        }
      }
      paint();
      frame=raf(tick);
    }
    function sync() {
      caf(frame);
      last=0;
      if (stopped || !loaded || !visible.visible()) return;
      moving=motionOn();
      if (!moving) previous=null;
      if (Math.floor(Date.now()/60000)!==minute) grade();
      paint();
      if (moving) frame=raf(tick);
    }
    function resize() {
      const rect=canvas.getBoundingClientRect();
      width=rect.width; height=rect.height;
      const ratio=Math.min(2,devicePixelRatio || 1);
      canvas.width=Math.round(width*ratio);
      canvas.height=Math.round(height*ratio);
      scale=Math.max(width/W,height/H);
      offsetX=(width-W*scale)*.65;
      offsetY=(height-H*scale)*.5;
      if (loaded) paint();
    }
    visible=N.motion.observeScene(canvas,sync);
    const sizeObserver=new ResizeObserver(resize);
    sizeObserver.observe(canvas);
    const themeObserver=new MutationObserver(grade);
    themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    const timer=setInterval(()=>{if (visible.visible() && preference==='auto') grade();},60000);
    active={consume,change(value){preference=value;grade();}};
    update(warehouse);
    consume();
    initial=false;
    engine.advance(2.75);
    ready.then(()=>{
      if (stopped || !photo.naturalWidth) return;
      loaded=true;
      resize();
      sync();
    });
    N.VIP.bindStop(canvas,()=>{
      stopped=true;
      active=null;
      caf(frame);
      clearInterval(timer);
      visible.stop();
      sizeObserver.disconnect();
      themeObserver.disconnect();
    });
    return {update};
  }

  N.depot = {mount,record,options,change(value){active?.change(value);}};
})(globalThis.Nexa ||= {});

