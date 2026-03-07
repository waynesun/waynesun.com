(function () {
  var footer = document.querySelector(".bio-footer");
  var wavePath = document.querySelector(".bio-footer-wave-path");
  if (!footer) {
    return;
  }
  if (!wavePath) {
    return;
  }

  var reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var running = false;
  var rafId = 0;
  var lastY = window.scrollY || window.pageYOffset || 0;
  var lastT = performance.now();
  var velocity = 0;
  var impulse = 0;

  var clamp = function (value, min, max) {
    return Math.min(max, Math.max(min, value));
  };

  var isFooterActive = function () {
    var rect = footer.getBoundingClientRect();
    var vh = window.innerHeight || 0;
    return rect.top < vh && rect.bottom > vh * 0.45;
  };

  var buildPath = function (amp, sway, phase) {
    var points = [];
    var count = 12;
    var width = 1200;
    var baseY = 92;
    var step = width / count;

    for (var i = 0; i <= count; i += 1) {
      var x = i * step;
      var rippleA = Math.sin(phase * 0.9 + i * 0.46);
      var rippleB = Math.sin(phase * 0.56 + i * 0.79 + 0.7);
      var tilt = ((i - count / 2) / count) * sway * 0.32;
      var y = baseY + amp * (rippleA * 0.62 + rippleB * 0.18) + tilt;
      points.push({
        x: x,
        y: clamp(y, 74, 104)
      });
    }

    // Two smoothing passes to eliminate any sharp local spikes.
    var passOne = [];
    for (var j = 0; j < points.length; j += 1) {
      if (j === 0 || j === points.length - 1) {
        passOne.push({ x: points[j].x, y: points[j].y });
      } else {
        passOne.push({
          x: points[j].x,
          y: points[j - 1].y * 0.25 + points[j].y * 0.5 + points[j + 1].y * 0.25
        });
      }
    }

    var smooth = [];
    for (var k = 0; k < passOne.length; k += 1) {
      if (k === 0 || k === passOne.length - 1) {
        smooth.push({ x: passOne[k].x, y: passOne[k].y });
      } else {
        smooth.push({
          x: passOne[k].x,
          y: passOne[k - 1].y * 0.2 + passOne[k].y * 0.6 + passOne[k + 1].y * 0.2
        });
      }
    }

    var d = "M0 120 L0 " + smooth[0].y.toFixed(2);
    for (var m = 1; m < smooth.length; m += 1) {
      var prev = smooth[m - 1];
      var next = smooth[m];
      var midX = (prev.x + next.x) * 0.5;
      var midY = (prev.y + next.y) * 0.5;
      d +=
        " Q " +
        prev.x.toFixed(2) +
        " " +
        prev.y.toFixed(2) +
        " " +
        midX.toFixed(2) +
        " " +
        midY.toFixed(2);
    }
    var end = smooth[smooth.length - 1];
    d += " T " + end.x.toFixed(2) + " " + end.y.toFixed(2);
    d += " L1200 120 Z";
    return d;
  };

  var writeWave = function (amp, sway, phase) {
    wavePath.setAttribute("d", buildPath(amp, sway, phase));
  };

  var stop = function () {
    running = false;
    rafId = 0;
  };

  var frame = function (now) {
    if (reducedMotionQuery.matches) {
      writeWave(0, 0, 0);
      stop();
      return;
    }

    impulse *= 0.92;
    impulse = clamp(impulse, 0, 16);

    var phase = now * 0.0062;
    var sway = Math.sin(phase * 0.95) * impulse * 0.5;
    writeWave(impulse, sway, phase);

    if (impulse < 0.06) {
      writeWave(0, 0, phase);
      stop();
      return;
    }

    rafId = window.requestAnimationFrame(frame);
  };

  var start = function () {
    if (running) {
      return;
    }
    running = true;
    rafId = window.requestAnimationFrame(frame);
  };

  var onScroll = function () {
    var now = performance.now();
    var y = window.scrollY || window.pageYOffset || 0;
    var dt = Math.max(16, now - lastT);
    var instantVelocity = ((y - lastY) / dt) * 16.667;
    velocity = velocity * 0.8 + instantVelocity * 0.2;

    if (isFooterActive()) {
      impulse += Math.abs(velocity) * 1.25;
      impulse = clamp(impulse, 0, 16);
      start();
    }

    lastY = y;
    lastT = now;
  };

  var onMotionChange = function () {
    if (reducedMotionQuery.matches) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      stop();
      writeWave(0, 0, 0);
      return;
    }
    onScroll();
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  if (typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", onMotionChange);
  } else if (typeof reducedMotionQuery.addListener === "function") {
    reducedMotionQuery.addListener(onMotionChange);
  }

  onMotionChange();
})();
