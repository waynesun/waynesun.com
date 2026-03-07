(function () {
  var prompt = document.querySelector('.scroll-prompt');
  var promptCopy = prompt ? prompt.querySelector('.scroll-prompt-copy') : null;
  var promptCopyText = promptCopy ? promptCopy.querySelector('.scroll-prompt-copy-text') : null;

  if (!prompt) {
    return;
  }

  var reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hidden = false;
  var poofing = false;
  var ticking = false;
  var hideThresholdPx = 20;
  var showThresholdPx = 4;
  var typingTimer = null;
  var presenceTimer = null;
  var presenceHandoffTimer = null;
  var railRevealTimer = null;
  var railSettleTimer = null;
  var typingFullText = '';
  var typingIndex = 0;
  var hasStartedTypingSequence = false;
  var hasCompletedPresenceIntro = false;
  var hasCompletedTyping = false;
  var hasSettledRailLabel = false;
  var typingHapticsActive = false;
  var typingHapticsCapTimer = null;
  var typingHapticsMaxMs = 1100;

  if (promptCopyText) {
    typingFullText = promptCopyText.textContent.replace(/\s+/g, ' ').trim();
  }

  var clearTypingTimer = function () {
    if (typingTimer) {
      window.clearTimeout(typingTimer);
      typingTimer = null;
    }
  };

  var clearPresenceTimer = function () {
    if (presenceTimer) {
      window.clearTimeout(presenceTimer);
      presenceTimer = null;
    }
  };

  var clearPresenceHandoffTimer = function () {
    if (presenceHandoffTimer) {
      window.clearTimeout(presenceHandoffTimer);
      presenceHandoffTimer = null;
    }
  };

  var clearRailRevealTimer = function () {
    if (railRevealTimer) {
      window.clearTimeout(railRevealTimer);
      railRevealTimer = null;
    }
  };

  var clearRailSettleTimer = function () {
    if (railSettleTimer) {
      window.clearTimeout(railSettleTimer);
      railSettleTimer = null;
    }
  };

  var clearTypingHapticsCapTimer = function () {
    if (typingHapticsCapTimer) {
      window.clearTimeout(typingHapticsCapTimer);
      typingHapticsCapTimer = null;
    }
  };

  var hideRail = function () {
    prompt.classList.remove('is-rail-visible');
    prompt.classList.remove('is-rail-label-settled');
    clearRailRevealTimer();
    clearRailSettleTimer();
  };

  var settleRailLabel = function () {
    prompt.classList.add('is-rail-label-settled');
    clearRailSettleTimer();
    hasSettledRailLabel = true;
  };

  var revealRail = function (skipIntroSettle) {
    clearRailRevealTimer();
    clearRailSettleTimer();
    prompt.classList.add('is-rail-visible');

    if (reducedMotionQuery.matches || hasSettledRailLabel || skipIntroSettle) {
      prompt.classList.add('is-rail-label-settled');
      hasSettledRailLabel = true;
      return;
    }

    prompt.classList.remove('is-rail-label-settled');
    // Hold full opacity briefly, then settle to the resting lower opacity.
    railSettleTimer = window.setTimeout(settleRailLabel, 1000);
  };

  var setTypedText = function (value) {
    if (!promptCopyText) {
      return;
    }
    promptCopyText.textContent = value;
  };

  var stopTypingHaptics = function () {
    if (!typingHapticsActive) {
      return;
    }
    typingHapticsActive = false;
    if (window.siteHaptics && typeof window.siteHaptics.stopLoop === 'function') {
      window.siteHaptics.stopLoop();
    } else if (window.siteHaptics && typeof window.siteHaptics.cancel === 'function') {
      window.siteHaptics.cancel();
    }
    clearTypingHapticsCapTimer();
  };

  var startTypingHaptics = function () {
    if (typingHapticsActive) {
      return;
    }
    if (!window.siteHaptics || typeof window.siteHaptics.startLoop !== 'function') {
      return;
    }
    typingHapticsActive = true;
    window.siteHaptics.startLoop('tap', 220);
    clearTypingHapticsCapTimer();
    typingHapticsCapTimer = window.setTimeout(function () {
      stopTypingHaptics();
    }, typingHapticsMaxMs);
  };

  var deactivatePresenceIntro = function () {
    if (!promptCopy) {
      return;
    }
    stopTypingHaptics();
    promptCopy.classList.remove('is-presence-active', 'is-presence-handoff');
    clearPresenceTimer();
    clearPresenceHandoffTimer();
  };

  var finishTyping = function () {
    if (!promptCopy) {
      return;
    }
    stopTypingHaptics();
    clearTypingTimer();
    deactivatePresenceIntro();
    typingIndex = typingFullText.length;
    setTypedText(typingFullText);
    promptCopy.classList.remove('is-typing');
    promptCopy.classList.add('is-typed');
    hasCompletedTyping = true;
    if (reducedMotionQuery.matches) {
      revealRail(true);
      return;
    }
    clearRailRevealTimer();
    railRevealTimer = window.setTimeout(function () {
      revealRail(false);
    }, 500);
  };

  var stepTyping = function () {
    if (!promptCopy) {
      return;
    }

    typingIndex += 1;
    setTypedText(typingFullText.slice(0, typingIndex));

    if (typingIndex >= typingFullText.length) {
      finishTyping();
      return;
    }

    var nextChar = typingFullText.charAt(typingIndex - 1);
    var delay = 24;
    if (nextChar === ' ' || nextChar === 'i') {
      delay = 14;
    } else if (/[.,:]/.test(nextChar)) {
      delay = 130;
    }

    typingTimer = window.setTimeout(stepTyping, delay);
  };

  var beginTypingNow = function () {
    if (!promptCopy) {
      return;
    }

    hasStartedTypingSequence = true;
    clearTypingTimer();
    hideRail();
    typingIndex = 0;
    setTypedText('');
    promptCopy.classList.remove('is-presence-active', 'is-presence-handoff');
    promptCopy.classList.remove('is-typed');
    promptCopy.classList.add('is-typing');
    startTypingHaptics();
    typingTimer = window.setTimeout(stepTyping, 120);
  };

  var startPresenceHandoff = function () {
    if (!promptCopy) {
      return;
    }

    clearPresenceHandoffTimer();
    setTypedText('');
    promptCopy.classList.add('is-presence-handoff');
    presenceHandoffTimer = window.setTimeout(function () {
      presenceHandoffTimer = null;
      beginTypingNow();
    }, 220);
  };

  var startPresenceIntro = function () {
    if (!promptCopy) {
      return;
    }

    hasStartedTypingSequence = true;
    clearPresenceTimer();
    hideRail();
    setTypedText('');
    promptCopy.classList.remove('is-typed', 'is-typing');
    promptCopy.classList.add('is-presence-active');

    presenceTimer = window.setTimeout(function () {
      presenceTimer = null;
      hasCompletedPresenceIntro = true;
      startPresenceHandoff();
    }, 3150);
  };

  var startTyping = function (forceRestart) {
    if (!promptCopy) {
      return;
    }

    if (hasCompletedTyping && !forceRestart) {
      setTypedText(typingFullText);
      promptCopy.classList.remove('is-typing');
      promptCopy.classList.add('is-typed');
      revealRail(true);
      return;
    }

    if (reducedMotionQuery.matches) {
      hasStartedTypingSequence = true;
      deactivatePresenceIntro();
      revealRail(true);
      finishTyping();
      return;
    }

    if (hasStartedTypingSequence && !forceRestart) {
      return;
    }

    if (!forceRestart && promptCopy.classList.contains('is-typed')) {
      return;
    }

    if (!hasCompletedPresenceIntro) {
      startPresenceIntro();
      return;
    }

    beginTypingNow();
  };

  var hidePrompt = function () {
    if (hidden || poofing) {
      return;
    }

    if (reducedMotionQuery.matches) {
      stopTypingHaptics();
      deactivatePresenceIntro();
      hideRail();
      prompt.classList.add('is-hidden');
      hidden = true;
      return;
    }

    poofing = true;
    stopTypingHaptics();
    if (hasCompletedTyping) {
      hideRail();
    }
    prompt.classList.remove('is-hidden');
    prompt.classList.add('is-poofing');
  };

  var showPrompt = function () {
    prompt.classList.remove('is-poofing', 'is-hidden');
    hidden = false;
    poofing = false;

    if (hasCompletedTyping) {
      setTypedText(typingFullText);
      promptCopy.classList.remove('is-typing');
      promptCopy.classList.add('is-typed');
      revealRail(true);
      return;
    }

    if (hasStartedTypingSequence) {
      return;
    }

    if (promptCopy.classList.contains('is-typing')) {
      return;
    }

    startTyping(false);
  };

  prompt.addEventListener('animationend', function (event) {
    if (event.animationName !== 'scrollPromptPoof') {
      return;
    }

    prompt.classList.remove('is-poofing');
    prompt.classList.add('is-hidden');
    hidden = true;
    poofing = false;
  });

  var update = function () {
    ticking = false;
    var scrollY = window.scrollY || 0;

    if (!hidden && scrollY > hideThresholdPx) {
      hidePrompt();
    } else if (hidden && scrollY <= showThresholdPx) {
      showPrompt();
    }
  };

  var requestTick = function () {
    if (ticking) {
      return;
    }
    ticking = true;
    window.requestAnimationFrame(update);
  };

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', function () {
      if (reducedMotionQuery.matches) {
        deactivatePresenceIntro();
        revealRail(true);
        finishTyping();
      } else if (!hidden) {
        if (hasCompletedTyping) {
          setTypedText(typingFullText);
          promptCopy.classList.remove('is-typing');
          promptCopy.classList.add('is-typed');
          revealRail(true);
        } else if (!promptCopy.classList.contains('is-typing')) {
          startTyping(false);
        }
      }
      requestTick();
    });
  } else if (typeof reducedMotionQuery.addListener === 'function') {
    reducedMotionQuery.addListener(function () {
      if (reducedMotionQuery.matches) {
        deactivatePresenceIntro();
        revealRail(true);
        finishTyping();
      } else if (!hidden) {
        if (hasCompletedTyping) {
          setTypedText(typingFullText);
          promptCopy.classList.remove('is-typing');
          promptCopy.classList.add('is-typed');
          revealRail(true);
        } else if (!promptCopy.classList.contains('is-typing')) {
          startTyping(false);
        }
      }
      requestTick();
    });
  }

  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick);
  startTyping(false);
  requestTick();
})();
