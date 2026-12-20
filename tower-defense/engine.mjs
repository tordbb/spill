export const COLS=9, ROWS=12, MAX_WAVE=10, MAX_LEVEL=5;
const key=(x,y)=>x+','+y;
function borderPoint([x,y]){if(x===0)return[-.6,y+.5];if(x===COLS-1)return[COLS+.6,y+.5];if(y===0)return[x+.5,-.6];if(y===ROWS-1)return[x+.5,ROWS+.6];throw new Error('Route endpoints must touch the edge')}
function makeMap(name,path,holes,startMoney,healthScale=1){
 const entry=borderPoint(path[0]),exit=borderPoint(path.at(-1)),pts=[entry,...path.map(([x,y])=>[x+.5,y+.5]),exit],segments=[],cells=new Set(),blocked=new Set();let length=0;
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);segments.push({a,b,len,start:length});length+=len}
 for(let i=1;i<path.length;i++){const [ax,ay]=path[i-1],[bx,by]=path[i];if(ax!==bx&&ay!==by)throw new Error('Only orthogonal route sections');for(let y=Math.min(ay,by);y<=Math.max(ay,by);y++)for(let x=Math.min(ax,bx);x<=Math.max(ax,bx);x++)cells.add(key(x,y))}
 for(const [x,y] of holes){if(cells.has(key(x,y)))throw new Error(name+' has a hole on the route at '+key(x,y));if(x<0||x>=COLS||y<0||y>=ROWS)throw new Error('Hole outside map');blocked.add(key(x,y))}
 return {name,path,entry,exit,segments,cells,blocked,length,startMoney,healthScale};
}
export const MAPS=[
 makeMap('The Serpentine',[[0,1],[7,1],[7,4],[1,4],[1,7],[7,7],[7,10],[0,10]],[],235),
 makeMap('River Bend',[[0,2],[7,2],[7,5],[2,5],[2,9],[8,9]],[[4,3],[5,3],[4,4],[5,4],[4,6],[5,6],[4,7],[5,7],[0,7],[1,11]],350,.89),
 makeMap('Switchback',[[3,0],[3,3],[7,3],[7,6],[2,6],[2,9],[5,9],[5,11]],[[0,1],[0,2],[1,1],[1,2],[4,4],[5,4],[4,5],[5,5],[6,7],[7,7],[6,8],[7,8],[0,10],[8,10]],330),
 makeMap('Islands',[[0,1],[4,1],[4,4],[8,4],[8,7],[3,7],[3,10],[0,10]],[[1,0],[2,0],[6,0],[7,0],[1,2],[2,2],[5,2],[6,2],[1,3],[2,3],[6,5],[7,5],[5,6],[6,6],[4,8],[5,8],[6,8],[4,9],[5,9],[8,10],[7,11]],390),
 makeMap('The Fortress',[[8,1],[2,1],[2,4],[6,4],[6,7],[1,7],[1,10],[8,10]],[[0,0],[1,0],[5,0],[6,0],[7,0],[3,2],[4,2],[5,2],[3,3],[4,3],[5,3],[0,5],[1,5],[3,5],[4,5],[5,5],[3,6],[4,6],[5,6],[3,8],[4,8],[5,8],[3,9],[4,9],[5,9],[7,11]],500,.85)
];
export const TYPES={
 volley:{name:'Volley',symbol:'⚡',color:'#f4c95d',cost:75,range:2.35,damage:9,interval:1,target:'All',desc:'Weak shot at every enemy in range, once per second.'},
 cannon:{name:'Cannon',symbol:'🪨',color:'#78b7ff',cost:70,range:2.65,damage:33,interval:1,target:'First',desc:'Medium shot at the enemy closest to the goal, once per second.'},
 frost:{name:'Frost',symbol:'❄️',color:'#66e2e0',cost:85,range:2.0,damage:0,interval:0,slow:.47,target:'Zone',desc:'Continuously slows enemies inside its cyan zone by 47% at level 1. No damage; only the strongest frost applies.'},
 mortar:{name:'Mortar',symbol:'💣',color:'#fa9064',cost:130,range:4.6,damage:70,interval:3.5,blast:.95,target:'Behind first',desc:'Long-range shell lands just behind the leading enemy in range to hit it and following enemies.'},
 rapid:{name:'Rapid',symbol:'🔥',color:'#a6db81',cost:100,range:1.9,damage:14,interval:.25,target:'First',desc:'Four shots per second at the enemy furthest along the route in range.'},
 piercer:{name:'Piercer',symbol:'☄️',color:'#c6a0fc',cost:115,range:3.4,damage:63,interval:1.65,target:'First',desc:'High-powered shot at the enemy furthest along the route in range. Ignores armor.'}
};
export const ENEMIES={
 normal:{name:'Regular',symbol:'●',color:'#f0d5a0',speed:1.35,hp:44,reward:7,armor:0},
 swarm:{name:'Swarm',symbol:'◆',color:'#ffb06b',speed:1.65,hp:26,reward:4,armor:0},
 runner:{name:'Runner',symbol:'➤',color:'#a2f089',speed:2.35,hp:33,reward:7,armor:0},
 armor:{name:'Armored',symbol:'■',color:'#adb9d2',speed:.92,hp:105,reward:14,armor:.48},
 boss:{name:'Boss',symbol:'⬢',color:'#ff7979',speed:.67,hp:540,reward:70,armor:.18}
};
const wavePlan=[
 [['normal',10,.80]], [['normal',15,.72]], [['swarm',26,.34]], [['runner',19,.57]],
 [['normal',12,.64],['armor',7,.92]], [['swarm',32,.29],['runner',12,.60]],
 [['armor',14,.80],['normal',15,.57]], [['runner',28,.45]], [['swarm',42,.26],['armor',12,.62]],
 [['normal',20,.52],['boss',1,1.0]]
];
export function waveInfo(w,level=1){const plan=wavePlan[w-1]||[];return plan.map(([type,count,gap])=>({type,count,gap}))}
export function pointAt(p,map=MAPS[0]){const {segments,entry}=map;if(p<=0)return{x:entry[0],y:entry[1]};const seg=segments.find(s=>p<=s.start+s.len)||segments.at(-1),t=Math.min(1,(p-seg.start)/seg.len);return{x:seg.a[0]+(seg.b[0]-seg.a[0])*t,y:seg.a[1]+(seg.b[1]-seg.a[1])*t}}
export function stats(type,level=1){const b=TYPES[type],l=level-1,mortar=type==='mortar';return{...b, range:b.range+l*.17,damage:Math.round(b.damage*Math.pow(mortar?1.30:1.45,l)),interval:b.interval*Math.pow(mortar ? .97 : .94,l),slow:b.slow?Math.min(.77,b.slow+l*.075):0,blast:b.blast?b.blast+l*(mortar ? .07 : .12):0}}
export function upgradeCost(t){return Math.round(TYPES[t.type].cost*(.8+.48*t.level)/5)*5}
export function sellValue(t){return Math.floor(t.spent*.7)}
export function newGame(level=1){const map=MAPS[level-1];if(!map)throw new RangeError("Unknown map");return{level,map,money:map.startMoney,lives:10,wave:0,phase:'ready',towers:[],enemies:[],effects:[],queue:[],spawnClock:0,kills:0,leaks:0,time:0,nextId:1,lastBonus:0,undoPlacementId:null,wavePotentialDistance:0,frostBands:null}}
export function canBuild(g,type,x,y){return !!TYPES[type]&&['ready','running'].includes(g.phase)&&Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<COLS&&y>=0&&y<ROWS&&!g.map.cells.has(key(x,y))&&!g.map.blocked.has(key(x,y))&&!g.towers.some(t=>t.x===x&&t.y===y)&&g.money>=TYPES[type].cost}
export function build(g,type,x,y){if(!canBuild(g,type,x,y))return null;const cost=TYPES[type].cost,t={id:g.nextId++,type,x,y,level:1,spent:cost,cooldown:0,kills:0,damageDone:0,waveDamage:0,waveSlowDistance:0,lastWave:null};g.money-=cost;g.towers.push(t);if(type==='frost')g.frostBands=null;g.undoPlacementId=t.id;return t}
export function undoableTower(g){return ['ready','running'].includes(g.phase)?g.towers.find(t=>t.id===g.undoPlacementId)||null:null}
export function undoPlacement(g){const t=undoableTower(g);if(!t)return null;g.money+=t.spent;g.towers.splice(g.towers.indexOf(t),1);if(t.type==='frost')g.frostBands=null;g.effects=g.effects.filter(e=>e.towerId!==t.id);g.undoPlacementId=null;return t}
export function upgrade(g,t){if(!t||!g.towers.includes(t)||t.level>=MAX_LEVEL||g.money<upgradeCost(t)||!['ready','running'].includes(g.phase))return false;const cost=upgradeCost(t);g.money-=cost;t.spent+=cost;t.level++;if(t.type==='frost')g.frostBands=null;if(g.undoPlacementId===t.id)g.undoPlacementId=null;return true}
export function sell(g,t){if(!g.towers.includes(t)||!['ready','running'].includes(g.phase))return false;g.money+=sellValue(t);g.towers.splice(g.towers.indexOf(t),1);if(t.type==='frost')g.frostBands=null;g.effects=g.effects.filter(e=>e.towerId!==t.id);if(g.undoPlacementId===t.id)g.undoPlacementId=null;return true}
export function startWave(g){if(g.phase!=='ready'||g.wave>=MAX_WAVE)return false;g.wave++;g.phase='running';g.queue=waveInfo(g.wave,g.level).flatMap(({type,count,gap})=>Array.from({length:count},()=>({type,gap})));g.spawnClock=.15;g.lastBonus=0;g.wavePotentialDistance=0;for(const t of g.towers){t.waveDamage=0;t.waveSlowDistance=0}return true}
function spawn(g,type){const b=ENEMIES[type];const hp=enemyHealth(type,g.wave,g.level);const p=pointAt(0,g.map);g.enemies.push({id:g.nextId++,type,hp,maxHp:hp,progress:0,x:p.x,y:p.y,slow:0,armor:b.armor,speed:b.speed*(1+Math.min(g.wave-1,14)*.022),reward:b.reward+Math.floor((g.wave-1)/4),radius:.32})}
const dist=(x,y,e)=>Math.hypot(e.x-x,e.y-y);
const first=targets=>targets.reduce((a,b)=>a.progress>=b.progress?a:b);
// Aim 90% of a blast radius back along the route, not towards the tower.
// Clamp to the route's start or the closest legal impact point within firing range.
function mortarAim(map,t,s,lead){
 const preferred=Math.max(0,lead.progress-.9*s.blast),x=t.x+.5,y=t.y+.5;
 const aim=pointAt(preferred,map);
 if(dist(x,y,aim)<=s.range)return aim;
 for(const {start,end} of pathCircleIntervals(map,x,y,s.range)){
   const p=Math.max(start,preferred);
   if(p<=end&&p<=lead.progress)return pointAt(p,map);
 }
 return pointAt(lead.progress,map);
}
function strike(g,t,e,damage,ignoreArmor=false){if(e.hp<=0)return;const amount=Math.max(1,Math.round(damage*(ignoreArmor?1:1-e.armor)));const dealt=Math.min(e.hp,amount);t.damageDone+=dealt;t.waveDamage+=dealt;e.hp-=amount;if(e.hp<=0){g.money+=e.reward;g.kills++;t.kills++}}
function visual(g,t,s,kind,data){const duration=kind==='blast'?Math.max(1.1,s.interval*.86):Math.min(1.7,Math.max(.45,s.interval*.86));g.effects.push({kind,towerId:t.id,...data,ttl:duration,max:duration})}
function fire(g,t,s,targets){if(g.undoPlacementId===t.id)g.undoPlacementId=null;g.effects=g.effects.filter(e=>e.towerId!==t.id);const x=t.x+.5,y=t.y+.5,shot=(e,ignore=false)=>{strike(g,t,e,s.damage,ignore);visual(g,t,s,'shot',{x,y,x2:e.x,y2:e.y,color:s.color})};
 switch(t.type){
 case 'volley':targets.forEach(e=>shot(e));break;
 case 'cannon':case 'rapid':shot(first(targets));break;
 case 'mortar':{
   const aim=mortarAim(g.map,t,s,first(targets));
   g.enemies.filter(e=>e.hp>0&&dist(aim.x,aim.y,e)<=s.blast+1e-9).forEach(e=>strike(g,t,e,s.damage));
   visual(g,t,s,'shot',{x,y,x2:aim.x,y2:aim.y,color:s.color});
   visual(g,t,s,'blast',{x:aim.x,y:aim.y,range:s.blast,color:s.color});break;
 }
 case 'piercer':shot(first(targets),true);break;
 }
}
// Intersect each static frost circle with the route, then partition the path into
// bands of constant slowdown. Geometry is cached until a frost tower changes.
function pathCircleIntervals(map,x,y,range){
 const intervals=[];
 for(const seg of map.segments){
   const ux=(seg.b[0]-seg.a[0])/seg.len,uy=(seg.b[1]-seg.a[1])/seg.len;
   const dx=x-seg.a[0],dy=y-seg.a[1],projection=dx*ux+dy*uy;
   const perpendicular2=Math.max(0,dx*dx+dy*dy-projection*projection);
   if(perpendicular2>=range*range)continue;
   const half=Math.sqrt(range*range-perpendicular2),start=seg.start+Math.max(0,projection-half),end=seg.start+Math.min(seg.len,projection+half);
   if(end-start>1e-9)intervals.push({start,end});
 }
 return intervals;
}
function frostBands(g){
 if(g.frostBands)return g.frostBands;
 const intervals=g.towers.filter(t=>t.type==='frost').flatMap(t=>{const {range,slow}=stats(t.type,t.level);return pathCircleIntervals(g.map,t.x+.5,t.y+.5,range).map(i=>({...i,slow,tower:t}))});
 const edges=[0,...intervals.flatMap(i=>[i.start,i.end]),g.map.length].sort((a,b)=>a-b).filter((p,i,a)=>i===0||p-a[i-1]>1e-9);
 const bands=[];
 for(let i=1;i<edges.length;i++){
   const start=edges[i-1],end=edges[i],mid=(start+end)/2;
   const inside=intervals.filter(p=>p.start<=mid&&mid<p.end);
   const slow=inside.reduce((max,p)=>Math.max(max,p.slow),0);
   // Ties share credit rather than counting the same prevented movement twice.
   const towers=[...new Set(inside.filter(p=>p.slow===slow).map(p=>p.tower))];
   bands.push({start,end,slow,towers});
 }
 return g.frostBands=bands;
}
function bandAt(bands,p){return bands.find(b=>p<b.end-1e-9)}
function moveEnemy(g,e,dt,bands){
 const eps=1e-9;
 // Consume the exact time to each boundary. No interval cooldown or lingering
 // status: even within a simulation tick, entering/exiting changes speed.
 let remaining=dt;
 while(remaining>eps&&e.progress<g.map.length-eps&&e.speed>0){
   const b=bandAt(bands,e.progress);if(!b)break;
   const velocity=e.speed*(1-b.slow),step=Math.min(remaining,(b.end-e.progress)/velocity);
   g.wavePotentialDistance+=e.speed*step;
   if(b.slow>0){
     const share=e.speed*step*b.slow/b.towers.length;
     for(const t of b.towers){t.waveSlowDistance+=share;if(g.undoPlacementId===t.id)g.undoPlacementId=null}
   }
   e.progress=Math.min(b.end,e.progress+velocity*step);remaining-=step;
 }
 if(e.progress>=g.map.length-eps)e.progress=g.map.length;
 Object.assign(e,pointAt(e.progress,g.map));e.slow=bandAt(bands,e.progress)?.slow||0;
}
function finishWave(g){
 for(const t of g.towers)t.lastWave={wave:g.wave,damage:t.waveDamage,slowPercent:g.wavePotentialDistance>0?100*t.waveSlowDistance/g.wavePotentialDistance:0};
 g.lastBonus=30+g.wave*5;g.money+=g.lastBonus;g.phase=g.wave===MAX_WAVE?'won':'ready';
}
export function tick(g,dt){g.effects.forEach(f=>f.ttl-=dt);g.effects=g.effects.filter(f=>f.ttl>0);if(g.phase!=='running')return;g.time+=dt;g.spawnClock-=dt;while(g.queue.length&&g.spawnClock<=0){const next=g.queue.shift();spawn(g,next.type);g.spawnClock+=next.gap}
 const bands=frostBands(g);for(const e of g.enemies)moveEnemy(g,e,dt,bands);
 for(const e of g.enemies)if(e.progress>=g.map.length){g.lives=Math.max(0,g.lives-1);g.leaks++;e.escaped=true}
 g.enemies=g.enemies.filter(e=>!e.escaped);if(!g.lives){g.phase='lost';return}
 for(const t of g.towers){if(t.type==='frost')continue;const s=stats(t.type,t.level);t.cooldown=Math.max(0,t.cooldown-dt);if(t.cooldown>1e-8)continue;const targets=g.enemies.filter(e=>e.hp>0&&dist(t.x+.5,t.y+.5,e)<=s.range);if(targets.length){fire(g,t,s,targets);t.cooldown=s.interval}}
 g.enemies=g.enemies.filter(e=>e.hp>0);
 if(!g.queue.length&&!g.enemies.length)finishWave(g)
}
export function enemyHealth(type,wave,level=1){return Math.round(ENEMIES[type].hp*MAPS[level-1].healthScale*Math.pow(1.50,Math.min(4,wave-1))*Math.pow(1.13,Math.max(0,wave-5)))}
