const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const levelEl = document.getElementById("levelValue");
const scoreEl = document.getElementById("scoreValue");
const remainingEl = document.getElementById("remainingValue");
const timeStatEl = document.getElementById("timeStat");
const timeEl = document.getElementById("timeValue");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayDesc = document.getElementById("overlayDesc");
const startBtn = document.getElementById("startBtn");
const secondaryBtn = document.getElementById("secondaryBtn");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const soundBtn = document.getElementById("soundBtn");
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
  mode: "MENU", // MENU | PLAYING | LEVEL_COMPLETE | VICTORY | GAMEOVER
  level: 1,
  unlockedLevel: Number(localStorage.getItem("techRepairUnlockedLevel")) || 1,
  soundEnabled: true,
  score: 0,
  mistakes: 0,
  repaired: 0,
  timeLeft: 60,
  selectedTool: "screwdriver",
  device: null,
  drag: null, // { startX, startY, currX, currY, sourcePart }
  feedbackFlash: null, // { color, life, maxLife }
  particles: [],
  floatingTexts: [],
  lastTime: 0,
  shake: 0,
};

let audioCtx = null;

function playSound(type) {
  if (!state.soundEnabled) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  if (!audioCtx) audioCtx = new AudioContextClass();
  if (audioCtx.state === "suspended") audioCtx.resume();

  const now = audioCtx.currentTime;
  const playTone = (freq, endFreq, duration, wave = "sine", delay = 0, gainVal = 0.12) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now + delay);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + delay + duration);
    }
    gain.gain.setValueAtTime(gainVal, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + duration);
  };

  if (type === "connect") {
    playTone(520, 880, 0.12, "sine");
  } else if (type === "error") {
    playTone(190, 110, 0.18, "sawtooth", 0, 0.09);
  } else if (type === "success") {
    playTone(523.25, 523.25, 0.12, "triangle", 0, 0.14);
    playTone(659.25, 659.25, 0.12, "triangle", 0.1, 0.14);
    playTone(783.99, 1046.5, 0.25, "triangle", 0.2, 0.15);
  } else if (type === "fail") {
    playTone(360, 240, 0.18, "sawtooth", 0, 0.1);
    playTone(240, 130, 0.28, "sawtooth", 0.18, 0.1);
  }
}

function setTool(tool) {
  if (!TOOLS[tool]) return;
  state.selectedTool = tool;
  toolButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tool === tool);
  });
}

