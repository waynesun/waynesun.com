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

  var clearInitTimer = null;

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
      return;
    }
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
    recalcFirstCompanyHeaderTrigger();
    onScroll();
  });
  window.addEventListener("pageshow", function (event) {
    beginInitLock();
    maybeCorrectTopJitter();
    recalcFirstCompanyHeaderTrigger();
    onScroll();
    window.requestAnimationFrame(onScroll);
  });

  beginInitLock();
  maybeCorrectTopJitter();
  recalcFirstCompanyHeaderTrigger();
  onScroll();
  window.requestAnimationFrame(function () {
    maybeCorrectTopJitter();
    recalcFirstCompanyHeaderTrigger();
    onScroll();
  });
  window.setTimeout(function () {
    maybeCorrectTopJitter();
    recalcFirstCompanyHeaderTrigger();
    onScroll();
  }, 250);
})();
