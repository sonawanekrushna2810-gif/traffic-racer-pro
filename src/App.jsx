import { useEffect, useRef, useState } from "react";

/*
  TRAFFIC RACER PRO — ADVANCED EDITION car traffic game
  Only React, only one file. No images, no sound files, no extra library.
  Modes, garage cars, upgrades, power-ups, weather, police chase,
  hazards, missions, music and CrazyGames SDK are all in this file.

  Run: put this file as src/App.jsx in a Vite React project, then `npm run dev`.
  Publish: `npm run build`, then upload the `dist` folder (Netlify / Vercel).

  Controls:
  - Left / Right arrow or A / D -> steer        - Drag on screen -> steer (mobile)
  - Up / Down arrow or W / S    -> move / brake - Shift -> nitro
  - Space or P -> pause          - M -> mute sound

  CrazyGames: add this script in index.html <head>, before the game script:
  <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
  The SDK calls below are guarded, so the same file also runs normally
  on Netlify / localhost without the SDK.
*/

const W = 420;
const H = 640;
const ROAD_X = 46;
const ROAD_W = 328;
const LANE_W = ROAD_W / 4;
const LANE_CENTERS = [0, 1, 2, 3].map((i) => ROAD_X + LANE_W * (i + 0.5));
const TRAFFIC_COLORS = ["#3b82f6", "#22c55e", "#eab308", "#a855f7", "#f97316", "#06b6d4", "#ec4899", "#e5e7eb"];
const PLAYER_COLORS = [
  { name: "Racing Red", value: "#dc2626" },
  { name: "Electric Blue", value: "#2563eb" },
  { name: "Sunset Orange", value: "#ea580c" },
  { name: "Royal Purple", value: "#7c3aed" },
  { name: "Emerald", value: "#059669" },
  { name: "Stealth Black", value: "#111827" },
];
const DIFFICULTIES = {
  easy: { label: "Easy", base: 300, maxBonus: 230, spawn: 1.3, traffic: [85, 145], doubleChance: 0.12 },
  normal: { label: "Normal", base: 330, maxBonus: 300, spawn: 1.05, traffic: [105, 180], doubleChance: 0.3 },
  hard: { label: "Hard", base: 365, maxBonus: 360, spawn: 0.85, traffic: [125, 205], doubleChance: 0.45 },
};
const MODES = [
  { id: "endless", label: "♾️ Endless", desc: "Survive as long as you can" },
  { id: "time", label: "⏱️ Time Attack", desc: "90 seconds, earn extra time" },
  { id: "police", label: "🚔 Police Chase", desc: "Outrun the police, don't get busted" },
];
const CAR_MODELS = [
  { id: "city", name: "City Hatch", emoji: "🚗", price: 0, speed: 0.96, handling: 1.05, nitro: 0.95 },
  { id: "sport", name: "Sport GT", emoji: "🏎️", price: 300, speed: 1.04, handling: 1.0, nitro: 1.05 },
  { id: "muscle", name: "Muscle V8", emoji: "🔥", price: 650, speed: 1.09, handling: 0.92, nitro: 1.15 },
  { id: "drift", name: "Drift King", emoji: "💨", price: 1000, speed: 1.06, handling: 1.18, nitro: 1.05 },
  { id: "hyper", name: "Hyper X", emoji: "⚡", price: 1800, speed: 1.14, handling: 1.08, nitro: 1.25 },
  { id: "phantom", name: "Phantom", emoji: "👻", price: 3000, speed: 1.18, handling: 1.16, nitro: 1.35 },
];
const UPGRADES = [
  { id: "engine", name: "Engine", icon: "⚙️", desc: "+3% top speed / level" },
  { id: "handling", name: "Handling", icon: "🎯", desc: "+5% steering / level" },
  { id: "nitro", name: "Nitro", icon: "🔥", desc: "+8% boost / level" },
  { id: "armor", name: "Armor", icon: "🛡️", desc: "Shield + bust resistance" },
];
const upgradeCost = (level) => 120 + level * 140;
const POWERUPS = {
  shield: { icon: "🛡️", label: "SHIELD", color: "#38bdf8" },
  magnet: { icon: "🧲", label: "MAGNET", color: "#f472b6" },
  slow: { icon: "⏳", label: "SLOW-MO", color: "#a78bfa" },
  nitro: { icon: "🔥", label: "NITRO+", color: "#fb923c" },
};
const WEATHERS = [
  { id: "day", label: "☀️ Day" },
  { id: "sunset", label: "🌇 Sunset" },
  { id: "night", label: "🌙 Night" },
  { id: "rain", label: "🌧️ Rain" },
];
const MISSIONS = [
  { id: "coins", label: "Collect 60 coins", target: 60, reward: 250, key: "totalCoins" },
  { id: "near", label: "30 near misses", target: 30, reward: 350, key: "totalNear" },
  { id: "overtake", label: "120 overtakes", target: 120, reward: 400, key: "totalOvertakes" },
  { id: "distance", label: "Drive 12 km total", target: 12000, reward: 500, key: "totalDistance" },
];
const DEFAULT_PROFILE = {
  wallet: 150,
  ownedCars: ["city"],
  selectedCar: "city",
  upgrades: { engine: 0, handling: 0, nitro: 0, armor: 0 },
  totalCoins: 0,
  totalNear: 0,
  totalOvertakes: 0,
  totalDistance: 0,
  claimedMissions: [],
  history: [],
};
function loadProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem("traffic-racer-profile-v3") || "null");
    if (!saved) return { ...DEFAULT_PROFILE };
    return {
      ...DEFAULT_PROFILE,
      ...saved,
      upgrades: { ...DEFAULT_PROFILE.upgrades, ...(saved.upgrades || {}) },
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const multiplierFor = (combo) => Math.min(4, 1 + Math.floor(combo / 2));

// ---------- CrazyGames SDK (safe no-op outside CrazyGames) ----------
let cgSdkPromise = null;
function getCrazyGamesSdk() {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!cgSdkPromise) {
    cgSdkPromise = (async () => {
      // SDK script is deferred for faster first paint; wait briefly for it.
      for (let i = 0; i < 30 && !window.CrazyGames?.SDK; i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      const sdk = window.CrazyGames?.SDK;
      if (!sdk) return null;
      await sdk.init();
      return sdk.environment === "disabled" ? null : sdk;
    })().catch(() => null);
  }
  return cgSdkPromise;
}
async function cgCall(fn) {
  try {
    const sdk = await getCrazyGamesSdk();
    if (sdk) fn(sdk);
    return sdk;
  } catch {
    return null;
  }
}
const cgGameplayStart = () => cgCall((sdk) => sdk.game.gameplayStart());
const cgGameplayStop = () => cgCall((sdk) => sdk.game.gameplayStop());
const cgHappytime = () => cgCall((sdk) => sdk.game.happytime());

// Resolves true only if the ad played to the end. Any error / no-fill /
// missing SDK resolves false so the game always continues.
async function requestCrazyAd(type) {
  const sdk = await getCrazyGamesSdk();
  if (!sdk?.ad?.requestAd) return false;
  return new Promise((resolve) => {
    let settled = false;
    const done = (value) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };
    try {
      sdk.ad.requestAd(type, {
        adStarted: () => {},
        adFinished: () => done(true),
        adError: () => done(false),
      });
    } catch {
      done(false);
    }
    setTimeout(() => done(false), 120000); // never trap the player
  });
}

function makeTrafficCar(lane, y, cfg, level = 1) {
  const truck = Math.random() < 0.15;
  return {
    lane,
    targetLane: lane,
    x: LANE_CENTERS[lane],
    y,
    w: truck ? 54 : 48,
    h: truck ? 118 : 82,
    truck,
    color: pick(TRAFFIC_COLORS),
    speed: rand(cfg.traffic[0], cfg.traffic[1]) + (level - 1) * 6,
    passed: false,
    indicator: 0, // -1 left, 0 off, 1 right
    changeTimer: rand(2.5, 7),
  };
}

