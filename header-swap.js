(function () {
  var shell = document.getElementById("navSwap");
  var backButton = document.getElementById("navBackButton");
  var nav = document.querySelector(".top-nav");

  if (!shell && !nav) {
    return;
  }

  var isCompact = false;
  var isSolid = false;
  var firstCompanyHeader = document.querySelector(".project-company-header");
  var firstCompanyHeaderTriggerY = null;
  var enterSolidAt = 24;
  var exitSolidAt = 10;
  var startupTopJitterPx = 12;
  var startupNormalizeWindowMs = 1600;
  // Delay compact mode until the first company header is near the top-nav divider.
  var companyCompactTriggerBelowNavPx = 24;
  var startupStartedAt = Date.now();
  var userScrolledMeaningfully = false;
  var debugEnabled =
    /(?:\?|&)videoDebug=1(?:&|$)/.test(window.location.search) ||
    window.localStorage.getItem("videoDebug") === "1";

  var clearInitTimer = null;

  var log = function () {
    if (!debugEnabled || !window.console || typeof window.console.log !== "function") {
      return;
    }
    var args = Array.prototype.slice.call(arguments);
    args.unshift("[headerSwap]");
    window.console.log.apply(window.console, args);
  };

  var getViewportSnapshot = function () {
    var vv = window.visualViewport;
    return {
      scrollY: getScrollY(),
      innerHeight: window.innerHeight || 0,
      clientHeight: document.documentElement ? document.documentElement.clientHeight : 0,
      vvHeight: vv ? Number(vv.height).toFixed(2) : null,
      vvOffsetTop: vv ? Number(vv.offsetTop).toFixed(2) : null,
      vvPageTop: vv ? Number(vv.pageTop).toFixed(2) : null,
      visibility: document.visibilityState
    };
  };

  var getScrollY = function () {
    return window.scrollY || window.pageYOffset || 0;
  };

  var shouldTreatAsTopJitter = function (y) {
    var noHash = !window.location.hash;
    var withinStartupWindow = Date.now() - startupStartedAt < startupNormalizeWindowMs;
    return noHash && !userScrolledMeaningfully && withinStartupWindow && y > 0 && y <= startupTopJitterPx;
  };

  var getEffectiveScrollY = function () {
    var y = getScrollY();
    return shouldTreatAsTopJitter(y) ? 0 : y;
  };

  var maybeCorrectTopJitter = function () {
    var y = getScrollY();
    if (!shouldTreatAsTopJitter(y) || typeof window.scrollTo !== "function") {
      if (debugEnabled) {
        log("maybeCorrectTopJitter:skip", {
          y: y,
          shouldCorrect: shouldTreatAsTopJitter(y),
          userScrolledMeaningfully: userScrolledMeaningfully,
          elapsedMs: Date.now() - startupStartedAt,
          hasHash: !!window.location.hash
        }, getViewportSnapshot());
      }
      return;
    }
    log("maybeCorrectTopJitter:correct", { y: y }, getViewportSnapshot());
    window.scrollTo(0, 0);
  };

  var applyState = function (compact) {
    if (!shell) {
      return;
    }
    isCompact = compact;
    if (nav) {
      nav.classList.toggle("is-compact", compact);
    }
    shell.classList.toggle("state-compact", compact);
    shell.classList.toggle("state-expanded", !compact);
  };

  var beginInitLock = function () {
    if (!shell) {
      return;
    }
    shell.classList.add("is-initializing");
    if (clearInitTimer) {
      window.clearTimeout(clearInitTimer);
    }
    clearInitTimer = window.setTimeout(function () {
      shell.classList.remove("is-initializing");
      clearInitTimer = null;
    }, 60);
  };

  var applySolid = function (solid) {
    if (!nav) {
      return;
    }
    isSolid = solid;
    nav.classList.toggle("is-solid", solid);
  };

  var recalcFirstCompanyHeaderTrigger = function () {
    if (!firstCompanyHeader) {
      firstCompanyHeaderTriggerY = null;
      return;
    }
    var headerTop = firstCompanyHeader.getBoundingClientRect().top + getScrollY();
    var navHeight = nav ? nav.getBoundingClientRect().height : 0;
    // Enter compact mode when the first company header reaches a deliberate top threshold.
    firstCompanyHeaderTriggerY = Math.max(
      0,
      headerTop - navHeight - companyCompactTriggerBelowNavPx
    );
  };

  var hasReachedFirstCompanyHeader = function () {
    if (!firstCompanyHeader) {
      return false;
    }
    if (typeof firstCompanyHeaderTriggerY !== "number") {
      recalcFirstCompanyHeaderTrigger();
    }
    if (typeof firstCompanyHeaderTriggerY !== "number") {
      return false;
    }
    return getScrollY() >= firstCompanyHeaderTriggerY;
  };

  var onScroll = function () {
    var rawY = getScrollY();
    if (rawY > startupTopJitterPx) {
      userScrolledMeaningfully = true;
    }
    var y = getEffectiveScrollY();

    if (shell) {
      var reachedFirstCompanyHeader = hasReachedFirstCompanyHeader();
      if (!isCompact && reachedFirstCompanyHeader) {
        applyState(true);
      } else if (isCompact && !reachedFirstCompanyHeader) {
        applyState(false);
      }
    }

    if (!isSolid && y >= enterSolidAt) {
      applySolid(true);
    } else if (isSolid && y <= exitSolidAt) {
      applySolid(false);
    }

    log("onScroll", {
      rawY: rawY,
      effectiveY: y,
      isCompact: isCompact,
      isSolid: isSolid,
      userScrolledMeaningfully: userScrolledMeaningfully
    });
  };

  if (backButton) {
    backButton.addEventListener("click", function () {
      var supportsSmoothScroll =
        "scrollBehavior" in document.documentElement.style &&
        typeof window.scrollTo === "function";

      if (supportsSmoothScroll) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        window.scrollTo(0, 0);
      }
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () {
    log("event:resize", getViewportSnapshot());
    recalcFirstCompanyHeaderTrigger();
    onScroll();
  });
  window.addEventListener("pageshow", function (event) {
    beginInitLock();
    log("event:pageshow", {
      persisted: !!(event && event.persisted)
    }, getViewportSnapshot());
    maybeCorrectTopJitter();
    recalcFirstCompanyHeaderTrigger();
    onScroll();
    window.requestAnimationFrame(onScroll);
  });
  window.addEventListener("pagehide", function (event) {
    log("event:pagehide", {
      persisted: !!(event && event.persisted)
    }, getViewportSnapshot());
  });
  document.addEventListener("visibilitychange", function () {
    log("event:visibilitychange", getViewportSnapshot());
  });

  if (window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
    window.visualViewport.addEventListener("resize", function () {
      log("event:visualViewport.resize", getViewportSnapshot());
    });
    window.visualViewport.addEventListener("scroll", function () {
      log("event:visualViewport.scroll", getViewportSnapshot());
    });
  }

  log("init", getViewportSnapshot());
  beginInitLock();
  maybeCorrectTopJitter();
  recalcFirstCompanyHeaderTrigger();
  onScroll();
  window.requestAnimationFrame(function () {
    log("raf:init", getViewportSnapshot());
    maybeCorrectTopJitter();
    recalcFirstCompanyHeaderTrigger();
    onScroll();
  });
  window.setTimeout(function () {
    log("timeout:250ms", getViewportSnapshot());
    maybeCorrectTopJitter();
    recalcFirstCompanyHeaderTrigger();
    onScroll();
  }, 250);
})();
