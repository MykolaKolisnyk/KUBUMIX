// Звуки інтерфейсу, активація та відновлення звукового контексту.

'use strict';

// Оригінальний звук кнопок меню та його буфер.

// Оригінальний 97-мс звук натискання в меню, не синтезований тон і не бойовий звук. Вбудований резерв містить той самий PCM, що й ui_click, без очікування великого банку бою.
const menuClickPCM =
  'AAA1AIcAngCQAZwEBwdfBiwEFgKIAJT/GP+Y/sb9BP37/Mv9wv5d/7v/4f+y/z7/v/4VBJIVUijKLJAozydxJ4QkbR0YD6oHKhMhJMonUBtjCMr4t+9Z63bpuOg/6IPnrOUE5RXsk/gL/r/4APAP6iroj+g76c3p/+rl7Lnu9+/c8NHx9vIy9Fb1M/a49kr3Qvgh+af5Wvpb+0z87vw+/Wb9wf0Y/jP+hP4I/xH/Zf7V/Wj+MwB6AjcEzARKBC8DGwIeBEoMXRUiF8gRcgrSBCUC+QI4CMQNAg38Bj8Be/4m/or+of6l/gH/pv/l/3T/Sf/m/2sAoQALAY4BzgGYAR8BCwGLAXsCpgN7BMIEmAQABHEDLgMaAycDKwMoA0kDxQNfBIAEOgTXA2UDGgMgA3MD+gNHBCUE/AMGBB0E7AM9BHQGxwhfCPsFCQRfA08DJAPrAskCsQKHA8cFUweWBroEHASlBcYGXQW/AtYACAALAPsApAO/ByQKmQjmBJYBrv8g/1X/r//Q/8T/1/8AAAQA5v/S/ygA3QBYAUIBtgANANX/EgDbAC8DcQbVCK8KagxgDUQNSwy+CsIIggY+BDECswDC/8z+BP76/b3+7v84AK7/JwD7AOr/bP3y+279wwBeAucAbP6C/Vb/iAJHBOcCmP+9/Nr7N/2R/8MAKAAM/2H+3/1+/bb9cv7y/sP+HP4P/t3/hAKIA1gCUgCq/sr9mf29/ff9J/5N/ov+6f5C/3H/a/9O/zf/Qv+b/y8AvwAGAfcAywDLABQBcQGbAX4BVQFjAbEB9AHmAZ8BeAGqAQkCRgJOAjcCLAJRApMCyALNAqECbgJLAkACVQJ7ApIChwJ3AtUC4AMZBaQFSAWoBBMETgN3AuABowHjAZsCMQNFAw8DyQLeAn8DCgQzBHEEywS8BD4EqgMgA+QCHgOKA8UDmwNFAyQDNQM5Aw0DxQJwAiACAwIVAhcCwQEnAdEACQF/AdMB5gGTAckABwD1/z4ATABPAGwAMQC7/6X/TgBWAQUCLgKtAagA5f+9/+//JgBFAEwATgBRAFMAVABTAE0ASQBaAIMAsgDiAAMBAgH0APUAFQF9ATcC1QLeAmQC2wGUAYQBfgGEAaoB2QH8Af8B2wGqAZYBoQGuAakBhwFYAUEBRgFaAXYBfQFuAWIBXAFcAW4BjgGkAagBogGdAaIBtAHMAeYB8wHrAdkBzQHNAc0BygHGAcsB0AHOAdAB2AHhAeYB5gHmAesB9gEcAncC1gLbAo4COQL2AccBrwGqAbYBygHbAdoBwAG0AdQB8QHwAewB6wHoAeYB2QG9Aa4BugHiAR4CTwJvAnkCVQIXAt4BugGsAacBmgGPAZYBnwGWAY0BqgHYAeUBzgGxAawBrwGaAYEBegF8AXkBdQF9AYIBfAF9AYwBngGnAaMBlAF/AXABdAGLAaoByQHYAdIBwQGwAaQBogGoAawBqgGcAYMBawFsAYkBqQG4AbgBxAHkAQUCHAInAiACCwL5AfMB+QH4AeoB3gHPAbgBqwGsAaEBhgFvAWIBXAFiAW8BcgFnAV4BXQFiAW4BdwF6AXkBcgFkAV0BZwFxAXYBfQGKAZUBlQGNAYQBggGJAZUBnwGoAasBogGXAZMBmQGdAZcBnAGxAboBuAHIAeQB8gHwAeUB2wHQAcIBtQGxAbIBtgG8AbIBoQGeAaYBsgHDAdEB1gHUAckBtgGfAYoBhgGTAaABpAGdAZsBqgGzAa8BrQGyAbQBswGsAaEBmwGUAYYBfwGLAaIBrwGrAaEBmQGWAZYBkQGMAZYBpAGjAZsBlgGSAZMBlAGQAYkBggGEAZIBowGuAbQBtQGvAagBpwGpAasBpAGVAYsBjQGQAZQBogGtAakBpQGqAasBpQGmAaQBlwGQAZ0BrgG0AbUBtAGvAa0BsgG7AboBrwGsAbEBtgG4AbUBsQG0AbsBwAHDAcQBwQG4Aa4BqAGlAagBrgGvAbABuQG7AbUBrgGqAaUBowGmAasBqgGmAaEBnAGcAaIBrQG7Ab8BswGhAZQBjwGMAY8BmAGgAaIBogGmAa0BrwGsAagBoAGZAZoBngGfAZ8BowGqAbABtAG0AasBnwGgAagBrQGvAawBpwGnAawBrQGrAa0BtwG7AbMBqwGpAagBpQGoAbIBvAHAAbwBqwGYAY0BjgGdAbEBvwHHAcMBsgGfAZYBmwGoAbUBtQGqAaMBngGVAZcBqQG/Ac0BzwHKAcABuQG5AbkBqgGaAZcBoAGnAaoBqAGkAaEBpgGwAbgBswGoAaIBowGjAaUBrwG6Ab4BvAG6AbgBsgGsAaoBpwGiAZ8BngGfAaUBrQGyAbQBtQGzAawBoQGVAZEBmAGnAbQBtAGtAasBqwGnAacBrAGtAaYBnAGZAaABqwG4AcMBwgG4AbABrgGrAaEBlwGMAYMBhAGVAaoBuQHBAcIBuAGnAZsBmQGeAaoBtgGyAagBpgGpAawBsAGuAagBowGcAZcBlQGWAZwBoQGjAa0BuQHAAcQBxAG2AZwBigGQAaUBswGxAaoBpgGnAawBtAG5AbgBsAGqAaQBngGaAZYBkAGPAZUBmgGfAagBrwGxAa0BqwGvAbQBswGwAa0BowGaAZwBowGmAacBqQGrAaoBrgGyAbEBrwGsAaABlgGaAaUBqwGpAaQBoQGeAZwBnwGkAaYBpQGlAakBsAG4Ab8BxAHCAbUBpwGiAaQBpwGqAa0BqwGkAZwBmQGdAaMBqwGxAbQBsgGoAZ4BnAGeAaEBqAGxAbIBrgGuAbIBsgGtAakBrQGzAbMBsQGyAbIBrwGsAagBqQG1AcEBvAGpAZgBkAGQAZwBrQG1Aa0BnAGSAZQBngGvAcABxAG3AagBpgGqAa0BsAGvAa0BrgGuAakBpQGnAasBrAGoAaYBqAGpAaIBnAGbAZwBngGmAa4BsAGsAaYBoQGdAZwBnwGmAasBrQGqAagBpgGlAakBsgG6AboBtQGuAagBowGhAaEBowGjAaABnwGhAaQBpgGoAaoBqAGiAZ8BpgGuAbABsAGvAawBqQGpAagBpwGnAaYBpAGjAagBrgGwAbABsAGtAaoBqgGsAawBqAGjAaEBnwGdAZ4BogGmAagBqwGuAbABsgGyAa8BqwGoAagBqQGsAa0BqQGhAZ4BpgGyAbgBtgGyAa4BqQGlAaQBowGiAaIBpAGmAakBqwGtAa0BqwGqAakBqQGsAa4BqgGmAaQBpgGqAa8BsgGwAawBpwGhAZ0BnQGiAaYBqgGtAa0BrQGuAbABsAGtAakBpgGkAaUBqAGqAaoBqAGoAakBqQGqAasBqwGoAaQBowGkAagBqgGsAawBqwGqAakBpwGmAaYBpwGnAakBqQGpAakBqwGrAasBqwGqAagBpgGmAacBpwGoAakBqgGpAacBpgGnAagBqAGoAacBpgGmAakBqwGrAasBqwGsAawBqwGpAaYBpAGkAaYBpwGnAagBqQGoAacBpgGoAaoBrAGsAaoBqQGnAaYBpgGnAakBqwGrAaoBqQGoAagBqAGpAakBqQGqAaoBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGqAaoBqQGpAakBqQGpAakBqQGpAakBqQGqAaoBqgGpAakBqQGpAagBqAGoAakBqQGpAakBqgGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGpAakBqQGoAagBpwGnAaYBpgGlAaQBpAGjAaMBogGiAaEBoQGgAZ8BnwGeAZ4BnQGdAZwBnAGbAZsBmgGZAZkBmAGYAZcBlwGWAZYBlQGUAZQBkwGTAZIBkgGRAZEBkAGQAY8BjgGOAY0BjQGMAYwBiwGLAYoBiQGJAYgBiAGHAYcBhgGGAYUBhAGEAYMBgwGCAYIBgQGBAYABgAF/AX4BfgF9AX0BfAF8AXsBewF6AXkBeQF4AXgBdwF3AXYBdgF1AXQBdAFzAXMBcgFyAXEBcQFwAW8BbwFuAW4BbQFtAWwBbAFrAWoBagFpAWkBaAFoAWcBZwFmAWUBZQFkAWQBYwFjAWIBYgFhAWEBYAFfAV8BXgFeAV0BXQFcAVwBWwFaAVoBWQFZAVgBWAFXAVcBVgFVAVUBVAFUAVMBUwFSAVIBUQFRAVABTwFPAU4BTgFNAU0BTAFMAUsBSwFKAUkBSQFIAUgBRwFHAUYBRgFFAUQBRAFDAUMBQgFCAUEBQQFAAUABPwE+AT4BPQE9ATwBPAE7ATsBOgE5ATkBOAE4ATcBNwE2ATYBNQE1ATQBMwEzATIBMgExATEBMAEwAS8BLwEuAS0BLQEsASwBKwErASoBKgEpASgBKAEnAScBJgEmASUBJQEkASMBIwEiASIBIQEhASABIAEfAR8BHgEdAR0BHAEcARsBGwEaARoBGQEYARgBFwEXARYBFgEVARUBFAETARMBEgESAREBEQEQARABDwEOAQ4BDQENAQwBDAELAQsBCgEJAQkBCAEIAQcBBwEGAQYBBQEEAQQBAwEDAQIBAgEBAQEBAAEAAf8A/gD+AP0A/QD8APwA+wD7APoA+QD5APgA+AD3APcA9gD2APUA9AD0APMA8wDyAPIA8QDxAPAA7wDvAO4A7gDtAO0A7ADsAOsA6gDqAOkA6QDoAOgA5wDnAOYA5gDlAOQA5ADjAOMA4gDiAOEA4QDgAOAA3wDeAN4A3QDdANwA3ADbANsA2gDaANkA2ADYANcA1wDWANYA1QDVANQA0wDTANIA0gDRANEA0ADQAM8AzwDOAM0AzQDMAMwAywDLAMoAygDJAMkAyADHAMcAxgDGAMUAxQDEAMQAwwDCAMIAwQDBAMAAwAC/AL8AvgC9AL0AvAC8ALsAuwC6ALoAuQC4ALgAtwC3ALYAtgC1ALUAtACzALMAsgCyALEAsQCwALAArwCuAK4ArQCtAKwArACrAKsAqgCpAKkAqACoAKcApwCmAKYApQCkAKQAowCjAKIAogChAKEAoACfAJ8AngCeAJ0AnQCcAJwAmwCaAJoAmQCZAJgAmACXAJcAlgCWAJUAlACUAJMAkwCSAJIAkQCRAJAAkACPAI4AjgCNAI0AjACMAIsAiwCKAIkAiQCIAIgAhwCHAIYAhgCFAIUAhACDAIMAggCCAIEAgQCAAIAAfwB/AH4AfQB9AHwAfAB7AHsAegB6AHkAeAB4AHcAdwB2AHYAdQB1AHQAdABzAHIAcgBxAHEAcABwAG8AbwBuAG0AbQBsAGwAawBrAGoAagBpAGkAaABnAGcAZgBmAGUAZQBkAGQAYwBiAGIAYQBhAGAAYABfAF8AXgBdAF0AXABcAFsAWwBaAFoAWQBYAFgAVwBXAFYAVgBVAFUAVABUAFMAUgBSAFEAUQBQAFAATwBPAE4ATQBNAEwATABLAEsASgBKAEkASABIAEcARwBGAEYARQBFAEQARABDAEIAQgBBAEEAQABAAD8APwA+AD0APQA8ADwAOwA7ADoAOgA5ADgAOAA3ADcANgA2ADUANQA0ADQAMwAyADIAMQAxADAAMAAvAC8ALgAtAC0ALAAsACsAKwAqACoAKQApACgAJwAnACYAJgAlACUAJAAkACMAIgAiACEAIQAgACAAHwAfAB4AHQAdABwAHAAbABsAGgAaABkAGQAYABcAFwAWABYAFQAVABQAFAATABIAEgARABEAEAAQAA8ADwAOAA0ADQAMAAwACwALAAoACgAJAAkACAAHAAcABgAGAAUABQAEAAQAAwACAAIAAQABAAAAAAAAAAAAAAAAAA==';
