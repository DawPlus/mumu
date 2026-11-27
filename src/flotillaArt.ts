import pilotUrl from './turtle-pilot.webp';
const craft=new Image();craft.src=pilotUrl;
type Brush=CanvasRenderingContext2D;
export type Hull='jade'|'moth'|'guard'|'gold'|'builder'|'bonus';
const colors:Record<Hull,[string,string,string]>={
  jade:['#c4ffe5','#26a59c','#174954'], moth:['#ffe3f3','#c269be','#58356f'],
  guard:['#ffd0ac','#df7955','#783c4c'],gold:['#ffffbd','#efbb43','#a2662a'],
  builder:['#fff5bc','#fc9145','#92425d'],bonus:['#c7f9ff','#5795df','#354d85']
};
function oval(c:Brush,x:number,y:number,a:number,b:number,paint:string|CanvasGradient,angle=0){
  c.fillStyle=paint;c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);c.fill();
}
function enamel(c:Brush,x:number,y:number,r:number,colors:readonly string[]){
  const g=c.createRadialGradient(x-r*.32,y-r*.38,1,x,y,r);
  g.addColorStop(0,colors[0]);g.addColorStop(.57,colors[1]);g.addColorStop(1,colors[2]);return g;
}
export function insect(c:Brush,x:number,y:number,kind:Hull,t:number,bank:number,alert:boolean){
  const tones=colors[kind], wide=kind==='moth',special=kind==='gold'||kind==='builder';
  c.save();c.translate(x,y);c.rotate(bank);if(kind==='bonus')c.scale(.76,.76);
  if(alert){
    c.strokeStyle='#ff997f';c.lineWidth=1.6;c.setLineDash([3,4]);c.beginPath();c.arc(0,0,19+2*Math.sin(t*16),0,7);c.stroke();c.setLineDash([]);
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.rotate(.09*Math.sin(t*14));
    if(wide){
      c.fillStyle=tones[1];c.beginPath();c.moveTo(3,-4);c.quadraticCurveTo(21,-19,22,-12);
      c.quadraticCurveTo(20,3,10,5);c.quadraticCurveTo(20,4,15,12);c.quadraticCurveTo(8,15,4,4);c.fill();
      oval(c,15,-6,3.5,4,'#543b75',.5);oval(c,15,-6,1.6,2,'#ffd9a2',.5);
    }else if(kind==='guard'||kind==='builder'){
      c.fillStyle=tones[2];c.beginPath();c.moveTo(5,-10);c.lineTo(17,-13);c.lineTo(14,-4);c.lineTo(5,0);c.fill();
      oval(c,13,3,4,8,tones[1]);oval(c,13,5,1.5,2,'#ffd799');
    }
    c.fillStyle=wide?'#d3aadf':'#7ed3d4';c.globalAlpha=.65;
    c.beginPath();c.moveTo(4,2);c.quadraticCurveTo(wide?29:21,-18,18,-1);c.quadraticCurveTo(15,9,4,6);c.fill();c.globalAlpha=1;
    oval(c,10,2,wide?8:5.5,10,enamel(c,10,2,12,tones),-.57);
    oval(c,12,-2,1.8,3,'#fffbd287',-.55);
    c.strokeStyle=tones[1];c.lineWidth=1.6;c.beginPath();c.moveTo(5,6);c.lineTo(10,10);c.lineTo(12,8);c.stroke();c.restore();
  }
  oval(c,0,-2,8,12,enamel(c,0,-3,13,tones));oval(c,0,7,7,6,tones[2]);
  c.strokeStyle=tones[2];c.lineWidth=1;c.beginPath();c.moveTo(0,-12);c.lineTo(0,4);c.stroke();
  for(const side of [-1,1])oval(c,side*3.8,8,2.1,1.5,'#fff8cf',side*-.29);
  if(special){
    c.fillStyle='#fff2a1';c.beginPath();c.moveTo(0,-10);c.lineTo(4,-4);c.lineTo(0,2);c.lineTo(-4,-4);c.fill();
  }
  if(kind==='gold'){c.strokeStyle='#ffe58f';c.lineWidth=2;c.beginPath();c.moveTo(-4,-9);c.quadraticCurveTo(-6,-20,0,-16);c.quadraticCurveTo(6,-20,4,-9);c.stroke();}
  c.restore();
}
export function pilot(c:Brush,x:number,y:number,t:number,bank:number,scale=1){
  c.save();c.translate(x,y);c.rotate(bank);c.scale(scale,scale);
  const thrust=5+3*Math.sin(t*31);
  if(craft.naturalWidth){
    for(const side of [-1,1]){
      oval(c,side*13,18,3.2,thrust+3,'#ff9a66');oval(c,side*13,16,1.8,thrust,'#fff3a2');
    }
    c.drawImage(craft,-24,-24+Math.sin(t*5)*.65,48,47);c.restore();return;
  }
  for(const side of [-1,1]){
    oval(c,side*10,13,3,thrust+4,'#ff865c');oval(c,side*10,11,1.6,thrust,'#fff2a5');
    c.save();c.scale(side,1);c.fillStyle='#439eaa';c.beginPath();c.moveTo(5,-6);c.quadraticCurveTo(18,-1,22,12);c.lineTo(7,9);c.fill();
    c.strokeStyle='#8edfd4';c.lineWidth=2;c.beginPath();c.moveTo(9,0);c.lineTo(18,9);c.stroke();c.restore();
  }
  oval(c,0,3,11,16,enamel(c,0,3,17,['#ffe6a4','#d9a157','#875644']));
  c.fillStyle='#cb6258';c.beginPath();c.moveTo(5,-2);c.quadraticCurveTo(16,2,16+Math.sin(t*12)*3,11);c.lineTo(8,6);c.fill();
  oval(c,0,-7,9,9,enamel(c,0,-7,11,['#dbf8c5','#8fc9a5','#4d8578']));
  for(const side of [-1,1]){oval(c,side*4,-8,4,3.2,'#875639');oval(c,side*4,-8.4,2.8,2.1,'#8de4df');oval(c,side*4-1,-9.1,.85,.75,'#fff9cf');}
  oval(c,0,5,5.3,6.8,'#548c76');oval(c,-1,3,2,3,'#83b18c');c.restore();
}
export function sky(c:Brush,t:number){
  const sky=c.createLinearGradient(0,0,320,460);sky.addColorStop(0,'#191b3d');sky.addColorStop(.45,'#203750');sky.addColorStop(1,'#102b36');
  c.fillStyle=sky;c.fillRect(0,0,360,460);
  const mist=c.createRadialGradient(304,85,0,304,85,150);mist.addColorStop(0,'#795b833d');mist.addColorStop(1,'#795b8300');
  c.fillStyle=mist;c.fillRect(140,0,220,244);
  c.save();c.lineCap='round';
  for(let i=0;i<4;i++){c.strokeStyle=['#8f78a60c','#5ca8af0d','#a88aa90c','#66afa20c'][i];c.lineWidth=8+i*3;
    c.beginPath();c.moveTo(-30,230+i*10);c.bezierCurveTo(95,246+i*9,141,116+i*8,389,134+i*5);c.stroke();}
  c.restore();
  for(let i=0;i<85;i++){
    const z=i%3,y=(i*113+t*(7+z*9))%465;
    c.fillStyle=['#70949b','#a5c5bd','#ffe4ab'][z];c.fillRect((i*i*17+i*31)%359,y,z===2?1.7:1,z===2?2:1);
  }
  c.save();c.translate(298,61+t%180*.06);c.rotate(-.33);oval(c,0,0,20,20,enamel(c,0,0,23,['#d4b5ac','#a18e9b','#555c80']));
  c.strokeStyle='#d7b2ad99';c.lineWidth=3;c.beginPath();c.ellipse(0,0,34,6,0,0,Math.PI*1.07);c.stroke();c.restore();
}
