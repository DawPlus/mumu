import { addPattern, harvestHeight, harvestSpan } from './course.ts';
import { isFieldObject, objects, type FieldObject } from './fieldObjects.ts';

export type PropType = FieldObject | 'hole' | 'sweetPotato' | 'cactus' | 'rock' | 'platform' | 'star' | 'potato' | 'spring' | 'bee' | 'rhythmPad';
export type Obstacle = { x: number; width: number; height: number; y: number; type: PropType; hit: boolean; closePass?: boolean; harvest?: number; beat?: number };
export interface Game {
  courseSeed?:number;
  harvestLevel:number; extraJumps:number; tankShields:number; nextUpgrade:number;
  shield: boolean; magnetUntil: number; luckyUntil: number;
  time: number; distance: number; score: number; speed: number; y: number; vy: number;
  jumps: number; lives: number; status: 'playing' | 'finished'; obstacles: Obstacle[];
  invulnerable: number; held: boolean; holdTime: number; grounded: boolean;
  jumpBuffer: number; ledgeUntil: number; lastStar: number; rhythmStreak: number;
  harvestTravel: number; harvestCount: number; landedAt: number; flipAt: number;
  potatoes: number; bounce: number; notice: string; noticeTime: number;
  superTime: number; landing: boolean; nextPattern: number; pattern: number; bag: number[]; scenerySeed: number;
}
export const createGame = (seed?:number): Game => ({
  courseSeed:seed,
  harvestLevel:0, extraJumps:0, tankShields:0, nextUpgrade:500,
  shield:false, magnetUntil:0, luckyUntil:0,
  time: 0, distance: 0, score: 0, speed: 420, y: 0, vy: 0, jumps: 0, lives: 3, ledgeUntil: -1,
  status: 'playing', obstacles: [], invulnerable: 0, held: false, holdTime: 0, lastStar: -Infinity, rhythmStreak: 0,
  harvestTravel: -1, harvestCount: 0, landedAt: -1, flipAt: -1,
  grounded: true, jumpBuffer: 0, potatoes: 0, bounce: 0, notice: "", noticeTime: 0, superTime: 0, landing: false, nextPattern: 780, pattern: 0, bag: [], scenerySeed: seed===undefined?Math.floor(Math.random()*65536):seed%65536,
});
export const isFlying = (g: Game) => g.superTime > 0 || g.landing;
export function jump(g: Game, buffered = false) {
  if (!g.grounded && g.jumps === 1 && g.time <= g.ledgeUntil) g.jumps = 0;
  g.ledgeUntil = -1;
  if (g.status !== 'playing' || g.held || isFlying(g) || g.harvestTravel >= 0) return;
  if (g.jumps >= 2+g.extraJumps) {
    if (g.vy < 0) { g.jumpBuffer = .14; g.held = true; }
    return;
  }
  if (g.jumps === 1) g.flipAt = g.time;
  if (g.grounded && !buffered) {
    const pad = g.obstacles.find(o => o.type === 'rhythmPad' && !o.hit &&
      Math.abs(o.x + o.width / 2) <= o.width / 4);
    if (pad) {
      pad.hit = true;
      g.rhythmStreak = pad.beat === 1 ? 1 : g.rhythmStreak + 1;
      g.potatoes += 2;
      if (g.rhythmStreak === 3) {
        announce(g, '세 박자 성공! 🥔 +2!');
      } else {
        announce(g, `퍼펙트! 🥔 +2 · ${g.rhythmStreak}/3`);
      }
    }
  }
  g.vy = g.jumps ? 440 : 480;
  g.bounce = 0; g.jumps++; g.held = true; g.holdTime = 0; g.grounded = false;
}
export function releaseJump(g: Game) {
  g.held = false;
  if (!isFlying(g) && !g.bounce && g.vy > 180) g.vy = 180;
}
function announce(g: Game, text: string) { g.notice = text; g.noticeTime = 1.1; }
function updateMovement(g: Game, dt: number, travel: number) {
  if (g.harvestTravel >= 0) {
    g.harvestTravel += travel;
    const t = Math.min(1,g.harvestTravel / harvestSpan);
    g.y = harvestHeight(t); g.vy = 820 * (1-2*t) * g.speed / harvestSpan;
    if (t === 1) {
      g.harvestTravel=-1; g.y=0; g.vy=0; g.grounded=true; g.jumps=0; g.landedAt=g.time;
    }
  } else if (isFlying(g)) {
    g.superTime = Math.max(0, g.superTime - dt);
    g.landing = g.superTime === 0;
    // Reserve enough ground for the whole descent, allowing for acceleration.
    // Hazards cannot hurt during flight; they must not keep cancelling the landing.
    const runway = Math.min(700, g.speed + 100) * (g.y / 330) + 30;
    const safeRunway = !g.obstacles.some(o => o.type === 'hole' &&
      o.x < runway && o.x + o.width > -30);
    const descending = g.landing && g.vy < 0;
    const target = g.landing && (descending || safeRunway) ? 0 : 155;
    g.y += Math.max(-330 * dt, Math.min(330 * dt, target - g.y));
    g.vy = target === 0 ? -330 : 0; g.held = false;
    if (g.landing && g.y === 0) {
      g.landing = false; g.vy = 0; g.grounded = true; g.jumps = 0; g.invulnerable = 1;
    }
  } else {
    // The ground supports the turtle until both feet have crossed the lip.
    const overHole = g.obstacles.some(o => o.type === 'hole' && o.x < -12 && o.x + o.width > 12);
    const previousY = g.y;
    g.holdTime += dt;
    const gravity = g.held && g.holdTime < .3 && g.vy > 0 ? 500 : 1450;
    g.vy -= gravity * dt; g.y += g.vy * dt;
    let surface = overHole ? -Infinity : 0;
    for (const o of g.obstacles) {
      if (o.type === 'platform' && o.x < 18 && o.x + o.width > -18 &&
          previousY >= o.y - 1 && g.y <= o.y && g.vy <= 0) surface = Math.max(surface, o.y);
    }
    if (g.vy <= 0 && g.y <= surface && previousY >= surface - 1) {
      if (!g.grounded) g.landedAt = g.time;
      g.y = surface; g.vy = 0; g.jumps = 0; g.grounded = true;
    } else {
      if (g.grounded) { g.jumps = Math.max(1, g.jumps); g.ledgeUntil = g.time + .09; }
      g.grounded = false;
    }
    if (g.y < -110) g.status = 'finished';
  }
}

