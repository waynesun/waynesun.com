(function () {
  var root = document.documentElement;
  var userAgent = navigator.userAgent || "";
  var platform = navigator.platform || "";
  var maxTouchPoints = navigator.maxTouchPoints || 0;
  var isIOS =
    /iP(hone|od|ad)/.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1);
  var isWebKitEngine =
    /WebKit/i.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(userAgent);
  var textAdjustValue = isIOS && isWebKitEngine ? "none" : "100%";
  var reapplyTimer = null;

  var applyTextSizeGuard = function () {
    if (root) {
      root.style.webkitTextSizeAdjust = textAdjustValue;
      root.style.textSizeAdjust = textAdjustValue;
    }

    if (document.body) {
      document.body.style.webkitTextSizeAdjust = textAdjustValue;
      document.body.style.textSizeAdjust = textAdjustValue;
    }
  };

  var scheduleApply = function () {
    if (reapplyTimer) {
      window.clearTimeout(reapplyTimer);
    }
    reapplyTimer = window.setTimeout(function () {
      reapplyTimer = null;
      applyTextSizeGuard();
    }, 80);
  };

  applyTextSizeGuard();

  window.addEventListener("pageshow", function () {
    applyTextSizeGuard();
    window.requestAnimationFrame(applyTextSizeGuard);
    window.setTimeout(applyTextSizeGuard, 60);
  });

  window.addEventListener("orientationchange", function () {
    applyTextSizeGuard();
    window.requestAnimationFrame(applyTextSizeGuard);
    scheduleApply();
  });

  window.addEventListener("resize", scheduleApply, { passive: true });

  if (window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
    window.visualViewport.addEventListener("resize", scheduleApply, { passive: true });
  }

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") {
      applyTextSizeGuard();
      window.requestAnimationFrame(applyTextSizeGuard);
    }
  });
})();
