const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("scoreValue");
const repairedEl = document.getElementById("repairedValue");
const timeEl = document.getElementById("timeValue");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayDesc = document.getElementById("overlayDesc");
const startBtn = document.getElementById("startBtn");
const toolButtons = Array.from(document.querySelectorAll(".tool-btn"));

const TOOLS = {
  screwdriver: { label: "Screwdriver", color: "#38bdf8" },
  solder: { label: "Soldering Iron", color: "#fbbf24" },
  paste: { label: "Thermal Paste", color: "#34d399" },
  screen: { label: "Screen Kit", color: "#a78bfa" },
};

const DEVICE_TEMPLATES = [
  {
    name: "Smartphone X",
    width: 240,
    height: 360,
    bodyColor: "#1f2937",
    parts: [
      { label: "Cracked Glass", tool: "screen", rx: 0.5, ry: 0.35, r: 34 },
      { label: "Loose Frame Screw", tool: "screwdriver", rx: 0.25, ry: 0.78, r: 22 },
      { label: "Charging Port", tool: "solder", rx: 0.5, ry: 0.86, r: 24 },
    ],
  },
  {
    name: "Pro Laptop",
    width: 420,
    height: 290,
    bodyColor: "#263040",
    parts: [
      { label: "Overheating CPU", tool: "paste", rx: 0.32, ry: 0.42, r: 28 },
      { label: "Blown Capacitor", tool: "solder", rx: 0.68, ry: 0.38, r: 24 },
      { label: "Hinge Screw", tool: "screwdriver", rx: 0.22, ry: 0.78, r: 22 },
      { label: "Display Panel", tool: "screen", rx: 0.65, ry: 0.72, r: 30 },
    ],
  },
  {
    name: "Retro Console",
    width: 340,
    height: 260,
    bodyColor: "#2d2a3e",
    parts: [
      { label: "Cartridge Pin", tool: "solder", rx: 0.5, ry: 0.3, r: 26 },
      { label: "Shell Screw", tool: "screwdriver", rx: 0.24, ry: 0.65, r: 22 },
      { label: "Dry Thermal Pad", tool: "paste", rx: 0.74, ry: 0.62, r: 26 },
    ],
  },
];

const state = {
  mode: "MENU", // MENU | PLAYING | GAMEOVER
  score: 0,
  repaired: 0,
  timeLeft: 60,
  selectedTool: "screwdriver",
  device: null,
  particles: [],
  floatingTexts: [],
  lastTime: 0,
  shake: 0,
};

function setTool(tool) {
  if (!TOOLS[tool]) return;
  state.selectedTool = tool;
  toolButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tool === tool);
  });
}

function spawnDevice() {
  const tpl = DEVICE_TEMPLATES[Math.floor(Math.random() * DEVICE_TEMPLATES.length)];
  const x = (canvas.width - tpl.width) / 2;
  const y = (canvas.height - tpl.height) / 2 + 12;

  state.device = {
    name: tpl.name,
    x,
    y,
    width: tpl.width,
    height: tpl.height,
    bodyColor: tpl.bodyColor,
    parts: tpl.parts.map((p) => ({
      ...p,
      cx: x + p.rx * tpl.width,
      cy: y + p.ry * tpl.height,
      fixed: false,
    })),
  };
}

