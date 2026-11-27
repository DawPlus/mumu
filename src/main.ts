import { playCue, toggleSound } from "./sound";
import "./style.css";
import { openIceCream } from "./iceCream";
import { createGame, jump, releaseJump, step, isFlying } from "./game";
import { Cartoon } from "./cartoon";
import type { Runner3D } from "./runner3d";
import { discover, drawAlbum, albumCount } from "./album";
import { openBlaster } from "./blaster";
import { openBricks } from "./bricks";

document.querySelector<HTMLDivElement>("#app")!.innerHTML=`<main class="game-shell"><header class="topbar"><a class="brand" href="./"><span class="mark">🐢</span><span>거북이 게임 가게</span></a><div class="toolbar"><button id="sound" class="sound-toggle" aria-pressed="false">소리 끔</button><button aria-label="게임 방법" id="help" class="icon-btn">?</button></div></header><section class="title-row"><div><h1 id="page-title">거북이 달려간다!</h1><p id="page-subtitle">감자밭 너머 어디까지 달릴까?</p></div><span class="edition">끝없는 달리기</span></section><section class="game-board"><div class="board-top"><div id="run-score" class="run-score"><strong id="score">0</strong><span>m</span></div><div id="lives" class="lives">♥ ♥ ♥</div><div class="mode-switch"><button id="cartoon" class="active">카툰</button><button id="toy">3D</button></div></div><div id="scene" class="scene" tabindex="0" aria-label="짧게 누르면 낮게, 길게 누르면 높게 점프합니다"><div id="view" class="view"></div><div id="toy-view" class="view" hidden></div><div class="loot"><span id="potatoes">🥔 0</span><span id="pace">1.0×</span></div><div id="notice" class="notice" hidden></div><div id="power" class="power" hidden></div><button id="pause" class="icon-btn pause-btn" aria-label="일시정지">Ⅱ</button><div id="overlay" class="overlay"><div class="dialog"><div class="dialog-turtle">🐢</div><p class="dialog-kicker">한 손으로 즐기는 무한 러너</p><h2 id="dialog-title">거북이, 출발!</h2><p id="instruction">톡 누르면 낮게, 꾹 누르면 높게! 공중에서 한 번 더 점프.</p><button id="begin" class="primary">달리기 시작</button></div></div></div><div class="runner-tip"><b>탭</b><span id="runner-tip-text">톡 = 낮게 · 꾹 = 높게 · 노란 칸에서 탭 = 감자 +2</span></div></section><footer><span id="best-label">최고 기록 <b id="best">0</b>m</span><button id="retry" class="text-button">다시 달리기</button></footer></main>`;

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
document.querySelector('.title-row')!.insertAdjacentHTML('beforebegin', `
  <section id="game-store" class="game-store">
    <p class="store-kicker">TURTLE GAME SHOP</p>
    <h1>오늘은 뭐 하고 놀까?</h1>
    <div class="game-shelves">
      <button class="game-card runner-card" data-game="runner"><span>🐢</span><b>거북이 달려간다</b><small>감자를 모으며 끝없이 달려!</small></button>
      <button class="game-card ice-card" data-game="ice"><span>🍦</span><b>터키 아이스크림</b><small>손님 손끝에서 콘을 쏙!</small></button>
      <button class="game-card blaster-card" data-game="blaster"><b>거북이 감자포</b><small>별밭 비행대 · 아기 거북이 구출 작전</small></button>
      <button class="game-card brick-card" data-game="bricks"><b>씨앗 벽돌깨기</b><small>결정 사이로 구슬을 쏘아 연쇄 개화!</small></button>
    </div>
    <div class="store-extras"><button data-game="daily"><b>☀️ 오늘의 코스</b><small id="daily-summary"></small></button><button id="album-open"><b>📖 가게 도감</b><small id="album-summary"></small></button></div>
  </section><section id="ice-game" class="ice-game" hidden></section><section id="blaster-game" hidden></section><section id="brick-game" hidden></section>
  <dialog id="album-dialog" aria-labelledby="album-title"><header><h2 id="album-title">가게 도감</h2><button id="album-close" autofocus>닫기</button></header><p>작물·보물·능력은 획득하면, 장애물은 만나면 기록돼. 아이스크림은 맛별 주문을 완성해 봐!</p><div id="album-pages"></div></dialog>`);
