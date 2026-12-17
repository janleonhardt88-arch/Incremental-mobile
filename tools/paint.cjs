// Run from the repo root with the same sibling checkout as import-art.cjs.
// Only the rasterizer and world palette come from OpenAOS. No source artwork is imported.
const { Canvas, hex, rng, writePng } = require('../../OpenAOS/tools/gen/canvas');
const { quantize, RAMPS } = require('../../OpenAOS/tools/gen/look');
const random = rng(71);
const ramp = name => RAMPS[name].map(c => hex(c));
const [wood, steel, bone, iron, moss, rust, gold] = ['hide','steel','bone','iron','olive','rust','brass'].map(ramp);
const ink = iron[0];
function paint(name, w, h, draw) {
  const c = new Canvas(w, h);
  draw(c);
  const im = quantize(c.image(true));
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > 100 ? 255 : 0;
  writePng(`art/${name}.png`, im);
}

// A colony of shelf fungi with pale gills.
paint('bg/spores', 66, 52, c => {
  for (const [x,y,r] of [[43,42,12],[23,47,19],[11,47,7],[37,49,9],[54,46,8]]) {
    c.push(x,y,r/19);
    c.poly([[-7,0],[-4,-13],[-5,-29],[4,-30],[3,-12],[8,-1],[0,2]], bone[1]);
    c.line(-3,-23,-2,-4,3,bone[3]);
    c.ellipse(0,-29,18,6,wood[1]);
    for (let j=-15;j<=15;j+=3) c.line(j,-29,j*.4,-25,1,bone[2]);
    c.poly([[-18,-29],[-12,-38],[-4,-43],[3,-43],[12,-38],[18,-29],[8,-28],[-2,-30]],moss[2]);
    c.poly([[-17,-30],[-5,-42],[4,-42],[10,-38],[-4,-37]],moss[4]);
    for (const [u,v] of [[-7,-36],[3,-38],[9,-33],[-2,-32]]) c.ellipse(u,v,2,1.3,bone[3]);
    c.pop();
  }
});

// Timber-lined burrow with a broken grate and narrow-gauge track.
paint('bg/burrow', 110, 63, c => {
  for (let i=0;i<5;i++) {
    const x=52-i*8, y=32+i*5;
    c.line(x-12,y-5,x+13,y+5,5,ink);
    c.line(x-12,y-6,x+13,y+4,3,wood[3]);
  }
  for (const d of [-1,1]) {
    c.line(56+8*d,31+3*d,12+9*d,56+3*d,4,iron[0]);
    c.line(56+8*d,30+3*d,12+9*d,55+3*d,2,steel[4]);
  }
  for (let i=0;i<20;i++) c.ellipse(39+random()*54,19+random()*16,7+random()*9,9,iron[2]);
  c.poly([[30,26],[35,6],[66,10],[74,38],[58,39]],ink);
  for (let i=0;i<5;i++) c.line(36+6*i,10+i*2,36+6*i,28+i*2-(i===2?10:0),3,steel[2]);
  for (const [x,y,u,v] of [[29,26,34,6],[70,39,66,15],[29,5,72,17]]) {
    c.line(x,y,u,v,10,ink); c.line(x,y,u,v,8,wood[2]); c.line(x-1,y-2,u-1,v-2,2,wood[4]);
  }
  for (const [x,y] of [[34,7],[66,16],[29,21],[70,33]]) c.ellipse(x,y,2,2,steel[4]);
  for (let i=0;i<10;i++) c.ellipse(72+random()*30,37+random()*6,3,2,steel[2]);
});

paint('bg/stakes', 115, 77, c => {
  for (let i=0;i<12;i++) {
    const x=7+i*9, y=72-i*3, h=32+Math.floor(random()*10);
    c.push(x,y);
    c.poly([[-5,0],[-5,12-h],[0,-h],[5,11-h],[5,0],[1,2]],ink);
    c.line(-2,-3,-2,12-h,4,wood[3]); c.line(2,-4,2,13-h,3,wood[1]);
    c.poly([[-4,12-h],[0,2-h],[4,12-h]],i%3 ? bone[2] : steel[4]);
    c.line(-3,16-h,-3,23-h,1,wood[4]);
    for (const d of [-7,-17]) {
      c.line(-4,d+1,4,d-1,5,ink); c.line(-4,d,4,d-2,3,steel[2]);
      c.ellipse(0,d-1,1,1,bone[3]);
    }
    c.pop();
  }
  c.poly([[40,23],[61,17],[61,47],[56,41],[53,50],[48,46],[41,55]],ramp('blood')[1]);
  c.poly([[43,27],[56,23],[51,30],[57,33],[46,42],[50,34]],bone[2]);
});

paint('bg/slag', 67, 33, c => {
  for (let i=0;i<34;i++) {
    const x=8+random()*51, y=10+i*.55+Math.abs(x-33)*.15;
    c.push(x,y,.4+random()*.65);
    c.poly([[-8,1],[-5,-5],[2,-9],[7,-3],[7,2],[-2,4]],ink);
    c.poly([[-6,0],[-4,-5],[2,-8],[0,-2]],steel[2]);
    c.line(1,-2,5,-4,2,i%5 ? iron[2] : rust[2]);
    c.pop();
  }
});

