/* ==========================================================================
   Asmit Gupta: Planet Formation and Interior Evolution Simulation
   Interactive 4-stage Canvas 2D engine for code.html:
     Stage 0: Dust coagulation, snowline, and pressure-bump pebble trap
     Stage 1: Runaway accretion, Hill sphere, horseshoe dust, spiral wakes, gap
     Stage 2: Magma ocean, cooling crustal rafts, and sinking Fe-Ni rain
     Stage 3: Dissected cutaway interior with mantle convection rolls and dynamo
   Palette: Deep midnight indigo, terracotta/ember silicates, ice blue, gold core
   ========================================================================== */

(function () {
  'use strict';

  const canvas = document.getElementById('evoCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const wrap = canvas.parentElement;
  const stageCaption = document.getElementById('evoCaption');
  const stageButtons = Array.from(document.querySelectorAll('[data-evo-stage]'));
  const playBtn = document.getElementById('evoPlayBtn');
  const autoBtn = document.getElementById('evoAutoBtn');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TWO_PI = Math.PI * 2;
  const STAGE_DURATION = 8.0;
  const DISK_INC = 62 * (Math.PI / 180);
  const DISK_PA = -12 * (Math.PI / 180);
  const SNOWLINE_R = 0.66;
  const EMBRYO_R = 0.52;

  const STAGE_TEXT = [
    'Disk pebbles: Warm refractory silicates drift inside the water-ice snowline while icy pebbles pile up near the outer pressure bump.',
    'Accretion and gap: The growing embryo captures planetesimals inside its feeding zone, launches inner and outer Lindblad spiral wakes, and clears an annular gap.',
    'Differentiation: Accretional heat melts the silicate mantle into a magma ocean while cooling rafts drift above sinking metallic Fe-Ni droplets.',
    'Cutaway interior: A layered rocky planet with a solid inner core, convecting liquid outer core (dynamo), lower bridgmanite mantle, upper olivine mantle, and basaltic crust.'
  ];

  const state = {
    W: 0,
    H: 0,
    dpr: 1,
    stage: 0,
    stageTime: 0,
    totalTime: 0,
    lastMs: performance.now(),
    paused: prefersReducedMotion,
    autoCycle: !prefersReducedMotion,
    visible: true,
    pageHidden: document.hidden,
    animId: null
  };

  let bgStars = [];
  let diskDust = [];
  let horseshoeDust = [];
  let impactors = [];
  let flashes = [];
  let feDroplets = [];
  let magmaRafts = [];
  let convRolls = [];
  let dynamoArcs = [];

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Temperature-mapped disk dust color: hot ember/terracotta inside snowline, icy blue outside
  function diskColor(rNorm) {
    if (rNorm < 0.34) return [242, 146, 78];   // Hot silicate ember
    if (rNorm < 0.56) return [224, 106, 62];   // Warm terracotta dust
    if (rNorm < SNOWLINE_R) return [232, 206, 174]; // Pale refractory sand
    if (rNorm < 0.80) return [134, 188, 232];  // Frost-line ice blue
    return [96, 146, 204];                     // Outer icy pebbles
  }

  function buildDiskDust() {
    diskDust = [];
    for (let i = 0; i < 820; i++) {
      let rNorm = 0.14 + Math.pow(Math.random(), 0.94) * 0.84;
      // Bias a mild density enhancement near the snowline pressure bump
      if (Math.random() < 0.2) {
        rNorm = SNOWLINE_R + (Math.random() - 0.5) * 0.08;
      }
      diskDust.push({
        rNorm: clamp(rNorm, 0.14, 0.98),
        theta: Math.random() * TWO_PI,
        z: (Math.random() - 0.5) * 0.036 * (0.4 + rNorm),
        omega: Math.pow(0.5 / Math.max(0.16, rNorm), 1.5) * 0.44,
        drift: 0.008 + Math.random() * 0.014,
        size: Math.random() < 0.8 ? 0.8 + Math.random() * 1.15 : 1.7 + Math.random() * 1.2,
        alpha: 0.2 + Math.random() * 0.55,
        rgb: diskColor(rNorm)
      });
    }
  }

  function initPools() {
    bgStars = [];
    const starCols = ['214,228,255', '244,246,252', '255,224,196'];
    for (let i = 0; i < 150; i++) {
      bgStars.push({
        u: Math.random(),
        v: Math.random(),
        r: Math.random() > 0.92 ? 1.4 : 0.45 + Math.random() * 0.7,
        a: 0.14 + Math.random() * 0.4,
        c: starCols[Math.floor(Math.random() * starCols.length)]
      });
    }

    buildDiskDust();

    // L4/L5 co-orbital horseshoe dust clumps around embryo orbit
    horseshoeDust = [];
    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      horseshoeDust.push({
        deltaAng: side * (0.65 + (Math.random() - 0.5) * 0.65),
        rOff: (Math.random() - 0.5) * 0.045,
        size: 1.0 + Math.random() * 1.2,
        alpha: 0.3 + Math.random() * 0.45
      });
    }

    impactors = [];
    for (let i = 0; i < 18; i++) {
      impactors.push({
        angle: Math.random() * TWO_PI,
        dist: 1.5 + Math.random() * 2.5,
        speed: 0.5 + Math.random() * 0.65,
        size: 1.4 + Math.random() * 1.7
      });
    }

    flashes = [];

    feDroplets = [];
    for (let i = 0; i < 66; i++) {
      feDroplets.push({
        angle: Math.random() * TWO_PI,
        radius: 0.34 + Math.random() * 0.62,
        speed: 0.18 + Math.random() * 0.28,
        size: 1.6 + Math.random() * 2.5
      });
    }

    // Dark cooling basaltic rafts drifting slowly across the molten magma surface
    magmaRafts = [];
    for (let i = 0; i < 9; i++) {
      magmaRafts.push({
        angle: Math.random() * TWO_PI,
        radFrac: 0.38 + Math.random() * 0.48,
        w: 0.12 + Math.random() * 0.14,
        h: 0.045 + Math.random() * 0.04,
        rot: Math.random() * TWO_PI,
        drift: 0.04 + Math.random() * 0.06
      });
    }

    // Two paired convective rolls inside the silicate mantle cutaway wedge
    convRolls = [
      { rFrac: 0.72, ang: -0.35, radius: 0.12, dir: 1 },
      { rFrac: 0.72, ang: -1.16, radius: 0.12, dir: -1 }
    ];

    dynamoArcs = [];
    for (let i = 0; i < 5; i++) {
      dynamoArcs.push({
        rFrac: 0.32 + i * 0.036,
        phase: Math.random() * TWO_PI,
        speed: 0.4 + Math.random() * 0.4
      });
    }
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.W = canvas.clientWidth || (wrap ? wrap.clientWidth : 900);
    state.H = canvas.clientHeight || (wrap ? wrap.clientHeight : 480);
    canvas.width = Math.max(1, Math.round(state.W * state.dpr));
    canvas.height = Math.max(1, Math.round(state.H * state.dpr));
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function setStage(idx, manual) {
    const prev = state.stage;
    const safeIdx = ((idx % 4) + 4) % 4;
    state.stage = safeIdx;
    state.stageTime = 0;
    if (safeIdx === 0 && prev === 1) {
      buildDiskDust();
      flashes = [];
    }
    if (manual) {
      state.autoCycle = false;
      syncAutoBtn();
    }
    stageButtons.forEach((btn) => {
      const active = Number(btn.getAttribute('data-evo-stage')) === safeIdx;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('is-active', active);
    });
    if (stageCaption) {
      stageCaption.textContent = STAGE_TEXT[safeIdx];
    }
  }

  function syncPlayBtn() {
    if (!playBtn) return;
    playBtn.textContent = state.paused ? 'Play' : 'Pause';
    playBtn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
  }

  function syncAutoBtn() {
    if (!autoBtn) return;
    autoBtn.textContent = state.autoCycle ? 'Auto-cycle: On' : 'Auto-cycle: Off';
    autoBtn.setAttribute('aria-pressed', state.autoCycle ? 'true' : 'false');
  }

  function drawSky() {
    const bg = ctx.createRadialGradient(
      state.W * 0.5,
      state.H * 0.5,
      20,
      state.W * 0.5,
      state.H * 0.5,
      Math.hypot(state.W, state.H) * 0.68
    );
    bg.addColorStop(0, '#161c2e');
    bg.addColorStop(0.55, '#0d121f');
    bg.addColorStop(1, '#080b13');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, state.W, state.H);

    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      ctx.fillStyle = `rgba(${s.c}, ${s.a})`;
      ctx.beginPath();
      ctx.arc(s.u * state.W, s.v * state.H, s.r, 0, TWO_PI);
      ctx.fill();
    }
  }

  function projectDisk(rNorm, theta, zNorm, cx, cy, diskR) {
    const x0 = rNorm * diskR * Math.cos(theta);
    const y0 = rNorm * diskR * Math.sin(theta);
    const z0 = zNorm * diskR;

    const y1 = y0 * Math.cos(DISK_INC) - z0 * Math.sin(DISK_INC);
    const z1 = y0 * Math.sin(DISK_INC) + z0 * Math.cos(DISK_INC);
    return {
      x: cx + (x0 * Math.cos(DISK_PA) - y1 * Math.sin(DISK_PA)),
      y: cy + (x0 * Math.sin(DISK_PA) + y1 * Math.cos(DISK_PA)),
      z: z1
    };
  }

  function drawDiskStage(dt, isAccretion) {
    const cx = state.W * 0.5;
    const cy = state.H * 0.52;
    const diskR = clamp(Math.min(state.W * 0.45, state.H * 0.84), 145, 460);
    const gapProgress = isAccretion ? (state.paused ? 0.9 : clamp(0.32 + state.stageTime * 0.14, 0.32, 1)) : 0;
    const gapHalf = 0.115 * gapProgress;
    const embryoAngle = state.totalTime * 0.4;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DISK_PA);
    ctx.scale(1, Math.cos(DISK_INC));

    // Radial thermal disk continuum (hot terracotta inside snowline -> ice blue outside)
    const grad = ctx.createRadialGradient(0, 0, diskR * 0.08, 0, 0, diskR);
    grad.addColorStop(0, 'rgba(248, 168, 92, 0.46)');
    grad.addColorStop(0.28, 'rgba(218, 96, 56, 0.24)');
    grad.addColorStop(0.62, 'rgba(224, 186, 146, 0.12)');
    grad.addColorStop(0.72, 'rgba(116, 178, 232, 0.16)');
    grad.addColorStop(1, 'rgba(14, 22, 42, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, diskR, 0, TWO_PI);
    ctx.fill();

    // Subtle pressure-bump dust accumulation band outside snowline
    ctx.strokeStyle = 'rgba(138, 198, 242, 0.18)';
    ctx.lineWidth = diskR * 0.045;
    ctx.beginPath();
    ctx.arc(0, 0, diskR * (SNOWLINE_R + 0.03), 0, TWO_PI);
    ctx.stroke();

    // Crisp water-ice snowline circle
    ctx.strokeStyle = 'rgba(164, 212, 248, 0.48)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, diskR * SNOWLINE_R, 0, TWO_PI);
    ctx.stroke();
    ctx.setLineDash([]);

    // Annular cleared gap + bright Lindblad spiral density wakes in accretion stage
    if (isAccretion && gapHalf > 0.01) {
      ctx.strokeStyle = `rgba(8, 11, 19, ${0.78 * gapProgress})`;
      ctx.lineWidth = diskR * gapHalf * 1.9;
      ctx.beginPath();
      ctx.arc(0, 0, diskR * EMBRYO_R, 0, TWO_PI);
      ctx.stroke();

      // Gap rim bright rings (material piling up at pressure maxima)
      ctx.strokeStyle = `rgba(240, 152, 92, ${0.32 * gapProgress})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, diskR * (EMBRYO_R - gapHalf), 0, TWO_PI);
      ctx.stroke();

      ctx.strokeStyle = `rgba(142, 198, 242, ${0.28 * gapProgress})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, diskR * (EMBRYO_R + gapHalf), 0, TWO_PI);
      ctx.stroke();

      // Inner and outer Lindblad spiral wakes
      for (const arm of [-1, 1]) {
        ctx.strokeStyle = arm < 0
          ? `rgba(248, 168, 98, ${0.42 * gapProgress})`
          : `rgba(146, 204, 248, ${0.36 * gapProgress})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        let started = false;
        for (let k = 0; k <= 40; k++) {
          const f = k / 40;
          const rr = EMBRYO_R + arm * f * 0.36;
          if (rr < 0.16 || rr > 0.98) continue;
          const ang = embryoAngle + arm * Math.pow(f, 1.12) * 2.25;
          const px = diskR * rr * Math.cos(ang);
          const py = diskR * rr * Math.sin(ang);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    // Update and draw back half of disk dust
    const projCache = new Array(diskDust.length);
    for (let i = 0; i < diskDust.length; i++) {
      const p = diskDust[i];
      p.theta = (p.theta + p.omega * dt) % TWO_PI;
      if (!isAccretion) {
        p.rNorm -= p.drift * dt;
        if (p.rNorm < 0.14) p.rNorm = 0.96;
        // Re-evaluate thermal tint smoothly as pebbles cross snowline
        p.rgb = diskColor(p.rNorm);
      } else {
        const dr = p.rNorm - EMBRYO_R;
        if (Math.abs(dr) < gapHalf) {
          p.rNorm = dr < 0 ? EMBRYO_R - gapHalf - 0.01 : EMBRYO_R + gapHalf + 0.01;
          p.rgb = diskColor(p.rNorm);
        }
      }
      const pt = projectDisk(p.rNorm, p.theta, p.z, cx, cy, diskR);
      projCache[i] = pt;
      if (pt.z < 0) {
        ctx.fillStyle = `rgba(${p.rgb[0]}, ${p.rgb[1]}, ${p.rgb[2]}, ${p.alpha * 0.56})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, p.size * 0.85, 0, TWO_PI);
        ctx.fill();
      }
    }

    // L4/L5 horseshoe co-orbital dust in accretion stage
    if (isAccretion) {
      for (let i = 0; i < horseshoeDust.length; i++) {
        const h = horseshoeDust[i];
        const pt = projectDisk(EMBRYO_R + h.rOff, embryoAngle + h.deltaAng, 0, cx, cy, diskR);
        ctx.fillStyle = `rgba(244, 198, 134, ${h.alpha * gapProgress})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, h.size, 0, TWO_PI);
        ctx.fill();
      }
    }

    // Central T-Tauri young star with crisp warm corona
    const starR = clamp(diskR * 0.088, 16, 30);
    const sCorona = ctx.createRadialGradient(cx, cy, starR * 0.35, cx, cy, starR * 3.4);
    sCorona.addColorStop(0, 'rgba(255, 224, 168, 0.52)');
    sCorona.addColorStop(0.38, 'rgba(232, 118, 62, 0.2)');
    sCorona.addColorStop(1, 'rgba(232, 118, 62, 0)');
    ctx.fillStyle = sCorona;
    ctx.beginPath();
    ctx.arc(cx, cy, starR * 3.4, 0, TWO_PI);
    ctx.fill();

    const sGrad = ctx.createRadialGradient(cx - starR * 0.22, cy - starR * 0.22, 2, cx, cy, starR);
    sGrad.addColorStop(0, '#fffaf0');
    sGrad.addColorStop(0.45, '#f5c074');
    sGrad.addColorStop(1, '#b84b24');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, starR, 0, TWO_PI);
    ctx.fill();

    // Growing protoplanet embryo, Hill sphere feeding zone, and impact flashes
    if (isAccretion) {
      const embPos = projectDisk(EMBRYO_R, embryoAngle, 0, cx, cy, diskR);
      const embR = clamp(diskR * (0.026 + gapProgress * 0.02), 8, 16);

      // Dashed Hill-sphere feeding zone
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 210, 152, 0.45)';
      ctx.setLineDash([3, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(embPos.x, embPos.y, embR * 2.55, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();

      // Incoming planetesimals with glowing molten entry streaks
      for (let i = 0; i < impactors.length; i++) {
        const im = impactors[i];
        im.dist -= im.speed * dt;
        if (im.dist <= 0.08) {
          if (flashes.length < 18) {
            flashes.push({
              x: embPos.x + Math.cos(im.angle) * embR * 0.65,
              y: embPos.y + Math.sin(im.angle) * embR * 0.65,
              age: 0,
              life: 0.48
            });
          }
          im.angle = Math.random() * TWO_PI;
          im.dist = 2.0 + Math.random() * 2.2;
        }
        const ix = embPos.x + Math.cos(im.angle) * (embR + im.dist * 14);
        const iy = embPos.y + Math.sin(im.angle) * (embR + im.dist * 14);
        const tx = embPos.x + Math.cos(im.angle) * (embR + (im.dist + 0.45) * 14);
        const ty = embPos.y + Math.sin(im.angle) * (embR + (im.dist + 0.45) * 14);

        ctx.strokeStyle = 'rgba(255, 192, 118, 0.5)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(ix, iy);
        ctx.stroke();

        ctx.fillStyle = '#ffe1b2';
        ctx.beginPath();
        ctx.arc(ix, iy, im.size, 0, TWO_PI);
        ctx.fill();
      }

      // Accretional thermal glow + embryo body
      const halo = ctx.createRadialGradient(embPos.x, embPos.y, embR * 0.4, embPos.x, embPos.y, embR * 2.9);
      halo.addColorStop(0, 'rgba(242, 134, 68, 0.65)');
      halo.addColorStop(1, 'rgba(242, 134, 68, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(embPos.x, embPos.y, embR * 2.9, 0, TWO_PI);
      ctx.fill();

      const eGrad = ctx.createRadialGradient(embPos.x - embR * 0.25, embPos.y - embR * 0.25, 1, embPos.x, embPos.y, embR);
      eGrad.addColorStop(0, '#fff0c4');
      eGrad.addColorStop(0.5, '#df6d34');
      eGrad.addColorStop(1, '#4f1b13');
      ctx.fillStyle = eGrad;
      ctx.beginPath();
      ctx.arc(embPos.x, embPos.y, embR, 0, TWO_PI);
      ctx.fill();

      for (let i = flashes.length - 1; i >= 0; i--) {
        const fl = flashes[i];
        fl.age += dt;
        if (fl.age >= fl.life) {
          flashes.splice(i, 1);
          continue;
        }
        const f = fl.age / fl.life;
        ctx.strokeStyle = `rgba(255, 228, 178, ${(1 - f) * 0.9})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, 2 + f * 18, 0, TWO_PI);
        ctx.stroke();
      }
    }

    // Front half of disk dust
    for (let i = 0; i < diskDust.length; i++) {
      const p = diskDust[i];
      const pt = projCache[i];
      if (pt.z >= 0) {
        ctx.fillStyle = `rgba(${p.rgb[0]}, ${p.rgb[1]}, ${p.rgb[2]}, ${Math.min(0.95, p.alpha * 1.15)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, p.size, 0, TWO_PI);
        ctx.fill();
      }
    }

    // Labels
    ctx.font = '500 12px "IBM Plex Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    const snowPt = projectDisk(SNOWLINE_R, -0.52, 0, cx, cy, diskR);
    ctx.fillStyle = '#a8d2f4';
    ctx.fillText('Water-ice snowline', snowPt.x + 8, snowPt.y);

    if (isAccretion && state.W > 540) {
      const embLabel = projectDisk(EMBRYO_R, embryoAngle, 0, cx, cy, diskR);
      ctx.fillStyle = '#ffe0b8';
      ctx.fillText('Feeding zone (Hill sphere)', embLabel.x + 22, embLabel.y - 12);
    }
  }

  function drawCallout(x1, y1, x2, y2, text, color) {
    ctx.strokeStyle = 'rgba(208, 222, 240, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - 10, y2);
    ctx.lineTo(x2 - 2, y2);
    ctx.stroke();

    ctx.fillStyle = color || '#eef3fa';
    ctx.beginPath();
    ctx.arc(x1, y1, 2.4, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = '#e4ecf7';
    ctx.fillText(text, x2 + 4, y2 + 4);
  }

  function drawMagmaOceanStage(dt) {
    const cx = state.W > 760 ? state.W * 0.44 : state.W * 0.5;
    const cy = state.H * 0.51;
    const R = clamp(Math.min(state.W * 0.25, state.H * 0.37), 88, 160);
    const coreGrowth = state.paused ? 0.72 : smoothstep(0, 5.8, state.stageTime);
    const coreR = R * (0.14 + 0.34 * coreGrowth);

    // Incandescent silicate vapor envelope
    const atmo = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.5);
    atmo.addColorStop(0, 'rgba(232, 108, 48, 0.4)');
    atmo.addColorStop(0.5, 'rgba(182, 58, 38, 0.14)');
    atmo.addColorStop(1, 'rgba(182, 58, 38, 0)');
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.5, 0, TWO_PI);
    ctx.fill();

    // Molten crimson-amber magma ocean sphere
    const magma = ctx.createRadialGradient(cx - R * 0.16, cy - R * 0.16, R * 0.08, cx, cy, R);
    magma.addColorStop(0, '#ffd480');
    magma.addColorStop(0.38, '#e0602c');
    magma.addColorStop(0.82, '#751f18');
    magma.addColorStop(1, '#261114');
    ctx.fillStyle = magma;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TWO_PI);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.99, 0, TWO_PI);
    ctx.clip();

    // Drifting dark cooling basaltic crust rafts
    for (let i = 0; i < magmaRafts.length; i++) {
      const rf = magmaRafts[i];
      rf.angle += rf.drift * dt;
      const rx = cx + Math.cos(rf.angle) * R * rf.radFrac;
      const ry = cy + Math.sin(rf.angle) * R * rf.radFrac;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rf.rot + state.totalTime * 0.05);
      ctx.fillStyle = 'rgba(34, 24, 30, 0.62)';
      ctx.strokeStyle = 'rgba(255, 168, 92, 0.4)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, R * rf.w, R * rf.h, 0, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Sinking metallic silver-blue Fe-Ni droplets with inward drag wakes
    for (let i = 0; i < feDroplets.length; i++) {
      const d = feDroplets[i];
      d.radius -= d.speed * dt;
      d.angle += 0.08 * dt;
      if (d.radius < (coreR / R) * 0.92) {
        d.radius = 0.84 + Math.random() * 0.14;
        d.angle = Math.random() * TWO_PI;
      }
      const dx = cx + Math.cos(d.angle) * R * d.radius;
      const dy = cy + Math.sin(d.angle) * R * d.radius;
      const tx = cx + Math.cos(d.angle) * R * (d.radius + 0.075);
      const ty = cy + Math.sin(d.angle) * R * (d.radius + 0.075);

      ctx.strokeStyle = 'rgba(168, 212, 246, 0.5)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(dx, dy);
      ctx.stroke();

      ctx.fillStyle = '#d4e8fa';
      ctx.beginPath();
      ctx.arc(dx, dy, d.size, 0, TWO_PI);
      ctx.fill();
    }

    // Dense growing white-gold iron core
    const coreGrad = ctx.createRadialGradient(cx - coreR * 0.2, cy - coreR * 0.2, 2, cx, cy, coreR);
    coreGrad.addColorStop(0, '#fff7dc');
    coreGrad.addColorStop(0.6, '#ebb960');
    coreGrad.addColorStop(1, '#9c5a22');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 206, 152, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TWO_PI);
    ctx.stroke();

    ctx.font = '500 12px "IBM Plex Sans", system-ui, sans-serif';
    if (state.W > 760) {
      ctx.textAlign = 'left';
      const lx = cx + R + 30;
      drawCallout(cx + R * 0.58, cy - R * 0.62, lx, cy - R * 0.52, 'Cooling basaltic rafts', '#ffd28c');
      drawCallout(cx + R * 0.72, cy - R * 0.08, lx, cy - R * 0.06, 'Sinking Fe-Ni rain', '#a8d2f4');
      drawCallout(cx + coreR * 0.68, cy + coreR * 0.35, lx, cy + R * 0.38, 'Growing Fe-Ni core', '#fff0c2');
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dce6f4';
      ctx.fillText('Sinking Fe-Ni rain feeds the dense central core', cx, cy + R + 28);
    }
  }

  function drawCutawayStage() {
    const wide = state.W > 820;
    const cx = wide ? state.W * 0.38 : state.W * 0.5;
    const cy = state.H * 0.51;
    const R = clamp(Math.min(state.W * 0.25, state.H * 0.38), 88, 166);

    // Outer rocky basaltic planet sphere with oblique directional lighting
    const surf = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.08, cx, cy, R);
    surf.addColorStop(0, '#6a7482');
    surf.addColorStop(0.55, '#303946');
    surf.addColorStop(1, '#121721');
    ctx.fillStyle = surf;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TWO_PI);
    ctx.fill();

    // Subtle shaded crustal relief bands on outer hemisphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TWO_PI);
    ctx.clip();
    for (let k = -2; k <= 2; k++) {
      ctx.strokeStyle = 'rgba(138, 164, 78, 0.09)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(cx, cy + k * R * 0.28, R * 1.15, R * 0.14, -0.18, 0, TWO_PI);
      ctx.stroke();
    }
    ctx.restore();

    // Quarter-wedge cutaway (top-right quadrant) with textbook geological layers
    const startAng = -Math.PI * 0.5;
    const endAng = 0;
    const layers = [
      { r: 1.00, c1: '#6e7884', c2: '#39414a' }, // Basaltic crust
      { r: 0.94, c1: '#95b258', c2: '#4d612a' }, // Upper mantle (olivine, pyroxene)
      { r: 0.78, c1: '#c85842', c2: '#73261d' }, // Lower mantle (bridgmanite, ferropericlase)
      { r: 0.52, c1: '#ef8836', c2: '#a84418' }, // Liquid outer Fe-Ni core
      { r: 0.26, c1: '#fff3c8', c2: '#e2b24e' }  // Solid inner Fe-Ni core
    ];

    for (let i = 0; i < layers.length; i++) {
      const ly = layers[i];
      const lr = R * ly.r;
      const g = ctx.createRadialGradient(cx, cy, lr * 0.1, cx, cy, lr);
      g.addColorStop(0, ly.c1);
      g.addColorStop(1, ly.c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, lr, startAng, endAng);
      ctx.closePath();
      ctx.fill();
    }

    // Seismic boundary dashed arcs (upper/lower mantle transition and CMB)
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(255, 244, 224, 0.42)';
    ctx.lineWidth = 1;
    for (const bFrac of [0.78, 0.52]) {
      ctx.beginPath();
      ctx.arc(cx, cy, R * bFrac, startAng, endAng);
      ctx.stroke();
    }
    ctx.restore();

    // Animated mantle convection rolls and liquid-core dynamo swirl arcs
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R * 0.93, startAng, endAng);
    ctx.closePath();
    ctx.clip();

    // Twin mantle convection loops
    for (let i = 0; i < convRolls.length; i++) {
      const roll = convRolls[i];
      const rx = cx + Math.cos(roll.ang) * R * roll.rFrac;
      const ry = cy + Math.sin(roll.ang) * R * roll.rFrac;
      const cr = R * roll.radius;
      ctx.strokeStyle = 'rgba(255, 214, 152, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(rx, ry, cr, 0, TWO_PI);
      ctx.stroke();

      for (let d = 0; d < 3; d++) {
        const a = state.totalTime * 0.85 * roll.dir + (d * TWO_PI) / 3;
        ctx.fillStyle = 'rgba(255, 232, 184, 0.82)';
        ctx.beginPath();
        ctx.arc(rx + Math.cos(a) * cr, ry + Math.sin(a) * cr, 2.2, 0, TWO_PI);
        ctx.fill();
      }
    }

    // Liquid outer core dynamo flow arcs
    for (let i = 0; i < dynamoArcs.length; i++) {
      const da = dynamoArcs[i];
      const a0 = -Math.PI * 0.46 + 0.08 * Math.sin(state.totalTime * da.speed + da.phase);
      const span = 0.24;
      ctx.strokeStyle = 'rgba(255, 240, 194, 0.48)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, R * da.rFrac, a0, a0 + span);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp cutaway edge highlight
    ctx.strokeStyle = 'rgba(232, 240, 250, 0.65)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - R);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + R, cy);
    ctx.stroke();

    // Strictly monotonic non-crossing callouts on wide viewports
    ctx.font = '500 12px "IBM Plex Sans", system-ui, sans-serif';
    if (wide) {
      ctx.textAlign = 'left';
      const tx = cx + R + 36;
      const anchors = [
        { ang: -1.25, rFrac: 0.97, ly: cy - R * 0.88, label: 'Basaltic crust', dot: '#a8b6c8' },
        { ang: -0.78, rFrac: 0.86, ly: cy - R * 0.56, label: 'Upper mantle (olivine, pyroxene)', dot: '#a6c866' },
        { ang: -0.46, rFrac: 0.66, ly: cy - R * 0.24, label: 'Lower mantle (bridgmanite)', dot: '#e06a52' },
        { ang: -0.30, rFrac: 0.40, ly: cy + R * 0.08, label: 'Liquid outer Fe-Ni core (dynamo)', dot: '#f5a04a' },
        { ang: -0.12, rFrac: 0.14, ly: cy + R * 0.36, label: 'Solid inner Fe-Ni core', dot: '#fff3c8' }
      ];
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        drawCallout(
          cx + Math.cos(a.ang) * R * a.rFrac,
          cy + Math.sin(a.ang) * R * a.rFrac,
          tx,
          a.ly,
          a.label,
          a.dot
        );
      }
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dce6f4';
      ctx.fillText('Cutaway: inner core, outer core, lower/upper mantle, crust', cx, cy + R + 28);
    }
  }

  function renderFrame(dt) {
    drawSky();
    if (state.stage === 0) drawDiskStage(dt, false);
    else if (state.stage === 1) drawDiskStage(dt, true);
    else if (state.stage === 2) drawMagmaOceanStage(dt);
    else drawCutawayStage();
  }

  function cancelLoop() {
    if (state.animId !== null) {
      cancelAnimationFrame(state.animId);
      state.animId = null;
    }
  }

  function tick(now) {
    state.animId = null;
    if (state.paused || !state.visible || state.pageHidden) return;
    const dt = Math.min((now - state.lastMs) / 1000, 0.05);
    state.lastMs = now;
    state.totalTime += dt;
    state.stageTime += dt;

    if (state.autoCycle && state.stageTime >= STAGE_DURATION) {
      setStage((state.stage + 1) % 4, false);
    }

    renderFrame(dt);
    state.animId = requestAnimationFrame(tick);
  }

  function syncLoop() {
    if (!state.paused && state.visible && !state.pageHidden) {
      if (state.animId === null) {
        state.lastMs = performance.now();
        state.animId = requestAnimationFrame(tick);
      }
    } else {
      cancelLoop();
    }
  }

  function redrawNow() {
    cancelLoop();
    renderFrame(0);
    syncLoop();
  }

  stageButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-evo-stage'));
      if (Number.isInteger(idx)) {
        setStage(idx, true);
        redrawNow();
      }
    });
  });

  if (playBtn) {
    syncPlayBtn();
    playBtn.addEventListener('click', () => {
      state.paused = !state.paused;
      syncPlayBtn();
      syncLoop();
    });
  }

  if (autoBtn) {
    syncAutoBtn();
    autoBtn.addEventListener('click', () => {
      state.autoCycle = !state.autoCycle;
      syncAutoBtn();
    });
  }

  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entries) => {
      state.visible = entries[0].isIntersecting;
      syncLoop();
    }, { threshold: 0.04 });
    obs.observe(canvas);
  }

  document.addEventListener('visibilitychange', () => {
    state.pageHidden = document.hidden;
    syncLoop();
  });

  if ('ResizeObserver' in window && wrap) {
    const ro = new ResizeObserver(() => {
      resize();
      redrawNow();
    });
    ro.observe(wrap);
  }

  window.addEventListener('resize', () => {
    resize();
    redrawNow();
  });

  initPools();
  resize();
  setStage(0, false);
  renderFrame(0);
  syncLoop();
})();