function resolveContacts(g: Game) {
  for (const o of g.obstacles) {
    if (o.type === 'rhythmPad') {
      if (!o.hit && o.x + o.width < 0) {
        o.hit = true;
        g.rhythmStreak = 0;
      }
      continue;
    }
    if (o.closePass && o.x+o.width <= -20) {
      o.closePass=false;
      if (!o.hit && !isFlying(g) && !g.invulnerable && g.status==='playing') {
        g.potatoes++; announce(g,'아슬! 🥔 +1');
      }
    }
    const object=isFieldObject(o.type)?objects[o.type]:undefined;
    const collectible=o.type==='potato'||object?.kind==='crop'||object?.kind==='treasure';
    const reach=collectible ? (g.magnetUntil>g.time?84:0)+32*g.harvestLevel : 0;
    if (o.hit || o.x >= 20+reach || o.x + o.width <= -20-reach) continue;
    if (o.type === 'hole' || o.type === 'platform') continue;
    const clearance = g.y - o.y - o.height;
    if (clearance >= reach) {
      if (!g.grounded && !isFlying(g) && !g.invulnerable && clearance < 12 &&
          (o.type==='rock' || o.type==='cactus' || o.type==='sweetPotato'||object?.kind==='ground')) o.closePass=true;
      continue;
    }
    if (g.y + 54 + reach <= o.y) continue;
    if (collectible) {
      const value=(object?.value??1)*(g.luckyUntil>g.time?2:1);
      o.hit = true; g.potatoes+=value;
      if(object?.kind==='treasure') announce(g,`${object.icon} ${object.name} +${value}`);
      if (g.harvestTravel >= 0 && o.harvest) {
        g.harvestCount++;
        if (g.harvestCount === 5) announce(g, '수확 완료!');
      }
    } else if(object?.kind==='power'){
      o.hit=true;
      switch(o.type){
        case 'heart': {
          const full=g.lives>=3;
          if(full) g.potatoes+=3; else g.lives++;
          announce(g,full?'하트 보너스 +3':'하트 회복!'); break;
        }
        case 'shield': g.shield=true; announce(g,'방패 · 충돌 한 번 방어'); break;
        case 'magnet': g.magnetUntil=g.time+6; announce(g,'자석 · 6초간 주변 수확'); break;
        case 'clover': g.luckyUntil=g.time+6; announce(g,'행운초 · 6초간 수확 2배'); break;
        case 'clock': g.invulnerable=Math.max(3,g.invulnerable); announce(g,'모래시계 · 3초 무적'); break;
        case 'wing': g.superTime=2.5; g.landing=false; g.grounded=false; g.jumpBuffer=0; announce(g,'날개 · 짧은 비행!'); break;
      }
    } else if(o.type==='spring') {
      if (isFlying(g) || g.vy > 0) continue;
      o.hit = true;
      g.vy = 850;
      g.jumps = 1;
      g.held = false;
      g.grounded = false;
      g.bounce = 1.3;
      if (o.harvest === 0) {
        g.harvestTravel = Math.max(0, -o.x);
        g.harvestCount = 0;
        announce(g, '수확 질주!');
      } else {
        announce(g, '뿌우웅! 스프링 점프');
      }
    } else if (o.type === 'star') {
      announce(g,'슈퍼 거북이 출동!'); o.hit = true; g.superTime = 6; g.landing = false; g.held = false; g.grounded = false; g.jumpBuffer = 0;
    } else if (isFlying(g)) {
      o.hit = true;
    } else if (!g.invulnerable) {
      o.hit = true; g.invulnerable = 1.1;
      if(g.tankShields>0){g.tankShields--; g.lives=Math.min(3,g.lives+1); announce(g,'탱커 방패! ♥ 회복');}
      else if(g.shield){g.shield=false; announce(g,'방패로 막았다!');}
      else {g.lives--; announce(g,'앗 따가!');}
      if (!g.lives) g.status = 'finished';
    }
  }
}

