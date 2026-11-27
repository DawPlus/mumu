import { objects, isFieldObject } from './fieldObjects';
import type { Obstacle } from './game';

const found=new Set<string>();
const groups = {crop:'밭에서 수확',treasure:'보물',power:'능력 아이템',ground:'땅에서 만난 장애물',air:'하늘에서 만난 장애물'} as const;
const flavors=[['dodge','🍓','딸기'],['spin','🌿','피스타치오'],['fever','🍨','바닐라']] as const;
const entries=Object.entries(objects);
function saved(key:string){
  try{return Number(localStorage.getItem(key))>0;}catch{return false;}
}
for(const [key] of entries) if(saved('turtle-album-'+key)) found.add(key);
const served=new Set<string>();
export function rememberOrder(action:string){ served.add(action); }
function hasOrder(action:string){return served.has(action)||saved('ice-orders-v1-'+action);}
export function discover(obstacles:Obstacle[]){
  for(const o of obstacles){
    if(!isFieldObject(o.type)||found.has(o.type)) continue;
    const kind=objects[o.type].kind;
    if(kind==='ground'||kind==='air'){if(o.x>0)continue;}
    else if(!o.hit)continue;
    found.add(o.type);
    try{localStorage.setItem('turtle-album-'+o.type,'1');}catch{/* Session collection still works. */}
  }
}
export function albumCount(){return (found.size+flavors.filter(([key])=>hasOrder(key)).length)+' / '+(entries.length+flavors.length);}
export function drawAlbum(host:HTMLElement){
  const sticker=(owned:boolean,icon:string,name:string)=>`<li class="${owned?'owned':'missing'}"><span aria-hidden="true">${owned?icon:'·'}</span>${name}${owned?'':' <small>미발견</small>'}</li>`;
  const group=(title:string,items:string[])=>`<section><h3>${title}</h3><ul>${items.join('')}</ul></section>`;
  host.innerHTML=Object.entries(groups).map(([kind,title])=>group(title,entries.filter(([,o])=>o.kind===kind).map(([key,o])=>sticker(found.has(key),o.icon,o.name)))).join('')+
    group('완성한 아이스크림 주문',flavors.map(([key,icon,name])=>sticker(hasOrder(key),icon,name)));
}
