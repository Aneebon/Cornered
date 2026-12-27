import { Game } from '../../js/game.js'; import { yawTo, KIND, MAG } from '../../js/actors.js'; import { STAGES } from '../../js/levels.js';
const heard=[]; const snd={listen(){},own(n){heard.push(n)},at(n){heard.push(n)}}; let bad=0; const ok=(c,m)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',m)};
const solo=(s=0,l='normal')=>{const g=new Game(s,snd,{},l,{seed:7,mode:'clear'});g.enemies.length=0;g.killed=()=>{};return g};
{ // recoil
  const pull=(l,n,o={},gap=.18)=>{const g=solo(0,l),p=g.player;Object.assign(p,{x:14.5,z:15,...o});const a=p.pitch+p.kick;let top=0,first=0;for(let k=0;k<n;k++){p.shoot();if(!k)first=p.pitch+p.kick-a;top=Math.max(top,p.pitch+p.kick-a);for(let t=0;t<gap;t+=.01)p.update(.01,o.ads?{aim:true}:o.crouch?{crouch:true}:{})}return[first*57.3,top*57.3,p]};
  const [f,t]=pull('hard',8),[,slow]=pull('hard',8,{},.9),[,ads]=pull('hard',8,{ads:1}),[,cr]=pull('hard',8,{crouch:1}),[,easy]=pull('easy',8); console.log('   first shot',f.toFixed(1),'deg; eight fast',t.toFixed(1),'; eight calm',slow.toFixed(1),'; aimed',ads.toFixed(1),'; crouched',cr.toFixed(1),'; Easy',easy.toFixed(1));
  ok(f>.7&&f<2.2,'one shot is a small kick'); ok(t>slow*1.8,'fast shots climb'); ok(ads<t&&cr<t&&easy<t*.7,'aiming, crouching and Easy steady it');
  const a=pull('hard',8)[2],b=pull('hard',8)[2]; ok(Math.sign(a.kickYaw)===Math.sign(b.kickYaw)&&Math.abs(a.kickYaw-b.kickYaw)<.03,'the sideways path repeats');
  { const g=solo(0,'hard'),p=g.player;Object.assign(p,{x:14.5,z:15});for(let k=0;k<6;k++){p.shoot();for(let t=0;t<.18;t+=.01)p.update(.01,{})}const u=p.pitch+p.kick;p.look(0,-u*.8);const held=p.pitch+p.kick;for(let t=0;t<1.5;t+=.01)p.update(.01,{});ok(p.pitch>-.06&&held<u*.3,'pulling down cancels it without dropping your aim, ends at '+(p.pitch*57.3).toFixed(1)+' deg') }
  { const g=solo(1,'hard'),p=g.player;Object.assign(p,{x:16,z:14.4,yaw:-Math.PI/2,weapon:'shot',shotgun:true,tube:5});const z=p.x;p.shoot();for(let t=0;t<.5;t+=.01)p.update(.01,{});ok(z-p.x>.04&&z-p.x<.4,'the shotgun shoves you back '+(z-p.x).toFixed(2)+' m') }
}
{ // slide
  const g=solo(1),p=g.player;Object.assign(p,{x:11.8,z:14.4,yaw:-Math.PI/2});for(let t=0;t<1;t+=.01)p.update(.01,{fwd:1,sprint:1});const v=p.speed,x=p.x;let low=9;for(let t=0;t<.8;t+=.01){p.update(.01,{fwd:1,sprint:1,crouch:1});low=Math.min(low,p.eyeY)}ok(v>4&&p.x-x>2&&low<1.2,`slide: ${(p.x-x).toFixed(1)} m, eyes down to ${low.toFixed(2)} m`);
  const g2=solo(),q=g2.player;Object.assign(q,{x:14.5,z:15,yaw:-Math.PI/2});for(let t=0;t<1;t+=.01)q.update(.01,{fwd:1});q.update(.01,{fwd:1,crouch:1});ok(!q.slide,'no slide from a walk');
}
{ // vault every low thing that can be vaulted, from a run
  let n=0,done=0,wall=0,slow=0;for(let s=0;s<3;s++){const g=solo(s),p=g.player,w=g.world;for(const b of w.props){const top=b.y1;if(top<.36||top>1.14)continue;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=dx?(dx>0?b.x0-1.6:b.x1+1.6):(b.x0+b.x1)/2,z=dz?(dz>0?b.z0-1.6:b.z1+1.6):(b.z0+b.z1)/2;if(!w.open(Math.floor(x),Math.floor(z)))continue;Object.assign(p,{x,z,y:0,vx:0,vz:0,vy:0,air:false,climb:null,ledge:null,jumped:false,yaw:Math.atan2(-dx,-dz),crouch:0,speed:0,low:false,slide:0});let v=null,out=null,t=0;for(;t<2.2;t+=.01){const o=p.climb||p.findVault();p.update(.01,{fwd:1,sprint:1,jump:!!(o&&o.vault)&&t>.25});if(p.climb?.vault)v=p.climb;if(v&&!p.climb){out=p.speed;break}}if(!v)continue;n++;const past=(p.x-(b.x0+b.x1)/2)*dx+(p.z-(b.z0+b.z1)/2)*dz>0;if(past&&p.y<.05)done++;if(w.at(p.x,p.z))wall++;if(Math.hypot(p.vx,p.vz)<2)slow++}}}
  console.log('   vaults tried',n);ok(n>8&&done===n&&!wall&&!slow,`every vault lands on the far side, still moving (${done}/${n}, in walls ${wall}, stopped ${slow})`);
}
{ // starts and stops
  const g=solo(),p=g.player;Object.assign(p,{x:14.5,z:15,yaw:-Math.PI/2});let t90=0;for(let t=0;t<1;t+=.01){p.update(.01,{fwd:1});if(!t90&&Math.hypot(p.vx,p.vz)>2.43)t90=t}let ts=0;for(let t=0;t<1;t+=.01){p.update(.01,{});if(!ts&&Math.hypot(p.vx,p.vz)<.27)ts=t}ok(t90<.32&&ts<.26,`walking speed in ${t90.toFixed(2)} s, stopped in ${ts.toFixed(2)} s`);
}
{ // bullets run out, then he comes with the gun
  let out=0,hit=0,fired=0,mags=0;for(let r=0;r<20;r++){const g=new Game(0,snd,{},'normal',{seed:r,mode:'clear'}),p=g.player,e=g.enemies.find(q=>q.kind==='patrol');g.enemies=[e];p.damage=(n)=>{if(e.dry)hit++};Object.assign(p,{x:14.5,z:15});Object.assign(e,{x:21.5,z:15,yaw:Math.PI/2,path:null});e.alert();for(let t=0;t<70;t+=.02){const b=e.mag;g.step(.02,{});if(e.mag>b)mags++}fired+=e.shotsFired;if(e.dry)out++}
  ok(fired<=20*(KIND.patrol.mag+KIND.patrol.spare),`never fires more than he carries (${(fired/20).toFixed(0)} of ${KIND.patrol.mag+KIND.patrol.spare} each)`);ok(out>14&&mags>20,`runs dry in ${out} of 20, after ${(mags/20).toFixed(1)} reloads`);ok(hit>14,'then hits you with the gun');
}
{ // radio: Hard only, two seconds, can be stopped, not on Easy or Normal
  const setup=(l,seed)=>{const g=new Game(1,snd,{},l,{seed,mode:'clear'}),p=g.player,e=g.enemies.find(q=>q.kind==='patrol');const others=g.enemies.filter(q=>q!==e&&q.gunman);others.forEach(o=>{o.hear=()=>{}});e.fire=()=>{e.burst=3;e.cool=1};p.damage=()=>{};const W=g.world,c=[...W.flood(e.x,e.z,9)].filter(([c,d])=>d>6&&W.clear(e.x,1.5,e.z,c%W.w+.5,1.5,(c/W.w|0)+.5))[0];if(!c)return null;Object.assign(p,{x:c[0]%W.w+.5,z:(c[0]/W.w|0)+.5});e.yaw=yawTo(e.x,e.z,p.x,p.z);return{g,p,e,others}};
  for(const l of ['easy','normal','hard']){let n=0,told=0,took=[];for(let s=0;s<24;s++){const q=setup(l,s);if(!q)continue;n++;q.e.alert();let t0=null;for(let t=0;t<9;t+=.02){q.g.step(.02,{});if(q.e.call>0&&t0===null)t0=t;if(q.g.stats.calls){took.push(t-t0);break}}if(q.g.stats.calls&&q.others.some(o=>o.dead||o.state!=='patrol'&&o.state!=='watch'))told++}
    const m=took.sort((a,b)=>a-b)[took.length>>1];ok(l==='hard'?told>n*.75&&m>1.9&&m<2.2:told===0,`${l}: ${told} of ${n} sightings were radioed${m?`, taking ${m.toFixed(1)} s`:''}`)}
  let stop=0,n=0;for(let s=0;s<24;s++){const q=setup('hard',s);if(!q)continue;q.e.alert();let c=false;for(let t=0;t<9&&!c;t+=.02){q.g.step(.02,{});c=q.e.call>0&&q.e.call<1}if(!c)continue;n++;q.e.hp=1e4;q.e.damage(20,q.p.x,q.p.z,'body');for(let t=0;t<1.5;t+=.02)q.g.step(.02,{});if(!q.g.stats.calls)stop++}ok(n>10&&stop===n,`a hit stops the call (${stop} of ${n})`);
  for(const l of ['normal','hard']){let f=0,n=0;for(let s=0;s<20;s++){const g=new Game(0,snd,{},l,{seed:s,mode:'clear'}),[a,b]=g.enemies.filter(q=>q.gunman);if(!b)continue;n++;g.player.damage=()=>{};Object.assign(g.player,{x:3.4,z:26.5});b.dead=true;Object.assign(b,{x:16.5,z:14.5});Object.assign(a,{x:20.5,z:14.5,yaw:yawTo(20.5,14.5,16.5,14.5),path:null,wait:9});for(let t=0;t<5;t+=.02)g.step(.02,{});if(g.stats.calls)f++}ok(l==='hard'?f>n*.7:!f,`${l}: a body found is radioed in ${f} of ${n}`)}
}
{ // leg shots, pushes
  const g=solo(0),h=new Game(0,snd,{},'normal',{seed:3,mode:'clear'}),e=h.enemies.find(q=>q.kind==='patrol');h.enemies=[e];h.player.damage=()=>{};e.hp=1e4;e.damage(28,e.x+3,e.z,'legs');ok(e.limp===1&&Math.hypot(e.vx,e.vz)>.4,'a leg shot makes him limp and staggers him');for(let t=0;t<30;t+=.02)h.step(.02,{});ok(e.limp>=.35,'and he keeps limping');
}
console.log(bad?bad+' FAILED':'all passed');
