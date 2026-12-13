const INK = '#261a10';

export function drawLanghausRoof(
  ctx: CanvasRenderingContext2D,
  ix: number,
  iy: number,
  iw: number,
  ih: number,
  cx: number,
  roofAlpha: number,
  isWinter: boolean,
): void {
  if (roofAlpha <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = roofAlpha;
  const rx = ix - 5;
  const ry = iy - 5;
  const rw = iw + 10;
  const rh = ih + 10;
  const midY = ry + rh * 0.5;

  // Deep drop shadow cast beneath thatched eaves
  ctx.fillStyle = 'rgba(14, 10, 6, 0.44)';
  ctx.beginPath();
  ctx.roundRect(rx + 4, ry + 6, rw, rh + 2, 4);
  ctx.fill();

  // Base pitched roof slopes (north sunlit slope / south deeper shade slope)
  ctx.fillStyle = isWinter ? '#d8e3eb' : '#a88b52';
  ctx.fillRect(rx, ry, rw, rh * 0.5);
  ctx.fillStyle = isWinter ? '#bccbd7' : '#856b3d';
  ctx.fillRect(rx, midY, rw, rh * 0.5);

  // Horizontal thatch tier seams (stepped straw courses)
  const tierOffsets = [0.22, 0.42, 0.64, 0.84];
  ctx.strokeStyle = isWinter ? 'rgba(130, 152, 168, 0.30)' : 'rgba(54, 38, 17, 0.34)';
  ctx.lineWidth = 1.2;
  for (const frac of tierOffsets) {
    const ty = ry + rh * frac;
    ctx.beginPath();
    ctx.moveTo(rx + 2, ty);
    ctx.lineTo(rx + rw - 2, ty);
    ctx.stroke();
  }

  // Dense vertical straw bundles (пучки соломы) with alternating highlights & dark furrows
  const bundleStep = 6.5;
  let idx = 0;
  for (let bx = rx + 2; bx < rx + rw - 3; bx += bundleStep) {
    const bw = Math.min(bundleStep, rx + rw - bx - 1);
    if (!isWinter) {
      ctx.fillStyle = idx % 3 === 0 ? 'rgba(226, 200, 134, 0.24)' : idx % 3 === 1 ? 'rgba(66, 48, 22, 0.16)' : 'rgba(180, 148, 86, 0.14)';
      ctx.fillRect(bx, ry + 2, bw - 1, rh - 4);
    }
    ctx.strokeStyle = isWinter ? 'rgba(128, 148, 165, 0.32)' : 'rgba(52, 36, 16, 0.38)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.5, ry + 2);
    ctx.lineTo(bx + bw * 0.5 + (idx % 2 === 0 ? 0.6 : -0.6), midY - 2);
    ctx.moveTo(bx + bw * 0.5, midY + 2);
    ctx.lineTo(bx + bw * 0.5 + (idx % 2 === 0 ? -0.8 : 0.8), ry + rh - 1);
    ctx.stroke();
    idx += 1;
  }

  // Dark eaves shadow stripe just above ragged lower straw edge
  ctx.fillStyle = isWinter ? 'rgba(92, 110, 125, 0.22)' : 'rgba(34, 22, 10, 0.28)';
  ctx.fillRect(rx, ry + rh - 5, rw, 5);

  // Uneven ragged lower thatched eaves (неровный нижний край)
  ctx.fillStyle = isWinter ? '#b6c5d2' : '#7a6035';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(rx, ry + rh - 2);
  let tooth = 0;
  for (let ex = rx; ex < rx + rw; ex += 6) {
    const nx = Math.min(rx + rw, ex + 6);
    const drop = tooth % 3 === 0 ? 3.8 : tooth % 3 === 1 ? 1.8 : 2.9;
    ctx.lineTo((ex + nx) * 0.5, ry + rh + drop);
    ctx.lineTo(nx, ry + rh - 0.5);
    tooth += 1;
  }
  ctx.lineTo(rx + rw, ry + rh - 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp hand-drawn outer roof ink frame (top & sides)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(rx, ry + rh - 1);
  ctx.lineTo(rx, ry);
  ctx.lineTo(rx + rw, ry);
  ctx.lineTo(rx + rw, ry + rh - 1);
  ctx.stroke();

  // Heavy wooden ridge beam (конёк)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(rx - 2, midY);
  ctx.lineTo(rx + rw + 2, midY);
  ctx.stroke();
  ctx.strokeStyle = '#63462a';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Crossed wooden ridge battens / saddle pegs (деревянные перекладины конька)
  for (let px = rx + 16; px <= rx + rw - 16; px += 24) {
    if (Math.abs(px - cx) < 12) continue;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(px - 2.5, midY - 7.5);
    ctx.lineTo(px + 2.5, midY + 7.5);
    ctx.moveTo(px + 2.5, midY - 7.5);
    ctx.lineTo(px - 2.5, midY + 7.5);
    ctx.stroke();
    ctx.strokeStyle = '#7e5a36';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Central hearth smoke-vent louvre
  ctx.fillStyle = '#251a12';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.fillRect(cx - 6, midY - 4.5, 12, 9);
  ctx.strokeRect(cx - 6, midY - 4.5, 12, 9);
  if (isWinter) {
    ctx.strokeStyle = '#99825a';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx - 7, midY - 5.5, 14, 11);
  }
  ctx.restore();
}

export function drawSpeicherRoof(
  ctx: CanvasRenderingContext2D,
  ix: number,
  iy: number,
  iw: number,
  ih: number,
  roofAlpha: number,
  isWinter: boolean,
): void {
  if (roofAlpha <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = roofAlpha;
  const rx = ix - 5;
  const ry = iy - 5;
  const rw = iw + 10;
  const rh = ih + 10;
  const midY = ry + rh * 0.5;

  // Deep shadow under wooden eaves
  ctx.fillStyle = 'rgba(12, 9, 5, 0.48)';
  ctx.beginPath();
  ctx.roundRect(rx + 4, ry + 7, rw, rh + 1, 3);
  ctx.fill();

  // Horizontal overlapping dark oak planks (тёмные горизонтальные доски)
  const plankH = 7.5;
  const northTones = isWinter ? ['#d5e0e8', '#c8d6e1'] : ['#6e533c', '#614833', '#684e38'];
  const southTones = isWinter ? ['#b9c8d4', '#aebfca'] : ['#533d2b', '#493525', '#4f3a29'];

  let rowIdx = 0;
  for (let py = ry; py < ry + rh; py += plankH) {
    const h = Math.min(plankH, ry + rh - py);
    const isSouth = py >= midY;
    const palette = isSouth ? southTones : northTones;
    ctx.fillStyle = palette[rowIdx % palette.length];
    ctx.fillRect(rx, py, rw, h);

    // Subtle woodgrain line & plank joint seam
    ctx.strokeStyle = isWinter ? 'rgba(116, 136, 152, 0.34)' : 'rgba(28, 18, 10, 0.52)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(rx, py + h);
    ctx.lineTo(rx + rw, py + h);
    ctx.stroke();

    if (!isWinter) {
      // Subtle top bevel highlight & staggered butt joint
      ctx.strokeStyle = 'rgba(182, 148, 110, 0.16)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(rx + 2, py + 1.4);
      ctx.lineTo(rx + rw - 2, py + 1.4);
      ctx.stroke();

      const jointX = rx + 22 + ((rowIdx * 37) % Math.max(18, rw - 44));
      ctx.strokeStyle = 'rgba(26, 17, 10, 0.55)';
      ctx.beginPath();
      ctx.moveTo(jointX, py);
      ctx.lineTo(jointX, py + h);
      ctx.stroke();

      // Tiny dark iron nails on plank ends
      ctx.fillStyle = '#201914';
      ctx.fillRect(rx + 4, py + h * 0.45, 1.4, 1.4);
      ctx.fillRect(rx + rw - 5.5, py + h * 0.45, 1.4, 1.4);
    }
    rowIdx += 1;
  }

  // Dark eaves cast band along south rim
  ctx.fillStyle = 'rgba(18, 12, 7, 0.32)';
  ctx.fillRect(rx, ry + rh - 4, rw, 4);

  // Crisp outer ink border
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.strokeRect(rx, ry, rw, rh);

  // Heavy dark timber ridge beam with iron straps
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(rx - 2, midY);
  ctx.lineTo(rx + rw + 2, midY);
  ctx.stroke();
  ctx.strokeStyle = '#533b27';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  ctx.fillStyle = '#262320';
  for (const sx of [rx + 14, rx + rw * 0.5, rx + rw - 14]) {
    ctx.fillRect(sx - 2, midY - 3, 4, 6);
  }
  ctx.restore();
}
