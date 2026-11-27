import type { Game, Obstacle, PropType } from './game';
import { pickObject } from './fieldObjects.ts';

const Pattern = {
  potatoTrail: 0,
  cactus: 1,
  platforms: 2,
  harvestSpring: 3,
  bee: 4,
  star: 5,
  sweetPotato: 6,
  pit: 7,
  rock: 8,
  rhythm: 9,
  orchardFork: 10,
  terraces: 11,
  rootTunnel: 12,
  zigzag: 13,
  springboard: 14,
  islandChain: 15,
  marketRoad: 16,
  treetopRun: 17,
  quarry: 18,
  meadow: 19,
} as const;

// Coordinates are local to each half. Each row describes a different route,
// including its reward line, rather than a cosmetic variation.
type Tile = [PropType, number, number, number, number]; // type, x, width, height, elevation
const p = (x:number,y:number):Tile => ['potato',x,30,32,y];
const deck = (x:number,w:number,y:number):Tile => ['platform',x,w,22,y];
const gap = (x:number,w:number):Tile => ['hole',x,w,0,0];
const entrances: Tile[][] = [
  [deck(0,140,34),deck(175,145,73),p(50,55),p(215,95)],
  [gap(70,150),p(32,48),p(114,103),p(197,55)],
  [['bee',42,72,38,135],p(35,20),p(105,20),p(175,20)],
  [['spring',0,64,24,0],p(115,149),p(205,214),deck(255,170,118)],
  [['cactus',63,92,47,0],p(27,54),p(89,110),p(160,62)],
  [deck(0,250,100),p(40,20),p(119,20),p(188,123)],
  [gap(42,235),deck(113,100,46),p(147,72)],
  [['sweetPotato',84,65,45,0],deck(206,135,64),p(93,90),p(255,87)],
  [deck(0,135,72),deck(175,140,38),p(56,97),p(230,62)],
  [p(0,20),p(62,49),p(124,82),p(186,110),p(248,136),deck(275,145,110)],
];
const exits: Tile[][] = [
  [gap(0,110),p(36,75),p(155,20),p(224,20)],
  [deck(0,155,45),['rock',178,68,32,0],p(78,68),p(195,85)],
  [p(0,20),['bee',95,72,38,118],['bee',225,72,38,145],p(110,20),p(238,20)],
  [['spring',0,64,24,0],gap(102,185),p(135,175),p(221,219)],
  [deck(0,160,42),gap(145,185),deck(216,118,70),p(70,67),p(252,95)],
  [['cactus',70,108,45,0],p(26,58),p(98,113),p(174,80),p(244,29)],
  [deck(15,200,80),p(40,20),p(104,20),p(60,103),p(141,103),p(235,50)],
  [p(0,30),p(60,76),p(120,107),p(180,76),p(240,30)],
];
const baseCount=Object.keys(Pattern).length;
const courseCount=baseCount+entrances.length*exits.length;

function patternFamily(id: number) {
  if(id>=baseCount) return baseCount+Math.floor((id-baseCount)/exits.length);
  return id === Pattern.sweetPotato || id === Pattern.rock ? Pattern.cactus : id;
}

