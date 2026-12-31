// Kreslené obrázky pirátských věcí na stavbách: vybledlá roztrhaná vlajka s lebkou a zkříženými
// hnáty, stará rybářská síť s plováky, cárovitá lodní plachta, mapa pokladu s ostrovem a křížkem a popsaná stránka deníku, vývěsní cedule hospody s kotvou a nápisem. Kreslí se jednou v kódu, s průhlednými dírami.
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { createRng } from './rng.js';

function bone(ctx, angle, length, thick) {
  ctx.save();
  ctx.rotate(angle);
  ctx.fillRect(-length / 2, -thick / 2, length, thick);
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(end * length / 2, side * thick * 0.55, thick * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function pirateFlagTexture(scene, name, colors) {
  const width = 256;
  const height = 176;
  const scale = 3;
  const texture = new DynamicTexture(name, { width: width * scale, height: height * scale }, scene, true);
  const ctx = texture.getContext();
  const rng = createRng(1717);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = colors.cloth;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 0; x <= width * 0.72; x += 16) ctx.lineTo(x, rng() * 6);
  for (let y = 0; y < height; y += 3) {
    const edge = width * (0.89 + 0.055 * Math.sin(y * 0.18) + 0.04 * Math.sin(y * 0.36));
    ctx.lineTo(edge - rng() * 8, y);
    if (rng() < 0.15) ctx.lineTo(edge - 18 - rng() * 50, y + rng() * 6);
  }
  for (let x = width * 0.72; x >= 0; x -= 16) ctx.lineTo(x, height - rng() * 8);
  ctx.closePath();
  ctx.fill();
  ctx.clip();

  ctx.globalAlpha = 0.18;
  ctx.fillStyle = colors.stain;
  for (let i = 0; i < 32; i++) {
    ctx.beginPath();
    ctx.ellipse(rng() * width, rng() * height, 5 + rng() * 40, 1 + rng() * 9, rng() * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = colors.bone;
  ctx.fillRect(0, 0, 17, height);
  for (let y = 0; y < height; y += 4) ctx.fillRect(15, y, 0.8, 2.5);
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(width * 0.42, height * 0.49);
  ctx.fillStyle = colors.bone;
  bone(ctx, 0.62, 118, 11);
  bone(ctx, -0.62, 118, 11);
  ctx.beginPath();
  ctx.arc(0, -14, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-18, 6, 36, 22);
  ctx.fillStyle = colors.cloth;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * 11, -14, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(-4, 4);
  ctx.lineTo(4, 4);
  ctx.closePath();
  ctx.fill();
  for (let x = -12; x <= 12; x += 8) ctx.fillRect(x - 1, 14, 2, 14);
  ctx.restore();

  ctx.globalAlpha = 0.12;
  ctx.fillStyle = colors.bone;
  for (let x = 0; x < width; x += 1.3) ctx.fillRect(x, 0, 0.35, height);
  ctx.fillStyle = colors.cloth;
  for (let y = 0; y < height; y += 1.1) ctx.fillRect(0, y, width, 0.4);
  ctx.globalAlpha = 0.4;
  for (let i = 0; i < 1800; i++) ctx.fillRect(rng() * width, rng() * height, rng() * 3, rng());
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 15; i++) {
    ctx.beginPath();
    ctx.ellipse(width * (0.64 + rng() * 0.3), rng() * height, 2 + rng() * 12, 0.4 + rng() * 2, rng() * 0.3 - 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

export function fishingNetTexture(scene, name, colors) {
  const size = 256;
  const texture = new DynamicTexture(name, size, scene, true);
  const ctx = texture.getContext();
  const rng = createRng(4242);
  const cells = 9;
  const step = size / cells;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = colors.rope;
  ctx.lineWidth = 2.2;
  for (let i = -cells; i <= cells * 2; i++) {
    for (let j = 0; j < cells; j++) {
      for (const dir of [1, -1]) {
        if (rng() < 0.06) continue;
        const x = i * step + (dir > 0 ? j * step : (cells - j) * step);
        ctx.beginPath();
        ctx.moveTo(x, j * step);
        ctx.lineTo(x + dir * step, (j + 1) * step);
        ctx.stroke();
      }
    }
  }
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(size, 2);
  ctx.stroke();
  ctx.fillStyle = colors.float;
  for (let x = step / 2; x < size; x += step * 2.2) {
    ctx.beginPath();
    ctx.ellipse(x, 6, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

export function tornSailTexture(scene, name, colors) {
  const size = 256;
  const texture = new DynamicTexture(name, size, scene, true);
  const ctx = texture.getContext();
  const rng = createRng(5309);
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = colors.cloth;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  for (let y = 0; y <= size; y += 16) ctx.lineTo(size - rng() * 14, y);
  for (let x = size; x >= 0; x -= 10) ctx.lineTo(x, size * (0.62 + rng() * 0.38));
  for (let y = size; y >= 0; y -= 16) ctx.lineTo(rng() * 10, y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = colors.seam;
  ctx.lineWidth = 2;
  for (let x = size / 6; x < size; x += size / 6) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rng() - 0.5) * 6, size);
    ctx.stroke();
  }
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.lineTo(size, 3);
  ctx.stroke();

  ctx.fillStyle = colors.stain;
  for (let i = 0; i < 14; i++) {
    ctx.globalAlpha = 0.1 + rng() * 0.15;
    ctx.beginPath();
    ctx.ellipse(rng() * size, rng() * size, 8 + rng() * 30, 6 + rng() * 40, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 6; i++) {
    const x = rng() * size;
    const y = size * (0.15 + rng() * 0.7);
    const reach = 10 + rng() * 34;
    ctx.beginPath();
    for (let k = 0; k < 9; k++) {
      const angle = (k / 9) * Math.PI * 2;
      const r = reach * (0.35 + rng() * 0.65);
      ctx.lineTo(x + Math.cos(angle) * r * 0.6, y + Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

function agedPaper(ctx, width, height, rng, colors) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = colors.paper;
  ctx.beginPath();
  const edge = 26;
  for (let k = 0; k <= edge * 4; k += 1) {
    const t = k / edge;
    const side = Math.floor(t) % 4;
    const f = t - Math.floor(t);
    const bite = 3 + rng() * 6;
    const point = [
      [f * width, bite],
      [width - bite, f * height],
      [width - f * width, height - bite],
      [bite, height - f * height],
    ][side];
    if (k === 0) ctx.moveTo(point[0], point[1]);
    else ctx.lineTo(point[0], point[1]);
  }
  ctx.closePath();
  ctx.fill();

  const shade = ctx.createRadialGradient(width / 2, height / 2, height * 0.25, width / 2, height / 2, width * 0.62);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, colors.burn);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = colors.stain;
    ctx.beginPath();
    ctx.ellipse(rng() * width, rng() * height, 6 + rng() * 16, 4 + rng() * 10, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function treasureMapTexture(scene, name, colors) {
  const width = 256;
  const height = 192;
  const texture = new DynamicTexture(name, { width, height }, scene, true);
  const ctx = texture.getContext();
  const rng = createRng(9137);
  agedPaper(ctx, width, height, rng, colors);

  const cx = width * 0.47;
  const cy = height * 0.5;
  ctx.beginPath();
  for (let k = 0; k <= 40; k += 1) {
    const angle = (k / 40) * Math.PI * 2;
    const r = 52 + Math.sin(angle * 3 + 1.3) * 12 + Math.sin(angle * 7) * 5 + rng() * 4;
    const x = cx + Math.cos(angle) * r * 1.35;
    const y = cy + Math.sin(angle) * r * 0.85;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = colors.land;
  ctx.fill();
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = colors.ink;
  for (const [x, y] of [[cx - 40, cy - 12], [cx - 28, cy + 14], [cx + 22, cy - 22], [cx + 6, cy + 20]]) {
    ctx.fillRect(x - 1, y - 7, 2, 9);
    for (const lean of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x + lean * 6, y - 3);
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.moveTo(cx - 70, cy + 4);
  ctx.lineTo(cx - 58, cy - 10);
  ctx.lineTo(cx - 46, cy + 4);
  ctx.stroke();

  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(cx - 60, cy + 30);
  ctx.bezierCurveTo(cx - 20, cy + 40, cx - 10, cy - 5, cx + 30, cy + 2);
  ctx.bezierCurveTo(cx + 45, cy + 5, cx + 48, cy + 18, cx + 46, cy + 22);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = colors.mark;
  ctx.lineWidth = 4;
  for (const dir of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(cx + 46 - 8, cy + 22 - 8 * dir);
    ctx.lineTo(cx + 46 + 8, cy + 22 + 8 * dir);
    ctx.stroke();
  }

  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 1.5;
  const rx = width - 34;
  const ry = 34;
  for (let k = 0; k < 8; k += 1) {
    const angle = (k / 8) * Math.PI * 2;
    const r = k % 2 === 0 ? 16 : 8;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + Math.cos(angle) * r, ry + Math.sin(angle) * r);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(rx, ry, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';

  texture.hasAlpha = true;
  texture.update();
  return texture;
}

export function logPageTexture(scene, name, colors) {
  const width = 128;
  const height = 176;
  const texture = new DynamicTexture(name, { width, height }, scene, true);
  const ctx = texture.getContext();
  const rng = createRng(4421);
  agedPaper(ctx, width, height, rng, colors);
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 1.1;
  ctx.globalAlpha = 0.8;
  for (let y = 22; y < height - 30; y += 9) {
    const end = width - 14 - (y > height - 50 ? 40 : rng() * 14);
    let x = 14 + (y === 22 ? 10 : 0);
    while (x < end) {
      const word = Math.min(end - x, 6 + rng() * 18);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 2; k <= word; k += 2) ctx.lineTo(x + k, y + (k % 4 === 0 ? -2 : 1) * (0.6 + rng()));
      ctx.stroke();
      x += word + 4 + rng() * 3;
    }
  }
  ctx.beginPath();
  ctx.moveTo(width - 52, height - 22);
  ctx.bezierCurveTo(width - 44, height - 34, width - 36, height - 12, width - 28, height - 24);
  ctx.bezierCurveTo(width - 24, height - 30, width - 20, height - 18, width - 14, height - 22);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

function anchorGlyph(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineWidth = size * 0.11;
  ctx.beginPath();
  ctx.arc(0, -size * 0.42, size * 0.1, 0, Math.PI * 2);
  ctx.moveTo(0, -size * 0.32);
  ctx.lineTo(0, size * 0.42);
  ctx.moveTo(-size * 0.24, -size * 0.18);
  ctx.lineTo(size * 0.24, -size * 0.18);
  ctx.moveTo(-size * 0.36, size * 0.12);
  ctx.quadraticCurveTo(-size * 0.3, size * 0.46, 0, size * 0.44);
  ctx.quadraticCurveTo(size * 0.3, size * 0.46, size * 0.36, size * 0.12);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * size * 0.36, size * 0.02);
    ctx.lineTo(side * size * 0.44, size * 0.18);
    ctx.lineTo(side * size * 0.27, size * 0.16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function tavernSignTexture(scene, name, sign) {
  const width = 512;
  const height = Math.round((width * sign.size[1]) / sign.size[0]);
  const texture = new DynamicTexture(name, { width, height }, scene, true);
  const ctx = texture.getContext();
  const rng = createRng(2917);
  const { colors, text } = sign;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = colors.paint;
  ctx.fillStyle = colors.paint;
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, width - 24, height - 24);
  anchorGlyph(ctx, height * 0.52, height * 0.5, height * 0.72);
  const left = height * 0.98;
  const room = width - left - 24;
  const line = (height - 40) / text.length;
  text.forEach((words, index) => {
    const y = 20 + line * (index + 0.5);
    let size = line * 0.78;
    ctx.font = `bold ${size}px Georgia, serif`;
    while (ctx.measureText(words).width > room && size > 10) {
      size -= 2;
      ctx.font = `bold ${size}px Georgia, serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colors.shade;
    ctx.fillText(words, left + room / 2 + 3, y + 3);
    ctx.fillStyle = colors.paint;
    ctx.fillText(words, left + room / 2, y);
  });
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 220; i++) {
    ctx.globalAlpha = 0.4 + rng() * 0.6;
    ctx.lineWidth = 1 + rng() * 3;
    const x = rng() * width;
    const y = rng() * height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 6 + rng() * 30, y + (rng() - 0.5) * 3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  texture.hasAlpha = true;
  texture.update();
  return texture;
}