let menuClickBuffer = null;
function menuClickReady() {
  if (menuClickBuffer) return menuClickBuffer;
  if (!audio) return null;
  const pcm = atob(menuClickPCM),
    b = audio.createBuffer(1, pcm.length / 2, 32000),
    out = b.getChannelData(0);
  for (let i = 0; i < out.length; i++) {
    let v = pcm.charCodeAt(i * 2) | (pcm.charCodeAt(i * 2 + 1) << 8);
    out[i] = ((v << 16) >> 16) / 32768;
  }
  return (menuClickBuffer = b);
}
function menuFoley(click, volume) {
  if (!click || !audio || audio.state !== 'running' || !volume) return false;
  let b = null;
  try {
    b = getFoley('ui_click');
  } catch {}
  if (!b)
    try {
      b = menuClickReady();
    } catch {}
  if (!b) return false;
  const src = audio.createBufferSource(),
    gain = audio.createGain();
  src.buffer = b;
  gain.gain.value = volume * 0.53;
  src.connect(gain);
  gain.connect(audio.destination);
  src.onended = () => {
    src.disconnect();
    gain.disconnect();
  };
  src.start();
  return true;
}

// Розблокування AudioContext і відновлення звуку після повернення у гру.

function updatedImpactKey(type, gun) {
  if (type === 'helmetHit') return gun === 'metal:self' ? 'impactNew_helmet_self' : 'impactNew_helmet_hit';
  if (type === 'helmetDetach') return 'impactNew_helmet_detach';
  if (type === 'helmetLand') return 'impactNew_helmet_land';
  if (type === 'characterImpact') {
    const [part, self] = String(gun).split(':');
    const region = ['head', 'arm', 'leg', 'armor'].includes(part) ? part : 'body';
    return 'impactNew_' + region + '_' + (self === 'self' ? 'self' : 'hit');
  }
  return null;
}
const unlockAudioWarmBase = unlockAudio;
let recoveryContext = null,
  recoveryAt = -Infinity;
