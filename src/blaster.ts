import { playCue } from './sound';
import { insect,pilot,sky,type Hull } from './flotillaArt';

type Flight='entry'|'formation'|'signal'|'dive'|'return'|'pass';
type Enemy={kind:Hull,flight:Flight,age:number,hp:number,x:number,y:number,slot:number,row:number,
  fromX:number,fromY:number,aim:number,captive:boolean,bank:number,hit:number};
type Shot={x:number,y:number,power:number};
type Spark={x:number,y:number,dx:number,dy:number,life:number,color:string};
type State='ready'|'playing'|'paused'|'over';
const W=360,H=460, playerY=407;
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const ease=(n:number)=>n*n*(3-2*n);

export function openBlaster(host:HTMLElement,leave:()=>void){
  host.innerHTML=`<button class="store-back" data-back>← 게임 가게</button><h1>거북이 감자포</h1>
    <div class="blast-hud"><strong data-hud></strong><button data-pause hidden>일시정지</button></div>
    <div class="blast-field" data-ready><canvas tabindex="0" aria-label="드래그 또는 좌우 방향키로 비행하며 적과 분홍 탄을 피하세요"></canvas>
    <div class="blast-cover"><div><h2>별밭 비행대, 출격!</h2><p>드래그 또는 ← →로 비행. 감자탄은 자동 발사! 분홍 탄과 급강하를 피하고, 우리에 갇힌 아기 거북이를 구해 줘.</p><button class="primary" data-go>출격</button></div></div></div>
    <p data-info aria-live="polite"></p>`;
  const get=<T extends HTMLElement>(s:string)=>host.querySelector<T>(s)!;
  const canvas=get<HTMLCanvasElement>('canvas'),c=canvas.getContext('2d')!,cover=get('.blast-cover');
  const go=get('[data-go]'),pause=get('[data-pause]'),info=get('[data-info]'),hud=get('[data-hud]');
  let state:State='ready', x=180,target=x,bank=0,elapsed=0,lives=4,points=0,ammo=1,wave=0,best=0;
  let burst=0,aid=0,immune=0,nextDive=0,nextShot=0,nextSpecial=0,specialNo=0,fire=0,interlude=0;
  let frame=0,last=0,drag:number|undefined;
  let grazeAt=-2,grazeX=0;
  const bugs:Enemy[]=[],shots:Shot[]=[],bolts:{x:number,y:number,dx:number,dy:number}[]=[],sparks:Spark[]=[],keys=new Set<string>();
  try{best=Number(localStorage.getItem('potato-squadron-best-v1'))||0;}catch{/* Local session. */}
  const say=(msg:string)=>{info.textContent=msg;};
  function addEnemy(kind:Hull,slot:number,row:number,flight:Flight,delay=0){
    const e:Enemy={kind,slot,row,flight,x:-80,y:-60,age:-delay,hp:kind==='guard'?3:kind==='builder'?2:1,
      fromX:0,fromY:0,aim:0,captive:false,bank:0,hit:0};
    bugs.push(e);return e;
  }
  function formation(){
    wave++;nextDive=2.8;nextShot=3.2;
    const rows=Math.min(4,2+Math.floor(wave/2));
    for(let r=0;r<rows;r++)for(let i=0;i<7;i++){
      const captive=r===0&&i===3;
      const e=addEnemy(captive?'guard':(r+wave)%2?'jade':'moth',i,r,'entry',r*.34+Math.abs(3-i)*.12);
      e.captive=captive;
    }
    say('제'+wave+'편대 · 우리를 멘 호위벌레를 맞히면 아기 거북이 구출!');
  }
  function stopInput(){keys.clear();drag=undefined;target=x;}
  function reset(){
    grazeAt=-2;
    x=target=180;lives=4;ammo=1;elapsed=wave=points=burst=aid=immune=specialNo=fire=interlude=bank=0;nextSpecial=4;
    bugs.length=shots.length=bolts.length=sparks.length=0;formation();
  }
  function overlay(title:string,detail:string,action:string){
    cover.querySelector('h2')!.textContent=title;cover.querySelector('p')!.textContent=detail;
    go.textContent=action;cover.hidden=false;pause.hidden=true;stopInput();go.focus({preventScroll:true});
  }
  function suspend(){if(state==='playing'){state='paused';overlay('잠깐 쉬는 중','계속하면 비행을 재개해.','계속하기');}}
  function scatter(px:number,py:number,color:string,n:number){
    for(let i=0;i<n&&sparks.length<160;i++){
      const a=Math.random()*Math.PI*2,s=14+Math.random()*65;
      sparks.push({x:px,y:py,dx:Math.cos(a)*s,dy:Math.sin(a)*s,life:.18+Math.random()*.33,color});
    }
  }
  function hurt(){
    if(immune>0||lives===0)return;
    lives--;immune=1.65;scatter(x,playerY,'#ffb887',16);playCue('hit');
    if(lives===0){
      state='over';best=Math.max(best,points);
      try{localStorage.setItem('potato-squadron-best-v1',String(best));}catch{/* Local session. */}
      overlay('비행 종료',wave+'편대 · '+points+'점 · 최고 '+best+'점','다시 출격');
    }
  }
  function volley(origin:number,n:number,wide:boolean){
    const lanes=Math.min(n,wide?31:9),spread=wide?175:Math.min(62,(lanes-1)*9);
    for(let i=0;i<lanes;i++)shots.push({x:origin+(lanes===1?0:(i/(lanes-1)-.5)*spread),y:playerY-16,
      power:Math.floor(n/lanes)+(i<n%lanes?1:0)});
  }
  function down(e:Enemy){
    const special=e.kind==='gold'||e.kind==='builder';
    points+=special?100:e.captive?150:e.flight==='dive'?80:e.kind==='bonus'?20:40;
    scatter(e.x,e.y,special?'#ffe493':'#94e9d2',special?18:8);
    if(e.captive){aid=5;playCue('star');say('구출 성공! 아기 비행대가 5초간 양옆에서 엄호');}
    if(e.kind==='gold'){ammo++;playCue('pickup');say('황금 보급선 격파! 기본 감자탄 ×'+ammo);}
    if(e.kind==='builder'){
      burst=5;playCue('star');say('빌더 ×200! 보너스 편대를 쓸어버려!');
      for(let i=0;i<36;i++)addEnemy('bonus',i,i%3,'pass',i*.064);
    }
  }
  function move(e:Enemy,dt:number){
    e.age+=dt;e.hit=Math.max(0,e.hit-dt);
    if(e.age<0)return;
    const hx=180+(e.slot-3)*(39+2*Math.sin(elapsed*1.5))+Math.sin(elapsed*.85)*21;
    const hy=70+e.row*43+6*Math.sin(elapsed*1.25+e.slot*.25);
    const prev=e.x;
    if(e.flight==='pass'){
      const bonus=e.kind==='bonus',u=e.age/(bonus?2.65:5.8);
      e.x=e.row%2?390-u*420:-30+u*420;
      e.y=bonus?145+62*Math.sin(u*6.28+e.row*.8):38+13*Math.sin(u*6.28);
      if(u>=1)e.hp=0;
    }else if(e.flight==='entry'||e.flight==='return'){
      const u=clamp(e.age/(e.flight==='entry'?1.65:1.2),0,1),k=ease(u);
      const side=e.slot%2?1:-1;
      e.x=(e.flight==='return'?hx+side*40:180+side*216)*(1-k)+hx*k+side*65*Math.sin(u*Math.PI*2)*(1-u);
      e.y=-30*(1-k)+hy*k+Math.sin(Math.PI*u)*75;
      if(u>=1){e.flight='formation';e.age=0;}
    }else if(e.flight==='dive'){
      const u=Math.min(1,e.age/1.65);
      e.x=e.fromX+(e.aim-e.fromX)*ease(u)+42*Math.sin(u*Math.PI*2)*(1-u);
      e.y=e.fromY+(H+30-e.fromY)*u*u;
      if(u===1){e.flight='return';e.age=0;e.y=-32;}
    }else{
      e.x=hx;e.y=hy;
      if(e.flight==='signal'&&e.age>=.7){
        e.flight='dive';e.age=0;e.fromX=e.x;e.fromY=e.y;
      }
    }
    e.bank=clamp((e.x-prev)/Math.max(.001,dt)*.0015,-.55,.55);
  }
  function tick(dt:number){
    elapsed+=dt;burst=Math.max(0,burst-dt);aid=Math.max(0,aid-dt);immune=Math.max(0,immune-dt);
    if(keys.size)target=clamp(target+(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*350*dt,22,W-22);
    const travel=clamp(target-x,-780*dt,780*dt);x+=travel;bank+=(clamp(travel/Math.max(dt,.001)*.0006,-.3,.3)-bank)*Math.min(1,dt*12);
    for(const e of bugs)move(e,dt);
    const available=bugs.filter(e=>e.flight==='formation');
    nextDive-=dt;nextShot-=dt;nextSpecial-=dt;
    if(available.length&&nextDive<=0){
      const e=available[Math.floor(Math.random()*available.length)];e.flight='signal';e.age=0;e.aim=x;
      nextDive=Math.max(1.05,3.1-wave*.15);
    }
    if(available.length&&nextShot<=0){
      const e=available[Math.floor(Math.random()*available.length)];
      bolts.push({x:e.x,y:e.y+9,dx:clamp((x-e.x)*.32,-54,54),dy:115+Math.min(65,wave*7)});
      nextShot=Math.max(.68,2.25-wave*.09);
    }
    if(nextSpecial<=0){
      specialNo++;const builder=specialNo%3===2;
      addEnemy(builder?'builder':'gold',0,specialNo%2,'pass');nextSpecial=9;
      say(builder?'빌더 등장! 주황색 공작선을 맞혀 ×200 발동':'황금 보급선 등장! 맞히면 기본 탄 수 +1');
    }
    if((fire-=dt)<=0){
      fire=.17;volley(x,ammo*(burst>0?200:1),burst>0);
      if(aid>0){volley(clamp(x-32,10,350),1,false);volley(clamp(x+32,10,350),1,false);}
    }
    // Resolve near enemies first so a penetrating bundle continues up its lane.
    const targets=bugs.filter(e=>e.hp>0&&e.age>=0).sort((a,b)=>b.y-a.y);
    for(const s of shots){
      const old=s.y;s.y-=dt*545;
      for(const e of targets){
        if(!s.power)break;
        if(!e.hp||Math.abs(s.x-e.x)>14||e.y<s.y-10||e.y>old+10)continue;
        const dmg=Math.min(e.hp,s.power);e.hp-=dmg;s.power-=dmg;e.hit=.12;
        if(!e.hp)down(e);
      }
    }
    for(const e of targets)if(e.hp>0&&Math.hypot(e.x-x,e.y-playerY)<20)hurt();
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i];b.x+=b.dx*dt;b.y+=b.dy*dt;
      const contact=Math.hypot(b.x-x,b.y-playerY)<12;
      if(!immune&&!contact&&b.y>=playerY+12&&b.y-b.dy*dt<playerY+12&&Math.abs(b.x-x)<25){
        points+=15;grazeAt=elapsed;grazeX=x;scatter(x,playerY,'#94f4e4',5);playCue('pickup',1.35);
      }
      if(contact)hurt();if(contact||b.y>H+10)bolts.splice(i,1);
    }
    for(let i=shots.length-1;i>=0;i--)if(!shots[i].power||shots[i].y<-15)shots.splice(i,1);
    for(let i=bugs.length-1;i>=0;i--)if(!bugs[i].hp)bugs.splice(i,1);
    for(let i=sparks.length-1;i>=0;i--){const p=sparks[i];p.x+=p.dx*dt;p.y+=p.dy*dt;p.life-=dt;if(p.life<=0)sparks.splice(i,1);}
    if(!bugs.some(e=>e.flight!=='pass')&&state==='playing'){
      interlude+=dt;if(interlude>=1.25){interlude=0;formation();}
    }
  }
  function caption(text:string,px:number,py:number,color:string){
    c.font='bold 10px system-ui, sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#172838';c.strokeText(text,px,py);c.fillStyle=color;c.fillText(text,px,py);
  }
  function draw(){
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);sky(c,elapsed);
    for(const s of shots){
      c.strokeStyle=burst>0?'#ffb95a':'#73d8c9';c.lineWidth=3;c.beginPath();c.moveTo(s.x,s.y+9);c.lineTo(s.x,s.y);c.stroke();
      c.fillStyle='#fff3af';c.fillRect(s.x-1.5,s.y-3,3,5);
    }
    for(const e of bugs){
      if(e.age<0)continue;
      if(e.flight==='signal'){
        c.save();c.strokeStyle='#ffb3bb99';c.lineWidth=1;c.setLineDash([3,6]);
        c.beginPath();c.moveTo(e.x,e.y+12);
        for(let i=1;i<=20;i++){const u=i/20;c.lineTo(e.x+(e.aim-e.x)*ease(u)+42*Math.sin(u*Math.PI*2)*(1-u),e.y+(H+30-e.y)*u*u);}
        c.stroke();c.restore();
      }
      insect(c,e.x,e.y,e.kind,elapsed+e.slot,e.bank,e.flight==='signal');
      if(e.hit){c.fillStyle='#fff7b7';c.beginPath();c.arc(e.x,e.y,3.5,0,7);c.fill();}
      if(e.captive){
        pilot(c,e.x,e.y+19,elapsed,0,.42);c.strokeStyle='#e8c28a';c.lineWidth=1.3;c.strokeRect(e.x-10,e.y+10,20,16);
        c.beginPath();c.moveTo(e.x-4,e.y+10);c.lineTo(e.x-4,e.y+26);c.stroke();
      }
      if(e.kind==='builder'||e.kind==='gold')caption(e.kind==='builder'?'빌더 ×200':'탄 +1',e.x,e.y+25,'#ffdf91');
    }
    for(const b of bolts){
      c.fillStyle='#fa719d';c.beginPath();c.moveTo(b.x,b.y+6);c.lineTo(b.x-4,b.y);c.lineTo(b.x,b.y-8);c.lineTo(b.x+4,b.y);c.fill();
      c.fillStyle='#fff0df';c.fillRect(b.x-1,b.y-2,2,4);
    }
    for(const p of sparks){c.globalAlpha=Math.min(1,p.life*4);c.fillStyle=p.color;c.fillRect(p.x,p.y,2.4,2.4);}c.globalAlpha=1;
    if(aid>0)for(const side of [-1,1])pilot(c,clamp(x+side*32,10,350),playerY+7+Math.sin(elapsed*6)*2,elapsed,bank,.61);
    c.globalAlpha=immune>0&&Math.sin(elapsed*28)>0?.5:1;pilot(c,x,playerY,elapsed,bank);c.globalAlpha=1;
    if(elapsed-grazeAt<.7)caption('아슬회피 +15',clamp(grazeX,40,W-40),playerY-23-(elapsed-grazeAt)*12,'#aaf5e4');
    hud.textContent='편대 '+wave+' · ♥ '+lives+' · '+points+'점 · 탄 ×'+ammo+(burst>0?' ×200 '+Math.ceil(burst)+'초':'')+(aid>0?' · 지원 '+Math.ceil(aid)+'초':'');
  }
  function loop(now:number){
    if(state==='playing'){tick(Math.min(.05,(now-last)/1000));draw();}
    last=now;frame=requestAnimationFrame(loop);
  }
  const observer=new ResizeObserver(()=>{
    const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio,2);
    canvas.width=Math.max(1,Math.round(r.width*d));canvas.height=Math.max(1,Math.round(r.height*d));draw();
  });
  observer.observe(canvas);
  const aim=(e:PointerEvent)=>{const r=canvas.getBoundingClientRect();target=Math.max(22,Math.min(W-22,(e.clientX-r.left)*W/r.width));};
  canvas.onpointerdown=e=>{if(state!=='playing'||!e.isPrimary)return;drag=e.pointerId;canvas.setPointerCapture(drag);aim(e);canvas.focus({preventScroll:true});};
  canvas.onpointermove=e=>{if(e.pointerId===drag)aim(e);};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=undefined;};
  canvas.onkeydown=e=>{if(state==='playing'&&['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();keys.add(e.code);}if(e.code==='Escape')suspend();};
  canvas.onkeyup=e=>{keys.delete(e.code);};canvas.onblur=()=>keys.clear();
  go.onclick=()=>{if(state!=='paused')reset();state='playing';get('.blast-field').removeAttribute('data-ready');cover.hidden=true;pause.hidden=false;last=performance.now();canvas.focus({preventScroll:true});};
  pause.onclick=suspend;get('[data-back]').onclick=leave;
  const visibility=()=>{if(document.hidden)suspend();};document.addEventListener('visibilitychange',visibility);
  window.addEventListener('blur',suspend);
  say('최고 기록 '+best+'점 · 드래그 또는 ← →');frame=requestAnimationFrame(loop);
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',suspend);host.replaceChildren();};
}
