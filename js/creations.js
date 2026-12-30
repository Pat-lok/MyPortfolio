/* ==========================================================
   Saba — Portfolio: Creations page
   - Tabs: 3D Animation / Game / Others
   - Video cards: muted hover preview; click/tap opens project modal
   - Audio: only Audio = Yes projects play sound, and only after click/tap
   - Modal videos: looped, no play button, no native controls;
     Game + Music Video categories get a draggable seek line
   - Gallery projects: modal gallery with arrows, dots, neighbour preload
     and an image-loading shimmer/spinner
   - Modal closes via close button, backdrop, or Escape
   ========================================================== */
(function () {
  'use strict';

  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('[role="tabpanel"]'));
  var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  var rows = Array.prototype.slice.call(document.querySelectorAll('.cards-row'));

  /* ---------- Modal element references ---------- */
  var modal = document.getElementById('project-modal');
  var dialog = modal ? modal.querySelector('.modal__dialog') : null;
  var modalMedia = modal ? modal.querySelector('.modal__media') : null;
  var modalVideo = modal ? modal.querySelector('.modal__video') : null;
  var modalImage = modal ? modal.querySelector('.modal__image') : null;
  var modalClose = modal ? modal.querySelector('.modal__close') : null;
  var modalTag = modal ? modal.querySelector('.modal__tag') : null;
  var modalTitle = modal ? modal.querySelector('.modal__title') : null;
  var modalDesc = modal ? modal.querySelector('.modal__desc') : null;
  var modalSoftwareRow = modal ? modal.querySelector('#modal-row-software') : null;
  var modalSoftware = modal ? modal.querySelector('#modal-software') : null;
  var modalCategoryRow = modal ? modal.querySelector('#modal-row-category') : null;
  var modalCategory = modal ? modal.querySelector('#modal-category') : null;
  var modalCategoryIcon = modal ? modal.querySelector('#modal-category-icon') : null;
  var modalTypeRow = modal ? modal.querySelector('#modal-row-type') : null;
  var modalType = modal ? modal.querySelector('#modal-type') : null;
  var modalSource = modal ? modal.querySelector('#modal-source') : null;
  var modalSourceLink = modal ? modal.querySelector('#modal-source-link') : null;
  var modalSourcePlain = modal ? modal.querySelector('#modal-source-plain') : null;
  var modalRelated = modal ? modal.querySelector('#modal-related') : null;
  var modalRelatedTitle = modal ? modal.querySelector('#modal-related-title') : null;
  var modalRelatedRow = modal ? modal.querySelector('#modal-related-row') : null;
  var modalSeek = modal ? modal.querySelector('#modal-seek') : null;
  var modalSeekInput = modal ? modal.querySelector('#modal-seek-input') : null;
  var galleryPrev = modal ? modal.querySelector('.gallery__arrow--prev') : null;
  var galleryNext = modal ? modal.querySelector('.gallery__arrow--next') : null;
  var galleryDots = modal ? modal.querySelector('.gallery__dots') : null;

  var PANEL_META = {
    'panel-animation': { tag: 'Animation', related: 'Related Animations' },
    'panel-game': { tag: 'Game', related: 'Related Games' },
    'panel-others': { tag: 'Multimedia', related: 'Related Multimedia' }
  };

  var isOpen = false;
  var activeCard = null;
  var lastTrigger = null;
  var galleryState = null;
  var videoState = {
    card: null,
    wantsSeek: false,
    seeking: false,
    pendingSeek: null
  };

  /* ---------- Helpers ---------- */
  function safePlay(video, onFail) {
    var attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') {
      attempt.catch(function () {
        // Autoplay/abort errors are expected when the pointer leaves or the
        // modal closes mid-load; let callers clear their loading state.
        if (typeof onFail === 'function') onFail();
      });
    }
  }

  function setLoading(card, loading) {
    if (!card || card.getAttribute('data-kind') !== 'video') return;
    card.classList.toggle('is-loading', !!loading);
  }

  function setImageLoading(card, loading) {
    if (!card) return;
    card.classList.toggle('is-image-loading', !!loading);
    var media = card._media || card.querySelector('.card__media');
    if (!media) return;
    if (loading) media.setAttribute('aria-busy', 'true');
    else media.removeAttribute('aria-busy');
  }

  function normalizeText(value) {
    return (value || '').replace(/\s+/g, ' ').trim();
  }

  function normalizeKey(value) {
    return normalizeText(value).toLowerCase();
  }

  function getPanelId(card) {
    var panel = card && card.closest ? card.closest('.tab-panel') : null;
    return panel ? panel.id : '';
  }

  /* ---------- Tab switching ---------- */
  function activateTab(tab, updateHash) {
    closeModal();

    tabs.forEach(function (t) {
      var selected = t === tab;
      t.classList.toggle('is-active', selected);
      t.setAttribute('aria-selected', selected ? 'true' : 'false');
      t.tabIndex = selected ? 0 : -1;
    });

    panels.forEach(function (panel) {
      panel.hidden = panel.id !== tab.getAttribute('aria-controls');
    });

    if (updateHash) {
      var name = tab.id.replace('tab-', '');
      try {
        if (name === 'animation') {
          history.replaceState(null, '', location.pathname + location.search);
        } else {
          history.replaceState(null, '', '#' + name);
        }
      } catch (err) { /* some browsers block history updates on file:// */ }
    }
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      activateTab(tab, true);
    });

    tab.addEventListener('keydown', function (event) {
      var next = null;
      if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
      else if (event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
      else if (event.key === 'Home') next = tabs[0];
      else if (event.key === 'End') next = tabs[tabs.length - 1];
      if (!next) return;
      event.preventDefault();
      next.focus();
      activateTab(next, true);
    });
  });

  function tabFromHash() {
    var name = (location.hash || '').replace('#', '').toLowerCase();
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].id === 'tab-' + name) return tabs[i];
    }
    return null;
  }

  var initialTab = tabFromHash();
  if (initialTab && !initialTab.classList.contains('is-active')) {
    activateTab(initialTab, false);
  }

  window.addEventListener('hashchange', function () {
    var tab = tabFromHash();
    if (tab) activateTab(tab, false);
  });

  /* ---------- Card thumbnails + loading state ---------- */
  cards.forEach(function (card) {
    var thumb = card.querySelector('.card__thumb');
    if (!thumb) return;
    card._thumb = thumb;

    if (!thumb.complete || !thumb.naturalWidth) {
      if (!thumb.complete) setImageLoading(card, true);
      else setImageLoading(card, false);
    }

    var finishThumb = function () { setImageLoading(card, false); };
    thumb.addEventListener('load', finishThumb);
    thumb.addEventListener('error', finishThumb);
  });

  /* ---------- Card video hover preview (muted) ---------- */
  function getVideo(card) {
    if (card._video) return card._video;

    var media = card.querySelector('.card__media');
    var trigger = card.querySelector('.card__trigger');
    var video = document.createElement('video');
    card._media = media;

    video.className = 'card__video';
    video.src = card.getAttribute('data-video');
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('muted', '');
    video.setAttribute('aria-hidden', 'true');
    video.preload = 'auto';
    video.tabIndex = -1;
    if ('disablePictureInPicture' in video) video.disablePictureInPicture = true;

    // Reveal the video only once a frame is actually available, so the
    // thumbnail stays visible instead of a black box while it buffers.
    var markFrame = function () {
      card.classList.add('has-frame');
      setLoading(card, false);
    };
    video.addEventListener('loadeddata', markFrame);
    video.addEventListener('playing', markFrame);
    video.addEventListener('canplay', function () { setLoading(card, false); });
    video.addEventListener('seeked', function () { setLoading(card, false); });
    video.addEventListener('waiting', function () {
      if (card.classList.contains('is-previewing')) setLoading(card, true);
    });
    video.addEventListener('seeking', function () {
      if (video.readyState < 3) setLoading(card, true);
    });
    video.addEventListener('error', function () {
      // If a video cannot load, keep showing the thumbnail.
      card.classList.remove('is-previewing', 'has-frame', 'is-loading');
      video.style.display = 'none';
    });

    media.insertBefore(video, trigger);
    card._video = video;
    return video;
  }

  function startPreview(card) {
    if (isOpen || card.classList.contains('is-previewing')) return;
    var video = getVideo(card);
    video.muted = true;
    video.defaultMuted = true;
    try { video.currentTime = 0; } catch (err) { /* not ready yet */ }
    card.classList.add('is-previewing');
    if (!card.classList.contains('has-frame')) setLoading(card, true);
    safePlay(video, function () {
      if (!isOpen) {
        card.classList.remove('is-previewing');
        setLoading(card, false);
      }
    });
  }

  function stopPreview(card) {
    card.classList.remove('is-previewing');
    setLoading(card, false);
    if (!card._video) return;
    card._video.pause();
    card._video.muted = true;
    card._video.defaultMuted = true;
    try { card._video.currentTime = 0; } catch (err) { /* ignore */ }
  }

  cards.forEach(function (card) {
    if (card.getAttribute('data-kind') !== 'video') return;

    card.addEventListener('mouseenter', function () {
      if (canHover.matches && !rowDrag && !isOpen) startPreview(card);
    });

    card.addEventListener('mouseleave', function () {
      if (isOpen && activeCard === card) return;
      stopPreview(card);
    });
  });

  /* ---------- Modal seek line ---------- */
  function setSeekVisual(seek, percent) {
    percent = Math.max(0, Math.min(100, percent));
    seek.style.setProperty('--seek', percent + '%');
    seek.value = percent;
  }

  function syncModalSeek() {
    if (!modalSeekInput || !modalVideo) return;
    if (!videoState.wantsSeek || videoState.seeking) return;
    if (!isFinite(modalVideo.duration) || modalVideo.duration <= 0) {
      setSeekVisual(modalSeekInput, 0);
      return;
    }
    setSeekVisual(modalSeekInput, (modalVideo.currentTime / modalVideo.duration) * 100);
  }

  if (modalSeekInput) {
    modalSeekInput.addEventListener('input', function () {
      var percent = parseFloat(modalSeekInput.value);
      videoState.seeking = true;
      videoState.pendingSeek = percent;
      setSeekVisual(modalSeekInput, percent);
      if (modalVideo && isFinite(modalVideo.duration) && modalVideo.duration > 0) {
        try { modalVideo.currentTime = (percent / 100) * modalVideo.duration; } catch (err) { /* ignore */ }
      }
    });
    var endSeek = function () { videoState.seeking = false; };
    modalSeekInput.addEventListener('change', endSeek);
    modalSeekInput.addEventListener('pointerup', endSeek);
    modalSeekInput.addEventListener('pointercancel', endSeek);
    modalSeekInput.addEventListener('keyup', endSeek);
  }

  /* ---------- Modal video ---------- */
  function markModalVideoFrame() {
    if (!modalMedia) return;
    modalMedia.classList.add('has-frame');
    modalMedia.classList.remove('is-loading', 'is-buffering');
    modalMedia.removeAttribute('aria-busy');
  }

  function applyModalVideoFit() {
    if (!modalMedia || !modalVideo) return;
    var w = modalVideo.videoWidth;
    var h = modalVideo.videoHeight;
    var portrait = w > 0 && h > 0 && (w / h) < 1.05;
    modalMedia.classList.toggle('is-portrait', portrait);
  }

  function showModalVideoFallback() {
    if (!modalMedia || !modalVideo || !activeCard) return;
    var thumb = activeCard.querySelector('.card__thumb');
    modalMedia.classList.remove('is-loading', 'is-buffering', 'has-frame', 'is-gallery');
    modalMedia.removeAttribute('aria-busy');
    modalVideo.hidden = true;
    if (modalSeek) modalSeek.hidden = true;
    if (modalImage && thumb) {
      modalImage.src = thumb.getAttribute('src');
      modalImage.alt = activeCard.getAttribute('data-title') || '';
      modalImage.hidden = false;
    }
  }

  if (modalVideo) {
    modalVideo.addEventListener('loadeddata', function () {
      if (!isOpen || videoState.card !== activeCard) return;
      markModalVideoFrame();
    });
    modalVideo.addEventListener('playing', function () {
      if (!isOpen || videoState.card !== activeCard) return;
      markModalVideoFrame();
      modalMedia.classList.remove('is-buffering');
    });
    modalVideo.addEventListener('waiting', function () {
      if (!isOpen || videoState.card !== activeCard) return;
      if (modalMedia.classList.contains('has-frame')) {
        modalMedia.classList.add('is-buffering');
      } else {
        modalMedia.classList.add('is-loading');
      }
    });
    modalVideo.addEventListener('loadedmetadata', function () {
      if (!isOpen || videoState.card !== activeCard) return;
      applyModalVideoFit();
      if (videoState.pendingSeek != null && isFinite(modalVideo.duration) && modalVideo.duration > 0) {
        var pending = videoState.pendingSeek;
        videoState.pendingSeek = null;
        try { modalVideo.currentTime = (pending / 100) * modalVideo.duration; } catch (err) { /* ignore */ }
      }
      syncModalSeek();
    });
    modalVideo.addEventListener('timeupdate', function () {
      if (!isOpen || videoState.card !== activeCard) return;
      syncModalSeek();
    });
    modalVideo.addEventListener('seeked', function () {
      if (!isOpen || videoState.card !== activeCard) return;
      modalMedia.classList.remove('is-loading', 'is-buffering');
      if (modalVideo.readyState >= 2) markModalVideoFrame();
    });
    modalVideo.addEventListener('error', function () {
      if (!isOpen || videoState.card !== activeCard) return;
      if (!modalVideo.getAttribute('src')) return;
      showModalVideoFallback();
    });
  }

  function openModalVideo(card) {
    galleryState = null;
    videoState.card = card;
    videoState.seeking = false;
    videoState.pendingSeek = null;

    var panelId = getPanelId(card);
    var category = normalizeKey(card.getAttribute('data-category'));
    var wantsSeek = panelId === 'panel-game' || category === 'music video';
    videoState.wantsSeek = wantsSeek;

    var wantsAudio = card.getAttribute('data-audio') === 'true';
    var url = card.getAttribute('data-video');

    modalMedia.classList.remove('is-gallery', 'is-portrait', 'has-frame', 'is-buffering');
    modalMedia.classList.add('is-loading');
    modalMedia.setAttribute('aria-busy', 'true');

    if (modalImage) {
      modalImage.hidden = true;
      modalImage.removeAttribute('src');
    }

    modalVideo.hidden = false;
    modalVideo.loop = true;
    modalVideo.controls = false;
    modalVideo.playsInline = true;
    modalVideo.setAttribute('playsinline', '');
    modalVideo.muted = !wantsAudio;
    modalVideo.defaultMuted = !wantsAudio;
    if (wantsAudio) modalVideo.removeAttribute('muted');
    else modalVideo.setAttribute('muted', '');

    if (galleryPrev) galleryPrev.hidden = true;
    if (galleryNext) galleryNext.hidden = true;
    if (galleryDots) {
      galleryDots.hidden = true;
      galleryDots.innerHTML = '';
    }

    if (modalSeek) modalSeek.hidden = !wantsSeek;
    if (modalSeekInput) {
      modalSeekInput.setAttribute('aria-label', 'Seek through ' + (card.getAttribute('data-title') || 'project') + ' video');
      setSeekVisual(modalSeekInput, 0);
    }

    modalVideo.src = url;
    modalVideo.load();

    safePlay(modalVideo, function () {
      if (!isOpen || videoState.card !== card) return;
      if (!modalVideo.muted) {
        // Browser blocked sound: retry muted so the project still plays.
        modalVideo.muted = true;
        modalVideo.defaultMuted = true;
        modalVideo.setAttribute('muted', '');
        safePlay(modalVideo, function () {
          if (isOpen && videoState.card === card) showModalVideoFallback();
        });
      } else {
        showModalVideoFallback();
      }
    });
  }

  /* ---------- Modal gallery ---------- */
  function cacheGalleryRatio(index, width, height) {
    if (!galleryState || !width || !height) return;
    galleryState.ratios[index] = { width: width, height: height };
  }

  function updateGalleryDots() {
    if (!galleryState || !galleryDots) return;
    var dots = galleryDots.children;
    for (var i = 0; i < dots.length; i++) {
      if (i === galleryState.index) dots[i].setAttribute('aria-current', 'true');
      else dots[i].removeAttribute('aria-current');
    }
  }

  function finishGalleryLoad() {
    if (!modalMedia) return;
    modalMedia.classList.remove('is-loading');
    modalMedia.removeAttribute('aria-busy');
  }

  function preloadGalleryNeighbours() {
    var g = galleryState;
    if (!g || g.count < 2) return;
    [1, -1].forEach(function (offset) {
      var index = ((g.index + offset) % g.count + g.count) % g.count;
      if (index === g.index || g.preloads[index]) return;
      var preload = new Image();
      g.preloads[index] = preload;
      preload.addEventListener('load', function () {
        if (galleryState !== g) return;
        cacheGalleryRatio(index, preload.naturalWidth, preload.naturalHeight);
      });
      preload.src = g.images[index];
    });
  }

  function showGallerySlide(index) {
    var g = galleryState;
    if (!g || !g.count || !modalImage || !modalMedia) return;

    index = ((index % g.count) + g.count) % g.count;
    g.index = index;
    var url = g.images[index];
    var title = activeCard ? (activeCard.getAttribute('data-title') || 'Project') : 'Project';

    modalImage.alt = title + ' — image ' + (index + 1) + ' of ' + g.count;
    modalMedia.classList.add('is-loading');
    modalMedia.setAttribute('aria-busy', 'true');
    updateGalleryDots();
    preloadGalleryNeighbours();

    var seq = (g.loadSeq || 0) + 1;
    g.loadSeq = seq;

    function swapIn() {
      if (galleryState !== g || g.loadSeq !== seq || g.index !== index) return;
      if (modalImage.getAttribute('src') === url && modalImage.complete && modalImage.naturalWidth) {
        cacheGalleryRatio(index, modalImage.naturalWidth, modalImage.naturalHeight);
        finishGalleryLoad();
        return;
      }
      // The visible image is hidden by .is-loading until this one is ready.
      modalImage.src = url;
    }

    var cached = g.preloads ? g.preloads[index] : null;
    if (cached && cached.complete) {
      if (cached.naturalWidth) cacheGalleryRatio(index, cached.naturalWidth, cached.naturalHeight);
      swapIn();
      return;
    }

    var loader = cached || new Image();
    if (!g.preloads) g.preloads = [];
    g.preloads[index] = loader;
    loader.onload = function () {
      if (galleryState !== g || g.loadSeq !== seq || g.index !== index) return;
      cacheGalleryRatio(index, loader.naturalWidth, loader.naturalHeight);
      swapIn();
    };
    loader.onerror = function () {
      if (galleryState !== g || g.loadSeq !== seq || g.index !== index) return;
      swapIn();
    };
    if (loader.getAttribute('src') !== url) loader.src = url;
  }

  if (modalImage) {
    modalImage.addEventListener('load', function () {
      if (!isOpen || !galleryState) return;
      var g = galleryState;
      if (modalImage.getAttribute('src') !== g.images[g.index]) return;
      cacheGalleryRatio(g.index, modalImage.naturalWidth, modalImage.naturalHeight);
      finishGalleryLoad();
    });
    modalImage.addEventListener('error', function () {
      if (!isOpen || !galleryState) return;
      var g = galleryState;
      if (modalImage.getAttribute('src') !== g.images[g.index]) return;
      finishGalleryLoad();
    });
  }

  if (galleryPrev) {
    galleryPrev.addEventListener('click', function () {
      if (galleryState) showGallerySlide(galleryState.index - 1);
    });
  }
  if (galleryNext) {
    galleryNext.addEventListener('click', function () {
      if (galleryState) showGallerySlide(galleryState.index + 1);
    });
  }

  function openModalGallery(card) {
    var source = card.querySelector('.card__media');
    var images = [];
    if (source) {
      try { images = JSON.parse(source.getAttribute('data-gallery')) || []; } catch (err) { images = []; }
    }
    if (!images.length) {
      var thumb = card.querySelector('.card__thumb');
      if (thumb) images = [thumb.getAttribute('src')];
    }

    galleryState = {
      card: card,
      images: images,
      index: 0,
      ratios: [],
      preloads: [],
      loadSeq: 0,
      count: images.length
    };
    videoState.card = null;
    videoState.wantsSeek = false;

    modalMedia.classList.add('is-gallery');
    modalMedia.classList.remove('is-portrait', 'has-frame', 'is-buffering');
    if (modalSeek) modalSeek.hidden = true;
    modalVideo.hidden = true;

    modalImage.classList.remove('is-sideways');
    modalImage.hidden = false;
    modalImage.removeAttribute('src');

    var showNav = images.length > 1;
    if (galleryPrev) galleryPrev.hidden = !showNav;
    if (galleryNext) galleryNext.hidden = !showNav;
    if (galleryDots) {
      galleryDots.innerHTML = '';
      galleryDots.hidden = !showNav;
      if (showNav) {
        images.forEach(function (_, index) {
          var dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'gallery__dot';
          dot.setAttribute('aria-label', 'Go to image ' + (index + 1) + ' of ' + images.length);
          dot.addEventListener('click', function () { showGallerySlide(index); });
          galleryDots.appendChild(dot);
        });
      }
    }

    if (!images.length) {
      modalMedia.classList.remove('is-loading');
      modalMedia.removeAttribute('aria-busy');
      return;
    }
    showGallerySlide(0);
  }

  /* ---------- Modal content ---------- */
  function resetModalMedia() {
    videoState.card = null;
    videoState.wantsSeek = false;
    videoState.seeking = false;
    videoState.pendingSeek = null;
    galleryState = null;

    if (modalVideo) {
      try { modalVideo.pause(); } catch (err) { /* ignore */ }
      modalVideo.removeAttribute('src');
      try { modalVideo.load(); } catch (err) { /* ignore */ }
      modalVideo.hidden = true;
      modalVideo.muted = true;
      modalVideo.defaultMuted = true;
      modalVideo.controls = false;
      modalVideo.removeAttribute('autoplay');
    }
    if (modalImage) {
      modalImage.hidden = true;
      modalImage.removeAttribute('src');
      modalImage.classList.remove('is-sideways');
      modalImage.alt = '';
    }
    if (modalMedia) {
      modalMedia.classList.remove('is-loading', 'is-buffering', 'has-frame', 'is-gallery', 'is-portrait');
      modalMedia.removeAttribute('aria-busy');
    }
    if (modalSeek) modalSeek.hidden = true;
    if (galleryPrev) galleryPrev.hidden = true;
    if (galleryNext) galleryNext.hidden = true;
    if (galleryDots) {
      galleryDots.hidden = true;
      galleryDots.innerHTML = '';
    }
  }

  function setMetaRow(row, textEl, label, value) {
    if (!row || !textEl) return;
    if (value) {
      textEl.textContent = label + ': ' + value;
      row.hidden = false;
    } else {
      row.hidden = true;
    }
  }

  function fillModalInfo(card) {
    var panelId = getPanelId(card);
    var meta = PANEL_META[panelId] || { tag: 'Project', related: 'Related Projects' };

    if (modalTag) modalTag.textContent = meta.tag;
    if (modalRelatedTitle) modalRelatedTitle.textContent = meta.related;

    var title = card.getAttribute('data-title');
    if (!title) {
      var titleEl = card.querySelector('.card__title');
      title = titleEl ? titleEl.textContent : 'Project';
    }
    if (modalTitle) modalTitle.textContent = title;

    var descEl = card.querySelector('.card__desc');
    var desc = descEl ? normalizeText(descEl.textContent) : '';
    if (modalDesc) {
      modalDesc.textContent = desc;
      modalDesc.hidden = !desc;
    }

    var software = normalizeText(card.getAttribute('data-software'));
    var category = normalizeText(card.getAttribute('data-category'));
    var type = normalizeText(card.getAttribute('data-type'));

    setMetaRow(modalSoftwareRow, modalSoftware, 'Software', software);
    setMetaRow(modalCategoryRow, modalCategory, 'Category', category);
    setMetaRow(modalTypeRow, modalType, 'Type', type);

    if (modalCategoryIcon) {
      var icon = card.getAttribute('data-category-icon');
      if (icon) modalCategoryIcon.src = icon;
    }

    var sourceName = normalizeText(card.getAttribute('data-source-name'));
    var sourceUrl = normalizeText(card.getAttribute('data-source-url'));
    if (modalSource) {
      if (!sourceName) {
        modalSource.hidden = true;
      } else {
        modalSource.hidden = false;
        if (modalSourceLink && modalSourcePlain) {
          if (sourceUrl) {
            modalSourceLink.href = sourceUrl;
            modalSourceLink.textContent = sourceName;
            modalSourceLink.hidden = false;
            modalSourcePlain.hidden = true;
          } else {
            modalSourceLink.hidden = true;
            modalSourceLink.removeAttribute('href');
            modalSourcePlain.textContent = sourceName;
            modalSourcePlain.hidden = false;
          }
        }
      }
    }
  }

  function renderRelated(card) {
    if (!modalRelatedRow) return;
    modalRelatedRow.innerHTML = '';

    var panelId = getPanelId(card);
    var category = normalizeKey(card.getAttribute('data-category'));
    var sameCategory = [];
    var otherCategory = [];

    cards.forEach(function (c) {
      if (c === card || getPanelId(c) !== panelId) return;
      if (normalizeKey(c.getAttribute('data-category')) === category) sameCategory.push(c);
      else otherCategory.push(c);
    });

    var related = sameCategory.concat(otherCategory).slice(0, 5);
    if (modalRelated) modalRelated.hidden = related.length === 0;

    related.forEach(function (rel) {
      var thumb = rel.querySelector('.card__thumb');
      var title = rel.getAttribute('data-title') || 'Project';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'modal__related-card';
      btn.setAttribute('aria-label', 'View ' + title);

      var img = document.createElement('img');
      img.className = 'modal__related-img';
      if (thumb) {
        img.src = thumb.getAttribute('src');
        if (thumb.classList.contains('card__thumb--sideways')) {
          img.classList.add('modal__related-img--sideways');
        }
      }
      img.alt = '';
      img.width = 168;
      img.height = 110;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.draggable = false;

      btn.appendChild(img);
      btn.addEventListener('click', function () { openModal(rel); });
      modalRelatedRow.appendChild(btn);
    });
  }

  /* ---------- Modal open / close ---------- */
  function lockScroll() {
    var gap = window.innerWidth - document.documentElement.clientWidth;
    if (gap > 0) document.body.style.paddingRight = gap + 'px';
  }

  function unlockScroll() {
    document.body.style.paddingRight = '';
  }

  function openModal(card) {
    if (!modal || !dialog || !card) return;
    if (isOpen && activeCard === card) return;

    cards.forEach(function (c) {
      if (c.classList.contains('is-previewing')) stopPreview(c);
    });

    resetModalMedia();

    activeCard = card;
    lastTrigger = card.querySelector('.card__trigger');
    isOpen = true;

    modal.hidden = false;
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
    lockScroll();

    fillModalInfo(card);
    if (card.getAttribute('data-kind') === 'video') openModalVideo(card);
    else openModalGallery(card);
    renderRelated(card);

    modal.scrollTop = 0;
    if (dialog) dialog.scrollTop = 0;

    var focusTarget = modalClose || dialog;
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }

  function closeModal() {
    if (!isOpen) return;

    isOpen = false;
    activeCard = null;
    if (modal) modal.hidden = true;
    document.documentElement.classList.remove('modal-open');
    document.body.classList.remove('modal-open');
    unlockScroll();
    resetModalMedia();
    if (modalRelatedRow) modalRelatedRow.innerHTML = '';
    if (modalRelated) modalRelated.hidden = false;

    var trigger = lastTrigger;
    lastTrigger = null;
    if (trigger && document.contains(trigger)) trigger.focus({ preventScroll: true });
  }

  function getFocusable(container) {
    var selector = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.prototype.slice.call(container.querySelectorAll(selector)).filter(function (el) {
      if (el.hidden) return false;
      if (el.closest && el.closest('[hidden]')) return false;
      var rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
  }

  function trapFocus(event) {
    if (!dialog) return;
    var focusables = getFocusable(dialog);
    if (!focusables.length) {
      event.preventDefault();
      dialog.focus({ preventScroll: true });
      return;
    }
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    var current = document.activeElement;
    var inside = dialog.contains(current);

    if (event.shiftKey) {
      if (!inside || current === first || current === dialog) {
        event.preventDefault();
        last.focus();
      }
    } else if (!inside || current === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------- Horizontal rows: mouse wheel + drag scrolling ---------- */
  var rowDrag = null;
  var suppressRowClick = false;

  rows.forEach(function (row) {
    // A vertical mouse wheel over an overflowing row scrolls it sideways;
    // once the row reaches either end, the page scrolls normally again.
    row.addEventListener('wheel', function (event) {
      if (event.ctrlKey || isOpen) return;
      var delta = event.deltaY;
      if (!delta || Math.abs(event.deltaX) > Math.abs(delta)) return;
      var max = row.scrollWidth - row.clientWidth;
      if (max <= 1) return;
      if (event.deltaMode === 1) delta *= 32;
      else if (event.deltaMode === 2) delta *= row.clientWidth;
      var atStart = row.scrollLeft <= 0 && delta < 0;
      var atEnd = row.scrollLeft >= max - 1 && delta > 0;
      if (atStart || atEnd) return;
      event.preventDefault();
      row.scrollLeft = Math.max(0, Math.min(max, row.scrollLeft + delta));
    }, { passive: false });

    // Click-and-drag on a row with the mouse (touch scrolls natively).
    row.addEventListener('pointerdown', function (event) {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      if (row.scrollWidth - row.clientWidth <= 1) return;
      var target = event.target;
      if (!target.closest) return;
      if (target.closest('a, input, .gallery__arrow, .gallery__dot')) return;
      rowDrag = { row: row, id: event.pointerId, x: event.clientX, left: row.scrollLeft, moved: false };
    });

    // Images would otherwise start a native drag instead of scrolling the row.
    row.addEventListener('dragstart', function (event) {
      if (event.target.closest && event.target.closest('.card__thumb, .card__video')) {
        event.preventDefault();
      }
    });
  });

  window.addEventListener('pointermove', function (event) {
    if (!rowDrag || event.pointerId !== rowDrag.id) return;
    var dx = event.clientX - rowDrag.x;
    if (!rowDrag.moved) {
      if (Math.abs(dx) < 6) return;
      rowDrag.moved = true;
      rowDrag.row.classList.add('is-dragging');
    }
    var max = rowDrag.row.scrollWidth - rowDrag.row.clientWidth;
    rowDrag.row.scrollLeft = Math.max(0, Math.min(max, rowDrag.left - dx));
  });

  function endRowDrag(event) {
    if (!rowDrag || event.pointerId !== rowDrag.id) return;
    var row = rowDrag.row;
    var moved = rowDrag.moved;
    rowDrag = null;
    row.classList.remove('is-dragging');
    if (moved) {
      // Swallow the click that follows a drag so it doesn't open a card.
      suppressRowClick = true;
      window.setTimeout(function () { suppressRowClick = false; }, 0);
    }
  }

  window.addEventListener('pointerup', endRowDrag);
  window.addEventListener('pointercancel', endRowDrag);

  /* ---------- Global events ---------- */
  document.addEventListener('click', function (event) {
    if (suppressRowClick) {
      suppressRowClick = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    var target = event.target;
    if (!target || !target.closest) return;

    if (isOpen) {
      if (target.closest('.modal__close')) {
        closeModal();
        return;
      }
      // Clicking the backdrop (the overlay itself) closes the modal.
      if (target === modal) closeModal();
      return;
    }

    var trigger = target.closest('.card__trigger');
    if (trigger) {
      var card = trigger.closest('.card');
      if (card) openModal(card);
    }
  });

  document.addEventListener('keydown', function (event) {
    if (!isOpen) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
      return;
    }

    if (event.key === 'Tab') {
      trapFocus(event);
      return;
    }

    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (!galleryState || galleryState.count < 2) return;
      var t = event.target;
      if (t && t.closest && t.closest('input, textarea, select')) return;
      event.preventDefault();
      showGallerySlide(galleryState.index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });

  // Collapse the modal and any preview when the page is hidden so no audio
  // plays in the background.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) return;
    if (isOpen) closeModal();
    cards.forEach(function (c) {
      if (c.classList.contains('is-previewing')) stopPreview(c);
    });
  });
})();
