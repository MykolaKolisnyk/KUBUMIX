// Вибір секцій і оптимізація нативної карти тіней.
'use strict';
// Якщо діапазон охоплює більшу частину мапи, фіксуємо атлас у центрі мапи.
// Це зберігає деталізацію й не потребує перерахунку статичних тіней при ходьбі.
function shadowCoverage(eye, distance, mapSize, height) {
  const whole = distance >= Math.hypot(mapSize, mapSize, height) * .5;
  const focus = whole ? [mapSize*.5, height*.5, mapSize*.5] : eye.slice();
  return {focus, distance, whole, mapSize, height};
}
function lightMatrix(eye, size, sun, coverage) {
  const z = vnorm(sun),
    x = vnorm(vcross([0, 1, 0], z)),
    y = vcross(z, x),
    // Запас для зміщення кешованої камери та м’якої межі атласу.
    // Для цілої мапи проєктуємо її точні межі на осі світла.
    half = [coverage.mapSize*.5, coverage.height*.5, coverage.mapSize*.5],
    extent = axis => half.reduce((sum,v,i)=>sum+Math.abs(axis[i])*v,0),
    span = Math.max(28, (coverage.whole ? Math.max(extent(x),extent(y))+8 : coverage.distance+8)/.87),
    // Глибина містить також об'єкти, які кидають тіні з-за меж огляду.
    range = Math.max(54, (coverage.whole ? extent(z)+8 : coverage.distance+8+coverage.height/Math.max(.2,Math.abs(z[1])))/.91),
    texel = (2 * span) / size;
  let cx = Math.round(vdot(x, eye) / texel) * texel,
    cy = Math.round(vdot(y, eye) / texel) * texel,
    cz = vdot(z, eye);
  return new Float32Array([
    x[0] / span,
    y[0] / span,
    -z[0] / range,
    0,
    x[1] / span,
    y[1] / span,
    -z[1] / range,
    0,
    x[2] / span,
    y[2] / span,
    -z[2] / range,
    0,
    -cx / span,
    -cy / span,
    cz / range,
    1
  ]);
}
// Один консервативний тест меж світлового атласу для секцій і моделей.
function shadowBoundsIntersect(x, y, z, hx, hy, hz, m) {
  for (let i = 0; i < 3; i++) {
    const c = m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12],
      r = Math.abs(m[i]) * hx + Math.abs(m[i + 4]) * hy + Math.abs(m[i + 8]) * hz;
    if (Math.abs(c) > 1 + r + 0.002) return false;
  }
  return true;
}
function shadowSection(s, m, height) {
  return shadowBoundsIntersect(s.x, s.y, s.z, 4, height / 2, 4, m);
}

// Нерухомі блоки не потребують періодичного перемальовування. Зберігаємо
// однакову матрицю для обох шарів тіні, доки камера усередині запасу атласу.
function shadowRefreshNeeded(q, eye, now, revision, world, quality, level) {
  return (
    !q.active ||
    q.world !== world ||
    q.revision !== revision ||
    q.quality !== quality ||
    !q.eye || !q.light ||
    Math.hypot(eye[0] - q.eye[0], eye[1] - q.eye[1], eye[2] - q.eye[2]) > 4
  );
}

// М'який зразок освітлення в одній точці. П'ять паралельних променів
// усередині невеликої околиці, без додаткових GPU-проходів.
function sampleLocalSun(position, direction, blocked) {
  const length=Math.hypot(...direction);
  if(!position.every(Number.isFinite)||!Number.isFinite(length)||length<1e-6)return 1;
  const sun=direction.map(x=>x/length), radius=.19;
  let visible=0;
  for(const [x,z,weight] of [[0,0,2],[-radius,0,1],[radius,0,1],[0,-radius,1],[0,radius,1]]) {
    const point=[position[0]+x,position[1]+.035,position[2]+z];
    if(!blocked(point,sun))visible+=weight;
  }
  return visible/6;
}
// Оновлення зразка обмежене за часом та зміщенням. Старий світ,
// стрибок позиції або довга пауза негайно скидають історію.
function createLocalSunTracker(){
  let world=null,revision=-1,position=null,direction=null,sampledAt=-Infinity,at=-Infinity,value=1,target=1,enabled=false;
  return (sample)=>{
    if(!sample.enabled||!sample.position.every(Number.isFinite)||!sample.direction.every(Number.isFinite)||!Number.isFinite(sample.now)){
      enabled=false;value=target=1;return 1;
    }
    const movement=position?Math.hypot(...sample.position.map((x,i)=>x-position[i])):Infinity;
    const changedDirection=!direction||sample.direction.some((x,i)=>x!==direction[i]);
    const reset=!enabled||world!==sample.world||sample.now<at||sample.now-at>400||movement>3||changedDirection;
    const dt=reset?0:Math.max(0,(sample.now-at)/1000);
    if(reset||((sample.revision!==revision||movement>.14)&&sample.now-sampledAt>=50)){
      target=sampleLocalSun(sample.position,sample.direction,sample.blocked);
      world=sample.world;revision=sample.revision;position=sample.position.slice();direction=sample.direction.slice();sampledAt=sample.now;
    }
    value=reset?target:value+(target-value)*(1-Math.exp(-dt*11));
    at=sample.now;enabled=true;
    return value;
  };
}
