const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const play = document.querySelector('#play');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const tau = 2 * Math.PI;
const palettes = {
  blue: { sky: ['#052b76', '#03489e', '#0086d3'], dark: [4, 12, 62], mid: [12, 63, 165], light: [96, 144, 221], rim: '#aacdf9', floor: '#afe6ff60' },
  green: { sky: ['#429856', '#75DA67', '#91e486'], dark: [6, 49, 41], mid: [24, 113, 78], light: [122, 192, 137], rim: '#cff1c1', floor: '#e7ffd960' },
};
const count = 12, orbitRadius = 166, discRadius = 78, halfThickness = 2.2;
const lapMs = 20000;
const rim = Array.from({ length: 72 }, (_, i) => {
  const angle = tau * i / 72;
  return [Math.cos(angle), Math.sin(angle)];
});
const pitchCos = Math.cos(.88), pitchSin = Math.sin(.88);
const rollCos = Math.cos(-.12), rollSin = Math.sin(-.12);
const cameraDistance = 510;
const focalLength = 560;
let palette = 'blue';
let running = !motion.matches;
let elapsed = 0;
let previous;
let frame;

function stops(gradient, pairs) {
  for (const [position, color] of pairs) gradient.addColorStop(position, color);
  return gradient;
}

// Elliptical studio lights in scene coordinates. Clipping remains in screen space.
function lightPool(x, y, width, height, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, height);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  ctx.fillStyle = stops(glow, [[0, color], [1, 'rgba(255,255,255,0)']]);
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

// Project the circular orbit first. The discs have their own local orientation.
function orbitCenter(angle) {
  const x = orbitRadius * Math.cos(angle);
  const z = orbitRadius * Math.sin(angle);
  return [x * rollCos - z * pitchSin * rollSin,
    x * rollSin + z * pitchSin * rollCos, z * pitchCos];
}

function project(x, y, z) {
  const scale = focalLength / (cameraDistance - z);
  return [99 + x * scale, 515 + y * scale];
}

function trace(points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  ctx.closePath();
}