export const harvestSpan = 560;
export function harvestHeight(t: number) { return 4 * 205 * t * (1 - t); }
export function addPattern(g: Game) {
  const x = g.nextPattern;
  const worldX=Math.round(g.distance+x);
  const opening=g.courseSeed===undefined?g.distance<10:worldX===780;
  const speed=g.courseSeed===undefined?g.speed:Math.round(420+280*worldX/(worldX+11000));
  const random=()=>{
    if(g.courseSeed===undefined) return Math.random();
    g.courseSeed=(Math.imul(1664525,g.courseSeed)+1013904223)>>>0;
    return g.courseSeed/4294967296;
  };
  const roll=(min:number,max:number)=>min+Math.floor(random()*(max-min+1));
  const add = (type: PropType, offset: number, width = 48, height = 55, y = 0) => {
    // Preserve the opening tutorial and the five marked harvest pickups.
    if (!opening && g.pattern!==Pattern.harvestSpring) {
      const chance=random();
      if(type==='potato' && chance<.53) {
        type=pickObject(chance<.035?'power':chance<.12?'treasure':'crop',random);
      } else if((type==='rock'||type==='sweetPotato') && chance<.6) type=pickObject('ground',random);
      else if(type==='bee' && chance<.65) type=pickObject('air',random);
    }
    const item: Obstacle = { type, x: x + offset, width, height, y, hit: false };
    g.obstacles.push(item);
    return item;
  };
  const spacing = roll(55, 70);
  const potatoes = (offset: number, heights: number[]) => heights.forEach((y,i)=>add('potato',offset+i*spacing,30,32,y));
  let length = 0;
  switch (g.pattern) {
    case Pattern.potatoTrail: {
      const count = opening ? 5 : roll(3, 7);
      potatoes(opening ? -380 : 0, Array(count).fill(20));
      length = spacing * (count - 1);
      break;
    }
    case Pattern.cactus:
    case Pattern.sweetPotato:
    case Pattern.rock: {
      const type = g.pattern === Pattern.cactus ? 'cactus' : g.pattern === Pattern.sweetPotato ? 'sweetPotato' : 'rock';
      length = roll(48, type === 'cactus' ? 145 : 90);
      const height = roll(28, type === 'rock' ? 42 : 64);
      add(type, 0, length, height);
      const count = roll(3, 5);
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        add('potato', -60 + (length + 100) * t, 30, 32, height + 15 + 180 * t * (1 - t));
      }
      break;
    }
    case Pattern.platforms: {
      const count = roll(2, 5);
      let edge = roll(20, 45);
      let elevation = roll(30, 50);
      for (let i = 0; i < count; i++) {
        const width = roll(160, 240);
        add('platform', edge, width, 22, elevation);
        potatoes(edge + 15, Array(roll(2, 3)).fill(elevation + 20));
        edge += width + roll(45, 90);
        elevation = Math.max(28, Math.min(85, elevation + roll(-28, 28)));
      }
      length = edge;
      add('hole', 0, length, 0);
      break;
    }
    case Pattern.harvestSpring: {
      add('spring',0,64,24).harvest = 0;
      add('hole',roll(105,155),roll(210,305),0);
      for (let i=1; i<=5; i++) {
        const t=i/6;
        add('potato',harvestSpan*t-15,30,32,harvestHeight(t)+12).harvest=i;
      }
      length = harvestSpan;
      break;
    }
    case Pattern.orchardFork: {
      // The ground lane is safe. A jump onto the orchard decks earns extra potatoes.
      const width = roll(180, 225);
      const second = width + roll(65, 90);
      add('platform', 0, width, 22, 68);
      add('platform', second, width, 22, 90);
      potatoes(15, [95, 95, 95]);
      potatoes(second + 15, [117, 117, 117]);
      potatoes(width - 40, [20, 20]);
      length = second + width;
      break;
    }
    case Pattern.terraces: {
      let edge = 0;
      const peak = roll(2,4), rise = roll(20,30);
      for (let i=0; i<=peak*2; i++) {
        const elevation=24+rise*Math.min(i,peak*2-i);
        const width = roll(130, 170);
        add('platform', edge, width, 22, elevation);
        add('potato', edge + width / 2, 30, 32, elevation + 20);
        edge += width + roll(25, 55);
      }
      length = edge;
      break;
    }
    case Pattern.rootTunnel: {
      const width = roll(280, 390);
      add('platform', 0, width, 22, 112);
      add('platform', 0, width, 22, 0); // Ground remains a safe route beneath the canopy.
      const count = roll(3, 5);
      for (let i = 0; i < count; i++) {
        add('bee', 35 + i * (width - 70) / (count - 1), 72, 38, 98);
      }
      potatoes(30, Array(4).fill(20));
      length = width;
      break;
    }
    case Pattern.zigzag: {
      let edge = 0;
      const count=roll(3,7), highFirst=roll(0,1);
      for (let i=0;i<count;i++) {
        const elevation=(i+highFirst)%2 ? roll(75,108) : roll(24,48);
        const width = roll(100, 145);
        add('platform', edge, width, 22, elevation);
        potatoes(edge + 15, [elevation + 20, elevation + 20]);
        edge += width + roll(35, 65);
      }
      length = edge;
      break;
    }
    case Pattern.islandChain: {
      // Each island provides flat ground for the next takeoff.
      const crossings=roll(2,4);
      for(let i=0;i<crossings;i++){
        const gap=roll(90,165);
        add('hole',length,gap,0);
        add('potato',length+gap/2-15,30,32,roll(58,82));
        length+=gap;
        if(i+1<crossings) {
          add('potato',length+55,30,32,20);
          length+=roll(275,380);
        }
      }
      break;
    }
    case Pattern.marketRoad: {
      // Shuffle jump, duck-under and pickup beats independently within this road.
      const beats=roll(3,5);
      let previous=-1;
      for(let i=0;i<beats;i++){
        const beat=previous<0?roll(0,2):(previous+roll(1,2))%3;
        previous=beat;
        if(beat===0) {
          add('rock',length,roll(48,72),roll(28,40));
          add('potato',length+16,30,32,86);
        } else if(beat===1) {
          add('bee',length+40,72,38,roll(108,144));
          potatoes(length,[20,20,20]);
        } else {
          const elevation=roll(38,70);
          add('platform',length,160,22,elevation);
          potatoes(length+10,[elevation+20,elevation+20]);
        }
        length+=i+1<beats?roll(610,770):180;
      }
      break;
    }
    case Pattern.treetopRun: {
      // Safe ground route under a branching canopy of reward platforms.
      const decks=roll(3,6);
      let height=roll(42,68);
      for(let i=0;i<decks;i++){
        const width=roll(130,215);
        add('platform',length,width,22,height);
        potatoes(length+18,[height+20,height+20]);
        if(i%2===0) add('potato',length+width+12,30,32,20);
        height=Math.max(38,Math.min(122,height+roll(-32,42)));
        length+=width+roll(55,115);
      }
      break;
    }
    case Pattern.quarry: {
      const gap=roll(195,295), deck=roll(110,145), y=roll(32,58);
      add('hole',0,gap,0);
      const middle=Math.round((gap-deck)/2);
      add('platform',middle,deck,22,y);
      potatoes(middle+8,[y+20,y+20]);
      const ledge=gap+roll(25,70);
      add('platform',ledge,180,22,y+roll(12,35));
      length=ledge+180;
      break;
    }
    case Pattern.meadow: {
      const clusters=roll(2,4);
      for(let i=0;i<clusters;i++){
        const count=roll(3,6), peak=roll(45,110);
        for(let j=0;j<count;j++){
          const t=j/(count-1);
          add('potato',length+j*spacing,30,32,20+4*peak*t*(1-t));
        }
        length+=(count-1)*spacing+roll(100,165);
      }
      break;
    }
    case Pattern.springboard: {
      const width = roll(240, 330);
      add('spring', 0, 64, 24);
      add('hole', 90, width, 0);
      for (let i = 0; i < 4; i++) {
        const t = (i + 1) / 5;
        add('potato', width * t, 30, 32, 4 * 160 * t * (1 - t) + 12);
      }
      length = width + 70;
      break;
    }
    case Pattern.rhythm: {
      const width = Math.round(speed * .30);
      const stride = Math.round((speed + 50) * 1.25);
      for (let beat = 1; beat <= 3; beat++) {
        add('rhythmPad', (beat - 1) * stride, width, 0).beat = beat;
      }
      length = 2 * stride + width;
      break;
    }
    case Pattern.bee: {
      const count = roll(3, 6);
      length = spacing * (count - 1);
      add('bee', roll(0, length - 72), 72, 38, roll(105, 150));
      potatoes(0, Array(count).fill(20));
      break;
    }
    case Pattern.star:
      add('star', 0, 44, 44, 24);
      potatoes(170, Array(roll(3, 6)).fill(165));
      length = 170 + spacing * 5;
      g.lastStar = worldX;
      break;
    case Pattern.pit:
      length = roll(125, 245);
      add('hole', 0, length, 0);
      potatoes(-45, [65, 105, 116, 90]);
      break;
    default: {
      const route=g.pattern-baseCount;
      const place=(tiles:Tile[],start:number)=>{
        const stretch=roll(94,108)/100;
        let end=start;
        for(const [type,offset,w,h,y] of tiles){
          const left=start+Math.round(offset*stretch);
          add(type,left,w,h,y);
          end=Math.max(end,left+w);
        }
        return end;
      };
      const entranceEnd=place(entrances[Math.floor(route/exits.length)],0);
      const exitStart=entranceEnd+Math.ceil(speed*1.25);
      // Keep power-ups discoverable even with the larger shuffle bag.
      if(worldX+entranceEnd-g.lastStar>9000){
        add('star',entranceEnd+100,44,44,24);
        g.lastStar=worldX+entranceEnd+100;
      }
      length=place(exits[route%exits.length],exitStart);
    }
  }

  // Leave a speed-scaled runway between independently generated obstacles.
  g.nextPattern += length + roll(Math.ceil(speed * .9), Math.ceil(speed * 1.4));
  if (!g.bag.length) g.bag = Array.from({length:courseCount},(_,id)=>id);
  const choices = g.bag.filter(id => patternFamily(id) !== patternFamily(g.pattern) &&
    (id !== Pattern.star || Math.round(g.distance + g.nextPattern) - g.lastStar > 5200));
  const next = choices.length ? choices[roll(0, choices.length - 1)] : (g.pattern === Pattern.potatoTrail ? Pattern.bee : Pattern.potatoTrail);
  const index = g.bag.indexOf(next);
  if (index >= 0) g.bag.splice(index, 1);
  g.pattern = next;
}