function spawnDevice() {
  let tpl;
  if (state.level === 1) {
    tpl = {
      name: "Training Unit Mk-I",
      width: 340,
      height: 270,
      bodyColor: "#1f2937",
      parts: [
        { label: "Frame Screw", tool: "screwdriver", rx: 0.25, ry: 0.35, r: 24 },
        { label: "Power Pin", tool: "solder", rx: 0.75, ry: 0.35, r: 24 },
        { label: "Thermal Pad", tool: "paste", rx: 0.5, ry: 0.75, r: 24 },
      ],
      blockers: [],
    };
  } else if (state.level === 2) {
    tpl = {
      name: "Master Core Mk-IX",
      width: 500,
      height: 340,
      bodyColor: "#1b2333",
      parts: [
        { label: "Core Screw", tool: "screwdriver", rx: 0.2, ry: 0.28, r: 22 },
        { label: "HV Capacitor", tool: "solder", rx: 0.8, ry: 0.28, r: 22 },
        { label: "Holo Display", tool: "screen", rx: 0.5, ry: 0.22, r: 24 },
        { label: "Quantum CPU", tool: "paste", rx: 0.2, ry: 0.74, r: 22 },
        { label: "Bus Relay", tool: "solder", rx: 0.8, ry: 0.74, r: 22 },
        { label: "Chassis Lock", tool: "screwdriver", rx: 0.5, ry: 0.8, r: 22 },
      ],
      blockers: [
        { rx: 0.35, ry: 0.5, vx: 110, vy: 75, r: 16 },
        { rx: 0.65, ry: 0.5, vx: -95, vy: -85, r: 16 },
        { rx: 0.5, ry: 0.38, vx: 130, vy: -60, r: 14 },
      ],
    };
  } else {
    tpl = {
      ...DEVICE_TEMPLATES[Math.floor(Math.random() * DEVICE_TEMPLATES.length)],
      blockers: [],
    };
  }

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
    blockers: (tpl.blockers || []).map((b) => ({
      x: x + b.rx * tpl.width,
      y: y + b.ry * tpl.height,
      vx: b.vx,
      vy: b.vy,
      r: b.r,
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
  state.level = 1;
  state.score = 0;
  state.mistakes = 0;
  state.repaired = 0;
  state.timeLeft = 60;
  state.particles = [];
  state.floatingTexts = [];
  state.shake = 0;
  spawnDevice();
  overlay.classList.add("hidden");
  syncHud();
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function isPathBlocked(x1, y1, x2, y2) {
  if (!state.device || !state.device.blockers) return false;
  return state.device.blockers.some((b) => distToSegment(b.x, b.y, x1, y1, x2, y2) <= b.r + 4);
}

function showVictory() {
  state.mode = "VICTORY";
  playSound("success");
  overlayTitle.textContent = "MASTER REPAIR COMPLETE!";
  overlayDesc.textContent = `You restored the Master Core Mk-IX! Final Score: ${state.score} | Mistakes: ${state.mistakes}`;
  startBtn.textContent = "Play Again";
  secondaryBtn.textContent = "Replay Level 2";
  secondaryBtn.classList.remove("hidden");
  overlay.classList.remove("hidden");
}

function showLevelComplete() {
  state.mode = "LEVEL_COMPLETE";
  playSound("success");
  state.unlockedLevel = Math.max(state.unlockedLevel, state.level + 1);
  localStorage.setItem("techRepairUnlockedLevel", String(state.unlockedLevel));
  overlayTitle.textContent = `Level ${state.level} Complete!`;
  overlayDesc.textContent = `Level ${state.level + 1} Unlocked! Score: ${state.score} | Mistakes: ${state.mistakes}`;
  startBtn.textContent = "Continue";
  secondaryBtn.textContent = "Retry Level";
  secondaryBtn.classList.remove("hidden");
  overlay.classList.remove("hidden");
}

function retryCurrentLevel() {
  state.mode = "PLAYING";
  pauseBtn.textContent = "Pause";
  state.timeLeft = 60;
  state.mistakes = 0;
  state.particles = [];
  state.floatingTexts = [];
  state.shake = 0;
  spawnDevice();
  overlay.classList.add("hidden");
  syncHud();
}

function togglePause() {
  if (state.mode === "PLAYING") {
    state.mode = "PAUSED";
    pauseBtn.textContent = "Resume";
  } else if (state.mode === "PAUSED") {
    state.mode = "PLAYING";
    pauseBtn.textContent = "Pause";
  }
}

function nextLevel() {
  state.level += 1;
  retryCurrentLevel();
}

function endGame() {
  state.mode = "GAMEOVER";
  playSound("fail");
  overlayTitle.textContent = "TIME'S UP — REPAIR FAILED!";
  overlayDesc.textContent = `The timer ran out on Level ${state.level} before all connections were restored. Score: ${state.score}`;
  startBtn.textContent = "Retry Level";
  secondaryBtn.textContent = "Restart Game";
  secondaryBtn.classList.remove("hidden");
  overlay.classList.remove("hidden");
}

function syncHud() {
  levelEl.textContent = state.level;
  scoreEl.textContent = state.score;
  const remaining = state.device
    ? state.device.parts.filter((p) => !p.fixed).length
    : 0;
  remainingEl.textContent = remaining;

  if (state.level === 1) {
    timeStatEl.style.display = "none";
  } else {
    timeStatEl.style.display = "flex";
    timeEl.textContent = `${Math.ceil(state.timeLeft)}s`;
    timeEl.style.color = state.timeLeft <= 10 ? "#f87171" : "#e6edf3";
  }
}

function getCanvasPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (canvas.width / rect.width),
    y: (clientY - rect.top) * (canvas.height / rect.height),
  };
}

function repairPart(part) {
  if (part.tool === state.selectedTool) {
    part.fixed = true;
    state.score += 100;
    playSound("connect");
    state.feedbackFlash = { color: "#34d399", life: 0.25, maxLife: 0.25 };
    spawnParticles(part.cx, part.cy, TOOLS[part.tool].color, 18);
    spawnFloatingText(part.cx, part.cy - 18, "+100 CONNECTED", "#34d399");

    if (state.device.parts.every((p) => p.fixed)) {
      state.repaired += 1;
      const timeBonus = state.level > 1 ? Math.round(state.timeLeft * 5) : 0;
      const totalBonus = 150 + timeBonus;
      state.score += totalBonus;
      state.device.operational = true;
      state.device.operationalTimer = 0.8;
      spawnParticles(state.device.x + state.device.width / 2, state.device.y + state.device.height / 2, "#34d399", 28);
      spawnFloatingText(canvas.width / 2, state.device.y - 16, `SYSTEM OPERATIONAL +${totalBonus}!`, "#34d399");
    }
  } else {
    state.mistakes += 1;
    playSound("error");
    state.score = Math.max(0, state.score - 25);
    state.shake = 0.25;
    state.feedbackFlash = { color: "#f87171", life: 0.3, maxLife: 0.3 };
    spawnParticles(part.cx, part.cy, "#f87171", 10);
    spawnFloatingText(part.cx, part.cy - 18, `WRONG TOOL! NEED ${TOOLS[part.tool].label.toUpperCase()}`, "#f87171");
  }
  syncHud();
}

function handlePointerDown(clientX, clientY) {
  if (state.mode !== "PLAYING" || !state.device) return;
  const pt = getCanvasPoint(clientX, clientY);
  const hubX = state.device.x + state.device.width / 2;
  const hubY = state.device.y + state.device.height / 2;

  if (Math.hypot(pt.x - hubX, pt.y - hubY) <= 20) {
    state.drag = { startX: hubX, startY: hubY, currX: pt.x, currY: pt.y, sourcePart: null };
    return;
  }

  for (const part of state.device.parts) {
    if (!part.fixed && Math.hypot(pt.x - part.cx, pt.y - part.cy) <= part.r) {
      state.drag = { startX: part.cx, startY: part.cy, currX: pt.x, currY: pt.y, sourcePart: part };
      return;
    }
  }
}

function handlePointerMove(clientX, clientY) {
  if (!state.drag) return;
  const pt = getCanvasPoint(clientX, clientY);
  state.drag.currX = pt.x;
  state.drag.currY = pt.y;
}

function handlePointerUp(clientX, clientY) {
  if (!state.drag || state.mode !== "PLAYING" || !state.device) {
    state.drag = null;
    return;
  }

  const pt = getCanvasPoint(clientX, clientY);
  const hubX = state.device.x + state.device.width / 2;
  const hubY = state.device.y + state.device.height / 2;

  if (state.drag.sourcePart) {
    const part = state.drag.sourcePart;
    const droppedOnHub = Math.hypot(pt.x - hubX, pt.y - hubY) <= 24;
    const clickedSelf = Math.hypot(pt.x - part.cx, pt.y - part.cy) <= part.r;
    if (droppedOnHub || clickedSelf) {
      if (isPathBlocked(hubX, hubY, part.cx, part.cy)) {
        state.mistakes += 1;
        state.score = Math.max(0, state.score - 25);
        syncHud();
        spawnParticles(part.cx, part.cy, "#f87171", 12);
        spawnFloatingText(part.cx, part.cy - 14, "PATH BLOCKED!", "#f87171");
        state.shake = 0.2;
        state.feedbackFlash = { color: "#f87171", life: 0.25, maxLife: 0.25 };
      } else {
        repairPart(part);
      }
    }
  } else {
    for (const part of state.device.parts) {
      if (!part.fixed && Math.hypot(pt.x - part.cx, pt.y - part.cy) <= part.r + 6) {
        if (isPathBlocked(hubX, hubY, part.cx, part.cy)) {
          state.mistakes += 1;
          state.score = Math.max(0, state.score - 25);
          syncHud();
          spawnParticles(part.cx, part.cy, "#f87171", 12);
          spawnFloatingText(part.cx, part.cy - 14, "PATH BLOCKED!", "#f87171");
          state.shake = 0.2;
          state.feedbackFlash = { color: "#f87171", life: 0.25, maxLife: 0.25 };
        } else {
          repairPart(part);
        }
        break;
      }
    }
  }

  state.drag = null;
}

function update(dt) {
  if (state.mode === "PLAYING") {
    if (state.device && state.device.operational) {
      state.device.operationalTimer -= dt;
      if (state.device.operationalTimer <= 0) {
        if (state.level === 1) {
          showLevelComplete();
          return;
        }
        if (state.level === 2) {
          showVictory();
          return;
        }
        spawnDevice();
      }
    }

    // Update moving blockers inside the machine
    if (state.device && state.device.blockers && !state.device.operational) {
      const d = state.device;
      const pad = 22;
      for (const b of d.blockers) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x - b.r < d.x + pad || b.x + b.r > d.x + d.width - pad) {
          b.vx *= -1;
          b.x = Math.max(d.x + pad + b.r, Math.min(d.x + d.width - pad - b.r, b.x));
        }
        if (b.y - b.r < d.y + pad || b.y + b.r > d.y + d.height - pad) {
          b.vy *= -1;
          b.y = Math.max(d.y + pad + b.r, Math.min(d.y + d.height - pad - b.r, b.y));
        }

        // Check if active drag wire hits this blocker
        if (state.drag) {
          const hit = distToSegment(b.x, b.y, state.drag.startX, state.drag.startY, state.drag.currX, state.drag.currY) <= b.r;
          if (hit) {
            spawnParticles(state.drag.currX, state.drag.currY, "#f87171", 12);
            spawnFloatingText(state.drag.currX, state.drag.currY - 14, "BLOCKED!", "#f87171");
            state.shake = 0.2;
            state.feedbackFlash = { color: "#f87171", life: 0.25, maxLife: 0.25 };
            state.drag = null;
          }
        }
      }
    }

    if (state.level > 1) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        syncHud();
        endGame();
        return;
      }
    }
    syncHud();
  }

  if (state.shake > 0) {
    state.shake = Math.max(0, state.shake - dt);
  }

  if (state.feedbackFlash) {
    state.feedbackFlash.life -= dt;
    if (state.feedbackFlash.life <= 0) {
      state.feedbackFlash = null;
    }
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
  // Deep cybernetic workbench background
  const grad = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    40,
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.7
  );
  grad.addColorStop(0, "#111b27");
  grad.addColorStop(1, "#090d14");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Minor & major blueprint grid
  const step = 32;
  for (let x = 0; x < canvas.width; x += step) {
    ctx.strokeStyle = x % (step * 4) === 0 ? "rgba(56, 189, 248, 0.14)" : "rgba(56, 189, 248, 0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += step) {
    ctx.strokeStyle = y % (step * 4) === 0 ? "rgba(56, 189, 248, 0.14)" : "rgba(56, 189, 248, 0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Corner HUD brackets
  ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
  ctx.lineWidth = 2;
  const pad = 16;
  const len = 22;
  const corners = [
    [pad, pad, 1, 1],
    [canvas.width - pad, pad, -1, 1],
    [pad, canvas.height - pad, 1, -1],
    [canvas.width - pad, canvas.height - pad, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * len);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * len, cy);
    ctx.stroke();
  }
}

