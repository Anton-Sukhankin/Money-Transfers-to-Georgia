const pine = '#183f32';
const mint = '#cde7b8';
const guide = '#c7d5c9';
const tau = Math.PI * 2;

function phase(time, from, to) {
  const t = Math.max(0, Math.min(1, (time - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function disc(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function lanePoint(t, bend) {
  const y = Math.sin(Math.PI * t);
  return [-93 + 186 * t, bend * y * y];
}

function lane(ctx, bend, end, color, weight) {
  ctx.beginPath();
  ctx.moveTo(...lanePoint(0, bend));
  const samples = Math.ceil(80 * end);
  for (let i = 1; i <= samples; i++) {
    ctx.lineTo(...lanePoint(end * i / samples, bend));
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke();
}

function drawRoutes(ctx, t) {
  const spread = 0.18 + 0.82 * phase(t, 0, 0.43);
  const bends = [-47 * spread, 0, 47 * spread];
  for (const bend of bends) lane(ctx, bend, 1, guide, 2);

  const travel = phase(t, 0.12, 0.85);
  lane(ctx, bends[0], travel, pine, 4);
  const [x, y] = lanePoint(travel, bends[0]);
  const marker = 4.2 * phase(t, 0.10, 0.25) * (1 - phase(t, 0.79, 0.92));
  if (marker > 0) {
    disc(ctx, x, y, marker + 2, mint);
    disc(ctx, x, y, marker, pine);
  }
  disc(ctx, -93, 0, 6.5, pine);
  disc(ctx, 93, 0, 9, pine);
  disc(ctx, 93, 0, 6, '#eaf2e6');
  const arrival = phase(t, 0.76, 0.94);
  if (arrival > 0) disc(ctx, 93, 0, arrival * 3.6, pine);
}

function drawCoin(ctx, x, y, body, face) {
  const radius = 22;
  const lip = 6;
  ctx.beginPath();
  ctx.moveTo(x - radius, y);
  ctx.lineTo(x - radius, y + lip);
  ctx.ellipse(x, y + lip, radius, 6, 0, Math.PI, 0, true);
  ctx.lineTo(x + radius, y);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y, radius, 6, 0, 0, tau);
  ctx.fillStyle = face;
  ctx.fill();
}

function drawComparison(ctx, t) {
  const stacks = [
    { x: -62, count: 4, body: '#6d8c79', face: '#c6d9c9' },
    { x: 0, count: 7, body: pine, face: mint },
    { x: 62, count: 5, body: '#6d8c79', face: '#c6d9c9' },
  ];
  ctx.beginPath();
  ctx.moveTo(-94, 36);
  ctx.lineTo(94, 36);
  ctx.strokeStyle = guide;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const [column, stack] of stacks.entries()) {
    for (let i = 0; i < stack.count; i++) {
      const start = 0.04 + i * 0.085 + column * 0.045;
      const settled = i === 0 ? 1 : phase(t, start, start + 0.21);
      if (settled === 0) continue;
      ctx.globalAlpha = settled;
      drawCoin(ctx, stack.x, 24 - i * 8 - (1 - settled) * 11, stack.body, stack.face);
    }
  }
  ctx.globalAlpha = 1;
}

const triangle = Array.from({ length: 3 }, (_, i) => {
  const angle = -Math.PI / 2 + tau * i / 3;
  return [73 * Math.cos(angle), 73 * Math.sin(angle)];
});

function drawPrism(ctx, t) {
  // Rotate in model space, then apply a tilted camera and perspective projection.
  const turn = phase(t, 0.02, 0.88);
  const assemble = phase(t, 0.2, 0.90);
  const faces = [];
  const facetColors = [pine, '#42745b', '#719981'];
  for (let layer = 0; layer < 3; layer++) {
    const angle = -0.85 + 1.44 * turn + (layer - 1) * 0.40 * (1 - assemble);
    const cs = Math.cos(angle), sn = Math.sin(angle);
    const center = (layer - 1) * (16.5 + 12 * (1 - assemble));
    function ring(height) {
      return triangle.map(([x, z]) => {
        const rx = x * cs - z * sn;
        const rz = x * sn + z * cs;
        const depth = rz * 0.9 + height * 0.436;
        const perspective = 440 / (440 - depth);
        return { x: rx * perspective, y: (rz * 0.436 - height * 0.9) * perspective, depth };
      });
    }
    const top = ring(center + 7), bottom = ring(center - 7);
    const add = (points, fill) => {
      const depth = points.reduce((sum, vertex) => sum + vertex.depth, 0) / points.length;
      faces.push({ points, fill, depth });
    };
    add(top, layer === 2 ? mint : '#aac8af');
    for (let i = 0; i < 3; i++) {
      const next = (i + 1) % 3;
      // Only the side edges running right to left on the top rim face the camera.
      const a = top[i], b = top[next], c = bottom[i];
      if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0) {
        add([a, b, bottom[next], c], facetColors[i]);
      }
    }
  }
  faces.sort((a, b) => a.depth - b.depth);
  for (const { points, fill } of faces) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

const illustrations = { routes: drawRoutes, compare: drawComparison, prism: drawPrism };

export function renderSplash(ctx, variant, progress, width, height) {
  if (width <= 0 || height <= 0) return;
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.translate(width / 2, height / 2);
  const scale = Math.min(width / 250, height / 175, 1.6);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  illustrations[variant](ctx, Math.min(1, Math.max(0, progress)));
  ctx.restore();
}
