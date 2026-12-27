import { Game, MISSIONS } from '../../js/game.js'; import { yawTo } from '../../js/actors.js'; import { walker } from './walker.mjs';
const snd={listen(){},own(){},at(){}};
for(const mission of MISSIONS.filter(m=>!/listen|target/.test(m))) // those two need living men: new-jobs.mjs has them
for(let s=0;s<3;s++){let won=0,N=20,why={},T=0;for(let seed=1;seed<=N;seed++){const g=new Game(s,snd,{},'normal',{seed:seed*31,mode:'mission',mission}),p=g.player,w=walker(g);g.enemies=[];g.diff={...g.diff,wave:0};
 const go=(x,z,stop,max=90)=>{for(let t=0;t<max&&!g.over;t+=.02){const k=w.step(x,z,stop);if(!k)return true;g.step(.02,k)}return false};let note='';
 for(const q of g.job.spots){if(!go(q.x,q.z,1.2)){note='reach '+[q.x,q.z,'at',p.x.toFixed(1),p.z.toFixed(1)].join(' ');break}for(let i=0;i<200&&!q.done;i++){p.yaw=yawTo(p.x,p.z,q.x,q.z);g.step(.02,{use:1})}g.step(.02,{});if(!q.done){note='use '+p.use?.kind;break}}
 if(g.exit)for(let i=0;i<5&&!g.over;i++){go(g.exit.x+g.exit.nx*.6,g.exit.z+g.exit.nz*.6,.5);for(let k=0;k<250&&!g.over;k++)g.step(.02,{})}
 if(g.over==='won'){won++;T+=g.time}else{const c=g.captive;note=note||('exit '+[p.x.toFixed(1),p.z.toFixed(1),'to',g.exit?.x,g.exit?.z,c?c.x.toFixed(1)+','+c.z.toFixed(1)+' '+c.state:'']);why[note]=(why[note]||0)+1}}
 console.log(mission,s+1,won+'/'+N,(T/Math.max(1,won)|0)+' s',JSON.stringify(why))}
