/* ==========================================================================
   Asmit Gupta — Personal Academic Website
   Full-Viewport Keplerian Disk and Star-Planet Magnetic Interaction Canvas
   ========================================================================== */

(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ==========================================================================
     1. Full-Viewport Astronomical Simulation Canvas (#field)
        - Full-size deep background starfield scaled to viewport dimensions
        - Tilted Keplerian protoplanetary disk with radial dust bands & planet gap
        - Host M-dwarf star (GJ 486) with limb darkening & coronal loops
        - Rocky super-Earth GJ 486b with curved magnetic flux tube (Alfvén wings)
        - Dynamic scale bar mathematically tied to GJ 486b semi-major axis (0.0173 AU)
     ========================================================================== */
  const canvas = document.getElementById('field');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const heroSection = canvas.parentElement;
    const heroTop = document.getElementById('heroTop');
    const heroBottom = document.getElementById('heroBottom');
    const scaleRuler = document.getElementById('scaleRuler');
    const scaleCaption = document.getElementById('scaleCaption');

    let W = 0;
    let H = 0;
    let dpr = 1;
    let lastBuildW = 0;
    let lastBuildH = 0;

    let particles = [];
    let bgStars = [];
    let outerDiskR = 500;
    let diskInclination = 64 * (Math.PI / 180);
    let diskAngle = -18 * (Math.PI / 180);

    const GJ486B_SEMI_MAJOR_AU = 0.01734;
    const SCALE_BAR_AU = 0.01;

    const star = { x: 0, y: 0, r: 28 };
    const planet = {
      a: 180,
      e: 0.05,
      theta: 0.72,
      period: 15.0,
      size: 7,
      x: 0,
      y: 0,
      z: 0,
      rInst: 180
    };
    const companion = {
      a: 300,
      e: 0.03,
      theta: 2.6,
      period: 34.0,
      size: 4.5,
      x: 0,
      y: 0,
      z: 0,
      rInst: 300
    };

    const fluxPackets = [];
    for (let i = 0; i < 16; i++) {
      fluxPackets.push({
        s: Math.random(),
        speed: 0.24 + Math.random() * 0.42,
        lane: (Math.random() - 0.5) * 1.8,
        size: 1.1 + Math.random() * 1.2,
        alpha: 0.35 + Math.random() * 0.5
      });
    }

    const mouse = { tx: 0, ty: 0, tiltX: 0, tiltY: 0 };

    const STAR_COLORS = [
      '226, 236, 250', // Pale blue-white
      '244, 246, 250', // Neutral white
      '245, 224, 198', // Warm white
      '232, 184, 144'  // Faint K/M amber
    ];

    const DUST_COLORS = [
      { r: 217, g: 140, b: 88 },  // Silicate ochre
      { r: 204, g: 178, b: 148 }, // Warm dust sand
      { r: 128, g: 169, b: 143 }, // Muted olivine
      { r: 184, g: 199, b: 219 }  // Pale icy slate
    ];

    function clamp(val, min, max) {
      return Math.min(max, Math.max(min, val));
    }

    function createBackgroundStars() {
      const count = Math.round(clamp((W * H) / 6800, 110, 290));
      bgStars = [];
      for (let i = 0; i < count; i++) {
        const brightRoll = Math.random();
        bgStars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: brightRoll > 0.92 ? 1.25 + Math.random() * 0.6 : 0.45 + Math.random() * 0.7,
          alpha: brightRoll > 0.92 ? 0.55 + Math.random() * 0.3 : 0.14 + Math.random() * 0.32,
          color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)]
        });
      }
    }

    function createDiskParticles() {
      const count = Math.round(clamp((W * H) / 1700, 420, 1150));
      particles = [];
      const minR = Math.max(star.r * 1.65, 34);
      const maxR = outerDiskR;
      const gapCenter = planet.a;
      const gapHalfWidth = clamp(planet.a * 0.11, 14, 34);

      for (let i = 0; i < count; i++) {
        const u = Math.random();
        let r = minR + (maxR - minR) * Math.pow(u, 1.18);

        // Carve clear annular gap along GJ 486b orbit and lightly pile dust at gap rims
        const distFromGap = r - gapCenter;
        if (Math.abs(distFromGap) < gapHalfWidth && Math.random() > 0.08) {
          r = distFromGap < 0
            ? gapCenter - gapHalfWidth - Math.random() * gapHalfWidth * 0.85
            : gapCenter + gapHalfWidth + Math.random() * gapHalfWidth * 0.95;
        }

        const theta = Math.random() * Math.PI * 2;
        const col = DUST_COLORS[Math.floor(Math.random() * DUST_COLORS.length)];
        const radialFrac = clamp(r / maxR, 0, 1);
        const zJitter = (Math.random() - 0.5) * maxR * 0.045 * (0.35 + radialFrac);

        // Subtle outer falloff so the disk blends cleanly across the full screen
        const edgeFade = 1 - Math.pow(radialFrac, 2.2) * 0.58;
        const sizeRoll = Math.random();

        particles.push({
          r: r,
          theta: theta,
          z: zJitter,
          size: sizeRoll < 0.8 ? 0.85 + Math.random() * 1.15 : 1.9 + Math.random() * 1.35,
          baseAlpha: (0.2 + Math.random() * 0.48) * edgeFade,
          color: col,
          // Keplerian angular velocity: omega proportional to r^-1.5
          omega: Math.pow(planet.a / r, 1.5) * 0.34,
          projX: 0,
          projY: 0,
          projZ: 0
        });
      }
    }

    function updateLayoutGeometry() {
      const isLandscape = W >= 820 && W >= H * 0.95;
      const minDim = Math.min(W, H);

      if (isLandscape) {
        diskInclination = 64 * (Math.PI / 180);
        diskAngle = -18 * (Math.PI / 180);

        star.x = W * 0.65;
        star.y = H * 0.49;
        star.r = clamp(minDim * 0.044, 24, 48);
        planet.a = clamp(minDim * 0.275, 118, 340);
        planet.size = clamp(minDim * 0.0098, 5.5, 10);
        companion.a = planet.a * 1.62;
        companion.size = clamp(planet.size * 0.62, 3.5, 6.2);
        outerDiskR = clamp(Math.max(W * 0.56, H * 0.78), 360, 1120);
      } else {
        diskInclination = 60 * (Math.PI / 180);
        diskAngle = -12 * (Math.PI / 180);

        // Center star in the open vertical band between hero heading and bottom text
        const topBottom = heroTop ? heroTop.getBoundingClientRect().bottom - heroSection.getBoundingClientRect().top : H * 0.24;
        const bottomTop = heroBottom ? heroBottom.getBoundingClientRect().top - heroSection.getBoundingClientRect().top : H * 0.70;
        const safeMidY = clamp((topBottom + bottomTop) * 0.5, H * 0.34, H * 0.54);

        star.x = W * 0.5;
        star.y = safeMidY;
        star.r = clamp(minDim * 0.048, 16, 30);

        const openBandH = Math.max(140, bottomTop - topBottom);
        const maxOrbitW = W * 0.27;
        const maxOrbitH = openBandH * 0.34;
        planet.a = clamp(Math.min(maxOrbitW, maxOrbitH), 66, 165);
        planet.size = clamp(planet.a * 0.052, 4.5, 8);
        companion.a = planet.a * 1.58;
        companion.size = clamp(planet.size * 0.62, 3, 5);
        outerDiskR = clamp(Math.max(W * 0.78, openBandH * 1.05), 260, 620);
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

    function resize(forceRebuild) {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth || window.innerWidth;
      H = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      updateLayoutGeometry();

      const widthChanged = Math.abs(W - lastBuildW) > 24;
      const heightChanged = Math.abs(H - lastBuildH) > 110;
      if (forceRebuild || widthChanged || heightChanged || particles.length === 0) {
        lastBuildW = W;
        lastBuildH = H;
        createBackgroundStars();
        createDiskParticles();
      }
    }

    if (heroSection && !prefersReducedMotion) {
      heroSection.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        mouse.tx = clamp((mx - star.x) / (W * 0.5), -1, 1);
        mouse.ty = clamp((my - star.y) / (H * 0.5), -1, 1);
      }, { passive: true });

      heroSection.addEventListener('pointerleave', () => {
        mouse.tx = 0;
        mouse.ty = 0;
      });
    }

    function project3D(r, theta, z, tiltModX, tiltModY) {
      const inc = diskInclination + (tiltModY || 0);
      const pa = diskAngle + (tiltModX || 0);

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

    function getKeplerPosition(body, dt, tiltModX, tiltModY) {
      const rNow = (body.a * (1 - body.e * body.e)) / (1 + body.e * Math.cos(body.theta));
      const meanOmega = (Math.PI * 2) / body.period;
      const instantOmega = meanOmega * Math.pow(body.a / rNow, 2) * Math.sqrt(1 - body.e * body.e);

      body.theta = (body.theta + instantOmega * dt) % (Math.PI * 2);
      const r = (body.a * (1 - body.e * body.e)) / (1 + body.e * Math.cos(body.theta));
      const proj = project3D(r, body.theta, 0, tiltModX, tiltModY);

      body.x = proj.x;
      body.y = proj.y;
      body.z = proj.z;
      body.rInst = r;
      return body;
    }

    function drawBackground() {
      // Deep observatory sky with very soft atmospheric lift near host star
      const skyGrad = ctx.createRadialGradient(
        star.x,
        star.y,
        star.r * 0.8,
        star.x,
        star.y,
        Math.max(W, H) * 0.85
      );
      skyGrad.addColorStop(0, '#141b29');
      skyGrad.addColorStop(0.45, '#0e131d');
      skyGrad.addColorStop(1, '#0c1017');

      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      for (let i = 0; i < bgStars.length; i++) {
        const s = bgStars[i];
        ctx.fillStyle = `rgba(${s.color}, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawDustContinuum(tiltModX, tiltModY) {
      const inc = diskInclination + (tiltModY || 0);
      const pa = diskAngle + (tiltModX || 0);
      const scaleY = Math.max(0.22, Math.cos(inc));

      ctx.save();
      ctx.translate(star.x, star.y);
      ctx.rotate(pa);
      ctx.scale(1, scaleY);

      // Broad faint gas and dust continuum filling the landscape
      const diskGrad = ctx.createRadialGradient(0, 0, star.r * 1.4, 0, 0, outerDiskR);
      diskGrad.addColorStop(0, 'rgba(217, 140, 88, 0.14)');
      diskGrad.addColorStop(0.22, 'rgba(196, 152, 118, 0.08)');
      diskGrad.addColorStop(0.65, 'rgba(128, 169, 143, 0.035)');
      diskGrad.addColorStop(1, 'rgba(12, 16, 23, 0)');

      ctx.fillStyle = diskGrad;
      ctx.beginPath();
      ctx.arc(0, 0, outerDiskR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle cleared gap band along GJ 486b orbit
      ctx.strokeStyle = 'rgba(12, 16, 23, 0.42)';
      ctx.lineWidth = clamp(planet.a * 0.18, 18, 42);
      ctx.beginPath();
      ctx.arc(0, 0, planet.a, 0, Math.PI * 2);
      ctx.stroke();

      // Faint inner and outer dust density rings framing the gap
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(217, 140, 88, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, planet.a * 0.87, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(184, 199, 219, 0.09)';
      ctx.beginPath();
      ctx.arc(0, 0, planet.a * 1.15, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    function drawOrbitPaths(tiltModX, tiltModY) {
      ctx.save();
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 7]);
      const steps = 110;

      // GJ 486b orbit trace
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const th = (i / steps) * Math.PI * 2;
        const r = (planet.a * (1 - planet.e * planet.e)) / (1 + planet.e * Math.cos(th));
        const pt = project3D(r, th, 0, tiltModX, tiltModY);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(230, 235, 242, 0.18)';
      ctx.stroke();

      // Outer orbit trace
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const th = (i / steps) * Math.PI * 2;
        const r = (companion.a * (1 - companion.e * companion.e)) / (1 + companion.e * Math.cos(th));
        const pt = project3D(r, th, 0, tiltModX, tiltModY);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(230, 235, 242, 0.09)';
      ctx.stroke();

      ctx.restore();
    }

    function drawHostStar(time) {
      ctx.save();

      // Coronal magnetic arches
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const loopAngle = (i * Math.PI) / 2 + Math.sin(time * 0.35 + i) * 0.18;
        const loopReach = star.r * (1.52 + 0.25 * Math.sin(time * 0.65 + i * 1.7));
        const p1x = star.x + Math.cos(loopAngle - 0.32) * star.r * 0.96;
        const p1y = star.y + Math.sin(loopAngle - 0.32) * star.r * 0.96;
        const p2x = star.x + Math.cos(loopAngle + 0.32) * star.r * 0.96;
        const p2y = star.y + Math.sin(loopAngle + 0.32) * star.r * 0.96;
        const cpx = star.x + Math.cos(loopAngle) * loopReach;
        const cpy = star.y + Math.sin(loopAngle) * loopReach;

        ctx.beginPath();
        ctx.moveTo(p1x, p1y);
        ctx.quadraticCurveTo(cpx, cpy, p2x, p2y);
        ctx.strokeStyle = `rgba(217, 140, 88, ${0.18 + 0.08 * Math.sin(time + i)})`;
        ctx.stroke();
      }

      // Outer corona
      const coronaGrad = ctx.createRadialGradient(star.x, star.y, star.r * 0.5, star.x, star.y, star.r * 3.8);
      coronaGrad.addColorStop(0, 'rgba(229, 160, 112, 0.38)');
      coronaGrad.addColorStop(0.32, 'rgba(217, 140, 88, 0.14)');
      coronaGrad.addColorStop(0.7, 'rgba(180, 96, 48, 0.04)');
      coronaGrad.addColorStop(1, 'rgba(180, 96, 48, 0)');
      ctx.fillStyle = coronaGrad;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r * 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Photosphere with limb darkening
      const starGrad = ctx.createRadialGradient(
        star.x - star.r * 0.22,
        star.y - star.r * 0.22,
        star.r * 0.08,
        star.x,
        star.y,
        star.r
      );
      starGrad.addColorStop(0, '#fff7eb');
      starGrad.addColorStop(0.3, '#f3cca1');
      starGrad.addColorStop(0.68, '#d98c58');
      starGrad.addColorStop(0.94, '#9e5128');
      starGrad.addColorStop(1, '#6f3618');

      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fillStyle = starGrad;
      ctx.fill();

      ctx.restore();
    }

    function drawStarPlanetInteraction(dt) {
      ctx.save();

      const dx = planet.x - star.x;
      const dy = planet.y - star.y;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);

      const footX = star.x + Math.cos(angle) * (star.r - 1);
      const footY = star.y + Math.sin(angle) * (star.r - 1);

      // Auroral footprint on star limb
      ctx.beginPath();
      ctx.arc(footX, footY, clamp(star.r * 0.1, 2.2, 4), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(128, 169, 143, 0.9)';
      ctx.fill();

      // Curved magnetic flux bundle (Alfvén wings swept back relative to motion)
      const sweepAngle = angle - 0.26;
      const midDist = dist * 0.52;
      const ctrlX = star.x + Math.cos(sweepAngle) * midDist;
      const ctrlY = star.y + Math.sin(sweepAngle) * midDist;
      const offsets = [-3.2, 0, 3.2];

      for (let j = 0; j < offsets.length; j++) {
        const off = offsets[j];
        ctx.beginPath();
        ctx.moveTo(footX, footY);
        ctx.quadraticCurveTo(ctrlX + off * 2, ctrlY + off * 2, planet.x, planet.y);
        ctx.strokeStyle = j === 1 ? 'rgba(128, 169, 143, 0.42)' : 'rgba(217, 140, 88, 0.24)';
        ctx.lineWidth = j === 1 ? 1.3 : 0.85;
        ctx.stroke();
      }

      for (let i = 0; i < fluxPackets.length; i++) {
        const p = fluxPackets[i];
        p.s = (p.s + p.speed * dt) % 1;
        const s = p.s;
        const px = (1 - s) * (1 - s) * footX + 2 * (1 - s) * s * (ctrlX + p.lane * 3.5) + s * s * planet.x;
        const py = (1 - s) * (1 - s) * footY + 2 * (1 - s) * s * (ctrlY + p.lane * 3.5) + s * s * planet.y;

        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(128, 169, 143, ${p.alpha * Math.sin(s * Math.PI)})`;
        ctx.fill();
      }

      ctx.restore();
    }

    function drawPlanets() {
      ctx.save();

      // Rocky super-Earth GJ 486b with terminator shadow
      const sunAngle = Math.atan2(planet.y - star.y, planet.x - star.x);
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.size, 0, Math.PI * 2);
      ctx.fillStyle = '#d9dee6';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.size, sunAngle - Math.PI / 2, sunAngle + Math.PI / 2);
      ctx.fillStyle = 'rgba(12, 16, 23, 0.8)';
      ctx.fill();

      ctx.strokeStyle = 'rgba(128, 169, 143, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.size + 0.6, 0, Math.PI * 2);
      ctx.stroke();

      // Outer body
      const compAngle = Math.atan2(companion.y - star.y, companion.x - star.x);
      ctx.beginPath();
      ctx.arc(companion.x, companion.y, companion.size, 0, Math.PI * 2);
      ctx.fillStyle = '#9aa6b8';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(companion.x, companion.y, companion.size, compAngle - Math.PI / 2, compAngle + Math.PI / 2);
      ctx.fillStyle = 'rgba(12, 16, 23, 0.72)';
      ctx.fill();

      ctx.restore();
    }

    let t0 = performance.now();
    let lastTime = t0;
    let isVisible = true;
    let animId = null;

    if ('IntersectionObserver' in window) {
      const canvasObserver = new IntersectionObserver((entries) => {
        const visible = entries[0].isIntersecting;
        if (visible && !isVisible) {
          isVisible = true;
          lastTime = performance.now();
          if (!prefersReducedMotion && !animId) {
            animId = requestAnimationFrame(render);
          }
        } else if (!visible && isVisible) {
          isVisible = false;
          if (animId) {
            cancelAnimationFrame(animId);
            animId = null;
          }
        }
      }, { threshold: 0.04 });
      canvasObserver.observe(canvas);
    }

    function render(now) {
      if (!isVisible) {
        animId = null;
        return;
      }

      const totalSeconds = (now - t0) / 1000;
      const dt = prefersReducedMotion ? 0 : Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;

      mouse.tiltX += (mouse.tx * 0.06 - mouse.tiltX) * 0.045;
      mouse.tiltY += (mouse.ty * 0.055 - mouse.tiltY) * 0.045;

      drawBackground();
      drawDustContinuum(mouse.tiltX, mouse.tiltY);
      drawOrbitPaths(mouse.tiltX, mouse.tiltY);

      getKeplerPosition(planet, dt, mouse.tiltX, mouse.tiltY);
      getKeplerPosition(companion, dt * 0.7, mouse.tiltX, mouse.tiltY);

      // Back half of disk (z < 0)
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.theta = (p.theta + p.omega * dt) % (Math.PI * 2);
        const pt = project3D(p.r, p.theta, p.z, mouse.tiltX, mouse.tiltY);
        p.projX = pt.x;
        p.projY = pt.y;
        p.projZ = pt.z;

        if (pt.z < 0) {
          ctx.fillStyle = `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, ${p.baseAlpha * 0.65})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, p.size * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawHostStar(totalSeconds);
      drawStarPlanetInteraction(dt);
      drawPlanets();

      // Front half of disk (z >= 0)
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.projZ >= 0) {
          const alpha = Math.min(0.95, p.baseAlpha * 1.15);
          ctx.fillStyle = `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, ${alpha})`;
          ctx.beginPath();
          ctx.arc(p.projX, p.projY, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReducedMotion && isVisible) {
        animId = requestAnimationFrame(render);
      } else {
        animId = null;
      }
    }

    resize(true);

    function redrawOnce() {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }
      render(performance.now());
    }

    // Sync canvas backing dimensions immediately on container resize to prevent distortion
    if ('ResizeObserver' in window && heroSection) {
      const ro = new ResizeObserver(() => {
        resize(false);
        redrawOnce();
      });
      ro.observe(heroSection);
    }

    const handleResize = () => {
      resize(false);
      redrawOnce();
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    if (!prefersReducedMotion) {
      animId = requestAnimationFrame(render);
    } else {
      render(performance.now());
    }
  }

  /* ==========================================================================
     2. Fixed Header Scroll State and Mobile Menu
     ========================================================================== */
  const nav = document.getElementById('nav');
  if (nav) {
    const updateHeader = () => {
      nav.classList.toggle('scrolled', window.scrollY > 24);
    };
    window.addEventListener('scroll', updateHeader, { passive: true });
    updateHeader();
  }

  const menuBtn = document.getElementById('menuBtn');
  const navLinks = document.getElementById('navLinks');
  if (menuBtn && navLinks) {
    const closeMenu = () => {
      navLinks.classList.remove('open');
      if (nav) nav.classList.remove('menu-open');
      menuBtn.setAttribute('aria-expanded', 'false');
    };

    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = navLinks.classList.toggle('open');
      if (nav) nav.classList.toggle('menu-open', isOpen);
      menuBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('click', (e) => {
      if (navLinks.classList.contains('open') && nav && !nav.contains(e.target)) {
        closeMenu();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navLinks.classList.contains('open')) {
        closeMenu();
        menuBtn.focus();
      }
    });
  }

  /* ==========================================================================
     3. Understated Note Cycler (Plain Text via textContent)
     ========================================================================== */
  const statusText = document.getElementById('statusText');
  const statusBtn = document.getElementById('statusBtn');
  const studentNotes = [
    'Final year BS-MS at IISER Kolkata, currently writing my MS thesis at NISER.',
    'Mostly waiting for thermodynamic equilibrium models to converge.',
    'Moving in front of a mirror, ofc not for formal purposes.',
    'Power Forward on court, Taekwondo instructor in the dojo, room chef at night.',
    '2.5 m telescope photometrist: five percent science, ninety-five percent hoping the sky stays clear.',
    'Festival tandoor duty at 400°C counts as experimental thermodynamics.',
    'A geology major who got curious about what stars have to say about rocks.'
  ];
  let noteIndex = 0;

  if (statusText && statusBtn) {
    statusBtn.addEventListener('click', () => {
      noteIndex = (noteIndex + 1) % studentNotes.length;
      statusText.textContent = studentNotes[noteIndex];
    });
  }

  /* ==========================================================================
     4. Photography Lightbox Modal
     ========================================================================== */
  const modal = document.getElementById('photo-modal');
  const modalImg = document.getElementById('modal-img');
  const modalCap = document.getElementById('modal-cap');
  const modalClose = document.getElementById('modal-close');
  let lastTriggerBtn = null;

  if (modal && modalImg && modalCap) {
    const openModal = (btn) => {
      const fullSrc = btn.getAttribute('data-full');
      const caption = btn.getAttribute('data-caption') || '';
      const img = btn.querySelector('img');
      if (!fullSrc) return;

      lastTriggerBtn = btn;
      modalImg.src = fullSrc;
      modalImg.alt = img ? img.alt : caption;
      modalCap.textContent = caption;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      if (modalClose) modalClose.focus();
    };

    const closeModal = () => {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (lastTriggerBtn) lastTriggerBtn.focus();
    };

    document.querySelectorAll('.photo-btn').forEach((btn) => {
      btn.addEventListener('click', () => openModal(btn));
    });

    if (modalClose) modalClose.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
    });
  }

  /* ==========================================================================
     5. Scroll Spy for Active Navigation Link
     ========================================================================== */
  const sections = document.querySelectorAll('main section[id]');
  const navLinkList = document.querySelectorAll('.nav-links a[href^="#"]');
  let spyRaf = null;

  const updateScrollSpy = () => {
    let currentId = '';
    const scrollPos = window.scrollY + 140;

    sections.forEach((section) => {
      const top = section.getBoundingClientRect().top + window.scrollY;
      if (scrollPos >= top && scrollPos < top + section.offsetHeight) {
        currentId = section.getAttribute('id');
      }
    });

    navLinkList.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === `#${currentId}`);
    });
  };

  window.addEventListener('scroll', () => {
    if (!spyRaf) {
      spyRaf = requestAnimationFrame(() => {
        updateScrollSpy();
        spyRaf = null;
      });
    }
  }, { passive: true });
  updateScrollSpy();

  /* ==========================================================================
     6. Dynamic Copyright Year
     ========================================================================== */
  const yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();
})();
