/* ==========================================================================
   NEZUKO'S MIDNIGHT RADIO (v7) — Fluid Visualizer, Storm Rain & Lightning
   Includes:
     - 3 fluid 60fps visualizer styles (Silk Waves, Moon Rings, Horizon)
     - Playbar silk waveform (#dockWave)
     - Layered storm rain (far mist rain + crisp angled drops + ground splashes)
     - Occasional distant double-flash lightning + soft rolling Web Audio thunder
     - Subtle sky illumination callback for background dim/flash sync
     - Opt-in local Mic Beat Sync (AnalyserNode FFT)
   ========================================================================== */
window.NMR = window.NMR || {};
NMR.visualizer = (function () {
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STYLES = ["silk", "moon", "horizon"];

  let mainCanvas, ctx, burstCanvas, bCtx, dockCanvas, dCtx, flashEl, tvStaticCanvas, tvStaticCtx;
  let w = 0, h = 0, dpr = 1, dw = 0, dh = 0;
  let raf = 0, running = false, time = 0;

  let style = "silk";
  let bgVizOn = true, fullViz = false, playing = false, tvMode = false;
  let petalsOn = true, rainOn = false, lightningOn = true, wallpaper = "classic";

  let energy = 0.08, bass = 0.05, mid = 0.05, treble = 0.04;
  let lastBeatTime = 0;
  let pulseRings = [];

  // Storm lightning state (tasteful infrequent distant flashes)
  let nextStrikeAt = 9.0;
  let flashAlpha = 0;
  let activeBolt = null;
  let tvStaticFrames = 0;

  // Mic FFT
  let micActive = false, micCtx = null, micAnalyser = null, micStream = null, micBins = null;

  // Audio synthesis nodes
  let rainCtx = null, rainGain = null, howlCtx = null, staticCtx = null, thunderCtx = null;

  // Particles
  let petals = [], farDrops = [], nearDrops = [], splashes = [], motes = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (mainCanvas) {
      w = window.innerWidth; h = window.innerHeight;
      mainCanvas.width = Math.floor(w * dpr); mainCanvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (burstCanvas && bCtx) {
      const bw = window.innerWidth, bh = window.innerHeight;
      burstCanvas.width = Math.floor(bw * dpr); burstCanvas.height = Math.floor(bh * dpr);
      bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (dockCanvas) {
      const r = dockCanvas.getBoundingClientRect();
      dw = Math.max(120, Math.round(r.width || 300));
      dh = Math.max(14, Math.round(r.height || 18));
      dockCanvas.width = Math.floor(dw * dpr); dockCanvas.height = Math.floor(dh * dpr);
      dCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function seedParticles() {
    petals = Array.from({ length: 12 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      s: 3 + Math.random() * 3.8,
      vx: -0.15 + Math.random() * 0.3, vy: 0.24 + Math.random() * 0.32,
      rot: Math.random() * Math.PI * 2, vr: -0.012 + Math.random() * 0.024,
      sw: Math.random() * Math.PI * 2, a: 0.20 + Math.random() * 0.22
    }));
    farDrops = Array.from({ length: 65 }, () => ({
      x: Math.random() * w * 1.25, y: Math.random() * h,
      len: 14 + Math.random() * 18, vy: 9 + Math.random() * 4, op: 0.10 + Math.random() * 0.08
    }));
    nearDrops = Array.from({ length: 34 }, () => ({
      x: Math.random() * w * 1.25, y: Math.random() * h,
      len: 28 + Math.random() * 30, vy: 15 + Math.random() * 7, op: 0.22 + Math.random() * 0.14
    }));
    motes = Array.from({ length: 28 }, () => ({
      x: Math.random() * w, y: h * (0.45 + Math.random() * 0.55),
      r: 0.9 + Math.random() * 2.0, vy: 0.25 + Math.random() * 0.52,
      sw: Math.random() * Math.PI * 2, a: 0.16 + Math.random() * 0.38, warm: Math.random() > 0.45
    }));
  }

  function getMoonScreenCoords() {
    const isLand = (w >= 720 && w > h);
    const imgW = isLand ? 1344 : 756, imgH = isLand ? 756 : 1344;
    const isVeranda = wallpaper === "veranda";
    const moonX = isVeranda ? (isLand ? 0.315 : 0.291) : (isLand ? 0.500 : 0.506);
    const moonY = isVeranda ? (isLand ? 0.224 : 0.311) : (isLand ? 0.210 : 0.325);
    const posY = isLand ? 0.50 : 0.42;
    const baseR = isVeranda
      ? (isLand ? 0.040 * imgW : 0.056 * imgW)
      : (isLand ? 0.074 * imgW : 0.111 * imgW);
    const scale = Math.max(w / imgW, h / imgH) * 1.03;
    const rw = imgW * scale, rh = imgH * scale;
    return { x: (w - rw) * 0.5 + moonX * rw, y: (h - rh) * posY + moonY * rh, r: Math.max(30, baseR * scale) };
  }

  function createBolt() {
    // Distant subtle forked lightning path in the upper sky (away from center face)
    const side = Math.random() > 0.5 ? 0.22 : 0.78;
    const startX = w * (side + (Math.random() - 0.5) * 0.18);
    const pts = [{ x: startX, y: 0 }];
    let cx = startX, cy = 0;
    const targetY = h * (0.36 + Math.random() * 0.16);
    while (cy < targetY) {
      cx += (Math.random() - 0.5) * 34;
      cy += 20 + Math.random() * 26;
      pts.push({ x: cx, y: Math.min(cy, targetY) });
    }
    const branchIdx = Math.floor(pts.length * 0.45);
    const branch = [];
    if (pts[branchIdx]) {
      let bx = pts[branchIdx].x, by = pts[branchIdx].y;
      branch.push({ x: bx, y: by });
      for (let i = 0; i < 4; i++) {
        bx += (Math.random() - 0.5) * 38;
        by += 16 + Math.random() * 18;
        branch.push({ x: bx, y: by });
      }
    }
    return { pts, branch, life: 1.0 };
  }

  function playThunderRumble() {
    try {
      if (thunderCtx) { thunderCtx.close().catch(() => {}); thunderCtx = null; }
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      const c = new Ctx(); thunderCtx = c;
      const dur = 3.2;
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.028 * white) / 1.028;
        d[i] = last * 3.8;
      }
      const src = c.createBufferSource(); src.buffer = buf;
      const lp = c.createBiquadFilter(); lp.type = "lowpass";
      const t = c.currentTime;
      lp.frequency.setValueAtTime(240, t);
      lp.frequency.exponentialRampToValueAtTime(88, t + 2.8);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.85);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(lp).connect(g).connect(c.destination);
      src.start(t); src.stop(t + dur);
      src.onended = () => { c.close().catch(() => {}); if (thunderCtx === c) thunderCtx = null; };
    } catch {}
  }

  function triggerLightning() {
    if (reduced || tvMode) return;
    activeBolt = createBolt();
    // Subtle natural double-flash (never blinding strobe)
    flashAlpha = 0.24;
    setTimeout(() => { flashAlpha = 0.06; }, 85);
    setTimeout(() => { flashAlpha = 0.30; }, 145);
    setTimeout(() => { flashAlpha = 0; }, 340);
    if (rainOn) setTimeout(playThunderRumble, 550 + Math.random() * 650);
  }

  function triggerTvStaticBurst(frames = 14) {
    tvStaticFrames = Math.max(tvStaticFrames, frames);
  }

  function drawTvStatic() {
    if (!tvStaticCanvas || !tvStaticCtx || tvStaticFrames <= 0) return;
    tvStaticFrames--;
    const tw = tvStaticCanvas.width, th = tvStaticCanvas.height;
    if (tvStaticFrames === 0) {
      tvStaticCtx.clearRect(0, 0, tw, th);
      tvStaticCanvas.style.opacity = "0";
      return;
    }
    tvStaticCanvas.style.opacity = Math.min(0.85, tvStaticFrames / 12).toFixed(2);
    const img = tvStaticCtx.createImageData(tw, th);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      d[i] = v; d[i + 1] = v; d[i + 2] = Math.min(255, v + 12); d[i + 3] = 225;
    }
    tvStaticCtx.putImageData(img, 0, 0);
  }

  function updateAudioEnergy() {
    let tE = 0.08, tB = 0.05, tM = 0.05, tT = 0.04;
    if (micActive && micAnalyser && micBins) {
      micAnalyser.getByteFrequencyData(micBins);
      const n = micBins.length;
      let sb = 0, sm = 0, st = 0;
      const bEnd = Math.floor(n * 0.10), mEnd = Math.floor(n * 0.42);
      for (let i = 0; i < bEnd; i++) sb += micBins[i];
      for (let i = bEnd; i < mEnd; i++) sm += micBins[i];
      for (let i = mEnd; i < n; i++) st += micBins[i];
      tB = Math.min(1, (sb / Math.max(1, bEnd)) / 215);
      tM = Math.min(1, (sm / Math.max(1, mEnd - bEnd)) / 185);
      tT = Math.min(1, (st / Math.max(1, n - mEnd)) / 150);
      tE = Math.min(1, tB * 0.52 + tM * 0.34 + tT * 0.14);
      if (tB > 0.56 && tB - bass > 0.09 && time - lastBeatTime > 0.52) {
        lastBeatTime = time; pulseRings.push({ p: 0, strength: Math.min(1, tB) });
      }
    } else if (playing) {
      const slow = 0.5 + 0.5 * Math.sin(time * 0.72) * Math.sin(time * 0.31 + 0.8);
      const beat = Math.pow(0.5 + 0.5 * Math.sin(time * 2.15), 2.4);
      tB = 0.30 + 0.38 * beat + 0.18 * slow;
      tM = 0.28 + 0.32 * (0.5 + 0.5 * Math.sin(time * 1.48 + 1.2)) + 0.16 * slow;
      tT = 0.22 + 0.24 * (0.5 + 0.5 * Math.sin(time * 3.12 + 2.5));
      tE = 0.38 + 0.28 * slow + 0.22 * beat;
      if (time - lastBeatTime > (fullViz ? 1.55 : 2.35)) {
        lastBeatTime = time; pulseRings.push({ p: 0, strength: 0.62 });
      }
    }
    const k = micActive ? 0.18 : 0.06;
    energy += (tE - energy) * k; bass += (tB - bass) * k; mid += (tM - mid) * k; treble += (tT - treble) * k;
  }

  function drawSilkWaves(aScale) {
    const baseY = fullViz ? h * 0.62 : h * 0.78;
    const layers = [
      { amp: 44, freq: 0.0046, speed: 0.52, phase: 0.0, col: [196, 181, 253], op: 0.22, fillOp: 0.11, lw: 1.4 },
      { amp: 36, freq: 0.0062, speed: -0.44, phase: 1.7, col: [244, 182, 201], op: 0.30, fillOp: 0.13, lw: 1.7 },
      { amp: 27, freq: 0.0080, speed: 0.68, phase: 3.1, col: [255, 246, 240], op: 0.34, fillOp: 0.08, lw: 1.3 },
      { amp: 19, freq: 0.0052, speed: 0.36, phase: 4.5, col: [245, 205, 148], op: 0.22, fillOp: 0.06, lw: 1.1 }
    ];
    const step = w > 900 ? 12 : 9;
    layers.forEach((L, idx) => {
      const a = L.amp * (0.16 + energy * 0.88 + (idx === 1 ? bass * 0.45 : mid * 0.28));
      const yOff = (idx - 1.5) * (fullViz ? 20 : 11);
      ctx.beginPath();
      let fx = 0;
      for (let x = 0; x <= w + step; x += step) {
        const env = Math.pow(Math.sin(Math.min(1, Math.max(0, x / w)) * Math.PI), 0.75);
        const wave = Math.sin(x * L.freq + time * L.speed + L.phase) * 0.62 +
          Math.sin(x * L.freq * 1.9 - time * L.speed * 0.75 + L.phase * 0.7) * 0.26 +
          Math.cos(x * L.freq * 0.45 + time * 0.35) * 0.12;
        const y = baseY + yOff + wave * a * env;
        if (x === 0) { fx = x; ctx.moveTo(x, y); } else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${L.col[0]},${L.col[1]},${L.col[2]},${(L.op * aScale).toFixed(3)})`;
      ctx.lineWidth = L.lw; ctx.stroke();
      ctx.lineTo(w + step, h); ctx.lineTo(fx, h); ctx.closePath();
      const grad = ctx.createLinearGradient(0, baseY - a, 0, Math.min(h, baseY + (fullViz ? 240 : 170)));
      grad.addColorStop(0, `rgba(${L.col[0]},${L.col[1]},${L.col[2]},${(L.fillOp * aScale).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${L.col[0]},${L.col[1]},${L.col[2]},0)`);
      ctx.fillStyle = grad; ctx.fill();
    });
  }

  function drawMoonRings(aScale) {
    const m = getMoonScreenCoords();
    const g = ctx.createRadialGradient(m.x, m.y, m.r * 0.72, m.x, m.y, m.r * 2.05);
    g.addColorStop(0, `rgba(255,240,230,${(0.08 * energy * aScale).toFixed(3)})`);
    g.addColorStop(0.5, `rgba(244,182,201,${(0.06 * energy * aScale).toFixed(3)})`);
    g.addColorStop(1, "rgba(244,182,201,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 2.05, 0, Math.PI * 2); ctx.fill();

    [{ mult: 1.08, amp: 14, spd: 1.1, col: [255, 246, 240], op: 0.42, lw: 1.5 },
     { mult: 1.24, amp: 20, spd: -0.82, col: [244, 182, 201], op: 0.30, lw: 1.2 }].forEach((rg, ri) => {
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const ang = (i / 96) * Math.PI * 2;
        const wob = Math.sin(ang * 5 + time * rg.spd + ri) * 0.5 + Math.sin(ang * 9 - time * rg.spd * 1.35) * 0.3 + Math.cos(ang * 3 + time * 0.6) * 0.2;
        const r = m.r * rg.mult + wob * rg.amp * (0.14 + energy * 0.85 + bass * 0.25);
        const px = m.x + Math.cos(ang) * r, py = m.y + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${rg.col[0]},${rg.col[1]},${rg.col[2]},${(rg.op * aScale).toFixed(3)})`;
      ctx.lineWidth = rg.lw; ctx.stroke();
    });

    for (let i = pulseRings.length - 1; i >= 0; i--) {
      const pr = pulseRings[i]; pr.p += 0.0085 + energy * 0.007;
      if (pr.p >= 1) { pulseRings.splice(i, 1); continue; }
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r * (1.06 + pr.p * 2.1), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(244,182,201,${((1 - pr.p) * (1 - pr.p) * 0.34 * pr.strength * aScale).toFixed(3)})`;
      ctx.lineWidth = 1.2; ctx.stroke();
    }
    if (fullViz) { ctx.save(); ctx.globalAlpha = 0.44 * aScale; drawHorizonThread(h * 0.78); ctx.restore(); }
  }

  function drawHorizonThread(cy) {
    const step = 6, amp = (fullViz ? 44 : 18) * (0.08 + energy * 0.90 + bass * 0.30);
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const env = Math.pow(Math.sin(Math.min(1, Math.max(0, x / w)) * Math.PI), 1.35);
      const y = cy + (Math.sin(x * 0.011 + time * 1.4) * 0.55 + Math.sin(x * 0.025 - time * 1.9) * 0.30 + Math.sin(x * 0.005 + time * 0.6) * 0.15) * amp * env;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.24, "rgba(196,181,253,0.45)");
    g.addColorStop(0.5, "rgba(255,246,240,0.92)"); g.addColorStop(0.76, "rgba(244,182,201,0.52)"); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = g; ctx.lineWidth = 1.8; ctx.stroke();
  }

  function drawMotes(aScale) {
    const boost = 0.45 + energy * 1.5;
    for (const m of motes) {
      m.sw += 0.016; m.y -= m.vy * boost; m.x += Math.sin(m.sw) * 0.3;
      if (m.y < h * 0.14) { m.y = h + 10; m.x = Math.random() * w; }
      const op = m.a * (0.35 + energy * 0.78) * aScale * (0.65 + 0.35 * Math.sin(time * 2.2 + m.sw * 2));
      const rg = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 3.8);
      if (m.warm) { rg.addColorStop(0, `rgba(255,224,178,${op.toFixed(3)})`); rg.addColorStop(1, "rgba(255,224,178,0)"); }
      else { rg.addColorStop(0, `rgba(244,198,218,${op.toFixed(3)})`); rg.addColorStop(1, "rgba(244,198,218,0)"); }
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 3.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawStormRain() {
    // Far fine rain layer
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = "rgba(205, 222, 250, 0.14)";
    ctx.beginPath();
    for (const r of farDrops) {
      ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.len * 0.16, r.y + r.len);
      r.x -= r.vy * 0.16; r.y += r.vy;
      if (r.y > h + 24) { r.y = -24; r.x = Math.random() * w * 1.25; }
    }
    ctx.stroke();

    // Foreground angled rain streaks
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "rgba(224, 236, 255, 0.28)";
    ctx.beginPath();
    for (const r of nearDrops) {
      ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.len * 0.19, r.y + r.len);
      r.x -= r.vy * 0.19; r.y += r.vy;
      if (r.y > h - 8) {
        if (splashes.length < 18 && Math.random() > 0.55) {
          splashes.push({ x: r.x, y: h - 4 - Math.random() * 18, p: 0 });
        }
        r.y = -36; r.x = Math.random() * w * 1.28;
      }
    }
    ctx.stroke();

    // Tiny subtle splash rings near bottom ledge
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i]; s.p += 0.055;
      if (s.p >= 1) { splashes.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(215, 230, 255, ${((1 - s.p) * 0.24).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 2 + s.p * 9, 0.8 + s.p * 2.4, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // Distant forked lightning bolt
    if (activeBolt) {
      activeBolt.life -= 0.065;
      if (activeBolt.life <= 0) { activeBolt = null; }
      else {
        ctx.save();
        ctx.globalAlpha = Math.max(0, activeBolt.life * 0.72);
        ctx.strokeStyle = "rgba(222, 236, 255, 0.95)";
        ctx.lineWidth = 2.0;
        ctx.shadowColor = "rgba(180, 210, 255, 0.85)";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        activeBolt.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();
        if (activeBolt.branch.length) {
          ctx.lineWidth = 1.1; ctx.beginPath();
          activeBolt.branch.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Subtle sky illumination overlay (separate lightweight div avoids full-canvas blend lag)
    if (flashEl) flashEl.style.opacity = flashAlpha.toFixed(3);
  }


  // ---- FULL-SCREEN SLOW-MOTION STARS & IRIDESCENT BUBBLES (Cat Tap Celebration!) ----
  let tapParticles = [];
  function drawFourPointStar(c, x, y, outerR, innerR, rot) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const ang = (i * Math.PI) / 4;
      const px = Math.cos(ang) * r, py = Math.sin(ang) * r;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  function triggerTapBurst(originX, originY, kind) {
    if (reduced) return;
    const modeKind = (kind === "bubbles" || kind === "both") ? kind : "stars";
    const ox = Number.isFinite(originX) ? originX : w * 0.72;
    const oy = Number.isFinite(originY) ? originY : h * 0.70;
    const starCols = [
      [255, 236, 158],
      [255, 250, 234],
      [246, 168, 204],
      [198, 178, 255],
      [158, 208, 255]
    ];
    const bubbleCols = [
      [255, 224, 240],
      [182, 226, 255],
      [255, 240, 186],
      [214, 194, 255]
    ];

    const addStars = (count) => {
      for (let i = 0; i < count; i++) {
        const tx = Math.random() * w;
        const ty = Math.random() * h * 0.88;
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.25 + Math.random() * 0.75;
        const col = starCols[i % starCols.length];
        tapParticles.push({
          type: "star",
          x: i < count * 0.55 ? ox + (Math.random() - 0.5) * 32 : tx,
          y: i < count * 0.55 ? oy + (Math.random() - 0.5) * 20 : ty + 30 + Math.random() * 60,
          tx, ty,
          vx: (tx - ox) * (0.008 + Math.random() * 0.010) + Math.cos(ang) * spd * 0.4,
          vy: (ty - oy) * (0.008 + Math.random() * 0.010) - (0.35 + Math.random() * 0.45),
          fromOrigin: i < count * 0.55,
          r: 4.5 + Math.random() * 9.5,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.022,
          tw: Math.random() * Math.PI * 2,
          tws: 1.8 + Math.random() * 2.4,
          life: 0,
          maxLife: 4.6 + Math.random() * 2.4,
          delay: (i * 0.035) + Math.random() * 0.25,
          col
        });
      }
    };

    const addBubbles = (count) => {
      for (let i = 0; i < count; i++) {
        const col = bubbleCols[i % bubbleCols.length];
        const fromCat = i < count * 0.45;
        tapParticles.push({
          type: "bubble",
          x: fromCat ? ox + (Math.random() - 0.5) * 56 : Math.random() * w,
          y: fromCat ? oy + (Math.random() - 0.5) * 24 : h * (0.35 + Math.random() * 0.65),
          vx: (Math.random() - 0.5) * (fromCat ? 1.1 : 0.45),
          vy: -(0.38 + Math.random() * 0.52),
          r: 8 + Math.random() * 20,
          sw: Math.random() * Math.PI * 2,
          sws: 0.9 + Math.random() * 0.8,
          life: 0,
          maxLife: 5.2 + Math.random() * 2.6,
          delay: i * 0.06 + Math.random() * 0.35,
          col
        });
      }
    };

    if (tapParticles.length > 110) tapParticles.splice(0, tapParticles.length - 60);
    if (modeKind === "stars") addStars(42);
    else if (modeKind === "bubbles") addBubbles(28);
    else { addStars(26); addBubbles(18); }
  }

  function drawTapParticles() {
    const tc = bCtx || ctx;
    if (!tc) return;
    if (bCtx) bCtx.clearRect(0, 0, w, h);
    if (!tapParticles.length) return;
    const dt = 0.016;
    for (let i = tapParticles.length - 1; i >= 0; i--) {
      const p = tapParticles[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.life += dt;
      if (p.life >= p.maxLife) { tapParticles.splice(i, 1); continue; }
      const prog = p.life / p.maxLife;
      const fadeIn = Math.min(1, p.life / 0.42);
      const fadeOut = prog > 0.56 ? Math.max(0, 1 - (prog - 0.56) / 0.44) : 1;
      const alpha = fadeIn * fadeOut * fadeOut;

      if (p.type === "star") {
        if (p.fromOrigin) {
          p.x += (p.tx - p.x) * 0.024 + Math.sin(time * 0.9 + p.tw) * 0.25;
          p.y += (p.ty - p.y) * 0.022 - 0.14;
        } else {
          p.x += Math.sin(time * 0.8 + p.tw) * 0.28;
          p.y -= 0.24;
        }
        p.rot += p.vr;
        const twinkle = 0.62 + 0.38 * Math.sin(time * p.tws + p.tw);
        const a = alpha * twinkle;
        const [cr, cg, cb] = p.col;
        const rg = tc.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.5);
        rg.addColorStop(0, `rgba(${cr},${cg},${cb},${(a * 0.60).toFixed(3)})`);
        rg.addColorStop(0.5, `rgba(${cr},${cg},${cb},${(a * 0.20).toFixed(3)})`);
        rg.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
        tc.fillStyle = rg;
        tc.beginPath(); tc.arc(p.x, p.y, p.r * 2.5, 0, Math.PI * 2); tc.fill();
        tc.fillStyle = `rgba(255,253,246,${(a * 0.96).toFixed(3)})`;
        drawFourPointStar(tc, p.x, p.y, p.r * (0.85 + 0.25 * twinkle), p.r * 0.22, p.rot);
      } else {
        p.sw += 0.02 * p.sws;
        p.x += p.vx * 0.45 + Math.sin(p.sw) * 0.48;
        p.y += p.vy;
        p.vx *= 0.992;
        const [cr, cg, cb] = p.col;
        const a = alpha * 0.82;
        tc.save();
        const bg = tc.createRadialGradient(p.x - p.r * 0.32, p.y - p.r * 0.32, p.r * 0.1, p.x, p.y, p.r);
        bg.addColorStop(0, `rgba(255,255,255,${(a * 0.26).toFixed(3)})`);
        bg.addColorStop(0.70, `rgba(${cr},${cg},${cb},${(a * 0.10).toFixed(3)})`);
        bg.addColorStop(1, `rgba(${cr},${cg},${cb},${(a * 0.34).toFixed(3)})`);
        tc.fillStyle = bg;
        tc.beginPath(); tc.arc(p.x, p.y, p.r, 0, Math.PI * 2); tc.fill();
        tc.strokeStyle = `rgba(${cr},${cg},${cb},${(a * 0.72).toFixed(3)})`;
        tc.lineWidth = 1.25;
        tc.stroke();
        tc.fillStyle = `rgba(255,255,255,${(a * 0.88).toFixed(3)})`;
        tc.beginPath();
        tc.ellipse(p.x - p.r * 0.34, p.y - p.r * 0.34, p.r * 0.22, p.r * 0.13, -0.7, 0, Math.PI * 2);
        tc.fill();
        tc.restore();
      }
    }
  }

  function drawDockWave() {
    if (!dockCanvas || !dCtx) return;
    dCtx.clearRect(0, 0, dw, dh);
    const cy = dh * 0.5, amp = (dh * 0.42) * (0.06 + energy * 0.90);
    const g = dCtx.createLinearGradient(0, 0, dw, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.20, playing ? "rgba(196,181,253,0.48)" : "rgba(255,255,255,0.16)");
    g.addColorStop(0.50, playing ? "rgba(244,182,201,0.92)" : "rgba(255,255,255,0.22)");
    g.addColorStop(0.80, playing ? "rgba(245,205,148,0.52)" : "rgba(255,255,255,0.16)");
    g.addColorStop(1, "rgba(255,255,255,0)");

    for (let k = 0; k < 2; k++) {
      dCtx.beginPath();
      for (let x = 0; x <= dw; x += 3) {
        const nx = x / dw, env = Math.sin(nx * Math.PI);
        const y = cy + (Math.sin(nx * (11 + k * 4) + time * (2.6 - k * 0.9) + k * 1.4) * 0.65 + Math.sin(nx * 21 - time * (1.8 + k * 0.6)) * 0.35) * amp * (k === 0 ? 1 : 0.55) * env;
        if (x === 0) dCtx.moveTo(x, y); else dCtx.lineTo(x, y);
      }
      dCtx.strokeStyle = k === 0 ? g : "rgba(255,255,255,0.20)";
      dCtx.lineWidth = k === 0 ? 1.5 : 0.9; dCtx.stroke();
    }
  }

  function frame() {
    if (!running) return;
    time += 0.016;
    updateAudioEnergy();
    ctx.clearRect(0, 0, w, h);

    if (rainOn && !tvMode) {
      drawStormRain();
      if (lightningOn && time >= nextStrikeAt) {
        nextStrikeAt = time + 8.5 + Math.random() * 11.5;
        triggerLightning();
      }
    } else if (flashEl && flashAlpha !== 0) {
      flashAlpha = 0; flashEl.style.opacity = "0";
    }

    if (petalsOn && !tvMode) {
      const wind = rainOn ? 0.55 : 0;
      for (const p of petals) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = p.a;
        ctx.fillStyle = "rgba(249,210,224,0.88)";
        ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.quadraticCurveTo(p.s * 0.85, -p.s * 0.15, 0, p.s); ctx.quadraticCurveTo(-p.s * 0.8, -p.s * 0.15, 0, -p.s); ctx.fill();
        ctx.restore();
        p.sw += 0.014; p.x += (p.vx - wind) + Math.sin(p.sw) * 0.34;
        p.y += p.vy * (0.75 + energy * 0.55 + (rainOn ? 0.45 : 0)); p.rot += p.vr;
        if (p.y > h + 16) { p.y = -16; p.x = Math.random() * w; }
        if (p.x > w + 18) p.x = -18; if (p.x < -18) p.x = w + 18;
      }
    }

    const showViz = !tvMode && (fullViz || bgVizOn);
    if (showViz) {
      const aScale = fullViz ? 1.0 : (playing ? 0.60 : 0.28);
      if (style === "silk") { drawSilkWaves(aScale); if (fullViz) drawMotes(0.85); }
      else if (style === "moon") { drawMoonRings(aScale); if (fullViz) drawMotes(0.65); }
      else { drawHorizonThread(fullViz ? h * 0.68 : h * 0.80); drawMotes(fullViz ? 0.95 : 0.45); }
    }

    drawTapParticles();
    drawDockWave();
    if (tvStaticFrames > 0) drawTvStatic();
    raf = requestAnimationFrame(frame);
  }

  async function enableMicSync() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("Mic unavailable");
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) throw new Error("Web Audio unavailable");
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    micCtx = new Ctx(); const src = micCtx.createMediaStreamSource(micStream);
    micAnalyser = micCtx.createAnalyser(); micAnalyser.fftSize = 256; micAnalyser.smoothingTimeConstant = 0.82;
    src.connect(micAnalyser); micBins = new Uint8Array(micAnalyser.frequencyBinCount); micActive = true;
  }
  function disableMicSync() {
    micActive = false;
    if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
    if (micCtx) { micCtx.close().catch(() => {}); micCtx = null; }
    micAnalyser = null; micBins = null;
  }

  function startRainAudio() {
    try {
      if (rainCtx) { rainGain.gain.cancelScheduledValues(rainCtx.currentTime); rainGain.gain.setTargetAtTime(0.12, rainCtx.currentTime, 0.25); return; }
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      rainCtx = new Ctx();
      const bs = rainCtx.sampleRate * 3, buf = rainCtx.createBuffer(1, bs, rainCtx.sampleRate), d = buf.getChannelData(0);
      let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
      for (let i = 0; i < bs; i++) {
        const wh = Math.random() * 2 - 1;
        b0=0.99886*b0+wh*0.0555179; b1=0.99332*b1+wh*0.0750759; b2=0.96900*b2+wh*0.1538520;
        b3=0.86650*b3+wh*0.3104856; b4=0.55000*b4+wh*0.5329522; b5=-0.7616*b5-wh*0.0168980;
        d[i]=(b0+b1+b2+b3+b4+b5+b6+wh*0.5362)*0.048; b6=wh*0.115926;
      }
      const src = rainCtx.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = rainCtx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1200;
      rainGain = rainCtx.createGain(); rainGain.gain.setValueAtTime(0.0001, rainCtx.currentTime);
      rainGain.gain.setTargetAtTime(0.12, rainCtx.currentTime, 0.3);
      src.connect(lp).connect(rainGain).connect(rainCtx.destination); src.start();
    } catch {}
  }
  function stopRainAudio() {
    if (!rainCtx || !rainGain) return;
    try {
      const ref = rainCtx; rainGain.gain.cancelScheduledValues(ref.currentTime);
      rainGain.gain.setTargetAtTime(0.0001, ref.currentTime, 0.22);
      setTimeout(() => { if (!rainOn && rainCtx === ref) { ref.close().catch(() => {}); rainCtx = null; rainGain = null; } }, 900);
    } catch {}
  }

  function playTuneStatic(enabled) {
    if (!enabled) return;
    try {
      if (staticCtx) { staticCtx.close().catch(() => {}); staticCtx = null; }
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      const c = new Ctx(); staticCtx = c;
      const len = Math.floor(c.sampleRate * 0.19), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.42;
      const src = c.createBufferSource(); src.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 2.4;
      const t = c.currentTime; bp.frequency.setValueAtTime(860, t); bp.frequency.exponentialRampToValueAtTime(2050, t + 0.09); bp.frequency.exponentialRampToValueAtTime(980, t + 0.18);
      const g = c.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.055, t + 0.04); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      src.connect(bp).connect(g).connect(c.destination); src.start(t); src.stop(t + 0.19);
      src.onended = () => { c.close().catch(() => {}); if (staticCtx === c) staticCtx = null; };
    } catch {}
  }

  function playWolfHowl() {
    try {
      if (howlCtx) { howlCtx.close().catch(() => {}); howlCtx = null; }
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      const c = new Ctx(); howlCtx = c;
      const t = c.currentTime;
      const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), g2 = c.createGain();
      o1.type = "triangle"; o2.type = "sine";
      o1.frequency.setValueAtTime(195, t); o1.frequency.exponentialRampToValueAtTime(415, t + 0.72); o1.frequency.exponentialRampToValueAtTime(360, t + 1.85); o1.frequency.exponentialRampToValueAtTime(245, t + 2.8);
      o2.frequency.setValueAtTime(390, t); o2.frequency.exponentialRampToValueAtTime(830, t + 0.72); o2.frequency.exponentialRampToValueAtTime(490, t + 2.8);
      f.type = "lowpass"; f.frequency.setValueAtTime(760, t); f.frequency.exponentialRampToValueAtTime(1220, t + 0.85); f.frequency.exponentialRampToValueAtTime(420, t + 2.75);
      g2.gain.value = 0.20;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15, t + 0.45); g.gain.exponentialRampToValueAtTime(0.11, t + 1.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.9);
      o1.connect(f); o2.connect(g2).connect(f); f.connect(g).connect(c.destination);
      o1.start(t); o2.start(t); o1.stop(t + 2.95); o2.stop(t + 2.95);
      o1.onended = () => { c.close().catch(() => {}); if (howlCtx === c) howlCtx = null; };
    } catch {}
  }


  let chirpCtx = null;
  function playCatChirp() {
    try {
      if (chirpCtx) { chirpCtx.close().catch(() => {}); chirpCtx = null; }
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      const c = new Ctx(); chirpCtx = c;
      const t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(520, t);
      o.frequency.exponentialRampToValueAtTime(860, t + 0.08);
      o.frequency.exponentialRampToValueAtTime(640, t + 0.17);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + 0.22);
      o.onended = () => { c.close().catch(() => {}); if (chirpCtx === c) chirpCtx = null; };
    } catch {}
  }

  return {
    STYLES,
    init(opts) {
      mainCanvas = document.getElementById("fxCanvas");
      burstCanvas = document.getElementById("burstCanvas");
      dockCanvas = document.getElementById("dockWave");
      flashEl = document.getElementById("lightningFlash");
      tvStaticCanvas = document.getElementById("tvStaticCanvas");
      if (mainCanvas) ctx = mainCanvas.getContext("2d");
      if (burstCanvas) bCtx = burstCanvas.getContext("2d");
      if (dockCanvas) dCtx = dockCanvas.getContext("2d");
      if (tvStaticCanvas) tvStaticCtx = tvStaticCanvas.getContext("2d");
      if (opts) {
        petalsOn = Boolean(opts.petals); rainOn = Boolean(opts.rain);
        lightningOn = opts.lightning !== false; bgVizOn = opts.bgViz !== false;
        if (STYLES.includes(opts.style)) style = opts.style;
        if (opts.wallpaper) wallpaper = opts.wallpaper;
      }
      resize(); seedParticles(); window.addEventListener("resize", resize);
      if (!reduced && mainCanvas) {
        document.addEventListener("visibilitychange", () => {
          if (document.hidden) { running = false; cancelAnimationFrame(raf); }
          else if (!running) { running = true; raf = requestAnimationFrame(frame); }
        });
        running = true; raf = requestAnimationFrame(frame);
      } else if (dockCanvas) { drawDockWave(); }
    },
    setPlaying: (on) => { playing = Boolean(on); },
    setTvMode: (on) => { tvMode = Boolean(on); },
    setFullViz: (on) => { fullViz = Boolean(on); },
    setBgViz: (on) => { bgVizOn = Boolean(on); },
    setStyle: (next) => { if (STYLES.includes(next)) { style = next; pulseRings = []; } return style; },
    getStyle: () => style,
    cycleStyle: () => { const i = (STYLES.indexOf(style) + 1) % STYLES.length; style = STYLES[i]; pulseRings = []; return style; },
    setPetals: (on) => { petalsOn = Boolean(on); },
    setLightning: (on) => { lightningOn = Boolean(on); },
    setWallpaper: (wp) => { wallpaper = wp === "veranda" ? "veranda" : "classic"; pulseRings = []; },
    setRain(on, allowAudio) {
      rainOn = Boolean(on);
      if (rainOn) {
        nextStrikeAt = time + 2.8 + Math.random() * 2.5;
        if (allowAudio !== false) startRainAudio();
      } else {
        stopRainAudio(); activeBolt = null; flashAlpha = 0;
        if (flashEl) flashEl.style.opacity = "0";
      }
    },
    triggerLightning, triggerTvStaticBurst,
    enableMicSync, disableMicSync, isMicActive: () => micActive,
    playTuneStatic, playWolfHowl, playCatChirp, triggerTapBurst,
    getAudioState: () => ({ playing, energy, bass, mid, treble, time, micActive })
  };
})();