function tick(g: Game, dt: number) {
  g.time += dt;
  g.bounce = Math.max(0,g.bounce-dt);
  g.noticeTime = Math.max(0,g.noticeTime-dt);
  g.speed = 420 + 280 * g.time / (g.time + 20);
  const travel = g.speed * dt;
  g.distance += travel; g.score = Math.floor(g.distance / 10);
  g.invulnerable = Math.max(0, g.invulnerable - dt);
  g.nextPattern -= travel;
  for (const o of g.obstacles) o.x -= travel;
  while (g.nextPattern < 1700) addPattern(g);
  updateMovement(g, dt, travel);
  resolveContacts(g);
  if (g.jumpBuffer > 0 && g.grounded && g.status === 'playing') {
    const stillHeld = g.held;
    g.held = false;
    jump(g, true);
    if (!stillHeld) releaseJump(g);
    g.jumpBuffer = 0;
  }
  g.jumpBuffer = Math.max(0, g.jumpBuffer - dt);
}
export function step(g: Game, dt: number) {
  if (g.status !== 'playing' || !Number.isFinite(dt) || dt <= 0) return;
  // Substeps prevent tunnelling through narrow platforms at high speed.
  let remaining = Math.min(dt, .25);
  while (remaining > 1e-8 && g.status === 'playing') {
    const delta = Math.min(remaining, 1 / 120); tick(g, delta); remaining -= delta;
  }
  if (g.obstacles.some(o => o.x + o.width <= -180))
    g.obstacles = g.obstacles.filter(o => o.x + o.width > -180);
}
