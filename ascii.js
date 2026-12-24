// Draws a Spotify track as one big ASCII piece: the album cover turning side to
// side, with the song title sliding past behind it. Everything is characters.

const BACKDROP = "N";
const SHADES = "1x2XZgQHN"; // lightest to darkest
const COVER_PIXELS = 32;
const PLAIN = [90, 220, 140]; // title color when there is no art
const FRAME_MS = 1000 / 24;

const canvas = document.querySelector(".ascii canvas");
const ink = canvas.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let grid = null; // the character grid, from fit()
let track = null; // the track being shown
let cover = null; // its album art, as COVER_PIXELS squared [r, g, b] cells
let accent = PLAIN; // color of the title, taken from the art
let title = null; // the title as cells, from drawTitle()
let onScreen = true;
let frame = 0;
let clock = 0;
let lastDraw = 0;

// Called by now.js whenever it hears about a track.
function showAscii(next) {
  const newArt = !track || track.art !== next.art;
  const newTitle = !track || track.title !== next.title;
  track = next;
  if (newArt) loadCover(next.art);
  if (newTitle) drawTitle();
  if (grid) draw();
}

function loadCover(url) {
  const clear = () => {
    if (track.art !== url) return;
    cover = null;
    accent = PLAIN;
    if (grid) draw();
  };
  if (!url) return clear();
  const img = new Image();
  img.crossOrigin = "anonymous"; // lets the page read the pixels
  img.onload = () => {
    if (track.art !== url) return;
    const small = document.createElement("canvas");
    small.width = small.height = COVER_PIXELS;
    const pen = small.getContext("2d");
    pen.imageSmoothingQuality = "high";
    pen.drawImage(img, 0, 0, COVER_PIXELS, COVER_PIXELS);
    const { data } = pen.getImageData(0, 0, COVER_PIXELS, COVER_PIXELS);
    cover = [];
    for (let i = 0; i < data.length; i += 4) cover.push([data[i], data[i + 1], data[i + 2]]);
    accent = pickAccent(cover);
    if (grid) draw();
  };
  img.onerror = clear;
  img.src = url;
}

// The strongest color on the cover, brightened so it stands off the backdrop but
// kept short of white so it still shows on the page.
function pickAccent(pixels) {
  let total = 0;
  const sum = [0, 0, 0];
  for (const pixel of pixels) {
    const high = Math.max(...pixel);
    const strength = ((high - Math.min(...pixel)) / 255) ** 2 * high + 0.01;
    total += strength;
    pixel.forEach((value, i) => (sum[i] += value * strength));
  }
  const color = sum.map((value) => value / total);
  const lift = 255 / Math.max(...color, 1);
  return color.map((value) => value * lift * 0.72 + 51);
}

// Prints the title once at grid resolution, so each cell knows how much letter it holds.
function drawTitle() {
  if (!grid || !track) return;
  const { width, height, rows, cellWidth, rowHeight } = grid;
  const size = Math.min(height * 0.9, width * 0.22);
  const font = `900 ${size}px "Site Font", sans-serif`;
  const pad = document.createElement("canvas");
  let pen = pad.getContext("2d");
  pen.font = font;
  const length = pen.measureText(track.title).width + size * 0.8;
  const fine = 3; // samples per cell, each way
  const cols = Math.ceil(length / cellWidth);
  pad.width = cols * fine;
  pad.height = rows * fine;
  pen = pad.getContext("2d", { willReadFrequently: true });
  pen.scale(fine / cellWidth, fine / rowHeight);
  pen.font = font;
  pen.textBaseline = "alphabetic";
  pen.fillText(track.title, 0, height / 2 + size * 0.32);
  const { data } = pen.getImageData(0, 0, pad.width, pad.height);
  const cells = new Float32Array(cols * rows);
  for (let y = 0; y < pad.height; y++) {
    for (let x = 0; x < pad.width; x++) {
      cells[Math.floor(y / fine) * cols + Math.floor(x / fine)] += data[(y * pad.width + x) * 4 + 3] / 255 / fine ** 2;
    }
  }
  title = { cells, cols };
}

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
  grid = { width, height, rowHeight, cellWidth, cols: Math.floor(width / cellWidth), rows: Math.floor(height / rowHeight) };
  drawTitle();
  draw();
}

