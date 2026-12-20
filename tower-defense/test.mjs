import assert from 'node:assert/strict';
import {newGame,build,undoableTower,undoPlacement,upgrade,sell,canBuild,sellValue,upgradeCost,startWave,tick,MAX_WAVE,MAX_LEVEL,TYPES,stats,MAPS,pointAt,COLS,ROWS,ENEMIES,enemyHealth} from './engine.mjs';
let g=newGame();assert.equal(g.lives,10);assert.equal(build(g,'cannon',0,1),null);let t=build(g,'cannon',4,3);assert(t);assert.equal(g.money,165);assert.equal(build(g,'rapid',4,3),null);let c=upgradeCost(t);assert(upgrade(g,t));assert.equal(t.level,2);assert.equal(g.money,165-c);let v=sellValue(t);assert(sell(g,t));assert.equal(g.money,165-c+v);
// Undo refunds only the newest untouched placement, and never exposes its predecessor.
g=newGame();let t1=build(g,'cannon',4,0),t2=build(g,'volley',5,0);assert.equal(undoableTower(g),t2);assert.equal(undoPlacement(g),t2);assert.equal(g.money,165);assert.deepEqual(g.towers,[t1]);assert.equal(undoPlacement(g),null);assert.equal(g.money,165);
t2=build(g,'cannon',5,0);assert(undoableTower(g));assert(upgrade(g,t2));assert.equal(undoPlacement(g),null);
g=newGame();const fast=build(g,'rapid',1,0);const normal=()=>({id:g.nextId++,type:'normal',hp:10000,maxHp:10000,progress:2,x:1.5,y:1.5,slow:0,slowTime:0,armor:0,speed:0,reward:7,radius:.32});g.enemies=[normal()];g.phase='running';g.queue=[{type:'normal',gap:99}];g.spawnClock=99;tick(g,1/60);assert.equal(undoPlacement(g),null);assert.equal(g.effects.length,1);assert(g.effects[0].ttl>.25);const shot=g.effects[0];for(let i=0;i<16;i++)tick(g,1/60);assert.equal(g.effects.filter(e=>e.towerId===fast.id).length,1);assert.notEqual(g.effects[0],shot);
g=newGame();const frost=build(g,'frost',1,0);g.enemies=[normal()];g.phase='running';g.queue=[{type:'normal',gap:99}];g.spawnClock=99;tick(g,1/60);assert(g.enemies[0].slow>0);assert.equal(g.effects.length,0);
g=newGame();const mortar=build(g,'mortar',1,0);g.enemies=[normal()];g.phase='running';g.queue=[{type:'normal',gap:99}];g.spawnClock=99;tick(g,1/60);assert(g.effects.some(e=>e.kind==='blast'&&e.ttl>2));const firstEffects=[...g.effects];mortar.cooldown=0;tick(g,1/60);assert.equal(g.effects.length,2);assert(g.effects.every(e=>!firstEffects.includes(e)));
// Static zone: the exact crossing time, not the shot clock, determines movement.
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function enemyAt(g,progress,speed=1,hp=100,armor=0){
 return {id:g.nextId++,type:'normal',hp,maxHp:hp,progress,...pointAt(progress,g.map),slow:0,armor,speed,reward:7,radius:.32};
}
function setWave(g){assert(startWave(g));g.queue=[];g.spawnClock=99}
{
 const g=newGame(),f=build(g,'frost',2,0),slow=stats('frost').slow;
 assert.equal(stats('frost').damage,0);
 setWave(g);
 // For y=1.5, the circle at (2.5,.5) crosses the route at x=2.5±sqrt(3).
 const entry=3.1-Math.sqrt(3),exit=3.1+Math.sqrt(3);
 const e=enemyAt(g,entry-.1);g.enemies=[e];tick(g,.2);
 near(e.progress,entry+.1*(1-slow));near(e.slow,slow);assert.equal(e.hp,100);
 near(f.waveSlowDistance,.1*slow);assert.equal(g.effects.length,0);assert.equal(undoableTower(g),null);
 e.progress=exit-.1*(1-slow);Object.assign(e,pointAt(e.progress,g.map));tick(g,.2);
 near(e.progress,exit+.1);assert.equal(e.slow,0);near(f.waveSlowDistance,.2*slow);
 assert.equal(f.lastWave,null);
}
{
 const g=newGame();g.money=1000;
 const f=build(g,'frost',2,0),f2=build(g,'frost',3,0);setWave(g);
 const e=enemyAt(g,3.1);g.enemies=[e];tick(g,.1);
 near(e.slow,stats('frost').slow);near(f.waveSlowDistance,f2.waveSlowDistance);
 const before=f.waveSlowDistance,other=f2.waveSlowDistance;
 assert(upgrade(g,f2));tick(g,.1);
 near(e.slow,stats('frost',2).slow);near(f.waveSlowDistance,before);
 near(f2.waveSlowDistance-other,.1*stats('frost',2).slow);
 assert(sell(g,f2));tick(g,.1);near(e.slow,stats('frost').slow);
 assert(sell(g,f));tick(g,.1);assert.equal(e.slow,0);
}
{
 const g=newGame(),f=build(g,'frost',2,0);setWave(g);
 g.enemies=[enemyAt(g,0)];while(g.phase==='running')tick(g,.2);
 const slow=stats('frost').slow,prevented=2*Math.sqrt(3)*slow/(1-slow);
 near(f.lastWave.slowPercent,100*prevented/(g.map.length+prevented));
 assert.equal(f.lastWave.wave,1);assert.equal(f.lastWave.damage,0);
 const last=f.lastWave;assert(startWave(g));assert.equal(f.lastWave,last);
 assert.equal(f.waveSlowDistance,0);assert.equal(g.wavePotentialDistance,0);
 assert(upgrade(g,f));assert.equal(f.lastWave,last);
}
{
 const g=newGame();g.money=1000;
 const a=build(g,'cannon',2,0),b=build(g,'cannon',3,0),idle=build(g,'cannon',8,11);
 setWave(g);const e=enemyAt(g,3.1,0,20,.48);g.enemies=[e];tick(g,1/60);
 // 33 damage after 48% armor rounds to 17, then the second shot only removes 3 remaining HP.
 assert.equal(g.phase,'ready');assert.equal(a.lastWave.damage,17);assert.equal(b.lastWave.damage,3);
 assert.equal(idle.lastWave.damage,0);assert.equal(a.lastWave.wave,1);
 const snapshot=a.lastWave;
 const fresh=build(g,'cannon',5,0);assert.equal(fresh.lastWave,null);
 assert(upgrade(g,a));assert.equal(a.lastWave,snapshot);
 setWave(g);g.enemies=[enemyAt(g,3.1,0,5)];a.cooldown=0;tick(g,1/60);
 assert.equal(a.lastWave.wave,2);assert.equal(a.lastWave.damage,5);
 assert.equal(fresh.lastWave.wave,2);
}
// Single-shot towers prioritize route progress, not distance or remaining HP.
for(const type of ['cannon','rapid','piercer']){
 const g=newGame();g.money=1000;
 const t=build(g,type,4,0);setWave(g);
 const closest=enemyAt(g,5.1,0,1000),lead=enemyAt(g,6.4,0,100,.48),outside=enemyAt(g,15,0,100);
 g.enemies=[closest,outside,lead];tick(g,1/60);
 assert.equal(closest.hp,1000,type+' must not target the closest/strongest');
 assert.equal(outside.hp,100,type+' must respect range even for a further-progressed unit');
 const damage=Math.round(stats(type).damage*(type==='piercer'?1:.52));
 assert.equal(lead.hp,100-damage,type+' must target the leader in range');
 const shot=g.effects.find(e=>e.towerId===t.id);near(shot.x2,lead.x);near(shot.y2,lead.y);
}
// Mortar aims behind the leader instead of selecting the densest trailing group.
{
 const g=newGame();const t=build(g,'mortar',4,0);setWave(g);
 const radius=stats('mortar').blast,lead=enemyAt(g,7.5,0,200),
   behind=enemyAt(g,7.5-1.8*radius,0,200);
 const cluster=[1.8,2,2.1,2.2].map(p=>enemyAt(g,p,0,200));
 g.enemies=[...cluster,behind,lead];tick(g,1/60);
 const impact=g.effects.find(e=>e.kind==='blast');
 near(impact.x,pointAt(lead.progress-.9*radius,g.map).x);near(impact.y,lead.y);
 near(Math.hypot(impact.x-lead.x,impact.y-lead.y),.9*radius);
 assert.equal(lead.hp,130);assert.equal(behind.hp,130);
 assert(cluster.every(e=>e.hp===200));assert.equal(t.waveDamage,140);
}
{
 // Bend immediately behind the leader: retreat along path, not a fixed screen direction.
 const g=newGame();const t=build(g,'mortar',6,2);setWave(g);
 const lead=enemyAt(g,8.5,0,200),radius=stats('mortar').blast;
 const follower=enemyAt(g,8.5-1.3*radius,0,200);g.enemies=[lead,follower];tick(g,1/60);
 const impact=g.effects.find(e=>e.kind==='blast'),expected=pointAt(lead.progress-.9*radius,g.map);
 near(impact.x,expected.x);near(impact.y,expected.y);
 assert.equal(lead.hp,130);assert.equal(follower.hp,130);
}
{
 // A retreat point outside the mortar's range is clamped to the edge, but the leader is hit.
 const g=newGame();const t=build(g,'mortar',6,0);setWave(g);
 const minX=6.5-Math.sqrt(stats('mortar').range**2-1);
 const lead=enemyAt(g,minX+.6+.2,0,200);g.enemies=[lead];tick(g,1/60);
 const impact=g.effects.find(e=>e.kind==='blast');
 near(impact.x,minX);near(impact.y,lead.y);
 assert.equal(lead.hp,130);
}
{
 // Very early on the route, don't aim before the entry; use the upgraded blast radius normally.
 const g=newGame();g.money=1000;const t=build(g,'mortar',1,0);assert(upgrade(g,t));setWave(g);
 const e=enemyAt(g,.1,0,200);g.enemies=[e];tick(g,1/60);
 const impact=g.effects.find(e=>e.kind==='blast');near(impact.x,g.map.entry[0]);near(impact.y,g.map.entry[1]);
 near(impact.range,stats('mortar',2).blast);assert.equal(e.hp,200-stats('mortar',2).damage);
}
assert.equal(enemyHealth('normal',5),223);assert(enemyHealth('armor',5)>500);assert(enemyHealth('normal',15)>enemyHealth('normal',5));
g=newGame();startWave(g);for(let i=0; i<6000&&g.phase==='running';i++)tick(g,1/60);assert.equal(g.phase,'lost');assert.equal(g.lives,0);assert.equal(g.leaks,10);
// Prove that every distinct route (including maps with missing tiles) is winnable.
assert.equal(MAX_WAVE,10);
assert.equal(new Set(MAPS.map(m=>JSON.stringify(m.path))).size,MAPS.length);
assert(MAPS.some(m=>m.blocked.size>=20));
function simulateCannons(level){
 const g=newGame(level),map=g.map;
 assert.equal(g.lives,10);assert.equal(g.wave,0);
 for(const cell of map.blocked){const[x,y]=cell.split(',').map(Number);assert(!canBuild(g,'cannon',x,y));assert(!map.cells.has(cell))}
 const pts=Array.from({length:Math.ceil(map.length*10)},(_,i)=>pointAt(i/10,map));
 function coverage(type,x,y){return pts.filter(e=>Math.hypot(e.x-x-.5,e.y-y-.5)<=TYPES[type].range).length}
 function place(type){let best=-1,cell=null;for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(canBuild(g,type,x,y)){let score=coverage(type,x,y);if(g.towers.some(t=>t.type===type&&Math.hypot(x-t.x,y-t.y)<2))score*=.6;if(score>best){cell=[x,y];best=score}}return cell?build(g,type,...cell):null}
 for(const type of ['cannon','cannon','cannon'])assert(place(type));
 for(let w=1;w<=5;w++){
   if(w>1){while(g.towers.length<Math.min(3+w,14)){if(!place('cannon'))break}for(const t of [...g.towers].sort((a,b)=>a.level-b.level))if(t.level<MAX_LEVEL&&g.money>upgradeCost(t)+35)upgrade(g,t)}
   assert(startWave(g));let n=0;while(g.phase==='running'&&n++<24000)tick(g,1/60);
   if(g.phase==='lost'||g.phase==='won')break;
 }
 return g;
}