function mix(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

function rgba(channels, alpha) {
  return 'rgba(' + channels.join(',') + ',' + alpha + ')';
}

function drawDisc(disc, spin, colors) {
  const { center, angle, index } = disc;
  // Far caps read almost face-on. The near caps lean back, revealing the bevel.
  const yaw = -.18 + .48 * Math.cos(angle + .85);
  const tilt = .13 + .78 * (.5 + .5 * Math.sin(angle + .66));
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  function point(u, v, thickness) {
    const zLocal = v * discRadius * st + thickness * ct;
    return project(center[0] + u * discRadius * cy + zLocal * sy,
      center[1] + v * discRadius * ct - thickness * st,
      center[2] - u * discRadius * sy + zLocal * cy);
  }
  const front = rim.map(([u, v]) => point(u, v, halfThickness));
  const rear = rim.map(([u, v]) => point(u, v, -halfThickness));
  const [x, y] = project(...center);
  const radius = discRadius * focalLength / (cameraDistance - center[2]);
  const tint = .5 + .5 * Math.cos(index * tau * 5 / count);
  const ink = mix(colors.dark, colors.mid, .10 + .67 * (.5 + .5 * Math.sin(index * 2.1)));
  const reflected = mix(ink, colors.light, .20 + .26 * tint);
  const bevel = stops(ctx.createLinearGradient(x - radius, y - radius * .4, x + radius, y + radius * .6),
    [[0, colors.rim], [.14, rgba(colors.light,.56)], [.44, rgba(colors.dark,.78)],
      [.77, rgba(colors.mid,.80)], [1, rgba(colors.light,.82)]]);

  // Transmit the already-painted backdrop and farther discs through the front cap.
  // The slight magnification and lateral shift imitate refraction in a shallow lens.
  trace(front);
  ctx.save();
  ctx.clip();
  const lens = 1.035 + .025 * st;
  ctx.translate(x + 4 * sy, y + 4 * st);
  ctx.scale(lens, lens);
  ctx.drawImage(canvas, -x, -y, 360, 640);
  ctx.restore();

  ctx.beginPath();
  for (let i = 0; i < front.length; i++) {
    const j = (i + 1) % front.length;
    ctx.moveTo(...front[i]);
    ctx.lineTo(...front[j]);
    ctx.lineTo(...rear[j]);
    ctx.lineTo(...rear[i]);
    ctx.closePath();
  }
  ctx.fillStyle = bevel;
  ctx.fill();
  trace(front);
  ctx.save();
  ctx.clip();
  const density = .92 - .21 * tint;
  ctx.fillStyle = stops(ctx.createLinearGradient(x - radius * .6, y - radius, x + radius * .35, y + radius),
    [[0, rgba(reflected, density)], [.34, rgba(ink, density + .08)],
      [.79, rgba(ink, density)], [1, rgba(colors.mid, density - .16)]]);
  ctx.fill();
  const sheen = point(.53 * Math.cos(spin), .49 * Math.sin(spin), halfThickness);
  lightPool(...sheen, radius * .91, radius * .48, rgba(colors.light, .08 + .08 * tint));
  lightPool(7, 502, 86, 29, colors.floor);
  // The reflected strip runs along only the illuminated section of the curved lip.
  trace(front);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = stops(ctx.createLinearGradient(x - radius, y - radius * .55, x + radius, y + radius * .7),
    [[0, '#f1faffcb'], [.20, rgba(colors.light,.61)], [.48, rgba(ink,.05)],
      [.76, rgba(colors.mid,.24)], [1, '#d6efffa3']]);
  ctx.stroke();
  ctx.restore();
}

function draw() {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const dpr = Math.min(devicePixelRatio, 2);
  const w = Math.round(width * dpr), h = Math.round(height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(w / 360, 0, 0, h / 640, 0, 0);
  const colors = palettes[palette];
  ctx.fillStyle = stops(ctx.createLinearGradient(0, 0, 360, 640),
    [[0, colors.sky[0]], [.55, colors.sky[1]], [1, colors.sky[2]]]);
  ctx.fillRect(0, 0, 360, 640);
  lightPool(377, 480, 260, 248, '#e6fff22f');
  lightPool(1, 510, 74, 20, '#e4faff29');
  const phase = (elapsed % lapMs) / lapMs * tau;
  const order = Array.from({ length: count }, (_, index) => {
    const angle = phase + tau * (index + .23) / count;
    return { center: orbitCenter(angle), index, angle };
  }).sort((a, b) => a.center[2] - b.center[2]);
  for (const disc of order) {
    const [x, y] = project(...disc.center);
    const extent = (discRadius + halfThickness) * focalLength / (cameraDistance - disc.center[2] - discRadius);
    if (x + 2 * extent < 0 || x - 2 * extent > 360 || y - 2 * extent > 640) continue;
    drawDisc(disc, phase * 2 + disc.index * 1.37, colors);
  }
}

function tick(now) {
  if (previous !== undefined) elapsed += now - previous;
  previous = now;
  draw();
  frame = requestAnimationFrame(tick);
}
function syncPlayback() {
  cancelAnimationFrame(frame);
  previous = undefined;
  play.textContent = running ? 'Приостановить' : 'Воспроизвести';
  if (running && !document.hidden) frame = requestAnimationFrame(tick);
  else draw();
}
play.addEventListener('click', () => { running = !running; syncPlayback(); });
motion.addEventListener('change', () => { running = !motion.matches; syncPlayback(); });
document.addEventListener('visibilitychange', syncPlayback);
const paletteButtons = document.querySelectorAll('[data-palette]');
for (const button of paletteButtons) button.addEventListener('click', () => {
  palette = button.dataset.palette;
  for (const other of paletteButtons) other.setAttribute('aria-pressed', String(other === button));
  draw();
});
new ResizeObserver(draw).observe(canvas);
syncPlayback();
