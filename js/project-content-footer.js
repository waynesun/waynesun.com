(function () {
  var HIGHLIGHT_CARD_COUNT = 5;
  var CLOSE_FADE_FALLBACK_MS = 760;
  var blurOverlayState = {
    overlay: null,
    closeButton: null,
    prevButton: null,
    nextButton: null,
    title: null,
    track: null,
    activeTrigger: null,
    previousFocus: null,
    inertSiblings: [],
    isOpen: false,
    isKeyListenerAttached: false,
    scrollRaf: 0,
    closeAnimationTimer: 0,
    phase: "closed",
    scrollLockPaddingRight: "",
    sourceRect: null,
  };

  var disabledActionTooltipState = {
    element: null,
    activeAnchor: null,
    isListening: false,
  };

  var resetActionControlStates = function () {
    var controls = document.querySelectorAll(".project-copy-action");
    for (var i = 0; i < controls.length; i += 1) {
      controls[i].classList.remove("is-active");
      controls[i].classList.remove("is-pressing");
    }
  };

  var getProjectTitle = function (project) {
    if (!project) {
      return "Untitled Project";
    }

    var titleEl = project.querySelector(".project-title");
    if (!titleEl) {
      return "Untitled Project";
    }

    var titleText = titleEl.textContent ? titleEl.textContent.trim() : "";
    return titleText || "Untitled Project";
  };

  var createHighlightCard = function (projectTitle, index, totalCount) {
    var card = document.createElement("article");
    var orderLabel = "Card " + (index + 1) + " of " + totalCount;
    card.className = "depth-highlight-card";
    card.setAttribute("aria-label", projectTitle + " " + orderLabel);
    card.style.setProperty("--card-stagger-index", String(index));
    card.style.setProperty("--card-enter-from-x", "0px");
    card.style.setProperty("--card-enter-from-y", "24px");
    card.style.setProperty("--card-enter-rotate-x", "1.1deg");
    card.style.setProperty("--card-enter-rotate-y", "0deg");
    card.style.setProperty("--card-enter-rotate-z", "0deg");
    card.style.setProperty("--card-enter-scale", "0.955");
    card.style.setProperty("--card-enter-origin-x", "50%");
    card.style.setProperty("--card-enter-origin-y", "50%");

    var description = document.createElement("p");
    description.className = "depth-highlight-card-description";
    description.textContent = orderLabel + " \u2022 description goes here";

    card.appendChild(description);
    return card;
  };

  var getFocusableElements = function (container) {
    if (!container) {
      return [];
    }

    return container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
  };

  var setSiblingsInertState = function (shouldBeInert) {
    if (!blurOverlayState.overlay) {
      return;
    }

    if (shouldBeInert) {
      blurOverlayState.inertSiblings = [];
      var bodyChildren = document.body.children;
      for (var i = 0; i < bodyChildren.length; i += 1) {
        var sibling = bodyChildren[i];
        if (sibling === blurOverlayState.overlay) {
          continue;
        }

        blurOverlayState.inertSiblings.push({
          element: sibling,
          inert: Boolean(sibling.inert),
          ariaHidden: sibling.getAttribute("aria-hidden"),
        });

        sibling.inert = true;
        sibling.setAttribute("aria-hidden", "true");
      }
      return;
    }

    for (var j = 0; j < blurOverlayState.inertSiblings.length; j += 1) {
      var item = blurOverlayState.inertSiblings[j];
      item.element.inert = item.inert;

      if (item.ariaHidden === null) {
        item.element.removeAttribute("aria-hidden");
      } else {
        item.element.setAttribute("aria-hidden", item.ariaHidden);
      }
    }
    blurOverlayState.inertSiblings = [];
  };

  var getNearestCardIndex = function () {
    if (!blurOverlayState.track) {
      return 0;
    }

    var cards = blurOverlayState.track.children;
    if (!cards.length) {
      return 0;
    }

    var targetLeft = blurOverlayState.track.scrollLeft;
    var nearestIndex = 0;
    var nearestDistance = Number.POSITIVE_INFINITY;

    for (var i = 0; i < cards.length; i += 1) {
      var distance = Math.abs(cards[i].offsetLeft - targetLeft);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = i;
      }
    }

    return nearestIndex;
  };

  var updateNavButtons = function () {
    if (!blurOverlayState.track || !blurOverlayState.prevButton || !blurOverlayState.nextButton) {
      return;
    }

    var total = blurOverlayState.track.children.length;
    if (!total) {
      blurOverlayState.prevButton.disabled = true;
      blurOverlayState.nextButton.disabled = true;
      return;
    }

    var index = getNearestCardIndex();
    blurOverlayState.prevButton.disabled = index <= 0;
    blurOverlayState.nextButton.disabled = index >= total - 1;
  };

  var scrollToCardIndex = function (nextIndex, behavior) {
    if (!blurOverlayState.track) {
      return;
    }

    var cards = blurOverlayState.track.children;
    if (!cards.length) {
      return;
    }

    var clamped = nextIndex;
    if (clamped < 0) {
      clamped = 0;
    } else if (clamped > cards.length - 1) {
      clamped = cards.length - 1;
    }

    blurOverlayState.prevButton.disabled = clamped <= 0;
    blurOverlayState.nextButton.disabled = clamped >= cards.length - 1;

    blurOverlayState.track.scrollTo({
      left: cards[clamped].offsetLeft,
      behavior: behavior || "smooth",
    });
  };

  var clamp = function (value, min, max) {
    return Math.max(min, Math.min(max, value));
  };

  var getTransitionSourceRect = function (triggerButton) {
    if (!triggerButton || typeof triggerButton.getBoundingClientRect !== "function") {
      return null;
    }
    var rect = triggerButton.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) {
      return null;
    }

    return rect;
  };

  var setOverlayOrigin = function (overlay, activationEvent, fallbackRect) {
    if (!overlay) {
      return;
    }

    var originX = "";
    var originY = "";

    if (
      activationEvent &&
      typeof activationEvent.clientX === "number" &&
      typeof activationEvent.clientY === "number"
    ) {
      originX = activationEvent.clientX + "px";
      originY = activationEvent.clientY + "px";
    } else if (fallbackRect) {
      originX = fallbackRect.left + fallbackRect.width / 2 + "px";
      originY = fallbackRect.top + fallbackRect.height / 2 + "px";
    }

    if (originX && originY) {
      overlay.style.setProperty("--overlay-origin-x", originX);
      overlay.style.setProperty("--overlay-origin-y", originY);
      overlay.setAttribute("data-overlay-origin-x", originX);
      overlay.setAttribute("data-overlay-origin-y", originY);
    } else {
      overlay.style.removeProperty("--overlay-origin-x");
      overlay.style.removeProperty("--overlay-origin-y");
      overlay.removeAttribute("data-overlay-origin-x");
      overlay.removeAttribute("data-overlay-origin-y");
    }
  };

  var applySourceGeometry = function (overlay, sourceRect) {
    if (!overlay) {
      return;
    }

    if (!sourceRect) {
      overlay.style.removeProperty("--overlay-content-tx");
      overlay.style.removeProperty("--overlay-content-ty");
      overlay.style.removeProperty("--overlay-content-sx");
      overlay.style.removeProperty("--overlay-content-sy");
      overlay.style.removeProperty("--overlay-content-radius");
      return;
    }

    var vw = Math.max(window.innerWidth || 0, 1);
    var vh = Math.max(window.innerHeight || 0, 1);
    var centerX = sourceRect.left + sourceRect.width / 2;
    var centerY = sourceRect.top + sourceRect.height / 2;
    var tx = centerX - vw / 2;
    var ty = centerY - vh / 2;
    var sx = clamp(sourceRect.width / vw, 0.06, 1);
    var sy = clamp(sourceRect.height / vh, 0.045, 1);

    overlay.style.setProperty("--overlay-content-tx", tx.toFixed(2) + "px");
    overlay.style.setProperty("--overlay-content-ty", ty.toFixed(2) + "px");
    overlay.style.setProperty("--overlay-content-sx", sx.toFixed(4));
    overlay.style.setProperty("--overlay-content-sy", sy.toFixed(4));
    overlay.style.setProperty("--overlay-content-radius", "7px");
  };

  var resetIdentityGeometry = function (overlay) {
    if (!overlay) {
      return;
    }

    overlay.style.setProperty("--overlay-content-tx", "0px");
    overlay.style.setProperty("--overlay-content-ty", "0px");
    overlay.style.setProperty("--overlay-content-sx", "1");
    overlay.style.setProperty("--overlay-content-sy", "1");
    overlay.style.setProperty("--overlay-content-radius", "0px");
  };

  var finalizeClose = function () {
    if (!blurOverlayState.overlay) {
      return;
    }

    blurOverlayState.overlay.classList.remove("is-closing");
    blurOverlayState.overlay.classList.remove("is-opening");
    blurOverlayState.overlay.hidden = true;
    blurOverlayState.phase = "closed";
    blurOverlayState.sourceRect = null;
    resetIdentityGeometry(blurOverlayState.overlay);

    if (blurOverlayState.closeAnimationTimer) {
      window.clearTimeout(blurOverlayState.closeAnimationTimer);
      blurOverlayState.closeAnimationTimer = 0;
    }
  };

  var lockPageScroll = function () {
    var scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    blurOverlayState.scrollLockPaddingRight = document.body.style.paddingRight || "";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = scrollbarWidth + "px";
    }
    document.body.classList.add("is-depth-blur-open");
  };

  var unlockPageScroll = function () {
    document.body.classList.remove("is-depth-blur-open");
    document.body.style.paddingRight = blurOverlayState.scrollLockPaddingRight;
    blurOverlayState.scrollLockPaddingRight = "";
  };

  var updateCarouselStatus = function () {
    if (!blurOverlayState.track) {
      return;
    }

    var totalSlides = blurOverlayState.track.children.length;
    if (!totalSlides) {
      updateNavButtons();
      return;
    }

    updateNavButtons();
  };

  var queueCarouselStatusUpdate = function () {
    if (blurOverlayState.scrollRaf) {
      return;
    }

    blurOverlayState.scrollRaf = window.requestAnimationFrame(function () {
      blurOverlayState.scrollRaf = 0;
      updateCarouselStatus();
    });
  };

  var applyCardStaggerFromOrigin = function () {
    if (!blurOverlayState.overlay || !blurOverlayState.track) {
      return;
    }

    var cards = blurOverlayState.track.children;
    if (!cards.length) {
      return;
    }

    var mid = (cards.length - 1) / 2;
    for (var i = 0; i < cards.length; i += 1) {
      var card = cards[i];
      var fanIndex = i - mid;
      card.style.setProperty("--card-enter-from-x", "0px");
      card.style.setProperty("--card-enter-from-y", "24px");
      card.style.setProperty("--card-enter-rotate-x", "1.1deg");
      card.style.setProperty("--card-enter-rotate-y", "0deg");
      card.style.setProperty("--card-enter-rotate-z", (fanIndex * 0.4).toFixed(2) + "deg");
      card.style.setProperty("--card-enter-scale", "0.955");
      card.style.setProperty("--card-enter-origin-x", "50%");
      card.style.setProperty("--card-enter-origin-y", "50%");
      card.style.setProperty("--card-stagger-index", String(i));
    }
  };

  var trapFocusInOverlay = function (event) {
    if (!blurOverlayState.overlay || event.key !== "Tab") {
      return;
    }

    var focusables = getFocusableElements(blurOverlayState.overlay);
    if (!focusables.length) {
      event.preventDefault();
      return;
    }

    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    var current = document.activeElement;

    if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus();
      return;
    }

    if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  };

  var renderProjectHighlights = function (project) {
    if (!blurOverlayState.track || !blurOverlayState.title) {
      return;
    }

    var projectTitle = getProjectTitle(project);
    blurOverlayState.title.textContent = projectTitle;
    blurOverlayState.track.innerHTML = "";

    for (var cardIndex = 0; cardIndex < HIGHLIGHT_CARD_COUNT; cardIndex += 1) {
      blurOverlayState.track.appendChild(
        createHighlightCard(projectTitle, cardIndex, HIGHLIGHT_CARD_COUNT)
      );
    }

    blurOverlayState.track.scrollTo({ left: 0, behavior: "auto" });
    updateCarouselStatus();
  };

  var navigateTrackByCard = function (direction) {
    if (!blurOverlayState.track || !blurOverlayState.isOpen) {
      return;
    }

    var currentIndex = getNearestCardIndex();
    scrollToCardIndex(currentIndex + direction, "smooth");
  };

  var closeBlurOverlay = function () {
    if (!blurOverlayState.overlay) {
      return;
    }

    if (blurOverlayState.phase === "closed" || blurOverlayState.phase === "closing") {
      return;
    }

    if (blurOverlayState.closeAnimationTimer) {
      window.clearTimeout(blurOverlayState.closeAnimationTimer);
      blurOverlayState.closeAnimationTimer = 0;
    }

    blurOverlayState.phase = "closing";
    blurOverlayState.overlay.classList.remove("is-open");
    blurOverlayState.overlay.classList.remove("is-opening");
    blurOverlayState.overlay.classList.remove("is-closing");
    blurOverlayState.overlay.classList.add("is-closing");
    applySourceGeometry(blurOverlayState.overlay, blurOverlayState.sourceRect);
    blurOverlayState.overlay.setAttribute("aria-hidden", "true");
    unlockPageScroll();
    setSiblingsInertState(false);
    blurOverlayState.isOpen = false;

    if (blurOverlayState.isKeyListenerAttached) {
      document.removeEventListener("keydown", onBlurOverlayKeydown);
      blurOverlayState.isKeyListenerAttached = false;
    }

    resetActionControlStates();

    if (blurOverlayState.scrollRaf) {
      window.cancelAnimationFrame(blurOverlayState.scrollRaf);
      blurOverlayState.scrollRaf = 0;
    }

    var returnTarget = blurOverlayState.activeTrigger || blurOverlayState.previousFocus;
    if (returnTarget && typeof returnTarget.focus === "function") {
      try {
        returnTarget.focus({ preventScroll: true });
      } catch (error) {
        returnTarget.focus();
      }
    }

    blurOverlayState.activeTrigger = null;
    blurOverlayState.previousFocus = null;

    blurOverlayState.closeAnimationTimer = window.setTimeout(function () {
      finalizeClose();
    }, CLOSE_FADE_FALLBACK_MS);
  };

  var onBlurOverlayKeydown = function (event) {
    if (event.key === "Escape") {
      if (!blurOverlayState.isOpen) {
        return;
      }
      closeBlurOverlay();
      return;
    }

    if (!blurOverlayState.isOpen) {
      return;
    }

    if (event.key === "Tab") {
      trapFocusInOverlay(event);
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      navigateTrackByCard(1);
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      navigateTrackByCard(-1);
    }
  };

  var ensureBlurOverlay = function () {
    if (blurOverlayState.overlay) {
      return blurOverlayState.overlay;
    }

    var overlay = document.createElement("div");
    overlay.className = "depth-blur-overlay";
    overlay.setAttribute("aria-hidden", "true");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.hidden = true;

    var closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "depth-blur-overlay-close";
    closeButton.setAttribute("aria-label", "Close highlights overlay");
    closeButton.textContent = "X";

    var content = document.createElement("div");
    content.className = "depth-blur-overlay-content";

    var title = document.createElement("p");
    title.className = "depth-blur-overlay-title";
    title.id = "depthBlurOverlayTitle";
    title.textContent = "Untitled Project";
    overlay.setAttribute("aria-labelledby", title.id);

    var track = document.createElement("div");
    track.className = "depth-blur-overlay-track";
    track.setAttribute("aria-label", "Highlights carousel");

    var nav = document.createElement("div");
    nav.className = "depth-blur-overlay-nav";

    var prevButton = document.createElement("button");
    prevButton.type = "button";
    prevButton.className = "depth-blur-overlay-nav-button";
    prevButton.setAttribute("aria-label", "Previous highlight card");
    prevButton.textContent = "\u2039";
    prevButton.style.setProperty("--nav-button-index", "0");

    var nextButton = document.createElement("button");
    nextButton.type = "button";
    nextButton.className = "depth-blur-overlay-nav-button";
    nextButton.setAttribute("aria-label", "Next highlight card");
    nextButton.textContent = "\u203a";
    nextButton.style.setProperty("--nav-button-index", "1");

    nav.appendChild(prevButton);
    nav.appendChild(nextButton);

    content.appendChild(track);
    content.appendChild(nav);
    overlay.appendChild(title);
    overlay.appendChild(content);
    overlay.appendChild(closeButton);
    document.body.appendChild(overlay);

    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) {
        closeBlurOverlay();
      }
    });
    overlay.addEventListener("transitionend", function (event) {
      if (event.target !== overlay || event.propertyName !== "opacity") {
        return;
      }

      if (blurOverlayState.phase === "closing") {
        finalizeClose();
        return;
      }

      if (blurOverlayState.phase === "opening") {
        blurOverlayState.phase = "open";
        overlay.classList.remove("is-opening");
      }
    });

    track.addEventListener("scroll", queueCarouselStatusUpdate, { passive: true });
    track.addEventListener("click", function (event) {
      if (event.target === track) {
        closeBlurOverlay();
      }
    });
    nav.addEventListener("click", function (event) {
      if (event.target === nav) {
        closeBlurOverlay();
      }
    });
    prevButton.addEventListener("click", function () {
      navigateTrackByCard(-1);
    });
    nextButton.addEventListener("click", function () {
      navigateTrackByCard(1);
    });
    closeButton.addEventListener("click", closeBlurOverlay);

    blurOverlayState.overlay = overlay;
    blurOverlayState.closeButton = closeButton;
    blurOverlayState.prevButton = prevButton;
    blurOverlayState.nextButton = nextButton;
    blurOverlayState.title = title;
    blurOverlayState.track = track;
    return overlay;
  };

  var openBlurOverlay = function (triggerButton, project) {
    var overlay = ensureBlurOverlay();
    resetActionControlStates();

    if (blurOverlayState.phase === "opening" || blurOverlayState.phase === "open") {
      return;
    }

    if (blurOverlayState.phase === "closing") {
      finalizeClose();
    }

    if (blurOverlayState.closeAnimationTimer) {
      window.clearTimeout(blurOverlayState.closeAnimationTimer);
      blurOverlayState.closeAnimationTimer = 0;
    }

    overlay.hidden = false;
    overlay.classList.remove("is-closing");
    overlay.classList.remove("is-opening");
    renderProjectHighlights(project);
    applyCardStaggerFromOrigin();
    blurOverlayState.sourceRect = getTransitionSourceRect(triggerButton);
    applySourceGeometry(overlay, blurOverlayState.sourceRect);
    blurOverlayState.previousFocus = document.activeElement;
    blurOverlayState.phase = "opening";
    overlay.classList.add("is-opening");

    window.requestAnimationFrame(function () {
      resetIdentityGeometry(overlay);
      overlay.classList.add("is-open");
      overlay.setAttribute("aria-hidden", "false");
    });

    lockPageScroll();
    setSiblingsInertState(true);
    blurOverlayState.isOpen = true;

    if (!blurOverlayState.isKeyListenerAttached) {
      document.addEventListener("keydown", onBlurOverlayKeydown);
      blurOverlayState.isKeyListenerAttached = true;
    }

    blurOverlayState.activeTrigger = triggerButton;

    if (blurOverlayState.closeButton) {
      blurOverlayState.closeButton.focus();
    }
  };

  var getProjectUrl = function (project) {
    var mediaLink = project.querySelector("a.project-media-wrap[href]");
    return mediaLink ? mediaLink.href : "";
  };

  var ensureDisabledActionTooltip = function () {
    if (disabledActionTooltipState.element) {
      return disabledActionTooltipState.element;
    }

    var tooltip = document.createElement("div");
    tooltip.className = "project-copy-action-tooltip";
    tooltip.setAttribute("role", "note");
    tooltip.setAttribute("aria-hidden", "true");
    tooltip.textContent = "Check back soon!";
    document.body.appendChild(tooltip);
    disabledActionTooltipState.element = tooltip;
    return tooltip;
  };

  var positionDisabledActionTooltip = function (anchor) {
    var tooltip = ensureDisabledActionTooltip();
    if (!anchor || !tooltip) {
      return;
    }

    var rect = anchor.getBoundingClientRect();
    tooltip.style.left = rect.left + rect.width / 2 + "px";
    tooltip.style.top = rect.top + "px";
  };

  var hideDisabledActionTooltip = function () {
    if (!disabledActionTooltipState.element) {
      return;
    }

    disabledActionTooltipState.element.classList.remove("is-visible");
    disabledActionTooltipState.element.setAttribute("aria-hidden", "true");
    disabledActionTooltipState.activeAnchor = null;
  };

  var showDisabledActionTooltip = function (anchor) {
    var tooltip = ensureDisabledActionTooltip();
    disabledActionTooltipState.activeAnchor = anchor;
    positionDisabledActionTooltip(anchor);
    tooltip.classList.add("is-visible");
    tooltip.setAttribute("aria-hidden", "false");

    if (!disabledActionTooltipState.isListening) {
      window.addEventListener("scroll", function () {
        if (disabledActionTooltipState.activeAnchor) {
          positionDisabledActionTooltip(disabledActionTooltipState.activeAnchor);
        }
      });
      window.addEventListener("resize", function () {
        if (disabledActionTooltipState.activeAnchor) {
          positionDisabledActionTooltip(disabledActionTooltipState.activeAnchor);
        }
      });
      disabledActionTooltipState.isListening = true;
    }
  };

  var getStatusValue = function (project, hasPublicLink) {
    var explicitStatus = project.getAttribute("data-status");
    if (explicitStatus) {
      return explicitStatus;
    }
    return hasPublicLink ? "Live case study" : "Archived";
  };

  var hasLiveCaseStudyContent = function (project, hasPublicLink) {
    var liveContentValue = project.getAttribute("data-live-content");
    if (liveContentValue === "true") {
      return true;
    }
    if (liveContentValue === "false") {
      return false;
    }
    return hasPublicLink;
  };

  var isBoosterPackProject = function (project) {
    var company = project.closest(".project-company");
    if (!company) {
      return false;
    }
    return (
      company.getAttribute("data-company") === "figma" &&
      project.getAttribute("data-node-id") === "1:96"
    );
  };

  var createControlFooter = function (project) {
    var copyContainer = project.querySelector(".project-copy");
    if (!copyContainer) {
      return;
    }

    if (project.querySelector(".project-copy-footer")) {
      return;
    }

    var url = getProjectUrl(project);
    var hasPublicLink = Boolean(url);
    var hasLiveContent =
      hasLiveCaseStudyContent(project, hasPublicLink) && isBoosterPackProject(project);
    var statusValue = getStatusValue(project, hasPublicLink);
    var actionLabel = hasLiveContent
      ? project.getAttribute("data-action-label") || "Open booster pack"
      : project.getAttribute("data-action-label-disabled") || "WIP";
    var footer = document.createElement("div");
    footer.className = "project-copy-footer";

    var statusMeta = document.createElement("div");
    statusMeta.className = "project-copy-meta";
    statusMeta.innerHTML =
      '<p class="project-copy-meta-label">Status</p><p class="project-copy-meta-value"></p>';
    statusMeta.querySelector(".project-copy-meta-value").textContent = statusValue;
    footer.appendChild(statusMeta);

    var actionWrap = document.createElement("div");
    actionWrap.className = "project-copy-action-wrap";

    var actionControl = document.createElement("button");
    actionControl.className = "project-copy-action";
    actionControl.type = "button";
    actionControl.setAttribute("data-haptic", hasLiveContent ? "success" : "tap");

    var actionLabelEl = document.createElement("span");
    actionLabelEl.className = "project-copy-action-label";
    actionLabelEl.textContent = actionLabel;

    if (hasLiveContent) {
      var actionIcon = document.createElement("img");
      actionIcon.className = "project-copy-action-icon";
      actionIcon.setAttribute("aria-hidden", "true");
      actionIcon.src = "./assets/icons/ico-play.svg";
      actionIcon.alt = "";
      actionIcon.width = 24;
      actionIcon.height = 24;
      actionIcon.decoding = "async";
      actionControl.appendChild(actionIcon);
    } else {
      actionControl.disabled = true;
      actionControl.classList.add("project-copy-action--disabled");
      actionControl.setAttribute("aria-disabled", "true");
      actionWrap.addEventListener("mouseenter", function () {
        showDisabledActionTooltip(actionControl);
      });
      actionWrap.addEventListener("mouseleave", hideDisabledActionTooltip);
      actionWrap.addEventListener("mousemove", function () {
        if (disabledActionTooltipState.activeAnchor === actionControl) {
          positionDisabledActionTooltip(actionControl);
        }
      });
    }
    actionControl.appendChild(actionLabelEl);
    if (hasLiveContent) {
      actionControl.addEventListener("click", function (event) {
        if (window.siteHaptics && typeof window.siteHaptics.play === "function") {
          window.siteHaptics.play("success");
        }
        setOverlayOrigin(ensureBlurOverlay(), event, getTransitionSourceRect(actionControl));
        openBlurOverlay(actionControl, project);
      });
    }
    actionWrap.appendChild(actionControl);
    footer.appendChild(actionWrap);

    if (copyContainer.nextSibling) {
      project.insertBefore(footer, copyContainer.nextSibling);
    } else {
      project.appendChild(footer);
    }
  };

  var projects = document.querySelectorAll(".project");
  for (var i = 0; i < projects.length; i += 1) {
    createControlFooter(projects[i]);
  }

  // Prime the overlay so the first open animates from a settled initial state.
  ensureBlurOverlay();
})();
