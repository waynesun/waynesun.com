(function () {
  var cards = document.querySelectorAll(".project-media-wrap");
  if (!cards.length) return;

  var coarsePointerQuery = window.matchMedia ? window.matchMedia("(hover: none), (pointer: coarse)") : null;
  var isCoarsePointer = coarsePointerQuery ? coarsePointerQuery.matches : false;

  // Disable depth-of-field interaction entirely on mobile/touch devices.
  if (isCoarsePointer) {
    document.body.classList.remove("is-dof-active");
    cards.forEach(function (card) {
      card.classList.remove("is-pressing");
      var projectEl = card.closest(".project");
      if (projectEl) projectEl.classList.remove("is-dof-focus");
    });
    return;
  }

  var activeProject = null;
  var clearTimer = null;
  var activePressCard = null;

  var clearDof = function () {
    cards.forEach(function (card) {
      card.classList.remove("is-pressing");
    });
    if (activeProject) activeProject.classList.remove("is-dof-focus");
    activePressCard = null;
    activeProject = null;
    document.body.classList.remove("is-dof-active");
  };

  var activateDof = function (projectEl) {
    if (activeProject && activeProject !== projectEl) {
      activeProject.classList.remove("is-dof-focus");
    }
    activeProject = projectEl;
    activeProject.classList.add("is-dof-focus");
    document.body.classList.add("is-dof-active");
  };

  var firstVisibleLinesOfNextUnit = function () {
    if (!activeProject) return false;
    var nextProject = activeProject.nextElementSibling;
    while (nextProject && !nextProject.classList.contains("project")) {
      nextProject = nextProject.nextElementSibling;
    }
    if (!nextProject) return false;

    var rect = nextProject.getBoundingClientRect();
    // "First few lines visible" approximation.
    return rect.top <= window.innerHeight * 0.78;
  };

  var activeCardOutOfView = function () {
    if (!activeProject) return true;
    var wrap = activeProject.querySelector(".project-media-wrap");
    if (!wrap) return true;
    var rect = wrap.getBoundingClientRect();
    return rect.bottom <= 0 || rect.top >= window.innerHeight;
  };

  var maybeExitDof = function () {
    if (!activeProject) return;
    if (activeCardOutOfView() || firstVisibleLinesOfNextUnit()) {
      clearDof();
    }
  };

  cards.forEach(function (card) {
    var projectEl = card.closest(".project");
    if (!projectEl) return;

    card.addEventListener("pointerenter", function () {
      if (clearTimer) {
        window.clearTimeout(clearTimer);
        clearTimer = null;
      }
      activateDof(projectEl);
    });

    card.addEventListener("pointerleave", function () {
      clearTimer = window.setTimeout(clearDof, 80);
    });
  });

  var onScroll = function () {
    maybeExitDof();
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", maybeExitDof);
})();
