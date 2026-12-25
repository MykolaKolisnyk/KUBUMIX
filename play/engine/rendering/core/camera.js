// Матриця проєкції і камера.

'use strict';

function camera(
  x,
  y,
  z,
  yaw,
  pitch,
  zoom = 1,
  roll = 0,
  fov = 70,
  far = 220
) {
  x = Number.isFinite(x) ? x : 0;
  y = Number.isFinite(y) ? y : 0;
  z = Number.isFinite(z) ? z : 0;
  yaw = Number.isFinite(yaw) ? yaw : 0;
  pitch = Number.isFinite(pitch) ? pitch : 0;
  roll = Number.isFinite(roll) ? roll : 0;
  zoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  far = Number.isFinite(far) && far > 0.06 ? far : 220;
  const {right:r,up:u,back:b} = cameraBasis(yaw,pitch,roll);
  let v = new Float32Array([
    r[0],
    u[0],
    b[0],
    0,
    r[1],
    u[1],
    b[1],
    0,
    r[2],
    u[2],
    b[2],
    0,
    -r[0] * x - r[1] * y - r[2] * z,
    -u[0] * x - u[1] * y - u[2] * z,
    -b[0] * x - b[1] * y - b[2] * z,
    1
  ]);
  let f = 1 / Math.tan(((fov / zoom) * PI) / 360),
    aspect = Math.max(1, canvas.width) / Math.max(1, canvas.height),
    n = 0.06,
    p = new Float32Array([
      f / aspect,
      0,
      0,
      0,
      0,
      f,
      0,
      0,
      0,
      0,
      (far + n) / (n - far),
      -1,
      0,
      0,
      (2 * far * n) / (n - far),
      0
    ]);
  return mul(p, v);
}

// Універсальна перевірка перспективи. Клієнт визначає точку відносно
// камери, розміри поля огляду та запас для об'єкта.
function createPerspectiveVisibility() {
  const p = {yaw:NaN, pitch:NaN, zoom:NaN, fov:NaN, sy:0, cy:0, sp:0, cp:0, t:0};
  return function (x,y,z,yaw,pitch,zoom,fov,width,height,margin=0,behind=0) {
    if(p.yaw!==yaw){p.yaw=yaw;p.sy=Math.sin(yaw);p.cy=Math.cos(yaw);}
    if(p.pitch!==pitch){p.pitch=pitch;p.sp=Math.sin(pitch);p.cp=Math.cos(pitch);}
    if(p.zoom!==zoom||p.fov!==fov){p.zoom=zoom;p.fov=fov;p.t=Math.tan(((fov/zoom)*Math.PI)/360);}
    const f=x*p.sy*p.cp+y*p.sp-z*p.cy*p.cp,
      right=x*p.cy+z*p.sy,
      up=-x*p.sy*p.sp+y*p.cp+z*p.cy*p.sp,
      span=Math.max(0,f)*p.t;
    return f>-behind && Math.abs(right)<(span*width)/Math.max(1,height)+margin &&
      Math.abs(up)<span+margin;
  };
}

// Ортонормований базис камери для проєкції та перетворення світла.
function cameraBasis(yaw=0,pitch=0,roll=0) {
  yaw=Number.isFinite(yaw)?yaw:0;
  pitch=Number.isFinite(pitch)?pitch:0;
  roll=Number.isFinite(roll)?roll:0;
  let sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch),
    r = [cy, 0, sy],
    u = [-sy * sp, cp, cy * sp],
    b = [-sy * cp, -sp, cy * cp];
  if (roll) {
    let rr = r.slice(),
      uu = u.slice(),
      c = Math.cos(roll),
      s = Math.sin(roll);
    r = rr.map((x, i) => x * c + uu[i] * s);
    u = uu.map((x, i) => x * c - rr[i] * s);
  }
  return {right:r,up:u,back:b};
}
function cameraLocalDirection(vector,yaw,pitch,roll=0) {
  const {right,up,back}=cameraBasis(yaw,pitch,roll);
  const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
  return [dot(right,vector),dot(up,vector),dot(back,vector)];
}
