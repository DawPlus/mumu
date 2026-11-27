// Draw in character space, with the origin at the neck.
const shapes = new Map<string, Path2D>();
const outline = '#513238';
function shape(c: CanvasRenderingContext2D, d: string, color: string | CanvasGradient, line = .8) {
  let path = shapes.get(d);
  if (!path) { path = new Path2D(d); shapes.set(d, path); }
  c.fillStyle = color; c.fill(path);
  if (line) { c.strokeStyle = '#57404a'; c.lineJoin='round'; c.lineWidth = line*2; c.stroke(path); }
}
function volume(c: CanvasRenderingContext2D,x:number,y:number,r:number,light:string,mid:string,shade:string) {
  const g=c.createRadialGradient(x-r*.12,y-r*.08,1,x,y,r);
  g.addColorStop(0,light); g.addColorStop(.52,mid); g.addColorStop(1,shade);
  return g;
}
function eye(c:CanvasRenderingContext2D,x:number,y:number,r:number,gaze:number,openness=1) {
  c.save(); c.translate(x,y); c.scale(1,openness);
  c.fillStyle='#fffbed';
  c.beginPath(); c.ellipse(0,0,r,r*1.06,0,0,Math.PI*2); c.fill();
  c.strokeStyle='#59474a'; c.lineWidth=1.25; c.stroke();
  dot(c,r*gaze,.6,r*.50,r*.62,'#715544');
  dot(c,r*gaze,.2,r*.34,r*.46,'#302d35');
  dot(c,r*gaze-r*.16,-r*.22,r*.16,r*.16,'#fffdf6');
  dot(c,r*gaze+r*.21,r*.28,r*.07,r*.07,'#ffdbab'); c.restore();
}
function dot(c: CanvasRenderingContext2D,x:number,y:number,w:number,h:number,fill:string) {
  c.fillStyle=fill; c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fill();
}

