/* ==========================================================================
   Asmit Gupta — Star-Planet Magnetic Interaction Simulation
   Physics-inspired Canvas 2D engine for the GJ 486 / GJ 486b system:
   - Rotating M-dwarf host star with limb darkening, starspots, and coronal loops
   - Tilted stellar dipole magnetosphere and Parker spiral stellar wind
   - Switchable regimes: Sub-Alfvénic (twin Alfvén wings + stellar auroral footprints)
     and Super-Alfvénic (standoff bow shock + deflected sheath + ion magnetotail)
   - Tidally locked rocky super-Earth with thermal substellar hotspot
   - Full-viewport Keplerian dust remnant ring and background starfield
   ========================================================================== */

(function () {
  'use strict';

  const canvas = document.getElementById('field');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const heroSection = canvas.parentElement;
  const heroTop = document.getElementById('heroTop');
  const heroBottom = document.getElementById('heroBottom');
  const scaleRuler = document.getElementById('scaleRuler');
  const scaleCaption = document.getElementById('scaleCaption');
  const regimeBtn = document.getElementById('regimeBtn');
  const pauseBtn = document.getElementById('pauseBtn');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GJ486B_SEMI_MAJOR_AU = 0.01734;
  const SCALE_BAR_AU = 0.01;
  const TWO_PI = Math.PI * 2;

  const state = {
    regime: 'sub', // 'sub' (Alfvén wings) or 'super' (bow shock + magnetotail)
    paused: prefersReducedMotion,
    visible: true,
    pageHidden: document.hidden,
    W: 0,
    H: 0,
    dpr: 1,
    lastBuildW: 0,
    lastBuildH: 0,
    time: 0,
    lastFrameMs: performance.now(),
    animId: null,
    inc: 62 * (Math.PI / 180),
    pa: -16 * (Math.PI / 180),
    targetTiltX: 0,
    targetTiltY: 0,
    tiltX: 0,
    tiltY: 0,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragBaseX: 0,
    dragBaseY: 0
  };

  const star = { x: 0, y: 0, r: 34, outerDiskR: 600 };
  const planet = { a: 220, e: 0.04, theta: 0.42, omega: 0.24, size: 9, x: 0, y: 0, z: 0, rInst: 220 };
  const companion = { a: 370, e: 0.03, theta: 2.55, omega: 0.095, size: 4.5, x: 0, y: 0, z: 0 };

  let bgCanvas = null;
  let starSprite = null;
  let windParticles = [];
  let diskParticles = [];
  let wingPackets = [];
  let tailParticles = [];
  let flareArcs = [];

  const STAR_PALETTE = [
    '212, 234, 228',
    '238, 244, 242',
    '232, 222, 198',
    '214, 182, 134'
  ];

  const DUST_PALETTE = [
    [201, 162, 107],
    [176, 192, 182],
    [115, 182, 156],
    [122, 176, 201]
  ];

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function initDynamicPopulations() {
    windParticles = [];
    const windCount = Math.round(clamp((state.W * state.H) / 9500, 65, 165));
    for (let i = 0; i < windCount; i++) {
      windParticles.push({
        angle: Math.random() * TWO_PI,
        dist: 0.08 + Math.random() * 0.92,
        speed: 0.14 + Math.random() * 0.16,
        length: 0.028 + Math.random() * 0.032,
        alpha: 0.1 + Math.random() * 0.24
      });
    }

    wingPackets = [];
    for (let i = 0; i < 34; i++) {
      wingPackets.push({
        s: Math.random(),
        speed: 0.36 + Math.random() * 0.5,
        wing: i % 2 === 0 ? 1 : -1,
        spread: (Math.random() - 0.5) * 0.9,
        size: 1.0 + Math.random() * 1.4,
        alpha: 0.38 + Math.random() * 0.45
      });
    }

    tailParticles = [];
    for (let i = 0; i < 64; i++) {
      tailParticles.push({
        s: Math.random(),
        speed: 0.28 + Math.random() * 0.48,
        offset: (Math.random() - 0.5) * 2.0,
        size: 0.9 + Math.random() * 1.7,
        alpha: 0.2 + Math.random() * 0.5
      });
    }

    flareArcs = [];
    for (let i = 0; i < 6; i++) {
      flareArcs.push({
        baseAngle: (i / 6) * TWO_PI + Math.random() * 0.35,
        span: 0.24 + Math.random() * 0.2,
        reach: 1.42 + Math.random() * 0.58,
        phase: Math.random() * TWO_PI,
        speed: 0.45 + Math.random() * 0.55
      });
    }
  }

  function buildDiskParticles() {
    const count = Math.round(clamp((state.W * state.H) / 2800, 260, 720));
    diskParticles = [];
    const minR = Math.max(star.r * 1.8, 38);
    const maxR = star.outerDiskR;
    const gapCenter = planet.a;
    const gapHalf = clamp(planet.a * 0.13, 14, 34);

    for (let i = 0; i < count; i++) {
      let r = minR + (maxR - minR) * Math.pow(Math.random(), 1.15);
      const dist = r - gapCenter;
      if (Math.abs(dist) < gapHalf && Math.random() > 0.06) {
        r = dist < 0
          ? gapCenter - gapHalf - Math.random() * gapHalf * 0.9
          : gapCenter + gapHalf + Math.random() * gapHalf;
      }

      const frac = clamp(r / maxR, 0, 1);
      const rgb = DUST_PALETTE[Math.floor(Math.random() * DUST_PALETTE.length)];
      diskParticles.push({
        r: r,
        theta: Math.random() * TWO_PI,
        z: (Math.random() - 0.5) * maxR * 0.036 * (0.3 + frac),
        size: Math.random() < 0.84 ? 0.7 + Math.random() * 1.0 : 1.55 + Math.random() * 0.9,
        alpha: (0.14 + Math.random() * 0.38) * (1 - Math.pow(frac, 2.1) * 0.68),
        rgb: rgb,
        omega: Math.pow(planet.a / r, 1.5) * 0.24,
        projX: 0,
        projY: 0,
        projZ: 0
      });
    }
  }

  function buildBackgroundCache() {
    bgCanvas = document.createElement('canvas');
    bgCanvas.width = Math.max(1, Math.round(state.W * state.dpr));
    bgCanvas.height = Math.max(1, Math.round(state.H * state.dpr));
    const bctx = bgCanvas.getContext('2d');
    if (!bctx) return;

    bctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    const skyGrad = bctx.createRadialGradient(
      star.x,
      star.y,
      star.r * 0.6,
      star.x,
      star.y,
      Math.hypot(state.W, state.H) * 0.75
    );
    skyGrad.addColorStop(0, '#182624');
    skyGrad.addColorStop(0.32, '#111a19');
    skyGrad.addColorStop(0.7, '#0d1312');
    skyGrad.addColorStop(1, '#090e0d');
    bctx.fillStyle = skyGrad;
    bctx.fillRect(0, 0, state.W, state.H);

    // Subtle oblique galactic dust lane gradient
    bctx.save();
    bctx.translate(state.W * 0.55, state.H * 0.45);
    bctx.rotate(-0.42);
    const bandH = Math.max(140, state.H * 0.32);
    const band = bctx.createLinearGradient(0, -bandH, 0, bandH);
    band.addColorStop(0, 'rgba(115, 182, 156, 0)');
    band.addColorStop(0.5, 'rgba(115, 168, 158, 0.055)');
    band.addColorStop(1, 'rgba(115, 182, 156, 0)');
    bctx.fillStyle = band;
    bctx.fillRect(-state.W, -bandH, state.W * 2, bandH * 2);
    bctx.restore();

    // Background multi-magnitude starfield
    const count = Math.round(clamp((state.W * state.H) / 5600, 130, 340));
    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      const r = roll > 0.94 ? 1.3 + Math.random() * 0.55 : 0.4 + Math.random() * 0.72;
      const alpha = roll > 0.94 ? 0.5 + Math.random() * 0.35 : 0.14 + Math.random() * 0.3;
      const col = STAR_PALETTE[Math.floor(Math.random() * STAR_PALETTE.length)];
      bctx.fillStyle = `rgba(${col}, ${alpha})`;
      bctx.beginPath();
      bctx.arc(Math.random() * state.W, Math.random() * state.H, r, 0, TWO_PI);
      bctx.fill();
    }
  }

  function buildStarSprite() {
    const pad = Math.ceil(star.r * 1.1);
    const radius = Math.max(12, Math.round(star.r));
    const dim = (radius + pad) * 2;

    starSprite = document.createElement('canvas');
    starSprite.width = Math.round(dim * state.dpr);
    starSprite.height = Math.round(dim * state.dpr);
    const sctx = starSprite.getContext('2d');
    if (!sctx) return;

    sctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    const cx = radius + pad;
    const cy = radius + pad;

    // Quadratic limb-darkened M-dwarf photosphere
    const photo = sctx.createRadialGradient(cx - radius * 0.2, cy - radius * 0.2, radius * 0.05, cx, cy, radius);
    photo.addColorStop(0, '#fff7e4');
    photo.addColorStop(0.3, '#e6c893');
    photo.addColorStop(0.64, '#be8e54');
    photo.addColorStop(0.89, '#7f542a');
    photo.addColorStop(1, '#4c2f15');

    sctx.save();
    sctx.beginPath();
    sctx.arc(cx, cy, radius, 0, TWO_PI);
    sctx.clip();

    sctx.fillStyle = photo;
    sctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    // Subtle convective mottling / granulation cells
    const cellCount = Math.round(clamp(radius * 1.6, 26, 75));
    for (let i = 0; i < cellCount; i++) {
      const ang = Math.random() * TWO_PI;
      const dist = Math.sqrt(Math.random()) * radius * 0.92;
      const gx = cx + Math.cos(ang) * dist;
      const gy = cy + Math.sin(ang) * dist;
      const gr = radius * (0.06 + Math.random() * 0.12);
      const bright = Math.random() > 0.45;
      const g = sctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, bright ? 'rgba(255, 224, 180, 0.14)' : 'rgba(92, 26, 12, 0.2)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sctx.fillStyle = g;
      sctx.beginPath();
      sctx.arc(gx, gy, gr, 0, TWO_PI);
      sctx.fill();
    }

    sctx.restore();

    // Thin chromospheric limb rim
    sctx.strokeStyle = 'rgba(255, 210, 155, 0.35)';
    sctx.lineWidth = 1.2;
    sctx.beginPath();
    sctx.arc(cx, cy, radius - 0.6, 0, TWO_PI);
    sctx.stroke();

    starSprite.logicalSize = dim;
    starSprite.logicalRadius = radius;
  }

  function updateGeometry() {
    const isLandscape = state.W >= 820 && state.W >= state.H * 0.95;
    const minDim = Math.min(state.W, state.H);

    if (isLandscape) {
      state.inc = 62 * (Math.PI / 180);
      state.pa = -16 * (Math.PI / 180);
      star.x = state.W * 0.65;
      star.y = state.H * 0.49;
      star.r = clamp(minDim * 0.05, 28, 54);
      planet.a = clamp(minDim * 0.275, 130, 330);
      planet.size = clamp(minDim * 0.0115, 6.5, 11.5);
      companion.a = planet.a * 1.62;
      companion.size = clamp(planet.size * 0.48, 3.5, 5.8);
      star.outerDiskR = clamp(Math.max(state.W * 0.54, state.H * 0.78), 360, 1120);
    } else {
      state.inc = 58 * (Math.PI / 180);
      state.pa = -11 * (Math.PI / 180);
      const heroRect = heroSection ? heroSection.getBoundingClientRect() : { top: 0 };
      const topBottom = heroTop ? heroTop.getBoundingClientRect().bottom - heroRect.top : state.H * 0.24;
      const bottomTop = heroBottom ? heroBottom.getBoundingClientRect().top - heroRect.top : state.H * 0.68;
      const openBandH = Math.max(150, bottomTop - topBottom);

      star.x = state.W * 0.5;
      star.y = clamp((topBottom + bottomTop) * 0.5, state.H * 0.34, state.H * 0.54);
      star.r = clamp(minDim * 0.058, 19, 34);
      planet.a = clamp(Math.min(state.W * 0.28, openBandH * 0.36), 72, 175);
      planet.size = clamp(planet.a * 0.068, 5, 9);
      companion.a = planet.a * 1.56;
      companion.size = clamp(planet.size * 0.48, 3, 5);
      star.outerDiskR = clamp(Math.max(state.W * 0.78, openBandH * 1.05), 260, 620);
    }

    if (scaleRuler && scaleCaption) {
      const barPx = clamp(Math.round(planet.a * (SCALE_BAR_AU / GJ486B_SEMI_MAJOR_AU)), 44, 196);
      const displayAu = barPx === 44 || barPx === 196
        ? ((barPx / planet.a) * GJ486B_SEMI_MAJOR_AU).toFixed(3)
        : '0.01';
      scaleRuler.style.width = `${barPx}px`;
      scaleCaption.textContent = `${displayAu} AU, GJ 486b orbit (P = 1.467 d)`;
    }
  }

  function resize(force) {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.W = canvas.clientWidth || window.innerWidth;
    state.H = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.round(state.W * state.dpr));
    canvas.height = Math.max(1, Math.round(state.H * state.dpr));
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    updateGeometry();

    const wChanged = Math.abs(state.W - state.lastBuildW) > 20;
    const hChanged = Math.abs(state.H - state.lastBuildH) > 90;
    if (force || wChanged || hChanged || !bgCanvas || !starSprite) {
      state.lastBuildW = state.W;
      state.lastBuildH = state.H;
      buildBackgroundCache();
      buildStarSprite();
      buildDiskParticles();
      if (windParticles.length === 0) initDynamicPopulations();
    }
  }

  function project3D(r, theta, z) {
    const inc = state.inc + state.tiltY;
    const pa = state.pa + state.tiltX;
    const x0 = r * Math.cos(theta);
    const y0 = r * Math.sin(theta);
    const z0 = z || 0;

    const x1 = x0;
    const y1 = y0 * Math.cos(inc) - z0 * Math.sin(inc);
    const z1 = y0 * Math.sin(inc) + z0 * Math.cos(inc);

    return {
      x: star.x + (x1 * Math.cos(pa) - y1 * Math.sin(pa)),
      y: star.y + (x1 * Math.sin(pa) + y1 * Math.cos(pa)),
      z: z1
    };
  }

  function advanceKepler(body, dt) {
    const rNow = (body.a * (1 - body.e * body.e)) / (1 + body.e * Math.cos(body.theta));
    const instOmega = body.omega * Math.pow(body.a / rNow, 2) * Math.sqrt(1 - body.e * body.e);
    body.theta = (body.theta + instOmega * dt) % TWO_PI;
    const r = (body.a * (1 - body.e * body.e)) / (1 + body.e * Math.cos(body.theta));
    const p = project3D(r, body.theta, 0);
    body.x = p.x;
    body.y = p.y;
    body.z = p.z;
    body.rInst = r;
  }

  function drawRemnantDisk() {
    const inc = state.inc + state.tiltY;
    const pa = state.pa + state.tiltX;
    const scaleY = Math.max(0.22, Math.cos(inc));

    ctx.save();
    ctx.translate(star.x, star.y);
    ctx.rotate(pa);
    ctx.scale(1, scaleY);

    const continuum = ctx.createRadialGradient(0, 0, star.r * 1.4, 0, 0, star.outerDiskR);
    continuum.addColorStop(0, 'rgba(201, 162, 107, 0.1)');
    continuum.addColorStop(0.25, 'rgba(146, 178, 164, 0.055)');
    continuum.addColorStop(0.65, 'rgba(115, 182, 156, 0.03)');
    continuum.addColorStop(1, 'rgba(13, 19, 18, 0)');
    ctx.fillStyle = continuum;
    ctx.beginPath();
    ctx.arc(0, 0, star.outerDiskR, 0, TWO_PI);
    ctx.fill();

    // Subtle cleared orbital lane around GJ 486b
    ctx.strokeStyle = 'rgba(11, 16, 15, 0.4)';
    ctx.lineWidth = clamp(planet.a * 0.19, 18, 42);
    ctx.beginPath();
    ctx.arc(0, 0, planet.a, 0, TWO_PI);
    ctx.stroke();

    ctx.restore();
  }

  function drawParkerWind(dt) {
    const maxR = Math.hypot(state.W, state.H) * 0.56;
    const spiralTwist = state.regime === 'sub' ? 0.52 : 0.3;

    ctx.save();

    // Faint Parker spiral reference field lines
    const armCount = 10;
    const spin = state.time * 0.09;
    ctx.lineWidth = 0.75;
    for (let i = 0; i < armCount; i++) {
      const a0 = (i / armCount) * TWO_PI + spin;
      ctx.beginPath();
      const segs = 26;
      for (let k = 0; k <= segs; k++) {
        const f = k / segs;
        const r = star.r * 1.15 + f * (maxR - star.r);
        const theta = a0 - f * spiralTwist * 1.5;
        const x = star.x + Math.cos(theta) * r;
        const y = star.y + Math.sin(theta) * r;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = state.regime === 'sub'
        ? 'rgba(201, 162, 107, 0.058)'
        : 'rgba(122, 176, 201, 0.07)';
      ctx.stroke();
    }

    // Animated stellar wind plasma streaks
    ctx.lineCap = 'round';
    for (let i = 0; i < windParticles.length; i++) {
      const wp = windParticles[i];
      const speedMult = state.regime === 'sub' ? 0.85 : 1.5;
      wp.dist = (wp.dist + wp.speed * speedMult * dt) % 1;
      const d0 = wp.dist;
      const d1 = Math.min(1, d0 + wp.length);

      const r0 = star.r * 1.2 + d0 * (maxR - star.r);
      const r1 = star.r * 1.2 + d1 * (maxR - star.r);
      const a0 = wp.angle + spin - d0 * spiralTwist * 1.5;
      const a1 = wp.angle + spin - d1 * spiralTwist * 1.5;

      const x0 = star.x + Math.cos(a0) * r0;
      const y0 = star.y + Math.sin(a0) * r0;
      const x1 = star.x + Math.cos(a1) * r1;
      const y1 = star.y + Math.sin(a1) * r1;

      const fade = Math.sin(d0 * Math.PI);
      ctx.strokeStyle = state.regime === 'sub'
        ? `rgba(214, 180, 128, ${wp.alpha * fade})`
        : `rgba(122, 176, 201, ${wp.alpha * fade})`;
      ctx.lineWidth = state.regime === 'sub' ? 1.0 : 1.15;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawStellarDipoleField() {
    // Rotating tilted magnetic dipole loops anchored to the M-dwarf corona
    const magTilt = Math.sin(state.time * 0.42) * 0.24 - 0.18;
    const shells = [1.85, 2.55, 3.4];

    ctx.save();
    ctx.translate(star.x, star.y);
    ctx.rotate(magTilt);

    for (let sIdx = 0; sIdx < shells.length; sIdx++) {
      const L = star.r * shells[sIdx];
      const alpha = 0.22 - sIdx * 0.055;
      ctx.strokeStyle = `rgba(217, 140, 88, ${alpha})`;
      ctx.lineWidth = 0.9;

      for (const side of [-1, 1]) {
        ctx.beginPath();
        const steps = 38;
        for (let i = 0; i <= steps; i++) {
          const lat = -Math.PI * 0.45 + (i / steps) * Math.PI * 0.9;
          const r = L * Math.cos(lat) * Math.cos(lat);
          if (r < star.r * 0.9) continue;
          const x = side * r * Math.cos(lat);
          const y = r * Math.sin(lat);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function drawOrbitTraces() {
    ctx.save();
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 7]);
    const steps = 120;

    // GJ 486b orbit
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * TWO_PI;
      const r = (planet.a * (1 - planet.e * planet.e)) / (1 + planet.e * Math.cos(th));
      const p = project3D(r, th, 0);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(230, 235, 242, 0.2)';
    ctx.stroke();

    // Outer companion orbit
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * TWO_PI;
      const r = (companion.a * (1 - companion.e * companion.e)) / (1 + companion.e * Math.cos(th));
      const p = project3D(r, th, 0);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(230, 235, 242, 0.08)';
    ctx.stroke();

    ctx.restore();
  }

  function drawDiskLayer(isFront, dt) {
    for (let i = 0; i < diskParticles.length; i++) {
      const p = diskParticles[i];
      if (!isFront) {
        p.theta = (p.theta + p.omega * dt) % TWO_PI;
        const pt = project3D(p.r, p.theta, p.z);
        p.projX = pt.x;
        p.projY = pt.y;
        p.projZ = pt.z;
      }

      if ((isFront && p.projZ >= 0) || (!isFront && p.projZ < 0)) {
        const a = isFront ? Math.min(0.85, p.alpha * 1.15) : p.alpha * 0.58;
        ctx.fillStyle = `rgba(${p.rgb[0]}, ${p.rgb[1]}, ${p.rgb[2]}, ${a})`;
        ctx.beginPath();
        ctx.arc(p.projX, p.projY, isFront ? p.size : p.size * 0.85, 0, TWO_PI);
        ctx.fill();
      }
    }
  }

  function drawHostStar() {
    ctx.save();

    // Outer corona wash
    const corona = ctx.createRadialGradient(star.x, star.y, star.r * 0.55, star.x, star.y, star.r * 4.2);
    corona.addColorStop(0, 'rgba(224, 190, 134, 0.36)');
    corona.addColorStop(0.28, 'rgba(201, 162, 107, 0.14)');
    corona.addColorStop(0.65, 'rgba(115, 162, 140, 0.045)');
    corona.addColorStop(1, 'rgba(115, 162, 140, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r * 4.2, 0, TWO_PI);
    ctx.fill();

    // Dynamic coronal prominence loops
    ctx.lineWidth = 1.15;
    for (let i = 0; i < flareArcs.length; i++) {
      const f = flareArcs[i];
      const ang = f.baseAngle + state.time * 0.055;
      const pulse = 0.85 + 0.25 * Math.sin(state.time * f.speed + f.phase);
      const rEdge = star.r * 0.96;
      const rPeak = star.r * f.reach * pulse;

      const x1 = star.x + Math.cos(ang - f.span) * rEdge;
      const y1 = star.y + Math.sin(ang - f.span) * rEdge;
      const x2 = star.x + Math.cos(ang + f.span) * rEdge;
      const y2 = star.y + Math.sin(ang + f.span) * rEdge;
      const cx = star.x + Math.cos(ang) * rPeak;
      const cy = star.y + Math.sin(ang) * rPeak;

      ctx.strokeStyle = `rgba(242, 168, 108, ${0.14 + 0.12 * Math.sin(state.time * f.speed + f.phase)})`;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
    }

    // Cached limb-darkened photosphere sprite
    if (starSprite) {
      const half = starSprite.logicalSize / 2;
      ctx.drawImage(starSprite, star.x - half, star.y - half, starSprite.logicalSize, starSprite.logicalSize);
    }

    // Rotating dark starspots clipped to photosphere
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r * 0.98, 0, TWO_PI);
    ctx.clip();

    const spotPhase1 = (state.time * 0.18) % TWO_PI;
    const spotPhase2 = (state.time * 0.18 + 2.4) % TWO_PI;
    const spots = [
      { ph: spotPhase1, lat: -0.26, sz: 0.13 },
      { ph: spotPhase2, lat: 0.34, sz: 0.09 }
    ];
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      const cosLon = Math.cos(sp.ph);
      if (cosLon <= 0) continue; // far hemisphere
      const sx = star.x + Math.sin(sp.ph) * star.r * 0.85;
      const sy = star.y + sp.lat * star.r;
      const w = star.r * sp.sz * Math.max(0.25, cosLon);
      const h = star.r * sp.sz * 0.9;
      ctx.fillStyle = `rgba(56, 18, 10, ${0.42 * cosLon})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, w, h, 0, 0, TWO_PI);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawSubAlfvenicInteraction(dt) {
    // Sub-Alfvénic regime: twin Alfvén wings connecting GJ 486b to stellar magnetic poles
    const dx = planet.x - star.x;
    const dy = planet.y - star.y;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);

    ctx.save();

    // Two flux tube anchors (northern & southern active latitudes facing planet)
    for (const sign of [-1, 1]) {
      const footAng = angle + sign * 0.44;
      const fx = star.x + Math.cos(footAng) * (star.r * 0.97);
      const fy = star.y + Math.sin(footAng) * (star.r * 0.97);

      const midX = (fx + planet.x) * 0.5 + nx * sign * dist * 0.16 - Math.cos(angle - 0.5) * dist * 0.12;
      const midY = (fy + planet.y) * 0.5 + ny * sign * dist * 0.16 - Math.sin(angle - 0.5) * dist * 0.12;

      // Soft auroral emission footprint arc on stellar chromosphere
      const auraGrad = ctx.createRadialGradient(fx, fy, 1, fx, fy, star.r * 0.36);
      auraGrad.addColorStop(0, 'rgba(130, 214, 168, 0.85)');
      auraGrad.addColorStop(0.45, 'rgba(128, 169, 143, 0.25)');
      auraGrad.addColorStop(1, 'rgba(128, 169, 143, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(fx, fy, star.r * 0.36, 0, TWO_PI);
      ctx.fill();

      // Bundled magnetic field lines per wing
      for (const lane of [-1, 0, 1]) {
        const lOff = lane * 4.2;
        ctx.strokeStyle = lane === 0
          ? 'rgba(130, 214, 168, 0.52)'
          : 'rgba(217, 140, 88, 0.24)';
        ctx.lineWidth = lane === 0 ? 1.5 : 0.85;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(midX + nx * lOff, midY + ny * lOff, planet.x + nx * lane * planet.size * 0.35, planet.y + ny * lane * planet.size * 0.35);
        ctx.stroke();
      }
    }

    // Current-carrying Alfvén wave packets streaming between planet and star
    for (let i = 0; i < wingPackets.length; i++) {
      const p = wingPackets[i];
      p.s = (p.s + p.speed * dt) % 1;
      const sign = p.wing;
      const footAng = angle + sign * 0.44;
      const fx = star.x + Math.cos(footAng) * (star.r * 0.97);
      const fy = star.y + Math.sin(footAng) * (star.r * 0.97);
      const midX = (fx + planet.x) * 0.5 + nx * sign * dist * 0.16 - Math.cos(angle - 0.5) * dist * 0.12 + nx * p.spread * 6;
      const midY = (fy + planet.y) * 0.5 + ny * sign * dist * 0.16 - Math.sin(angle - 0.5) * dist * 0.12 + ny * p.spread * 6;

      // Alternate direction between outgoing and reflected Alfvén waves
      const u = i % 3 === 0 ? p.s : 1 - p.s;
      const qx = (1 - u) * (1 - u) * fx + 2 * (1 - u) * u * midX + u * u * planet.x;
      const qy = (1 - u) * (1 - u) * fy + 2 * (1 - u) * u * midY + u * u * planet.y;

      ctx.fillStyle = `rgba(148, 224, 184, ${p.alpha * Math.sin(u * Math.PI)})`;
      ctx.beginPath();
      ctx.arc(qx, qy, p.size, 0, TWO_PI);
      ctx.fill();
    }

    // Induced planetary interaction sheath glow
    const sheath = ctx.createRadialGradient(planet.x, planet.y, planet.size * 0.9, planet.x, planet.y, planet.size * 3.1);
    sheath.addColorStop(0, 'rgba(130, 214, 168, 0.25)');
    sheath.addColorStop(1, 'rgba(130, 214, 168, 0)');
    ctx.fillStyle = sheath;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.size * 3.1, 0, TWO_PI);
    ctx.fill();

    ctx.restore();
  }

  function drawSuperAlfvenicInteraction(dt) {
    // Super-Alfvénic regime: curved standoff bow shock + deflected streamlines + ion magnetotail
    const dx = planet.x - star.x;
    const dy = planet.y - star.y;
    const starToPlanet = Math.atan2(dy, dx);
    // Slight aberration from orbital velocity
    const flowAngle = starToPlanet + 0.14;
    const fx = Math.cos(flowAngle);
    const fy = Math.sin(flowAngle);
    const nx = -fy;
    const ny = fx;

    const standoff = planet.size * 2.15;
    const tailLen = planet.a * 0.62;

    ctx.save();

    // Swept-back magnetotail plasma sheet cone
    const tailGrad = ctx.createLinearGradient(
      planet.x,
      planet.y,
      planet.x + fx * tailLen,
      planet.y + fy * tailLen
    );
    tailGrad.addColorStop(0, 'rgba(132, 188, 232, 0.28)');
    tailGrad.addColorStop(0.45, 'rgba(128, 169, 143, 0.12)');
    tailGrad.addColorStop(1, 'rgba(12, 16, 23, 0)');

    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(planet.x + nx * planet.size * 0.9, planet.y + ny * planet.size * 0.9);
    ctx.quadraticCurveTo(
      planet.x + fx * tailLen * 0.45 + nx * planet.size * 3.2,
      planet.y + fy * tailLen * 0.45 + ny * planet.size * 3.2,
      planet.x + fx * tailLen + nx * planet.size * 4.4,
      planet.y + fy * tailLen + ny * planet.size * 4.4
    );
    ctx.lineTo(
      planet.x + fx * tailLen - nx * planet.size * 4.4,
      planet.y + fy * tailLen - ny * planet.size * 4.4
    );
    ctx.quadraticCurveTo(
      planet.x + fx * tailLen * 0.45 - nx * planet.size * 3.2,
      planet.y + fy * tailLen * 0.45 - ny * planet.size * 3.2,
      planet.x - nx * planet.size * 0.9,
      planet.y - ny * planet.size * 0.9
    );
    ctx.closePath();
    ctx.fill();

    // Luminous dayside standoff bow shock parabola
    const shockX = planet.x - fx * standoff;
    const shockY = planet.y - fy * standoff;
    const wingSpread = planet.size * 5.2;
    const wingBack = tailLen * 0.58;

    ctx.strokeStyle = 'rgba(154, 206, 244, 0.72)';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(planet.x + fx * wingBack + nx * wingSpread, planet.y + fy * wingBack + ny * wingSpread);
    ctx.quadraticCurveTo(shockX + nx * planet.size * 2.1, shockY + ny * planet.size * 2.1, shockX, shockY);
    ctx.quadraticCurveTo(shockX - nx * planet.size * 2.1, shockY - ny * planet.size * 2.1, planet.x + fx * wingBack - nx * wingSpread, planet.y + fy * wingBack - ny * wingSpread);
    ctx.stroke();

    // Inner magnetopause boundary
    ctx.strokeStyle = 'rgba(217, 140, 88, 0.36)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(planet.x + fx * wingBack * 0.7 + nx * wingSpread * 0.6, planet.y + fy * wingBack * 0.7 + ny * wingSpread * 0.6);
    ctx.quadraticCurveTo(planet.x - fx * planet.size * 1.45, planet.y - fy * planet.size * 1.45, planet.x + fx * wingBack * 0.7 - nx * wingSpread * 0.6, planet.y + fy * wingBack * 0.7 - ny * wingSpread * 0.6);
    ctx.stroke();

    // Ionized tail particles streaming downstream
    for (let i = 0; i < tailParticles.length; i++) {
      const tp = tailParticles[i];
      tp.s = (tp.s + tp.speed * dt) % 1;
      const dist = tp.s * tailLen;
      const spread = (planet.size * 0.6 + tp.s * planet.size * 3.1) * tp.offset;
      const tx = planet.x + fx * dist + nx * spread;
      const ty = planet.y + fy * dist + ny * spread;

      ctx.fillStyle = `rgba(154, 206, 244, ${tp.alpha * (1 - tp.s)})`;
      ctx.beginPath();
      ctx.arc(tx, ty, tp.size * (1 - tp.s * 0.4), 0, TWO_PI);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawPlanets() {
    ctx.save();

    // Tidally locked hot super-Earth GJ 486b with warm substellar dayside
    const sunAngle = Math.atan2(planet.y - star.y, planet.x - star.x);
    const dayX = planet.x - Math.cos(sunAngle) * planet.size * 0.45;
    const dayY = planet.y - Math.sin(sunAngle) * planet.size * 0.45;

    const pGrad = ctx.createRadialGradient(dayX, dayY, planet.size * 0.1, planet.x, planet.y, planet.size);
    pGrad.addColorStop(0, '#f5e8c9');
    pGrad.addColorStop(0.45, '#c9a26b');
    pGrad.addColorStop(0.75, '#41504c');
    pGrad.addColorStop(1, '#131c1a');

    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.size, 0, TWO_PI);
    ctx.fillStyle = pGrad;
    ctx.fill();

    // Crisp rim highlight on dayside limb
    ctx.strokeStyle = state.regime === 'sub'
      ? 'rgba(148, 224, 184, 0.72)'
      : 'rgba(154, 206, 244, 0.75)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.size + 0.5, sunAngle + Math.PI * 0.5, sunAngle + Math.PI * 1.5);
    ctx.stroke();

    // Outer companion body
    const compAngle = Math.atan2(companion.y - star.y, companion.x - star.x);
    ctx.beginPath();
    ctx.arc(companion.x, companion.y, companion.size, 0, TWO_PI);
    ctx.fillStyle = '#aeb9ca';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(companion.x, companion.y, companion.size, compAngle - Math.PI / 2, compAngle + Math.PI / 2);
    ctx.fillStyle = 'rgba(12, 16, 23, 0.8)';
    ctx.fill();

    ctx.restore();
  }

  function renderFrame(dt) {
    state.tiltX += (state.targetTiltX - state.tiltX) * 0.08;
    state.tiltY += (state.targetTiltY - state.tiltY) * 0.08;

    if (bgCanvas) {
      ctx.drawImage(bgCanvas, 0, 0, state.W, state.H);
    } else {
      ctx.fillStyle = '#0d1312';
      ctx.fillRect(0, 0, state.W, state.H);
    }

    drawParkerWind(dt);
    drawRemnantDisk();
    drawOrbitTraces();
    drawStellarDipoleField();

    advanceKepler(planet, dt);
    advanceKepler(companion, dt);

    // Back half of dust disk
    drawDiskLayer(false, dt);

    // Render interaction layer behind star when planet is far side, else above star
    if (planet.z < 0) {
      if (state.regime === 'sub') drawSubAlfvenicInteraction(dt);
      else drawSuperAlfvenicInteraction(dt);
      drawPlanets();
      drawHostStar();
    } else {
      drawHostStar();
      if (state.regime === 'sub') drawSubAlfvenicInteraction(dt);
      else drawSuperAlfvenicInteraction(dt);
      drawPlanets();
    }

    // Front half of dust disk
    drawDiskLayer(true, dt);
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

    const dt = Math.min((now - state.lastFrameMs) / 1000, 0.06);
    state.lastFrameMs = now;
    state.time += dt;

    renderFrame(dt);
    state.animId = requestAnimationFrame(tick);
  }

  function syncLoop() {
    if (!state.paused && state.visible && !state.pageHidden) {
      if (state.animId === null) {
        state.lastFrameMs = performance.now();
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

  // Controls: regime switch + pause/resume
  if (regimeBtn) {
    const updateRegimeLabel = () => {
      regimeBtn.textContent = state.regime === 'sub'
        ? 'Mode: Sub-Alfvénic wings (switch to bow shock)'
        : 'Mode: Super-Alfvénic bow shock (switch to Alfvén wings)';
    };
    updateRegimeLabel();
    regimeBtn.addEventListener('click', () => {
      state.regime = state.regime === 'sub' ? 'super' : 'sub';
      updateRegimeLabel();
      redrawNow();
    });
  }

  if (pauseBtn) {
    const updatePauseLabel = () => {
      pauseBtn.textContent = state.paused ? 'Play' : 'Pause';
      pauseBtn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    };
    updatePauseLabel();
    pauseBtn.addEventListener('click', () => {
      state.paused = !state.paused;
      updatePauseLabel();
      syncLoop();
    });
  }

  // Pointer tilt + drag-to-orbit inclination
  if (heroSection) {
    heroSection.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button')) return;
      state.dragging = true;
      state.dragStartX = e.clientX;
      state.dragStartY = e.clientY;
      state.dragBaseX = state.targetTiltX;
      state.dragBaseY = state.targetTiltY;
    });

    window.addEventListener('pointermove', (e) => {
      if (state.dragging) {
        const dx = (e.clientX - state.dragStartX) / Math.max(1, state.W);
        const dy = (e.clientY - state.dragStartY) / Math.max(1, state.H);
        state.targetTiltX = clamp(state.dragBaseX + dx * 0.9, -0.45, 0.45);
        state.targetTiltY = clamp(state.dragBaseY + dy * 0.85, -0.42, 0.35);
        if (state.paused) redrawNow();
      } else if (e.pointerType !== 'touch' && !state.paused) {
        const rect = canvas.getBoundingClientRect();
        const nx = clamp((e.clientX - rect.left - star.x) / (state.W * 0.5), -1, 1);
        const ny = clamp((e.clientY - rect.top - star.y) / (state.H * 0.5), -1, 1);
        state.targetTiltX = nx * 0.08;
        state.targetTiltY = ny * 0.07;
      }
    }, { passive: true });

    const stopDrag = () => {
      state.dragging = false;
    };
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      state.visible = entries[0].isIntersecting;
      syncLoop();
    }, { threshold: 0.04 });
    observer.observe(canvas);
  }

  document.addEventListener('visibilitychange', () => {
    state.pageHidden = document.hidden;
    syncLoop();
  });

  if ('ResizeObserver' in window && heroSection) {
    const ro = new ResizeObserver(() => {
      resize(false);
      redrawNow();
    });
    ro.observe(heroSection);
  }

  window.addEventListener('resize', () => {
    resize(false);
    redrawNow();
  });
  window.addEventListener('orientationchange', () => {
    resize(true);
    redrawNow();
  });

  // Boot simulation
  resize(true);
  initDynamicPopulations();
  renderFrame(0);
  syncLoop();
})();
