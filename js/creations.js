/* ==========================================================
   Saba — Portfolio: Creations page
   - Tabs: 3D Animation / Game / Others
   - Video cards: muted hover preview, click/tap to expand in place
   - Audio: only the "face" animations play sound, and only once expanded
   - Games: no controls at all; a draggable seek line appears when expanded
   - Gallery cards: click to expand, arrows + dots, "Reference" is last
   - Click outside (or Escape) closes the expanded card
   ========================================================== */
(function () {
  'use strict';

  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('[role="tabpanel"]'));
  var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  var expandedCard = null;

  /* ---------- Helpers ---------- */
  function setExpandedLabel(card, expanded) {
    var trigger = card.querySelector('.card__trigger');
    if (!trigger) return;
    trigger.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    trigger.setAttribute('aria-label', (expanded ? 'Collapse ' : 'Expand ') + (card.getAttribute('data-title') || 'project'));
  }

  function safePlay(video, onFail) {
    var attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') {
      attempt.catch(function () {
        // Autoplay/abort errors are expected when the pointer leaves or the
        // card is closed mid-load; let callers clear their loading state.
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

  /* ---------- Tab switching ---------- */
  function activateTab(tab, updateHash) {
    closeExpanded();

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

  /* ---------- Video ---------- */
  function setSeekVisual(seek, percent) {
    percent = Math.max(0, Math.min(100, percent));
    seek.style.setProperty('--seek', percent + '%');
    seek.value = percent;
  }

  function syncSeek(card) {
    var video = card._video;
    var seek = card._seek;
    if (!video || !seek || card._seeking) return;
    if (!isFinite(video.duration) || video.duration <= 0) {
      setSeekVisual(seek, 0);
      return;
    }
    setSeekVisual(seek, (video.currentTime / video.duration) * 100);
  }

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
      if (card.classList.contains('is-previewing') || card.classList.contains('is-expanded')) {
        setLoading(card, true);
      }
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

    /* Games: draggable seek line only (no play button, no native controls). */
    var seek = card.querySelector('.card__seek-input');
    if (seek) {
      card._seek = seek;
      video.addEventListener('timeupdate', function () { syncSeek(card); });
      video.addEventListener('loadedmetadata', function () {
        // Apply a seek made while the video was still loading.
        if (card._pendingSeek != null && isFinite(video.duration) && video.duration > 0) {
          var pending = card._pendingSeek;
          card._pendingSeek = null;
          try { video.currentTime = (pending / 100) * video.duration; } catch (err) { /* ignore */ }
        }
        syncSeek(card);
      });
      seek.addEventListener('input', function () {
        var percent = parseFloat(seek.value);
        card._seeking = true;
        card._pendingSeek = percent;
        setSeekVisual(seek, percent);
        if (isFinite(video.duration) && video.duration > 0) {
          try { video.currentTime = (percent / 100) * video.duration; } catch (err) { /* ignore */ }
        }
      });
      var endSeek = function () { card._seeking = false; };
      seek.addEventListener('change', endSeek);
      seek.addEventListener('pointerup', endSeek);
      seek.addEventListener('pointercancel', endSeek);
      seek.addEventListener('keyup', endSeek);
    }

    // When expanded, size the media to the video's own aspect ratio so the
    // whole frame is visible without cropping (tall videos get a 9:16 frame).
    video.addEventListener('loadedmetadata', function () {
      if (expandedCard === card) applyVideoRatio(card, video);
    });

    return video;
  }

  function startPreview(card) {
    if (expandedCard === card || card.classList.contains('is-expanded')) return;
    var video = getVideo(card);
    video.muted = true;
    video.defaultMuted = true;
    try { video.currentTime = 0; } catch (err) { /* not ready yet */ }
    card.classList.add('is-previewing');
    if (!card.classList.contains('has-frame')) setLoading(card, true);
    safePlay(video, function () {
      if (expandedCard !== card) {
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
    try { card._video.currentTime = 0; } catch (err) { /* ignore */ }
  }

  cards.forEach(function (card) {
    var thumb = card.querySelector('.card__thumb');
    if (!thumb) return;
    card._thumb = thumb;

    if (!thumb.complete || !thumb.naturalWidth) {
      if (!thumb.complete) setImageLoading(card, true);
      else setImageLoading(card, false);
    }

    function finishThumb() {
      if (card.getAttribute('data-kind') === 'gallery' && card._gallery && card._gallery.length) {
        var current = card._slide;
        if (card._gallery[current] !== thumb.getAttribute('src')) return;
      }
      setImageLoading(card, false);
    }

    thumb.addEventListener('load', finishThumb);
    thumb.addEventListener('error', finishThumb);
  });

  cards.forEach(function (card) {
    if (card.getAttribute('data-kind') !== 'video') return;

    card.addEventListener('mouseenter', function () {
      if (canHover.matches && !rowDrag) startPreview(card);
    });

    card.addEventListener('mouseleave', function () {
      if (card.classList.contains('is-expanded')) return;
      stopPreview(card);
    });
  });

  /* ---------- Media aspect ratio when expanded ---------- */
  // Collapsed cards stay uniformly cropped; an expanded card shows its file
  // in the file's own aspect ratio so nothing is cropped.
  function setMediaRatio(card, width, height) {
    if (!card._media && card.querySelector) card._media = card.querySelector('.card__media');
    if (!card._media || !width || !height) return;
    card._media.style.aspectRatio = width + ' / ' + height;
  }

  function applyThumbRatio(card) {
    var thumb = card.querySelector('.card__thumb');
    if (!thumb || !thumb.naturalWidth || !thumb.naturalHeight) return false;
    // The AR Detective thumbnail is stored sideways and shown rotated upright.
    if (thumb.classList.contains('card__thumb--sideways')) {
      setMediaRatio(card, thumb.naturalHeight, thumb.naturalWidth);
    } else {
      setMediaRatio(card, thumb.naturalWidth, thumb.naturalHeight);
    }
    return true;
  }

  // Only the card flagged data-tall (AR Detective) uses a 9:16 frame:
  // object-fit cover trims a little off the top and bottom of the tall clip,
  // and .card--tall makes the card itself a bit narrower so it doesn't
  // dominate the page. Every other video keeps its native aspect ratio.
  function applyVideoRatio(card, video) {
    if (card.getAttribute('data-tall') === 'true') {
      card.classList.add('card--tall');
      setMediaRatio(card, 9, 16);
      return;
    }
    card.classList.remove('card--tall');
    if (video.videoWidth && video.videoHeight) {
      setMediaRatio(card, video.videoWidth, video.videoHeight);
    } else {
      applyThumbRatio(card);
    }
  }

  function clearMediaRatio(card) {
    if (!card._media && card.querySelector) card._media = card.querySelector('.card__media');
    if (card._media) card._media.style.aspectRatio = '';
  }

  /* ---------- Gallery ---------- */
  function rememberRatio(card, index, width, height) {
    if (!card._ratios) card._ratios = [];
    if (width && height) card._ratios[index] = { width: width, height: height };
  }

  function applyGalleryRatio(card, index) {
    if (!card.classList.contains('is-expanded')) return;
    var ratio = card._ratios ? card._ratios[index] : null;
    if (ratio) setMediaRatio(card, ratio.width, ratio.height);
  }

  function cacheImageRatio(card, index, image) {
    if (!image.naturalWidth || !image.naturalHeight) return false;
    rememberRatio(card, index, image.naturalWidth, image.naturalHeight);
    return true;
  }

  function swapGalleryImage(card, index, img, source) {
    var url = card._gallery[index];
    if (source) cacheImageRatio(card, index, source);
    if (img.getAttribute('src') !== url) img.src = url;
    if (img.complete && img.naturalWidth) {
      cacheImageRatio(card, index, img);
      setImageLoading(card, false);
      applyGalleryRatio(card, index);
    }
  }

  function preloadNeighbours(card) {
    var data = card._gallery;
    var count = data ? data.length : 0;
    if (count < 2) return;
    if (!card._preloads) card._preloads = [];
    [1, -1].forEach(function (offset) {
      var index = ((card._slide + offset) % count + count) % count;
      if (index === card._slide || card._preloads[index]) return;
      var preload = new Image();
      card._preloads[index] = preload;
      preload.addEventListener('load', function () {
        cacheImageRatio(card, index, preload);
        if (expandedCard === card && card._slide === index) applyGalleryRatio(card, index);
      });
      preload.src = data[index];
    });
  }

  function showSlide(card, index) {
    var data = card._gallery;
    if (!data || !data.length) return;

    var count = data.length;
    index = ((index % count) + count) % count;
    card._slide = index;

    var media = card._media || card.querySelector('.card__media');
    var img = media.querySelector('.card__thumb');
    var title = card.getAttribute('data-title') || 'Project';
    var url = data[index];
    var currentSrc = img.getAttribute('src');
    img.alt = title + ' — image ' + (index + 1) + ' of ' + count;

    if (currentSrc === url && img.complete && img.naturalWidth) {
      cacheImageRatio(card, index, img);
      setImageLoading(card, false);
    } else {
      // Keep the previous frame hidden until the requested image itself is
      // ready, so a slow "next" never looks like the click did nothing.
      setImageLoading(card, true);
      var cached = card._preloads ? card._preloads[index] : null;

      if (cached && cached.complete && cached.naturalWidth) {
        swapGalleryImage(card, index, img, cached);
      } else {
        var seq = (card._loadSeq || 0) + 1;
        card._loadSeq = seq;
        var loader = cached && !cached.complete ? cached : new Image();
        if (!card._preloads) card._preloads = [];
        card._preloads[index] = loader;

        loader.onload = function () {
          cacheImageRatio(card, index, loader);
          if (card._loadSeq !== seq || card._slide !== index) return;
          swapGalleryImage(card, index, img, loader);
        };
        loader.onerror = function () {
          if (card._loadSeq !== seq || card._slide !== index) return;
          img.src = url;
          setImageLoading(card, false);
        };
        if (loader.getAttribute('src') !== url) loader.src = url;
      }
    }

    applyGalleryRatio(card, index);

    if (card._dots) {
      card._dots.forEach(function (dot, i) {
        if (i === index) {
          dot.setAttribute('aria-current', 'true');
        } else {
          dot.removeAttribute('aria-current');
        }
      });
    }

    preloadNeighbours(card);
  }

  function setupGallery(card) {
    if (!card._gallery) {
      var media = card.querySelector('.card__media');
      card._media = media;
      var img = media.querySelector('.card__thumb');
      var data = [];
      try { data = JSON.parse(media.getAttribute('data-gallery')) || []; } catch (err) { data = []; }
      card._gallery = data;
      card._slide = 0;
      card._ratios = [];
      card._preloads = [];
      card._loadSeq = 0;

      // Every slide records its natural size as it loads, so the expanded
      // media box can take the current image's own aspect ratio.
      img.addEventListener('load', function () {
        if (!card._gallery || !card._gallery.length) return;
        var current = card._slide;
        if (card._gallery[current] !== img.getAttribute('src')) return;
        cacheImageRatio(card, current, img);
        applyGalleryRatio(card, current);
      });

      var dotsWrap = media.querySelector('.gallery__dots');
      if (dotsWrap) {
        dotsWrap.innerHTML = '';
        data.forEach(function (_, index) {
          var dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'gallery__dot';
          dot.setAttribute('aria-label', 'Go to image ' + (index + 1) + ' of ' + data.length);
          dot.addEventListener('click', function () { showSlide(card, index); });
          dotsWrap.appendChild(dot);
        });
        card._dots = Array.prototype.slice.call(dotsWrap.children);
      }
    }
    showSlide(card, 0);
  }

  /* ---------- Expand / collapse ---------- */
  function revealCard(card) {
    var row = card.closest('.cards-row');
    if (!row) return;

    var behavior = reduceMotion.matches ? 'auto' : 'smooth';
    var padding = Math.min(32, parseFloat(window.getComputedStyle(row).paddingLeft) || 32);
    var rowRect = row.getBoundingClientRect();
    var cardRect = card.getBoundingClientRect();

    if (cardRect.right > rowRect.right - padding) {
      var delta = cardRect.right - rowRect.right + padding;
      if (cardRect.width > rowRect.width - padding * 2) {
        delta = cardRect.left - rowRect.left - padding;
      }
      row.scrollBy({ left: delta, behavior: behavior });
    } else if (cardRect.left < rowRect.left + padding) {
      row.scrollBy({ left: cardRect.left - rowRect.left - padding, behavior: behavior });
    }
  }

  function expandCard(card) {
    if (expandedCard === card) return;
    if (expandedCard) closeExpanded();

    expandedCard = card;
    card.classList.add('is-expanded');
    card.classList.remove('is-previewing');
    setExpandedLabel(card, true);
    card._media = card.querySelector('.card__media');

    if (card.getAttribute('data-kind') === 'video') {
      var video = getVideo(card);
      var wantsAudio = card.getAttribute('data-audio') === 'true';

      // Show the whole frame in its own aspect ratio once expanded.
      applyVideoRatio(card, video);

      video.muted = !wantsAudio;
      video.defaultMuted = !wantsAudio;
      if (!card.classList.contains('has-frame')) setLoading(card, true);
      safePlay(video, function () { setLoading(card, false); });
    } else {
      clearMediaRatio(card);
      setupGallery(card);
    }

    // The card grows via a width transition; once it settles, keep it in view.
    window.setTimeout(function () {
      if (expandedCard === card) revealCard(card);
    }, reduceMotion.matches ? 0 : 480);
  }

  function closeExpanded() {
    var card = expandedCard;
    if (!card) return;

    expandedCard = null;
    card.classList.remove('is-expanded', 'is-previewing', 'card--tall');
    setExpandedLabel(card, false);
    setLoading(card, false);
    clearMediaRatio(card);

    if (card._video) {
      card._video.pause();
      card._video.muted = true;
      card._video.defaultMuted = true;
      try { card._video.currentTime = 0; } catch (err) { /* ignore */ }
    }

    if (card._seek) {
      card._seeking = false;
      card._pendingSeek = null;
      setSeekVisual(card._seek, 0);
    }
  }

  /* ---------- Horizontal rows: mouse wheel + drag scrolling ---------- */
  var rows = Array.prototype.slice.call(document.querySelectorAll('.cards-row'));
  var rowDrag = null;
  var suppressRowClick = false;

  rows.forEach(function (row) {
    // A vertical mouse wheel over an overflowing row scrolls it sideways;
    // once the row reaches either end, the page scrolls normally again.
    row.addEventListener('wheel', function (event) {
      if (event.ctrlKey) return;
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
      if (target.closest('a, input, .gallery__arrow, .gallery__dot, .card.is-expanded')) return;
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
      // Swallow the click that follows a drag so it doesn't open/close a card.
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

    var trigger = target.closest ? target.closest('.card__trigger') : null;
    if (trigger) {
      var card = trigger.closest('.card');
      if (!card) return;
      if (card === expandedCard) {
        // Only reachable via keyboard while expanded (the pointer is disabled).
        closeExpanded();
        trigger.focus({ preventScroll: true });
      } else {
        expandCard(card);
      }
      return;
    }

    var arrow = target.closest ? target.closest('.gallery__arrow') : null;
    if (arrow) {
      var galleryCard = arrow.closest('.card');
      if (galleryCard && galleryCard === expandedCard && galleryCard._gallery) {
        var direction = arrow.classList.contains('gallery__arrow--prev') ? -1 : 1;
        showSlide(galleryCard, galleryCard._slide + direction);
      }
      return;
    }

    // Clicking anywhere outside the expanded card closes it.
    if (expandedCard && !expandedCard.contains(target)) {
      closeExpanded();
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape' || !expandedCard) return;
    var trigger = expandedCard.querySelector('.card__trigger');
    closeExpanded();
    if (trigger) trigger.focus({ preventScroll: true });
  });

  // Collapse an open card when the page is hidden so no audio plays in the background.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && expandedCard) closeExpanded();
  });
})();
