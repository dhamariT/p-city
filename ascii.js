// The big ASCII critter. Drawn from scratch each frame: every character cell
// shoots a straight ray at a handful of ellipsoids and prints what it hits.

// Swap this list to draw something else. Each part is an ellipsoid:
// at = center, size = radii, both [right, up, toward you]. color = [r, g, b].
// char pins a part to one character instead of shading it.
const FUR = [244, 140, 50];
const CREAM = [252, 206, 150];
const PINK = [236, 104, 118];
const INK = [20, 18, 22];
const TEAL = [0, 160, 160];

const CRITTER = [
  { at: [0, -0.78, -0.1], size: [0.86, 0.46, 0.5], color: FUR },
  { at: [0, -0.04, 0], size: [0.72, 0.46, 0.46], color: FUR },
  { at: [-0.44, 0.34, 0.06], size: [0.17, 0.26, 0.1], color: FUR },
  { at: [0.44, 0.34, 0.06], size: [0.17, 0.26, 0.1], color: FUR },
  { at: [-0.44, 0.34, 0.14], size: [0.08, 0.15, 0.05], color: PINK },
  { at: [0.44, 0.34, 0.14], size: [0.08, 0.15, 0.05], color: PINK },
  { at: [-0.1, -0.2, 0.38], size: [0.14, 0.1, 0.13], color: CREAM },
  { at: [0.1, -0.2, 0.38], size: [0.14, 0.1, 0.13], color: CREAM },
  { at: [0, -0.12, 0.52], size: [0.06, 0.045, 0.04], color: PINK, char: "@" },
  { at: [-0.3, 0.04, 0.38], size: [0.085, 0.12, 0.07], color: INK, char: "@", blinks: true },
  { at: [0.3, 0.04, 0.38], size: [0.085, 0.12, 0.07], color: INK, char: "@", blinks: true },
  { at: [-0.76, -0.04, 0], size: [0.13, 0.26, 0.24], color: TEAL },
  { at: [0.76, -0.04, 0], size: [0.13, 0.26, 0.24], color: TEAL },
  // Headphone band, ear to ear over the head.
  ...Array.from({ length: 21 }, (_, i) => {
    const a = (Math.PI * (i + 0.5)) / 21;
    return { at: [0.76 * Math.cos(a), 0.48 * Math.sin(a), 0], size: [0.08, 0.05, 0.08], color: TEAL };
  }),
];

const BACKDROP = "N";
const SHADES = "7xoXZ%&#"; // brightest to darkest
const VIEW_HEIGHT = 1.12; // how much of the critter's world fits top to bottom
const LIGHT = [-0.42, 0.62, 0.66];
const FRAME_MS = 1000 / 15;

const canvas = document.querySelector(".ascii canvas");
const player = document.getElementById("now-playing");
const ink = canvas.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let grid = null;
let onScreen = true;
let frame = 0;
let lastDraw = 0;

// Works out the character grid, and which cells the Spotify widget sits in.
function fit() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ink.setTransform(scale, 0, 0, scale, 0, 0);
  const rowHeight = parseFloat(getComputedStyle(canvas).fontSize);
  ink.font = `${rowHeight}px "Courier New", Courier, monospace`;
  ink.textBaseline = "middle";
  const cellWidth = ink.measureText("N").width;

  let hole = null;
  if (!player.hidden) {
    const art = canvas.getBoundingClientRect();
    const box = player.getBoundingClientRect();
    hole = {
      left: Math.floor((box.left - art.left) / cellWidth) - 1,
      right: Math.ceil((box.right - art.left) / cellWidth) + 1,
      top: Math.floor((box.top - art.top) / rowHeight),
      bottom: Math.ceil((box.bottom - art.top) / rowHeight),
    };
  }
  grid = {
    width, height, rowHeight, cellWidth, hole,
    cols: Math.floor(width / cellWidth),
    rows: Math.floor(height / rowHeight),
  };
  draw(lastDraw);
}

