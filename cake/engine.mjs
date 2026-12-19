// Pure falling-block rules; the canvas renderer never mutates game state.
export const COLS=10, ROWS=20;
export const COLORS=['#63b9ff','#a98bff','#ffb347','#ffe169','#72d6a8','#ed91dc','#ff6b8a'];
const SHAPES={
  I:[[0,1],[1,1],[2,1],[3,1]],
  J:[[0,0],[0,1],[1,1],[2,1]],
  L:[[2,0],[0,1],[1,1],[2,1]],
  O:[[0,0],[1,0],[0,1],[1,1]],
  S:[[1,0],[2,0],[0,1],[1,1]],
  T:[[1,0],[0,1],[1,1],[2,1]],
  Z:[[0,0],[1,0],[1,1],[2,1]]
};
const TYPES=Object.keys(SHAPES);
const emptyRow=()=>Array(COLS).fill(null);
export const emptyBoard=()=>Array.from({length:ROWS},emptyRow);
export function clearRows(board){
  const remaining=board.filter(row=>!row.every(Boolean));
  const count=ROWS-remaining.length;
  return {board:[...Array.from({length:count},emptyRow),...remaining],count};
}
function makePiece(type){
  return {type,cells:SHAPES[type].map(([x,y])=>({x,y})),
    colors:Array(4).fill(TYPES.indexOf(type)),x:type==='O'?4:3,y:type==='I'?-1:0,rotation:0};
}
const LOCK_DELAY=450;
const MAX_LOCK_RESETS=12;

export class CakeGame {
  constructor(random=Math.random){this.random=random;this.restart();}
  restart(){
    this.board=emptyBoard();this.queue=[];this.bag=[];this.holdPiece=null;
    this.score=0;this.lines=0;this.level=1;this.gameOver=false;this.lastClear=0;this.locked=0;
    this.spawn();
  }
  take(){
    if(!this.bag.length){
      this.bag=TYPES.slice();
      for(let i=this.bag.length-1;i>0;i--){
        const j=Math.floor(this.random()*(i+1));
        [this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];
      }
    }
    return makePiece(this.bag.pop());
  }
  fillQueue(){while(this.queue.length<4)this.queue.push(this.take());}
  spawn(type){
    this.fillQueue();
    this.active=type?makePiece(type):this.queue.shift();
    this.fillQueue();this.canHold=true;
    this.dropClock=0;this.lockClock=0;this.lockResets=0;
    if(this.collides(this.active))this.gameOver=true;
  }
  collides(piece,dx=0,dy=0,cells=piece.cells){
    return cells.some(c=>{
      const x=piece.x+c.x+dx,y=piece.y+c.y+dy;
      return x<0||x>=COLS||y<0||y>=ROWS||Boolean(this.board[y][x]);
    });
  }
  grounded(){return this.collides(this.active,0,1);}
  resetLock(wasGrounded){
    if(wasGrounded&&this.lockResets<MAX_LOCK_RESETS){this.lockClock=0;this.lockResets++;}
  }
  move(dx){
    if(this.gameOver||this.collides(this.active,dx,0))return false;
    const grounded=this.grounded();this.active.x+=dx;this.resetLock(grounded);return true;
  }
  rotate(){
    if(this.gameOver)return false;
    const p=this.active;if(p.type==='O')return false;
    // Rotate around a stable pivot; bounded kicks permit turning beside walls and floor.
    const size=p.type==='I'?4:3;
    const cells=p.cells.map(({x,y})=>({x:size-1-y,y:x}));
    const grounded=this.grounded();
    for(const [dx,dy] of [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,1],[0,-1],[-1,-1],[1,-1],[0,-2],[0,2]]){
      if(!this.collides(p,dx,dy,cells)){
        p.x+=dx;p.y+=dy;p.cells=cells;p.rotation=(p.rotation+1)%4;
        this.resetLock(grounded);return true;
      }
    }
    return false;
  }
  softDrop(manual=true){
    if(this.gameOver||this.grounded())return false;
    this.active.y++;if(manual)this.score++;
    this.dropClock=0;this.lockClock=0;return true;
  }
  ghostY(){
    if(this.gameOver)return this.active.y;
    let dy=0;while(!this.collides(this.active,0,dy+1))dy++;
    return this.active.y+dy;
  }
  hardDrop(){
    if(this.gameOver)return false;
    const y=this.ghostY();this.score+=(y-this.active.y)*2;this.active.y=y;
    return this.lock();
  }
  hold(){
    if(this.gameOver||!this.canHold)return false;
    const previous=this.holdPiece;
    this.holdPiece=makePiece(this.active.type);this.spawn(previous?.type);
    this.canHold=false;return true;
  }
  lock(){
    if(this.gameOver)return false;
    // Validate the entire piece first: never write a partial piece on a top-out.
    const p=this.active;
    if(this.collides(p)){this.gameOver=true;return false;}
    p.cells.forEach((c,i)=>{this.board[p.y+c.y][p.x+c.x]={color:p.colors[i],type:p.type};});
    this.locked++;
    const cleared=clearRows(this.board);
    this.board=cleared.board;this.lastClear=cleared.count;
    if(cleared.count){
      const points=[0,120,320,560,900];
      this.score+=(points[cleared.count]||cleared.count*280)*this.level;
      this.lines+=cleared.count;this.level=1+Math.floor(this.lines/10);
    }
    this.spawn();return true;
  }
  gravityMs(){return Math.max(90,780*Math.pow(.84,this.level-1));}
  tick(ms){
    if(this.gameOver)return false;
    let changed=false;
    if(this.grounded()){
      this.lockClock+=ms;
      if(this.lockClock>=LOCK_DELAY)return this.lock();
    }else{
      this.dropClock+=ms;
      if(this.dropClock>=this.gravityMs())changed=this.softDrop(false);
    }
    return changed;
  }
}