export function vendor(c: CanvasRenderingContext2D, tilt: number, grin: boolean, tongue: boolean, time: number) {
  c.save();
  shape(c,'M-8 -13 C-29 -10 -35 13 -37 42 Q-39 57 -34 68 L36 68 Q43 46 32 19 Q24 -2 10 -8Z','#fff0d0');
  shape(c,'M-18 -4 Q-29 4 -31 19 L-33 33 Q-22 30 -16 13 L-10 0 L-5 1 Q-9 17 -14 29 Q-7 42 17 44 L25 68 L-38 68 Q-41 49 -35 28 Q-30 1 -18 -4Z','#478c83',.8);
  shape(c,'M-13 0 Q-17 16 -22 28 Q-23 45 15 50 L17 53 Q-25 48 -25 29 Q-21 12 -15 0Z','#e6c17e',0);
  for(let i=0;i<3;i++){
    c.save(); c.translate(-30+i*11,48+i*3); c.rotate(-.45+i*.2);
    shape(c,'M0 6 Q-5 0 -4 -4 Q1 -3 1 2 Q3 -5 7 -5 Q7 1 0 6Z','#d8b878',0); c.restore();
  }
  // Head and tassel settle a little later than the shoulders.
  const breath=Math.sin(time*2.8);
  c.translate(-2,-6+breath*.95); c.rotate(-tilt*.4+(grin?.085:0)+Math.sin(time*2.8-.6)*.019);
  const hair='#69443f';
  // A low hairline and a peeking ear frame the face in three-quarter view.
  shape(c,'M-33 -41 C-32 -66 -9 -75 15 -68 C39 -62 48 -42 38 -20 Q42 -12 33 -9 Q34 -3 26 -2 Q17 1 8 -8Z',hair,1);
  shape(c,'M-31 -46 Q-25 -62 -3 -62 C16 -62 27 -50 27 -36 Q28 -29 32 -27 Q35 -18 23 -9 C14 2 -6 4 -22 -1 C-38 -4 -43 -14 -40 -25 Q-38 -32 -35 -33Z',volume(c,-20,-42,66,'#ffe5c0','#fbd0ad','#eba78e'),1);
  shape(c,'M-31 -49 Q-18 -66 3 -65 Q23 -65 31 -48 Q35 -38 26 -30 Q21 -25 16 -28 Q20 -36 12 -46 Q6 -40 -2 -42 Q2 -45 1 -50 Q-10 -42 -18 -45 Q-16 -49 -17 -51 Q-24 -46 -31 -45Z',hair,0);
  dot(c,28,-26,7,8,'#f9c6a4');
  shape(c,'M25 -26 Q29 -32 32 -27 Q30 -29 27 -23Z','#db9986',0);
  // Soft fez, with the tassel attached at its crown.
  shape(c,'M-31 -54 Q-32 -66 -26 -78 Q-23 -85 -9 -86 Q10 -88 23 -81 Q29 -73 32 -58 Q32 -54 28 -54 Q-1 -62 -28 -52 Q-31 -51 -31 -54Z',volume(c,-15,-77,49,'#ffa18c','#cc5659','#84374a'),.8);
  shape(c,'M-29 -59 Q1 -69 31 -61 L32 -56 Q-1 -64 -30 -54Z','#ee8d79',0);
  c.save(); c.translate(1,-84); c.rotate(tilt*.65+(grin?.14:0)+Math.sin(time*3.1-.9)*.07); c.translate(-1,84);
  shape(c,'M1 -84 Q22 -88 30 -74 Q34 -66 37 -67 Q42 -62 38 -59 Q32 -58 30 -68 Q25 -85 2 -82Z','#e2b267',.7);
  c.restore();
  const blink=Math.max(0,1-Math.abs(time%3.4-2.9)/.10);
  c.save(); c.translate(0,grin?-2:0);
  shape(c,'M-35 -36 Q-31 -43 -25 -40 Q-24 -38 -27 -38 Q-32 -38 -35 -35Z',hair,0);
  shape(c,'M-16 -38 Q-10 -45 -3 -40 Q-2 -38 -5 -38 Q-10 -40 -16 -36Z',hair,0);
  c.restore();
  if(grin || blink>.68) {
    shape(c,'M-34 -28 Q-31 -37 -25 -30 Q-24 -28 -26 -28 Q-30 -32 -33 -27Z',outline,0);
    shape(c,'M-16 -28 Q-11 -38 -4 -30 Q-3 -28 -5 -28 Q-11 -33 -15 -26Z',outline,0);
  } else {
    eye(c,-30,-30,4.3,-.31,1-blink*.88); eye(c,-10,-30,5.6,-.35,1-blink*.88);
  }
  dot(c,4,-19,7,3.8,'#efac9a');
  shape(c,grin?'M-29 -13 Q-19 -8 -9 -15 Q-12 -4 -21 -5 Q-26 -6 -29 -13Z':'M-28 -12 Q-19 -8 -12 -13 Q-18 -4 -26 -9Z','#85494a',0);
  if(tongue) dot(c,-21,-7+Math.sin(time*22),4.5,3.2,'#eb969a');
  shape(c,'M-26 -20 C-31 -24 -34 -18 -39 -20 Q-37 -12 -27 -16 C-21 -10 -13 -13 -11 -19 Q-18 -17 -21 -21 Q-24 -23 -26 -20Z',hair,0);
  c.fillStyle=volume(c,-29,-26,10,'#ffe0b4','#edae91','#c48172');
  c.beginPath(); c.ellipse(-26,-23,6.6,4.8,-.12,0,Math.PI*2); c.fill();
  c.restore();
}

