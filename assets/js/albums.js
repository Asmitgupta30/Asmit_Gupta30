/* ==========================================================================
   Asmit Gupta — Photography Albums Engine
   To add a new album or photo, just append an entry to ALBUMS below.
   ========================================================================== */

(function () {
  'use strict';

  const ALBUMS = [
    {
      id: 'skies',
      title: 'Skies and Light',
      subtitle: 'Evenings, clouds, and the occasional moon that actually cleared the horizon.',
      cover: 'assets/images/gallery/moonlit-serenity.jpg',
      coverAlt: 'Bright moon breaking through dark evening clouds',
      photos: [
        {
          src: 'assets/images/gallery/moonlit-serenity.jpg',
          caption: 'Moon through low cloud cover',
          alt: 'Bright moon breaking through dark evening clouds',
          width: 4032,
          height: 2268
        },
        {
          src: 'assets/images/gallery/sunset-reverie.jpg',
          caption: 'Dusk over the shoreline',
          alt: 'Golden orange sunset over dark ocean waves with a seated silhouette',
          width: 2268,
          height: 4032
        },
        {
          src: 'assets/images/gallery/twilight-tranquility.jpg',
          caption: 'Window frame sunset',
          alt: 'Orange horizon glimpsed through a slightly dusty campus window frame',
          width: 2268,
          height: 4032
        }
      ]
    },
    {
      id: 'campus',
      title: 'Campus and Transit',
      subtitle: 'Quiet roads after lecture hours and loud platforms on the way somewhere else.',
      cover: 'assets/images/gallery/urban-perspectives.jpg',
      coverAlt: 'Red train beside a busy platform beneath a suspension bridge',
      photos: [
        {
          src: 'assets/images/gallery/urban-perspectives.jpg',
          caption: 'Platform wait under the bridge',
          alt: 'Red train beside a busy railway platform beneath a tall suspension bridge',
          width: 2268,
          height: 2900
        },
        {
          src: 'assets/images/gallery/natures-canvas.jpg',
          caption: 'Evening road between buildings',
          alt: 'Empty campus road lined with trees beneath a warm grey dusk sky',
          width: 2143,
          height: 2857
        }
      ]
    },
    {
      id: 'rocks',
      title: 'Rocks and Textures',
      subtitle: 'What happens when a geology major cannot leave a pebble alone.',
      cover: 'assets/images/gallery/enigmatic-elements.jpg',
      coverAlt: 'Veined reddish silicate cobble held in hand',
      photos: [
        {
          src: 'assets/images/gallery/enigmatic-elements.jpg',
          caption: 'Veined silicate pebble',
          alt: 'Hand holding a rounded reddish rock crossed by white and green mineral veins',
          width: 2268,
          height: 4032
        },
        {
          src: 'assets/images/research/quartzarenite-sample.jpg',
          caption: 'Silicate texture study',
          alt: 'Swirled ochre and dark blue mineral-like abstract fluid texture',
          width: 6000,
          height: 4000
        }
      ]
    }
  ];

  const indexView = document.getElementById('albumsIndex');
  const albumView = document.getElementById('albumDetail');
  const albumTitle = document.getElementById('albumTitle');
  const albumSubtitle = document.getElementById('albumSubtitle');
  const albumGrid = document.getElementById('albumGrid');
  const backBtn = document.getElementById('backToAlbums');

  const modal = document.getElementById('photo-modal');
  const modalImg = document.getElementById('modal-img');
  const modalCap = document.getElementById('modal-cap');
  const modalClose = document.getElementById('modal-close');
  const modalPrev = document.getElementById('modal-prev');
  const modalNext = document.getElementById('modal-next');

  if (!indexView || !albumView || !albumGrid) return;

  let activeAlbum = null;
  let activeIndex = 0;
  let lastTrigger = null;

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function renderIndex() {
    clearNode(indexView);
    ALBUMS.forEach((album) => {
      const card = document.createElement('article');
      card.className = 'album-card';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'album-trigger';
      btn.addEventListener('click', () => {
        window.location.hash = album.id;
      });

      const img = document.createElement('img');
      img.src = album.cover;
      img.alt = album.coverAlt;
      img.loading = 'lazy';

      const meta = document.createElement('div');
      meta.className = 'album-meta';

      const h2 = document.createElement('h2');
      h2.textContent = album.title;

      const count = document.createElement('span');
      count.className = 'album-count';
      const n = album.photos.length;
      count.textContent = n === 1 ? '1 photograph' : `${n} photographs`;

      const desc = document.createElement('p');
      desc.textContent = album.subtitle;

      meta.appendChild(h2);
      meta.appendChild(count);
      meta.appendChild(desc);

      btn.appendChild(img);
      btn.appendChild(meta);
      card.appendChild(btn);
      indexView.appendChild(card);
    });
  }

  function showModalPhoto(idx) {
    if (!activeAlbum || !modalImg || !modalCap) return;
    const total = activeAlbum.photos.length;
    activeIndex = (idx + total) % total;
    const item = activeAlbum.photos[activeIndex];
    modalImg.src = item.src;
    modalImg.alt = item.alt;
    modalCap.textContent = `${item.caption} (${activeIndex + 1} of ${total})`;
  }

  function openModal(idx, trigger) {
    if (!modal || !activeAlbum) return;
    lastTrigger = trigger;
    showModalPhoto(idx);
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (modalClose) modalClose.focus();
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastTrigger) lastTrigger.focus();
  }

  function renderAlbum(album) {
    activeAlbum = album;
    if (albumTitle) albumTitle.textContent = album.title;
    if (albumSubtitle) albumSubtitle.textContent = album.subtitle;

    clearNode(albumGrid);
    album.photos.forEach((photo, idx) => {
      const fig = document.createElement('figure');
      fig.className = 'photo-figure';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'photo-btn';
      btn.setAttribute('aria-label', `Open ${photo.caption}`);
      btn.addEventListener('click', () => openModal(idx, btn));

      const img = document.createElement('img');
      img.src = photo.src;
      img.alt = photo.alt;
      img.width = photo.width;
      img.height = photo.height;
      img.loading = 'lazy';

      const cap = document.createElement('figcaption');
      cap.textContent = photo.caption;

      btn.appendChild(img);
      fig.appendChild(btn);
      fig.appendChild(cap);
      albumGrid.appendChild(fig);
    });

    indexView.hidden = true;
    albumView.hidden = false;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function showIndex() {
    activeAlbum = null;
    indexView.hidden = false;
    albumView.hidden = true;
  }

  function syncFromHash() {
    const id = window.location.hash.replace('#', '').trim();
    const match = ALBUMS.find((a) => a.id === id);
    if (match) renderAlbum(match);
    else showIndex();
  }

  if (backBtn) {
    backBtn.addEventListener('click', () => {
      if (window.location.hash) {
        history.pushState(null, '', window.location.pathname);
      }
      showIndex();
    });
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalPrev) modalPrev.addEventListener('click', () => showModalPhoto(activeIndex - 1));
  if (modalNext) modalNext.addEventListener('click', () => showModalPhoto(activeIndex + 1));

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (!modal || !modal.classList.contains('open')) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'ArrowLeft') showModalPhoto(activeIndex - 1);
    if (e.key === 'ArrowRight') showModalPhoto(activeIndex + 1);
  });

  window.addEventListener('hashchange', syncFromHash);

  renderIndex();
  syncFromHash();
})();
