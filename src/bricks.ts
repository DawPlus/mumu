import {playCue} from './sound';

type Ball={x:number,y:number,vx:number,vy:number,trail:{x:number,y:number}[],echo?:boolean,warpUntil?:number};
type Brick={x:number,y:number,hp:number,tone:number,seed:boolean,index:number};
const W=360,H=440,base=389,R=2.6,BW=6.2,BH=4.8;
const edgeZone=.72,cols=46,laneGap=7.4,crossGap=6;
const gardens=['새벽 정원','달빛 수로','노을 회랑'];
const colors=[['#59cfc8','#276773'],['#8895d6','#454e85']];
const buildNames=['분열구','연발구','와이드 패들','전기 구슬'];
const buildDetails=['추가 구슬 2개가 다른 각도로 튕겨요','패들에서 0.6초마다 추가 구슬 발사','패들이 넓어져 가장자리 공도 받아요','짝구슬과 6초간 방전 · 사이 벽돌에 1타'];
const tileColors={normal:['#65cfc3','#939edc'],double:'#f4ca72',triple:'#e882ab',strong:'#ef9470',weak:'#cee4dc',seed:'#a8dc84'};
const limit=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export function openBricks(host:HTMLElement,leave:()=>void){
  host.innerHTML=`<button class="store-back" data-back>← 게임 가게</button><h1>씨앗 벽돌깨기</h1>
    <div class="blast-hud greenhouse-hud"><div data-hud><span>온실 <b data-stage></b></span><span>점수 <b data-score></b></span><span>남은 수확 <b data-left></b></span><span aria-label="남은 목숨">♥ <b data-lives></b></span></div><button data-pause hidden>일시정지</button></div>
    <div class="brick-status"><strong data-build></strong><small class="brick-key">${[['1타',tileColors.weak],['2타',tileColors.normal[0]],['3타',tileColors.double],['4타',tileColors.triple],['5타',tileColors.strong],['씨앗',tileColors.seed]].map(([text,color])=>`<span style="--swatch:${color}">${text}</span>`).join('')}</small></div>
    <div class="brick-field blast-field" data-ready><canvas tabindex="0" aria-label="좌우 드래그 또는 방향키로 공을 받아 주세요"></canvas>
    <div class="blast-cover"><div><h2>온실을 꽃피워!</h2><p>패들 끝으로 세 번 받으면 구슬 +1. 푸른 자석을 받으면 다음 구슬을 직접 조준할 수 있어.</p><button class="primary" data-go>온실 열기</button></div></div></div>
    <div class="brick-controls" hidden><input type="range" min="0" max="360" value="180" aria-label="패들 위치"><button type="button" data-fire hidden>발사</button><button type="button" data-quake title="벽돌 12개 수확 후 온실당 한 번 사용">지진 0/12</button></div><p data-info aria-live="polite"></p>`;
  const get=<T extends HTMLElement>(s:string)=>host.querySelector<T>(s)!;
  const canvas=get<HTMLCanvasElement>('canvas'),c=canvas.getContext('2d')!,info=get('[data-info]');
  const counters=[get('[data-stage]'),get('[data-score]'),get('[data-left]'),get('[data-lives]')];
  const cover=get('.blast-cover'),go=get('[data-go]'),pause=get('[data-pause]');
  const controls=get('.brick-controls'),slider=get<HTMLInputElement>('.brick-controls input'),fire=get<HTMLButtonElement>('[data-fire]');
  let state:'ready'|'play'|'pause'|'choose'|'over'='ready',x=180,target=x,stage=1,lives=3,score=0,best=0,time=0,serve=0,last=0,frame=0;
  const picker=document.createElement('div');
  picker.className='brick-picker';picker.hidden=true;picker.setAttribute('role','group');picker.setAttribute('aria-label','증강 선택');
  picker.innerHTML=buildNames.map((name,i)=>`<button type="button" data-pick="${i}"><i aria-hidden="true"></i><span><b>${name}</b><small>${buildDetails[i]}</small></span></button>`).join('');
  go.after(picker);
  let drag:number|undefined;
  const keys=new Set<string>(),balls:Ball[]=[],bricks:Brick[]=[],drops:{x:number,y:number,magnet:boolean}[]=[];
  let armed=false,held:Ball|undefined,heading=0,releaseAt=0,dropCount=0,quota=0,remaining=0;
  const gates=[{x:0,y:0},{x:0,y:0}];
  const bolts:{x:number,y:number,dx:number,dy:number}[]=[];
  let pulseAt=-1;
  const quake=get<HTMLButtonElement>('[data-quake]');
  let quakeAt=-10,quakeUsed=false;
  let waveTiles:Brick[]=[];
  quake.onclick=()=>{
    if(state!=='play'||quakeUsed||quota-remaining<12)return;
    quakeUsed=true;quakeAt=time;
    waveTiles=bricks.slice().sort((a,b)=>a.y-b.y);
    playCue('rumble');info.textContent='지진! 충격파가 닿는 벽돌마다 1타';
    canvas.focus({preventScroll:true});
  };
  function release(){
    if(!held||state!=='play')return;
    const speed=Math.hypot(held.vx,held.vy);
    held.vx=Math.sin(heading)*speed;held.vy=-Math.cos(heading)*speed;
    bloom(held.x,held.y,'#9ceeff');held=undefined;playCue('jump');
  }
  fire.onclick=release;
  slider.oninput=()=>{if(state==='play'){if(held)heading=(slider.valueAsNumber/W*2-1)*1.22;else target=slider.valueAsNumber;}};
  const petals:{x:number,y:number,dx:number,dy:number,life:number,color:string}[]=[];
  const columns:Brick[][]=Array.from({length:24},()=>[]);
  const bumpers=[{x:92,y:153,hit:-2},{x:268,y:201,hit:-2}];
  const flashes:{x:number,y:number,at:number}[]=[];
  let chain=0,chainAt=-2,chimeAt=-1;
  let nextVolley=0,shotNo=0;
  let charge=0,build=-1,buildUntil=0,half=35;
  let hitTime=-1,hitOffset=0,edgeCharge=0;
  let splitAt=-1,splitX=0;
  const dirtyTiles=new Set<Brick>();
  const wall=document.createElement('canvas'),wallBrush=wall.getContext('2d')!;
  const scenery=document.createElement('canvas'),sky=scenery.getContext('2d')!;
  let skySeason=-1;
  let wallDirty=true;
  const buildLabel=get('[data-build]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{best=Number(localStorage.getItem('turtle-greenhouse-best'))||0;}catch{/* Session record. */}
  function ball(px:number,py:number,angle:number,speed:number):Ball{
    return {x:px,y:py,vx:Math.sin(angle)*speed,vy:-Math.cos(angle)*speed,trail:[]};
  }
  function splitExtras(){
    const source=balls[0];if(!source)return;
    const heading=Math.atan2(source.vx,-source.vy),speed=Math.hypot(source.vx,source.vy);
    for(const spread of [-.52,.52]){
      const extra=ball(source.x,source.y,heading+spread,speed);
      // Glancing shots still need vertical movement to return to play.
      if(Math.abs(extra.vy)<speed*.24){extra.vy=(Math.sign(extra.vy)||-1)*speed*.24;extra.vx=Math.sign(extra.vx)*Math.sqrt(speed*speed-extra.vy*extra.vy);}
      extra.echo=true;balls.push(extra);
    }
  }
  picker.onclick=e=>{
    const choice=(e.target as Element).closest<HTMLButtonElement>('button[data-pick]');
    if(state!=='choose'||!choice)return;
    build=Number(choice.dataset.pick);charge=0;buildUntil=time+6;
    if(build===0)splitExtras();
    if(build===3&&balls.length===1){const b=balls[0];balls.push({...ball(b.x,b.y,Math.atan2(b.vx,-b.vy)+.42,Math.hypot(b.vx,b.vy)),echo:true});}
    nextVolley=time;shotNo=0;
    half=build===2?55:35;
    state='play';picker.hidden=true;go.hidden=false;cover.hidden=true;pause.hidden=false;
    info.textContent=buildNames[build]+' 발동 · 6초';last=performance.now();canvas.focus({preventScroll:true});playCue('star');
  };
  function plant(){
    waveTiles.length=0;quakeAt=-10;quakeUsed=false;
    held=undefined;armed=false;dropCount=0;bolts.length=0;pulseAt=-1;
    hitTime=splitAt=-1;
    wallDirty=true;
    bricks.length=drops.length=balls.length=flashes.length=0;chain=0;chainAt=-2;serve=1.15;
    for(const col of columns)col.length=0;
    for(const bumper of bumpers)bumper.hit=-2;
    dirtyTiles.clear();
    const rows=Math.min(45,37+stage),pitch=(W-BW-3*laneGap)/(cols-1);
    const layout=(stage-1)%3,cuts=[[12,24,36],[9,23,37],[14,22,32]][layout];
    for(let i=0;i<2;i++){
      const col=cuts[i*2],row=(i===0?28:14)+layout;
      gates[i].x=col*pitch+(i*2+1)*laneGap-(pitch-BW+laneGap)/2;
      gates[i].y=row*5.7+Math.floor(row/7)*crossGap+BH/2;
    }
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      // Three stepped mouths narrow into the vertical lanes, leaving the outer wall flush.
      const fromBottom=rows-1-row;
      if(fromBottom<2 && cuts.some(edge=>col===edge-(row%2)))continue;
      const px=col*pitch+cuts.filter(edge=>col>=edge).length*laneGap,py=row*5.7+Math.floor(row/7)*crossGap;
      if(gates.some(p=>Math.hypot(px+BW/2-p.x,py+BH/2-p.y)<10))continue;
      if(bumpers.some(p=>Math.hypot(px+BW/2-p.x,py+BH/2-p.y)<17))continue;
      const id=row*cols+col,level=(Math.abs(col-(cols-1)/2)+Math.abs(row%16-7.5)*1.4+stage*2)%23;
      const hp=level<2?5:level<6?4:level<13?3:2;
      const brick={x:px,y:py,tone:(col+row)%2,hp,seed:(id+stage)%67===3,index:bricks.length};
      bricks.push(brick);columns[Math.floor(px/16)].push(brick);
    }
    quota=remaining=Math.min(bricks.length,48+stage*12);
    info.textContent=gardens[layout]+' · 벽돌 '+quota+'개 수확하면 다음 온실 · 링은 맞은편 통로로 연결돼';
  }
  function overlay(title:string,desc:string,action:string){
    controls.hidden=true;
    cover.hidden=false;cover.querySelector('h2')!.textContent=title;cover.querySelector('p')!.textContent=desc;
    go.textContent=action;pause.hidden=true;keys.clear();drag=undefined;go.focus({preventScroll:true});
  }
  function suspend(){if(state==='play'){state='pause';overlay('잠깐 쉬는 중','온실에서 다시 만나요.','계속하기');}}
  function bloom(px:number,py:number,color:string){
    for(let i=0;i<(reduced?1:4)&&petals.length<210;i++){const a=Math.random()*7;petals.push({x:px,y:py,dx:Math.cos(a)*80,dy:Math.sin(a)*80-16,life:.42,color});}
  }
  function strike(k:Brick,b:{x:number,y:number},seismic=false){
    dirtyTiles.add(k);k.hp--;
    if(!seismic){chain=time-chainAt<.55?chain+1:1;chainAt=time;flashes.push({x:b.x,y:b.y,at:time});}
    if(!k.hp){
      const last=bricks.pop()!;
      if(last!==k){bricks[k.index]=last;last.index=k.index;}
      const col=columns[Math.floor(k.x/16)];col.splice(col.indexOf(k),1);
      score+=10;bloom(k.x+BW/2,k.y+BH/2,colors[k.tone][0]);
      remaining--;
      if(k.seed||remaining===quota-3)drops.push({x:k.x+BW/2,y:k.y+BH/2,magnet:dropCount++%2===0});
    }
    if(!seismic&&time>=chimeAt){playCue(k.hp?'parry':'pickup',.78+Math.min(chain,16)*.032);chimeAt=time+.075;}
  }
  function tick(dt:number){
    time+=dt;
    const front=base-(time-quakeAt)*520;
    while(waveTiles.length&&waveTiles[waveTiles.length-1].y>=front){
      const k=waveTiles.pop()!;
      if(k.hp>0)strike(k,k,true);
    }
    const active=time<buildUntil?build:-1;
    if((build===0||build===1||build===3)&&active<0){
      // If the original was lost, keep one surviving ball when the bonus ends.
      if(held)held.echo=false;
      if(balls.length&&balls.every(b=>b.echo))balls[0].echo=false;
      for(let i=balls.length-1;i>=0;i--)if(balls[i].echo)balls.splice(i,1);
      build=-1;
    }
    half=active===2?55:35;
    const axis=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
    if(held){heading=limit(heading+axis*dt*2,-1.22,1.22);if(time>=releaseAt)release();}
    else target=limit(target+325*dt*axis,half,W-half);
    x+=limit(target-x,-dt*920,dt*920);
    if(serve>0){
      serve-=dt;if(serve<=0){balls.push(ball(x,base-9,x<W/2?.28:-.28,245+Math.min(75,stage*6)));if(active===0)splitExtras();}
    }
    if(active===1&&time>=nextVolley&&serve<=0){
      nextVolley=time+.6;
      const extra=ball(x,base-9,[-.32,.13,.32,-.13][shotNo++%4],265);
      extra.echo=true;balls.push(extra);
    }
    let newborn:Ball|undefined;
    for(const b of balls){
      if(b===held){b.x=x;b.y=base-R-1;continue;}
      const ox=b.x,oy=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;
      if(b.x<R||b.x>W-R){b.x=limit(b.x,R,W-R);b.vx=b.x===R?Math.abs(b.vx):-Math.abs(b.vx);}
      if(b.y<R){b.y=R;b.vy=Math.abs(b.vy);}
      if(b.vy>0&&oy+R<=base+1&&b.y+R>=base&&Math.abs(b.x-x)<=half+R){
        const offset=limit((b.x-x)/half,-1,1),speed=Math.min(340,Math.hypot(b.vx,b.vy)+2);
        const angle=Math.abs(offset)<.07?(b.vx>=0?.08:-.08):offset*1.12;
        hitTime=time;hitOffset=offset;
        b.vx=Math.sin(angle)*speed;b.vy=-Math.cos(angle)*speed;b.y=base-R;playCue('jump',.72);
        if(armed&&!held){armed=false;held=b;target=x;b.x=x;b.trail.length=0;heading=0;releaseAt=time+5;info.textContent='구슬 포획! 슬라이더로 조준 후 발사 · 화면에서는 목표를 눌렀다 떼기';continue;}
        if(Math.abs(offset)>=edgeZone){
          edgeCharge=Math.min(3,edgeCharge+1);
          if(edgeCharge===3&&!newborn&&balls.filter(v=>!v.echo).length<9){
            newborn=ball(b.x,b.y,angle-Math.sign(angle)*.5,speed);
            splitX=b.x;splitAt=time;
            edgeCharge=0;bloom(b.x,base,'#ffe399');playCue('pickup',1.25);
            info.textContent='끝받기 성공! 구슬 +1';
          }
        }
      }
      for(const p of bumpers){
        const dx=b.x-p.x,dy=b.y-p.y,dist=Math.hypot(dx,dy),radius=6+R;
        if(dist<=0||dist>=radius)continue;
        const nx=dx/dist,ny=dy/dist,dot=b.vx*nx+b.vy*ny;
        if(dot<0){b.vx-=2*dot*nx;b.vy-=2*dot*ny;p.hit=time;}
        b.x=p.x+nx*radius;b.y=p.y+ny*radius;
      }
      if(time>=(b.warpUntil??0)){
        const entry=gates.findIndex(p=>Math.hypot(p.x-b.x,p.y-b.y)<4.2);
        if(entry>=0){const p=gates[1-entry];bloom(b.x,b.y,'#ae9fff');b.x=p.x;b.y=p.y;b.warpUntil=time+.45;b.trail.length=0;bloom(p.x,p.y,'#8af8e2');continue;}
      }
      const first=Math.max(0,Math.floor((b.x-R-BW)/16)),end=Math.min(columns.length-1,Math.floor((b.x+R)/16));
      contact:for(let col=first;col<=end;col++)for(const k of columns[col]){
        if(b.x+R<k.x||b.x-R>k.x+BW||b.y+R<k.y||b.y-R>k.y+BH)continue;
        if(ox+R<=k.x && b.vx>0){b.x=k.x-R;b.vx=-b.vx;}
        else if(ox-R>=k.x+BW && b.vx<0){b.x=k.x+BW+R;b.vx=-b.vx;}
        else if(oy+R<=k.y && b.vy>0){b.y=k.y-R;b.vy=-b.vy;}
        else if(oy-R>=k.y+BH && b.vy<0){b.y=k.y+BH+R;b.vy=-b.vy;}
        else continue;
        strike(k,b);
        if(active<0)charge=Math.min(12,charge+1);
        break contact;
      }
    }
    if(newborn)balls.push(newborn);
    if(active===3&&time-pulseAt>=.36){
      pulseAt=time;bolts.length=0;
      const hit=new Set<Brick>();
      for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
        const a=balls[i],b=balls[j],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
        if(a===held||b===held||len<5||len>84)continue;
        bolts.push({x:a.x,y:a.y,dx,dy});
        const lo=Math.max(0,Math.floor((Math.min(a.x,b.x)-BW)/16)),hi=Math.min(columns.length-1,Math.floor(Math.max(a.x,b.x)/16));
        for(let col=lo;col<=hi;col++)for(const k of columns[col]){
          // Clip the actual bolt segment against the tile on both axes.
          const tx=dx?[(k.x-a.x)/dx,(k.x+BW-a.x)/dx]:null;
          const ty=dy?[(k.y-a.y)/dy,(k.y+BH-a.y)/dy]:null;
          if(!tx&&(a.x<k.x||a.x>k.x+BW)||!ty&&(a.y<k.y||a.y>k.y+BH))continue;
          if(Math.max(0,tx?Math.min(...tx):0,ty?Math.min(...ty):0)<=Math.min(1,tx?Math.max(...tx):1,ty?Math.max(...ty):1))hit.add(k);
        }
      }
      for(const k of hit)strike(k,{x:k.x+BW/2,y:k.y+BH/2});
    }
    for(let i=balls.length-1;i>=0;i--)if(balls[i].y>H+10)balls.splice(i,1);
    for(let i=drops.length-1;i>=0;i--){
      const d=drops[i];d.y+=dt*124;
      if(d.y>base-8&&d.y<base+14&&Math.abs(d.x-x)<half+6){
        if(d.magnet){armed=true;drops.splice(i,1);bloom(x,base,'#9ceeff');playCue('pickup');info.textContent='자석 장착 · 다음 공을 5초간 잡을 수 있어';continue;}
        const speed=245+Math.min(75,stage*6);
        for(const angle of [-.56,.56])if(balls.filter(b=>!b.echo).length<9)balls.push(ball(x,base-10,angle,speed));
        score+=25;drops.splice(i,1);playCue('star');info.textContent='씨앗 개화! 멀티볼 +2';bloom(x,base,'#d1ef95');
      }else if(d.y>H)drops.splice(i,1);
    }
    for(let i=petals.length-1;i>=0;i--){const p=petals[i];p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=dt*65;p.life-=dt;if(p.life<=0)petals.splice(i,1);}
    while(flashes.length&&time-flashes[0].at>.14)flashes.shift();
    if(remaining<=0&&!waveTiles.length){score+=100*stage;stage++;plant();playCue('star');}
    else if(bricks.length&&!balls.length&&serve<=0){
      lives--;drops.length=0;
      if(lives){serve=1.15;info.textContent='남은 하트 '+lives+'개 · 다시 받아 보자!';}
      else{state='over';best=Math.max(best,score);try{localStorage.setItem('turtle-greenhouse-best',String(best));}catch{/* Session record. */}
        overlay('오늘의 온실 마감',stage+'번째 온실 · '+score+'점 · 최고 '+best+'점','다시 열기');}
    }
  }
  function choose(){
    state='choose';keys.clear();drag=undefined;
    cover.querySelector('h2')!.textContent='증강을 골라!';
    cover.querySelector('p')!.textContent='선택한 효과가 6초간 유지돼.';
    go.hidden=true;picker.hidden=false;cover.hidden=false;pause.hidden=true;
    picker.querySelector('button')!.focus({preventScroll:true});
  }
  function oval(px:number,py:number,rx:number,ry:number,fill:string,angle=0){
    c.fillStyle=fill;c.beginPath();c.ellipse(px,py,rx,ry,angle,0,7);c.fill();
  }
  function flower(px:number,py:number,brush=c){
    for(let i=0;i<5;i++){const a=i*2*Math.PI/5;brush.fillStyle='#fff5d6';brush.beginPath();brush.ellipse(px+Math.cos(a)*3.5,py+Math.sin(a)*3.5,2.5,2,a,0,7);brush.fill();}
    brush.fillStyle='#cc794b';brush.beginPath();brush.arc(px,py,2.4,0,7);brush.fill();
  }
  function drawGarden(season:number){
    if(skySeason!==season||scenery.width!==canvas.width||scenery.height!==canvas.height){
      skySeason=season;scenery.width=canvas.width;scenery.height=canvas.height;
      sky.setTransform(scenery.width/W,0,0,scenery.height/H,0,0);
      const moonX=[259,85,228][season],moonY=278;
      const mist=sky.createRadialGradient(moonX,moonY,4,moonX,moonY,86);
      mist.addColorStop(0,['#a6e8ce31','#c4bdff38','#ffb39438'][season]);mist.addColorStop(1,'#b6d7cd00');
      sky.fillStyle=mist;sky.fillRect(moonX-86,moonY-86,172,172);
      sky.fillStyle=['#b4e0ce64','#c9c5f57a','#ffd2b078'][season];
      sky.beginPath();sky.arc(moonX,moonY,13,0,Math.PI*2);sky.fill();
      for(let layer=0;layer<2;layer++){
        sky.beginPath();sky.moveTo(0,H);
        for(let px=0;px<=W;px+=4){
          const py=327+layer*20+10*Math.sin(px/48+season+layer)+6*Math.cos(px/26-layer);
          sky.lineTo(px,py);
        }
        sky.lineTo(W,H);sky.closePath();sky.fillStyle=layer?'#0b202bbb':'#31505c70';sky.fill();
      }
      for(let n=0;n<52;n++){
        const px=(n*79+23)%W,py=233+(n*43)%111;
        sky.fillStyle=n%5?'#afd6ce48':'#f6d89580';sky.fillRect(px,py,n%5?.8:1.4,1);
      }
      for(const side of [-1,1])for(let stem=0;stem<4;stem++){
        sky.save();sky.translate(side===1?0:W,base+27);sky.scale(side,1);
        const tipX=8+stem*7,tipY=-79+stem*13;
        sky.strokeStyle='#547e7777';sky.lineWidth=.8;sky.beginPath();sky.moveTo(4,0);sky.quadraticCurveTo(tipX+3,tipY*.53,tipX,tipY);sky.stroke();
        for(let leaf=1;leaf<7;leaf++){
          const t=leaf/7,sign=leaf%2?1:-1,px=4+(tipX-4)*t+3*Math.sin(t*Math.PI),py=tipY*t;
          sky.beginPath();sky.moveTo(px,py);sky.quadraticCurveTo(px+sign*9,py-1,px+sign*10,py-9);
          sky.quadraticCurveTo(px+sign*3,py-8,px,py);sky.fillStyle=stem%2?'#436e675e':'#63817b55';sky.fill();
        }
        sky.restore();
      }
    }
    c.drawImage(scenery,0,0,W,H);
  }
  function draw(){
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    const season=(stage-1)%3;
    const g=c.createRadialGradient(W*.34,70,18,W*.45,120,360);g.addColorStop(0,['#28504f','#44416c','#653f4a'][season]);g.addColorStop(.52,['#122e34','#222843','#362331'][season]);g.addColorStop(1,'#080f1c');
    c.fillStyle=g;c.fillRect(0,0,W,H);
    const glass=c.createLinearGradient(20,0,W-12,H*.38);
    glass.addColorStop(0,'#b1edd100');glass.addColorStop(.29,'#91dab90e');glass.addColorStop(.32,'#c1eac51b');glass.addColorStop(.45,'#70aaac04');glass.addColorStop(1,'#b1edd100');
    c.fillStyle=glass;c.fillRect(0,0,W,H);
    drawGarden(season);
    c.strokeStyle='#72c3ad15';c.lineWidth=1;
    for(let i=-2;i<6;i++){c.beginPath();c.moveTo(i*88,0);c.lineTo(i*88+40,74);c.lineTo(i*88+40,H);c.stroke();}
    for(let i=0;i<16;i++){const side=i%2===0?1:-1,px=side===1?3:W-3,py=H-18-i*20;
      oval(px+side*7,py,12,3,'#548b792a',side*-.6+Math.sin(time*1.4+i)*.055);}
    for(const edge of [2,W-3]){
      c.fillStyle='#456a682e';c.fillRect(edge,8,1,H-24);
      for(let y=22;y<H-16;y+=22){c.fillStyle=y%44===0?'#a9cab455':'#719c9040';c.fillRect(edge===2?edge:edge-2,y,3,1);}
    }
    const full=wallDirty||wall.width!==canvas.width||wall.height!==canvas.height;
    if(full||dirtyTiles.size){
      if(wall.width!==canvas.width||wall.height!==canvas.height){wall.width=canvas.width;wall.height=canvas.height;}
      wallBrush.setTransform(wall.width/W,0,0,wall.height/H,0,0);if(full)wallBrush.clearRect(0,0,W,H);
      for(const k of full?bricks:dirtyTiles){
        if(!full)wallBrush.clearRect(k.x-.45,k.y-.4,BW+.9,BH+.8);
        if(!k.hp)continue;
        wallBrush.fillStyle=k.seed?tileColors.seed:k.hp===5?tileColors.strong:k.hp===4?tileColors.triple:k.hp===3?tileColors.double:k.hp===2?tileColors.normal[k.tone]:tileColors.weak;
        wallBrush.fillRect(k.x,k.y,BW,BH);
      }
      wallDirty=false;dirtyTiles.clear();
    }
    const quakeAge=time-quakeAt;
    const shake=!reduced&&quakeAge<.78?Math.sin(quakeAge*85)*(1-quakeAge/.78)*2:0;
    c.drawImage(wall,0,shake,W,H);
    if(quakeAge<.82){
      const y=base-quakeAge*520,band=c.createLinearGradient(0,y-3,0,y+34);
      band.addColorStop(0,'#ffd18b00');band.addColorStop(.13,'#ffdc9c99');band.addColorStop(1,'#ffba7100');
      c.fillStyle=band;c.fillRect(0,y-3,W,37);
      c.beginPath();for(let px=0;px<=W;px+=6){const py=y+Math.sin(px*.13+quakeAge*12)*2;c.lineTo(px,py);}
      c.strokeStyle='#fff0be';c.lineWidth=1.4;c.stroke();
    }
    if(state!=='ready')for(let i=0;i<gates.length;i++){
      const p=gates[i],ink=i?'#bca6ff':'#79f2dc',phase=(reduced?0:time)*1.8+i;
      oval(p.x,p.y,7,7,'#0b192a');oval(p.x,p.y,3,3,ink);
      c.strokeStyle=ink;c.lineWidth=1.3;
      for(let n=0;n<3;n++){const a=phase+n*Math.PI*2/3;c.beginPath();c.arc(p.x,p.y,6,a,a+1.4);c.stroke();}
    }
    if(time-pulseAt<.22){
      c.save();c.lineJoin='round';c.globalAlpha=1-(time-pulseAt)/.22;
      for(const z of bolts){
        const len=Math.hypot(z.dx,z.dy);c.beginPath();c.moveTo(z.x,z.y);
        for(let i=1;i<6;i++){const t=i/6,w=(reduced?0:1)*(i%2?1:-1)*Math.min(2,len/12);c.lineTo(z.x+z.dx*t-z.dy/len*w,z.y+z.dy*t+z.dx/len*w);}
        c.lineTo(z.x+z.dx,z.y+z.dy);c.strokeStyle='#56baff77';c.lineWidth=4;c.stroke();c.strokeStyle='#e1ffff';c.lineWidth=1.2;c.stroke();
      }
      c.restore();
    }
    for(const p of bumpers){
      const age=time-p.hit;
      oval(p.x,p.y,7.2,7.2,'#192b35');oval(p.x,p.y,6,6,'#ecc67f');oval(p.x,p.y,4.2,4.2,'#746049');
      oval(p.x-1,p.y-1.2,2.6,2.6,'#ffe7a4');
      if(!reduced&&age<.26){c.globalAlpha=1-age/.26;c.strokeStyle='#ffd889';c.lineWidth=1;c.beginPath();c.arc(p.x,p.y,7+age*36,0,7);c.stroke();}
      c.globalAlpha=1;
    }
    if(!reduced)for(const f of flashes){
      const t=(time-f.at)/.14;c.globalAlpha=.85*(1-t);c.strokeStyle='#fff3c9';c.lineWidth=.9;
      c.beginPath();c.arc(f.x,f.y,2+t*5,0,7);c.stroke();
    }
    c.globalAlpha=1;
    if(chain>=8&&time-chainAt<.8){
      c.globalAlpha=Math.min(1,(.8-time+chainAt)*5);c.fillStyle='#ffe6a4';c.textAlign='center';
      c.font='bold 19px system-ui';c.fillText(chain+' 연쇄',W/2,335);c.globalAlpha=1;
    }
    for(const p of petals){c.globalAlpha=Math.min(1,p.life*4);oval(p.x,p.y,3,1.5,p.color,p.life*7);}c.globalAlpha=1;
    for(const d of drops){
      if(!d.magnet){oval(d.x,d.y,9,9,'#416c51');flower(d.x,d.y);continue;}
      oval(d.x,d.y,9,9,'#183f58');c.strokeStyle='#8eeeff';c.lineWidth=2.5;c.beginPath();
      c.moveTo(d.x-3.5,d.y-4);c.arc(d.x,d.y,3.5,Math.PI,0,true);c.lineTo(d.x+3.5,d.y-4);c.stroke();
    }
    if(held){
      const distance=72,t=limit((releaseAt-time)/5,0,1);
      for(let i=1;i<=9;i++){const d=i*distance/9;oval(x+Math.sin(heading)*d,base-R-1-Math.cos(heading)*d,1.5,1.5,'#adeeff');}
      c.strokeStyle='#a9f5ff';c.lineWidth=2;c.beginPath();c.arc(x,base-R-1,7,-Math.PI/2,-Math.PI/2+t*2*Math.PI);c.stroke();
    }
    for(const b of balls){
      b.trail.push({x:b.x,y:b.y});if(b.trail.length>5)b.trail.shift();
      if(!reduced&&b.trail.length>1){
        c.lineCap='round';
        for(let i=1;i<b.trail.length;i++){
          const a=b.trail[i-1],z=b.trail[i];c.strokeStyle=(b.echo?'rgba(91,230,217,':'rgba(255,194,102,')+i*.10+')';
          c.lineWidth=i*.8;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(z.x,z.y);c.stroke();
        }
      }
    }
    if(serve>0&&state==='play'){
      const direction=x<W/2?.28:-.28;
      for(let i=1;i<=6;i++){
        const d=i*7;
        oval(x+Math.sin(direction)*d,base-9-Math.cos(direction)*d,1,1,'#e9db9e88');
      }
    }
    for(const b of serve>0?[{x,y:base-10}]:balls){
      oval(b.x,b.y,R+2,R+2,'#17202c99');oval(b.x,b.y,R+.6,R+.6,'echo' in b&&b.echo?'#65f0df':'#ffb25e');
      oval(b.x-.35,b.y-.55,R-.45,R-.45,'#ffe6ac');oval(b.x-1,b.y-1.2,.9,.9,'#fff');
    }
    const left=x-half,width=half*2;
    const glow=c.createRadialGradient(x,base,1,x,base,half+12);
    glow.addColorStop(0,armed||held?'#40d9ff55':'#5ee4c522');glow.addColorStop(1,'#52dbda00');
    c.fillStyle=glow;c.fillRect(left-12,base-half-12,width+24,width+24);
    const metal=c.createLinearGradient(0,base,0,base+7);
    metal.addColorStop(0,'#e4fff6');metal.addColorStop(.18,'#8addce');metal.addColorStop(.44,'#406c76');metal.addColorStop(1,'#203844');
    c.fillStyle='#080e18';c.fillRect(left,base+2,width,6);
    c.fillStyle=metal;c.fillRect(left,base,width,6);
    const tip=half*(1-edgeZone);c.fillStyle='#e9b96f';c.fillRect(left,base,tip,3);c.fillRect(left+width-tip,base,tip,3);
    for(let i=0;i<3;i++){c.fillStyle=i<edgeCharge||time-splitAt<.3?'#ffe092':'#223e48';c.fillRect(x-9+i*7,base+2.5,4.5,2);}
    c.fillStyle='#f4fff4';c.fillRect(x-1,base,2,2);
    const age=time-hitTime;
    if(!reduced&&age>=0&&age<.24){
      c.save();c.beginPath();c.rect(left,base,width,5);c.clip();
      const hx=x+half*hitOffset,spread=3+age*80;
      c.globalAlpha=1-age/.24;c.fillStyle='#fff5cd';
      c.fillRect(hx-spread,base,spread*2,1.5);c.restore();
    }
    if(time-splitAt<.8){
      const t=(time-splitAt)/.8;
      c.save();c.globalAlpha=Math.min(1,(1-t)*3);c.fillStyle='#ffe5a4';c.textAlign='center';c.font='bold 12px system-ui';
      c.fillText('구슬 +1',limit(splitX,30,W-30),base+25-(reduced?0:t*6));c.restore();
    }
    if(quota){
      c.save();c.font='600 10px system-ui';c.textAlign='left';c.fillStyle='#aecac8';
      c.fillText(gardens[season],12,H-10);
      c.fillStyle='#30464f';c.fillRect(76,H-15,W-90,3);
      c.fillStyle=['#83dec4','#b3b3ff','#f6ae93'][season];c.fillRect(76,H-15,(W-90)*limit(1-remaining/quota,0,1),3);c.restore();
    }
    [stage,score,Math.max(0,remaining),lives].forEach((v,i)=>{const n=String(v);if(counters[i].textContent!==n)counters[i].textContent=n;});
    controls.hidden=state!=='play';fire.hidden=!held;
    quake.disabled=quakeUsed||quota-remaining<12;
    const quakeLabel=quakeUsed?'지진 소진':quake.disabled?'지진 '+(quota-remaining)+'/12':'지진 발동';
    if(quake.textContent!==quakeLabel)quake.textContent=quakeLabel;
    slider.setAttribute('aria-label',held?'발사 각도':'패들 위치');
    slider.value=String(held?(heading/1.22+1)*W/2:target);
    const buildText=held?'조준 · '+Math.ceil(releaseAt-time)+'초':armed?'자석 장착':buildUntil>time?buildNames[build]+' · '+Math.ceil(buildUntil-time)+'초':'증강 충전 '+charge+'/12';
    if(buildLabel.textContent!==buildText)buildLabel.textContent=buildText;
  }
  function loop(now:number){
    if(state==='play'){
      let dt=Math.min(.08,(now-last)/1000);
      while(dt>0&&state==='play'){const step=Math.min(dt,1/120);tick(step);if(state==='play'&&charge>=12)choose();dt-=step;}draw();
    }
    last=now;frame=requestAnimationFrame(loop);
  }
  const obs=new ResizeObserver(()=>{const r=canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio);canvas.width=Math.max(1,Math.round(r.width*d));canvas.height=Math.max(1,Math.round(r.height*d));draw();});obs.observe(canvas);
  const aim=(e:PointerEvent)=>{const r=canvas.getBoundingClientRect(),px=(e.clientX-r.left)*W/r.width;
    if(held)heading=limit(Math.atan2(px-x,Math.max(4,base-(e.clientY-r.top)*H/r.height)),-1.22,1.22);
    else target=limit(px,half,W-half);};
  canvas.onpointerdown=e=>{if(state!=='play'||!e.isPrimary)return;drag=e.pointerId;canvas.setPointerCapture(drag);aim(e);canvas.focus({preventScroll:true});};
  canvas.onpointermove=e=>{if(e.pointerId===drag)aim(e);};
  canvas.onpointerup=e=>{if(e.pointerId===drag&&held){aim(e);release();}drag=undefined;};
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=undefined;};
  canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();keys.add(e.code);}if(e.code==='Space'){e.preventDefault();release();}if(e.code==='Escape')suspend();};
  canvas.onkeyup=e=>{keys.delete(e.code);};canvas.onblur=()=>keys.clear();
  go.onclick=()=>{if(state!=='pause'){score=time=charge=edgeCharge=buildUntil=0;build=-1;half=35;lives=3;stage=1;x=target=W/2;petals.length=0;plant();}
    state='play';cover.hidden=true;get('.brick-field').removeAttribute('data-ready');pause.hidden=false;last=performance.now();canvas.focus({preventScroll:true});};
  pause.onclick=suspend;get('[data-back]').onclick=leave;
  const visibility=()=>{if(document.hidden)suspend();};document.addEventListener('visibilitychange',visibility);window.addEventListener('blur',suspend);
  info.textContent='최고 '+best+'점 · 드래그 또는 ← →';frame=requestAnimationFrame(loop);
  return ()=>{cancelAnimationFrame(frame);obs.disconnect();window.removeEventListener('blur',suspend);document.removeEventListener('visibilitychange',visibility);host.replaceChildren();};
}
