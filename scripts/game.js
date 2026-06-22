const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const menuScreen = document.getElementById("menuScreen");
const gameScreen = document.getElementById("gameScreen");
const pauseOverlay = document.getElementById("pauseOverlay");
const winnerOverlay = document.getElementById("winnerOverlay");
const winnerText = document.getElementById("winnerText");

const iceScoreEl = document.getElementById("iceScore");
const fireScoreEl = document.getElementById("fireScore");
const statusText = document.getElementById("statusText");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const soundBtn = document.getElementById("soundBtn");
const menuBtn = document.getElementById("menuBtn");
const playAgainBtn = document.getElementById("playAgainBtn");

const modeButtons = document.querySelectorAll(".mode-btn");
const diffButtons = document.querySelectorAll(".diff-btn");

const W = canvas.width;
const H = canvas.height;
const keys = new Set();

const config = {
  mode: "ai",
  difficulty: "normal"
};

const difficultyMap = {
  normal: { reaction: 0.075, error: 60, maxSpeed: 7.2 },
  hard: { reaction: 0.105, error: 34, maxSpeed: 8.7 },
  insane: { reaction: 0.145, error: 14, maxSpeed: 10.0 }
};

const state = {
  screen: "menu",
  paused: false,
  running: false,
  gameOver: false,
  frame: 0,
  shake: 0,
  winnerFlash: 0,
  particles: [],
  trails: [],
  stars: Array.from({ length: 130 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * 1.9 + 0.25,
    a: Math.random() * 0.7 + 0.12,
    s: Math.random() * 0.35 + 0.05
  })),
  ice: {
    x: 46, y: H / 2 - 72, w: 22, h: 144,
    vy: 0, score: 0, targetY: H / 2, color: "#70f7ff"
  },
  fire: {
    x: W - 68, y: H / 2 - 72, w: 22, h: 144,
    vy: 0, score: 0, targetY: H / 2, color: "#ff6848"
  },
  ball: {
    x: W / 2, y: H / 2, r: 13,
    vx: 8.4, vy: 4.1, maxSpeed: 18,
    spin: 0, lastHit: "fire"
  }
};

function switchScreen(name) {
  menuScreen.classList.toggle("active", name === "menu");
  gameScreen.classList.toggle("active", name === "game");
  state.screen = name;
}

modeButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    modeButtons.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    config.mode = btn.dataset.mode;
  });
});

diffButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    diffButtons.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    config.difficulty = btn.dataset.difficulty;
  });
});

function resetMatch() {
  state.ice.score = 0;
  state.fire.score = 0;
  state.ice.y = H / 2 - state.ice.h / 2;
  state.fire.y = H / 2 - state.fire.h / 2;
  state.running = true;
  state.paused = false;
  state.gameOver = false;
  state.particles.length = 0;
  state.trails.length = 0;
  statusText.textContent = config.mode === "ai" ? `Player vs AI · ${config.difficulty}` : "Two Player Match";
  winnerOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  pauseBtn.textContent = "Pause";
  updateScore();
  resetBall(Math.random() > 0.5 ? 1 : -1);
}

function startGame() {
  window.gameAudio.ensure();
  switchScreen("game");
  resetMatch();
}

function goMenu() {
  state.running = false;
  switchScreen("menu");
}

function updateScore() {
  iceScoreEl.textContent = state.ice.score;
  fireScoreEl.textContent = state.fire.score;
}

function resetBall(direction = 1) {
  const b = state.ball;
  b.x = W / 2;
  b.y = H / 2;
  const angle = (Math.random() * Math.PI / 3.1) - Math.PI / 6.2;
  const speed = 8.1;
  b.vx = Math.cos(angle) * speed * direction;
  b.vy = Math.sin(angle) * speed;
  b.spin = 0;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function spawnBurst(x, y, type, count = 28, power = 1) {
  const palette = type === "ice"
    ? ["#d7ffff", "#79f4ff", "#4d9cff", "#caffff"]
    : ["#fff0b7", "#ff9d52", "#ff5437", "#ff2a20"];

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (Math.random() * 7 + 2) * power;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: Math.random() * 4.8 + 1.2,
      life: Math.random() * 36 + 34,
      maxLife: 70,
      color: palette[(Math.random() * palette.length) | 0],
      type,
      gravity: type === "fire" ? -0.02 : 0.015
    });
  }
}