function spawnParticles(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 140;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.45 + Math.random() * 0.25,
      maxLife: 0.7,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

function spawnFloatingText(x, y, text, color) {
  state.floatingTexts.push({
    x,
    y,
    text,
    color,
    life: 0.85,
  });
}

function startGame() {
  state.mode = "PLAYING";
  state.score = 0;
  state.repaired = 0;
  state.timeLeft = 60;
  state.particles = [];
  state.floatingTexts = [];
  state.shake = 0;
  spawnDevice();
  overlay.classList.add("hidden");
  syncHud();
}

function endGame() {
  state.mode = "GAMEOVER";
  overlayTitle.textContent = "Shift Complete!";
  overlayDesc.textContent = `You repaired ${state.repaired} device(s) and scored ${state.score} points.`;
  startBtn.textContent = "Play Again";
  overlay.classList.remove("hidden");
}

function syncHud() {
  scoreEl.textContent = state.score;
  repairedEl.textContent = state.repaired;
  timeEl.textContent = `${Math.ceil(state.timeLeft)}s`;
}

function handleCanvasClick(e) {
  if (state.mode !== "PLAYING" || !state.device) return;

  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const mx = (e.clientX - rect.left) * scaleX;
  const my = (e.clientY - rect.top) * scaleY;

  for (const part of state.device.parts) {
    if (part.fixed) continue;
    const dist = Math.hypot(mx - part.cx, my - part.cy);
    if (dist <= part.r) {
      if (part.tool === state.selectedTool) {
        part.fixed = true;
        state.score += 100;
        spawnParticles(part.cx, part.cy, TOOLS[part.tool].color, 18);
        spawnFloatingText(part.cx, part.cy - 18, "+100 FIXED", "#34d399");

        if (state.device.parts.every((p) => p.fixed)) {
          state.repaired += 1;
          state.score += 150;
          spawnFloatingText(canvas.width / 2, state.device.y - 16, "DEVICE REPAIRED +150!", "#38bdf8");
          spawnDevice();
        }
      } else {
        state.score = Math.max(0, state.score - 25);
        state.shake = 0.2;
        spawnParticles(part.cx, part.cy, "#f87171", 10);
        spawnFloatingText(part.cx, part.cy - 18, `NEED ${TOOLS[part.tool].label.toUpperCase()}`, "#f87171");
      }
      syncHud();
      break;
    }
  }
}

function update(dt) {
  if (state.mode === "PLAYING") {
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      syncHud();
      endGame();
      return;
    }
    syncHud();
  }

  if (state.shake > 0) {
    state.shake = Math.max(0, state.shake - dt);
  }

  state.particles = state.particles.filter((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    return p.life > 0;
  });

  state.floatingTexts = state.floatingTexts.filter((t) => {
    t.y -= 36 * dt;
    t.life -= dt;
    return t.life > 0;
  });
}

function drawGrid() {
  ctx.strokeStyle = "#1d2530";
  ctx.lineWidth = 1;
  const step = 32;
  for (let x = 0; x < canvas.width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
}

function drawDevice() {
  const d = state.device;
  if (!d) return;

  // Device shadow & body
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.roundRect(d.x + 6, d.y + 8, d.width, d.height, 18);
  ctx.fill();

  ctx.fillStyle = d.bodyColor;
  ctx.strokeStyle = "#4b5563";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(d.x, d.y, d.width, d.height, 18);
  ctx.fill();
  ctx.stroke();

  // Device title
  ctx.fillStyle = "#e6edf3";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(d.name, canvas.width / 2, d.y - 16);

  // Parts
  for (const part of d.parts) {
    const toolColor = TOOLS[part.tool].color;
    ctx.beginPath();
    ctx.arc(part.cx, part.cy, part.r, 0, Math.PI * 2);

    if (part.fixed) {
      ctx.fillStyle = "rgba(52, 211, 153, 0.2)";
      ctx.strokeStyle = "#34d399";
    } else {
      ctx.fillStyle = "rgba(248, 113, 113, 0.18)";
      ctx.strokeStyle = toolColor;
    }

    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = part.fixed ? "#34d399" : "#e6edf3";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(part.fixed ? "OK" : part.label, part.cx, part.cy + part.r + 16);
  }
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  if (state.shake > 0) {
    const mag = 6 * (state.shake / 0.2);
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  drawGrid();
  drawDevice();

  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const t of state.floatingTexts) {
    ctx.globalAlpha = Math.min(1, t.life * 1.4);
    ctx.fillStyle = t.color;
    ctx.font = "700 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function loop(timestamp) {
  const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000 || 0);
  state.lastTime = timestamp;

  update(dt);
  render();
  requestAnimationFrame(loop);
}

toolButtons.forEach((btn) => {
  btn.addEventListener("click", () => setTool(btn.dataset.tool));
});

window.addEventListener("keydown", (e) => {
  if (e.key === "1") setTool("screwdriver");
  if (e.key === "2") setTool("solder");
  if (e.key === "3") setTool("paste");
  if (e.key === "4") setTool("screen");
});

canvas.addEventListener("click", handleCanvasClick);
startBtn.addEventListener("click", startGame);

requestAnimationFrame(loop);
