// Shared walking helper for simulated players.
import { yawTo, turn } from '../../js/actors.js';
export function walker(g){ const p=g.player,W=g.world; let path=null,t=0,goal=null,last=[0,0],stuck=0;
  return { reset(){path=null}, // returns keys to press this step; true when there
    step(x,z,stop=.9,smooth=9){ const D=Math.hypot(p.x-x,p.z-z); if(D<stop){ return null; } if(!path||!path.length||(t-=.02)<0||!goal||Math.hypot(goal[0]-x,goal[1]-z)>.5){ path=W.path(p.x,p.z,x,z); t=2.5; goal=[x,z]; } let q=path?.[0]; while(path&&path.length>1&&Math.hypot(q.x-p.x,q.z-p.z)<.42){path.shift();q=path[0]} const tx=!q||(path.length===1&&Math.hypot(q.x-p.x,q.z-p.z)<.42)?x:q.x,tz=!q||(path.length===1&&Math.hypot(q.x-p.x,q.z-p.z)<.42)?z:q.z;
      const want=yawTo(p.x,p.z,tx,tz),off=turn(p.yaw,want); p.yaw+=Math.max(-smooth*.02,Math.min(smooth*.02,off)); const d=W.doorAhead(p,tx,tz,1.15); if(d&&d.leaf.every(l=>l.a===l.to))g.open(d,p,6); const wait=d&&!d.leaf.every(l=>l.a>1.1); if(wait){const s=Math.sign((p.x-d.x)*d.nx+(p.z-d.z)*d.nz)||1,o=Math.abs((p.x-d.x)*d.nx+(p.z-d.z)*d.nz);path=null;if(d.side===s&&o<1.3){p.yaw=yawTo(p.x,p.z,d.x,d.z);return{back:1}}}
      if(Math.hypot(p.x-last[0],p.z-last[1])<.004&&!wait)stuck++;else stuck=0; last=[p.x,p.z]; if(stuck>40){ stuck=0; path=null; return {back:1,strafeL:Math.random()<.5,strafeR:Math.random()<.5}; }
      return {fwd:!wait&&Math.abs(off)<.9}; } }; }