function today(){
  const d=new Date();
  return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
}
function dailyBest(day:number){
  try{return Math.max(dayRecords.get(day)??0,Number(localStorage.getItem('runner-daily-'+day))||0);}catch{return dayRecords.get(day)??0;}
}
const dayRecords=new Map<number,number>();
let daily=false, runDay=today();
function storeStats(){
  el('daily-summary').textContent='같은 날짜, 같은 맵 · 최고 '+dailyBest(today())+'m';
  el('album-summary').textContent='모은 스티커 '+albumCount();
}
storeStats();
el('album-open').onclick=()=>{drawAlbum(el('album-pages')); el<HTMLDialogElement>('album-dialog').showModal();};
el('album-close').onclick=()=>el<HTMLDialogElement>('album-dialog').close();
document.querySelector<HTMLElement>('.title-row')!.hidden = true;
document.querySelector<HTMLElement>('.game-board')!.hidden = true;
document.querySelector<HTMLElement>('footer')!.hidden = true;
document.querySelector('.title-row')!.insertAdjacentHTML('afterbegin', '<button id="store-back" class="store-back">← 게임 가게</button>');
el('sound').hidden = true;
let screen: 'store' | 'runner' | 'ice' | 'blaster' | 'bricks' = 'store';
let runnerFrame = 0;
let closeIce: (() => void) | undefined;
let closeBlaster: (() => void) | undefined;
let closeBricks: (() => void) | undefined;
el('help').hidden = true;
function showStore() {
  screen = 'store';
  storeStats();
  cancelAnimationFrame(runnerFrame);
  closeIce?.(); closeIce = undefined;
  closeBlaster?.(); closeBlaster=undefined; el('blaster-game').hidden=true;
  closeBricks?.(); closeBricks=undefined; el('brick-game').hidden=true;
  el('ice-game').hidden = true;
  el('help').hidden = true;
  clearInput();
  running = false;
  document.getElementById('game-store')!.hidden = false;
  document.querySelector<HTMLElement>('.title-row')!.hidden = true;
  document.querySelector<HTMLElement>('.game-board')!.hidden = true;
  document.querySelector<HTMLElement>('footer')!.hidden = true;
  el('sound').hidden = true;
}
el('store-back').onclick = showStore;
const scene = el('scene'), cartoon = new Cartoon(el('view')), toyView = el('toy-view');
let toy: Runner3D | undefined, mode: 'cartoon' | 'toy' = 'cartoon';
let game = createGame(), running = false, paused = false, last = performance.now(), best = 0;
let pointer: number | undefined, key: string | undefined;
let loading3D = false;
const upgrades=document.createElement('dialog');
upgrades.className='upgrade-picker';
upgrades.setAttribute('aria-labelledby','upgrade-title');
upgrades.innerHTML='<h2 id="upgrade-title"></h2><p>이번 달리기에 쓸 능력 하나 고르기</p><button value="harvest">🧲 수확꾼 <small>주변 수확 범위 증가</small></button><button value="jump">🪽 곡예사 <small>공중 점프 1회 추가</small></button><button value="tank">🛡️ 탱커 <small>방패 1장 · 깨지면 하트 1 회복</small></button>';
document.body.append(upgrades);
upgrades.oncancel=e=>e.preventDefault();
upgrades.onclick=e=>{
  const choice=(e.target as Element).closest('button')?.value;
  if(!choice || !upgrades.open) return;
  if(choice==='harvest') game.harvestLevel++;
  if(choice==='jump') game.extraJumps++;
  if(choice==='tank') game.tankShields++;
  game.nextUpgrade+=500;
  upgrades.close(); paused=false; last=performance.now(); render(); scene.focus({preventScroll:true});
};