// Weapon profiles, shield rims and pendants in FACTIONS order. Coordinates on a 32px grid.
const designs = [
  ['olive',  '11 21 9 10 5 7 9 3 21 3 26 9 21 13 17 10 17 21', '4 7 11 8 16 3 21 8 28 7 26 18 16 29 6 18'],
  ['hide',   '13 22 6 15 13 17 16 8 25 2 21 14 17 22', '5 3 13 9 19 9 27 3 26 16 23 25 16 29 9 25 6 16'],
  ['rust',   '12 21 10 12 4 14 4 4 13 6 16 2 19 6 29 4 27 16 19 12 17 21', '4 5 11 7 16 2 21 7 28 5 26 25 16 28 6 25'],
  ['bone',   '12 21 8 10 4 15 5 7 13 4 17 2 23 8 24 13 18 10 17 21', '6 4 26 4 29 13 22 21 20 28 12 28 10 21 3 13'],
  ['violet', '13 21 11 10 6 4 18 6 25 12 26 19 18 11 17 21', '4 4 16 9 28 4 23 22 16 30 9 22'],
  ['olive',  '13 22 6 11 7 5 13 14 16 2 18 12 25 6 19 19', '4 11 8 3 16 6 24 3 28 11 22 24 16 29 10 24'],
  ['blue',   '13 22 12 7 16 2 20 7 17 22', '4 5 28 5 28 19 16 29 4 19'],
  ['olive',  '12 22 11 15 5 13 4 8 10 5 15 8 21 3 26 6 25 14 18 16 17 22', '4 9 11 4 21 4 28 9 29 18 22 26 10 26 3 18'],
  ['rust',   '12 22 5 16 9 10 9 4 15 10 18 2 24 10 18 18 17 22', '3 6 11 11 16 2 21 11 29 6 23 23 16 29 9 23'],
  ['brass',  '13 22 5 12 9 6 13 9 16 2 20 9 25 6 27 12 17 22', '3 10 10 9 10 3 22 3 22 9 29 10 24 22 16 29 8 22'],
  ['blood',  '12 22 6 10 12 13 10 3 16 7 23 2 20 12 26 8 17 22', '3 2 14 8 18 8 29 2 24 20 21 17 16 29 11 17 8 20'],
  ['steel',  '12 22 10 14 5 12 5 6 10 9 11 4 24 4 25 12 18 14 17 22', '3 8 12 8 16 3 20 8 29 8 28 17 23 17 16 28 9 17 4 17'],
  ['blood',  '12 22 8 13 12 14 11 7 16 2 21 7 19 14 24 12 17 22', '4 3 16 7 28 3 26 23 21 21 16 29 11 21 6 23'],
  ['brass',  '12 22 12 12 3 13 3 5 12 5 15 2 18 5 28 5 28 13 18 12 17 22', '4 8 16 2 28 8 28 22 16 29 4 22'],
];
const points = str => str.match(/\d+ \d+/g).map(pair => pair.split(' ').map(Number));
paint('ic/sets', 32 * designs.length, 96, c => {
  designs.forEach(([metal, blade, shield], i) => {
    const enamel = ramp(metal).at(-1), rim = i%2 ? gold[4] : steel[5];
    c.push(i*32,0);
    c.line(15,13,15,29,4,wood[3]);
    c.poly(points(blade),steel[3],{grad:[steel[5],steel[1]]});
    c.poly([[14,9],[17,6],[16,21],[14,21]],steel[4]);
    c.line(10,21,20,21,3,gold[2]); c.line(10,20,20,20,1,rim);
    c.ellipse(15,21,2.4,2.4,enamel); c.ellipse(15,28,3,1.7,rim);
    c.push(0,32);
    const shape=points(shield);
    c.poly(shape,rim,{grad:[rim,gold[1]]});
    c.poly(shape.map(([x,y])=>[16+(x-16)*.79,15+(y-15)*.79]),steel[1]);
    c.poly([[9,11],[16,7],[23,11],[20,19],[16,24],[12,19]],enamel);
    c.line(16,7,16,23,2,steel[2]);
    for (const x of [10,22]) c.ellipse(x,13,1.5,1.5,bone[3]);
    c.ellipse(16,14,4,4,rim); c.ellipse(16,14,2,2,iron[2]);
    c.push(0,32);
    for(const d of [-1,1]) for(let j=0;j<8;j++) c.ellipse(16+d*(10-j*1.35),3+j*1.45,1.5,1.4,j%2 ? gold[2] : rim);
    const teeth=3+i;
    const ring=Array.from({length:teeth*2},(_,j)=>{
      const a=j*Math.PI/teeth, r=j%2 ? 6 : 10;
      return [16+Math.sin(a)*r,19+Math.cos(a)*r];
    });
    c.poly(ring,rim);
    c.ellipse(16,19,6,6,gold[1]); c.ellipse(16,19,4.5,4.5,enamel);
    c.ellipse(15,17,1.4,1.4,bone[4]);
    c.pop(); c.pop(); c.pop();
  });
});
