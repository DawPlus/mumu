import { playCue } from './sound';
import { rememberOrder } from './album';
import { vendor, vendorArm, customer, arm } from './iceActors';

type Phase = 'ready' | 'prepare' | 'trick' | 'reach' | 'react' | 'fever' | 'rest' | 'done';
type Pattern = 'straight' | 'feint' | 'low' | 'double';
const orders = [
  {name:'딸기',goal:'콘 빼기 3회',action:'dodge',target:3},
  {name:'피스타치오',goal:'준비할 때 탭해서 콘 돌리기 2회',action:'spin',target:2},
  {name:'바닐라',goal:'피버 때 1초 꾹 누르기',action:'fever',target:1},
] as const;

// Peak offsets from the offering pose, with the feet anchored to the counter.
const dodges = [
  { move: 'lift', upper: 1.32, lower: .68, wrist: .62, lean: .07, x: -4, y: 1 },
  { move: 'circle', upper: .67, lower: .26, wrist: .12, lean: .13, x: -5, y: 3 },
  { move: 'tuck', upper: -1.58, lower: 1.34, wrist: -.62, lean: -.28, x: 10, y: -2 },
] as const;

export function openIceCream(host: HTMLElement, leave: () => void) {
  host.innerHTML = `<button class="store-back" data-leave>← 게임 가게</button>
    <h1>터키 아이스크림</h1>
    <div class="ice-stats"><strong data-time>30초</strong><strong data-money>10,000원</strong><span data-combo>0콤보</span><span data-stamps title="GOOD 1칸 · PERFECT 2칸 · 5칸마다 팁 1,000원">단골 0/5</span></div>
    <div class="ice-order"><label>주문 <select data-flavor>${orders.map(o=>`<option>${o.name}</option>`).join('')}</select></label><span data-order aria-live="polite"></span></div>
    <div class="ice-stage"><canvas tabindex="0" aria-label="두 원이 겹칠 때 가운데를 탭하거나 스페이스 또는 엔터를 누르세요"></canvas></div>
    <p data-message aria-live="polite"></p><div class="ice-action"><button class="primary" data-start>장사 시작</button></div>`;
  const canvas = host.querySelector('canvas')!;
  const c = canvas.getContext('2d')!;
  const message = host.querySelector<HTMLElement>('[data-message]')!;
  const button = host.querySelector<HTMLButtonElement>('[data-start]')!;
  const timer = host.querySelector<HTMLElement>('[data-time]')!;
  const money = host.querySelector<HTMLElement>('[data-money]')!;
  const count = host.querySelector<HTMLElement>('[data-combo]')!;
  const stampLabel = host.querySelector<HTMLElement>('[data-stamps]')!;
  const flavor=host.querySelector<HTMLSelectElement>('[data-flavor]')!;
  const ticket=host.querySelector<HTMLElement>('[data-order]')!;
  let flavorIndex=0, orderProgress=0;
  const served=orders.map(order=>{
    try {
      const n=Number(localStorage.getItem('ice-orders-v1-'+order.action));
      return Number.isSafeInteger(n)&&n>0?n:0;
    } catch {return 0;}
  });
  function showTicket(){
    const order=orders[flavorIndex];
    ticket.textContent=flavor.disabled
      ? orderProgress===order.target?'주문 완성! +1,500원':order.goal+' · '+orderProgress+'/'+order.target
      : order.goal+' · 팁 1,500원 · 누적 '+served[flavorIndex]+'건';
  }
  flavor.onchange=()=>{flavorIndex=flavor.selectedIndex; showTicket(); draw();};
  showTicket();
  let phase: Phase = 'ready', elapsed = 0, until = 0, began = 0, last = 0, frame = 0;
  const openedAt=performance.now();
  let scoops = 0, combo = 0, attempts = 0, tauntTime = 0;
  let hold: string | number | undefined;
  let pattern: Pattern = 'straight';
  const bag: Pattern[] = [];
  let feverUsed = false, double = false, second = false, success = false;
  let contactReach = 0;
  let windupAtContact = 0;
  let sparkAt = -1, sparkX = 0, sparkY = 0;
  let closedAt = 0;
  let trickWindup = 0;
  let dodgeIndex = -1;
  let earlyAt = -1;
  const parryReach = .76;
  const spots = [[.5,.52],[.27,.33],[.73,.65],[.32,.73],[.67,.30],[.48,.30]];
  let spot=0, perfects=0, grade='';
  // Seconds from ring contact. Rendering and input share the same clock.
  const hitWindow=.25, perfectWindow=.08;
  const beatOffset=()=>elapsed-(until-hitWindow);
  function noteLayout() {
    const unit=Math.min(canvas.width,canvas.height);
    return { x:canvas.width*spots[spot][0], y:canvas.height*spots[spot][1],
      radius:Math.min(unit*.14,Math.max(unit*.08,30*canvas.width/Math.max(1,canvas.clientWidth))) };
  }
  function reachAt(t: number) {
    return t*t*(3-2*t);
  }
  let stamps=0, tips=0, tipAt=-2;
  let tipCaption='';
  const income = () => Math.max(0, 10000 - scoops * 1000)+tips;
  function creditOrder(action:typeof orders[number]['action']){
    const order=orders[flavorIndex];
    if(order.action!==action || orderProgress>=order.target)return;
    orderProgress++;
    if(orderProgress===order.target){
      tips+=1500; tipAt=elapsed; tipCaption='주문 팁 +1,500원';
      served[flavorIndex]++;
      rememberOrder(action);
      try {localStorage.setItem('ice-orders-v1-'+action,String(served[flavorIndex]));} catch { /* Keep the session tally. */ }
      money.textContent=income().toLocaleString('ko-KR')+'원';
    }
    showTicket();
  }
  function stampCard(amount:number) {
    stamps+=amount;
    if(stamps>=5) {
      stamps-=5; tips+=1000; tipAt=elapsed; tipCaption='단골 팁 +1,000원';
      money.textContent=income().toLocaleString('ko-KR')+'원';
    }
    stampLabel.textContent='단골 '+stamps+'/5';
  }
  function enter(next: Phase, duration: number, text: string) {
    phase = next; began = elapsed; until = elapsed + duration; message.textContent = text;
  }
  function prepare(follow = false) {
    earlyAt = -1;
    spot=attempts===0?0:(spot+1+Math.floor(Math.random()*(spots.length-1)))%spots.length;
    grade='';
    second = follow;
    if (!follow && attempts>=3) {
      if (!bag.length) bag.push('straight','feint','low','double');
      const choices=bag.filter(p=>p!==pattern);
      const next=choices[Math.floor(Math.random()*choices.length)] ?? bag[0];
      pattern=bag.splice(bag.indexOf(next),1)[0];
    }
    double = pattern==='double';
    attempts++;
    enter('prepare', follow ? .32 : pattern==='feint' ? 1.05 : pattern==='low' ? .74 : attempts <= 2 ? .95 : .55 + Math.random() * .45,
      follow ? '반대 손도 온다!' : double ? '양 소매를 걷는다… 두 번 온다!' : pattern==='feint' ? '손끝만 까딱… 한 박자 기다려!' : pattern==='low' ? '몸을 낮춘다… 밑에서 온다!' : '어깨를 당긴다… 탭하면 콘 돌리기');
  }
  function resolve(win: boolean) {
    const progress = (elapsed-began)/(until-began);
    contactReach = phase === 'reach' ? reachAt(progress) : 0;
    windupAtContact = phase === 'reach' ? 1-contactReach : phase === 'trick'
      ? trickWindup+(1-trickWindup)*reachAt(progress) : progress*progress;
    if (win) {
      dodgeIndex=(dodgeIndex+1)%dodges.length;
      // The first beat of a double grab leaves time for a short pull only.
      if (double && !second && dodges[dodgeIndex].move==='circle') dodgeIndex=2;
      sparkAt = elapsed;
      sparkX = 201 + 61*contactReach - 20*windupAtContact;
      sparkY = 193 - 22*contactReach + 5*windupAtContact;
    }
    success = win;
    if (win) { combo++; if(grade==='PERFECT') perfects++; stampCard(grade==='PERFECT'?2:1); creditOrder('dodge'); }
    else { combo = 0; scoops++; }
    money.textContent = income().toLocaleString('ko-KR') + '원';
    count.textContent = combo + '콤보';
    playCue(win ? 'parry' : 'hit', win ? 1 + Math.min(combo,8)*.035 : 1);
    enter('react', double && !second ? .23 : .65,
      win ? grade+' · '+combo+'콤보' : (grade || '늦었어!')+' · 한 스쿱 추가');
  }
  function advance(now: number) {
    const target = Math.min(30, elapsed + Math.max(0, now - last) / 1000);
    if (phase==='fever' && hold!==undefined){
      tauntTime+=Math.max(0,Math.min(until,target)-elapsed);
      if(tauntTime>=1) creditOrder('fever');
    }
    last = Math.max(last,now);
    while (until <= target && until < 30) {
      elapsed = until;
      if (phase === 'prepare' || phase === 'trick') {
        const fooled=phase==='trick';
        enter('reach', attempts <= 3 ? 1.4 : fooled ? 1.18 : second ? 1 : 1.1,
          '초록색이면 탭! 정확히 겹치면 PERFECT');
      }
      else if (phase === 'reach') resolve(false);
      else if (phase === 'react' && double && !second) prepare(true);
      else if (phase === 'react' && elapsed >= 15 && !feverUsed) {
        feverUsed = true; enter('fever', 3, 'FEVER! 화면을 꾹 눌러 약 올리기!');
      } else if (phase === 'fever') {
        hold=undefined;
        if(tauntTime>=1.8) stampCard(2);
        enter('rest', 1, tauntTime >= 1.8 ? '빈 콘 서비스! 단골 도장 +2' : '휴우… 손님이 숨을 고른다');
      } else prepare();
    }
    elapsed = target;
    if (phase==='reach' && Math.abs(beatOffset())<=hitWindow && message.textContent!=='지금! 콘 빼기') {
      message.textContent='지금! 콘 빼기';
    }
    timer.textContent = Math.ceil(30 - elapsed) + '초';
    if (elapsed >= 30) {
      closedAt = now;
      enter('done', Infinity, `장사 끝! 수익 ${income().toLocaleString('ko-KR')}원 (팁 ${tips.toLocaleString('ko-KR')}원 포함) · PERFECT ${perfects}회 · 추가 ${scoops}스쿱`);
      button.textContent = '다시 하기'; button.hidden = false;
      flavor.disabled=false; showTicket();
    }
  }
  const ink = '#53392f';
  function oval(x: number,y: number,rx: number,ry: number,color: string | CanvasGradient) {
    c.fillStyle = color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fill();
  }
  function stroke(x: number,y: number,endX: number,endY: number,width: number,color: string) {
    c.strokeStyle=color; c.lineWidth=width; c.lineCap='round'; c.beginPath(); c.moveTo(x,y); c.lineTo(endX,endY); c.stroke();
  }
  function cone(x: number,y: number,n: number) {
    c.fillStyle='#edaf61'; c.beginPath(); c.moveTo(x-10,y); c.lineTo(x+10,y); c.lineTo(x,y+25); c.closePath(); c.fill();
    c.strokeStyle=ink; c.lineWidth=1.7; c.stroke();
    c.save(); c.clip();
    for(let i=-24;i<=24;i+=7){
      stroke(x+i,y,x+i+18,y+24,1,'#b87945');
      stroke(x+i,y,x+i-18,y+24,1,'#b87945');
    }
    c.restore();
    for (let i=0;i<n;i++) {
      const top=y-3-i*Math.min(9,75/n);
      c.save(); c.translate(x+Math.sin(i)*2,top);
      c.beginPath(); c.moveTo(-12,2); c.bezierCurveTo(-13,-11,8,-14,11,-2);
      c.bezierCurveTo(17,3,12,8,7,5); c.quadraticCurveTo(2,10,-3,5);
      c.bezierCurveTo(-10,9,-16,6,-12,2); c.closePath();
      const scoop=c.createRadialGradient(-5,-6,1,0,-1,14);
      scoop.addColorStop(0,'#fff2d6');
      scoop.addColorStop(.55,['#ffacbb','#b9dfa6','#ffe494'][(flavorIndex+i)%3]);
      scoop.addColorStop(1,['#c87588','#7aa294','#d5995e'][(flavorIndex+i)%3]);
      c.fillStyle=scoop; c.fill();
      c.strokeStyle=ink; c.lineWidth=1.6; c.stroke(); c.restore();
      oval(x-4,top-3,3,1.4,'#fff1d4');
    }
  }
  function resizeStage() {
    const density = Math.min(devicePixelRatio,2);
    const pixelWidth = Math.max(1,Math.round(canvas.clientWidth*density));
    const pixelHeight = Math.max(1,Math.round(canvas.clientHeight*density));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width=pixelWidth; canvas.height=pixelHeight;
    }
    draw();
  }
  function draw() {
    const scale = Math.max(canvas.width/500,canvas.height/310);
    c.setTransform(scale,0,0,scale,(canvas.width-500*scale)/2,(canvas.height-310*scale)/2);
    const done=phase==='done';
    const dessertTime=done?Math.min(4,(performance.now()-closedAt)/1000):0;
    const actorTime=phase==='ready'?(performance.now()-openedAt)/1000:elapsed+dessertTime;
    const lick=(1-Math.cos(dessertTime*Math.PI*2))/2;
    c.fillStyle='#fbedd4'; c.fillRect(0,0,500,310);
    // From the open stall, the ferry passes behind the pastel waterfront.
    c.save(); c.beginPath(); c.roundRect(18,22,464,180,[40,40,9,9]); c.clip();
    const sky=c.createLinearGradient(0,22,0,202);
    sky.addColorStop(0,'#83c8d3'); sky.addColorStop(.64,'#f8ddbd'); sky.addColorStop(1,'#ffbc87');
    c.fillStyle=sky; c.fillRect(18,22,464,180);
    const glow=c.createRadialGradient(402,76,18,402,76,70);
    glow.addColorStop(0,'#fff4bcaa'); glow.addColorStop(1,'#fff4bc00');
    c.fillStyle=glow; c.fillRect(332,22,140,124);
    oval(402,76,24,24,'#ffdd9a');
    for(const [x,y,w,h] of [[12,115,66,38],[63,128,48,28],[115,113,82,42],[212,125,70,29],[360,116,63,38],[438,107,52,46]]) {
      oval(x+w/2,y,w*.45,h*.58,'#c9d8c6');
      c.fillStyle='#d1dcca'; c.fillRect(x,y,w,h);
      for(let wx=x+10;wx<x+w-5;wx+=13) {
        c.fillStyle='#bacdbc'; c.beginPath(); c.roundRect(wx,y+7,5,10,[3,3,0,0]); c.fill();
      }
    }
    c.fillStyle='#b4d9d0'; c.fillRect(18,151,464,51);
    for(let i=0;i<8;i++) stroke(35+i*62,172+(i%3)*8,52+i*62,172+(i%3)*8,2,'#d9e9d9');
    const boat=200+(elapsed+dessertTime)*1.8;
    c.fillStyle='#fff3d7'; c.fillRect(boat+6,153,18,5);
    c.fillStyle='#c4927f'; c.beginPath(); c.moveTo(boat,159); c.lineTo(boat+31,159); c.lineTo(boat+26,164); c.lineTo(boat+6,164); c.fill();
    c.restore();
    for(const x of [20,475]) {
      stroke(x,36,x,204,8,'#dcb591');
    }
    for (let i=0;i<10;i++) {
      const fabric=c.createLinearGradient(i*50,0,i*50+50,7);
      fabric.addColorStop(0,i%2?'#dfcbb5':'#a85154'); fabric.addColorStop(.35,i%2?'#fff8e6':'#f2997e');
      fabric.addColorStop(1,i%2?'#ebd6bb':'#c6695d');
      c.fillStyle=fabric; c.fillRect(i*50,0,50,33); oval(i*50+25,32,25,10,fabric);
    }
    const fever=phase==='fever', wave=Math.sin((elapsed-began)*12);
    const progress=Math.min(1,(elapsed-began)/Math.max(.001,until-began));
    // Let the fingers close before pulling the shoulder back.
    const recovery=Math.max(0,(progress-.12)/.88);
    const release = phase==='react' ? 1-reachAt(recovery) : 0;
    const reach = phase==='reach' ? reachAt(progress) : contactReach*release;
    const trick = phase==='trick';
    const turn = trick ? reachAt(progress) : 0;
    const flourish = Math.sin(turn*Math.PI);
    const prep = phase==='prepare' ? progress*progress : trick ? trickWindup+(1-trickWindup)*turn : phase==='reach' ? 1-reach : windupAtContact*release;
    const recoil = phase==='react' && success ? Math.sin(progress*Math.PI*2)*release : 0;
    const happy = phase==='react' && !success;
    const teased = phase==='react' && success;
    // Snap into a readable silhouette, hold the gag, then ease back.
    const dodge = teased ? reachAt(Math.min(1,progress/.21))*(1-reachAt(Math.max(0,(progress-.39)/.61))) : 0;
    const pose=dodges[Math.max(0,dodgeIndex)];
    const orbit=teased && pose.move==='circle' ? reachAt(Math.min(1,progress/.80)) : 0;
    const taunting=fever && hold!==undefined;
    const flick=taunting ? .58+.42*Math.sin(tauntTime*11) : 0;
    const bob = Math.sin(actorTime*3.1)*1.25;
    const flinch=Math.sin(Math.PI*Math.min(1,(elapsed-earlyAt)/.22));
    const torsoTilt=.10+prep*.045+dodge*pose.lean-flick*.14-flourish*.12-flinch*.07;
    c.save(); c.translate(348+pose.x*dodge,232+bob+pose.y*dodge); c.rotate(torsoTilt);
    c.scale(1-.055*dodge,1+.065*dodge); c.translate(-5,-59);
    vendor(c,torsoTilt,teased||done||trick||taunting,(teased && combo>=3)||taunting,actorTime);
    // Swing fixed-length limbs from the visible shoulder; the rod follows the grip.
    const upper=done?1.86:2.49+dodge*pose.upper-flick*.9-flinch*.26;
    const lower=done?-2.02+.08*lick:-2.60+dodge*pose.lower+flick+flourish*.55;
    const ex=4+26*Math.cos(upper), ey=11+26*Math.sin(upper);
    const hx=ex+35*Math.cos(lower), hy=ey+35*Math.sin(lower);
    const rodAngle=dodge*pose.wrist+flick*.25;
    c.save(); c.translate(hx,hy); c.rotate(rodAngle+(turn+orbit)*2*Math.PI);
    if(trick || (orbit>0 && orbit<1)) {
      c.save(); c.globalAlpha=(trick?flourish:Math.sin(orbit*Math.PI))*.8; c.lineCap='round';
      for(let i=0;i<2;i++) {
        c.beginPath(); c.arc(0,0,37+i*5,2.15+i*.2,3.48);
        c.strokeStyle=i?'#bd725c':'#fff4cd'; c.lineWidth=i?1.5:3; c.stroke();
      }
      c.restore();
    }
    if(teased && pose.move!=='circle' && progress<.42) {
      c.save(); c.globalAlpha=Math.min(1,dodge*1.4);
      for(let i=0;i<2;i++) {
        c.strokeStyle='#875461'; c.lineWidth=2-i*.6; c.beginPath();
        c.moveTo(-48-i*6,1+i*5); c.quadraticCurveTo(-50-i*6,-11,-44-i*5,-23); c.stroke();
      }
      c.restore();
    }
    if(done) {
      c.rotate(-.25);
      if(income()>0) {
        c.fillStyle='#83aa80'; c.fillRect(-15,-22,24,16);
        c.rotate(.24); c.fillStyle='#aed19a'; c.fillRect(-15,-19,25,16);
        oval(-3,-11,5,5,'#75a581');
      } else {
        c.fillStyle='#b28366'; c.beginPath(); c.roundRect(-14,-17,24,17,4); c.fill();
        stroke(-10,-14,6,-14,2,'#695049');
      }
    } else { stroke(13,5,-30,-11,4,'#8c9293'); cone(-30,-24,1); }
    c.restore();
    vendorArm(c,ex,ey,hx,hy,rodAngle);
    c.restore();
    const feint=phase==='prepare' && pattern==='feint' ? Math.sin(Math.min(1,progress/.62)*Math.PI)**2 : 0;
    const crouch=pattern==='low' ? prep*18+reach*6 : 0;
    c.save(); c.translate(27-prep*9+reach*32-recoil*7+feint*9,bob+prep*5+crouch+(fever?4*wave:0));
    const squash=.085*prep-.065*reach+(fever?.048*wave:0);
    c.translate(139,231); c.scale(.84*(1+squash),.84/(1+squash)); c.translate(-139,-231);
    const howl = fever ? Math.min(1,(elapsed-began)/.18)*(.79+.16*wave) : 0;
    const shoulderTilt = -prep*.15 + reach*.22 - recoil*.13 - howl*.14 + flourish*.20;
    c.translate(139,184); c.rotate(shoulderTilt); c.translate(-139,-184);
    // Drive each waving hand from its own shoulder. Mirroring the thumb stays
    // constant as the wrist passes vertical.
    const wavingArm = (side: number) => {
      const swing = side*wave;
      const lift = Math.min(1,(elapsed-began)/.19);
      const sx=139+side*13, sy=189;
      const upperAngle=.85-lift*(1.22+.77*swing);
      const wristAngle=-.35-lift*(.43+.85*swing);
      const ex=sx+side*25*Math.cos(upperAngle), ey=sy+25*Math.sin(upperAngle);
      const hx=ex+side*28*Math.cos(wristAngle), hy=ey+28*Math.sin(wristAngle);
      arm(c,sx,sy,ex,ey,hx,hy,side<0?'#c7864c':'#df9852','wave',side);
    };
    if (fever) wavingArm(-1);
    customer(c,0,fever||teased,happy||done,actorTime,howl,reach);
    if (fever) wavingArm(1);
    else if(done) {
      const servings=Math.min(3,scoops+1);
      c.save(); c.translate(194-5*lick,161+servings*6-3*lick); c.scale(.78,.78);
      cone(0,0,servings); c.restore();
      arm(c,147,191,167,210,193-5*lick,172+servings*6-3*lick,'#df9852','pinch');
      oval(184+lick*3,161,4+lick*2,2.3,'#e99196');
    } else {
      // In profile the resting arm is occluded by the torso.
      const sx=second?145:150;
      // Keep the reach aimed at the cone as the shoulder leans forward.
      const dx=32+reach*34-prep*13+feint*17, dy=3-reach*26-(double?prep*22:0)-feint*9+(pattern==='low'?prep*12-reach*6:0);
      const hx=139+dx*Math.cos(shoulderTilt)+dy*Math.sin(shoulderTilt);
      const hy=184-dx*Math.sin(shoulderTilt)+dy*Math.cos(shoulderTilt);
      const elbowLead=reach*(1-reach);
      arm(c,sx,191,146+reach*48+elbowLead*15,209-reach*26+elbowLead*14,hx,hy,second?'#cf8742':'#df9852',
        reach>=parryReach?'pinch':reach>.12?'open':'loose');
    }
    if(teased && combo>=3){
      for(let i=0;i<3;i++) stroke(189+i*6,117-i*5,192+i*8,112-i*6,2,'#bc6153');
    }
    c.restore();
    const lacquer=c.createLinearGradient(0,231,0,310);
    lacquer.addColorStop(0,'#82493e'); lacquer.addColorStop(.2,'#bf7759'); lacquer.addColorStop(1,'#934e47');
    c.fillStyle=lacquer; c.fillRect(0,231,500,79);
    c.fillStyle='#ebbd8d'; c.fillRect(0,231,500,10);
    for(let x=12;x<500;x+=24){
      c.fillStyle='#e7ba89';c.beginPath();c.moveTo(x,251);c.lineTo(x+8,260);
      c.lineTo(x,269);c.lineTo(x-8,260);c.fill();
    }
    // Glazed scallops and a painted tulip on the stall front.
    stroke(0,281,500,281,2,'#da9f78');
    for(let x=18;x<500;x+=58) {
      c.fillStyle='#e6b08a'; c.beginPath(); c.arc(x,282,15,0,Math.PI); c.fill();
      stroke(x,294,x,286,1.6,'#9e8467');
      c.fillStyle='#c98070'; c.beginPath(); c.moveTo(x-5,284);
      c.quadraticCurveTo(x,289,x+5,284); c.quadraticCurveTo(x+3,295,x-5,284); c.fill();
    }
    if(!done && scoops) {
      const flyingScoop=happy && progress<.8;
      cone(106,221,scoops-(flyingScoop?1:0));
      if(flyingScoop){
        const t=progress/.8;
        oval(259-153*t,146+(72-Math.min(72,(scoops-1)*9))*t-200*t*(1-t),12,8,'#f7a6a4');
      }
    }
    if(phase==='rest' && tauntTime>=1.8) cone(177,178,0);
    const sparkAge = (elapsed-sparkAt)/.23;
    if (sparkAge>=0 && sparkAge<1 && phase==='react') {
      c.save(); c.translate(sparkX,sparkY);
      c.globalAlpha=1-sparkAge*sparkAge;
      const spread=1-(1-sparkAge)**3;
      for(let i=0;i<7;i++) {
        c.save(); c.rotate(i*Math.PI*2/7 + .38);
        const inner=3+spread*(i%2?16:24);
        const tip=inner+(1-sparkAge)*(i%2?12:20);
        c.fillStyle=i%2?'#ffb83e':'#fff8d4';
        c.strokeStyle='#c67639';c.lineWidth=1;
        c.beginPath();c.moveTo(inner,0);c.lineTo(inner+3,-2);
        c.lineTo(tip,0);c.lineTo(inner+3,2);c.closePath();c.fill();c.stroke();c.restore();
      }
      if(sparkAge<.45) oval(0,0,6*(1-sparkAge),5*(1-sparkAge),'#fffce7');
      c.restore();
    }
    if(fever || (teased && progress<.70)) {
      c.save(); c.translate(fever?244:230,fever?67:113);
      c.rotate(fever?-.045:-.14);
      const pop=fever?1+.12*flick:.82+.24*dodge;
      c.scale(pop,pop); c.lineJoin='round';
      c.font=fever?'italic 900 21px sans-serif':'900 25px "Gaegu",sans-serif';
      c.textAlign='center';
      const caption=fever ? taunting ? tauntTime<.8?'메롱~':tauntTime<1.8?'잡아 봐~':'에베베~!' : 'FEVER · 꾹!' : '쏙!';
      c.strokeStyle=ink; c.lineWidth=5; c.strokeText(caption,0,2); c.strokeText(caption,0,0);
      c.fillStyle=fever?'#ffdc75':'#fff4b3'; c.fillText(caption,0,0); c.restore();
    }
    if (phase==='reach' || phase==='react') {
      const {x,y,radius}=noteLayout();
      c.save(); c.setTransform(radius,0,0,radius,x,y);
      c.textAlign='center'; c.textBaseline='middle';
      if(phase==='reach'){
        const offset=beatOffset(), active=Math.abs(offset)<=hitWindow;
        const ring=1-offset/(until-began-hitWindow)*1.35;
        const glaze=c.createLinearGradient(-.45,-1,.5,1);
        glaze.addColorStop(0,active?'#258d76':'#715271');glaze.addColorStop(1,active?'#075546':'#382a48');
        c.fillStyle=glaze;
        c.beginPath(); c.arc(0,0,1,0,Math.PI*2); c.fill();
        c.strokeStyle='#fff9df'; c.lineWidth=.09; c.stroke();
        c.beginPath(); c.arc(0,0,ring,0,Math.PI*2);
        c.strokeStyle='#473449'; c.lineWidth=.16; c.stroke();
        c.strokeStyle=active?'#ffdf63':'#ffe5a1'; c.lineWidth=.085; c.stroke();
        for(let i=0;i<4;i++){
          c.save();c.rotate(i*Math.PI/2);c.fillStyle=active?'#fff4ab':'#ffeac8';
          c.beginPath();c.moveTo(0,-.75);c.lineTo(-.066,-.88);c.lineTo(.066,-.88);c.fill();c.restore();
        }
        c.fillStyle='#fffbed'; c.font='bold .52px sans-serif'; c.fillText(active?'탭!':'준비',0,0);
      } else {
        const label=grade || '늦었어!';
        if(label==='PERFECT'){
          c.strokeStyle='#ffdf8a';c.lineWidth=.055;
          for(let i=0;i<8;i++){c.save();c.rotate((i+.5)*Math.PI/4);c.beginPath();c.moveTo(0,-.95);c.lineTo(0,-1.17);c.stroke();c.restore();}
        }
        c.font='900 .70px sans-serif'; c.lineJoin='round'; c.lineWidth=.19;
        c.strokeStyle='#453045'; c.strokeText(label,0,0);
        c.fillStyle=label==='PERFECT'?'#ffe46c':'#fff7dc'; c.fillText(label,0,0);
      }
      c.restore();
    }
    const tipAge=elapsed+dessertTime-tipAt;
    if(tipAge>=0 && tipAge<1.15){
      c.save(); c.translate(250,61-8*tipAge);
      c.globalAlpha=Math.min(1,(1.15-tipAge)*5);
      c.fillStyle='#533749'; c.beginPath(); c.roundRect(-68,-14,136,28,14); c.fill();
      c.fillStyle='#ffe68b'; c.font='bold 15px sans-serif'; c.textAlign='center';
      c.textBaseline='middle'; c.fillText(tipCaption,0,0); c.restore();
    }
  }
  function loop(now: number) {
    if(phase!=='done' && phase!=='ready') advance(now);
    draw();
    if (phase !== 'done' || now-closedAt<4000) frame=requestAnimationFrame(loop);
  }
  function tap(input: string | number, point?: {x:number,y:number}) {
    if (phase==='ready'||phase==='done'||document.hidden) return;
    advance(performance.now());
    if (phase==='fever') {
      if (hold===undefined) { hold=input; playCue('spring',.8); }
    } else if (phase==='prepare' && pattern==='straight') {
      trickWindup=((elapsed-began)/(until-began))**2;
      enter('trick',.66,'빙글~ 늑대가 손을 뻗을 때까지!');
      creditOrder('spin');
      playCue('spring',.84);
    } else if (phase==='reach') {
      const note=noteLayout();
      const onTarget=!point || Math.hypot(point.x-note.x,point.y-note.y)<=note.radius*1.4;
      const offset=beatOffset();
      if (Math.abs(offset)<=hitWindow && onTarget) {
        grade=Math.abs(offset)<=perfectWindow?'PERFECT':'GOOD'; resolve(true);
      } else {
        earlyAt=elapsed;
        message.textContent=offset < -hitWindow?'조금만 더… 초록색이면 다시 탭!':'가운데로 다시 탭!';
      }
    }
    draw();
  }
  function releaseHold(input: string | number | undefined) {
    if (hold===undefined || hold!==input) return;
    if (!document.hidden) advance(performance.now());
    hold=undefined; draw();
  }
  canvas.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    const rect=canvas.getBoundingClientRect();
    e.preventDefault(); tap(e.pointerId,{x:(e.clientX-rect.left)*canvas.width/rect.width,y:(e.clientY-rect.top)*canvas.height/rect.height});
    if (hold===e.pointerId && e.isTrusted) canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>releaseHold(e.pointerId);
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onkeydown=e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(!e.repeat)tap(e.code);}};
  canvas.onkeyup=e=>releaseHold(e.code);
  canvas.onblur=()=>releaseHold(hold);
  button.onclick=()=>{
    cancelAnimationFrame(frame);
    elapsed=scoops=combo=attempts=tauntTime=perfects=stamps=tips=0; feverUsed=false; sparkAt=-1;
    tipAt=-2; stampLabel.textContent='단골 0/5';
    orderProgress=0; flavor.disabled=true; showTicket();
    hold=undefined; pattern='straight'; bag.length=0; dodgeIndex=-1;
    money.textContent='10,000원'; count.textContent='0콤보'; button.hidden=true;
    last=performance.now(); prepare(); canvas.focus({preventScroll:true}); frame=requestAnimationFrame(loop);
  };
  function visibility() {
    cancelAnimationFrame(frame);
    if(document.hidden) hold=undefined;
    if (!document.hidden && phase==='done') { frame=requestAnimationFrame(loop); return; }
    if (!document.hidden && phase!=='done') { last=performance.now(); frame=requestAnimationFrame(loop); }
  }
  document.addEventListener('visibilitychange',visibility);
  host.querySelector<HTMLButtonElement>('[data-leave]')!.onclick=leave;
  message.textContent='바깥 원이 가운데 원과 겹치면 원 안을 탭! 키보드는 Space 또는 Enter.';
  const observer=new ResizeObserver(resizeStage); observer.observe(canvas.parentElement!); resizeStage();
  frame=requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(frame); observer.disconnect(); document.removeEventListener('visibilitychange',visibility); host.replaceChildren(); };
}