function draw(time) {
  const { width, height, rowHeight, cellWidth, cols, rows, hole } = grid;
  const t = time / 1000;
  const playing = player.classList.contains("playing") && !player.hidden;
  const yaw = Math.sin(t * 0.5) * 0.55;
  const bob = playing ? Math.abs(Math.sin(t * 5)) * 0.05 : Math.sin(t * 1.6) * 0.015;
  const blink = t % 4 > 3.85 ? 0.2 : 1;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const unit = height / VIEW_HEIGHT;
  const centerX = width * 0.36;

  // The view direction and light, turned into the critter's own space.
  const dir = [sin, 0, -cos];
  const light = [LIGHT[0] * cos - LIGHT[2] * sin, LIGHT[1], LIGHT[0] * sin + LIGHT[2] * cos];

  ink.clearRect(0, 0, width, height);
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) * rowHeight;
    const v = 0.5 - y / unit + bob;
    let run = "";
    let runColor = "";
    let runStart = 0;
    for (let col = 0; col <= cols; col++) {
      let char = "";
      let color = "";
      const inHole = hole && col >= hole.left && col < hole.right && row >= hole.top && row < hole.bottom;
      if (col < cols && !inHole) {
        const u = ((col + 0.5) * cellWidth - centerX) / unit;
        [char, color] = cell(u, v, cos, sin, dir, light, blink);
      }
      if (color !== runColor) {
        if (run) {
          ink.fillStyle = runColor;
          ink.fillText(run, runStart * cellWidth, y);
        }
        run = "";
        runColor = color;
        runStart = col;
      }
      run += char;
    }
  }
}

// What one character cell shows: the nearest part it hits, or the backdrop.
function cell(u, v, cos, sin, dir, light, blink) {
  if (Math.abs(u) > 1.1) return [BACKDROP, "#000"];
  let nearest = Infinity;
  let hit = null;
  let shade = 0;
  for (const part of CRITTER) {
    const [rx, fullHeight, rz] = part.size;
    const ry = part.blinks ? fullHeight * blink : fullHeight;
    const ox = (u * cos - part.at[0]) / rx;
    const oy = (v - part.at[1]) / ry;
    const oz = (u * sin - part.at[2]) / rz;
    const dx = dir[0] / rx;
    const dz = dir[2] / rz;
    const a = dx * dx + dz * dz;
    const b = ox * dx + oz * dz;
    const c = ox * ox + oy * oy + oz * oz - 1;
    const inside = b * b - a * c;
    if (inside < 0) continue;
    const distance = (-b - Math.sqrt(inside)) / a;
    if (distance >= nearest) continue;
    nearest = distance;
    hit = part;
    const nx = (ox + dx * distance) / rx;
    const ny = oy / ry;
    const nz = (oz + dz * distance) / rz;
    const facing = (nx * light[0] + ny * light[1] + nz * light[2]) / Math.hypot(nx, ny, nz);
    shade = Math.max(0, facing);
  }
  if (!hit) return [BACKDROP, "#000"];
  const level = Math.min(SHADES.length - 1, Math.floor((1 - shade) * SHADES.length));
  const glow = 1.05 - (level / (SHADES.length - 1)) * 0.5;
  const [r, g, b] = hit.color.map((value) => Math.min(255, Math.round(value * glow)));
  return [hit.char || SHADES[level], `rgb(${r}, ${g}, ${b})`];
}

function loop(time) {
  frame = requestAnimationFrame(loop);
  if (!grid || time - lastDraw < FRAME_MS) return;
  lastDraw = time;
  draw(time);
}

// Runs only while someone can see it, and holds still for reduced motion.
function play() {
  cancelAnimationFrame(frame);
  if (onScreen && !document.hidden && !calm.matches) frame = requestAnimationFrame(loop);
}

const resized = new ResizeObserver(fit);
resized.observe(canvas);
resized.observe(player);
new IntersectionObserver(([entry]) => {
  onScreen = entry.isIntersecting;
  play();
}).observe(canvas);
document.addEventListener("visibilitychange", play);
calm.addEventListener("change", play);
play();
