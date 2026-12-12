// Mètres, secondes et radians. Le rendu Canvas ne modifie jamais la simulation.
(function (N) {
  'use strict';
  const config = {
    dt:1/60, entry:-4, exit:110, stop:2.45, interval:1, horizon:448,
    edge:1983, slope:.092, base:554, depth:32,
    fixed:[[176,329,491],[349,536,502],[577,859,516],[1174,1722,570]],
    van:{length:6, width:2, wheelbase:3.65, radius:.35, mass:3100,
      maxSpeed:5.45, force:4210, brakingForce:2.05, ratio:.189},
    truck:{length:8.3, width:2.5, wheelbase:4.45, radius:.47, mass:10800,
      maxSpeed:4.06, force:6490, brakingForce:1.2, ratio:.219},
    lift:{home:0, pickup:1.5, drop:4.65, radius:.26, maxSpeed:1.35, accel:.71}
  };
  const C=config, dt=C.dt, point=(C.base-C.horizon)/C.slope;
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  // Homographie de la voie. s mesure la progression du pare-chocs avant.
  const project=s=>(C.edge+point)/(1+s/C.depth)-point;
  const station=x=>C.depth*((C.edge+point)/(x+point)-1);
  const bay=station(492);
  const holding=station(1295);
  const waypoints=[0,holding,bay,30,station(0)];
  // Raccord très doux, entièrement sur le bitume.
  const road=x=>C.base+C.slope*x-11*Math.exp(-((x-1860)**2)/300000);
  const tangent=x=>(road(x+1)-road(x-1))/2;
  function pose(v,alpha=1) {
    const s=mix(v.previous,v.position,alpha), nose=project(s);
    const span=(nose+point)*v.ratio;
    return {nose,span,end:nose+span,spin:-s/v.radius};
  }
  // Enveloppe longitudinale conservatrice incluant le porte-à-faux apparent.
  function tail(v) {
    const p=pose(v);
    return Math.min(v.position-v.length,station(p.end));
  }
  const apron=s=>804+37*s/(1-.018*s);
  const liftFloor=x=>510+.06*x;
  const liftScale=x=>(liftFloor(x)-C.horizon)/960;
  class DockManager {
    constructor() {
      this.docks=C.fixed.map(([x,end])=>({x,end,state:'OCCUPIED',fixed:true}));
      this.transfer={x:960,end:1002,state:'AVAILABLE',owner:null};
      this.docks.push(this.transfer);
      this.open=0;
    }
    reserve(v) {
      const d=this.transfer;
      if (v.type!=='truck'||d.owner!==null) return false;
      d.owner=v.id;
      d.state='RESERVED';
      v.assignedDock=d.x;
      v.destination='Transfert';
      return true;
    }
    handle(v,lift) {
      const d=this.transfer;
      if (d.owner!==v.id) return;
      if (d.state==='RESERVED' && v.position>=bay-.0001 && v.velocity<.001) {
        d.state='OCCUPIED';
        v.currentState='WAITING';
      }
      if (d.state==='OCCUPIED' && lift.state==='PARKED' && this.open>.99) {
        d.state=lift.start();
      }
      if (['LOADING','UNLOADING'].includes(d.state)) {
        v.currentState=d.state;
        if (lift.state==='RETURNING') {
          v.destination='Sortie';
          v.currentState='DEPARTING';
          d.state='CLEARING';
        }
      }
      if (d.state==='CLEARING' && tail(v)>bay) {
        d.owner=null;
        d.state='AVAILABLE';
        v.assignedDock=null;
      }
    }
  }

  class ForkliftController {
    constructor() {
      this.state='PARKED';
      this.position=this.previous=this.velocity=this.height=0;
      this.pallet=C.lift.pickup;
      this.target=0;
      this.cycles=0;
    }
    start() {
      if (this.state!=='PARKED') return;
      this.state='APPROACH';
      this.target=this.pallet;
      return this.pallet===C.lift.pickup?'LOADING':'UNLOADING';
    }
    step() {
      const spec=C.lift;
      this.previous=this.position;
      if (this.state==='PARKED') return;
      if (this.state==='RAISING'||this.state==='LOWERING') {
        const up=this.state==='RAISING';
        this.height=clamp(this.height+(up?1:-1)*dt/1.15,0,1);
        if (up && this.height===1) {
          this.state='CARRYING';
          this.target=this.pallet===spec.pickup?spec.drop:spec.pickup;
        } else if (!up && this.height===0) {
          this.pallet=this.position;
          this.state='RETURNING';
          this.target=spec.home;
        }
        return;
      }
      const delta=this.target-this.position;
      const limit=this.state==='CARRYING'?1:spec.maxSpeed;
      const desired=Math.sign(delta)*Math.min(limit,Math.sqrt(2*spec.accel*Math.abs(delta)));
      this.velocity+=clamp(desired-this.velocity,-spec.accel*dt,spec.accel*dt);
      if (Math.abs(delta)<=Math.abs(this.velocity*dt)+.0001) {
        this.velocity=0;
        this.position=this.target;
        if (this.state==='RETURNING') this.cycles++;
        this.state={APPROACH:'RAISING',CARRYING:'LOWERING',RETURNING:'PARKED'}[this.state];
      } else this.position+=this.velocity*dt;
    }
  }

  // Les deux catégories partagent une voie à sens unique, sans dépassement.
  // Les semi-remorques sont derrière le couloir du chariot, hors de la route.
  class TrafficManager {
    constructor() {
      this.vehicles=[];
      this.serial=0;
    }
    enter(type,service,docks) {
      const previous=this.vehicles.at(-1), spec=C[type];
      const speed=type==='truck'?2.95:3.85;
      if (previous && tail(previous)-C.entry<C.stop+speed*1.65) return false;
      const id=++this.serial;
      const v={...spec,id,type,position:C.entry,previous:C.entry,velocity:speed,
        acceleration:0,heading:0,steeringAngle:0,wheelRotation:0,currentLane:'Entrée',
        currentState:'ENTERING',destination:'Sortie',assignedDock:null,followingDistance:Infinity,
        maxSpeed:spec.maxSpeed*(.935+.062*Math.sin(id*2.39)),reaction:.89+.12*Math.cos(id*3.2)};
      if (service && !docks.reserve(v)) return false;
      this.vehicles.push(v);
      return true;
    }
    step(docks,lift) {
      let leader;
      for (const v of this.vehicles) {
        v.previous=v.position;
        docks.handle(v,lift);
        const stopping=v.destination==='Transfert';
        // Garder le dégagement devant la porte libre pendant le transfert.
        const yieldBay=leader?.destination==='Transfert' && v.position<=holding;
        const distance=stopping?Math.max(0,bay-v.position):
          yieldBay?Math.max(0,holding-v.position):Infinity;
        const gap=leader?tail(leader)-v.position:Infinity;
        v.followingDistance=gap;
        const speed=v.velocity, brake=v.brakingForce;
        const turn=Math.exp(-((v.position-4)**2)/18);
        v.heading=.035*turn;
        v.steeringAngle=Math.atan(-v.wheelbase*(v.position-4)*v.heading/9);
        v.currentLane=yieldBay?'Attente':v.position<0?'Entrée':v.position>waypoints.at(-1)?'Sortie':
          stopping?'Transfert':v.type==='truck'?'Poids lourds':'Distribution';
        const cruise=v.maxSpeed*(1-.15*turn);
        // Vitesse admissible en fonction des distances de freinage respectives.
        const ahead=leader?leader.velocity/(1+leader.ratio):0;
        const space=Math.max(0,gap-C.stop);
        const safe=Math.sqrt(2*brake*space+ahead*ahead*brake/(leader?.brakingForce||brake));
        const follow=Math.max(0,ahead+(space-v.reaction*speed)*.66);
        const approach=Math.sqrt(2*brake*.59*distance+(.6*brake)**2)-.6*brake;
        const goal=Math.min(cruise,safe,follow,approach);
        const demand=clamp((goal-speed)*3.2,-brake,v.force/v.mass);
        const jerk=(v.type==='truck'?1.25:2.65)*dt;
        v.acceleration+=clamp(demand-v.acceleration,-jerk,jerk);
        let next=Math.max(0,speed+v.acceleration*dt);
        // Dernière marge de sécurité au point d'arrêt.
        next=Math.min(next,Math.sqrt(2*brake*distance),safe);
        const step=distance<.002 && speed<.012 ? distance : Math.min(distance,space,dt*(speed+next)/2);
        v.position+=step;
        v.velocity=step===distance||step===space?0:next;
        v.wheelRotation-=step/v.radius;
        if (v.velocity===0) v.acceleration=0;
        if (!['LOADING','UNLOADING'].includes(v.currentState)) {
          v.currentState=v.velocity<.03?'WAITING':v.position<0?'ENTERING':
            v.currentLane==='Sortie'?'EXITING':v.acceleration<-.18?'SLOWING_DOWN':
            goal===follow?'FOLLOWING':v.acceleration>.15?'DEPARTING':'CRUISING';
        }
        leader=v;
      }
      if (this.vehicles[0]?.position>C.exit) this.vehicles.shift();
    }
  }

  class LogisticsSimulationEngine {
    constructor(first='van') {
      this.traffic=new TrafficManager();
      this.docks=new DockManager();
      this.lift=new ForkliftController();
      this.clock=0;
      this.remainder=0;
      this.next=0;
      this.index=0;
      this.queue=[];
      if (first==='truck') this.request(first);
      else if (first==='lift') this.lift.start();
    }
    request(type) {
      if (type==='lift') {
        if (this.docks.transfer.owner===null) this.lift.start();
      } else if (type==='truck'||type==='van') {
        this.queue.push(type);
        this.next=this.clock;
      }
    }
    step() {
      const {traffic,docks,lift}=this;
      if (this.clock>=this.next) {
        const pattern=['van','van','truck','truck','van','truck','van','van','truck'];
        const type=this.queue[0]||pattern[this.index%pattern.length];
        const service=type==='truck' && docks.transfer.owner===null && lift.state==='PARKED';
        if (traffic.enter(type,service,docks)) {
          if (this.queue.length) this.queue.shift();
          else this.index++;
          this.next=this.clock+C.interval+(service?6.5:1.45+1.2*Math.sin(traffic.serial*2.7));
        }
      }
      lift.step();
      traffic.step(docks,lift);
      const opening=lift.state!=='PARKED'||['OCCUPIED','LOADING','UNLOADING'].includes(docks.transfer.state);
      docks.open=clamp(docks.open+(opening?dt:-dt)/1.45,0,1);
      this.clock+=dt;
    }
    advance(seconds) {
      this.remainder+=seconds;
      while (this.remainder+1e-10>=dt) {
        this.step();
        this.remainder-=dt;
      }
      return clamp(this.remainder/dt,0,1);
    }
  }
  N.logistics={LogisticsSimulationEngine,config,project,station,road,tangent,pose,tail,apron,liftFloor,liftScale,waypoints,point};
})(globalThis.Nexa ||= {});

