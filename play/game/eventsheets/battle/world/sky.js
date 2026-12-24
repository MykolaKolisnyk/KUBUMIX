// Камерні дані неба для WebGPU та двовимірних бойових ефектів.
'use strict';
let skyEye=[0,0,0],skyAngles=[0,0,0],skyZoom=1,skyTime=0;
const worldGraphicsEngine=drawWorld;
drawWorld=function(eye,yaw,pitch,zoom,roll=0){
  skyEye=eye;skyAngles=[yaw,pitch,roll];skyZoom=zoom;skyTime=performance.now()*.001;
  worldSunDirection.splice(0,3,...sceneSun());
  return worldGraphicsEngine(eye,yaw,pitch,zoom,roll);
};
