import assert from 'node:assert/strict';
import {CakeGame, COLS, ROWS, emptyBoard, clearRows} from './engine.mjs';
const cell=(type='O')=>({type,color:3});
const count=b=>b.flat().filter(Boolean).length;
const filled=()=>Array.from({length:COLS},()=>cell());
const fixed=()=>new CakeGame(()=>.999999);
function select(game,type){game.spawn(type);assert.equal(game.gameOver,false);}
function assertConsistent(game){
  assert.equal(game.board.length,ROWS);
  assert(game.board.every(r=>r.length===COLS));
  if(!game.gameOver)assert.equal(game.collides(game.active),false);
}
{
  const g=fixed();select(g,'O');g.hardDrop();
  assert.equal(count(g.board),4,'matching colors must not disappear');
  assert.equal(g.lines,0);
  assert(g.board[18][4]&&g.board[19][5]);
  select(g,'O');g.move(-1);g.hardDrop();
  assert.equal(count(g.board),8,'a stack must retain all eight tiles');
  assertConsistent(g);
}
{
  const b=emptyBoard();b[19]=filled();b[17]=filled();const marker=cell('J');
  b[18][1]=marker;b[16][2]=marker;b[0][9]=marker;
  const r=clearRows(b);
  assert.equal(r.count,2);
  assert.equal(count(r.board),3);
  assert.equal(r.board[19][1],marker);assert.equal(r.board[18][2],marker);
  assert.equal(r.board[2][9],marker);assert.equal(r.board[19][2],null,'holes may not collapse independently');
}
for(const n of [1,2,3,4]){
  const g=fixed();for(let y=ROWS-n;y<ROWS;y++)g.board[y]=filled();
  // Vertical I completes n consecutive rows in one lock.
  for(let y=ROWS-n;y<ROWS;y++)g.board[y][5]=null;
  g.board[ROWS-5][0]=cell('J');
  select(g,'I');assert(g.rotate()); // vertical I at x=5
  g.hardDrop();assert.equal(g.lines,n);
  assert.equal(count(g.board),1+4-n);
  assert(g.board[ROWS-5+n][0]);
  assertConsistent(g);
}
{
  const g=fixed();
  for(const type of ['I','J','L','O','S','T','Z']){
    select(g,type);
    const shape=JSON.stringify(g.active.cells);
    for(let n=0;n<4;n++)g.rotate();
    assert.equal(JSON.stringify(g.active.cells),shape);
    while(g.move(-1)){}
    assertConsistent(g);g.rotate();assertConsistent(g);
    while(g.move(1)){}
    g.rotate();assertConsistent(g);
  }
}
{
  const g=fixed();g.rotate();const incoming=g.queue[0].type;const original=g.active.type;
  assert(g.hold());assert.equal(g.active.type,incoming);assert.equal(g.holdPiece.type,original);
  assert.equal(g.holdPiece.rotation,0);assert.equal(g.hold(),false);
  g.hardDrop();assert(g.canHold);assert(g.hold());assert.equal(g.active.type,original);assert.equal(g.active.rotation,0);
}
{
  const g=fixed();select(g,'O');
  g.active.y=g.ghostY();assert(g.grounded());
  g.tick(449);assert.equal(g.locked,0);
  g.tick(1);assert.equal(g.locked,1);
  assert.equal(g.dropClock,0);
}
{
  const g=fixed();let before=0;
  while(!g.gameOver){
    before=count(g.board);g.hardDrop();assert(count(g.board)===before+4);
    assertConsistent(g);
  }
  const state=JSON.stringify(g.board),score=g.score;
  assert(g.gameOver);g.hardDrop();g.move(1);g.rotate();g.hold();g.tick(2000);
  assert.equal(JSON.stringify(g.board),state);assert.equal(g.score,score);
  g.restart();assert.equal(count(g.board),0);assert.equal(g.gameOver,false);assert.equal(g.lines,0);assert.equal(g.score,0);
}
// Randomized play: every lock adds exactly four cells, subtracting exactly ten per cleared row.
for(let seed=1;seed<=60;seed++){
  let n=seed;const random=()=>((n=(n*1664525+1013904223)>>>0)/2**32);
  const g=new CakeGame(random);
  for(let i=0;i<100&&!g.gameOver;i++){
    if(random()<.2&&g.canHold)g.hold();
    if(g.gameOver)break;
    const rotations=Math.floor(random()*4);for(let j=0;j<rotations;j++)g.rotate();
    const direction=random()<.5?-1:1;
    const steps=Math.floor(random()*8);for(let j=0;j<steps;j++)g.move(direction);
    const before=count(g.board),lines=g.lines;
    g.hardDrop();assert.equal(count(g.board),before+4-(g.lines-lines)*COLS);
    assertConsistent(g);
  }
}
console.log('PASS: tile preservation, 1–4 row clears, separated rows, rotation, hold, locking, top-out, restart and 60 randomized games.');
