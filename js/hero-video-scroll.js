(function () {
  var stage = document.querySelector('.hero-video-stage');
  var video = document.getElementById('heroVideo');
  var content = document.querySelector('.content');
  var heroIntro = document.querySelector('.scroll-prompt');

  if (!stage || !video || !content) {
    return;
  }

  var reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var connection =
    navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
  var lastProgress = 0;
  var lastShouldPlay = null;
  var ticking = false;
  var resumeCheckTimer = null;
  var resumeAttemptCount = 0;
  var maxResumeAttempts = 2;
  var heroIntroHovered = false;

  var canAutoplayVideo = function () {
    var saveData = !!(connection && connection.saveData);
    var effectiveType = connection && connection.effectiveType ? connection.effectiveType : '';
    var constrainedNetwork = effectiveType === 'slow-2g' || effectiveType === '2g';
    return !reducedMotionQuery.matches && !saveData && !constrainedNetwork;
  };

  var shouldKeepPlaying = function () {
    return canAutoplayVideo() && document.visibilityState !== 'hidden' && lastProgress < 0.98;
  };

  var update = function () {
    ticking = false;

    var viewportHeight = Math.max(window.innerHeight || 0, 1);
    var contentTop = content.getBoundingClientRect().top;
    var triggerLine = viewportHeight * 1;
    var fadeDistance = Math.max(viewportHeight * 0.68, 360);
    var progress = Math.min(Math.max((triggerLine - contentTop) / fadeDistance, 0), 1);
    lastProgress = progress;

    var overlayOpacity = Math.min(1, Math.pow(progress, 1.08));
    var baseVideoOpacity = heroIntroHovered ? 0.05 : 0.35;
    var videoOpacity = Math.max(0, baseVideoOpacity * (1 - progress * 0.98));
    var blurAmount = reducedMotionQuery.matches ? 0 : progress * 12;
    var scaleAmount = reducedMotionQuery.matches ? 0 : progress * 0.1;

    stage.style.setProperty('--hero-overlay-opacity', overlayOpacity.toFixed(4));
    stage.style.setProperty('--hero-video-opacity', videoOpacity.toFixed(4));
    stage.style.setProperty('--hero-video-blur', blurAmount.toFixed(3));
    stage.style.setProperty('--hero-video-scale', scaleAmount.toFixed(4));
    syncPlaybackForState('update');
  };

  var requestTick = function () {
    if (ticking) {
      return;
    }
    ticking = true;
    window.requestAnimationFrame(update);
  };

  var ensurePlayback = function (reason) {
    if (!canAutoplayVideo()) {
      return;
    }

    if (document.visibilityState === 'hidden') {
      return;
    }

    var playResult = video.play();
    if (playResult && typeof playResult.catch === 'function') {
      playResult.catch(function () {});
    }
  };

  var clearResumeCheck = function () {
    if (resumeCheckTimer) {
      window.clearTimeout(resumeCheckTimer);
      resumeCheckTimer = null;
    }
  };

  var scheduleResumeHealthCheck = function (reason) {
    clearResumeCheck();

    if (!shouldKeepPlaying()) {
      return;
    }

    var startTime = video.currentTime;
    resumeCheckTimer = window.setTimeout(function () {
      resumeCheckTimer = null;

      if (document.visibilityState === 'hidden') {
        return;
      }

      var advanced = Math.abs(video.currentTime - startTime) > 0.02;
      if (!video.paused && advanced) {
        resumeAttemptCount = 0;
        return;
      }

      if (resumeAttemptCount >= maxResumeAttempts) {
        return;
      }

      resumeAttemptCount += 1;
      video.load();
      ensurePlayback('reload-recovery-' + resumeAttemptCount);
      scheduleResumeHealthCheck('post-reload-' + resumeAttemptCount);
    }, 900);
  };

  var syncPlaybackForState = function (reason) {
    var shouldPlay = shouldKeepPlaying();
    if (lastShouldPlay === shouldPlay) {
      return;
    }
    lastShouldPlay = shouldPlay;

    if (shouldPlay) {
      ensurePlayback(reason);
      scheduleResumeHealthCheck(reason);
      return;
    }

    clearResumeCheck();
    if (!video.paused) {
      video.pause();
    }
  };

  var handleForeground = function (reason) {
    if (document.visibilityState === 'hidden') {
      return;
    }
    syncPlaybackForState(reason);
  };

  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick);

  if (heroIntro) {
    heroIntro.addEventListener('pointerenter', function () {
      heroIntroHovered = true;
      requestTick();
    });
    heroIntro.addEventListener('pointerleave', function () {
      heroIntroHovered = false;
      requestTick();
    });
  }

  window.addEventListener('focus', function () {
    handleForeground('window-focus');
  });
  window.addEventListener('pageshow', function (event) {
    resumeAttemptCount = 0;
    handleForeground(event && event.persisted ? 'pageshow-bfcache' : 'pageshow');
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      clearResumeCheck();
      return;
    }

    resumeAttemptCount = 0;
    handleForeground('visibility:visible');
  });

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', function () {
      lastShouldPlay = null;
      requestTick();
    });
  } else if (typeof reducedMotionQuery.addListener === 'function') {
    reducedMotionQuery.addListener(function () {
      lastShouldPlay = null;
      requestTick();
    });
  }

  if (connection && typeof connection.addEventListener === 'function') {
    connection.addEventListener('change', function () {
      lastShouldPlay = null;
      requestTick();
    });
  }

  window.addEventListener('pagehide', clearResumeCheck);

  if (canAutoplayVideo()) {
    if (video.readyState >= 2) {
      ensurePlayback('init-ready');
    } else {
      video.addEventListener('canplay', function () {
        ensurePlayback('init-canplay');
      }, { once: true });
    }
  }

  requestTick();
})();