// Відновлення аудіоконтексту; бойові банки лише у бойових станах.
function recoverAudio(force = false) {
  if (!cfg.volume) return;
  const now = performance.now();
  if (!force && now < recoveryAt) return;
  recoveryAt = now + 1000;
  if (!audio || audio.state === 'closed' || (typeof master !== 'undefined' && !master)) {
    unlockAudioWarmBase();
  }
  if (!audio) return;
  if (recoveryContext !== audio) {
    recoveryContext = audio;
    const context = audio;
    audio.addEventListener?.('statechange', () => {
      if (audio === context && context.state !== 'running') recoverAudio();
    });
    combatAudioState.voices.clear();
    voicePriority.clear();
    footVoices.clear();
    flightAudio.clear();
    localReloadSound = null;
    ringVoice = null;
    masterLevel = -1;
  }
  if (audio.state !== 'running' && audio.state !== 'closed') {
    try {
      audio.resume().catch(() => {});
    } catch {}
  }
  if (!foleyPCM && ['loading', 'play', 'chat', 'pause', 'teamselect', 'spectate', 'end'].includes(state))
    loadFoley();
}
unlockAudio = function () {
  const r = unlockAudioWarmBase();
  recoverAudio(true);
  return r;
};
document.addEventListener(
  'pointerdown',
  () => {
    if (!audio || audio.state !== 'running') recoverAudio(true);
  },
  { capture: true, passive: true }
);
document.addEventListener(
  'keydown',
  () => {
    if (!audio || audio.state !== 'running') recoverAudio(true);
  },
  true
);
document.addEventListener('visibilitychange', () => {
  if (audio) recoverAudio(true);
});
window.addEventListener('focus', () => {
  if (audio) recoverAudio(true);
});
window.addEventListener('pageshow', () => {
  if (audio) recoverAudio(true);
});
// Відпускання дотику й клік активують звук у браузерах, де pointerdown цього не робить.
for (const event of ['pointerup', 'touchend', 'click'])
  window.addEventListener(
    event,
    () => {
      if (!audio || audio.state !== 'running' || (typeof master !== 'undefined' && !master))
        recoverAudio(true);
    },
    { capture: true, passive: true }
  );
