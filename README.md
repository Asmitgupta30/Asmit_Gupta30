# Asmit Gupta: Personal Academic Website

Personal multi-page academic website for Asmit Gupta (final-year BS-MS dual degree student at IISER Kolkata, writing an MS thesis at NISER).

Hosted via GitHub Pages: `https://asmitgupta30.github.io/Asmit_Gupta30/`

## Pages

- `index.html`: Full-viewport Star-Planet Magnetic Interaction simulation (GJ 486 / GJ 486b) with switchable Sub-Alfvénic (Alfvén wings) and Super-Alfvénic (bow shock and magnetotail) regimes, drag-to-tilt viewing plane, dynamic `0.01 AU` scale ruler, and site directory.
- `about.html`: Introduction (`Astro-geo-chem?`), academic summary, and campus photograph.
- `research.html`: Research appointments at NISER, PRL Mt. Abu Observatory, TIFR Mumbai, and IISc Bengaluru.
- `writing.html`: Accepted *ApJ* article (Harshit Krishna*, Asmit Gupta*, joint first authors) with single DOI link, submitted manuscripts, and conference talks (including ASI February 2027).
- `code.html`: Interactive planet formation to cutaway interior visualizer (`assets/js/planet-evo.js`), Project ALFEVEN, ExoHab and ExoTide v1.1, Auto-Photometry FITS Pipeline, Petrology Visualizer Suite, and interactive 3D ΔG(P, T) wave and convex optimization visualizer (`assets/js/gibbs-sim.js`).
- `life.html`: Basketball, Taekwondo instruction, teaching, cricket, dance, and cooking.
- `recipes.html`: Kinda My Recipes, featuring House of Delhi-casies (draft slots ready for real write-ups).
- `photography.html`: Multi-album photography viewer driven by `assets/js/albums.js` with keyboard-accessible lightbox navigation.
- `contact.html`: Email, GitHub, LinkedIn, and link to `cv.html`.
- `cv.html`: Printable web CV; restricted PDF hosted on Google Drive.

## Adding Photography Albums

Edit `ALBUMS` inside `assets/js/albums.js` and drop new images under `assets/images/gallery/`.

## Local Preview

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.