function draw() {
  const { width, height, rowHeight, cellWidth, cols, rows } = grid;
  const view = sleeve(clock, width, height);
  const slide = Math.floor((clock * height * 0.35) / cellWidth);
  const start = Math.round((view.home + height * 0.7) / cellWidth);
  ink.clearRect(0, 0, width, height);
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) * rowHeight;
    let run = "";
    let runColor = "";
    let runStart = 0;
    for (let col = 0; col <= cols; col++) {
      let char = "";
      let color = "";
      if (col < cols) {
        [char, color] =
          (cover && coverCell(view, (col + 0.5) * cellWidth, y, cellWidth * 1.3)) ||
          (title && titleCell(col - start + slide, row, rows)) ||
          [BACKDROP, "#000"];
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

// Where the album sleeve is right now: a square box that sways and turns.
function sleeve(time, width, height) {
  const sway = Math.sin(time * 0.9);
  const yaw = sway * 0.75;
  const home = Math.max(width * 0.24, height * 0.58);
  return {
    home,
    x: home + sway * height * 0.12,
    y: height * 0.5,
    half: height * 0.47,
    cos: Math.cos(yaw),
    sin: Math.sin(yaw),
    depth: height * 1.7,
  };
}

// Looks through one cell at the sleeve and returns what it sees, if anything.
// A thin blank gap around it keeps it apart from the letters.
function coverCell(view, x, y, gap) {
  const { half, cos, sin, depth } = view;
  const dx = (x - view.x) / depth;
  const dy = (y - view.y) / depth;
  // Front face: the plane through the center turned by yaw.
  const t = (depth * cos) / (cos + dx * sin);
  const across = dx * t * cos + (depth - t) * sin;
  const down = dy * t;
  if (Math.abs(across) <= half && Math.abs(down) <= half) {
    const u = Math.min(COVER_PIXELS - 1, Math.floor(((across / half + 1) / 2) * COVER_PIXELS));
    const v = Math.min(COVER_PIXELS - 1, Math.floor(((down / half + 1) / 2) * COVER_PIXELS));
    // Dark art is lifted a little so it doesn't sink into the backdrop.
    return shade(cover[v * COVER_PIXELS + u].map((value) => 50 + value * 0.72), 1 - Math.abs(sin) * 0.2);
  }
  if (Math.abs(across) <= half + (gap * 1.5) / cos && Math.abs(down) <= half + gap) return [" ", ""];
  return null;
}

function titleCell(col, row, rows) {
  const amount = title.cells[row * title.cols + (((col % title.cols) + title.cols) % title.cols)];
  if (amount < 0.45) return null;
  return shade(accent, 1.08 - (row / rows) * 0.3);
}

function shade(color, light) {
  const lit = color.map((value) => Math.min(255, Math.round((value * light) / 12) * 12));
  const bright = (lit[0] * 0.3 + lit[1] * 0.59 + lit[2] * 0.11) / 255;
  const level = Math.min(SHADES.length - 1, Math.floor((1 - bright) * SHADES.length));
  return [SHADES[level], `rgb(${lit})`];
}

function loop(time) {
  frame = requestAnimationFrame(loop);
  if (!grid || time - lastDraw < FRAME_MS) return;
  clock += Math.min(time - lastDraw, 100) / 1000;
  lastDraw = time;
  draw();
}

// Runs only while someone can see it, and holds still for reduced motion.
function play() {
  cancelAnimationFrame(frame);
  if (onScreen && !document.hidden && !calm.matches) frame = requestAnimationFrame(loop);
}

new ResizeObserver(fit).observe(canvas);
new IntersectionObserver(([entry]) => {
  onScreen = entry.isIntersecting;
  play();
}).observe(canvas);
document.addEventListener("visibilitychange", play);
calm.addEventListener("change", play);
document.fonts.load('900 100px "Site Font"').then(() => {
  drawTitle();
  if (grid) draw();
});
play();
