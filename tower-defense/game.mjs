import {COLS,ROWS,MAX_WAVE,MAX_LEVEL,MAPS,TYPES,ENEMIES,waveInfo,enemyHealth,stats,canBuild,build,undoableTower,undoPlacement,upgrade,upgradeCost,sellValue,sell,newGame,startWave,pointAt,tick} from './engine.mjs';
const $=id=>document.getElementById(id), canvas=$('board'), ctx=canvas.getContext('2d');
const towerKeys=Object.keys(TYPES);
const SAVE_KEY='spill.tenLives.progress.v1';
function readProgress(){try{const saved=JSON.parse(localStorage.getItem(SAVE_KEY)||'{}');const unlocked=Math.max(1,Math.min(MAPS.length,Math.floor(Number(saved.unlocked)||1)));return{unlocked,current:Math.max(1,Math.min(unlocked,Math.floor(Number(saved.current)||1)))}}catch{return{unlocked:1,current:1}}}
let progress=readProgress();
function saveProgress(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(progress))}catch{}}
let game=newGame(progress.current),speed=1,paused=false,chosen=null,selected=null,hover=null,msg='Build your defenses before sending the first wave.',dirty=true,last=performance.now(),acc=0,uiClock=0,ended=false,modalWasPaused=false;
let toastTimer=0,actionsSignature='',waveSignature='';
const fmt=n=>Number(n.toFixed(2)).toString();
$('towers').innerHTML=towerKeys.map((type,i)=>{const t=TYPES[type];return '<button type="button" class="tower-card affordable" style="--tower:'+t.color+'" data-type="'+type+'" title="'+t.name+' · '+t.cost+' credits · '+t.desc+'" aria-label="'+t.name+' tower, '+t.cost+' credits. '+t.desc+'" aria-pressed="false"><span class="tower-icon" aria-hidden="true">'+t.symbol+'</span><strong>'+t.cost+'</strong></button>'}).join('');
$('towerGuide').innerHTML=towerKeys.map(type=>{const t=TYPES[type];return '<div class="guide-line"><span class="guide-icon" aria-hidden="true">'+t.symbol+'</span><div><strong>'+t.name+' · '+t.cost+'</strong><small>'+t.desc+' Range '+fmt(t.range)+' tiles.</small></div></div>'}).join('');
function say(s,popup=false){msg=s;dirty=true;if(popup){clearTimeout(toastTimer);$('toast').textContent=s;$('toast').classList.remove('hidden');toastTimer=setTimeout(()=>$('toast').classList.add('hidden'),1900)}}
function choose(type){if(!['ready','running'].includes(game.phase))return;chosen=chosen===type?null:type;selected=null;hover=null;say(chosen?'Place '+TYPES[chosen].name+' on an empty tile.':'Select a tower.');refresh()}
function select(t){selected=t;chosen=null;hover=null;say(t?TYPES[t.type].name+' level '+t.level+' selected.':'Selection cleared.');refresh()}
$('towers').addEventListener('click',e=>{const button=e.target.closest('[data-type]');if(button)choose(button.dataset.type)});
function undoLast(){const t=undoPlacement(game);if(!t)return;if(selected===t)selected=null;hover=null;say(TYPES[t.type].name+' placement undone. +'+t.spent+' credits.');refresh()}
$('undo').onclick=undoLast;
$('start').onclick=()=>{if(startWave(game)){paused=false;ended=false;say('Wave '+game.wave+' underway.');refresh()}};
$('pause').onclick=()=>{if(game.phase==='running'){paused=!paused;say(paused?'Game paused.':'Wave '+game.wave+' resumed.');refresh()}};
$('speed').addEventListener('click',e=>{const b=e.target.closest('[data-speed]');if(!b)return;speed=+b.dataset.speed;updateSpeed();refresh()});
function updateSpeed(){document.querySelectorAll('[data-speed]').forEach(el=>{el.classList.toggle('active',+el.dataset.speed===speed);el.setAttribute('aria-pressed',String(+el.dataset.speed===speed))})}
function restart(level=game.level){game=newGame(level);progress.current=level;saveProgress();modalWasPaused=false;speed=1;paused=false;chosen=null;selected=null;hover=null;ended=false;acc=0;updateSpeed();$('end').classList.add('hidden');$('toast').classList.add('hidden');say('Build your defenses before sending the first wave.');refresh()}
$('restart').onclick=()=>{if(game.towers.length||game.wave>0){if(!confirm('Restart? Your current run will be lost.'))return}restart()};
$('playAgain').onclick=()=>restart(game.phase==='won'&&game.level<MAPS.length?game.level+1:game.level);
$('level').onclick=$('pickMap').onclick=()=>{renderMapList();openModal('mapModal')};
function renderMapList(){
 $('mapList').innerHTML=MAPS.map((map,i)=>{const level=i+1,locked=level>progress.unlocked,current=level===game.level,tiles=Array.from({length:COLS*ROWS},(_,n)=>{const k=(n%COLS)+','+Math.floor(n/COLS);return '<i class="'+(map.cells.has(k)?'path':map.blocked.has(k)?'hole':'')+'"></i>'}).join('');
 return '<button class="map-choice '+(current?'is-current':'')+'" data-map="'+level+'" '+(locked?'disabled':'')+' aria-label="Map '+level+': '+map.name+(locked?', locked':current?', current':'')+'"><span class="map-mini" aria-hidden="true">'+tiles+'</span><span><strong>'+level+'. '+map.name+'</strong><small>'+map.blocked.size+' missing tiles · '+map.startMoney+' credits</small></span><span class="state" aria-hidden="true">'+(locked?'🔒':current?'●':level<progress.unlocked?'✓':'▶')+'</span></button>'}).join('');
}
$('mapList').addEventListener('click',e=>{const b=e.target.closest('[data-map]');if(!b||b.disabled)return;const level=Number(b.dataset.map);if(level>progress.unlocked||level<1||level>MAPS.length)return;if(level===game.level){$('mapModal').close();return}if(['ready','running'].includes(game.phase)&&(game.towers.length||game.wave)&&!confirm('Leave this map? The current run will restart.'))return;restart(level);$('mapModal').close()});
$('closeMap').onclick=()=>$('mapModal').close();
function openModal(id){modalWasPaused=paused;if(game.phase==='running')paused=true;$(id).showModal();refresh()}
$('help').onclick=()=>openModal('helpModal');$('wave').onclick=()=>openModal('waveModal');
$('closeHelp').onclick=$('gotIt').onclick=()=>$('helpModal').close();
$('closeWave').onclick=()=>$('waveModal').close();
for(const id of ['helpModal','waveModal','mapModal'])$(id).addEventListener('close',()=>{paused=modalWasPaused;refresh()});
document.addEventListener('keydown',e=>{if($('helpModal').open||$('waveModal').open||$('mapModal').open||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key.toLowerCase()==='u'){undoLast();e.preventDefault()}else if(/^[1-6]$/.test(e.key)){choose(towerKeys[+e.key-1]);e.preventDefault()}else if(e.key==='Escape'){select(null)}else if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();if(game.phase==='running')$('pause').click();else if(game.phase==='ready')$('start').click()}});
function gridPoint(e){const r=canvas.getBoundingClientRect();return{x:Math.floor((e.clientX-r.left)*COLS/r.width),y:Math.floor((e.clientY-r.top)*ROWS/r.height)}}
canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')hover=gridPoint(e)});
canvas.addEventListener('pointerleave',()=>hover=null);
canvas.addEventListener('click',e=>{const{x,y}=gridPoint(e);if(!['ready','running'].includes(game.phase))return;const exist=game.towers.find(t=>t.x===x&&t.y===y);if(exist){select(exist);return}if(chosen){const type=chosen,t=build(game,type,x,y);if(t)say(TYPES[type].name+' built.');else if(game.map.blocked.has(x+','+y))say('Cannot build on missing tiles.',true);else if(game.map.cells.has(x+','+y))say('Cannot build on the path.',true);else if(game.money<TYPES[type].cost)say('Not enough credits.',true);else say('Choose an empty tile.',true);hover=null;refresh()}else select(null)});
canvas.addEventListener('contextmenu',e=>{e.preventDefault();select(null)});
$('towerActions').addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(!b||!selected)return;if(b.dataset.act==='upgrade'){if(upgrade(game,selected))say(TYPES[selected.type].name+' upgraded to level '+selected.level+'.')}else if(b.dataset.act==='sell'){const value=sellValue(selected);if(sell(game,selected)){selected=null;say('Tower sold for '+value+' credits.')}}refresh()});
function resizeCanvas(){const r=canvas.getBoundingClientRect();const dpr=Math.min(3,window.devicePixelRatio||1);const w=Math.max(COLS,Math.round(r.width*dpr)),h=Math.max(ROWS,Math.round(r.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}positionActions()}
function positionActions(){if(!selected||$('towerActions').classList.contains('hidden'))return;const actions=$('towerActions'),wrap=$('boardWrap'),w=canvas.clientWidth,h=canvas.clientHeight,tileW=w/COLS,tileH=h/ROWS,pw=actions.offsetWidth,ph=actions.offsetHeight,cx=(selected.x+.5)*tileW,cy=(selected.y+.5)*tileH;const x=Math.max(4,Math.min(w-pw-4,cx-pw/2));let y=cy-tileH*.5-ph-5;if(y<4)y=cy+tileH*.5+5;y=Math.max(4,Math.min(h-ph-4,y));actions.style.left=x+'px';actions.style.top=y+'px'}
if(typeof ResizeObserver!=='undefined')new ResizeObserver(resizeCanvas).observe($('boardWrap'));window.addEventListener('resize',resizeCanvas);
function updateActions(){
 const t=selected&&game.towers.includes(selected)&&['ready','running'].includes(game.phase)?selected:null;
 const actions=$('towerActions');
 if(!t){actions.classList.add('hidden');actionsSignature='';return}
 const max=t.level>=MAX_LEVEL,cost=upgradeCost(t),value=sellValue(t),result=t.lastWave;
 const sig=[t.id,t.level,game.money>=cost,result?.wave,result?.damage,result?.slowPercent].join(':');
 if(sig!==actionsSignature){
   actionsSignature=sig;
   const u=$('upgradeAction'),s=$('sellAction'),st=stats(t.type,t.level),nx=max?null:stats(t.type,t.level+1),frost=t.type==='frost';
   $('upgradePrice').textContent=max?'✓':cost;$('sellPrice').textContent='+'+value;
   u.disabled=max||game.money<cost;
   u.setAttribute('aria-label',max?'Maximum level reached':'Upgrade '+TYPES[t.type].name+' to level '+(t.level+1)+' for '+cost+' credits');
   u.title=max?'Maximum level reached':'Upgrade · '+(frost?'slow '+Math.round(st.slow*100)+'% → '+Math.round(nx.slow*100)+'%':'damage '+st.damage+' → '+nx.damage)+' · range '+fmt(st.range)+' → '+fmt(nx.range);
   s.title='Sell for '+value+' credits';s.setAttribute('aria-label','Sell '+TYPES[t.type].name+' for '+value+' credits');
   const panel=$('towerPerformance');panel.classList.toggle('hidden',!result);panel.classList.toggle('is-frost',frost);
   if(result){
     const number=frost?result.slowPercent.toFixed(1).replace(/\.0$/,''):result.damage.toLocaleString('en-US');
     $('performanceWave').textContent='🌊 '+result.wave;
     $('performanceValue').textContent=frost?'❄️ −'+number+'%':'💥 '+number;
     const description='Wave '+result.wave+': '+(frost?number+'% of all unrestricted enemy movement prevented by this frost tower':number+' actual damage points dealt');
     panel.title=description;panel.setAttribute('aria-label',description);
   }else{panel.removeAttribute('aria-label');panel.removeAttribute('title')}
 }
 actions.classList.remove('hidden');positionActions();
}
function setMetric(id,icon,value,label){const e=$(id);if(e.dataset.value!==String(value)){e.dataset.value=String(value);e.innerHTML='<span aria-hidden="true">'+icon+'</span><strong>'+value+'</strong>'}if(e.getAttribute('aria-label')!==label){e.setAttribute('aria-label',label);e.title=label}}
function updateWaveInfo(){if(!$('waveModal').open)return;const next=game.phase==='running'?game.wave:Math.min(game.wave+1,MAX_WAVE);const sig=[game.level,game.phase,game.wave,game.kills,game.leaks,game.enemies.length,game.queue.length].join(':');if(sig===waveSignature)return;waveSignature=sig;$('incomingTitle').textContent=(game.phase==='running'?'Current wave ':'Next wave ')+next+' / '+MAX_WAVE;$('incoming').innerHTML=waveInfo(next,game.level).map(({type,count})=>{const e=ENEMIES[type],remaining=game.phase==='running'?game.queue.filter(q=>q.type===type).length+game.enemies.filter(q=>q.type===type).length:count;return '<div class="enemy-line"><b class="enemy-icon" style="color:'+e.color+'">'+e.symbol+'</b><strong>'+e.name+'</strong><span class="enemy-meta">'+remaining+(game.phase==='running'?' / '+count:'')+' units · '+enemyHealth(type,next,game.level)+' HP'+(e.armor?' · '+Math.round(e.armor*100)+'% armor':'')+'</span></div>'}).join('');$('waveNote').textContent=game.phase==='running'?game.queue.length+' incoming · '+game.enemies.length+' on field':game.lastBonus?'Last wave cleared · +'+game.lastBonus+' credits':'Wave clear bonus: '+(30+next*5)+' credits';$('waveSummary').textContent=game.kills+' defeated · '+game.leaks+' escaped'}
function refresh(){dirty=false;
 setMetric('lives','♥',game.lives,game.lives+' of 10 lives');setMetric('money','🪙',game.money,game.money+' credits');setMetric('wave','🌊',game.wave+'<small>/'+MAX_WAVE+'</small>','Wave '+game.wave+' of '+MAX_WAVE+'; view wave information');setMetric('level','🗺️',game.level+'<small>/'+MAPS.length+'</small>','Map '+game.level+' of '+MAPS.length+': '+game.map.name+'; choose map');
 const start=$('start'),targetWave=Math.min(MAX_WAVE,game.phase==='ready'?game.wave+1:game.wave);
 start.disabled=game.phase!=='ready';start.classList.toggle('is-running',game.phase==='running');start.innerHTML='<span aria-hidden="true">'+(game.phase==='ready'?'▶':game.phase==='running'?'🌊':game.phase==='won'?'✓':'✕')+'</span> '+targetWave;start.setAttribute('aria-label',game.phase==='ready'?'Start wave '+targetWave:game.phase==='running'?'Wave '+game.wave+' running':game.phase==='won'?'Victory':'Game over');start.title=start.getAttribute('aria-label');
 const undo=$('undo'),lastPlacement=undoableTower(game);undo.disabled=!lastPlacement;undo.title=lastPlacement?'Undo '+TYPES[lastPlacement.type].name+' placement · refund '+lastPlacement.spent:'Undo last placement';undo.setAttribute('aria-label',undo.title);
 const pause=$('pause');pause.disabled=game.phase!=='running';pause.textContent=paused?'▶':'Ⅱ';pause.title=paused?'Resume':'Pause';pause.setAttribute('aria-label',paused?'Resume game':'Pause game');
 if($('message').textContent!==msg)$('message').textContent=msg;
 for(const b of document.querySelectorAll('[data-type]')){b.classList.toggle('chosen',b.dataset.type===chosen);b.classList.toggle('affordable',game.money>=TYPES[b.dataset.type].cost);b.disabled=!['ready','running'].includes(game.phase);b.setAttribute('aria-pressed',String(b.dataset.type===chosen))}
 updateActions();updateWaveInfo();
 if((game.phase==='won'||game.phase==='lost')&&!ended){ended=true;const won=game.phase==='won',next=won&&game.level<MAPS.length;if(next){progress.unlocked=Math.max(progress.unlocked,game.level+1);saveProgress()}$('endTag').textContent=won?'MAP COMPLETE':'GAME OVER';$('endTitle').textContent=won?'Defense held!':'The goal fell.';$('endText').textContent=(won?'You survived all 10 waves with '+game.lives+' lives remaining.':'You reached wave '+game.wave+' of '+MAX_WAVE+'.')+' '+game.kills+' enemies defeated.'+(next?' Next map unlocked: '+MAPS[game.level].name+'.':won?' Final map completed!':'');$('playAgain').textContent=next?'Next map ▶':won?'Replay map':'Try again';$('end').classList.remove('hidden')}

}
function circle(x,y,r,fill,stroke,width=.025){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function txt(t,x,y,size,color,weight=700,align='center'){ctx.font=weight+' '+size+'px system-ui, sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(t,x,y)}
function range(x,y,r,color,alpha=.18){ctx.save();ctx.globalAlpha=alpha;circle(x,y,r,color);ctx.globalAlpha=.95;ctx.setLineDash([.15,.10]);circle(x,y,r,null,color,.045);ctx.restore()}
function emoji(t,x,y,size){const m=ctx.getTransform();ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.font=(size*m.a)+'px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffffff';ctx.fillText(t,x*m.a+m.e,y*m.d+m.f);ctx.restore()}
function drawTower(t,ghost=false){const b=TYPES[t.type],x=t.x+.5,y=t.y+.5;ctx.save();ctx.globalAlpha=ghost?.68:1;const w=.84;ctx.fillStyle='#142125';ctx.strokeStyle=b.color;ctx.lineWidth=.045;ctx.beginPath();ctx.roundRect(x-w/2,y-w/2,w,w,.13);ctx.fill();ctx.stroke();circle(x,y-.035,.30,b.color+'25');emoji(b.symbol,x,y-.035,.53);for(let i=0;i<t.level;i++){const spread=.12;circle(x+(i-(t.level-1)/2)*spread,y+.35,.049,b.color)}ctx.restore()}
function drawEnemy(e){
 const b=ENEMIES[e.type],health=Math.max(0,Math.min(1,e.hp/e.maxHp)),r=e.radius*(.30+.70*health);
 ctx.save();ctx.translate(e.x,e.y);ctx.lineWidth=e.slow>0?.052:.035;ctx.strokeStyle=e.slow>0?'#83ffff':'#162322';ctx.fillStyle=b.color;ctx.lineJoin='round';
 ctx.beginPath();
 if(e.type==='runner'){
   const ahead=pointAt(e.progress+.04,game.map),direction=Math.atan2(ahead.y-e.y,ahead.x-e.x);ctx.rotate(direction);
   // Bullet: all units have the same maximum diameter; shape and color distinguish type.
   ctx.moveTo(-r,-r*.54);ctx.lineTo(r*.16,-r*.54);ctx.quadraticCurveTo(r*.7,-r*.54,r,0);ctx.quadraticCurveTo(r*.7,r*.54,r*.16,r*.54);ctx.lineTo(-r,r*.54);ctx.closePath();
 }else if(e.type==='swarm'){ctx.moveTo(0,-r);ctx.lineTo(r,0);ctx.lineTo(0,r);ctx.lineTo(-r,0);ctx.closePath()}
 else if(e.type==='armor'){ctx.rect(-r,-r,r*2,r*2)}
 else if(e.type==='boss'){for(let i=0;i<6;i++){const a=i*Math.PI/3;const px=Math.cos(a)*r,py=Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath()}
 else ctx.arc(0,0,r,0,Math.PI*2);
 ctx.fill();ctx.stroke();ctx.restore();
}
function frostAura(t){const r=stats(t.type,t.level).range,selectedFrost=t===selected;ctx.save();ctx.globalAlpha=selectedFrost?.16:.085;circle(t.x+.5,t.y+.5,r,'#66e2e0');ctx.globalAlpha=selectedFrost?.95:.65;circle(t.x+.5,t.y+.5,r,null,'#66e2e0',selectedFrost?.052:.032);ctx.restore()}
function draw(){const {path:PATH,entry:ENTRY,exit:EXIT,cells:pathCells,blocked}=game.map;ctx.setTransform(canvas.width/COLS,0,0,canvas.height/ROWS,0,0);ctx.clearRect(0,0,COLS,ROWS);ctx.fillStyle='#253e33';ctx.fillRect(0,0,COLS,ROWS);
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){if((x+y)%2===0){ctx.fillStyle='#2b493b';ctx.fillRect(x,y,1,1)}if(pathCells.has(x+','+y)){ctx.fillStyle='#66736a';ctx.fillRect(x,y,1,1)}}
 ctx.strokeStyle='#395246';ctx.lineWidth=.013;for(let x=0;x<=COLS;x++){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,ROWS);ctx.stroke()}for(let y=0;y<=ROWS;y++){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(COLS,y);ctx.stroke()}
 for(const cell of blocked){const [x,y]=cell.split(',').map(Number);ctx.fillStyle='#132939';ctx.fillRect(x,y,1,1);ctx.strokeStyle='#23475a';ctx.lineWidth=.025;ctx.beginPath();ctx.moveTo(x+.10,y+.43);ctx.lineTo(x+.48,y+.36);ctx.lineTo(x+.88,y+.43);ctx.moveTo(x+.18,y+.69);ctx.lineTo(x+.55,y+.62);ctx.lineTo(x+.90,y+.69);ctx.stroke()}
 ctx.lineWidth=.025;ctx.strokeStyle='#c2cabd';ctx.globalAlpha=.62;ctx.setLineDash([.2,.2]);ctx.beginPath();ctx.moveTo(...ENTRY);for(const [x,y] of PATH)ctx.lineTo(x+.5,y+.5);ctx.lineTo(...EXIT);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
 // Direction chevrons are drawn on each straight section of the route.
 for(let i=1;i<PATH.length;i++){const [ax,ay]=PATH[i-1],[bx,by]=PATH[i],dx=Math.sign(bx-ax),dy=Math.sign(by-ay),mx=(ax+bx)/2+.5,my=(ay+by)/2+.5;ctx.save();ctx.translate(mx,my);ctx.rotate(Math.atan2(dy,dx));ctx.strokeStyle='#dce2d2a6';ctx.lineWidth=.07;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(-.12,-.18);ctx.lineTo(.10,0);ctx.lineTo(-.12,.18);ctx.stroke();ctx.restore()}
 const [sx,sy]=PATH[0],[gx,gy]=PATH.at(-1);function markEdge(x,y,color){ctx.fillStyle=color;if(x===0)ctx.fillRect(0,y,.13,1);else if(x===COLS-1)ctx.fillRect(COLS-.13,y,.13,1);else if(y===0)ctx.fillRect(x,0,1,.13);else if(y===ROWS-1)ctx.fillRect(x,ROWS-.13,1,.13)}markEdge(sx,sy,'#c9eaa1');markEdge(gx,gy,'#ff8585');emoji('▶️',sx+.5,sy+.5,.37);emoji('🏁',gx+.5,gy+.5,.40);
 for(const t of game.towers)if(t.type==='frost')frostAura(t);
 if(selected&&selected.type!=='frost'&&game.towers.includes(selected)){const t=selected;range(t.x+.5,t.y+.5,stats(t.type,t.level).range,TYPES[t.type].color)}
 const h=hover;if(h&&h.x>=0&&h.x<COLS&&h.y>=0&&h.y<ROWS){const occupied=game.towers.find(t=>t.x===h.x&&t.y===h.y);
 if(chosen&&!occupied){const ok=canBuild(game,chosen,h.x,h.y),color=ok?TYPES[chosen].color:'#ff7a7a';range(h.x+.5,h.y+.5,TYPES[chosen].range,color,.09);ctx.fillStyle=color+'35';ctx.fillRect(h.x,h.y,1,1);ctx.strokeStyle=color;ctx.lineWidth=.04;ctx.strokeRect(h.x+.035,h.y+.035,.93,.93);if(ok)drawTower({type:chosen,x:h.x,y:h.y,level:1},true)}else if(occupied&&occupied.type!=='frost'&&!selected)range(occupied.x+.5,occupied.y+.5,stats(occupied.type,occupied.level).range,TYPES[occupied.type].color,.08)}
 for(const t of game.towers){drawTower(t);if(t===selected){ctx.strokeStyle='#f3f9f6';ctx.lineWidth=.032;ctx.strokeRect(t.x+.045,t.y+.045,.91,.91)}}
 // The most recent shot per tower stays visible; a new volley replaces the old one.
 for(const f of game.effects){const a=Math.max(0,Math.min(1,f.ttl/f.max*2.2));ctx.save();ctx.globalAlpha=a*.88;if(f.kind==='shot'){ctx.strokeStyle=f.color;ctx.lineWidth=.065;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x2,f.y2);ctx.stroke();ctx.globalAlpha=a*.92;circle(f.x2,f.y2,.088,f.color)}else if(f.kind==='blast'){ctx.globalAlpha=a*.23;circle(f.x,f.y,f.range,f.color);ctx.globalAlpha=a*.88;circle(f.x,f.y,f.range,null,f.color,.060);ctx.globalAlpha=a*.65;circle(f.x,f.y,.12,f.color)}ctx.restore()}
 for(const e of game.enemies)drawEnemy(e);
 if(paused&&game.phase==='running'){ctx.save();ctx.fillStyle='#111d20d9';ctx.beginPath();ctx.roundRect(COLS/2-.36,.10,.72,.62,.12);ctx.fill();txt('Ⅱ',COLS/2,.41,.36,'#eaf1f3',800);ctx.restore()}
}
function frame(now){const real=Math.min(.15,(now-last)/1000);last=now;if(!paused){acc+=real*speed;while(acc>=1/60){const prev=game.phase;tick(game,1/60);acc-=1/60;if(prev==='running'&&game.phase==='ready'){say('Wave '+game.wave+' cleared. +'+game.lastBonus+' credits.');break}if(prev==='running'&&(game.phase==='lost'||game.phase==='won'))dirty=true}}uiClock+=real;if(dirty||uiClock>.18){refresh();uiClock=0}draw();requestAnimationFrame(frame)}
resizeCanvas();refresh();requestAnimationFrame(frame);