function createGame(cfg, playerColor, options = {}) {
  const mode = options.mode || "endless";
  const model = CAR_MODELS.find((c) => c.id === options.carId) || CAR_MODELS[0];
  const upgrades = { ...DEFAULT_PROFILE.upgrades, ...(options.upgrades || {}) };
  return {
    cfg,
    mode,
    model,
    upgrades,
    player: { x: LANE_CENTERS[1], y: 520, w: 48, h: 82, tilt: 0, color: playerColor, truck: false },
    traffic: [makeTrafficCar(2, 90, cfg), makeTrafficCar(0, -190, cfg), makeTrafficCar(3, -430, cfg)],
    coins: [],
    powerups: [],
    hazards: [],
    police: {
      active: mode === "police",
      x: LANE_CENTERS[1],
      y: 720,
      w: 50,
      h: 84,
      tilt: 0,
      color: "#f8fafc",
      truck: false,
      wanted: mode === "police" ? 1 : 0,
      bust: 0,
    },
    timeLeft: mode === "time" ? 90 : 0,
    shield: upgrades.armor >= 3,
    magnetT: 0,
    slowT: 0,
    nitroT: 0,
    invulnT: 0,
    oilT: 0,
    slowPenaltyT: 0,
    powerTimer: 6,
    hazardTimer: 5,
    weatherIndex: 0,
    weatherT: 0,
    rewarded: false,
    finished: false,
    walletCredited: 0,
    particles: [],
    skids: [],
    floaters: [],
    roadOffset: 0,
    score: 0,
    distance: 0, // metres
    elapsed: 0,
    level: 1,
    combo: 0,
    comboTimer: 0,
    overtakes: 0,
    nearMisses: 0,
    coinsCollected: 0,
    topSpeed: 0,
    currentSpeed: 0,
    spawnTimer: 0.9,
    coinTimer: 1.4,
    shake: 0,
    countdownT: 0,
    lastCount: 4,
    crashT: 0,
    revived: false,
    hudTimer: 0,
  };
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

function drawCar(ctx, car, isPlayer, now) {
  const { x, y, w, h } = car;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(car.tilt || 0);

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  rr(ctx, -w / 2 + 4, -h / 2 + 7, w, h, 15);
  ctx.fill();

  // Wheels with hubcaps
  const wheelW = 10;
  const wheelH = 21;
  const wy = h / 2 - 25;
  [[-w / 2 - 2, -wy], [w / 2 - wheelW + 2, -wy], [-w / 2 - 2, wy - wheelH], [w / 2 - wheelW + 2, wy - wheelH]]
    .forEach(([wx, wyy]) => {
      ctx.fillStyle = "#0b0f16";
      rr(ctx, wx, wyy, wheelW, wheelH, 3);
      ctx.fill();
      ctx.fillStyle = "#9ca3af";
      ctx.beginPath();
      ctx.arc(wx + wheelW / 2, wyy + wheelH / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    });

  // Mirrors
  ctx.fillStyle = car.color;
  rr(ctx, -w / 2 - 6, -h / 2 + 24, 7, 11, 3); ctx.fill();
  rr(ctx, w / 2 - 1, -h / 2 + 24, 7, 11, 3); ctx.fill();

  // Body with metallic shine
  const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  grad.addColorStop(0, car.color);
  grad.addColorStop(0.38, car.color);
  grad.addColorStop(0.5, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.62, car.color);
  grad.addColorStop(1, car.color);
  ctx.fillStyle = grad;
  rr(ctx, -w / 2, -h / 2, w, h, 15);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.4)";
  ctx.lineWidth = 2;
  ctx.stroke();

  if (car.truck) {
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    rr(ctx, -w / 2 + 5, -h / 2 + 30, w - 10, h - 42, 6);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 5, -h / 2 + 30 + i * ((h - 42) / 4));
      ctx.lineTo(w / 2 - 5, -h / 2 + 30 + i * ((h - 42) / 4));
      ctx.stroke();
    }
    const glass = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 + 26);
    glass.addColorStop(0, "#93c5fd");
    glass.addColorStop(1, "#1e3a5f");
    ctx.fillStyle = glass;
    rr(ctx, -w / 2 + 7, -h / 2 + 8, w - 14, 16, 5);
    ctx.fill();
  } else {
    // Glass
    const glass = ctx.createLinearGradient(0, -h / 2 + 14, 0, h / 2 - 16);
    glass.addColorStop(0, "#bfdbfe");
    glass.addColorStop(0.45, "#334155");
    glass.addColorStop(1, "#0f172a");
    ctx.fillStyle = glass;
    rr(ctx, -w / 2 + 7, -h / 2 + 15, w - 14, 19, 7);
    ctx.fill();
    rr(ctx, -w / 2 + 8, h / 2 - 31, w - 16, 14, 6);
    ctx.fill();
    // Roof + door lines
    ctx.fillStyle = "rgba(0,0,0,0.20)";
    rr(ctx, -w / 2 + 8, -14, w - 16, 31, 9);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 4, -12); ctx.lineTo(-w / 2 + 4, 20);
    ctx.moveTo(w / 2 - 4, -12); ctx.lineTo(w / 2 - 4, 20);
    ctx.stroke();
    if (isPlayer) {
      ctx.fillStyle = car.color === "#111827" ? "#facc15" : "#ffffff";
      ctx.fillRect(-9, -h / 2 + 4, 6, h - 8);
      ctx.fillRect(3, -h / 2 + 4, 6, h - 8);
      ctx.fillStyle = "#0b0f16";
      rr(ctx, -w / 2 - 4, h / 2 - 13, w + 8, 10, 4);
      ctx.fill();
    }
  }

  // Lights
  ctx.fillStyle = "#fef9c3";
  rr(ctx, -w / 2 + 5, -h / 2 + 2, 11, 6, 3); ctx.fill();
  rr(ctx, w / 2 - 16, -h / 2 + 2, 11, 6, 3); ctx.fill();
  ctx.fillStyle = "#ef4444";
  rr(ctx, -w / 2 + 5, h / 2 - 8, 11, 6, 3); ctx.fill();
  rr(ctx, w / 2 - 16, h / 2 - 8, 11, 6, 3); ctx.fill();

  // Blinking indicator before a lane change
  if (car.indicator && Math.floor(now / 280) % 2 === 0) {
    ctx.fillStyle = "#f59e0b";
    const ix = car.indicator < 0 ? -w / 2 - 3 : w / 2 - 4;
    ctx.beginPath(); ctx.arc(ix + 3, -h / 2 + 12, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ix + 3, h / 2 - 12, 5, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

function drawScene(ctx, game, status, nitro, now) {
  const offset = game.roadOffset;
  ctx.save();
  if (game.shake > 0) ctx.translate(rand(-game.shake, game.shake), rand(-game.shake, game.shake));

  // City buildings on both sides
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(-14, -14, W + 28, H + 28);
  const buildingH = 112;
  const buildingColors = ["#1e293b", "#273449", "#1c2b3a", "#312e45", "#243447"];
  for (let i = -1; i < 8; i++) {
    const y = -buildingH + i * buildingH + (offset % buildingH);
    const seed = Math.round((offset - y) / buildingH);
    [2, W - 36].forEach((bx, side) => {
      ctx.fillStyle = buildingColors[Math.floor(hash(seed * 3 + side * 17) * buildingColors.length)];
      rr(ctx, bx, y + 5, 34, buildingH - 10, 5);
      ctx.fill();
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 2; c++) {
          const lit = hash(seed * 31 + side * 101 + r * 7 + c * 13) > 0.42;
          ctx.fillStyle = lit ? "rgba(253,224,71,0.9)" : "rgba(148,163,184,0.35)";
          ctx.fillRect(bx + 6 + c * 14, y + 14 + r * 19, 8, 10);
        }
      }
    });
  }
  // Sidewalks
  ctx.fillStyle = "#475569";
  ctx.fillRect(37, -14, 9, H + 28);
  ctx.fillRect(W - 46, -14, 9, H + 28);

  // Road
  const road = ctx.createLinearGradient(ROAD_X, 0, ROAD_X + ROAD_W, 0);
  road.addColorStop(0, "#2f3745");
  road.addColorStop(0.5, "#454f60");
  road.addColorStop(1, "#2f3745");
  ctx.fillStyle = road;
  ctx.fillRect(ROAD_X, -14, ROAD_W, H + 28);

  // Road texture speckles
  ctx.fillStyle = "rgba(255,255,255,0.055)";
  for (let i = -1; i < 16; i++) {
    const y = -46 + i * 46 + (offset % 46);
    const seed = Math.round((offset - y) / 46);
    for (let d = 0; d < 5; d++) {
      ctx.fillRect(ROAD_X + 12 + hash(seed * 19 + d * 7) * (ROAD_W - 24), y + hash(seed * 23 + d) * 38, 3, 3);
    }
  }

  // Red / white curbs
  const curbH = 42;
  const curbShift = offset % (curbH * 2);
  for (let y = -curbH * 2 + curbShift; y < H + curbH; y += curbH) {
    const idx = Math.round((y - curbShift) / curbH);
    ctx.fillStyle = idx % 2 === 0 ? "#dc2626" : "#f8fafc";
    ctx.fillRect(ROAD_X - 8, y, 8, curbH);
    ctx.fillRect(ROAD_X + ROAD_W, y, 8, curbH);
  }

  // Lane dashes
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  const dashGap = 78;
  const dashShift = offset % dashGap;
  for (let lane = 1; lane < 4; lane++) {
    const x = ROAD_X + LANE_W * lane - 3;
    for (let y = -dashGap + dashShift; y < H + dashGap; y += dashGap) {
      rr(ctx, x, y, 6, 40, 3);
      ctx.fill();
    }
  }

  // Street-light glow
  const lightGap = 168;
  for (let y = -lightGap + (offset % lightGap); y < H + lightGap; y += lightGap) {
    [ROAD_X + 4, ROAD_X + ROAD_W - 4].forEach((lx) => {
      const glow = ctx.createRadialGradient(lx, y, 2, lx, y, 52);
      glow.addColorStop(0, "rgba(254,240,138,0.30)");
      glow.addColorStop(1, "rgba(254,240,138,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx, y, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fde68a";
      ctx.beginPath(); ctx.arc(lx, y, 4, 0, Math.PI * 2); ctx.fill();
    });
  }

  // Skid marks
  game.skids.forEach((s) => {
    ctx.globalAlpha = clamp(s.life, 0, 0.55);
    ctx.fillStyle = "#0b0f16";
    ctx.fillRect(s.x - 4, s.y, 8, 16);
    ctx.globalAlpha = 1;
  });

  // Coins
  game.coins.forEach((coin) => {
    const squash = 0.35 + Math.abs(Math.cos(now / 230 + coin.phase)) * 0.65;
    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.scale(squash, 1);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.arc(2, 4, 13, 0, Math.PI * 2); ctx.fill();
    const gold = ctx.createRadialGradient(-4, -5, 2, 0, 0, 14);
    gold.addColorStop(0, "#fef08a");
    gold.addColorStop(0.65, "#facc15");
    gold.addColorStop(1, "#ca8a04");
    ctx.fillStyle = gold;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#a16207";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#854d0e";
    ctx.font = "bold 15px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", 0, 1);
    ctx.restore();
  });

  // Hazards: cones and oil slicks
  (game.hazards || []).forEach((hz) => {
    if (hz.type === "oil") {
      ctx.fillStyle = "rgba(10,10,18,0.82)";
      ctx.beginPath();
      ctx.ellipse(hz.x, hz.y, 30, 17, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(147,197,253,0.35)";
      ctx.beginPath();
      ctx.ellipse(hz.x - 8, hz.y - 4, 13, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath(); ctx.ellipse(hz.x + 3, hz.y + 13, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y - 20);
      ctx.lineTo(hz.x + 15, hz.y + 14);
      ctx.lineTo(hz.x - 15, hz.y + 14);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(hz.x - 9, hz.y - 2, 18, 6);
      ctx.fillStyle = "#c2410c";
      ctx.fillRect(hz.x - 17, hz.y + 12, 34, 5);
    }
  });

  // Power-ups
  (game.powerups || []).forEach((pu) => {
    const info = POWERUPS[pu.type];
    const pulse = 1 + Math.sin(now / 180 + pu.phase) * 0.12;
    ctx.save();
    ctx.translate(pu.x, pu.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath(); ctx.arc(2, 5, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = info.color;
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = "19px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(info.icon, 0, 1);
    ctx.restore();
  });

  // Traffic
  game.traffic.forEach((car) => drawCar(ctx, car, false, now));

  // Police car with flashing light bar
  if (game.police?.active && game.police.y < H + 90) {
    drawCar(ctx, game.police, false, now);
    const flash = Math.floor(now / 160) % 2 === 0;
    ctx.save();
    ctx.translate(game.police.x, game.police.y);
    ctx.rotate(game.police.tilt || 0);
    ctx.fillStyle = flash ? "#ef4444" : "#7f1d1d";
    rr(ctx, -19, -12, 18, 10, 3); ctx.fill();
    ctx.fillStyle = flash ? "#1d4ed8" : "#38bdf8";
    rr(ctx, 1, -12, 18, 10, 3); ctx.fill();
    ctx.fillStyle = flash ? "rgba(239,68,68,0.28)" : "rgba(56,189,248,0.28)";
    ctx.beginPath(); ctx.arc(0, -7, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.font = "bold 10px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("POLICE", 0, 24);
    ctx.restore();
  }

  // Player headlight beam
  const p = game.player;
  const beam = ctx.createLinearGradient(0, p.y - p.h / 2, 0, p.y - p.h / 2 - 205);
  beam.addColorStop(0, "rgba(254,249,195,0.20)");
  beam.addColorStop(1, "rgba(254,249,195,0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(p.x - 18, p.y - p.h / 2);
  ctx.lineTo(p.x + 18, p.y - p.h / 2);
  ctx.lineTo(p.x + 62, p.y - p.h / 2 - 205);
  ctx.lineTo(p.x - 62, p.y - p.h / 2 - 205);
  ctx.closePath();
  ctx.fill();

  // Nitro flames
  if (nitro && status === "playing") {
    [-13, 13].forEach((dx) => {
      const len = rand(26, 48);
      const flame = ctx.createLinearGradient(0, p.y + p.h / 2, 0, p.y + p.h / 2 + len);
      flame.addColorStop(0, "#fef08a");
      flame.addColorStop(0.45, "#f97316");
      flame.addColorStop(1, "rgba(59,130,246,0)");
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(p.x + dx - 6, p.y + p.h / 2 - 2);
      ctx.lineTo(p.x + dx + 6, p.y + p.h / 2 - 2);
      ctx.lineTo(p.x + dx, p.y + p.h / 2 + len);
      ctx.closePath();
      ctx.fill();
    });
    // Speed lines
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const x = rand(ROAD_X + 8, ROAD_X + ROAD_W - 8);
      const y = rand(0, H);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + rand(35, 85)); ctx.stroke();
    }
  }

  drawCar(ctx, p, true, now);

  // Shield / invulnerability ring
  if (game.shield || game.invulnT > 0) {
    ctx.strokeStyle = game.shield ? "rgba(56,189,248,0.9)" : "rgba(253,224,71,0.85)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -now / 28;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 42, 58, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Particles
  game.particles.forEach((pt) => {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  // Floating score text
  game.floaters.forEach((f) => {
    ctx.globalAlpha = clamp(1 - f.age / 0.95, 0, 1);
    ctx.fillStyle = f.color || "#fde047";
    ctx.font = "bold 17px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(f.text, f.x, f.y - f.age * 48);
    ctx.globalAlpha = 1;
  });

  // Weather tint + rain
  const weather = WEATHERS[game.weatherIndex || 0]?.id || "day";
  if (weather === "sunset") {
    ctx.fillStyle = "rgba(249,115,22,0.14)";
    ctx.fillRect(0, 0, W, H);
  } else if (weather === "night") {
    ctx.fillStyle = "rgba(2,6,23,0.30)";
    ctx.fillRect(0, 0, W, H);
  } else if (weather === "rain") {
    ctx.fillStyle = "rgba(30,58,95,0.20)";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(191,219,254,0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      const rx = (hash(i * 13.7) * (W + 80) + now * 0.22) % (W + 80) - 40;
      const ry = (hash(i * 7.3) * (H + 80) + now * 0.85) % (H + 80) - 40;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 22);
      ctx.stroke();
    }
  }

  // Vignette
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.30)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  ctx.restore();
}

export default function App() {
  const canvasRef = useRef(null);
  const keysRef = useRef({});
  const dragRef = useRef({ active: false, x: 0 });
  const statusRef = useRef("menu"); // menu | countdown | playing | paused | crashing | over
  const settingsRef = useRef({ carColor: PLAYER_COLORS[0].value, difficulty: "normal", soundOn: true, mode: "endless" });
  const gameRef = useRef(createGame(DIFFICULTIES.normal, PLAYER_COLORS[0].value));
  const audioRef = useRef(null);
  const bannerTimeoutRef = useRef(null);
  const musicTimerRef = useRef(null);
  const musicStepRef = useRef(0);

  const [status, setStatus] = useState("menu");
  const [carColor, setCarColor] = useState(PLAYER_COLORS[0].value);
  const [difficulty, setDifficulty] = useState("normal");
  const [mode, setMode] = useState("endless");
  const [soundOn, setSoundOn] = useState(true);
  const [profile, setProfile] = useState(loadProfile);
  const profileRef = useRef(profile);
  const [shareMessage, setShareMessage] = useState("");
  const [count, setCount] = useState(3);
  const [banner, setBanner] = useState("");
  const [finalStats, setFinalStats] = useState(null);
  const [cgReady, setCgReady] = useState(false);
  const [adBusy, setAdBusy] = useState(false);
  const [adMessage, setAdMessage] = useState("");
  const cgReadyRef = useRef(false);
  const adBusyRef = useRef(false);
  const [hud, setHud] = useState({
    score: 0, speed: 0, distance: 0, level: 1, combo: 0, comboFrac: 0, coins: 0,
    timeLeft: 0, wanted: 0, bust: 0, weather: "☀️ Day", power: "",
  });
  const [best, setBest] = useState(() => {
    try { return Number(localStorage.getItem("traffic-racer-best")) || 0; } catch { return 0; }
  });
  const bestRef = useRef(best);
  settingsRef.current = { carColor, difficulty, soundOn, mode };

  const saveProfile = (next, cloud = true) => {
    profileRef.current = next;
    setProfile(next);
    try { localStorage.setItem("traffic-racer-profile-v3", JSON.stringify(next)); } catch { /* ignore */ }
    if (cloud) cgCall((sdk) => sdk.data.setItem("traffic-racer-profile-v3", JSON.stringify(next)));
  };
  const updateProfile = (patch, cloud = true) => saveProfile({ ...profileRef.current, ...patch }, cloud);

  const buyOrSelectCar = (car) => {
    const p = profileRef.current;
    if (p.ownedCars.includes(car.id)) {
      updateProfile({ selectedCar: car.id });
      beep(660, 0.1, "triangle", 0.1);
      return;
    }
    if (p.wallet < car.price) {
      showBanner("Need more coins 🪙");
      beep(220, 0.16, "square", 0.08);
      return;
    }
    updateProfile({
      wallet: p.wallet - car.price,
      ownedCars: [...p.ownedCars, car.id],
      selectedCar: car.id,
    });
    showBanner(`${car.name} unlocked!`);
    beep(880, 0.14, "triangle", 0.12);
    beep(1320, 0.18, "triangle", 0.12, 0.1);
  };

  const buyUpgrade = (upgrade) => {
    const p = profileRef.current;
    const level = p.upgrades[upgrade.id] || 0;
    if (level >= 5) return;
    const cost = upgradeCost(level);
    if (p.wallet < cost) {
      showBanner("Need more coins 🪙");
      beep(220, 0.16, "square", 0.08);
      return;
    }
    updateProfile({
      wallet: p.wallet - cost,
      upgrades: { ...p.upgrades, [upgrade.id]: level + 1 },
    });
    showBanner(`${upgrade.name} Lv ${level + 1}!`);
    beep(990, 0.14, "triangle", 0.12);
  };

  const shareScore = async () => {
    if (!finalStats) return;
    const text = `🏎️ I scored ${finalStats.score} in Traffic Racer Pro (${(finalStats.distance / 1000).toFixed(2)} km, top speed ${finalStats.topSpeed} km/h). Can you beat me? Play: https://stately-druid-b9d958.netlify.app`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Traffic Racer Pro", text });
        setShareMessage("Shared!");
      } else {
        await navigator.clipboard.writeText(text);
        setShareMessage("Score copied — paste it anywhere to challenge friends!");
      }
    } catch {
      setShareMessage("Sharing cancelled.");
    }
  };

  const changeStatus = (next) => {
    statusRef.current = next;
    setStatus(next);
  };

  const showBanner = (text) => {
    setBanner(text);
    clearTimeout(bannerTimeoutRef.current);
    bannerTimeoutRef.current = setTimeout(() => setBanner(""), 1500);
  };

  // ---------- Sound (Web Audio, no sound files needed) ----------
  const ensureAudio = () => {
    if (!settingsRef.current.soundOn) return null;
    try {
      if (!audioRef.current) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        const ctx = new Ctx();
        const master = ctx.createGain();
        master.gain.value = 0.9;
        master.connect(ctx.destination);
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = 70;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 520;
        const engineGain = ctx.createGain();
        engineGain.gain.value = 0;
        osc.connect(filter).connect(engineGain).connect(master);
        osc.start();
        audioRef.current = { ctx, master, osc, engineGain };
      }
      if (audioRef.current.ctx.state === "suspended") audioRef.current.ctx.resume();
      return audioRef.current;
    } catch {
      return null;
    }
  };

  const beep = (freq, dur = 0.12, type = "sine", vol = 0.14, delay = 0) => {
    const audio = ensureAudio();
    if (!audio) return;
    const t = audio.ctx.currentTime + delay;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  const crashSound = () => {
    const audio = ensureAudio();
    if (!audio) return;
    const { ctx, master } = audio;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.45, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 700;
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(filter).connect(gain).connect(master);
    src.start();
  };

  const setEngine = (speed, active) => {
    const audio = audioRef.current;
    if (!audio) return;
    const t = audio.ctx.currentTime;
    audio.osc.frequency.setTargetAtTime(62 + speed * 0.19, t, 0.08);
    audio.engineGain.gain.setTargetAtTime(active && settingsRef.current.soundOn ? 0.022 : 0, t, 0.1);
  };

  const stopMusic = () => {
    if (musicTimerRef.current) {
      clearInterval(musicTimerRef.current);
      musicTimerRef.current = null;
    }
  };
  const startMusic = () => {
    if (!settingsRef.current.soundOn || musicTimerRef.current) return;
    ensureAudio();
    const bass = [110, 110, 131, 98, 110, 110, 165, 147];
    const arp = [440, 554, 659, 554, 440, 659, 880, 659];
    musicTimerRef.current = setInterval(() => {
      if (!settingsRef.current.soundOn || statusRef.current !== "playing") return;
      const step = musicStepRef.current++ % 8;
      beep(bass[step], 0.22, "triangle", 0.055);
      if (step % 2 === 0) beep(arp[step], 0.16, "sine", 0.035);
    }, 255);
  };

  const toggleSound = () => {
    const next = !settingsRef.current.soundOn;
    settingsRef.current.soundOn = next;
    setSoundOn(next);
    if (next) {
      ensureAudio();
      if (statusRef.current === "playing") startMusic();
    } else {
      stopMusic();
      if (audioRef.current) audioRef.current.engineGain.gain.value = 0;
    }
  };

  // ---------- Game flow ----------
  const resetHud = () => setHud({
    score: 0, speed: 0, distance: 0, level: 1, combo: 0, comboFrac: 0, coins: 0,
    timeLeft: settingsRef.current.mode === "time" ? 90 : 0,
    wanted: settingsRef.current.mode === "police" ? 1 : 0,
    bust: 0, weather: "☀️ Day", power: "",
  });

  const startGame = () => {
    const { carColor: color, difficulty: diff, mode: gameMode } = settingsRef.current;
    const p = profileRef.current;
    gameRef.current = createGame(DIFFICULTIES[diff], color, {
      mode: gameMode,
      carId: p.selectedCar,
      upgrades: p.upgrades,
    });
    gameRef.current.countdownT = 3.2;
    gameRef.current.lastCount = 4;
    keysRef.current = {};
    dragRef.current.active = false;
    setFinalStats(null);
    setAdMessage("");
    setShareMessage("");
    setCount(3);
    resetHud();
    ensureAudio();
    changeStatus("countdown");
  };

  const goMenu = () => {
    const { carColor: color, difficulty: diff, mode: gameMode } = settingsRef.current;
    const p = profileRef.current;
    gameRef.current = createGame(DIFFICULTIES[diff], color, {
      mode: gameMode,
      carId: p.selectedCar,
      upgrades: p.upgrades,
    });
    stopMusic();
    keysRef.current = {};
    setFinalStats(null);
    setAdMessage("");
    resetHud();
    setEngine(0, false);
    cgGameplayStop();
    changeStatus("menu");
  };

  const togglePause = () => {
    if (statusRef.current === "playing") {
      changeStatus("paused");
      setEngine(0, false);
      stopMusic();
      cgGameplayStop();
    } else if (statusRef.current === "paused") {
      ensureAudio();
      changeStatus("playing");
      startMusic();
      cgGameplayStart();
    }
  };

  // CrazyGames midgame ad opportunity between runs (SDK caps frequency;
  // on error / Basic Launch the game simply starts).
  const playAgain = async () => {
    if (adBusyRef.current) return;
    if (cgReadyRef.current) {
      adBusyRef.current = true;
      setAdBusy(true);
      setEngine(0, false);
      await requestCrazyAd("midgame");
      adBusyRef.current = false;
      setAdBusy(false);
    }
    startGame();
  };

  // Rewarded ad: continue the same run once after a crash.
  const reviveWithAd = async () => {
    if (adBusyRef.current || gameRef.current.revived) return;
    adBusyRef.current = true;
    setAdBusy(true);
    setAdMessage("");
    setEngine(0, false);
    const rewarded = await requestCrazyAd("rewarded");
    adBusyRef.current = false;
    setAdBusy(false);
    if (!rewarded) {
      setAdMessage("Ad not available right now. You can play again instead.");
      return;
    }
    const game = gameRef.current;
    game.revived = true;
    game.finished = false;
    game.traffic.forEach((car) => { car.y -= 300; car.passed = car.y > game.player.y; });
    game.hazards = [];
    game.player.x = LANE_CENTERS[1];
    game.player.y = 520;
    game.player.tilt = 0;
    game.shake = 0;
    game.shield = true;
    game.invulnT = 2;
    game.police.bust = 0;
    game.police.y = 730;
    if (game.mode === "time") game.timeLeft = Math.max(game.timeLeft, 15);
    game.countdownT = 3.2;
    game.lastCount = 4;
    keysRef.current = {};
    setFinalStats(null);
    setCount(3);
    ensureAudio();
    changeStatus("countdown");
  };

  // CrazyGames SDK init, loading events, and cloud best score
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const sdk = await getCrazyGamesSdk();
      if (cancelled || !sdk) return;
      cgReadyRef.current = true;
      setCgReady(true);
      try {
        sdk.game.loadingStart();
        requestAnimationFrame(() => {
          try { sdk.game.loadingStop(); } catch { /* ignore */ }
        });
      } catch { /* ignore */ }
      try {
        const saved = Number(sdk.data.getItem("traffic-racer-best")) || 0;
        if (saved > bestRef.current) {
          bestRef.current = saved;
          setBest(saved);
        }
      } catch { /* ignore */ }
      try {
        const cloud = JSON.parse(sdk.data.getItem("traffic-racer-profile-v3") || "null");
        if (cloud && (cloud.wallet || 0) > (profileRef.current.wallet || 0)) {
          const merged = {
            ...DEFAULT_PROFILE,
            ...cloud,
            upgrades: { ...DEFAULT_PROFILE.upgrades, ...(cloud.upgrades || {}) },
          };
          profileRef.current = merged;
          setProfile(merged);
        }
      } catch { /* ignore */ }
    })();
    return () => { cancelled = true; };
  }, []);

  // Keyboard
  useEffect(() => {
    const down = (e) => {
      const key = e.key.toLowerCase();
      if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) e.preventDefault();
      keysRef.current[key] = true;
      if (key === " " || key === "enter") {
        if (statusRef.current === "menu") startGame();
        else if (statusRef.current === "over") playAgain();
        else togglePause();
      }
      if (key === "p" || key === "escape") togglePause();
      if (key === "m") toggleSound();
    };
    const up = (e) => { keysRef.current[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Main loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let raf;
    let last = performance.now();

    const spawnParticles = (game, x, y, count, colors, power = 160, size = 4, life = 0.6) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = rand(power * 0.25, power);
        game.particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: rand(size * 0.5, size * 1.4),
          color: pick(colors),
          life: rand(life * 0.5, life),
          maxLife: life,
        });
      }
      if (game.particles.length > 240) game.particles.splice(0, game.particles.length - 240);
    };

    const finishRun = (game, reason) => {
      game.finished = true;
      const finalScore = Math.floor(game.score);
      if (!game.rewarded) {
        game.rewarded = true;
        const p = profileRef.current;
        const totals = {
          totalCoins: p.totalCoins + game.coinsCollected,
          totalNear: p.totalNear + game.nearMisses,
          totalOvertakes: p.totalOvertakes + game.overtakes,
          totalDistance: p.totalDistance + Math.floor(game.distance),
        };
        let missionReward = 0;
        const claimed = [...p.claimedMissions];
        MISSIONS.forEach((mission) => {
          if (!claimed.includes(mission.id) && totals[mission.key] >= mission.target) {
            claimed.push(mission.id);
            missionReward += mission.reward;
          }
        });
        const earned = Math.floor(finalScore / 150) + game.coinsCollected * 7 - (game.walletCredited || 0) + missionReward;
        game.earned = earned;
        game.missionReward = missionReward;
        saveProfile({
          ...p,
          ...totals,
          wallet: p.wallet + earned,
          claimedMissions: claimed,
          history: [{ score: finalScore, distance: Math.floor(game.distance), mode: game.mode }, ...p.history]
            .sort((a, b) => b.score - a.score)
            .slice(0, 5),
        });
      }
      const isNewBest = finalScore > bestRef.current;
      if (isNewBest) {
        bestRef.current = finalScore;
        setBest(finalScore);
        try { localStorage.setItem("traffic-racer-best", String(finalScore)); } catch { /* ignore */ }
        cgCall((sdk) => sdk.data.setItem("traffic-racer-best", String(finalScore)));
        cgHappytime();
      }
      setFinalStats({
        score: finalScore,
        best: Math.max(bestRef.current, finalScore),
        isNewBest,
        distance: game.distance,
        overtakes: game.overtakes,
        nearMisses: game.nearMisses,
        coins: game.coinsCollected,
        topSpeed: game.topSpeed,
        level: game.level,
        revived: game.revived,
        reason,
        mode: game.mode,
        earned: game.earned || 0,
        missionReward: game.missionReward || 0,
      });
      stopMusic();
      setEngine(0, false);
      cgGameplayStop();
    };

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.033);
      last = now;
      const game = gameRef.current;
      const keys = keysRef.current;
      const state = statusRef.current;
      const nitro = state === "playing" && (keys["shift"] || keys["nitro"] || game.nitroT > 0);
      let roadDelta = 0;

      if (state === "menu") {
        roadDelta = 72 * dt;
        game.roadOffset += roadDelta;
        game.traffic.forEach((car) => {
          car.y += 72 * dt;
          if (car.y > H + 110) {
            car.y = -110;
            car.lane = Math.floor(rand(0, 4));
            car.targetLane = car.lane;
            car.x = LANE_CENTERS[car.lane];
          }
        });
        setEngine(0, false);
      }

      if (state === "countdown") {
        game.countdownT -= dt;
        const shown = Math.ceil(game.countdownT);
        if (shown !== game.lastCount && shown >= 1) {
          game.lastCount = shown;
          setCount(shown);
          beep(440, 0.14, "square", 0.1);
        }
        roadDelta = 150 * dt;
        game.roadOffset += roadDelta;
        game.traffic.forEach((car) => { car.y += 26 * dt; });
        setEngine(260, true);
        if (game.countdownT <= 0) {
          changeStatus("playing");
          startMusic();
          cgGameplayStart();
          showBanner("GO!");
          beep(880, 0.28, "square", 0.12);
        }
      }

      if (state === "playing") {
        const cfg = game.cfg;
        game.elapsed += dt;
        game.magnetT = Math.max(0, game.magnetT - dt);
        game.slowT = Math.max(0, game.slowT - dt);
        game.nitroT = Math.max(0, game.nitroT - dt);
        game.invulnT = Math.max(0, game.invulnT - dt);
        game.oilT = Math.max(0, game.oilT - dt);
        game.slowPenaltyT = Math.max(0, game.slowPenaltyT - dt);
        const timeScale = game.slowT > 0 ? 0.55 : 1;

        // Weather changes every 40 seconds
        game.weatherT += dt;
        if (game.weatherT >= 40) {
          game.weatherT = 0;
          game.weatherIndex = (game.weatherIndex + 1) % WEATHERS.length;
          showBanner(WEATHERS[game.weatherIndex].label);
        }
        const weatherId = WEATHERS[game.weatherIndex].id;

        // Time Attack countdown
        if (game.mode === "time") {
          game.timeLeft -= dt;
          if (game.timeLeft <= 0) {
            game.timeLeft = 0;
            finishRun(game, "time");
            changeStatus("over");
          }
        }

        let speed = (cfg.base + Math.min(game.elapsed * 4.5 + (game.level - 1) * 18, cfg.maxBonus))
          * game.model.speed * (1 + game.upgrades.engine * 0.03);
        if (keys["arrowdown"] || keys["s"] || keys["brake"]) speed *= 0.55;
        if (game.slowPenaltyT > 0) speed *= 0.58;
        if (nitro) speed += 230 * game.model.nitro * (1 + game.upgrades.nitro * 0.08);
        game.currentSpeed = speed;
        const kmh = Math.round(speed * 0.28);
        game.topSpeed = Math.max(game.topSpeed, kmh);

        // Steering: keys, touch buttons, or drag
        let tiltTarget = 0;
        const grip = weatherId === "rain" ? 0.82 : 1;
        const oilFlip = game.oilT > 0 ? -0.75 : 1;
        const steer = 385 * game.model.handling * (1 + game.upgrades.handling * 0.05) * grip;
        if (keys["arrowleft"] || keys["a"] || keys["left"]) { game.player.x -= steer * oilFlip * dt; tiltTarget = -0.1; }
        if (keys["arrowright"] || keys["d"] || keys["right"]) { game.player.x += steer * oilFlip * dt; tiltTarget = 0.1; }
        if (dragRef.current.active) {
          const diff = dragRef.current.x - game.player.x;
          game.player.x += clamp(diff * 10 * dt * grip * oilFlip, -560 * dt, 560 * dt);
          tiltTarget = clamp(diff / 260, -0.12, 0.12);
        }
        if (keys["arrowup"] || keys["w"]) game.player.y -= 245 * dt;
        if (keys["arrowdown"] || keys["s"]) game.player.y += 245 * dt;
        game.player.tilt += (tiltTarget - game.player.tilt) * 0.18;
        game.player.x = clamp(game.player.x, ROAD_X + 27, ROAD_X + ROAD_W - 27);
        game.player.y = clamp(game.player.y, 300, H - 70);

        // Skid marks while steering hard
        if (Math.abs(game.player.tilt) > 0.055 && speed > 390) {
          game.skids.push(
            { x: game.player.x - 17, y: game.player.y + 30, life: 1.1 },
            { x: game.player.x + 17, y: game.player.y + 30, life: 1.1 }
          );
          if (game.skids.length > 130) game.skids.splice(0, game.skids.length - 130);
        }
        // Exhaust smoke / nitro sparks
        if (nitro) {
          spawnParticles(game, game.player.x + rand(-14, 14), game.player.y + 46, 2, ["#38bdf8", "#f97316", "#fde047"], 70, 3.5, 0.35);
        } else if (Math.random() < 0.35) {
          spawnParticles(game, game.player.x + rand(-13, 13), game.player.y + 44, 1, ["rgba(203,213,225,0.8)"], 34, 3, 0.45);
        }

        roadDelta = speed * dt;
        game.roadOffset += roadDelta;
        game.distance += speed * dt * 0.0778;
        game.score += speed * dt * 0.022 * (nitro ? 1.6 : 1) * multiplierFor(game.combo);

        // Level up every 600 m
        const newLevel = Math.floor(game.distance / 600) + 1;
        if (newLevel > game.level) {
          game.level = newLevel;
          game.score += 100 * newLevel;
          if (game.mode === "time") game.timeLeft += 5;
          if (game.mode === "endless" && newLevel >= 4 && !game.police.active) {
            game.police.active = true;
            game.police.wanted = 1;
            game.police.y = H + 90;
            showBanner("🚔 POLICE ON YOU!");
          } else {
            showBanner(`LEVEL ${newLevel}`);
          }
          cgHappytime();
          beep(660, 0.14, "square", 0.11);
          beep(990, 0.2, "square", 0.11, 0.13);
        }

        // Combo timer
        if (game.combo > 0) {
          game.comboTimer -= dt;
          if (game.comboTimer <= 0) game.combo = 0;
        }

        // Spawn traffic (always leaves at least 2 lanes free)
        game.spawnTimer -= dt;
        if (game.spawnTimer <= 0) {
          game.spawnTimer =
            cfg.spawn * Math.max(0.55, 1 - (game.level - 1) * 0.06) * rand(0.85, 1.15);
          const lanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
          const doubleChance = cfg.doubleChance + Math.min((game.level - 1) * 0.04, 0.2);
          const count = Math.random() < doubleChance ? 2 : 1;
          let spawned = 0;
          for (const lane of lanes) {
            if (spawned >= count) break;
            if (!game.traffic.some((c) => c.targetLane === lane && c.y < 70)) {
              game.traffic.push(makeTrafficCar(lane, -95 - spawned * 36, cfg, game.level));
              spawned++;
            }
          }
        }

        // Spawn coins
        game.coinTimer -= dt;
        if (game.coinTimer <= 0) {
          game.coinTimer = rand(1.5, 2.8);
          const lane = Math.floor(rand(0, 4));
          for (let i = 0; i < 3; i++) {
            game.coins.push({ x: LANE_CENTERS[lane], y: -50 - i * 58, phase: rand(0, 6) });
          }
        }
        game.coins.forEach((coin) => {
          coin.y += speed * dt;
          if (game.magnetT > 0) {
            const dx = game.player.x - coin.x;
            const dy = game.player.y - coin.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 175 && dist > 1) {
              coin.x += (dx / dist) * 430 * dt;
              coin.y += (dy / dist) * 430 * dt;
            }
          }
        });
        game.coins = game.coins.filter((coin) => {
          if (coin.y > H + 40) return false;
          const collected =
            Math.abs(coin.x - game.player.x) < 40 && Math.abs(coin.y - game.player.y) < 54;
          if (collected) {
            game.coinsCollected++;
            game.score += 50;
            if (game.mode === "time") game.timeLeft += 1;
            if (game.coinsCollected % 5 === 0) {
              game.walletCredited += 25;
              updateProfile({ wallet: profileRef.current.wallet + 25 }, false);
            }
            game.floaters.push({ x: coin.x, y: coin.y - 18, age: 0, text: "+50", color: "#fde047" });
            spawnParticles(game, coin.x, coin.y, 12, ["#fde047", "#facc15", "#ffffff"], 130, 3.5, 0.5);
            beep(1180, 0.09, "sine", 0.12);
            beep(1560, 0.14, "sine", 0.12, 0.07);
          }
          return !collected;
        });

        // Spawn + collect power-ups
        game.powerTimer -= dt;
        if (game.powerTimer <= 0) {
          game.powerTimer = rand(8, 13);
          const lane = Math.floor(rand(0, 4));
          game.powerups.push({
            type: pick(Object.keys(POWERUPS)),
            x: LANE_CENTERS[lane],
            y: -50,
            phase: rand(0, 6),
          });
        }
        game.powerups.forEach((pu) => { pu.y += speed * timeScale * dt; });
        game.powerups = game.powerups.filter((pu) => {
          if (pu.y > H + 45) return false;
          const got = Math.abs(pu.x - game.player.x) < 44 && Math.abs(pu.y - game.player.y) < 56;
          if (!got) return true;
          if (pu.type === "shield") game.shield = true;
          if (pu.type === "magnet") game.magnetT = 8;
          if (pu.type === "slow") game.slowT = 5;
          if (pu.type === "nitro") game.nitroT = 4;
          game.score += 75;
          showBanner(`${POWERUPS[pu.type].icon} ${POWERUPS[pu.type].label}!`);
          spawnParticles(game, pu.x, pu.y, 18, [POWERUPS[pu.type].color, "#ffffff"], 150, 4, 0.55);
          beep(880, 0.12, "triangle", 0.12);
          beep(1320, 0.16, "triangle", 0.12, 0.09);
          return false;
        });

        // Spawn + hit hazards (cones / oil)
        game.hazardTimer -= dt;
        if (game.hazardTimer <= 0) {
          game.hazardTimer = rand(4.5, 8);
          const lane = Math.floor(rand(0, 4));
          game.hazards.push({
            type: Math.random() < 0.55 ? "cone" : "oil",
            x: LANE_CENTERS[lane] + rand(-14, 14),
            y: -45,
          });
        }
        game.hazards.forEach((hz) => { hz.y += speed * timeScale * dt; });
        game.hazards = game.hazards.filter((hz) => {
          if (hz.y > H + 45) return false;
          const hit = Math.abs(hz.x - game.player.x) < 34 && Math.abs(hz.y - game.player.y) < 48;
          if (!hit || game.invulnT > 0) return !hit;
          if (hz.type === "cone") {
            game.slowPenaltyT = 1.2;
            game.shake = Math.max(game.shake, 6);
            game.score = Math.max(0, game.score - 25);
            game.combo = 0;
            showBanner("🚧 CONE HIT!");
            spawnParticles(game, hz.x, hz.y, 14, ["#f97316", "#ffffff"], 150, 4, 0.5);
            beep(180, 0.18, "square", 0.12);
          } else {
            game.oilT = 1.6;
            showBanner("🛢️ OIL SLICK!");
            beep(320, 0.2, "sine", 0.1);
          }
          return false;
        });

        // Police chase AI + bust meter
        if (game.police.active) {
          const police = game.police;
          police.wanted = clamp(
            (game.mode === "police" ? 1 : 1) + Math.floor(game.elapsed / 35) + Math.floor(game.nearMisses / 8),
            1, 5
          );
          const targetY = game.player.y + 132 + (nitro ? 95 : 0) - police.wanted * 7;
          police.y += clamp(targetY - police.y, -95 * dt, 120 * dt);
          const chaseSpeed = (135 + police.wanted * 26) * (game.slowT > 0 ? 0.6 : 1);
          police.x += clamp(game.player.x - police.x, -chaseSpeed * dt, chaseSpeed * dt);
          police.x = clamp(police.x, ROAD_X + 28, ROAD_X + ROAD_W - 28);
          police.tilt = clamp((game.player.x - police.x) / 500, -0.08, 0.08);
          const touching =
            Math.abs(police.x - game.player.x) < 52 && Math.abs(police.y - game.player.y) < 92;
          if (touching) {
            police.bust += dt * Math.max(12, 30 - game.upgrades.armor * 3);
            game.shake = Math.max(game.shake, 3);
            if (police.bust >= 100 && statusRef.current === "playing") {
              police.bust = 100;
              finishRun(game, "busted");
              changeStatus("over");
            }
          } else {
            police.bust = Math.max(0, police.bust - dt * 16);
          }
        }

        // Traffic movement, lane changes, overtake, crash
        for (const car of game.traffic) {
          car.y += (speed - car.speed) * timeScale * dt;

          // Lane-change AI with indicator warning
          car.changeTimer -= dt;
          const targetX = LANE_CENTERS[car.targetLane];
          if (Math.abs(car.x - targetX) > 2) {
            car.x += clamp(targetX - car.x, -58 * dt, 58 * dt);
          } else {
            car.x = targetX;
            car.lane = car.targetLane;
            car.indicator = 0;
            if (car.changeTimer <= 0) {
              car.changeTimer = rand(2.5, 7);
              if (game.level >= 2 && !car.truck && car.y > 40 && car.y < H - 160 && Math.random() < 0.55) {
                const dir = car.lane === 0 ? 1 : car.lane === 3 ? -1 : Math.random() < 0.5 ? -1 : 1;
                const nextLane = car.lane + dir;
                const blocked = game.traffic.some(
                  (other) => other !== car && other.targetLane === nextLane && Math.abs(other.y - car.y) < 150
                );
                if (!blocked) {
                  car.targetLane = nextLane;
                  car.indicator = dir;
                }
              }
            }
          }

          if (!car.passed && car.y - car.h / 2 > game.player.y + game.player.h / 2) {
            car.passed = true;
            game.overtakes++;
            game.combo++;
            game.comboTimer = 4;
            const nearMiss = Math.abs(car.x - game.player.x) < 86;
            if (nearMiss) {
              game.nearMisses++;
              if (game.mode === "time") game.timeLeft += 2;
            }
            const points = (nearMiss ? 40 : 25) * multiplierFor(game.combo);
            game.score += points;
            game.floaters.push({
              x: game.player.x,
              y: game.player.y - 62,
              age: 0,
              text: nearMiss ? `NEAR MISS +${points}` : `+${points}`,
              color: nearMiss ? "#fb923c" : "#fde047",
            });
            if (nearMiss) beep(760, 0.1, "triangle", 0.1);
          }

          const crash =
            Math.abs(car.x - game.player.x) < (car.w + game.player.w) / 2 - 10 &&
            Math.abs(car.y - game.player.y) < (car.h + game.player.h) / 2 - 12;

          if (crash && !game.finished && (game.shield || game.invulnT > 0)) {
            // Shield saves the run once; traffic car is knocked away
            game.shield = false;
            game.invulnT = 2 + game.upgrades.armor * 0.3;
            game.combo = 0;
            game.shake = 8;
            car.y -= 190;
            car.passed = false;
            showBanner("🛡️ SHIELD SAVED YOU!");
            spawnParticles(game, game.player.x, game.player.y - 24, 30,
              ["#38bdf8", "#ffffff", "#fde047"], 210, 4.5, 0.7);
            beep(520, 0.16, "triangle", 0.14);
            beep(1040, 0.2, "triangle", 0.12, 0.1);
          } else if (crash && !game.finished) {
            game.shake = 13;
            game.crashT = 0;
            game.currentSpeed = 0;
            keysRef.current = {};
            dragRef.current.active = false;
            spawnParticles(game, game.player.x, game.player.y - 20, 46,
              ["#f97316", "#ef4444", "#fde047", "#64748b", "#1f2937"], 260, 5.5, 0.95);
            crashSound();
            finishRun(game, "crash");
            changeStatus("crashing");
            break;
          }
        }
        game.traffic = game.traffic.filter((c) => c.y < H + 170 && c.y > -340);
        setEngine(speed, true);
      }

      if (state === "crashing") {
        game.crashT += dt;
        const decay = Math.max(0, 280 * (1 - game.crashT / 0.95));
        roadDelta = decay * dt;
        game.roadOffset += roadDelta;
        game.traffic.forEach((car) => { car.y += (decay - car.speed) * dt; });
        game.player.tilt += dt * 2.1;
        if (Math.random() < 0.7) {
          spawnParticles(game, game.player.x + rand(-16, 16), game.player.y - 24, 2,
            ["#475569", "#f97316"], 55, 5, 0.8);
        }
        if (game.crashT >= 0.95) changeStatus("over");
      }

      if (state !== "paused") {
        game.particles.forEach((pt) => {
          pt.life -= dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt + roadDelta * 0.35;
          pt.vx *= 0.96;
          pt.vy *= 0.96;
        });
        game.particles = game.particles.filter((pt) => pt.life > 0);
        game.skids.forEach((s) => { s.y += roadDelta; s.life -= dt; });
        game.skids = game.skids.filter((s) => s.life > 0 && s.y < H + 30);
        game.floaters.forEach((f) => { f.age += dt; });
        game.floaters = game.floaters.filter((f) => f.age < 0.95);
        if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 24);
      }

      // HUD refresh ~7 times per second (smooth game, light React renders)
      game.hudTimer += dt;
      if (game.hudTimer >= 0.15) {
        game.hudTimer = 0;
        const power = game.shield
          ? "🛡️ Shield"
          : game.magnetT > 0
            ? `🧲 ${Math.ceil(game.magnetT)}s`
            : game.slowT > 0
              ? `⏳ ${Math.ceil(game.slowT)}s`
              : game.nitroT > 0
                ? `🔥 ${Math.ceil(game.nitroT)}s`
                : "";
        setHud({
          score: Math.floor(game.score),
          speed: state === "playing" ? Math.round(game.currentSpeed * 0.28) : 0,
          distance: game.distance,
          level: game.level,
          combo: game.combo,
          comboFrac: clamp(game.comboTimer / 4, 0, 1),
          coins: game.coinsCollected,
          timeLeft: Math.ceil(game.timeLeft),
          wanted: game.police?.active ? game.police.wanted : 0,
          bust: Math.round(game.police?.bust || 0),
          weather: WEATHERS[game.weatherIndex || 0].label,
          power,
        });
      }

      drawScene(ctx, game, state, nitro, now);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(bannerTimeoutRef.current);
      stopMusic();
      if (audioRef.current) audioRef.current.ctx.close().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Touch buttons + drag steering
  const press = (name) => (e) => { e.preventDefault(); keysRef.current[name] = true; };
  const release = (name) => (e) => { e.preventDefault(); keysRef.current[name] = false; };
  const touchProps = (name) => ({
    onPointerDown: press(name),
    onPointerUp: release(name),
    onPointerLeave: release(name),
    onPointerCancel: release(name),
    onContextMenu: (e) => e.preventDefault(),
  });
  const canvasPoint = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * W;
  };
  const onCanvasDown = (e) => {
    if (statusRef.current !== "playing") return;
    dragRef.current = { active: true, x: canvasPoint(e) };
  };
  const onCanvasMove = (e) => {
    if (dragRef.current.active) dragRef.current.x = canvasPoint(e);
  };
  const onCanvasUp = () => { dragRef.current.active = false; };

  const chooseColor = (value) => {
    setCarColor(value);
    gameRef.current.player.color = value;
  };

  const distanceText = hud.distance < 1000
    ? `${Math.floor(hud.distance)} m`
    : `${(hud.distance / 1000).toFixed(2)} km`;

  return (
    <div className="ctg-page">
      <style>{`
        .ctg-page {
          min-height: 100vh; margin: 0; box-sizing: border-box;
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          gap: 10px; padding: 14px 10px 18px;
          background:
            radial-gradient(900px 480px at 50% -8%, rgba(37,99,235,0.45), transparent 65%),
            radial-gradient(700px 420px at 85% 110%, rgba(220,38,38,0.28), transparent 65%),
            linear-gradient(180deg, #0b1220, #060a14);
          font-family: "Segoe UI", Arial, Helvetica, sans-serif; color: #fff;
          user-select: none; -webkit-user-select: none;
        }
        .ctg-topbar {
          width: min(94vw, 430px, calc((100dvh - 124px) * 0.65625));
          display: flex; align-items: center; justify-content: space-between; gap: 8px;
        }
        .ctg-logo { margin: 0; font-size: clamp(20px, 5.4vw, 27px); letter-spacing: 1.5px; font-weight: 900; }
        .ctg-logo span {
          background: linear-gradient(90deg, #facc15, #f97316, #ef4444);
          -webkit-background-clip: text; background-clip: text; color: transparent;
        }
        .ctg-iconbtn {
          border: 1px solid rgba(255,255,255,0.28); background: rgba(255,255,255,0.10);
          color: #fff; border-radius: 999px; padding: 8px 13px; font-weight: 700; cursor: pointer; font-size: 14px;
        }
        .ctg-iconbtn:hover { background: rgba(255,255,255,0.22); }
        .ctg-frame {
          padding: 3px; border-radius: 20px;
          background: linear-gradient(160deg, rgba(250,204,21,0.85), rgba(239,68,68,0.85), rgba(37,99,235,0.85));
          box-shadow: 0 24px 55px rgba(0,0,0,0.6);
        }
        .ctg-wrap { position: relative; width: min(94vw, 430px, calc((100dvh - 124px) * 0.65625)); aspect-ratio: 420 / 640; }
        .ctg-canvas {
          display: block; width: 100%; height: auto; border-radius: 17px;
          touch-action: none; background: #0f172a;
        }
        .ctg-hud {
          position: absolute; top: 10px; left: 10px; right: 10px;
          display: flex; justify-content: space-between; gap: 7px; pointer-events: none;
        }
        .ctg-chip {
          background: rgba(2,6,23,0.62); border: 1px solid rgba(255,255,255,0.28);
          border-radius: 13px; padding: 6px 11px;
          font-weight: 800; font-size: 15px; line-height: 1.25; text-align: center; min-width: 76px;
        }
        .ctg-chip small { display: block; font-size: 10px; letter-spacing: 1.4px; color: #cbd5e1; font-weight: 700; }
        .ctg-speedbar {
          position: absolute; top: 66px; left: 14px; right: 14px; height: 7px;
          background: rgba(255,255,255,0.18); border-radius: 999px; overflow: hidden; pointer-events: none;
        }
        .ctg-speedfill {
          height: 100%; border-radius: 999px; transition: width 0.12s linear;
          background: linear-gradient(90deg, #22c55e, #facc15, #ef4444);
        }
        .ctg-combo {
          position: absolute; top: 146px; left: 50%; transform: translateX(-50%);
          background: rgba(234,88,12,0.88); border-radius: 999px; padding: 5px 14px 8px;
          font-weight: 900; font-size: 14px; pointer-events: none; text-align: center;
          box-shadow: 0 8px 22px rgba(234,88,12,0.45);
        }
        .ctg-combo-bar { height: 4px; background: rgba(255,255,255,0.35); border-radius: 999px; margin-top: 3px; overflow: hidden; }
        .ctg-combo-fill { height: 100%; background: #fff; }
        .ctg-banner {
          position: absolute; top: 30%; left: 0; right: 0; text-align: center; pointer-events: none;
          font-size: clamp(38px, 11vw, 56px); font-weight: 900; letter-spacing: 2px;
          color: #fde047; text-shadow: 0 4px 0 rgba(0,0,0,0.45), 0 12px 34px rgba(0,0,0,0.65);
          animation: ctg-pop 0.35s ease-out;
        }
        .ctg-count {
          position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
          font-size: clamp(90px, 26vw, 140px); font-weight: 900; color: #fff; pointer-events: none;
          text-shadow: 0 6px 0 rgba(0,0,0,0.4), 0 18px 50px rgba(0,0,0,0.7);
          animation: ctg-pop 0.3s ease-out;
        }
        @keyframes ctg-pop {
          from { transform: scale(0.55); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .ctg-overlay {
          position: absolute; inset: 0; border-radius: 17px; overflow-y: auto;
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          gap: 11px; text-align: center; padding: 20px 18px; box-sizing: border-box;
          background: linear-gradient(180deg, rgba(2,6,23,0.72), rgba(2,6,23,0.86));
          animation: ctg-fade 0.25s ease-out;
        }
        @keyframes ctg-fade { from { opacity: 0; } to { opacity: 1; } }
        .ctg-badge {
          font-size: 11px; font-weight: 800; letter-spacing: 2.4px; color: #fde047;
          border: 1px solid rgba(253,224,71,0.55); border-radius: 999px; padding: 5px 12px;
          background: rgba(250,204,21,0.12);
        }
        .ctg-overlay h2 { margin: 0; font-size: clamp(32px, 9vw, 44px); font-weight: 900; letter-spacing: 1px; line-height: 1.05; }
        .ctg-overlay h2 span {
          background: linear-gradient(90deg, #facc15, #f97316, #ef4444);
          -webkit-background-clip: text; background-clip: text; color: transparent;
        }
        .ctg-overlay p { margin: 0; color: #e2e8f0; font-size: 15px; line-height: 1.5; }
        .ctg-label { font-size: 12px; font-weight: 800; letter-spacing: 1.8px; color: #cbd5e1; margin-top: 2px; }
        .ctg-swatches { display: flex; gap: 10px; }
        .ctg-swatch {
          width: 38px; height: 38px; border-radius: 50%; cursor: pointer;
          border: 3px solid rgba(255,255,255,0.35); padding: 0;
          box-shadow: inset 0 -8px 14px rgba(0,0,0,0.35), 0 6px 14px rgba(0,0,0,0.4);
        }
        .ctg-swatch.selected { border-color: #fde047; transform: scale(1.14); }
        .ctg-seg { display: flex; background: rgba(255,255,255,0.12); border-radius: 999px; padding: 4px; gap: 4px; }
        .ctg-seg button {
          border: 0; background: transparent; color: #e2e8f0; cursor: pointer;
          font-weight: 800; font-size: 15px; padding: 9px 20px; border-radius: 999px;
        }
        .ctg-seg button.selected { background: linear-gradient(90deg, #f97316, #dc2626); color: #fff; }
        .ctg-btn {
          border: 0; cursor: pointer; color: #fff; font-weight: 900; letter-spacing: 0.4px;
          background: linear-gradient(90deg, #f97316, #dc2626);
          font-size: 20px; padding: 15px 42px; border-radius: 999px;
          box-shadow: 0 12px 28px rgba(220,38,38,0.5);
          transition: transform 0.12s ease, box-shadow 0.12s ease;
        }
        .ctg-btn:hover { transform: translateY(-2px) scale(1.02); box-shadow: 0 16px 34px rgba(220,38,38,0.6); }
        .ctg-btn.secondary {
          background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.35);
          box-shadow: none; font-size: 16px; padding: 12px 30px;
        }
        .ctg-btnrow { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
        .ctg-controls-help {
          display: grid; grid-template-columns: 1fr 1fr; gap: 5px 16px;
          color: #cbd5e1; font-size: 13px; text-align: left;
        }
        .ctg-controls-help b { color: #fff; }
        .ctg-stats {
          display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: min(100%, 320px);
        }
        .ctg-stat {
          background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.2);
          border-radius: 14px; padding: 9px 6px;
        }
        .ctg-stat small { display: block; font-size: 10px; letter-spacing: 1.5px; color: #cbd5e1; font-weight: 700; }
        .ctg-stat strong { font-size: 21px; }
        .ctg-newbest {
          background: linear-gradient(90deg, #facc15, #f97316); color: #431407;
          font-weight: 900; border-radius: 999px; padding: 6px 16px; font-size: 14px;
        }
        .ctg-menu { justify-content: flex-start; gap: 9px; padding-top: 16px; }
        .ctg-menu h2 { font-size: clamp(30px, 8.4vw, 40px); }
        .ctg-wallet {
          background: rgba(250,204,21,0.16); border: 1px solid rgba(253,224,71,0.6);
          color: #fde047; font-weight: 900; border-radius: 999px; padding: 6px 15px; font-size: 15px;
        }
        .ctg-modes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; width: 100%; }
        .ctg-mode {
          border: 1px solid rgba(255,255,255,0.28); background: rgba(255,255,255,0.09);
          color: #fff; border-radius: 14px; padding: 9px 5px; cursor: pointer;
          font-weight: 900; font-size: 13px; line-height: 1.3;
        }
        .ctg-mode small { display: block; color: #cbd5e1; font-weight: 600; font-size: 10.5px; margin-top: 3px; }
        .ctg-mode.selected { background: linear-gradient(135deg, #f97316, #dc2626); border-color: #fde047; }
        .ctg-mode.selected small { color: #ffedd5; }
        .ctg-garage {
          display: flex; gap: 8px; width: 100%; overflow-x: auto; padding: 3px 2px 7px;
          scrollbar-width: thin; box-sizing: border-box;
        }
        .ctg-carcard {
          flex: 0 0 104px; border: 1px solid rgba(255,255,255,0.28);
          background: rgba(255,255,255,0.09); color: #fff; border-radius: 15px;
          padding: 9px 7px; cursor: pointer; text-align: center; line-height: 1.3;
        }
        .ctg-carcard .emoji { font-size: 27px; display: block; }
        .ctg-carcard b { font-size: 13px; display: block; }
        .ctg-carcard small { color: #cbd5e1; font-size: 10.5px; display: block; }
        .ctg-carcard .price { color: #fde047; font-weight: 900; font-size: 13px; }
        .ctg-carcard.selected { border-color: #fde047; background: rgba(250,204,21,0.18); }
        .ctg-upgrades { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; width: 100%; }
        .ctg-upgrade {
          border: 1px solid rgba(255,255,255,0.28); background: rgba(255,255,255,0.09);
          color: #fff; border-radius: 14px; padding: 8px 9px; cursor: pointer; text-align: left;
          font-weight: 800; font-size: 13.5px; line-height: 1.35;
        }
        .ctg-upgrade small { display: block; color: #cbd5e1; font-weight: 600; font-size: 11px; }
        .ctg-upgrade .pips { color: #fde047; letter-spacing: 2px; }
        .ctg-missions { width: 100%; display: grid; gap: 6px; }
        .ctg-mission {
          background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.18);
          border-radius: 12px; padding: 7px 10px; text-align: left; font-size: 12.5px;
        }
        .ctg-mission .bar { height: 6px; background: rgba(255,255,255,0.18); border-radius: 999px; overflow: hidden; margin-top: 5px; }
        .ctg-mission .fill { height: 100%; background: linear-gradient(90deg, #22c55e, #facc15); }
        .ctg-subhud {
          position: absolute; top: 78px; left: 12px; right: 12px;
          display: flex; justify-content: space-between; gap: 7px; pointer-events: none;
          font-size: 12.5px; font-weight: 800;
        }
        .ctg-subhud span {
          background: rgba(2,6,23,0.58); border: 1px solid rgba(255,255,255,0.22);
          border-radius: 999px; padding: 4px 10px;
        }
        .ctg-bustbar {
          position: absolute; top: 112px; left: 50%; transform: translateX(-50%);
          width: 62%; height: 10px; background: rgba(255,255,255,0.2);
          border-radius: 999px; overflow: hidden; pointer-events: none;
          border: 1px solid rgba(255,255,255,0.35);
        }
        .ctg-bustfill { height: 100%; background: linear-gradient(90deg, #38bdf8, #ef4444); transition: width 0.12s linear; }
        .ctg-touchbar {
          width: min(94vw, 430px); display: none;
          grid-template-columns: 1fr 1fr 1fr 1fr; gap: 10px;
        }
        @media (pointer: coarse) { .ctg-touchbar { display: grid; } }
        .ctg-touch {
          border: 1px solid rgba(255,255,255,0.3); background: rgba(255,255,255,0.12);
          color: #fff; font-size: 16px; font-weight: 800; padding: 17px 4px;
          border-radius: 15px; cursor: pointer; touch-action: none;
        }
        .ctg-touch:active { background: rgba(255,255,255,0.34); }
        .ctg-help { color: #94a3b8; font-size: 13px; text-align: center; margin: 0; }
        .ctg-btn:disabled { opacity: 0.55; cursor: wait; transform: none; }
        @media (max-height: 720px) { .ctg-help { display: none; } }
      `}</style>

      <div className="ctg-topbar">
        <h1 className="ctg-logo">🚗 TRAFFIC <span>RACER PRO</span></h1>
        <div>
          <button className="ctg-iconbtn" onClick={toggleSound} aria-label="Toggle sound">
            {soundOn ? "🔊 Sound" : "🔇 Muted"}
          </button>{" "}
          {(status === "playing" || status === "paused") && (
            <button className="ctg-iconbtn" onClick={togglePause} aria-label="Pause or resume">
              {status === "playing" ? "⏸ Pause" : "▶ Resume"}
            </button>
          )}
        </div>
      </div>

      <div className="ctg-frame">
        <div className="ctg-wrap">
          <canvas
            ref={canvasRef}
            className="ctg-canvas"
            width={W}
            height={H}
            role="img"
            aria-label="Traffic Racer Pro car game"
            onPointerDown={onCanvasDown}
            onPointerMove={onCanvasMove}
            onPointerUp={onCanvasUp}
            onPointerCancel={onCanvasUp}
            onPointerLeave={onCanvasUp}
          />

          {(status === "playing" || status === "paused" || status === "countdown" || status === "crashing") && (
            <>
              <div className="ctg-hud">
                <span className="ctg-chip"><small>SCORE</small>{hud.score}</span>
                <span className="ctg-chip"><small>LEVEL {hud.level} • 🪙 {hud.coins}</small>{distanceText}</span>
                <span className="ctg-chip"><small>KM/H</small>{hud.speed}</span>
              </div>
              <div className="ctg-speedbar">
                <div className="ctg-speedfill" style={{ width: `${clamp((hud.speed / 280) * 100, 0, 100)}%` }} />
              </div>
              <div className="ctg-subhud">
                <span>{hud.weather}</span>
                {mode === "time" && <span>⏱️ {hud.timeLeft}s</span>}
                {hud.wanted > 0 && <span>{"⭐".repeat(hud.wanted)}</span>}
                {hud.power && <span>{hud.power}</span>}
              </div>
              {hud.wanted > 0 && hud.bust > 0 && (
                <div className="ctg-bustbar">
                  <div className="ctg-bustfill" style={{ width: `${hud.bust}%` }} />
                </div>
              )}
              {hud.combo >= 2 && status === "playing" && (
                <div className="ctg-combo">
                  🔥 COMBO x{multiplierFor(hud.combo)} ({hud.combo})
                  <div className="ctg-combo-bar">
                    <div className="ctg-combo-fill" style={{ width: `${hud.comboFrac * 100}%` }} />
                  </div>
                </div>
              )}
            </>
          )}

          {banner && status === "playing" && <div className="ctg-banner" key={banner + hud.level}>{banner}</div>}
          {status === "countdown" && <div className="ctg-count" key={count}>{count}</div>}

          {status === "menu" && (
            <div className="ctg-overlay ctg-menu">
              <span className="ctg-badge">⚡ ADVANCED EDITION</span>
              <h2>TRAFFIC <span>RACER PRO</span></h2>
              <p>🏆 Best: <b>{best}</b> &nbsp;•&nbsp; <span className="ctg-wallet">🪙 {profile.wallet} coins</span></p>

              <div className="ctg-label">GAME MODE</div>
              <div className="ctg-modes">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    className={`ctg-mode${mode === m.id ? " selected" : ""}`}
                    aria-pressed={mode === m.id}
                    onClick={() => setMode(m.id)}
                  >
                    {m.label}
                    <small>{m.desc}</small>
                  </button>
                ))}
              </div>

              <div className="ctg-label">GARAGE — TAP TO BUY / SELECT</div>
              <div className="ctg-garage">
                {CAR_MODELS.map((car) => {
                  const owned = profile.ownedCars.includes(car.id);
                  const selected = profile.selectedCar === car.id;
                  return (
                    <button
                      key={car.id}
                      className={`ctg-carcard${selected ? " selected" : ""}`}
                      aria-pressed={selected}
                      onClick={() => buyOrSelectCar(car)}
                    >
                      <span className="emoji">{car.emoji}</span>
                      <b>{car.name}</b>
                      <small>Speed {Math.round(car.speed * 100)} • Grip {Math.round(car.handling * 100)}</small>
                      <span className="price">{selected ? "✓ SELECTED" : owned ? "SELECT" : `🪙 ${car.price}`}</span>
                    </button>
                  );
                })}
              </div>

              <div className="ctg-label">PAINT</div>
              <div className="ctg-swatches">
                {PLAYER_COLORS.map((c) => (
                  <button
                    key={c.value}
                    className={`ctg-swatch${carColor === c.value ? " selected" : ""}`}
                    style={{ background: c.value }}
                    aria-label={c.name}
                    aria-pressed={carColor === c.value}
                    onClick={() => chooseColor(c.value)}
                  />
                ))}
              </div>

              <div className="ctg-label">DIFFICULTY</div>
              <div className="ctg-seg">
                {Object.entries(DIFFICULTIES).map(([key, cfg]) => (
                  <button
                    key={key}
                    className={difficulty === key ? "selected" : ""}
                    aria-pressed={difficulty === key}
                    onClick={() => setDifficulty(key)}
                  >
                    {cfg.label}
                  </button>
                ))}
              </div>

              <button className="ctg-btn" onClick={startGame}>▶ START ENGINE</button>

              <div className="ctg-label">UPGRADES</div>
              <div className="ctg-upgrades">
                {UPGRADES.map((upgrade) => {
                  const level = profile.upgrades[upgrade.id] || 0;
                  return (
                    <button key={upgrade.id} className="ctg-upgrade" onClick={() => buyUpgrade(upgrade)}>
                      {upgrade.icon} {upgrade.name} <span className="pips">{"●".repeat(level)}{"○".repeat(5 - level)}</span>
                      <small>{upgrade.desc}</small>
                      <small>{level >= 5 ? "MAX LEVEL" : `Upgrade: 🪙 ${upgradeCost(level)}`}</small>
                    </button>
                  );
                })}
              </div>

              <div className="ctg-label">MISSIONS</div>
              <div className="ctg-missions">
                {MISSIONS.map((mission) => {
                  const value = Math.min(profile[mission.key] || 0, mission.target);
                  const done = profile.claimedMissions.includes(mission.id);
                  return (
                    <div className="ctg-mission" key={mission.id}>
                      {done ? "✅" : "🎯"} {mission.label} — reward 🪙 {mission.reward}
                      <span style={{ float: "right" }}>{done ? "DONE" : `${Math.floor(value)} / ${mission.target}`}</span>
                      <div className="bar">
                        <div className="fill" style={{ width: `${(value / mission.target) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {profile.history.length > 0 && (
                <p>🏅 Top runs: {profile.history.map((h) => h.score).join(" • ")}</p>
              )}

              <div className="ctg-controls-help">
                <span><b>← → / A D</b> steer</span>
                <span><b>Shift</b> nitro boost</span>
                <span><b>↓ / S</b> brake</span>
                <span><b>Space</b> pause</span>
                <span><b>Drag</b> steer on mobile</span>
                <span><b>M</b> mute sound</span>
              </div>
              <p>🛡️🧲⏳🔥 Collect power-ups • 🚧 avoid cones & oil • 🌧️ rain = less grip</p>
            </div>
          )}

          {status === "paused" && (
            <div className="ctg-overlay">
              <h2>⏸ Paused</h2>
              <p>Score: <b>{hud.score}</b> &nbsp;•&nbsp; Level {hud.level}</p>
              <button className="ctg-btn" onClick={togglePause}>▶ Resume</button>
              <div className="ctg-btnrow">
                <button className="ctg-btn secondary" onClick={startGame}>↻ Restart</button>
                <button className="ctg-btn secondary" onClick={goMenu}>Menu</button>
              </div>
            </div>
          )}

          {status === "over" && finalStats && (
            <div className="ctg-overlay">
              <h2>
                {finalStats.reason === "time" ? <>⏱️ <span>TIME UP!</span></>
                  : finalStats.reason === "busted" ? <>🚔 <span>BUSTED!</span></>
                  : <>💥 <span>CRASHED!</span></>}
              </h2>
              {finalStats.isNewBest && <span className="ctg-newbest">🏆 NEW BEST SCORE!</span>}
              <span className="ctg-wallet">
                +🪙 {finalStats.earned} coins earned
                {finalStats.missionReward > 0 ? ` (mission bonus ${finalStats.missionReward})` : ""}
              </span>
              <div className="ctg-stats">
                <div className="ctg-stat"><small>SCORE</small><strong>{finalStats.score}</strong></div>
                <div className="ctg-stat"><small>BEST</small><strong>{finalStats.best}</strong></div>
                <div className="ctg-stat"><small>DISTANCE</small><strong>{(finalStats.distance / 1000).toFixed(2)} km</strong></div>
                <div className="ctg-stat"><small>LEVEL</small><strong>{finalStats.level}</strong></div>
                <div className="ctg-stat"><small>OVERTAKES</small><strong>{finalStats.overtakes}</strong></div>
                <div className="ctg-stat"><small>NEAR MISSES</small><strong>{finalStats.nearMisses}</strong></div>
                <div className="ctg-stat"><small>COINS 🪙</small><strong>{finalStats.coins}</strong></div>
                <div className="ctg-stat"><small>TOP SPEED</small><strong>{finalStats.topSpeed} km/h</strong></div>
              </div>
              {cgReady && !finalStats.revived && finalStats.reason === "crash" && (
                <button className="ctg-btn" onClick={reviveWithAd} disabled={adBusy}>
                  {adBusy ? "Loading ad…" : "📺 Watch Ad & Continue"}
                </button>
              )}
              {adMessage && <p>{adMessage}</p>}
              <button className="ctg-btn" onClick={playAgain} disabled={adBusy}>↻ PLAY AGAIN</button>
              <div className="ctg-btnrow">
                <button className="ctg-btn secondary" onClick={shareScore}>📤 Share Score</button>
                <button className="ctg-btn secondary" onClick={goMenu} disabled={adBusy}>Garage / Menu</button>
              </div>
              {shareMessage && <p>{shareMessage}</p>}
            </div>
          )}
        </div>
      </div>

      <div className="ctg-touchbar">
        <button className="ctg-touch" aria-label="Steer left" {...touchProps("left")}>◀ Left</button>
        <button className="ctg-touch" aria-label="Steer right" {...touchProps("right")}>Right ▶</button>
        <button className="ctg-touch" aria-label="Brake" {...touchProps("brake")}>🛑 Brake</button>
        <button className="ctg-touch" aria-label="Nitro" {...touchProps("nitro")}>🔥 Nitro</button>
      </div>

      <p className="ctg-help">
        ← → ↑ ↓ or A / D / W / S &nbsp;•&nbsp; Shift = Nitro &nbsp;•&nbsp; Space = Pause &nbsp;•&nbsp; Drag on the road to steer
      </p>
    </div>
  );
}
