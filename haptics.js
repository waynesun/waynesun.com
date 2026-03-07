(function () {
  var STORAGE_KEY = "site-haptics-enabled";
  var hasVibrateApi =
    typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
  var reducedMotionQuery =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false };
  var enabled = true;
  var lastPulseAt = 0;
  var MIN_PULSE_GAP_MS = 70;
  var loopTimer = null;

  var patterns = {
    tap: 10,
    nudge: [14, 26, 10],
    success: [20, 28, 42],
    error: [24, 28, 24, 28, 32]
  };

  var hasCapacitorHaptics = function () {
    return Boolean(
      window.Capacitor &&
        window.Capacitor.Plugins &&
        window.Capacitor.Plugins.Haptics
    );
  };

  var hasWebkitHapticsBridge = function () {
    return Boolean(
      window.webkit &&
        window.webkit.messageHandlers &&
        window.webkit.messageHandlers.haptics &&
        typeof window.webkit.messageHandlers.haptics.postMessage === "function"
    );
  };

  var hasNativeBridge = function () {
    return hasCapacitorHaptics() || hasWebkitHapticsBridge();
  };

  var loadEnabledPreference = function () {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === "0") {
        return false;
      }
      if (raw === "1") {
        return true;
      }
    } catch (_error) {}
    return true;
  };

  var persistEnabledPreference = function () {
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
    } catch (_error) {}
  };

  var reflectEnabledState = function () {
    if (!document || !document.documentElement) {
      return;
    }
    document.documentElement.setAttribute("data-haptics", enabled ? "on" : "off");
  };

  var canHaptic = function () {
    if (!enabled) {
      return false;
    }
    if (!hasVibrateApi && !hasNativeBridge()) {
      return false;
    }
    if (reducedMotionQuery && reducedMotionQuery.matches) {
      return false;
    }
    return true;
  };

  var playNative = function (patternName) {
    if (!hasNativeBridge()) {
      return false;
    }

    try {
      if (hasCapacitorHaptics()) {
        var haptics = window.Capacitor.Plugins.Haptics;
        if (patternName === "success" || patternName === "error") {
          haptics.notification({
            type: patternName === "success" ? "SUCCESS" : "ERROR"
          });
          return true;
        }
        haptics.impact({
          style: patternName === "nudge" ? "MEDIUM" : "LIGHT"
        });
        return true;
      }

      if (hasWebkitHapticsBridge()) {
        window.webkit.messageHandlers.haptics.postMessage({
          type: patternName
        });
        return true;
      }
    } catch (_error) {
      return false;
    }

    return false;
  };

  var play = function (patternName) {
    if (!canHaptic()) {
      return;
    }

    var now = Date.now();
    if (now - lastPulseAt < MIN_PULSE_GAP_MS) {
      return;
    }
    lastPulseAt = now;

    if (playNative(patternName)) {
      return;
    }

    var pattern = patterns[patternName] || patterns.tap;
    if (hasVibrateApi) {
      navigator.vibrate(pattern);
    }
  };

  var stopLoop = function () {
    if (loopTimer) {
      window.clearInterval(loopTimer);
      loopTimer = null;
    }
    if (hasVibrateApi) {
      navigator.vibrate(0);
    }

    if (hasWebkitHapticsBridge()) {
      try {
        window.webkit.messageHandlers.haptics.postMessage({ type: "stop" });
      } catch (_error) {}
    }
  };

  var setEnabled = function (nextEnabled) {
    enabled = Boolean(nextEnabled);
    if (!enabled) {
      stopLoop();
    }
    persistEnabledPreference();
    reflectEnabledState();
    return enabled;
  };

  var diagnostics = function () {
    return {
      enabled: enabled,
      hasVibrateApi: hasVibrateApi,
      hasCapacitorHaptics: hasCapacitorHaptics(),
      hasWebkitHapticsBridge: hasWebkitHapticsBridge(),
      hasNativeBridge: hasNativeBridge(),
      reducedMotion: Boolean(reducedMotionQuery && reducedMotionQuery.matches),
      canHaptic: canHaptic(),
      userAgent:
        typeof navigator !== "undefined" && navigator.userAgent
          ? navigator.userAgent
          : "",
      platform:
        typeof navigator !== "undefined" && navigator.platform ? navigator.platform : ""
    };
  };

  var startLoop = function (patternName, intervalMs) {
    stopLoop();
    if (!canHaptic()) {
      return;
    }

    var gap = typeof intervalMs === "number" && intervalMs >= 80 ? intervalMs : 140;
    play(patternName);
    loopTimer = window.setInterval(function () {
      play(patternName);
    }, gap);
  };

  var isDisabled = function (element) {
    if (!element) {
      return true;
    }
    if (element.matches(":disabled")) {
      return true;
    }
    return (
      element.getAttribute("aria-disabled") === "true" ||
      element.classList.contains("is-disabled")
    );
  };

  var shouldAutoHaptic = function (button) {
    if (!button) {
      return false;
    }

    if (button.hasAttribute("data-haptic")) {
      return true;
    }

    if (
      button.classList.contains("project-copy-action") ||
      button.classList.contains("depth-blur-overlay-nav-button") ||
      button.classList.contains("depth-blur-overlay-close") ||
      button.classList.contains("nav-company-menu-item") ||
      button.classList.contains("nav-company-dropdown") ||
      button.classList.contains("nav-swap-button")
    ) {
      return true;
    }

    var ariaLabel = button.getAttribute("aria-label") || "";
    return /close|dismiss|cancel|back/i.test(ariaLabel);
  };

  var classify = function (button) {
    if (!button) {
      return "tap";
    }

    var explicit = button.getAttribute("data-haptic");
    if (explicit && patterns[explicit]) {
      return explicit;
    }

    if (button.classList.contains("project-copy-action")) {
      return "success";
    }

    if (
      button.classList.contains("depth-blur-overlay-close") ||
      /close|dismiss|cancel|back/i.test(button.getAttribute("aria-label") || "")
    ) {
      return "nudge";
    }

    if (
      button.classList.contains("depth-blur-overlay-nav-button") ||
      button.classList.contains("nav-company-menu-item") ||
      button.classList.contains("nav-company-dropdown") ||
      button.classList.contains("nav-swap-button")
    ) {
      return "tap";
    }

    return "tap";
  };

  var onActivation = function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") {
      return;
    }

    var control = target.closest('button, [role="button"]');
    if (!control || isDisabled(control)) {
      return;
    }
    if (!shouldAutoHaptic(control)) {
      return;
    }

    play(classify(control));
  };

  enabled = loadEnabledPreference();
  reflectEnabledState();
  document.addEventListener("click", onActivation, true);

  window.siteHaptics = {
    play: play,
    cancel: stopLoop,
    startLoop: startLoop,
    stopLoop: stopLoop,
    setEnabled: setEnabled,
    isEnabled: function () {
      return enabled;
    },
    toggle: function () {
      return setEnabled(!enabled);
    },
    diagnostics: diagnostics,
    patterns: patterns,
    supported: canHaptic
  };
})();
