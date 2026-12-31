/* ==========================================================================
   Asmit Gupta: High-Definition 3D Delta-G(P, T) Wave and Convex Optimization
   Renders a smooth 3D Gibbs free energy surface over Pressure (P) and
   Temperature (T) with propagating phase-stability waves, painter-sorted
   shaded facets, iso-energy contour projection on the base plane, a live
   lower convex hull envelope slice, and tracked global minimum marker.
   ========================================================================== */

(function () {
  'use strict';

  const canvas = document.getElementById('gibbsCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const wrap = canvas.parentElement;
  const readout = document.getElementById('gibbsReadout');
  const toggleHullBtn = document.getElementById('toggleHullBtn');
  const togglePauseBtn = document.getElementById('togglePauseBtn');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TWO_PI = Math.PI * 2;
  const GRID = 36; // 36x36 = 1,296 smooth shaded quads for crisp HD rendering

  const state = {
    W: 0,
    H: 0,
    dpr: 1,
    time: 0,
    lastMs: performance.now(),
    paused: prefersReducedMotion,
    visible: true,
    pageHidden: document.hidden,
    showHull: true,
    animId: null,
    azimuth: 0.72,
    elevation: 0.54,
    dragging: false,
    dragX: 0,
    dragY: 0,
    baseAz: 0.72,
    baseEl: 0.54
  };

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  // Normalized Gibbs surface Delta G(P, T, t) on P, T in [-1, 1]
  // Combines a convex thermodynamic basin with gentle double-well phase waves
  function evalDeltaG(p, t, phase) {
    const basin = 0.52 * (p * p * 1.15 + t * t * 0.92 + 0.18 * p * t);
    const wave1 = 0.24 * Math.sin(p * 3.1 + phase * 1.15) * Math.cos(t * 2.2 - phase * 0.65);
    const wave2 = 0.11 * Math.cos((p - t) * 3.8 + phase * 0.85);
    const ridge = 0.22 * Math.exp(-Math.pow((p + 0.18 * Math.sin(phase * 0.6)), 2) * 5.5)
      * Math.cos(t * 1.9 + phase * 0.45);
    return basin + wave1 + wave2 + ridge;
  }

  // Andrew's monotone chain for the lower convex hull of a 2D slice (x, y)
  function lowerConvexHull(pts) {
    const hull = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      while (hull.length >= 2) {
        const o = hull[hull.length - 2];
        const a = hull[hull.length - 1];
        const cross = (a.x - o.x) * (p.y - o.y) - (a.y - o.y) * (p.x - o.x);
        if (cross <= 0) hull.pop();
        else break;
      }
      hull.push(p);
    }
    return hull;
  }

  // Color ramp: deep teal-slate (low G) -> olivine sage -> warm brass (high G)
  function energyColor(norm, light) {
    const c = clamp(norm, 0, 1);
    let r, g, b;
    if (c < 0.42) {
      const f = c / 0.42;
      r = 34 + (115 - 34) * f;
      g = 86 + (182 - 86) * f;
      b = 108 + (156 - 108) * f;
    } else {
      const f = (c - 0.42) / 0.58;
      r = 115 + (201 - 115) * f;
      g = 182 + (162 - 182) * f;
      b = 156 + (107 - 156) * f;
    }
    const shade = 0.62 + 0.48 * clamp(light, 0, 1);
    return [
      Math.round(clamp(r * shade, 0, 255)),
      Math.round(clamp(g * shade, 0, 255)),
      Math.round(clamp(b * shade, 0, 255))
    ];
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.W = canvas.clientWidth || (wrap ? wrap.clientWidth : 800);
    state.H = canvas.clientHeight || (wrap ? wrap.clientHeight : 440);
    canvas.width = Math.max(1, Math.round(state.W * state.dpr));
    canvas.height = Math.max(1, Math.round(state.H * state.dpr));
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function makeProjector() {
    const cosA = Math.cos(state.azimuth);
    const sinA = Math.sin(state.azimuth);
    const cosE = Math.cos(state.elevation);
    const sinE = Math.sin(state.elevation);
    const scale = Math.min(state.W * 0.34, state.H * 0.54);
    const cx = state.W * 0.5;
    const cy = state.H * 0.54;
    const persp = 4.6;

    return function project(x, y, z) {
      const rx = x * cosA - y * sinA;
      const ry = x * sinA + y * cosA;
      const rz = z;

      const py = ry * cosE - rz * sinE;
      const pz = ry * sinE + rz * cosE;
      const factor = persp / (persp + pz * 0.55);

      return {
        sx: cx + rx * scale * factor,
        sy: cy - py * scale * factor,
        depth: pz
      };
    };
  }

  function drawBackground() {
    const bg = ctx.createRadialGradient(
      state.W * 0.5,
      state.H * 0.45,
      20,
      state.W * 0.5,
      state.H * 0.5,
      Math.hypot(state.W, state.H) * 0.65
    );
    bg.addColorStop(0, '#172320');
    bg.addColorStop(1, '#0d1312');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, state.W, state.H);
  }

  function renderFrame() {
    drawBackground();
    const project = makeProjector();
    const phase = state.time;

    // Sample GRID+1 x GRID+1 vertices
    const n = GRID + 1;
    const zVals = new Array(n);
    const pts3D = new Array(n);
    let minZ = Infinity;
    let maxZ = -Infinity;
    let minP = 0;
    let minT = 0;

    for (let i = 0; i < n; i++) {
      zVals[i] = new Array(n);
      pts3D[i] = new Array(n);
      const p = -1 + (2 * i) / GRID;
      for (let j = 0; j < n; j++) {
        const t = -1 + (2 * j) / GRID;
        const g = evalDeltaG(p, t, phase);
        zVals[i][j] = g;
        pts3D[i][j] = { p, t, g, proj: project(p, t, g * 0.92 - 0.1) };
        if (g < minZ) {
          minZ = g;
          minP = p;
          minT = t;
        }
        if (g > maxZ) maxZ = g;
      }
    }

    const zSpan = Math.max(0.001, maxZ - minZ);
    const baseZ = -0.68;

    // Base P-T reference grid
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 208, 200, 0.1)';
    ctx.lineWidth = 0.8;
    for (let k = -4; k <= 4; k++) {
      const c = k / 4;
      const a1 = project(c, -1, baseZ);
      const a2 = project(c, 1, baseZ);
      ctx.beginPath();
      ctx.moveTo(a1.sx, a1.sy);
      ctx.lineTo(a2.sx, a2.sy);
      ctx.stroke();

      const b1 = project(-1, c, baseZ);
      const b2 = project(1, c, baseZ);
      ctx.beginPath();
      ctx.moveTo(b1.sx, b1.sy);
      ctx.lineTo(b2.sx, b2.sy);
      ctx.stroke();
    }

    // Subtle projected iso-energy contour dots on the base plane
    const levels = 6;
    for (let i = 0; i < GRID; i++) {
      for (let j = 0; j < GRID; j++) {
        const gAvg = 0.25 * (zVals[i][j] + zVals[i + 1][j] + zVals[i][j + 1] + zVals[i + 1][j + 1]);
        const frac = (gAvg - minZ) / zSpan;
        const lv = frac * levels;
        if (Math.abs(lv - Math.round(lv)) < 0.08) {
          const pMid = -1 + (2 * (i + 0.5)) / GRID;
          const tMid = -1 + (2 * (j + 0.5)) / GRID;
          const bp = project(pMid, tMid, baseZ);
          const col = energyColor(frac, 0.9);
          ctx.fillStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0.36)`;
          ctx.fillRect(bp.sx - 1.1, bp.sy - 1.1, 2.2, 2.2);
        }
      }
    }
    ctx.restore();

    // Build painter-sorted shaded surface quads
    const quads = [];
    for (let i = 0; i < GRID; i++) {
      for (let j = 0; j < GRID; j++) {
        const v00 = pts3D[i][j];
        const v10 = pts3D[i + 1][j];
        const v11 = pts3D[i + 1][j + 1];
        const v01 = pts3D[i][j + 1];

        const depth = (v00.proj.depth + v10.proj.depth + v11.proj.depth + v01.proj.depth) * 0.25;
        const avgG = (v00.g + v10.g + v11.g + v01.g) * 0.25;
        const normG = (avgG - minZ) / zSpan;

        // Simple directional surface normal lighting
        const dzdp = (v10.g - v00.g + v11.g - v01.g) * 0.5;
        const dzdt = (v01.g - v00.g + v11.g - v10.g) * 0.5;
        const nx = -dzdp * 8.5;
        const ny = -dzdt * 8.5;
        const nz = 1;
        const nLen = Math.hypot(nx, ny, nz);
        const light = (nx * 0.45 + ny * -0.55 + nz * 0.7) / nLen;

        quads.push({ v00, v10, v11, v01, depth, normG, light, i, j });
      }
    }

    quads.sort((a, b) => b.depth - a.depth);

    for (let qIdx = 0; qIdx < quads.length; qIdx++) {
      const q = quads[qIdx];
      const col = energyColor(q.normG, q.light);
      ctx.fillStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0.84)`;
      ctx.beginPath();
      ctx.moveTo(q.v00.proj.sx, q.v00.proj.sy);
      ctx.lineTo(q.v10.proj.sx, q.v10.proj.sy);
      ctx.lineTo(q.v11.proj.sx, q.v11.proj.sy);
      ctx.lineTo(q.v01.proj.sx, q.v01.proj.sy);
      ctx.closePath();
      ctx.fill();

      // Subtle wireframe every 3rd cell for crisp scientific legibility
      if (q.i % 3 === 0 || q.j % 3 === 0) {
        ctx.strokeStyle = 'rgba(13, 19, 18, 0.35)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }

    // Optional live lower convex hull envelope along the T = 0 isobar/isotherm slice
    if (state.showHull) {
      const sliceRow = Math.floor(GRID / 2);
      const tSlice = -1 + (2 * sliceRow) / GRID;
      const samplePts = [];
      for (let i = 0; i < n; i++) {
        samplePts.push({
          x: -1 + (2 * i) / GRID,
          y: zVals[i][sliceRow] * 0.92 - 0.1
        });
      }
      const hull = lowerConvexHull(samplePts);

      ctx.save();
      // Actual non-convex slice curve (muted ivory)
      ctx.strokeStyle = 'rgba(232, 238, 236, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < samplePts.length; i++) {
        const sp = project(samplePts[i].x, tSlice, samplePts[i].y);
        if (i === 0) ctx.moveTo(sp.sx, sp.sy);
        else ctx.lineTo(sp.sx, sp.sy);
      }
      ctx.stroke();

      // Lower convex hull envelope (crisp brass line + vertex dots)
      ctx.strokeStyle = '#dcb884';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < hull.length; i++) {
        const hp = project(hull[i].x, tSlice, hull[i].y - 0.01);
        if (i === 0) ctx.moveTo(hp.sx, hp.sy);
        else ctx.lineTo(hp.sx, hp.sy);
      }
      ctx.stroke();

      for (let i = 0; i < hull.length; i++) {
        const hp = project(hull[i].x, tSlice, hull[i].y - 0.01);
        ctx.fillStyle = '#dcb884';
        ctx.beginPath();
        ctx.arc(hp.sx, hp.sy, 2.4, 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }

    // Tracked global minimum marker dropped to base plane
    const minTop = project(minP, minT, minZ * 0.92 - 0.1);
    const minBase = project(minP, minT, baseZ);
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 238, 236, 0.55)';
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(minBase.sx, minBase.sy);
    ctx.lineTo(minTop.sx, minTop.sy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#e8eeec';
    ctx.beginPath();
    ctx.arc(minTop.sx, minTop.sy, 4.5, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#0d1312';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#dcb884';
    ctx.beginPath();
    ctx.arc(minBase.sx, minBase.sy, 3, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // Minimal axis labels
    ctx.save();
    ctx.font = '500 12px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillStyle = '#bed0ca';
    ctx.textAlign = 'center';

    const pAxis = project(1.16, 0, baseZ);
    const tAxis = project(0, 1.16, baseZ);
    const gAxis = project(-1.08, -1.08, 0.56);
    ctx.fillText('Pressure (P)', pAxis.sx, pAxis.sy + 4);
    ctx.fillText('Temperature (T)', tAxis.sx, tAxis.sy + 4);
    ctx.fillText('ΔG(P, T)', gAxis.sx, gAxis.sy - 6);
    ctx.restore();

    // Update live scaled readout (dimensionless normalized values)
    if (readout) {
      const pGpa = ((minP + 1) * 0.5 * 140).toFixed(1);
      const tK = Math.round(600 + (minT + 1) * 0.5 * 2400);
      readout.textContent = `Global minimum: P = ${pGpa} GPa, T = ${tK} K, normalized ΔG = ${minZ.toFixed(3)}`;
    }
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
    const dt = Math.min((now - state.lastMs) / 1000, 0.06);
    state.lastMs = now;
    state.time += dt;
    renderFrame();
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
    renderFrame();
    syncLoop();
  }

  if (toggleHullBtn) {
    const syncLabel = () => {
      toggleHullBtn.textContent = state.showHull ? 'Hide convex hull' : 'Show convex hull';
      toggleHullBtn.setAttribute('aria-pressed', state.showHull ? 'true' : 'false');
    };
    syncLabel();
    toggleHullBtn.addEventListener('click', () => {
      state.showHull = !state.showHull;
      syncLabel();
      redrawNow();
    });
  }

  if (togglePauseBtn) {
    const syncPause = () => {
      togglePauseBtn.textContent = state.paused ? 'Play' : 'Pause';
      togglePauseBtn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    };
    syncPause();
    togglePauseBtn.addEventListener('click', () => {
      state.paused = !state.paused;
      syncPause();
      syncLoop();
    });
  }

  if (wrap) {
    wrap.addEventListener('pointerdown', (e) => {
      state.dragging = true;
      state.dragX = e.clientX;
      state.dragY = e.clientY;
      state.baseAz = state.azimuth;
      state.baseEl = state.elevation;
    });

    window.addEventListener('pointermove', (e) => {
      if (!state.dragging) return;
      state.azimuth = state.baseAz + (e.clientX - state.dragX) * 0.008;
      state.elevation = clamp(state.baseEl + (e.clientY - state.dragY) * 0.006, 0.22, 1.05);
      if (state.paused) redrawNow();
    }, { passive: true });

    const endDrag = () => { state.dragging = false; };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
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

  resize();
  renderFrame();
  syncLoop();
})();