// Mixed strategy: put damage towers and frost where their ranges
// support one another, spend unused starting credits on tighter maps, and add
// a mixture of damage types before upgrading. Do not change budgets or enemies.
function simulateMixed(level){
 const g=newGame(level),map=g.map;
 assert.equal(g.lives,10);assert.equal(g.wave,0);
 for(const cell of map.blocked){const[x,y]=cell.split(',').map(Number);assert(!canBuild(g,'cannon',x,y));assert(!map.cells.has(cell))}
 const pts=Array.from({length:Math.ceil(map.length*8)},(_,i)=>pointAt(i/8,map));
 const within=(p,t,r)=>Math.hypot(p.x-t.x-.5,p.y-t.y-.5)<=r;
 function place(type){
   let best=-1,cell=null;
   for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(canBuild(g,type,x,y)){
     let score=0;
     for(const e of pts){
       if(!within(e,{x,y},stats(type).range))continue;
       const frost=g.towers.some(t=>t.type==='frost'&&within(e,t,stats(t.type,t.level).range));
       const damage=g.towers.some(t=>t.type!=='frost'&&within(e,t,stats(t.type,t.level).range));
       score+=type==='frost'?(frost?.13:1)*(damage?1.4:1):frost?1.4:1;
     }
     if(g.towers.some(t=>t.type===type&&Math.hypot(x-t.x,y-t.y)<2))score*=.6;
     if(score>best){best=score;cell=[x,y]}
   }
   return cell?build(g,type,...cell):null;
 }
 for(const type of ['cannon','volley','frost'])assert(place(type));
 const order=['mortar','frost','volley','piercer','rapid','cannon'];let i=0;
 for(let w=1;w<=MAX_WAVE;w++){
   const target=Math.min(16,5+(w-1)*1.5);
   while(g.towers.length<target){if(!place(order[i%order.length]))break;i++}
   for(const t of [...g.towers].sort((a,b)=>a.level-b.level))if(t.level<MAX_LEVEL&&g.money>=upgradeCost(t)+35)upgrade(g,t);
   assert(startWave(g));let n=0;while(g.phase==='running'&&n++<24000)tick(g,1/60);
   if(g.phase==='lost'||g.phase==='won')break;
 }
 return g;
}
// The previously dominant single-mortar strategy: give the mortar the widest
// route coverage, surround it with frost covering fresh sections of that range,
// prioritize mortar upgrades, then either build or upgrade frost first.
function simulateSoloMortar(level,upgradeFrostFirst=false){
 const g=newGame(level),map=g.map,pts=Array.from({length:Math.ceil(map.length*10)},(_,i)=>pointAt(i/10,map));
 const within=(p,x,y,r)=>Math.hypot(p.x-x-.5,p.y-y-.5)<=r;
 function place(type,m){
   let best=-1,cell=null;
   for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(canBuild(g,type,x,y)){
     const score=pts.filter(p=>within(p,x,y,TYPES[type].range)&&(!m||within(p,m.x,m.y,stats('mortar',m.level).range))&&!g.towers.some(t=>t.type==='frost'&&within(p,t.x,t.y,stats('frost',t.level).range))).length;
     if(score>best){best=score;cell=[x,y]}
   }
   return best>0&&cell?build(g,type,...cell):null;
 }
 const m=place('mortar');assert(m);
 for(let w=1;w<=MAX_WAVE;w++){
   if(w>1&&m.level<MAX_LEVEL&&g.money>=upgradeCost(m))upgrade(g,m);
   const frost=g.towers.filter(t=>t.type==='frost');
   const improveFrost=()=>{for(const t of frost)if(t.level<MAX_LEVEL&&g.money>=upgradeCost(t))upgrade(g,t)};
   if(upgradeFrostFirst&&w>1)improveFrost();
   while(g.money>=TYPES.frost.cost&&place('frost',m)){}
   if(!upgradeFrostFirst&&w>1)improveFrost();
   assert(startWave(g));let n=0;while(g.phase==='running'&&n++<24000)tick(g,1/60);
   if(g.phase==='lost'||g.phase==='won')break;
 }
 return g;
}
assert.deepEqual(Array.from({length:MAX_LEVEL},(_,i)=>stats('mortar',i+1).damage),[70,91,118,154,200]);
near(stats('mortar',5).blast,1.23);near(stats('mortar',5).interval,3.5*.97**4);
for(let level=1;level<=MAPS.length;level++){
 const g=simulateMixed(level);console.log('Map',level,g.map.name,g.phase,'wave',g.wave,'lives',g.lives);
 assert.equal(g.phase,'won');assert.equal(g.wave,10);assert.equal(startWave(g),false);
 for(const policy of [false,true]){
   const solo=simulateSoloMortar(level,policy);console.log('Single mortar',level,policy?'upgrade frost first':'place frost first',solo.phase,'wave',solo.wave);
   assert.equal(solo.phase,'lost','the concentrated single-mortar setup must not dominate');
 }
}
assert(simulateCannons(1).lives<=7,'Wave five should punish one-dimensional spending');
console.log('PASS: targeting, frost boundaries, wave damage, all five mixed-defense victories, and single-mortar exploit regressions.');
