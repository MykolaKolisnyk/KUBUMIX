"use strict";
// Єдиний графічний контекст гри створює WebGPUWorldRenderer.
const canvas=$('scene');
let nativeGraphicsProfile="WebGPU";
function gameRendererLabel(){return nativeGraphicsProfile;}
function retryGraphics(){location.reload();}
function reportGraphicsDeviceLost(error){
  if(window.startupError)return;
  console.error('Graphics device lost:',error);
  window.startupError=true;
  window.showSystemErrorDialog('Graphics device lost',
    'The WebGPU connection was interrupted. Restart the game.',
    [['Restart game',retryGraphics,true]]);
}