function spawnScoreExplosion(type) {
  const x = type === "ice" ? 110 : W - 110;
  const y = H / 2;
  spawnBurst(x, y, type, 120, 1.65);
  state.shake = 18;
}

function drawRoundRect(x, y, w, h, r, fill = true, stroke = false) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

function drawBackground() {
  const time = state.frame * 0.012;

  const bg = ctx.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0, "rgba(0, 188, 255, 0.16)");
  bg.addColorStop(.49, "rgba(7, 10, 29, 0.94)");
  bg.addColorStop(1, "rgba(255, 71, 29, 0.17)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const iceGlow = ctx.createRadialGradient(110, H/2, 0, 110, H/2, 430);
  iceGlow.addColorStop(0, "rgba(0, 224, 255, .22)");
  iceGlow.addColorStop(1, "rgba(0, 224, 255, 0)");
  ctx.fillStyle = iceGlow;
  ctx.fillRect(0, 0, W, H);

  const fireGlow = ctx.createRadialGradient(W-110, H/2, 0, W-110, H/2, 430);
  fireGlow.addColorStop(0, "rgba(255, 75, 22, .23)");
  fireGlow.addColorStop(1, "rgba(255, 75, 22, 0)");
  ctx.fillStyle = fireGlow;
  ctx.fillRect(0, 0, W, H);

  state.stars.forEach(s => {
    s.y += s.s;
    if (s.y > H) { s.y = -5; s.x = Math.random() * W; }
    ctx.fillStyle = `rgba(255,255,255,${s.a + Math.sin(time + s.x) * .08})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,.18)";
  ctx.setLineDash([13, 20]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W/2, 74);
  ctx.lineTo(W/2, H-74);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,.72)";
  ctx.font = "900 26px Inter, sans-serif";
  ctx.fillText("VS", W/2, 52);
  ctx.font = "800 12px Inter, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,.42)";
  ctx.fillText("FIRE SCORES", W/2 + 82, 52);
  ctx.restore();
}

function drawPaddle(p, type) {
  ctx.save();
  const glow = type === "ice" ? "rgba(98,239,255,.92)" : "rgba(255,91,43,.92)";
  const g = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
  if (type === "ice") {
    g.addColorStop(0, "#d7ffff");
    g.addColorStop(.45, "#64ebff");
    g.addColorStop(1, "#3389ff");
  } else {
    g.addColorStop(0, "#ffe09c");
    g.addColorStop(.45, "#ff784f");
    g.addColorStop(1, "#ff2b26");
  }

  ctx.shadowColor = glow;
  ctx.shadowBlur = 35;
  ctx.fillStyle = g;
  drawRoundRect(p.x, p.y, p.w, p.h, 12);

  ctx.shadowBlur = 12;
  ctx.fillStyle = "rgba(255,255,255,.65)";
  drawRoundRect(p.x + 6, p.y + 17, 5, p.h - 34, 7);

  ctx.restore();
}

function drawBall() {
  const b = state.ball;

  state.trails.push({ x: b.x, y: b.y, r: b.r, life: 1, type: b.lastHit });
  if (state.trails.length > 18) state.trails.shift();

  state.trails.forEach((t, i) => {
    const alpha = (i / state.trails.length) * .42;
    ctx.fillStyle = t.type === "ice" ? `rgba(115,245,255,${alpha})` : `rgba(255,99,50,${alpha})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r * (i / state.trails.length + .55), 0, Math.PI * 2);
    ctx.fill();
  });

  const g = ctx.createRadialGradient(b.x - 5, b.y - 5, 1, b.x, b.y, 34);
  if (b.lastHit === "ice") {
    g.addColorStop(0, "#ffffff");
    g.addColorStop(.35, "#c8ffff");
    g.addColorStop(.72, "#52eaff");
    g.addColorStop(1, "rgba(82,234,255,0)");
  } else {
    g.addColorStop(0, "#fffbd5");
    g.addColorStop(.34, "#ffca65");
    g.addColorStop(.72, "#ff562e");
    g.addColorStop(1, "rgba(255,86,46,0)");
  }

  ctx.save();
  ctx.shadowColor = b.lastHit === "ice" ? "rgba(100,239,255,.95)" : "rgba(255,82,38,.95)";
  ctx.shadowBlur = 42;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 12;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles() {
  state.particles = state.particles.filter(p => p.life > 0);
  state.particles.forEach(p => {
    p.life--;
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= .975;
    p.vy = p.vy * .975 + p.gravity;

    ctx.save();
    ctx.globalAlpha = p.life / p.maxLife;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = p.type === "fire" ? 19 : 16;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function updateAI() {
  const ai = state.fire;
  const b = state.ball;
  const d = difficultyMap[config.difficulty];

  let predictedY = b.y;
  if (b.vx > 0) {
    const timeToReach = (ai.x - b.x) / Math.max(b.vx, 1);
    predictedY = b.y + b.vy * timeToReach;
    while (predictedY < 40 || predictedY > H - 40) {
      if (predictedY < 40) predictedY = 80 - predictedY;
      if (predictedY > H - 40) predictedY = 2 * (H - 40) - predictedY;
    }
  } else {
    predictedY = H / 2 + Math.sin(state.frame * .025) * 120;
  }

  const mistake = Math.sin(state.frame * .047) * d.error;
  ai.targetY = predictedY + mistake;
  const center = ai.y + ai.h / 2;
  const desired = clamp(ai.targetY - center, -d.maxSpeed, d.maxSpeed);
  ai.vy = lerp(ai.vy, desired, d.reaction);
  ai.y += ai.vy;
}

function updatePaddles() {
  const moveSpeed = 10;

  state.ice.vy = 0;
  if (keys.has("w")) state.ice.vy = -moveSpeed;
  if (keys.has("s")) state.ice.vy = moveSpeed;
  state.ice.y += state.ice.vy;

  if (config.mode === "two") {
    state.fire.vy = 0;
    if (keys.has("arrowup")) state.fire.vy = -moveSpeed;
    if (keys.has("arrowdown")) state.fire.vy = moveSpeed;
    state.fire.y += state.fire.vy;
  } else {
    updateAI();
  }

  state.ice.y = clamp(state.ice.y, 24, H - state.ice.h - 24);
  state.fire.y = clamp(state.fire.y, 24, H - state.fire.h - 24);
}

function collidePaddle(p, type) {
  const b = state.ball;
  if (b.x + b.r > p.x && b.x - b.r < p.x + p.w && b.y + b.r > p.y && b.y - b.r < p.y + p.h) {
    const impact = (b.y - (p.y + p.h/2)) / (p.h/2);
    const direction = type === "ice" ? 1 : -1;
    const speed = Math.min(Math.hypot(b.vx, b.vy) * 1.055, b.maxSpeed);
    b.vx = Math.abs(speed * Math.cos(impact * .75)) * direction;
    b.vy = speed * Math.sin(impact * .9) + p.vy * .24;
    b.spin = impact * .35;
    b.x = type === "ice" ? p.x + p.w + b.r : p.x - b.r;
    b.lastHit = type;
    state.shake = 4;
    spawnBurst(b.x, b.y, type, 32, .9);
    type === "ice" ? window.gameAudio.hitIce() : window.gameAudio.hitFire();
  }
}

function updateBall() {
  const b = state.ball;
  b.vy += b.spin * .02;
  b.x += b.vx;
  b.y += b.vy;

  if (b.y - b.r < 0 || b.y + b.r > H) {
    b.vy *= -1;
    b.y = clamp(b.y, b.r, H - b.r);
    spawnBurst(b.x, b.y, b.lastHit, 16, .7);
    window.gameAudio.wall();
  }

  collidePaddle(state.ice, "ice");
  collidePaddle(state.fire, "fire");

  if (b.x < -50) {
    state.fire.score++;
    updateScore();
    statusText.textContent = "Inferno scores";
    spawnScoreExplosion("fire");
    window.gameAudio.score();
    checkWinner();
    if (!state.gameOver) setTimeout(() => resetBall(1), 420);
  }

  if (b.x > W + 50) {
    state.ice.score++;
    updateScore();
    statusText.textContent = "Frost scores";
    spawnScoreExplosion("ice");
    window.gameAudio.score();
    checkWinner();
    if (!state.gameOver) setTimeout(() => resetBall(-1), 420);
  }
}

function checkWinner() {
  if (state.ice.score >= 7 || state.fire.score >= 7) {
    state.gameOver = true;
    state.running = false;
    const winner = state.ice.score > state.fire.score ? "ICE KINGDOM WINS" : "INFERNO EMPIRE WINS";
    winnerText.textContent = winner;
    statusText.textContent = "Match complete";
    winnerOverlay.classList.remove("hidden");
    window.gameAudio.win();
    for (let i = 0; i < 5; i++) {
      setTimeout(() => spawnBurst(W/2, H/2, state.ice.score > state.fire.score ? "ice" : "fire", 80, 2), i * 130);
    }
  }
}

function update() {
  state.frame++;
  if (!state.running || state.paused || state.gameOver) return;

  if (state.shake > 0) state.shake *= .86;

  updatePaddles();
  updateBall();
}

function render() {
  ctx.save();
  const sx = (Math.random() - .5) * state.shake;
  const sy = (Math.random() - .5) * state.shake;
  ctx.translate(sx, sy);

  ctx.clearRect(-30, -30, W + 60, H + 60);
  drawBackground();
  drawParticles();
  drawPaddle(state.ice, "ice");
  drawPaddle(state.fire, "fire");
  drawBall();

  ctx.restore();
}

function loop() {
  update();
  render();
  requestAnimationFrame(loop);
}

function togglePause() {
  if (state.gameOver || state.screen !== "game") return;
  state.paused = !state.paused;
  pauseOverlay.classList.toggle("hidden", !state.paused);
  pauseBtn.textContent = state.paused ? "Resume" : "Pause";
}

function pointerToGameY(evt) {
  const rect = canvas.getBoundingClientRect();
  const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
  return ((clientY - rect.top) / rect.height) * H;
}

let activeTouchSide = null;
canvas.addEventListener("pointerdown", (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  activeTouchSide = x < W / 2 ? "ice" : "fire";
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener("pointermove", (e) => {
  if (!activeTouchSide || state.paused || state.gameOver) return;
  if (config.mode === "ai" && activeTouchSide === "fire") return;
  const y = pointerToGameY(e);
  const p = activeTouchSide === "ice" ? state.ice : state.fire;
  p.y = clamp(y - p.h / 2, 24, H - p.h - 24);
});

canvas.addEventListener("pointerup", () => { activeTouchSide = null; });
canvas.addEventListener("pointercancel", () => { activeTouchSide = null; });

document.addEventListener("keydown", e => {
  const key = e.key.toLowerCase();
  keys.add(key);
  if (key === " " || key === "escape") togglePause();
});

document.addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));

startBtn.addEventListener("click", startGame);
pauseBtn.addEventListener("click", togglePause);
menuBtn.addEventListener("click", goMenu);
playAgainBtn.addEventListener("click", resetMatch);
soundBtn.addEventListener("click", () => {
  const enabled = window.gameAudio.toggle();
  soundBtn.textContent = enabled ? "Sound: On" : "Sound: Off";
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

loop();