try { best = Number(localStorage.getItem('turtle-runner-v2-best')) || 0; } catch { /* Private mode. */ }
el('best').textContent = String(best);
function resize() {
  if (screen !== 'runner') return;
  const r = scene.getBoundingClientRect(); cartoon.resize(r.width, r.height); toy?.resize(r.width, r.height); render();
}
new ResizeObserver(resize).observe(scene);
function render() {
  if (screen !== 'runner') return;
  (mode === 'cartoon' ? cartoon : toy)?.render(game);
  el('score').textContent = String(game.score);
  const shields=game.tankShields+Number(game.shield);
  el('lives').textContent = '♥ '.repeat(game.lives).trim()+(shields?' 🛡️'+shields:'');
  el('potatoes').textContent = `수확 ${game.potatoes}`+(game.magnetUntil>game.time?' 🧲':'')+(game.luckyUntil>game.time?' ×2':'');
  el('pace').textContent = `${(game.speed/420).toFixed(1)}×`;
  const rhythmAhead = game.obstacles.some(o => o.type === 'rhythmPad' && o.beat === 1 &&
    !o.hit && o.x > -o.width / 2 && o.x < game.speed * 1.2);
  el('notice').hidden = !game.noticeTime && !rhythmAhead;
  el('notice').textContent = game.noticeTime ? game.notice : '노란 칸에서 탭! ♪';
  el('power').hidden = !isFlying(game);
  el('power').textContent = game.landing ? '안전한 땅으로 착륙 중' : `★ 슈퍼 거북이 ${game.superTime.toFixed(1)}초`;
  Object.assign(scene.dataset, { y: String(game.y), status: game.status, paused: String(paused),
    distance: String(game.distance), speed: String(game.speed), super: String(isFlying(game)) });
}
document.querySelectorAll<HTMLButtonElement>('[data-game]').forEach(card => {
  card.onclick = () => {
    const ice = card.dataset.game === 'ice';
    el('game-store').hidden = true;
    el('sound').hidden = false;
    if(card.dataset.game==='bricks'){
      screen='bricks';el('brick-game').hidden=false;
      closeBricks=openBricks(el('brick-game'),showStore);return;
    }
    if(card.dataset.game==='blaster'){
      screen='blaster'; el('blaster-game').hidden=false;
      closeBlaster=openBlaster(el('blaster-game'),showStore); return;
    }
    if (ice) {
      screen = 'ice';
      el('ice-game').hidden = false;
      closeIce = openIceCream(el('ice-game'), showStore);
      return;
    }
    screen = 'runner';
    daily=card.dataset.game==='daily'; runDay=today();
    el('best').textContent=String(daily?dailyBest(runDay):best);
    el('page-title').textContent=daily?'오늘의 거북이 코스':'거북이 달려간다!';
    el('instruction').textContent=daily?'오늘은 다시 뛰어도 같은 길! 오늘의 최고 거리에 도전해 봐.':'톡 누르면 낮게, 꾹 누르면 높게! 공중에서 한 번 더 점프.';
    el('help').hidden = false;
    document.querySelector<HTMLElement>('.title-row')!.hidden = false;
    document.querySelector<HTMLElement>('.game-board')!.hidden = false;
    document.querySelector<HTMLElement>('footer')!.hidden = false;
    paused = false;
    game = createGame(daily?runDay:undefined);
    el('dialog-title').textContent = '거북이, 출발!';
    el('begin').textContent = '달리기 시작';
    el('overlay').hidden = false;
    resize();
    runnerFrame = requestAnimationFrame(frame);
  };
});
function advance(dt: number) {
  if (loading3D) return;
  const { potatoes, lives, bounce, superTime, jumpBuffer } = game;
  step(game, dt);
  discover(game.obstacles);
  if(game.status==='playing' && game.score>=game.nextUpgrade && !upgrades.open && screen==='runner'){
    paused=true; clearInput(); game.jumpBuffer=0;
    el('upgrade-title').textContent=game.nextUpgrade+'m 달성!';
    upgrades.showModal();
  }
  if (game.lives < lives) {
    playCue('hit');
    pulse(el('lives'));
  } else if (game.potatoes > potatoes) {
    playCue('pickup', game.harvestTravel >= 0 ? 2 ** (game.harvestCount / 6) : 1);
    pulse(el('potatoes'));
  } else if (game.bounce > bounce) playCue('spring');
  else if (game.superTime > superTime) playCue('star');
  else if (jumpBuffer > 0 && game.jumpBuffer === 0 && game.jumps === 1 && game.vy > 0) playCue('jump');
  render();
}
function pulse(target: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  target.animate([{transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:180});
}
function tryJump() {
  if (loading3D) return;
  const count = game.jumps;
  const potatoes = game.potatoes;
  jump(game);
  if (game.potatoes > potatoes) {
    playCue('pickup', 1 + game.rhythmStreak * .18);
    pulse(el('potatoes'));
  } else if (game.jumps > count) playCue('jump');
}
function syncInputTime() {
  const now = performance.now();
  if (running && !paused) { advance((now - last) / 1000); }
  last = now;
}
function clearInput() {
  syncInputTime();
  const captured = pointer; pointer = undefined; key = undefined; releaseJump(game);
  if (captured !== undefined && scene.hasPointerCapture(captured)) scene.releasePointerCapture(captured);
}
function start() {
  clearInput(); runDay=today(); game = createGame(daily?runDay:undefined); running = true; paused = false;
  el('best').textContent=String(daily?dailyBest(runDay):best);
  el('overlay').hidden = true; last = performance.now(); render();
}
function finish() {
  clearInput(); running = false;
  const previous=daily?dailyBest(runDay):best, record=game.score>previous;
  const high=Math.max(previous,game.score);
  if(daily) dayRecords.set(runDay,high); else best=high;
  try { localStorage.setItem(daily?'runner-daily-'+runDay:'turtle-runner-v2-best',String(high)); } catch { /* Private mode. */ }
  el('best').textContent = String(high); el('dialog-title').textContent = record ? '최고 기록 경신!' : '잘 달렸어!';
  el('instruction').textContent = `${game.score}m · 수확 ${game.potatoes}점! ${game.lives ? "구멍에 빠졌어." : "하트를 모두 썼어."}`;
  el('begin').textContent = '다시 달리기'; el('overlay').hidden = false;
}
function pause(help = false) {
  if(upgrades.open) return;
  clearInput(); if (running) paused = true;
  game.jumpBuffer = 0;
  el('dialog-title').textContent = help ? '점프를 골라 써봐!' : '잠깐 쉬어가기';
  el('instruction').textContent = '톡 = 낮게, 꾹 = 높게, 공중에서 이단 점프! 분홍 스프링은 자동 도약. 벌 밑은 낮게! 노란 칸에서 점프하면 감자 +2. 별은 6초 비행!';
  el('begin').textContent = running ? '계속 달리기' : '달리기 시작';
  el('overlay').hidden = false; render();
}
scene.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0 || !running || paused || pointer !== undefined || key ||
      (e.target as HTMLElement).closest('button, .overlay')) return;
  e.preventDefault();
  pointer = e.pointerId;
  scene.setPointerCapture(pointer);
  tryJump();
  syncInputTime();
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  scene.addEventListener(event, e => { if ((e as PointerEvent).pointerId === pointer) clearInput(); });
}
document.addEventListener('keydown', e => {
  if (screen !== 'runner' || !['Space', 'ArrowUp'].includes(e.code) || (e.target instanceof Element && e.target.closest('button, a'))) return;
  e.preventDefault();
  if (!e.repeat && !key && pointer === undefined && running && !paused) { key = e.code; syncInputTime(); tryJump(); }
});
document.addEventListener('keyup', e => { if (e.code === key) clearInput(); });
window.addEventListener('blur', () => { if (running && !paused) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pause(); });
el('begin').onclick = () => {
  if (paused && running) { paused = false; el('overlay').hidden = true; last = performance.now(); }
  else start();
  scene.focus({ preventScroll: true });
};
el('sound').onclick = async () => {
  const button = el<HTMLButtonElement>('sound');
  button.disabled = true;
  const on = await toggleSound();
  button.disabled = false;
  button.textContent = on ? '소리 켬' : '소리 끔';
  button.setAttribute('aria-pressed',String(on));
  playCue('pickup');
  if (running && !paused) scene.focus({preventScroll:true});
};
el('retry').onclick = start; el('help').onclick = () => pause(true); el('pause').onclick = () => pause();
async function setMode(next: 'cartoon' | 'toy') {
  if (loading3D || next === mode) return;
  clearInput();
  game.jumpBuffer = 0;
  if (next === 'toy' && !toy) {
    const button = el<HTMLButtonElement>('toy');
    const cartoonButton = el<HTMLButtonElement>('cartoon');
    loading3D = true;
    button.disabled = cartoonButton.disabled = true;
    button.textContent = '준비 중';
    try {
      const { Runner3D } = await import('./runner3d');
      if (screen !== 'runner') return;
      const renderer = new Runner3D(toyView);
      const r = scene.getBoundingClientRect();
      renderer.resize(r.width, r.height);
      renderer.render(game);
      toy = renderer;
    }
    catch { pause(); el('instruction').textContent = '이 기기에서는 3D를 열 수 없어. 카툰으로 계속 달려줘.'; return; }
    finally {
      loading3D = false;
      button.disabled = cartoonButton.disabled = false;
      button.textContent = '3D';
      last = performance.now();
    }
  }
  mode = next; el('view').hidden = next !== 'cartoon'; toyView.hidden = next !== 'toy';
  for (const id of ['cartoon', 'toy']) { el(id).classList.toggle('active', id === next); el(id).setAttribute('aria-pressed', String(id === next)); }
  render(); last = performance.now();
}
el('cartoon').onclick = () => setMode('cartoon'); el('toy').onclick = () => setMode('toy');
function frame(now: number) {
  const dt = Math.max(0, now - last) / 1000; last = Math.max(now,last);
  if (running && !paused) { advance(dt); if (game.status === 'finished') finish(); }
  if (screen === 'runner') runnerFrame = requestAnimationFrame(frame);
}
