/* ==========================================================================
   Asmit Gupta: Planet Formation and Interior Evolution Simulation
   Interactive 4-stage Canvas 2D visualizer for code.html:
     Stage 0: Pebble drift in a Keplerian protoplanetary disk
     Stage 1: Runaway accretion, impact flashes, and gap carving
     Stage 2: Magma ocean and iron-core differentiation (sinking Fe droplets)
     Stage 3: Dissected rocky planet cutaway (core, mantle layers, crust, convection)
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
  const STAGE_DURATION = 7.5; // seconds per stage in auto-cycle mode

  const STAGE_TEXT = [
    'Stage 1 (Disk pebbles): Micron dust grows into pebbles and drifts inward along pressure gradients inside a tilted Keplerian disk.',
    'Stage 2 (Accretion and gap): A growing embryo captures passing pebbles and planetesimals, heating up from impacts while carving an annular gap in the disk.',
    'Stage 3 (Differentiation): Intense accretional heat melts the young silicate mantle into a magma ocean while dense iron-nickel droplets sink toward the center.',
    'Stage 4 (Cutaway interior): Cooling leaves a layered rocky planet with a solid inner core, molten outer core, lower silicate mantle, upper mantle, and thin basaltic crust.'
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

  let diskDust = [];
  let spiralDust = [];
  let impactors = [];
  let flashes = [];
  let feDroplets = [];
  let convCells = [];
  let bgStars = [];

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function initPools() {
    bgStars = [];
    for (let i = 0; i < 120; i++) {
      bgStars.push({
        u: Math.random(),
        v: Math.random(),
        r: Math.random() > 0.9 ? 1.3 : 0.45 + Math.random() * 0.65,
        a: 0.14 + Math.random() * 0.34
      });
    }

    buildDiskDust();

    spiralDust = [];
    for (let i = 0; i < 2; i++) {
      spiralDust.push({ arm: i === 0 ? 1 : -1 });
    }

    impactors = [];
    for (let i = 0; i < 16; i++) {
      impactors.push({
        angle: Math.random() * TWO_PI,
        dist: 1.4 + Math.random() * 2.2,
        speed: 0.45 + Math.random() * 0.55,
        size: 1.6 + Math.random() * 1.8
      });
    }

    flashes = [];

    feDroplets = [];
    for (let i = 0; i < 52; i++) {
      feDroplets.push({
        angle: Math.random() * TWO_PI,
        radius: 0.36 + Math.random() * 0.58,
        speed: 0.18 + Math.random() * 0.24,
        size: 1.8 + Math.random() * 2.6
      });
    }

    convCells = [];
    for (let i = 0; i < 6; i++) {
      convCells.push({
        angle: (i / 6) * Math.PI * 0.48 + 0.06,
        phase: Math.random() * TWO_PI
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

  function buildDiskDust() {
    diskDust = [];
    const palette = [
      [201, 162, 107],
      [115, 182, 156],
      [122, 176, 201],
      [182, 198, 192]
    ];
    for (let i = 0; i < 680; i++) {
      const rNorm = 0.16 + Math.pow(Math.random(), 0.95) * 0.82;
      const col = palette[Math.floor(Math.random() * palette.length)];
      diskDust.push({
        rNorm: rNorm,
        theta: Math.random() * TWO_PI,
        z: (Math.random() - 0.5) * 0.04,
        omega: Math.pow(0.55 / Math.max(0.18, rNorm), 1.5) * 0.42,
        drift: 0.006 + Math.random() * 0.012,
        size: Math.random() < 0.82 ? 0.8 + Math.random() * 1.1 : 1.7 + Math.random() * 1.1,
        alpha: 0.18 + Math.random() * 0.52,
        rgb: col
      });
    }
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
      16,
      state.W * 0.5,
      state.H * 0.5,
      Math.hypot(state.W, state.H) * 0.65
    );
    bg.addColorStop(0, '#182522');
    bg.addColorStop(0.55, '#101816');
    bg.addColorStop(1, '#0b100f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, state.W, state.H);

    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      ctx.fillStyle = `rgba(222, 236, 230, ${s.a})`;
      ctx.beginPath();
      ctx.arc(s.u * state.W, s.v * state.H, s.r, 0, TWO_PI);
      ctx.fill();
    }
  }

  function projectDisk(rNorm, theta, zNorm, cx, cy, diskR) {
    const inc = 64 * (Math.PI / 180);
    const pa = -11 * (Math.PI / 180);
    const x0 = rNorm * diskR * Math.cos(theta);
    const y0 = rNorm * diskR * Math.sin(theta);
    const z0 = zNorm * diskR;

    const y1 = y0 * Math.cos(inc) - z0 * Math.sin(inc);
    const z1 = y0 * Math.sin(inc) + z0 * Math.cos(inc);
    return {
      x: cx + (x0 * Math.cos(pa) - y1 * Math.sin(pa)),
      y: cy + (x0 * Math.sin(pa) + y1 * Math.cos(pa)),
      z: z1
    };
  }

  function drawDiskStage(dt, isAccretion) {
    const cx = state.W * 0.5;
    const cy = state.H * 0.52;
    const diskR = clamp(Math.min(state.W * 0.44, state.H * 0.82), 140, 440);
    const embryoOrbit = 0.56;
    const gapProgress = isAccretion ? clamp(0.28 + state.stageTime * 0.14, 0.28, 1) : 0.0;
    const gapHalf = 0.11 * gapProgress;

    // Soft disk gas continuum
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-11 * (Math.PI / 180));
    ctx.scale(1, Math.cos(64 * (Math.PI / 180)));

    const grad = ctx.createRadialGradient(0, 0, diskR * 0.09, 0, 0, diskR);
    grad.addColorStop(0, 'rgba(220, 184, 132, 0.34)');
    grad.addColorStop(0.32, 'rgba(201, 162, 107, 0.16)');
    grad.addColorStop(0.68, 'rgba(115, 182, 156, 0.08)');
    grad.addColorStop(1, 'rgba(13, 19, 18, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, diskR, 0, TWO_PI);
    ctx.fill();

    // Subtle snowline reference ring
    ctx.strokeStyle = 'rgba(122, 176, 201, 0.22)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, diskR * 0.68, 0, TWO_PI);
    ctx.stroke();
    ctx.setLineDash([]);

    // Carve dark annular gap during accretion stage
    if (isAccretion && gapHalf > 0.01) {
      ctx.strokeStyle = `rgba(11, 16, 15, ${0.65 * gapProgress})`;
      ctx.lineWidth = diskR * gapHalf * 1.9;
      ctx.beginPath();
      ctx.arc(0, 0, diskR * embryoOrbit, 0, TWO_PI);
      ctx.stroke();

      // Lindblad spiral wakes launched by protoplanet
      const embryoAngle = state.totalTime * 0.42;
      ctx.strokeStyle = `rgba(220, 184, 132, ${0.26 * gapProgress})`;
      ctx.lineWidth = 1.4;
      for (let s = 0; s < spiralDust.length; s++) {
        const arm = spiralDust[s].arm;
        ctx.beginPath();
        let started = false;
        for (let k = 0; k <= 34; k++) {
          const f = k / 34;
          const rr = embryoOrbit + arm * f * 0.34;
          if (rr < 0.18 || rr > 0.98) continue;
          const ang = embryoAngle + arm * Math.pow(f, 1.15) * 2.1;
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

    // Update and draw back half of disk pebbles
    const projCache = new Array(diskDust.length);
    for (let i = 0; i < diskDust.length; i++) {
      const p = diskDust[i];
      p.theta = (p.theta + p.omega * dt) % TWO_PI;
      if (!isAccretion) {
        p.rNorm -= p.drift * dt;
        if (p.rNorm < 0.16) p.rNorm = 0.96;
      } else {
        const dr = p.rNorm - embryoOrbit;
        if (Math.abs(dr) < gapHalf) {
          p.rNorm = dr < 0 ? embryoOrbit - gapHalf - 0.01 : embryoOrbit + gapHalf + 0.01;
        }
      }
      const pt = projectDisk(p.rNorm, p.theta, p.z, cx, cy, diskR);
      projCache[i] = pt;
      if (pt.z < 0) {
        ctx.fillStyle = `rgba(${p.rgb[0]}, ${p.rgb[1]}, ${p.rgb[2]}, ${p.alpha * 0.58})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, p.size * 0.85, 0, TWO_PI);
        ctx.fill();
      }
    }

    // Central young star
    const starR = clamp(diskR * 0.085, 16, 30);
    const sCorona = ctx.createRadialGradient(cx, cy, starR * 0.3, cx, cy, starR * 3.1);
    sCorona.addColorStop(0, 'rgba(232, 200, 146, 0.45)');
    sCorona.addColorStop(0.45, 'rgba(201, 162, 107, 0.14)');
    sCorona.addColorStop(1, 'rgba(201, 162, 107, 0)');
    ctx.fillStyle = sCorona;
    ctx.beginPath();
    ctx.arc(cx, cy, starR * 3.1, 0, TWO_PI);
    ctx.fill();

    const sGrad = ctx.createRadialGradient(cx - starR * 0.2, cy - starR * 0.2, 2, cx, cy, starR);
    sGrad.addColorStop(0, '#fff7e4');
    sGrad.addColorStop(0.45, '#d8b076');
    sGrad.addColorStop(1, '#7a5228');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, starR, 0, TWO_PI);
    ctx.fill();

    // Growing protoplanet embryo in Stage 2
    if (isAccretion) {
      const embAng = state.totalTime * 0.42;
      const embPos = projectDisk(embryoOrbit, embAng, 0, cx, cy, diskR);
      const embR = clamp(diskR * (0.025 + gapProgress * 0.02), 7, 15);

      // Incoming planetesimals and impact flashes (bounded pool)
      for (let i = 0; i < impactors.length; i++) {
        const im = impactors[i];
        im.dist -= im.speed * dt;
        if (im.dist <= 0.12) {
          if (flashes.length < 18) {
            flashes.push({
              x: embPos.x + Math.cos(im.angle) * embR * 0.7,
              y: embPos.y + Math.sin(im.angle) * embR * 0.7,
              age: 0,
              life: 0.48
            });
          }
          im.angle = Math.random() * TWO_PI;
          im.dist = 1.9 + Math.random() * 2.1;
        }
        const ix = embPos.x + Math.cos(im.angle) * (embR + im.dist * 14);
        const iy = embPos.y + Math.sin(im.angle) * (embR + im.dist * 14);
        ctx.fillStyle = 'rgba(220, 184, 132, 0.75)';
        ctx.beginPath();
        ctx.arc(ix, iy, im.size, 0, TWO_PI);
        ctx.fill();
      }

      // Accretional heat halo
      const halo = ctx.createRadialGradient(embPos.x, embPos.y, embR * 0.4, embPos.x, embPos.y, embR * 2.8);
      halo.addColorStop(0, 'rgba(232, 168, 102, 0.55)');
      halo.addColorStop(1, 'rgba(232, 168, 102, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(embPos.x, embPos.y, embR * 2.8, 0, TWO_PI);
      ctx.fill();

      const eGrad = ctx.createRadialGradient(embPos.x - embR * 0.3, embPos.y - embR * 0.25, 1, embPos.x, embPos.y, embR);
      eGrad.addColorStop(0, '#ffe4b8');
      eGrad.addColorStop(0.55, '#c9884f');
      eGrad.addColorStop(1, '#58321b');
      ctx.fillStyle = eGrad;
      ctx.beginPath();
      ctx.arc(embPos.x, embPos.y, embR, 0, TWO_PI);
      ctx.fill();

      // Impact ring flashes
      for (let i = flashes.length - 1; i >= 0; i--) {
        const fl = flashes[i];
        fl.age += dt;
        if (fl.age >= fl.life) {
          flashes.splice(i, 1);
          continue;
        }
        const f = fl.age / fl.life;
        ctx.strokeStyle = `rgba(255, 224, 164, ${(1 - f) * 0.85})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, 2 + f * 16, 0, TWO_PI);
        ctx.stroke();
      }
    }

    // Front half of disk pebbles
    for (let i = 0; i < diskDust.length; i++) {
      const p = diskDust[i];
      const pt = projCache[i];
      if (pt.z >= 0) {
        ctx.fillStyle = `rgba(${p.rgb[0]}, ${p.rgb[1]}, ${p.rgb[2]}, ${Math.min(0.92, p.alpha * 1.15)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, p.size, 0, TWO_PI);
        ctx.fill();
      }
    }

    // Minimal canvas labels
    ctx.font = '500 12px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillStyle = '#bed0ca';
    ctx.textAlign = 'left';
    const snowPt = projectDisk(0.68, -0.55, 0, cx, cy, diskR);
    ctx.fillText('Water ice snowline', snowPt.x + 8, snowPt.y);
    if (isAccretion) {
      const embLabelPt = projectDisk(embryoOrbit, state.totalTime * 0.42, 0, cx, cy, diskR);
      ctx.fillText('Growing protoplanet', embLabelPt.x + 16, embLabelPt.y - 10);
    }
  }

  function drawMagmaOceanStage(dt) {
    const cx = state.W * 0.5;
    const cy = state.H * 0.51;
    const R = clamp(Math.min(state.W * 0.25, state.H * 0.36), 88, 158);
    const coreGrowth = state.paused ? 0.72 : smoothstep(0, 5.5, state.stageTime);
    const coreR = R * (0.14 + 0.34 * coreGrowth);

    // Thermal atmosphere / silicate vapor halo
    const atmo = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.45);
    atmo.addColorStop(0, 'rgba(218, 148, 86, 0.34)');
    atmo.addColorStop(1, 'rgba(218, 148, 86, 0)');
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.45, 0, TWO_PI);
    ctx.fill();

    // Molten silicate magma ocean shell
    const magma = ctx.createRadialGradient(cx - R * 0.16, cy - R * 0.18, R * 0.08, cx, cy, R);
    magma.addColorStop(0, '#ffd08e');
    magma.addColorStop(0.42, '#c86b3a');
    magma.addColorStop(0.84, '#6d2c1b');
    magma.addColorStop(1, '#2b1815');
    ctx.fillStyle = magma;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TWO_PI);
    ctx.fill();

    // Animated cooling crust cracks
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.99, 0, TWO_PI);
    ctx.clip();

    // Sinking metallic Fe-Ni droplets migrating radially to center
    for (let i = 0; i < feDroplets.length; i++) {
      const d = feDroplets[i];
      d.radius -= d.speed * dt;
      d.angle += 0.09 * dt;
      if (d.radius < (coreR / R) * 0.92) {
        d.radius = 0.82 + Math.random() * 0.14;
        d.angle = Math.random() * TWO_PI;
      }
      const dx = cx + Math.cos(d.angle) * R * d.radius;
      const dy = cy + Math.sin(d.angle) * R * d.radius;
      const tailX = cx + Math.cos(d.angle) * R * (d.radius + 0.06);
      const tailY = cy + Math.sin(d.angle) * R * (d.radius + 0.06);

      ctx.strokeStyle = 'rgba(232, 238, 236, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(dx, dy);
      ctx.stroke();

      ctx.fillStyle = '#d6dce2';
      ctx.beginPath();
      ctx.arc(dx, dy, d.size, 0, TWO_PI);
      ctx.fill();
    }

    // Growing metallic core
    const coreGrad = ctx.createRadialGradient(cx - coreR * 0.2, cy - coreR * 0.2, 2, cx, cy, coreR);
    coreGrad.addColorStop(0, '#fff2cf');
    coreGrad.addColorStop(0.65, '#c9a26b');
    coreGrad.addColorStop(1, '#7a5a32');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(232, 210, 174, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TWO_PI);
    ctx.stroke();

    // Clean labels
    ctx.font = '500 12px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillStyle = '#e8eeec';
    ctx.textAlign = 'left';
    const labelX = cx + R + 22;
    if (state.W > 560) {
      drawCallout(cx + coreR * 0.72, cy, labelX, cy - 26, 'Growing Fe-Ni core');
      drawCallout(cx + R * 0.62, cy + R * 0.46, labelX, cy + 36, 'Molten silicate magma ocean');
    } else {
      ctx.textAlign = 'center';
      ctx.fillText('Sinking Fe-Ni droplets feed the growing core', cx, cy + R + 28);
    }
  }

  function drawCallout(x1, y1, x2, y2, text) {
    ctx.strokeStyle = 'rgba(190, 208, 202, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - 8, y2);
    ctx.lineTo(x2 - 2, y2);
    ctx.stroke();

    ctx.fillStyle = '#e8eeec';
    ctx.beginPath();
    ctx.arc(x1, y1, 2.2, 0, TWO_PI);
    ctx.fill();

    ctx.fillText(text, x2 + 4, y2 + 4);
  }

  function drawCutawayStage() {
    const wide = state.W > 820;
    const cx = wide ? state.W * 0.38 : state.W * 0.5;
    const cy = state.H * 0.51;
    const R = clamp(Math.min(state.W * 0.25, state.H * 0.37), 88, 162);

    // Outer rocky basaltic crust sphere
    const surfaceGrad = ctx.createRadialGradient(cx - R * 0.28, cy - R * 0.28, R * 0.08, cx, cy, R);
    surfaceGrad.addColorStop(0, '#5a6e69');
    surfaceGrad.addColorStop(0.55, '#2b3936');
    surfaceGrad.addColorStop(1, '#121917');
    ctx.fillStyle = surfaceGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TWO_PI);
    ctx.fill();

    // Subtle shaded planetary banding outside cutaway
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TWO_PI);
    ctx.clip();
    for (let k = -2; k <= 2; k++) {
      ctx.strokeStyle = 'rgba(201, 162, 107, 0.08)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(cx, cy + k * R * 0.28, R * 1.1, R * 0.16, -0.18, 0, TWO_PI);
      ctx.stroke();
    }
    ctx.restore();

    // Quarter-wedge cutaway (top-right quadrant) revealing layered interior
    const startAng = -Math.PI * 0.5;
    const endAng = 0;

    const layers = [
      { r: 1.0,  c1: '#6c7c77', c2: '#3f4c48', name: 'Basaltic crust' },
      { r: 0.94, c1: '#73b69c', c2: '#3d6f5f', name: 'Upper mantle (olivine, pyroxene)' },
      { r: 0.78, c1: '#538a7c', c2: '#2d524c', name: 'Lower mantle (bridgmanite)' },
      { r: 0.52, c1: '#d9a45f', c2: '#9a6830', name: 'Liquid outer Fe-Ni core' },
      { r: 0.26, c1: '#fff1cc', c2: '#e2be82', name: 'Solid inner Fe-Ni core' }
    ];

    for (let i = 0; i < layers.length; i++) {
      const ly = layers[i];
      const lr = R * ly.r;
      const g = ctx.createRadialGradient(cx, cy, lr * 0.12, cx, cy, lr);
      g.addColorStop(0, ly.c1);
      g.addColorStop(1, ly.c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, lr, startAng, endAng);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(13, 19, 18, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Gentle animated mantle convection plumes inside the cutaway wedge
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R * 0.92, startAng, endAng);
    ctx.closePath();
    ctx.clip();

    for (let i = 0; i < convCells.length; i++) {
      const cell = convCells[i];
      const flow = (state.totalTime * 0.42 + cell.phase) % TWO_PI;
      const ang = -cell.angle;
      const rLoop = R * (0.64 + 0.14 * Math.sin(flow));
      const px = cx + Math.cos(ang) * rLoop;
      const py = cy + Math.sin(ang) * rLoop;
      const alpha = 0.2 + 0.22 * (0.5 + 0.5 * Math.cos(flow));
      ctx.fillStyle = `rgba(220, 184, 132, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    // Subtle crisp bevel rim along cutaway edges
    ctx.strokeStyle = 'rgba(232, 238, 236, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx, cy - R);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + R, cy);
    ctx.stroke();

    // Clean callout labels on wide screens
    ctx.font = '500 12px "IBM Plex Sans", system-ui, sans-serif';
    if (wide) {
      ctx.textAlign = 'left';
      const tx = cx + R + 36;
      const anchors = [
        { ang: -1.25, rFrac: 0.97, ly: cy - R * 0.88, label: 'Basaltic crust' },
        { ang: -0.78, rFrac: 0.86, ly: cy - R * 0.56, label: 'Upper mantle (olivine, pyroxene)' },
        { ang: -0.46, rFrac: 0.66, ly: cy - R * 0.24, label: 'Lower mantle (bridgmanite)' },
        { ang: -0.30, rFrac: 0.40, ly: cy + R * 0.08, label: 'Liquid outer Fe-Ni core' },
        { ang: -0.12, rFrac: 0.14, ly: cy + R * 0.36, label: 'Solid inner Fe-Ni core' }
      ];
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        drawCallout(
          cx + Math.cos(a.ang) * R * a.rFrac,
          cy + Math.sin(a.ang) * R * a.rFrac,
          tx,
          a.ly,
          a.label
        );
      }
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#bed0ca';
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
