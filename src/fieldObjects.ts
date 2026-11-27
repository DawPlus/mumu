export const objects = {
  carrot: { icon:'🥕', name:'당근', kind:'crop', value:1 },
  corn: { icon:'🌽', name:'옥수수', kind:'crop', value:2 },
  apple: { icon:'🍎', name:'사과', kind:'crop', value:3 },
  pear: { icon:'🍐', name:'배', kind:'crop', value:1 },
  grape: { icon:'🍇', name:'포도', kind:'crop', value:2 },
  berry: { icon:'🍓', name:'딸기', kind:'crop', value:3 },
  cherry: { icon:'🍒', name:'체리', kind:'crop', value:1 },
  melon: { icon:'🍉', name:'수박', kind:'crop', value:2 },
  peach: { icon:'🍑', name:'복숭아', kind:'crop', value:3 },
  pumpkin: { icon:'🎃', name:'호박', kind:'crop', value:1 },
  mushroom: { icon:'🍄', name:'버섯', kind:'crop', value:2 },
  chestnut: { icon:'🌰', name:'밤', kind:'crop', value:3 },
  kiwi: { icon:'🥝', name:'키위', kind:'crop', value:1 },
  lemon: { icon:'🍋', name:'레몬', kind:'crop', value:2 },
  pineapple: { icon:'🍍', name:'파인애플', kind:'crop', value:3 },
  eggplant: { icon:'🍆', name:'가지', kind:'crop', value:1 },
  coin: { icon:'🪙', name:'금화', kind:'treasure', value:4 },
  gem: { icon:'💎', name:'다이아', kind:'treasure', value:5 },
  pearl: { icon:'🦪', name:'진주', kind:'treasure', value:6 },
  crown: { icon:'👑', name:'왕관', kind:'treasure', value:7 },
  present: { icon:'🎁', name:'선물', kind:'treasure', value:8 },
  medal: { icon:'🏅', name:'메달', kind:'treasure', value:9 },
  heart: { icon:'❤️', name:'하트', kind:'power', value:0 },
  shield: { icon:'🛡️', name:'방패', kind:'power', value:0 },
  magnet: { icon:'🧲', name:'자석', kind:'power', value:0 },
  clover: { icon:'🍀', name:'행운초', kind:'power', value:0 },
  wing: { icon:'🪽', name:'날개', kind:'power', value:0 },
  clock: { icon:'⏳', name:'모래시계', kind:'power', value:0 },
  stump: { icon:'🪵', name:'통나무', kind:'ground', value:0 },
  crate: { icon:'📦', name:'상자', kind:'ground', value:0 },
  barrel: { icon:'🛢️', name:'드럼통', kind:'ground', value:0 },
  brick: { icon:'🧱', name:'벽돌', kind:'ground', value:0 },
  cone: { icon:'🚧', name:'차단대', kind:'ground', value:0 },
  hedgehog: { icon:'🦔', name:'고슴도치', kind:'ground', value:0 },
  crab: { icon:'🦀', name:'꽃게', kind:'ground', value:0 },
  snail: { icon:'🐌', name:'달팽이', kind:'ground', value:0 },
  boulder: { icon:'🪨', name:'바윗덩이', kind:'ground', value:0 },
  ice: { icon:'🧊', name:'얼음덩이', kind:'ground', value:0 },
  bat: { icon:'🦇', name:'박쥐', kind:'air', value:0 },
  owl: { icon:'🦉', name:'부엉이', kind:'air', value:0 },
  eagle: { icon:'🦅', name:'독수리', kind:'air', value:0 },
  kite: { icon:'🪁', name:'연', kind:'air', value:0 },
  drone: { icon:'🚁', name:'헬기', kind:'air', value:0 },
  parrot: { icon:'🦜', name:'앵무새', kind:'air', value:0 },
} as const;
export type FieldObject = keyof typeof objects;
type Kind = typeof objects[FieldObject]['kind'];
const keys = Object.keys(objects) as FieldObject[];
const pools = Object.fromEntries(['crop','treasure','power','ground','air'].map(kind =>
  [kind, keys.filter(key => objects[key].kind === kind)])) as Record<Kind, FieldObject[]>;
export function pickObject(kind: Kind,random=Math.random) {
  const pool = pools[kind];
  return pool[Math.floor(random()*pool.length)];
}
export function isFieldObject(key: string): key is FieldObject { return Object.prototype.hasOwnProperty.call(objects,key); }
