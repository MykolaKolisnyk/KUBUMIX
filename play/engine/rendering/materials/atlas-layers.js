"use strict";
// Виділяємо ті самі 32 плитки без проміжків атласу.
function createMaterialAtlasReader(source, makeCanvas=()=>document.createElement("canvas")) {
  const pitch=(source.naturalWidth||source.width)/4, pad=pitch/64, side=pitch-2*pad;
  if(!Number.isInteger(side)||side<=0||(source.naturalHeight||source.height)!==pitch*8)
    throw new Error("Invalid material atlas dimensions");
  const canvas=makeCanvas();
  canvas.width=canvas.height=side;
  const g=canvas.getContext("2d",{willReadFrequently:true});
  if(!g)throw new Error("Material canvas unavailable");
  return {side,read(i){
    if(!Number.isInteger(i)||i<0||i>=32)throw new RangeError("Invalid material layer");
    g.clearRect(0,0,side,side);
    g.drawImage(source,(i%4)*pitch+pad,Math.floor(i/4)*pitch+pad,side,side,0,0,side,side);
    return new Uint8Array(g.getImageData(0,0,side,side).data.buffer);
  }};
}
