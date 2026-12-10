(function () {
  'use strict';

  /* Mobile navigation drawer */
  var navToggle = document.querySelector('[data-nav-toggle]');
  var navLinks = document.querySelector('[data-nav-links]');
  if (navToggle && navLinks) {
    navToggle.addEventListener('click', function () {
      var open = navLinks.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    navLinks.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        navLinks.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* Category filter pills (/tv/) */
  var filterBar = document.querySelector('[data-filter-bar]');
  if (filterBar) {
    var buttons = filterBar.querySelectorAll('[data-filter]');
    var cards = document.querySelectorAll('[data-app-card]');
    var countEl = document.querySelector('[data-filter-count]');

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var filter = btn.getAttribute('data-filter');
        buttons.forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');

        var visible = 0;
        cards.forEach(function (card) {
          var tags = (card.getAttribute('data-tags') || '').split(/\s+/);
          var show = filter === 'all' || tags.indexOf(filter) !== -1;
          card.style.display = show ? '' : 'none';
          if (show) visible++;
        });
        if (countEl) {
          countEl.textContent = 'Showing ' + visible + ' of ' + cards.length + ' TV utilities';
        }
      });
    });
  }

  /* Shared modal helpers */
  function closeAllModals() {
    document.querySelectorAll('.sk-modal').forEach(function (m) {
      m.hidden = true;
      var vf = m.querySelector('.sk-video-frame');
      if (vf) vf.innerHTML = '';
    });
    document.body.classList.remove('modal-open');
  }

  function createModal(id, className) {
    var existing = document.getElementById(id);
    if (existing) return existing;
    var el = document.createElement('div');
    el.id = id;
    el.className = 'sk-modal ' + (className || '');
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.hidden = true;
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      if (e.target === el || e.target.closest('[data-modal-close]')) {
        closeAllModals();
      }
    });
    return el;
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeAllModals();
    }
  });

  /* Screenshot Lightbox */
  var lightboxModal = createModal('sk-lightbox-modal', 'sk-modal--lightbox');
  lightboxModal.innerHTML =
    '<div class="sk-modal-card sk-modal-card--wide">' +
    '  <button type="button" class="sk-modal-close" data-modal-close aria-label="Close preview">&times;</button>' +
    '  <img class="sk-lightbox-img" src="" alt="">' +
    '  <p class="sk-lightbox-caption"></p>' +
    '</div>';

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-lightbox]');
    if (!trigger) return;
    e.preventDefault();
    var src = trigger.getAttribute('data-lightbox') || trigger.getAttribute('src');
    var alt = trigger.getAttribute('data-caption') || trigger.getAttribute('alt') || 'App screenshot';
    var img = lightboxModal.querySelector('.sk-lightbox-img');
    var cap = lightboxModal.querySelector('.sk-lightbox-caption');
    img.src = src;
    img.alt = alt;
    cap.textContent = alt;
    lightboxModal.hidden = false;
    document.body.classList.add('modal-open');
  });

  /* Scannable TV QR Modal */
  var qrModal = createModal('sk-qr-modal', 'sk-modal--qr');
  qrModal.innerHTML =
    '<div class="sk-modal-card">' +
    '  <button type="button" class="sk-modal-close" data-modal-close aria-label="Close QR modal">&times;</button>' +
    '  <span class="badge badge--live" style="margin-bottom:10px;">Send to Fire TV &amp; Vega OS</span>' +
    '  <h3 class="sk-qr-title"></h3>' +
    '  <p class="sk-qr-sub">Point your phone camera at this QR code to open the Amazon Appstore listing and deliver straight to your TV.</p>' +
    '  <div class="sk-qr-box"></div>' +
    '  <code class="sk-qr-url"></code>' +
    '  <div class="sk-qr-actions">' +
    '    <a class="btn btn--primary sk-qr-open" href="#" target="_blank" rel="noopener">Open Store Link</a>' +
    '    <button type="button" class="btn btn--ghost sk-qr-copy">Copy Link</button>' +
    '  </div>' +
    '</div>';

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-qr-url]');
    if (!btn) return;
    e.preventDefault();
    var qrUrl = btn.getAttribute('data-qr-url');
    var openHref = btn.getAttribute('data-store-href') || qrUrl;
    var title = btn.getAttribute('data-qr-title') || 'Open on TV';

    qrModal.querySelector('.sk-qr-title').textContent = title;
    qrModal.querySelector('.sk-qr-url').textContent = qrUrl;
    qrModal.querySelector('.sk-qr-open').href = openHref;
    var copyBtn = qrModal.querySelector('.sk-qr-copy');
    copyBtn.textContent = 'Copy Link';
    copyBtn.setAttribute('data-copy-text', qrUrl);

    var box = qrModal.querySelector('.sk-qr-box');
    if (window.SKQr) {
      box.innerHTML = window.SKQr.toSvg(qrUrl, 220);
    } else {
      box.textContent = qrUrl;
    }

    qrModal.hidden = false;
    document.body.classList.add('modal-open');
  });

  /* YouTube Demo Modal ([data-video-id]) */
  var videoModal = createModal('sk-video-modal', 'sk-modal--video');
  videoModal.innerHTML =
    '<div class="sk-modal-card sk-modal-card--wide">' +
    '  <button type="button" class="sk-modal-close" data-modal-close aria-label="Close video">&times;</button>' +
    '  <div class="sk-video-head">' +
    '    <span class="badge badge--live">Official Demo</span>' +
    '    <h3 class="sk-video-title"></h3>' +
    '  </div>' +
    '  <div class="sk-video-frame"></div>' +
    '  <div class="sk-video-foot">' +
    '    <a class="btn btn--ghost btn--sm sk-video-yt-link" href="#" target="_blank" rel="noopener">Watch on YouTube &rarr;</a>' +
    '  </div>' +
    '</div>';

  document.addEventListener('click', function (e) {
    var vidBtn = e.target.closest('[data-video-id]');
    if (!vidBtn) return;
    e.preventDefault();
    var vid = vidBtn.getAttribute('data-video-id');
    if (!vid) return;
    var title = vidBtn.getAttribute('data-video-title') || 'S.K. Studios Demo';
    videoModal.querySelector('.sk-video-title').textContent = title;
    videoModal.querySelector('.sk-video-yt-link').href = 'https://youtu.be/' + encodeURIComponent(vid);
    var frame = videoModal.querySelector('.sk-video-frame');
    frame.innerHTML =
      '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(vid) + '?autoplay=1&rel=0" ' +
      'title="' + title.replace(/"/g, '&quot;') + '" ' +
      'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
      'allowfullscreen></iframe>';
    videoModal.hidden = false;
    document.body.classList.add('modal-open');
  });

  /* Inline Click-to-Play Guide Embeds ([data-yt-embed]) */
  document.addEventListener('click', function (e) {
    var facade = e.target.closest('[data-yt-embed]');
    if (!facade) return;
    e.preventDefault();
    var vid = facade.getAttribute('data-yt-embed');
    if (!vid) return;
    var title = facade.getAttribute('data-yt-title') || 'S.K. Studios Video Demo';
    var wrap = document.createElement('div');
    wrap.className = 'yt-lite__frame';
    wrap.innerHTML =
      '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(vid) + '?autoplay=1&rel=0" ' +
      'title="' + title.replace(/"/g, '&quot;') + '" ' +
      'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
      'allowfullscreen></iframe>';
    facade.replaceWith(wrap);
  });

  /* Copy-to-clipboard buttons (QR modal + /press/ pitch/bio) */
  document.addEventListener('click', function (e) {
    var copyTrigger = e.target.closest('[data-copy-text], [data-copy-target]');
    if (!copyTrigger) return;
    var text = copyTrigger.getAttribute('data-copy-text');
    if (!text) {
      var targetId = copyTrigger.getAttribute('data-copy-target');
      var targetEl = targetId ? document.getElementById(targetId) : null;
      text = targetEl ? targetEl.textContent.trim() : '';
    }
    if (!text || !navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(function () {
      var original = copyTrigger.textContent;
      copyTrigger.textContent = 'Copied!';
      setTimeout(function () { copyTrigger.textContent = original; }, 1800);
    });
  });
})();
