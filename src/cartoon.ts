import bodyUrl from "./turtle-body.png";
import crawlUrl from "./turtle-crawl.png";
import { drawProp } from "./shopProps";
import { isFieldObject } from "./fieldObjects";
import { motion, gaitNames, jumpPose } from "./motion";
import { isFlying, type Game } from "./game";

export class Cartoon {
  canvas = document.createElement("canvas");
  private c = this.canvas.getContext("2d")!;
  private w = 0;
  private h = 0;
  private body = new Image();
  private crawlBody = new Image();
  private lastFrame?: Game;
  constructor(host: HTMLElement) {
    host.append(this.canvas);
    this.body.onload = () => { if (this.lastFrame) this.render(this.lastFrame); };
    this.body.src = bodyUrl;
    this.crawlBody.onload = this.body.onload;
    this.crawlBody.src = crawlUrl;
  }
  resize(w: number, h: number) { this.w = w; this.h = h; const d = Math.min(devicePixelRatio, 2); this.canvas.width = w*d; this.canvas.height = h*d; this.canvas.style.width = `${w}px`; this.canvas.style.height = `${h}px`; this.c.setTransform(d,0,0,d,0,0); }
  render(g: Game) {
    this.lastFrame = g;
    const c=this.c,w=this.w,h=this.h,ground=h*.76,scale=Math.min(w / (w < 540 ? 760 : 900), h / 400), turtleX=w*.18;
    const region = landscape(g.scenerySeed, g.distance);
    if (!w || !h) return;
    const sky=c.createLinearGradient(0,0,0,ground);
    sky.addColorStop(0,region.sky); sky.addColorStop(1,"#fff0cf");
    c.fillStyle=sky; c.fillRect(0,0,w,h);
    const sunX=w*.74, sunY=h*.21, radius=h*.065;
    const halo=c.createRadialGradient(sunX,sunY,0,sunX,sunY,radius*3);
    halo.addColorStop(0,"#fff8ce"); halo.addColorStop(1,"#fff2b800");
    c.fillStyle=halo; c.fillRect(sunX-radius*3,sunY-radius*3,radius*6,radius*6);
    c.fillStyle="#fff6cd"; c.beginPath(); c.arc(sunX,sunY,radius,0,Math.PI*2); c.fill();
    // Wisps share world coordinates so their spacing survives a resize.
    const drift=g.distance*.04+g.time*3;
    for(let cell=Math.floor(drift/330)-1;cell<(drift+w/scale)/330+1;cell++){
      const x=(cell*330-drift)*scale;
      const y=h*(.16+.055*Math.sin(cell*1.7));
      c.save(); c.translate(x,y); c.scale(scale,scale);
      c.fillStyle="#fff9e5ba"; c.beginPath(); c.moveTo(-45,6);
      c.bezierCurveTo(-42,-1,-33,-5,-24,-4); c.bezierCurveTo(-16,-26,7,-27,18,-10);
      c.bezierCurveTo(34,-15,39,-7,45,-3); c.quadraticCurveTo(64,-3,68,6);
      c.quadraticCurveTo(4,13,-45,6); c.fill(); c.restore();
    }
    // A continuous ridge scrolls more slowly than the nearby farmland.
    c.beginPath(); c.moveTo(0,ground);
    for(let x=0;x<w+10;x+=10){
      const t=(x/scale+g.distance*.075)/130;
      c.lineTo(x,h*(.47+.055*Math.sin(t)+.031*Math.cos(t*2.3)));
    }
    c.lineTo(w,ground); c.closePath(); c.fillStyle=region.hills;
    c.globalAlpha=.46; c.fill(); c.globalAlpha=1;
    c.fillStyle=region.hills;
    for(let i=0;i<6;i++){
      const x=((i*200-g.distance*.18)%(w+180)+(w+180))%(w+180)-80;
      c.beginPath(); c.ellipse(x,h*.55,100,75+(i%3)*18,0,Math.PI,Math.PI*2); c.fill();
      c.beginPath(); c.ellipse(x+90,h*.56,85,60+(i%2)*15,0,Math.PI,Math.PI*2); c.fill();
    }
    const offset = g.distance * .42;
    // Plant rows follow the slope and drift behind the trackside landmarks.
    c.save();c.strokeStyle='#fbebbd';c.lineWidth=Math.max(1,2*scale);c.globalAlpha=.31;
    const fieldY=ground-37*scale,furrow=70*scale;
    for(let row=-2;row<Math.ceil(w/furrow)+3;row++){
      const px=row*furrow-(g.distance*.24*scale)%furrow;
      c.beginPath();c.moveTo(px,fieldY);c.quadraticCurveTo(px+10*scale,fieldY+13*scale,px+47*scale,ground);c.stroke();
    }
    c.restore();
    const first = Math.floor(offset / 260);
    for (let cell = first - 1; cell < first + w / (260 * scale) + 1; cell++) {
      c.save(); c.translate((cell*260-offset)*scale,ground-89*scale);
      c.scale(scale,scale); paintLandmark(c,landmark(g.scenerySeed,cell)); c.restore();
    }
    c.save();c.strokeStyle="#b5c6a4";c.globalAlpha=.22;
    for(let i=0;i<12;i++){
      const x=((i*107-g.distance*(1.1+i%3*.2))%(w+180)+(w+180))%(w+180)-90;
      const y=55+(i*43)%(ground-65);c.lineWidth=i%3+1;c.beginPath();c.moveTo(x,y);c.lineTo(x+25+g.speed*.07,y);c.stroke();
    }c.restore();
    c.fillStyle=region.ground;c.fillRect(0,ground,w,h-ground);
    const soil=c.createLinearGradient(0,ground,0,h);
    soil.addColorStop(0,"#7f503650"); soil.addColorStop(.18,"#fff4bd38"); soil.addColorStop(1,"#80513666");
    c.fillStyle=soil; c.fillRect(0,ground,w,h-ground);
    c.fillStyle="#72874e"; c.fillRect(0,ground,w,5*scale);
    c.fillStyle="#dbe69b"; c.fillRect(0,ground,w,2*scale);
    // Fast foreground marks and slower distant bushes give depth without camera shake.
    c.fillStyle="#bd9f61";
    for(let i=0;i<18;i++){const x=((i*85-g.distance*scale)%(w+85)+(w+85))%(w+85);c.fillRect(x,ground+25+(i%3)*17,28,3);}
    for (const item of [...g.obstacles].sort((a,b)=>Number(b.type==='hole')-Number(a.type==='hole'))) {
      if(item.hit) continue;
      const x=turtleX+item.x*scale;
      if(x>w+100 || x+item.width*scale<0)continue;
      c.save(); c.translate(x, ground-item.y*scale); c.scale(scale,scale);
      if(item.type==='cactus') {
        for(let offset=0;offset<item.width;offset+=42){c.save();c.translate(offset,0);c.scale(Math.min(42,item.width-offset)/48,1);drawProp(c,item.type);c.restore();}
      } else {
        if(item.type!=="hole" && item.type!=="platform")c.scale(item.width/48,isFieldObject(item.type)?item.height/40:1);
        drawProp(c,item.type,false,item.width);
        if(item.type==='hole'){c.fillStyle="#796352";c.fillRect(0,80,item.width,Math.max(0,(h-ground)/scale-80));}
      }
      c.restore();
    }
    const m = motion(g.speed, g.distance);
    const phase = m.phase;
    const stride = Math.sin(phase);
    const oval = (x:number,y:number,rx:number,ry:number,color:string | CanvasGradient) => {
      c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
      c.fillStyle=color; c.fill(); c.strokeStyle="#35483d"; c.lineWidth=2; c.stroke();
    };
    c.save(); c.translate(turtleX,ground); c.scale(scale,scale);
    const below=g.obstacles.filter(o=>o.x<=0&&o.x+o.width>=0);
    const surface=below.reduce((highest,o)=>o.type==='platform'&&o.y<=g.y?Math.max(highest,o.y):highest,-1);
    if(surface>=0||!below.some(o=>o.type==='hole')){
      const height=Math.max(surface,0),spread=1/(1+(g.y-height)/155);
      c.globalAlpha=.10*spread;oval(0,3-height,42*spread,7,'#283e39');
      c.globalAlpha=.19*spread;oval(0,2-height,29*spread,3.8,'#283e39');c.globalAlpha=1;
    }
    c.translate(0,-g.y);
    c.scale(.86,.86);
    if(isFlying(g)) {
      c.save(); c.globalAlpha=.23; oval(0,-38,66,53,"#ffe57b");c.restore();
      for(let i=0;i<5;i++){c.strokeStyle=["#f29986","#edbf67","#a6ce83","#8cc7d0","#b8a4da"][i];c.lineWidth=6;c.beginPath();c.moveTo(-30,-15-i*8);c.lineTo(-130-Math.sin(g.time*15+i)*12,-15-i*8);c.stroke();}
      c.save();
      c.translate(-35, -20);
      c.rotate(.18 + Math.sin(g.time * 5) * .06);
      c.fillStyle = "#e87968";
      c.beginPath(); c.moveTo(12, 0); c.quadraticCurveTo(-35, 14, -76, 42);
      c.lineTo(-58, 5); c.lineTo(-88, -12); c.quadraticCurveTo(-31, -20, 12, 0);
      c.fill(); c.strokeStyle="#a94e49"; c.lineWidth=2; c.stroke();
      c.restore();
    }
    for(let i=0;i<6;i++) {
      const d=(g.distance+i*17)%100;
      c.globalAlpha=m.intensity*(1-d/100)*.4;
      oval(-35-d,2,4+d*.07,3,"#fff4d4");
    }
    c.globalAlpha=g.invulnerable&&Math.floor(g.time*14)%2?.4:1;
    if (this.body.naturalWidth) {
      const airborne = !g.grounded;
      const pose = jumpPose(g);
      c.translate(0, -36);
      c.rotate(pose.flip);
      c.translate(0, 36);
      c.rotate(pose.lean);
      c.scale(1-pose.stretch*.6,1+pose.stretch);
      const crawl = (1 - m.upright) * (airborne ? 0 : 1);
      const lift = airborne ? 0 : Math.abs(stride) * (1 + 3 * m.intensity) * (1 - .7 * crawl);
      const height = 68 + 16 * m.upright;
      const hipY = -10 - 6 * m.upright - lift;
      const stepLength = 8 + 13 * m.intensity;
      const sonic = m.gait === 5;
      const superFlight = isFlying(g);

      // The supporting foot sweeps backward at ground level. The other
      // foot folds up and passes it on the way to the next contact.
      const limb = (angle: number, front: boolean, arm: boolean) => {
        const tuck = .5 + .42 * pose.vertical;
        const swing = airborne ? (front ? 1 : -1) * (arm ? -1 : 1) * tuck : Math.cos(angle);
        const recovery = airborne ? tuck : Math.max(0, -Math.sin(angle));
        const shoulder = arm ? 17 - 10 * crawl : -6 - 25 * crawl;
        const rootY = arm ? hipY - 24 * m.upright : hipY;
        const tipX = shoulder + stepLength * swing * (arm ? 1 - .48 * m.upright : 1);
        const footY = -5 - recovery * (7 + 11 * m.intensity - 3 * crawl);
        const tipY = arm ? footY * (1 - m.upright) + (rootY + 9 - swing * 5) * m.upright : footY;
        const controlX = (shoulder + tipX) / 2 - 7 * recovery;
        const controlY = Math.min(rootY + 8, tipY - 2);
        c.lineCap = "round";
        c.beginPath(); c.moveTo(shoulder,rootY); c.quadraticCurveTo(controlX,controlY,tipX,tipY);
        c.strokeStyle = "#59331b"; c.lineWidth = 13; c.stroke();
        c.strokeStyle = front ? "#e6e9a5" : "#c9d28c"; c.lineWidth = 9; c.stroke();
        c.beginPath(); c.ellipse(tipX+2,tipY,arm ? 7 : 9,5,-.28*swing,0,Math.PI*2);
        c.fillStyle=c.strokeStyle; c.fill(); c.strokeStyle="#59331b"; c.lineWidth=1.8; c.stroke();
      };
      if (!sonic) limb(phase + Math.PI, false, false);
      if (superFlight) {
        c.strokeStyle="#59331b"; c.lineWidth=12; c.lineCap="round";
        for (const arm of [-1, 1]) {
          c.beginPath(); c.moveTo(arm * 20, hipY - 36);
          c.quadraticCurveTo(arm * 30, hipY - 62, 34, hipY - 52);
          c.strokeStyle="#59331b"; c.stroke();
          c.strokeStyle="#e6e9a5"; c.lineWidth=8; c.stroke();
        }
      } else limb(phase, false, true);
      if (!sonic) limb(phase, true, false);
      const img = this.body;
      c.save();
      c.translate(-12 * crawl, 1.5 * crawl);
      c.rotate(crawl * (.32 + .018 * stride));
      const lowPose = this.crawlBody.naturalWidth > 0 && crawl > .42;
      if (!lowPose) {
        c.drawImage(img,img.width*.073,img.height*.063,img.width*.805,img.height*.815,
          -48,hipY-height+3,97,height);
      }
      c.restore();
      if (lowPose) {
        const lowHeight = 47 + 36 * m.upright;
        c.save();
        c.translate(1.2 * stride * crawl, hipY + 2);
        c.rotate(-.09 * m.upright);
        c.drawImage(this.crawlBody,-53,-lowHeight,105,lowHeight);
        c.restore();
      }
      if (!superFlight) limb(phase + Math.PI, true, true);
      if (sonic) {
        c.lineCap="round";
        for(let i=0;i<3;i++){
          c.strokeStyle=["#bf7045","#f2ae59","#ffe5a3"][i]; c.lineWidth=4-i*.7;
          const start=phase*2+i*2;
          c.beginPath(); c.ellipse(-5,-10,25+i*2,8+i,-.08,start,start+3.6); c.stroke();
        }
      }
    }
    c.restore();
    c.fillStyle="#35483d"; c.font="700 14px sans-serif"; c.fillText(isFlying(g) ? (g.landing ? "안전하게 착륙 중" : "슈퍼 거북이!") : gaitNames[m.gait],18,32);
  }
}
import { landmark, landscape, paintLandmark } from "./scenery";
