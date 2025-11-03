// Super Platformer (Mario‑style, original assets)
// Controls: Left/Right arrows, Z/Space to jump, X to dash
// 3 levels included. Deploy on GitHub Pages by pushing this folder.

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const TILE = 48; // tile size
  const GRAV = 0.85;
  const JUMP_V = -14.5;
  const MOVE_A = 0.7;
  const MOVE_MAX = 5.2;
  const FRICTION = 0.82;
  const DASH = 1.25;
  const MAX_TIME = 400;
  const headImg = new Image();
  headImg.src = 'assets/head.png';

  const hud = {
    levelNoEl: document.getElementById('levelNo'),
    scoreEl: document.getElementById('score'),
    livesEl: document.getElementById('lives'),
    timeEl: document.getElementById('time'),
    setScore(n){ this.scoreEl.textContent = String(n).padStart(6,'0'); },
    setLives(n){ this.livesEl.textContent = n; },
    setLevel(n){ this.levelNoEl.textContent = n; },
    setTime(n){ this.timeEl.textContent = n; },
  };

  const keys = {};
  addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if(['ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault(); });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  // Tile types
  const T = {
    AIR:0, GROUND:1, BRICK:2, COIN:3, BOUNCE:4, SPIKE:5, FLAG:6, QUESTION:7, PLATFORM:8
  };

  // Simple palettes
  const colors = {
    ground:'#7c4f2b', dirt:'#9b6a3a',
    brick:'#b24539', coin:'#ffd93a', question:'#f2a900',
    spike:'#c62828', platform:'#5e9c76', flag:'#2e7d32'
  };

  function makeLevel1(){
    // 20 x 11 tiles visible (approx W/TILE x H/TILE)
    const rows = 11, cols = 120; // scrolling level
    const grid = Array.from({length:rows},()=>Array(cols).fill(T.AIR));
    // ground baseline
    for(let x=0;x<cols;x++){
      grid[9][x]=T.GROUND; grid[10][x]=T.GROUND;
    }
    // platforms + coins
    [[15,7],[18,7],[21,7],[35,6],[36,6],[37,6],[55,8],[56,8],[57,8],[75,7],[90,6]].forEach(([x,y])=>grid[y][x]=T.PLATFORM);
    [17,20,22,36,56,76,77,91].forEach(x=>grid[5][x]=T.COIN);
    // bricks & question
    for(let x=25;x<=28;x++) grid[6][x]=T.BRICK;
    grid[6][24]=T.QUESTION;
    // spikes
    [45,46,47].forEach(x=>grid[8][x]=T.SPIKE);
    // bounce
    grid[8][60]=T.BOUNCE;
    // flag at end
    grid[8][cols-5]=T.FLAG;
    return {grid, start:{x:2*TILE,y:6*TILE}, enemies:[{x:20*TILE,y:8*TILE,dir:-1},{x:58*TILE,y:8*TILE,dir:1}], name:'1'};
  }

  function makeLevel2(){
    const rows = 11, cols = 140;
    const grid = Array.from({length:rows},()=>Array(cols).fill(T.AIR));
    for(let x=0;x<cols;x++){
      grid[10][x]=T.GROUND;
    }
    // pits and platforms
    for(let x=10;x<20;x++) grid[10][x]=T.AIR;
    for(let x=11;x<19;x++) grid[9][x]=T.PLATFORM;
    for(let x=60;x<66;x++) grid[10][x]=T.AIR;
    for(let x=61;x<65;x++) grid[9][x]=T.PLATFORM;
    // coins and bricks
    [13,15,17,63].forEach(x=>grid[6][x]=T.COIN);
    for(let x=40;x<=43;x++) grid[7][x]=T.BRICK;
    grid[7][39]=T.QUESTION;
    // spikes and bounce
    [80,81,82,100,101].forEach(x=>grid[9][x]=T.SPIKE);
    grid[8][120]=T.BOUNCE;
    // flag
    grid[9][cols-5]=T.FLAG;
    return {grid,start:{x:3*TILE,y:6*TILE}, enemies:[{x:35*TILE,y:9*TILE,dir:1},{x:95*TILE,y:9*TILE,dir:-1},{x:125*TILE,y:8*TILE,dir:-1}], name:'2'};
  }

  function makeLevel3(){
    const rows = 11, cols = 160;
    const grid = Array.from({length:rows},()=>Array(cols).fill(T.AIR));
    for(let x=0;x<cols;x++){
      grid[9][x]=T.GROUND; grid[10][x]=T.GROUND;
    }
    // vertical challenge
    [[20,8],[21,7],[22,6],[23,5],[24,4]].forEach(([x,y])=>grid[y][x]=T.PLATFORM);
    [40,41,42,70,71,72].forEach(x=>grid[8][x]=T.SPIKE);
    [50,55,60,65].forEach(x=>grid[5][x]=T.COIN);
    for(let x=90;x<=96;x++) grid[6][x]=T.BRICK;
    grid[6][97]=T.QUESTION;
    grid[8][110]=T.BOUNCE;
    grid[8][cols-5]=T.FLAG;
    return {grid,start:{x:2*TILE,y:6*TILE}, enemies:[
      {x:18*TILE,y:8*TILE,dir:1},{x:58*TILE,y:8*TILE,dir:-1},{x:93*TILE,y:7*TILE,dir:1},{x:130*TILE,y:8*TILE,dir:-1}
    ], name:'3'};
  }

  const levels = [makeLevel1(), makeLevel2(), makeLevel3()];

  // Helper collision
  function tileAt(grid, px, py){
    const cx = Math.floor(px/TILE), cy = Math.floor(py/TILE);
    if(cy<0 || cy>=grid.length || cx<0 || cx>=grid[0].length) return T.AIR;
    return grid[cy][cx];
  }

  function rectVsWorld(grid, x,y,w,h, vx,vy){
    // simple iterative resolution
    let nx=x, ny=y, gvx=vx, gvy=vy;
    // vertical
    ny += gvy;
    if(gvy>0){
      // falling
      if(hitSolid(grid, nx, ny, w, h)){
        while(!hitSolid(grid, nx, ny-1, w, h)) ny -= 1;
        gvy = 0;
      }
    } else if (gvy<0){
      if(hitSolid(grid, nx, ny, w, h)){
        while(!hitSolid(grid, nx, ny+1, w, h)) ny += 1;
        gvy = 0;
      }
    }
    // horizontal
    nx += gvx;
    if(gvx>0){
      if(hitSolid(grid, nx, ny, w, h)){
        while(!hitSolid(grid, nx-1, ny, w, h)) nx -= 1;
        gvx = 0;
      }
    } else if (gvx<0){
      if(hitSolid(grid, nx, ny, w, h)){
        while(!hitSolid(grid, nx+1, ny, w, h)) nx += 1;
        gvx = 0;
      }
    }
    return {x:nx,y:ny,vx:gvx,vy:gvy};
  }

  function hitSolid(grid, x,y,w,h){
    const left = Math.floor(x/TILE), right = Math.floor((x+w-1)/TILE);
    const top = Math.floor(y/TILE), bottom = Math.floor((y+h-1)/TILE);
    for(let ty=top; ty<=bottom; ty++){
      for(let tx=left; tx<=right; tx++){
        const t = (grid[ty] && grid[ty][tx]) ?? T.AIR;
        if(t===T.GROUND || t===T.BRICK || t===T.PLATFORM){
          // PLATFORM only solid from top
          if(t===T.PLATFORM){
            const tileTop = ty*TILE;
            if(y+h <= tileTop+6) return true;
          } else {
            return true;
          }
        }
      }
    }
    return false;
  }

  // Game state
  let state = {
    levelIndex:0,
    camX:0,
    score:0,
    lives:3,
    timeLeft:MAX_TIME,
    player:{x:0,y:0,w:28,h:40,vx:0,vy:0,onGround:false,dead:false},
    enemies:[],
    coins:new Set(),
    bricks:new Set(),
    cooldown:0
  };

  function startLevel(i){
    const L = levels[i];
    state.levelIndex = i;
    state.camX = 0;
    state.timeLeft = MAX_TIME;
    state.player = {x:L.start.x, y:L.start.y, w:28, h:40, vx:0, vy:0, onGround:false, dead:false};
    state.enemies = L.enemies.map(e => ({...e, w:36, h:36, speed:1.1}));
    state.coins = new Set();
    state.bricks = new Set();
    hud.setLevel(i+1);
  }

  function resetGame(){
    state.score = 0;
    state.lives = 3;
    startLevel(0);
  }

  function update(dt){
    const L = levels[state.levelIndex];
    const p = state.player;
    // timer
    state.timeLeft = Math.max(0, state.timeLeft - dt*0.06);
    hud.setTime(Math.floor(state.timeLeft));

    // input
    const left = keys['arrowleft'] || keys['a'];
    const right = keys['arrowright'] || keys['d'];
    const jump = keys['z'] || keys[' '] || keys['w'] || keys['arrowup'];
    const dash = keys['x'] || keys['shift'];

    if(left) p.vx -= MOVE_A*(dash?DASH:1);
    if(right) p.vx += MOVE_A*(dash?DASH:1);
    p.vx = Math.max(-MOVE_MAX*(dash?DASH:1), Math.min(MOVE_MAX*(dash?DASH:1), p.vx));
    if(!left && !right) p.vx *= FRICTION;

    // gravity
    p.vy += GRAV;
    if(p.vy > 18) p.vy = 18;

    // jumping (only when on ground)
    if(jump && p.onGround){
      p.vy = JUMP_V;
      p.onGround = false;
    }

    // resolve movement
    const res = rectVsWorld(L.grid, p.x, p.y, p.w, p.h, p.vx, p.vy);
    p.x = res.x; p.y = res.y; p.vx = res.vx; p.vy = res.vy;
    // ground check
    const below = rectVsWorld(L.grid, p.x, p.y+1, p.w, p.h, 0, 1);
    p.onGround = (below.vy===0);

    // Interactions with tiles
    handleTiles(L);

    // Enemies
    for(const e of state.enemies){
      e.x += e.speed*e.dir;
      // turn on edges
      const ahead = tileAt(L.grid, e.x + (e.dir>0?e.w: -2), e.y + e.h + 1);
      const wall = tileAt(L.grid, e.x + (e.dir>0?e.w: -2), e.y + e.h/2);
      if((ahead===T.AIR || ahead===T.SPIKE) || (wall===T.GROUND || wall===T.BRICK)){
        e.dir *= -1;
      }
      // collide with player
      if(overlap(p, e)){
        if(p.vy > 2){ // stomp
          p.vy = JUMP_V*0.6;
          e.dead = true;
          state.score += 100;
        } else {
          killPlayer();
          break;
        }
      }
    }
    state.enemies = state.enemies.filter(e=>!e.dead);

    // Camera follows
    state.camX = Math.max(0, Math.min(p.x - W*0.35, L.grid[0].length*TILE - W));

    // fall death
    if(p.y > H+200) killPlayer();

    // time out
    if(state.timeLeft===0) killPlayer();
  }

  function killPlayer(){
    if(state.cooldown>0) return;
    state.lives -= 1;
    state.cooldown = 60;
    if(state.lives < 0){
      resetGame();
    } else {
      const L = levels[state.levelIndex];
      state.player.x = L.start.x;
      state.player.y = L.start.y;
      state.player.vx = state.player.vy = 0;
    }
    hud.setLives(state.lives);
  }

  function handleTiles(L){
    const p = state.player;
    // sample 4 corners + head/feet
    const points = [
      [p.x, p.y], [p.x+p.w-1, p.y], [p.x, p.y+p.h-1], [p.x+p.w-1, p.y+p.h-1],
      [p.x+p.w/2, p.y-2], [p.x+p.w/2, p.y+p.h+2]
    ];
    for(const [sx, sy] of points){
      const tx = Math.floor(sx/TILE), ty = Math.floor(sy/TILE);
      const t = (L.grid[ty] && L.grid[ty][tx]) ?? T.AIR;
      if(t===T.COIN){
        L.grid[ty][tx] = T.AIR;
        state.score += 50; hud.setScore(state.score);
      } else if(t===T.SPIKE){
        killPlayer();
      } else if(t===T.BOUNCE){
        state.player.vy = JUMP_V*1.1;
      } else if(t===T.FLAG){
        // next level
        state.score += 500;
        if(state.levelIndex < levels.length-1){
          startLevel(state.levelIndex+1);
        } else {
          // game win -> restart
          alert('You win! Final score: '+state.score);
          resetGame();
        }
        break;
      } else if(t===T.QUESTION && state.player.vy<0){
        // hit from below = spawn coins above
        L.grid[ty][tx]=T.BRICK;
        const aboveY = ty-1;
        if(aboveY>=0 && L.grid[aboveY][tx]===T.AIR){
          L.grid[aboveY][tx]=T.COIN;
        }
      }
    }
  }

  function overlap(a,b){
    return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
  }

  function draw(){
    const L = levels[state.levelIndex];
    ctx.clearRect(0,0,W,H);
    const x0 = Math.floor(state.camX/TILE);
    const x1 = Math.ceil((state.camX+W)/TILE);
    // background hills
    for(let x=x0; x<=x1; x++){
      const sx = x*TILE - state.camX;
      if(x%8===0){
        ctx.fillStyle = '#a7d07c';
        ctx.beginPath(); ctx.arc(sx+60, H-40, 80, 0, Math.PI*2); ctx.fill();
      }
    }
    // tiles
    for(let y=0;y<L.grid.length;y++){
      for(let x=x0; x<x1; x++){
        const t = L.grid[y][x];
        if(t===undefined) continue;
        const px = x*TILE - state.camX, py = y*TILE;
        switch(t){
          case T.GROUND:
            ctx.fillStyle = colors.dirt; ctx.fillRect(px,py,TILE,TILE);
            ctx.fillStyle = colors.ground; ctx.fillRect(px,py+TILE-12,TILE,12);
            break;
          case T.BRICK:
            ctx.fillStyle = colors.brick; ctx.fillRect(px,py,TILE,TILE);
            ctx.strokeStyle = '#00000033'; ctx.lineWidth=2;
            for(let i=1;i<4;i++){ ctx.beginPath(); ctx.moveTo(px,py+i*12); ctx.lineTo(px+TILE,py+i*12); ctx.stroke(); }
            ctx.beginPath(); ctx.moveTo(px+24,py); ctx.lineTo(px+24,py+TILE); ctx.stroke();
            break;
          case T.COIN:
            ctx.fillStyle = colors.coin; ctx.beginPath(); ctx.ellipse(px+24, py+24, 10,16,0,0,Math.PI*2); ctx.fill();
            ctx.strokeStyle='#aa8b00'; ctx.stroke();
            break;
          case T.BOUNCE:
            ctx.fillStyle = '#6ec1ff'; ctx.fillRect(px,py,TILE,TILE);
            ctx.fillStyle = '#ffffffaa'; ctx.fillRect(px+6,py+6,TILE-12,TILE-12);
            break;
          case T.SPIKE:
            ctx.fillStyle = colors.spike;
            for(let i=0;i<4;i++){ ctx.beginPath(); ctx.moveTo(px+i*12,py+TILE); ctx.lineTo(px+i*12+6,py+8); ctx.lineTo(px+i*12+12,py+TILE); ctx.fill(); }
            break;
          case T.FLAG:
            ctx.fillStyle = '#6d4c41'; ctx.fillRect(px+22, py-48, 4, TILE+48);
            ctx.fillStyle = colors.flag; ctx.beginPath(); ctx.moveTo(px+26,py-40); ctx.lineTo(px+26,py-10); ctx.lineTo(px+70,py-25); ctx.closePath(); ctx.fill();
            break;
          case T.QUESTION:
            ctx.fillStyle = colors.question; ctx.fillRect(px,py,TILE,TILE);
            ctx.fillStyle = '#fff'; ctx.font='bold 28px system-ui'; ctx.fillText('?', px+16, py+34);
            break;
          case T.PLATFORM:
            ctx.fillStyle = colors.platform; ctx.fillRect(px,py+18,TILE,TILE-18);
            ctx.fillStyle = '#2f6f53'; ctx.fillRect(px,py+18, TILE, 6);
            break;
        }
      }
    }

    // enemies
    for(const e of state.enemies){
      const px = Math.floor(e.x - state.camX), py = Math.floor(e.y - e.h);
      ctx.fillStyle = '#7a3b3b';
      ctx.fillRect(px, py, e.w, e.h);
      // eyes
      ctx.fillStyle = '#fff'; ctx.fillRect(px+6,py+10,8,8); ctx.fillRect(px+e.w-14,py+10,8,8);
      ctx.fillStyle = '#000'; ctx.fillRect(px+9,py+13,3,3); ctx.fillRect(px+e.w-11,py+13,3,3);
    }

    // player (with head sprite)
    const p = state.player;
    const px = Math.floor(p.x - state.camX), py = Math.floor(p.y);
    // body
    ctx.fillStyle = '#2d6cdf'; // overalls
    ctx.fillRect(px+6, py+10, p.w-12, p.h-10);
    // head
    if(headImg.complete){
      ctx.drawImage(headImg, px-6, py-30, 40, 40);
    } else {
      ctx.fillStyle = '#f2d1b0'; ctx.beginPath(); ctx.arc(px+14, py, 16,0,Math.PI*2); ctx.fill();
    }
    // shoes
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(px+2, py+p.h-4, 10, 4);
    ctx.fillRect(px+p.w-12, py+p.h-4, 10, 4);
  }

  // main loop
  let last = 0;
  function loop(ts){
    const dt = Math.min(33, ts - last); last = ts;
    if(state.cooldown>0) state.cooldown--;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // init
  resetGame();
  hud.setScore(state.score); hud.setLives(state.lives);
  requestAnimationFrame(loop);
})();