export function customer(c: CanvasRenderingContext2D, tilt: number, annoyed: boolean, happy: boolean, time: number, howl: number, reach: number) {
  const coat = '#84b6aa', cream = '#fff0cd', dark = '#527970';
  c.save(); c.translate(139,184); c.rotate(tilt);
  c.save(); c.translate(-23,35); c.rotate(Math.sin(time*(happy?10:4))*(happy?.12:.04)+howl*.18); c.scale(.49,.62);
  shape(c,'M6 2 C-20 10 -43 1 -51 -18 C-55 -27 -53 -35 -59 -34 C-69 -33 -73 -15 -69 -2 C-61 25 -27 39 5 20 Q13 14 6 2Z',coat,1.5);
  shape(c,'M-51 -18 C-55 -27 -53 -35 -59 -34 C-67 -33 -71 -21 -71 -12 Q-63 2 -45 3 Q-41 3 -44 0 Q-48 -5 -51 -18Z',cream,0);
  c.restore();
  shape(c,'M-15 -9 Q-28 -1 -31 16 L-36 56 L27 58 L24 12 Q21 0 13 -8Z',volume(c,-12,7,64,'#ffe5a1','#dfa05b','#ab6845'),1);
  shape(c,'M-25 -2 Q-9 11 15 -3 L22 4 Q7 15 -6 16 L-19 28 L-17 11Z','#72b9ad',1.4);
  c.translate(0,-4+Math.sin(time*4)*.7);
  c.rotate(-howl*.45+Math.sin(time*2.7+.4)*.026+reach*.06);
  // The far ear is darker and shorter; the near ear folds back on a miss.
  shape(c,'M0 -56 C5 -69 15 -86 22 -85 C31 -84 29 -62 23 -49 Q13 -44 0 -56Z',volume(c,12,-73,35,'#a4cdb6',dark,'#405f65'),1);
  c.save(); c.translate(-15,-54); c.rotate((annoyed?-.25+howl*.18:0)+Math.sin(time*4-.8)*.055-.16*reach);
  shape(c,'M-10 8 C-22 -6 -26 -34 -18 -36 C-9 -39 7 -22 14 -6 Q9 5 -10 8Z',coat,1.6);
  shape(c,'M-11 -5 C-17 -12 -20 -26 -15 -27 C-10 -28 -2 -19 4 -10 Q1 -4 -11 -5Z','#e3a99d',0); c.restore();
  shape(c,'M-34 -44 C-35 -66 -11 -75 10 -65 Q28 -61 32 -43 Q35 -38 48 -37 C62 -36 56 -20 42 -15 Q28 -10 20 -8 Q4 10 -16 6 L-13 1 Q-29 3 -38 -9 L-32 -10 Q-41 -23 -34 -44Z',volume(c,-14,-54,71,'#b6dfbb',coat,'#5e998f'));
  shape(c,'M-32 -24 Q-15 -15 0 -27 Q13 -35 31 -30 Q40 -27 52 -33 Q58 -21 41 -16 Q28 -11 19 -10 Q3 7 -13 4 L-10 -1 Q-26 0 -32 -11Z',volume(c,15,-28,58,'#fff7df',cream,'#d6d7ae'),0);
  shape(c,'M40 -34 Q46 -39 54 -35 Q54 -28 48 -27Z','#35414d',1);
  const blink=1-.94*Math.max(0,1-Math.abs(time%3.73-2.45)/.13);
  const gaze=.31+.25*reach+.05*Math.sin(time*2.2);
  eye(c,28,-47,8,gaze,(happy?.58:1)*blink);
  eye(c,10,-45,10,gaze,(happy?.65:1)*blink);
  dot(c,47,-34,2,.9,'#f7e9d3');
  if (annoyed) shape(c,'M1 -59 Q10 -57 19 -54 Q11 -55 3 -56Z',dark,0);
  if(howl>0) {
    c.save(); c.translate(21,-22); c.scale(1,.12+.88*howl);
    shape(c,'M-20 -8 C-18 -20 4 -20 22 -13 Q32 -10 29 -2 C27 17 11 41 -7 37 C-26 32 -28 7 -20 -8Z',cream,1);
    shape(c,'M-17 -7 C-12 -17 8 -16 24 -9 C30 -4 15 32 -4 33 C-21 33 -24 8 -17 -7Z',volume(c,3,-6,43,'#45253e','#6b364f','#aa626c'),0);
    shape(c,'M14 -12 L21 -10 Q18 1 17 -1Z','#fffbeb',0);
    c.translate(-4,24); c.rotate(Math.sin(time*16)*.17);
    shape(c,'M-8 3 Q-11 -3 -8 -6 Q-2 -11 8 -7 C17 -4 24 -5 28 -13 C32 -19 36 -13 33 -7 Q25 13 4 8Z','#e98399',0);
    c.restore();
  } else {
    shape(c,happy?'M17 -20 Q33 -12 47 -25 Q34 -5 19 -14Z':'M21 -18 Q36 -16 47 -25 Q37 -12 24 -15Z',dark,0);
    shape(c,'M30 -16 L35 -17 L32 -12Z','#fffdf3',.65);
  }
  dot(c,1,-23,5,2.4,'#e5ada4');
  for(const [x,y] of [[32,-20],[37,-22],[36,-17]]) dot(c,x,y,.85,.7,'#b4a087');
  c.restore();
}

