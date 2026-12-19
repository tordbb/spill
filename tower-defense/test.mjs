import assert from 'node:assert/strict';
import {newGame,build,undoableTower,undoPlacement,upgrade,sell,canBuild,sellValue,upgradeCost,startWave,tick,MAX_WAVE,MAX_LEVEL,TYPES,stats,MAPS,pointAt,COLS,ROWS,ENEMIES,enemyHealth} from './engine.mjs';
let g=newGame();assert.equal(g.lives,10);assert.equal(build(g,'cannon',0,1),null);let t=build(g,'cannon',4,3);assert(t);assert.equal(g.money,165);assert.equal(build(g,'rapid',4,3),null);let c=upgradeCost(t);assert(upgrade(g,t));assert.equal(t.level,2);assert.equal(g.money,165-c);let v=sellValue(t);assert(sell(g,t));assert.equal(g.money,165-c+v);
// Undo refunds only the newest untouched placement, and never exposes its predecessor.
g=newGame();let t1=build(g,'cannon',4,0),t2=build(g,'volley',5,0);assert.equal(undoableTower(g),t2);assert.equal(undoPlacement(g),t2);assert.equal(g.money,165);assert.deepEqual(g.towers,[t1]);assert.equal(undoPlacement(g),null);assert.equal(g.money,165);
t2=build(g,'cannon',5,0);assert(undoableTower(g));assert(upgrade(g,t2));assert.equal(undoPlacement(g),null);
g=newGame();const fast=build(g,'rapid',1,0);const normal=()=>({id:g.nextId++,type:'normal',hp:10000,maxHp:10000,progress:2,x:1.5,y:1.5,slow:0,slowTime:0,armor:0,speed:0,reward:7,radius:.32});g.enemies=[normal()];g.phase='running';g.queue=[{type:'normal',gap:99}];g.spawnClock=99;tick(g,1/60);assert.equal(undoPlacement(g),null);assert.equal(g.effects.length,1);assert(g.effects[0].ttl>.25);const shot=g.effects[0];for(let i=0;i<16;i++)tick(g,1/60);assert.equal(g.effects.filter(e=>e.towerId===fast.id).length,1);assert.notEqual(g.effects[0],shot);
g=newGame();const frost=build(g,'frost',1,0);g.enemies=[normal()];g.phase='running';g.queue=[{type:'normal',gap:99}];g.spawnClock=99;tick(g,1/60);assert(g.enemies[0].slow>0);assert.equal(g.effects.length,0);
g=newGame();const mortar=build(g,'mortar',1,0);g.enemies=[normal()];g.phase='running';g.queue=[{type:'normal',gap:99}];g.spawnClock=99;tick(g,1/60);assert(g.effects.some(e=>e.kind==='blast'&&e.ttl>2));const firstEffects=[...g.effects];mortar.cooldown=0;tick(g,1/60);assert.equal(g.effects.length,2);assert(g.effects.every(e=>!firstEffects.includes(e)));
assert.equal(enemyHealth('normal',5),223);assert(enemyHealth('armor',5)>500);assert(enemyHealth('normal',15)>enemyHealth('normal',5));
g=newGame();startWave(g);for(let i=0; i<6000&&g.phase==='running';i++)tick(g,1/60);assert.equal(g.phase,'lost');assert.equal(g.lives,0);assert.equal(g.leaks,10);
// Prove that every distinct route (including maps with missing tiles) is winnable.
assert.equal(MAX_WAVE,10);
assert.equal(new Set(MAPS.map(m=>JSON.stringify(m.path))).size,MAPS.length);
assert(MAPS.some(m=>m.blocked.size>=20));
function simulate(level,onlyCannons=false){
 const g=newGame(level),map=g.map;
 assert.equal(g.lives,10);assert.equal(g.wave,0);
 for(const cell of map.blocked){const[x,y]=cell.split(',').map(Number);assert(!canBuild(g,'cannon',x,y));assert(!map.cells.has(cell))}
 const pts=Array.from({length:Math.ceil(map.length*10)},(_,i)=>pointAt(i/10,map));
 function coverage(type,x,y){return pts.filter(e=>Math.hypot(e.x-x-.5,e.y-y-.5)<=TYPES[type].range).length}
 function place(type){let best=-1,cell=null;for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(canBuild(g,type,x,y)){let score=coverage(type,x,y);if(g.towers.some(t=>t.type===type&&Math.hypot(x-t.x,y-t.y)<2))score*=.6;if(score>best){cell=[x,y];best=score}}return cell?build(g,type,...cell):null}
 for(const type of onlyCannons?['cannon','cannon','cannon']:['volley','cannon','frost'])assert(place(type));
 const order=['mortar','piercer','rapid','volley','frost','cannon'];
 for(let w=1;w<=(onlyCannons?5:MAX_WAVE);w++){
   if(w>1){while(g.towers.length<Math.min(3+w,14)){const type=onlyCannons?'cannon':order[(g.towers.length-3)%order.length];if(!place(type))break}for(const t of [...g.towers].sort((a,b)=>a.level-b.level))if(t.level<MAX_LEVEL&&g.money>upgradeCost(t)+35)upgrade(g,t)}
   assert(startWave(g));let n=0;while(g.phase==='running'&&n++<24000)tick(g,1/60);
   if(g.phase==='lost'||g.phase==='won')break;
 }
 return g;
}
for(let level=1;level<=MAPS.length;level++){const g=simulate(level);console.log('Map',level,g.map.name,g.phase,'wave',g.wave,'lives',g.lives);assert.equal(g.phase,'won');assert.equal(g.wave,10);assert.equal(startWave(g),false)}
assert(simulate(1,true).lives<=7,'Wave five should punish one-dimensional spending');
console.log('PASS: placement, undo, shot replacement, frost, all five maps and ten-wave victory.');
