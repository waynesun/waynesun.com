(function () {
  var avatars = document.querySelectorAll(".profile-avatar");
  avatars.forEach(function (avatar) {
    avatar.addEventListener("error", function handleImageError() {
      if (avatar.dataset.fallbackApplied === "1") {
        return;
      }
      avatar.dataset.fallbackApplied = "1";
      avatar.src = "./assets/avatar/avatar.svg";
    }, { once: true });
  });

  var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasFinePointer = window.matchMedia("(pointer: fine)").matches;

  if (prefersReducedMotion || !hasFinePointer) {
    return;
  }

  var clamp = function (value, min, max) {
    return Math.max(min, Math.min(max, value));
  };

  var lerp = function (from, to, alpha) {
    return from + (to - from) * alpha;
  };

  var avatarShells = document.querySelectorAll(".profile-avatar-shell");

  avatarShells.forEach(function (shell) {
    var frameId = 0;

    var current = {
      x: 0,
      y: 0,
      scale: 1,
      rotate: 0,
      nx: 0,
      ny: 0,
      pull: 0,
      engage: 0,
    };

    var target = {
      x: 0,
      y: 0,
      scale: 1,
      rotate: 0,
      nx: 0,
      ny: 0,
      pull: 0,
      engage: 0,
    };

    var setIdle = function () {
      target.x = 0;
      target.y = 0;
      target.scale = 1;
      target.rotate = 0;
      target.nx = 0;
      target.ny = 0;
      target.pull = 0;
      target.engage = 0;
    };

    var setStyles = function () {
      var engage = Math.pow(current.engage, 1.2);
      var warpX = current.nx * 8.5 * engage;
      var warpY = current.ny * 8.5 * engage;

      var r1 = clamp(50 - warpX - warpY * 0.55, 42, 60);
      var r2 = clamp(50 + warpX - warpY * 0.55, 42, 60);
      var r3 = clamp(50 + warpX + warpY * 0.55, 42, 60);
      var r4 = clamp(50 - warpX + warpY * 0.55, 42, 60);
      var r5 = clamp(50 - warpY - warpX * 0.4, 42, 60);
      var r6 = clamp(50 - warpY + warpX * 0.4, 42, 60);
      var r7 = clamp(50 + warpY + warpX * 0.4, 42, 60);
      var r8 = clamp(50 + warpY - warpX * 0.4, 42, 60);

      var groundLift = current.pull * 3.2 * engage;
      var groundBlur = current.pull * 4 * engage;
      var softLift = current.pull * 10 * engage;
      var softBlur = current.pull * 16 * engage;

      shell.style.setProperty("--avatar-tx", current.x.toFixed(2) + "px");
      shell.style.setProperty("--avatar-ty", current.y.toFixed(2) + "px");
      shell.style.setProperty("--avatar-scale", (1 + (current.scale - 1) * engage).toFixed(4));
      shell.style.setProperty("--avatar-rotate", (current.rotate * engage).toFixed(2) + "deg");

      shell.style.setProperty("--avatar-r1", r1.toFixed(2) + "%");
      shell.style.setProperty("--avatar-r2", r2.toFixed(2) + "%");
      shell.style.setProperty("--avatar-r3", r3.toFixed(2) + "%");
      shell.style.setProperty("--avatar-r4", r4.toFixed(2) + "%");
      shell.style.setProperty("--avatar-r5", r5.toFixed(2) + "%");
      shell.style.setProperty("--avatar-r6", r6.toFixed(2) + "%");
      shell.style.setProperty("--avatar-r7", r7.toFixed(2) + "%");
      shell.style.setProperty("--avatar-r8", r8.toFixed(2) + "%");

      shell.style.setProperty("--shadow-y", groundLift.toFixed(2) + "px");
      shell.style.setProperty("--shadow-blur", groundBlur.toFixed(2) + "px");
      shell.style.setProperty("--shadow-soft-y", softLift.toFixed(2) + "px");
      shell.style.setProperty("--shadow-soft-blur", softBlur.toFixed(2) + "px");
    };

    var step = function () {
      current.x = lerp(current.x, target.x, 0.11);
      current.y = lerp(current.y, target.y, 0.11);
      current.scale = lerp(current.scale, target.scale, 0.11);
      current.rotate = lerp(current.rotate, target.rotate, 0.11);
      current.nx = lerp(current.nx, target.nx, 0.11);
      current.ny = lerp(current.ny, target.ny, 0.11);
      current.pull = lerp(current.pull, target.pull, 0.08);
      current.engage = lerp(current.engage, target.engage, 0.075);

      setStyles();

      var isSettled =
        Math.abs(current.x - target.x) < 0.03 &&
        Math.abs(current.y - target.y) < 0.03 &&
        Math.abs(current.scale - target.scale) < 0.001 &&
        Math.abs(current.rotate - target.rotate) < 0.04 &&
        Math.abs(current.nx - target.nx) < 0.002 &&
        Math.abs(current.ny - target.ny) < 0.002 &&
        Math.abs(current.pull - target.pull) < 0.01 &&
        Math.abs(current.engage - target.engage) < 0.01;

      if (isSettled && target.pull === 0 && target.engage === 0) {
        shell.classList.remove("is-interacting");
        frameId = 0;
        return;
      }

      frameId = window.requestAnimationFrame(step);
    };

    var requestStep = function () {
      if (!frameId) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    var onPointerEnter = function () {
      shell.classList.add("is-interacting");
      target.engage = 1;
      target.pull = 1;
      target.scale = 1.05;
      target.y = -0.6;
      requestStep();
    };

    var onPointerMove = function (event) {
      var rect = shell.getBoundingClientRect();
      var centerX = rect.left + rect.width / 2;
      var centerY = rect.top + rect.height / 2;

      var nx = clamp((event.clientX - centerX) / (rect.width / 2), -1, 1);
      var ny = clamp((event.clientY - centerY) / (rect.height / 2), -1, 1);
      var distance = clamp(Math.hypot(nx, ny), 0, 1);

      target.x = nx * 4.2;
      target.y = ny * 3.4 - 1.8;
      target.scale = 1.09 + distance * 0.08;
      target.rotate = nx * 4.5;
      target.nx = nx;
      target.ny = ny;
      target.pull = 1;
      target.engage = 1;

      requestStep();
    };

    var onPointerLeave = function () {
      setIdle();
      requestStep();
    };

    shell.addEventListener("pointerenter", onPointerEnter);
    shell.addEventListener("pointermove", onPointerMove);
    shell.addEventListener("pointerleave", onPointerLeave);
    shell.addEventListener("pointercancel", onPointerLeave);
  });
})();