// The loose sleeve folds around a low elbow. The cuff follows the forearm,
// while the fingers follow the handle as the vendor turns his wrist.
export function vendorArm(c:CanvasRenderingContext2D, ex:number, ey:number, hx:number, hy:number, rodAngle:number) {
  const angle=Math.atan2(hy-ey,hx-ex);
  const cuffX=hx-6*Math.cos(angle), cuffY=hy-6*Math.sin(angle);
  c.save();
  c.lineCap='round';
  c.beginPath(); c.moveTo(4,12);
  c.quadraticCurveTo(ex+8,ey+9,ex-4,ey+3);
  c.quadraticCurveTo(ex-10,ey,cuffX,cuffY);
  c.strokeStyle='#57404a'; c.lineWidth=19; c.stroke();
  c.strokeStyle=volume(c,ex-6,ey-5,38,'#fff9e7','#f3dab4','#be977e'); c.lineWidth=16; c.stroke();
  c.translate(cuffX,cuffY); c.rotate(angle);
  shape(c,'M-3 -8 Q0 -9 3 -7 Q6 0 3 7 Q0 9 -3 8 Q-1 0 -3 -8Z','#edce9c',.7);
  c.restore();
  c.save(); c.translate(hx,hy); c.rotate(rodAngle+.36);
  shape(c,'M-7 -1 C-7 -5 -4 -7 -1 -6 Q1 -9 4 -6 Q9 -5 8 0 C8 6 3 8 -2 6 Q-7 5 -7 -1Z','#f6c59e',1);
  shape(c,'M-6 -1 Q-6 -5 -3 -5 Q0 -5 2 -2 Q3 0 1 1 Q-2 -1 -4 1Z','#ffdab4',.6);
  c.restore();
}

type Hand = 'loose' | 'open' | 'pinch' | 'wave';

export function arm(c:CanvasRenderingContext2D,x:number,y:number,ex:number,ey:number,hx:number,hy:number,coat:string,hand:Hand,side=1) {
  const angle=Math.atan2(hy-ey,hx-ex);
  const cuffX=hx-5*Math.cos(angle), cuffY=hy-5*Math.sin(angle);
  c.save(); c.lineCap='round'; c.lineJoin='round';
  // The shoulder starts inside the tunic. A continuous sleeve rounds the bend.
  c.beginPath(); c.moveTo(x,y);
  c.quadraticCurveTo(ex,ey,(ex+cuffX)/2,(ey+cuffY)/2);
  c.lineTo(cuffX,cuffY); c.strokeStyle='#57404a'; c.lineWidth=18; c.stroke();
  c.strokeStyle=volume(c,ex,ey-8,36,'#f5c67c',coat,'#a4684c'); c.lineWidth=15; c.stroke();
  c.translate(hx,hy); c.rotate(angle); c.scale(1,side);
  shape(c,hand==='loose' || hand==='pinch'
    ? 'M-6 -4 Q-3 -8 1 -6 Q6 -8 8 -4 Q11 0 7 4 Q1 8 -6 4Z'
    : 'M-6 -4 Q-4 -7 -1 -6 Q3 -12 5 -9 Q6 -8 4 -4 Q10 -8 12 -5 Q13 -3 8 0 Q14 -1 12 3 Q6 9 -5 5Z','#8dbcae',.7);
  c.restore();
}
