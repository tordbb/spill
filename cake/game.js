import {CakeGame, COLS, ROWS, COLORS} from './engine.mjs';

(() => {
  'use strict';
  const CELL=30;
  const STORAGE_KEY='spill-kakefall-best-v1';
  const boardCanvas = document.getElementById('board');
  const ctx = boardCanvas.getContext('2d');
  const nextCanvas = document.getElementById('next');
  const nextCtx = nextCanvas.getContext('2d');
  const holdCanvas = document.getElementById('hold');
  const holdCtx = holdCanvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const levelEl = document.getElementById('level');
  const linesEl = document.getElementById('lines');
  const statusEl = document.getElementById('status');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayText = document.getElementById('overlay-text');
  const overlayButton = document.getElementById('overlay-button');
  const pauseButton = document.getElementById('pause');


  const game=new CakeGame();
  let best=0;
  try{best=Number(localStorage.getItem(STORAGE_KEY))||0;}catch{}
  let running=true,lastTime=performance.now(),messageTimer=0,pointerStart=null;

  function updateStats(){
    if(game.score>best){
      best=game.score;
      try{localStorage.setItem(STORAGE_KEY,String(best));}catch{}
    }
    scoreEl.textContent=game.score.toLocaleString('nb-NO');
    bestEl.textContent=best.toLocaleString('nb-NO');
    levelEl.textContent=game.level;
    linesEl.textContent=game.lines;
    document.getElementById('hold-btn').disabled=!game.canHold||!running||game.gameOver;
    for(const id of ['left','right','rotate','drop'])document.getElementById(id).disabled=!running||game.gameOver;
  }
  function flash(text){
    statusEl.textContent=text;messageTimer=performance.now()+2600;
  }
  function endGame(){
    running=false;
    overlayTitle.textContent='Spill slutt!';
    overlayText.textContent=`Brettet er fullt. Du fikk ${game.score.toLocaleString('nb-NO')} poeng og ryddet ${game.lines} ${game.lines===1?'rad':'rader'}.`;
    overlayButton.textContent='Spill igjen';
    overlay.hidden=false;pauseButton.textContent='▶';pauseButton.disabled=true;
    pauseButton.setAttribute('aria-label','Spill slutt');
    statusEl.textContent='Brettet er fullt.';messageTimer=0;
  }
  function refresh(){
    drawPreviews();updateStats();draw();
  }
  function act(fn){
    if(!running||game.gameOver)return;
    const locked=game.locked;
    const changed=fn();
    if(game.locked!==locked&&game.lastClear){
      flash(`${game.lastClear} ${game.lastClear===1?'rad':'rader'} ryddet!`);
    }
    if(game.gameOver){endGame();refresh();}
    else if(changed)refresh();
  }
  function togglePause(force){
    if(game.gameOver)return;
    running=typeof force==='boolean'?force:!running;
    overlay.hidden=running;pauseButton.textContent=running?'⏸':'▶';
    pauseButton.setAttribute('aria-label',running?'Pause':'Fortsett');
    if(!running){
      overlayTitle.textContent='Pause';overlayText.textContent='Spillet er satt på pause.';
      overlayButton.textContent='Fortsett';
    }
    lastTime=performance.now();pointerStart=null;updateStats();
  }
  function restart(){
    game.restart();running=true;overlay.hidden=true;pauseButton.disabled=false;
    pauseButton.textContent='⏸';pauseButton.setAttribute('aria-label','Pause');
    lastTime=performance.now();pointerStart=null;
    flash('Fyll hele rader for poeng.');refresh();
  }
  function roundedRect(context,x,y,w,h,r){
    const rr=Math.min(r,w/2,h/2);
    context.beginPath();
    context.roundRect(x,y,w,h,rr);
  }

  function drawCakeCell(context,x,y,size,colorIndex,alpha=1){
    const color=COLORS[colorIndex];
    const pad=Math.max(1.5,size*.055);
    const px=x+pad, py=y+pad, s=size-pad*2;
    context.save(); context.globalAlpha=alpha;
    context.shadowColor='#0007'; context.shadowBlur=size*.12; context.shadowOffsetY=size*.06;
    roundedRect(context,px,py,s,s,size*.16); context.fillStyle='#c88955'; context.fill();
    context.shadowColor='transparent';
    roundedRect(context,px,py,s,s*.72,size*.16); context.fillStyle=color; context.fill();
    context.fillStyle='#ffffff50'; roundedRect(context,px+s*.12,py+s*.10,s*.52,s*.13,s*.07); context.fill();
    context.fillStyle='#ffffff2e'; context.beginPath(); context.arc(px+s*.76,py+s*.24,s*.07,0,Math.PI*2); context.fill();
    context.restore();
  }

  function drawBoardBackground(){
    ctx.clearRect(0,0,boardCanvas.width,boardCanvas.height);
    const grad=ctx.createLinearGradient(0,0,0,boardCanvas.height);
    grad.addColorStop(0,'#1c1023'); grad.addColorStop(1,'#0d0912');
    ctx.fillStyle=grad; ctx.fillRect(0,0,boardCanvas.width,boardCanvas.height);
    ctx.strokeStyle='#ffffff0c'; ctx.lineWidth=1;
    for(let x=0;x<=COLS;x++){ctx.beginPath();ctx.moveTo(x*CELL+.5,0);ctx.lineTo(x*CELL+.5,ROWS*CELL);ctx.stroke();}
    for(let y=0;y<=ROWS;y++){ctx.beginPath();ctx.moveTo(0,y*CELL+.5);ctx.lineTo(COLS*CELL,y*CELL+.5);ctx.stroke();}
  }

  function draw(){
    drawBoardBackground();
    for(let y=0;y<ROWS;y++) for(let x=0;x<COLS;x++) if(game.board[y][x]) drawCakeCell(ctx,x*CELL,y*CELL,CELL,game.board[y][x].color);
    const active=game.active;
    if(active && !game.gameOver){
      const gy=game.ghostY();
      for(let i=0;i<active.cells.length;i++){
        const c=active.cells[i];
        if(gy!==active.y && gy+c.y>=0) drawCakeCell(ctx,(active.x+c.x)*CELL,(gy+c.y)*CELL,CELL,active.colors[i],.20);
      }
      for(let i=0;i<active.cells.length;i++){
        const c=active.cells[i]; const y=active.y+c.y;
        if(y>=0) drawCakeCell(ctx,(active.x+c.x)*CELL,y*CELL,CELL,active.colors[i]);
      }
    }
  }

  function drawPreview(context,canvas,piece){
    context.clearRect(0,0,canvas.width,canvas.height);
    if(!piece) return;
    const cells=piece.cells;
    const maxX=Math.max(...cells.map(c=>c.x)); const maxY=Math.max(...cells.map(c=>c.y));
    const minX=Math.min(...cells.map(c=>c.x)),minY=Math.min(...cells.map(c=>c.y));
    const w=maxX-minX+1,h=maxY-minY+1;
    const s=Math.min(canvas.width/(w+1.2),canvas.height/(h+1.0),34);
    const ox=(canvas.width-w*s)/2, oy=(canvas.height-h*s)/2;
    for(let i=0;i<cells.length;i++) drawCakeCell(context,ox+(cells[i].x-minX)*s,oy+(cells[i].y-minY)*s,s,piece.colors[i]);
  }

  function drawPreviews(){
    drawPreview(nextCtx,nextCanvas,game.queue[0]);
    drawPreview(holdCtx,holdCanvas,game.holdPiece);
  }


  function frame(now){
    if(messageTimer&&now>messageTimer){statusEl.textContent='Fyll hele rader for poeng.';messageTimer=0;}
    if(running&&!game.gameOver)act(()=>game.tick(Math.min(100,Math.max(0,now-lastTime))));
    lastTime=now;requestAnimationFrame(frame);
  }
  function bindRepeat(button,fn){
    let timer=null;
    const clear=()=>{if(timer!==null){clearInterval(timer);timer=null;}};
    button.addEventListener('pointerdown',e=>{
      if(button.disabled||e.button!==0)return;
      e.preventDefault();clear();button.setPointerCapture?.(e.pointerId);fn();
      timer=setInterval(fn,110);
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,clear);
    button.addEventListener('click',e=>{if(e.detail===0)fn();}); // keyboard activation
    window.addEventListener('blur',clear);
  }
  bindRepeat(document.getElementById('left'),()=>act(()=>game.move(-1)));
  bindRepeat(document.getElementById('right'),()=>act(()=>game.move(1)));
  document.getElementById('rotate').addEventListener('click',()=>act(()=>game.rotate()));
  document.getElementById('drop').addEventListener('click',()=>act(()=>game.hardDrop()));
  document.getElementById('hold-btn').addEventListener('click',()=>act(()=>game.hold()));
  pauseButton.addEventListener('click',()=>togglePause());
  overlayButton.addEventListener('click',()=>game.gameOver?restart():togglePause(true));
  window.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp',' ','c','C','p','P'].includes(e.key))return;
    // Allow normal keyboard activation of focused buttons instead of also dropping.
    if(e.key===' '&&(e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement))return;
    e.preventDefault();
    if(e.repeat&&[' ','ArrowUp','c','C','p','P'].includes(e.key))return;
    if(e.key==='ArrowLeft')act(()=>game.move(-1));
    else if(e.key==='ArrowRight')act(()=>game.move(1));
    else if(e.key==='ArrowDown')act(()=>game.softDrop());
    else if(e.key==='ArrowUp')act(()=>game.rotate());
    else if(e.key===' ')act(()=>game.hardDrop());
    else if(e.key==='c'||e.key==='C')act(()=>game.hold());
    else if(e.key==='p'||e.key==='P')togglePause();
  },{passive:false});
  boardCanvas.addEventListener('pointerdown',e=>{
    if(!running)return;
    pointerStart={x:e.clientX,y:e.clientY};boardCanvas.setPointerCapture?.(e.pointerId);
  });
  boardCanvas.addEventListener('pointerup',e=>{
    if(!pointerStart||!running){pointerStart=null;return;}
    const dx=e.clientX-pointerStart.x,dy=e.clientY-pointerStart.y;
    const adx=Math.abs(dx),ady=Math.abs(dy);
    if(Math.max(adx,ady)<18)act(()=>game.rotate());
    else if(adx>ady){
      const cellWidth=boardCanvas.getBoundingClientRect().width/COLS;
      const steps=Math.max(1,Math.round(adx/cellWidth));
      for(let i=0;i<steps;i++)act(()=>game.move(dx>0?1:-1));
    }else if(dy>30)act(()=>game.hardDrop());
    pointerStart=null;
  });
  boardCanvas.addEventListener('pointercancel',()=>{pointerStart=null;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running&&!game.gameOver)togglePause(false);});
  restart();requestAnimationFrame(frame);
})();
