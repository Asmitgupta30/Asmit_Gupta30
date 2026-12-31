/* ==========================================================================
   Asmit Gupta — Shared Site Interactions
   Navigation menu, header scroll state, home status note cycler, and footer year
   ========================================================================== */

(function () {
  'use strict';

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

  // Understated home-page status note cycler
  const statusText = document.getElementById('statusText');
  const statusBtn = document.getElementById('statusBtn');
  if (statusText && statusBtn) {
    const notes = [
      'Final year BS-MS at IISER Kolkata, writing my MS thesis at NISER.',
      'Currently negotiating with thermodynamic equilibrium models that refuse to agree.',
      'Moving in front of a mirror, ofc not for formal purposes.',
      'Power Forward on court, Taekwondo instructor in the dojo, room cook after midnight.',
      'Optical photometry at 2.5 m: ten percent reduction, ninety percent negotiating with clouds.',
      'Festival tandoor duty at 400 C counts as applied high-temperature geochemistry.'
    ];
    let idx = 0;
    statusBtn.addEventListener('click', () => {
      idx = (idx + 1) % notes.length;
      statusText.textContent = notes[idx];
    });
  }

  const yr = document.getElementById('yr');
  if (yr) yr.textContent = String(new Date().getFullYear());
})();
