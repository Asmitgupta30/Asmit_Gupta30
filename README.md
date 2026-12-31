# Asmit Gupta — Personal Academic Website

Personal academic website for **Asmit Gupta** (final-year BS-MS dual degree student at IISER Kolkata, writing an MS thesis at NISER).

Hosted via GitHub Pages: `https://asmitgupta30.github.io/Asmit_Gupta30/`

## Features

- **Full-Viewport Orbital Simulation (`#field`)**:
  - Scales fluidly across laptops, widescreen monitors, tablets, and portrait phones (`100svh` / `100dvh`).
  - Renders a deep background starfield, tilted Keplerian protoplanetary disk with a cleared gap along GJ 486b's orbit, host M-dwarf star with limb darkening and coronal arches, rocky super-Earth GJ 486b with terminator shadow, and swept-back magnetic flux lines (Alfvén wings).
  - Includes a dynamically scaled `0.01 AU` ruler linked to GJ 486b's orbital radius (`0.01734 AU`, `P = 1.467 d`).
  - Automatically pauses when scrolled out of view and respects `prefers-reduced-motion`.
- **Clean Editorial Layout**:
  - Single scientific sans-serif family (`IBM Plex Sans`), open hairline-ruled sections, zero nested cards, zero decorative badges or fade-in delays.
  - Natural aspect-ratio photography gallery with keyboard-accessible lightbox modal.
- **Content**:
  - **About (`Astro-geo-chem?`)**: Personal introduction and academic overview.
  - **Research Experience**: NISER Bhubaneswar, PRL Mt. Abu Observatory, TIFR Mumbai, and IISc Bengaluru (all roles listed as Researcher).
  - **Publications and Talks**: Accepted *ApJ* paper (Harshit Krishna*, Asmit Gupta*, joint first authors) with single DOI link (`10.3847/1538-4357/ae9ba8`), working manuscripts, and talks/symposia.
  - **Code and Pipelines**: Project ALFEVEN, ExoHab and ExoTide v1.1, Auto-Photometry FITS Pipeline, and Petrology Visualizer Suite.
  - **Outside the Lab**: Basketball, Taekwondo instruction, mentoring, cricket, dance, and photography.
  - **Curriculum Vitae**: Official PDF (`cv.pdf`) linked from the top-right navigation bar; web CV (`cv.html`) linked from the contact section at the bottom of the page.

## Local Preview

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.