function drawDevice() {
  const d = state.device;
  if (!d) return;

  const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);
  const fixedCount = d.parts.filter((p) => p.fixed).length;
  const powerRatio = fixedCount / d.parts.length;
  const hasDamage = powerRatio < 1;

  // Machine shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
  ctx.beginPath();
  ctx.roundRect(d.x + 8, d.y + 10, d.width, d.height, 18);
  ctx.fill();

  // Metallic chassis with gradual power-up glow
  ctx.save();
  if (powerRatio > 0) {
    ctx.shadowColor = hasDamage ? "rgba(56, 189, 248, 0.55)" : "rgba(52, 211, 153, 0.85)";
    ctx.shadowBlur = 10 + 22 * powerRatio;
  }
  ctx.fillStyle = d.bodyColor;
  ctx.strokeStyle = hasDamage
    ? `rgba(${Math.round(248 - 192 * powerRatio)}, ${Math.round(113 + 76 * powerRatio)}, ${Math.round(113 + 135 * powerRatio)}, 0.75)`
    : "rgba(52, 211, 153, 0.95)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(d.x, d.y, d.width, d.height, 18);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Inner circuit frame (brightens as powerRatio increases)
  ctx.strokeStyle = hasDamage
    ? `rgba(56, 189, 248, ${0.15 + 0.55 * powerRatio})`
    : "rgba(52, 211, 153, 0.85)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(d.x + 12, d.y + 12, d.width - 24, d.height - 24, 12);
  ctx.stroke();

  // Power / Operational progress bar at bottom of chassis
  const barW = d.width - 64;
  const barH = 6;
  const barX = d.x + 32;
  const barY = d.y + d.height - 22;
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 3);
  ctx.fill();

  if (powerRatio > 0) {
    ctx.fillStyle = hasDamage ? "#38bdf8" : "#34d399";
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * powerRatio, barH, 3);
    ctx.fill();
  }

  // Central circuit hub node
  const hubX = d.x + d.width / 2;
  const hubY = d.y + d.height / 2;

  // Circuit traces & visual connection points from hub to each component
  for (const part of d.parts) {
    const midX = (hubX + part.cx) / 2;

    ctx.save();
    ctx.lineWidth = 2.5;
    if (part.fixed) {
      ctx.strokeStyle = "rgba(52, 211, 153, 0.75)";
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = "rgba(248, 113, 113, 0.55)";
      ctx.setLineDash([6, 6]);
    }

    ctx.beginPath();
    ctx.moveTo(hubX, hubY);
    ctx.lineTo(midX, hubY);
    ctx.lineTo(midX, part.cy);
    ctx.lineTo(part.cx, part.cy);
    ctx.stroke();
    if (state.feedbackFlash) {
    ctx.save();
    ctx.globalAlpha = 0.28 * (state.feedbackFlash.life / state.feedbackFlash.maxLife);
    ctx.strokeStyle = state.feedbackFlash.color;
    ctx.lineWidth = 12;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  ctx.restore();

    // Connection point (PCB solder pad) at the elbow
    ctx.fillStyle = part.fixed ? "#34d399" : "#fbbf24";
    ctx.beginPath();
    ctx.arc(midX, part.cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw central circuit node
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = hasDamage ? "#38bdf8" : "#34d399";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(hubX, hubY, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = hasDamage ? "#38bdf8" : "#34d399";
  ctx.beginPath();
  ctx.arc(hubX, hubY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Corner bolts
  ctx.fillStyle = "#64748b";
  const boltOffset = 18;
  for (const [bx, by] of [
    [d.x + boltOffset, d.y + boltOffset],
    [d.x + d.width - boltOffset, d.y + boltOffset],
    [d.x + boltOffset, d.y + d.height - boltOffset],
    [d.x + d.width - boltOffset, d.y + d.height - boltOffset],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Machine title & status LED
  ctx.fillStyle = "#e6edf3";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(d.name.toUpperCase(), canvas.width / 2, d.y - 16);

  ctx.fillStyle = hasDamage ? `rgba(248, 113, 113, ${0.4 + 0.6 * pulse})` : "#34d399";
  ctx.beginPath();
  ctx.arc(d.x + d.width - 24, d.y + 24, 5, 0, Math.PI * 2);
  ctx.fill();

  // Damaged / repaired parts
  for (const part of d.parts) {
    const toolColor = TOOLS[part.tool].color;

    if (!part.fixed) {
      // Pulsing outer warning ring
      ctx.strokeStyle = `rgba(248, 113, 113, ${0.25 + 0.45 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(part.cx, part.cy, part.r + 6 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(part.cx, part.cy, part.r, 0, Math.PI * 2);

    if (part.fixed) {
      ctx.fillStyle = "rgba(52, 211, 153, 0.2)";
      ctx.strokeStyle = "#34d399";
    } else {
      ctx.fillStyle = "rgba(248, 113, 113, 0.16)";
      ctx.strokeStyle = toolColor;
    }

    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();

    // Jagged damage crack lines when unfixed
    if (!part.fixed) {
      ctx.strokeStyle = "rgba(251, 191, 36, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(part.cx - 8, part.cy - 6);
      ctx.lineTo(part.cx, part.cy + 2);
      ctx.lineTo(part.cx + 7, part.cy - 5);
      ctx.stroke();
    }

    ctx.fillStyle = part.fixed ? "#34d399" : "#e6edf3";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(part.fixed ? "OK" : part.label, part.cx, part.cy + part.r + 18);
  }

  // Moving blockers (Level 2 obstacles)
  if (d.blockers && !d.operational) {
    for (const b of d.blockers) {
      ctx.save();
      ctx.fillStyle = "rgba(248, 113, 113, 0.28)";
      ctx.strokeStyle = "#f87171";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#f87171";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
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

  if (state.mode === "PLAYING" && state.device) {
    const totalSteps = state.device.parts.length;
    const fixedCount = state.device.parts.filter((p) => p.fixed).length;
    const nextPart = state.device.parts.find((p) => !p.fixed);

    const stepText = nextPart
      ? `STEP ${fixedCount + 1}/${totalSteps}: Select ${TOOLS[nextPart.tool].label} (${
          Object.keys(TOOLS).indexOf(nextPart.tool) + 1
        }) → Connect "${nextPart.label}"`
      : "ALL STEPS COMPLETE — SYSTEM OPERATIONAL!";

    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = nextPart ? "rgba(56, 189, 248, 0.45)" : "rgba(52, 211, 153, 0.75)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(120, 14, canvas.width - 240, 34, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = nextPart ? "#e6edf3" : "#34d399";
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(stepText, canvas.width / 2, 36);
  }

  if (state.drag) {
    ctx.save();
    ctx.strokeStyle = TOOLS[state.selectedTool].color;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = TOOLS[state.selectedTool].color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(state.drag.startX, state.drag.startY);
    ctx.lineTo(state.drag.currX, state.drag.currY);
    ctx.stroke();
    if (state.feedbackFlash) {
    ctx.save();
    ctx.globalAlpha = 0.28 * (state.feedbackFlash.life / state.feedbackFlash.maxLife);
    ctx.strokeStyle = state.feedbackFlash.color;
    ctx.lineWidth = 12;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  ctx.restore();
  }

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

  if (state.feedbackFlash) {
    ctx.save();
    ctx.globalAlpha = 0.28 * (state.feedbackFlash.life / state.feedbackFlash.maxLife);
    ctx.strokeStyle = state.feedbackFlash.color;
    ctx.lineWidth = 12;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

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

canvas.addEventListener("mousedown", (e) => handlePointerDown(e.clientX, e.clientY));
window.addEventListener("mousemove", (e) => handlePointerMove(e.clientX, e.clientY));
window.addEventListener("mouseup", (e) => handlePointerUp(e.clientX, e.clientY));

canvas.addEventListener("touchstart", (e) => {
  e.preventDefault();
  const t = e.touches[0];
  if (t) handlePointerDown(t.clientX, t.clientY);
}, { passive: false });

canvas.addEventListener("touchmove", (e) => {
  e.preventDefault();
  const t = e.touches[0];
  if (t) handlePointerMove(t.clientX, t.clientY);
}, { passive: false });

canvas.addEventListener("touchend", (e) => {
  e.preventDefault();
  const t = e.changedTouches[0];
  if (t) handlePointerUp(t.clientX, t.clientY);
}, { passive: false });

soundBtn.addEventListener("click", () => {
  state.soundEnabled = !state.soundEnabled;
  soundBtn.textContent = state.soundEnabled ? "Sound: ON" : "Sound: OFF";
});

pauseBtn.addEventListener("click", togglePause);
restartBtn.addEventListener("click", () => {
  if (state.mode === "PLAYING" || state.mode === "PAUSED") {
    retryCurrentLevel();
  }
});

startBtn.addEventListener("click", () => {
  if (state.mode === "LEVEL_COMPLETE") {
    nextLevel();
  } else if (state.mode === "GAMEOVER") {
    retryCurrentLevel();
  } else {
    secondaryBtn.classList.add("hidden");
    startGame();
  }
});

secondaryBtn.addEventListener("click", () => {
  if (state.mode === "LEVEL_COMPLETE" || state.mode === "VICTORY") {
    retryCurrentLevel();
  } else {
    secondaryBtn.classList.add("hidden");
    startGame();
  }
});

requestAnimationFrame(loop);
