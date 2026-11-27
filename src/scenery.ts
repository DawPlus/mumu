// Landmarks are keyed to world position so switching views never rerolls the scenery.
const landscapes = [
  { sky: '#a7d8d2', hills: '#aec9ac', ground: '#deb879', landmarks: [0, 1, 2] },
  { sky: '#d8edf4', hills: '#a9cfd4', ground: '#b9a58b', landmarks: [5, 6, 5] },
  { sky: '#ffe1c3', hills: '#e9ba9e', ground: '#cb9576', landmarks: [3, 4, 7] },
];
export function landscape(seed: number, distance: number) {
  const region = Math.floor(distance / 3600);
  const direction = seed % 2 ? 1 : -1;
  return landscapes[((seed + direction * region) % 3 + 3) % 3];
}

export function landmark(seed: number, cell: number) {
  const hash = Math.imul(seed ^ cell, 0x45d9f3b);
  const kinds = landscape(seed, cell * 260 / .42).landmarks;
  return kinds[((hash ^ (hash >>> 16)) >>> 0) % kinds.length];
}

export function paintLandmark(c: CanvasRenderingContext2D, kind: number) {
  const fill = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, Math.min(w, h) * .45);
    c.fill();
  };
  const oval = (color: string, x: number, y: number, rx: number, ry: number) => {
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fill();
  };
  if (kind === 0 || kind === 1) {
    for (const x of [35,90]) {
      fill("#afa482",x-4,52,8,37);
      oval(kind ? "#b1c69c" : "#97baa0",x,46,28,33);
      oval(kind ? "#c6d4a1" : "#acd0a8",x-7,36,21,19);
      for (const dx of [-12,5,14]) {
        const y=40+dx%9;
        oval(kind ? "#e5b175" : "#cd8876",x+dx,y,4,4);
        oval("#ffe2a6",x+dx-1,y-1,1.3,1);
      }
    }
  } else if (kind === 2) {
    fill("#d9b69c",38,42,47,47);
    c.fillStyle="#b88878"; c.beginPath(); c.moveTo(29,44); c.quadraticCurveTo(61,7,94,44); c.fill();
    fill("#a68d77",55,62,13,27);
    for(const x of [43,72]) {
      fill("#9aaead",x,51,8,10); fill("#f6d49c",x+1,52,3,7);
    }
    fill("#ca9e81",76,28,5,12);
  } else if (kind === 3) {
    for (const [x,y] of [[31,71],[67,71],[49,44]]) {
      oval("#dcc38c",x,y,20,17); oval("#c5aa75",x,y,12,10); oval("#e8d19d",x,y,8,6);
    }
  } else if (kind === 5) {
    for (const x of [23, 66, 104]) {
      fill('#859c94', x, 55, 4, 34);
      c.fillStyle = '#6f9790';
      c.beginPath(); c.moveTo(x - 16, 66); c.quadraticCurveTo(x - 4, 19 + x % 18, x + 2, 19 + x % 18);
      c.quadraticCurveTo(x + 14, 19 + x % 18, x + 20, 66); c.fill();
    }
  } else if (kind === 6) {
    fill('#8caeb2', 36, 32, 55, 56);
    for (const x of [40, 62, 83]) {
      fill('#c0e6e9', x, 36, 5, 51);
      oval('#d5eff1', x, 84, 14, 4);
    }
  } else if (kind === 7) {
    for (const [x,y,w] of [[17,69,85],[27,52,66],[42,35,39]]) {
      fill('#c68e71', x, y, w, 20); fill('#dbab83', x, y, w, 5);
    }
  } else {
    fill("#bdb49c",58,30,12,59);
    c.save(); c.translate(64,33); c.rotate(.36);
    for(let i=0;i<4;i++){fill("#b4b8a4",0,-28,7,26); c.rotate(Math.PI/2);}
    c.restore();
  }
}

