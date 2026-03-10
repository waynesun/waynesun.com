(function () {
  var BOOSTER_PACK_IMAGES = [
    {
      optimizedBaseName: "ui3-card-5",
      eyebrow: "SPEED + SCALE",
      headline:
        "It took us about 6 months to complete UI3 + align it with our new product launches at Config 2024",
      footer: "",
      theme: "dark",
    },
    {
      optimizedBaseName: "ui3-card-3",
      eyebrow: "SPEED + SCALE",
      headline: "As we built, we adapted UI3 to support Figma\u2019s next generation of products",
      footer: "TY Natasha, Jenny, Khalil, Keeyen, Jordan, Marco, Giorgio, Joel, NJ",
    },
    {
      optimizedBaseName: "ui3-card-1",
      eyebrow: "QUALITY + SPEED",
      headline: "We converted over 24 properties panel flyouts in Design Editor",
      footer: "TY Joel, Marcin, Tim",
    },
    {
      optimizedBaseName: "ui3-card-2",
      eyebrow: "QUALITY + SCALE",
      headline:
        "We touched up a lot of \u2018invisible details\u2019 and turned them into system standards in our exhaustive UI3 push",
      footer: "TY Ryhan",
    },
    {
      optimizedBaseName: "ui3-card-4",
      eyebrow: "QUALITY",
      headline: "We modernized a lot of surfaces to support UI3",
      footer: "TY Tim, Joel, Ryhan",
    },
    {
      optimizedBaseName: "ui3-card-6",
      eyebrow: "SCALE",
      headline:
        "Figma\u2019s design system was born out of this work. We branded it after libraries in your local community",
      footer: "",
      theme: "blue",
    },
  ];
  var HIGHLIGHT_CARD_COUNT = BOOSTER_PACK_IMAGES.length;
  var CLOSE_FADE_FALLBACK_MS = 760;
  var blurOverlayState = {
    overlay: null,
    closeButton: null,
    prevButton: null,
    nextButton: null,
    title: null,
    track: null,
    status: null,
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
    currentCardIndex: 0,
    lastAnnouncedIndex: -1,
    dragPointerId: null,
    dragStartX: 0,
    dragStartScrollLeft: 0,
    didTrackDrag: false,
    suppressScrollSync: false,
    suppressScrollSyncTimer: 0,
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

  var createHighlightCard = function (projectTitle, index, totalCount, imageMeta) {
    var card = document.createElement("article");
    var inner = document.createElement("div");
    var orderLabel = "Card " + (index + 1) + " of " + totalCount;
    var optimizedBasePath =
      "./assets/optimized/boosterpacks/" + imageMeta.optimizedBaseName + "-760";
    card.className = "depth-highlight-card";
    if (imageMeta.theme) {
      card.classList.add("depth-highlight-card--" + imageMeta.theme);
    }
    card.setAttribute("data-card-index", String(index));
    card.setAttribute("role", "group");
    card.setAttribute("aria-roledescription", "slide");
    card.setAttribute("aria-label", "Card " + (index + 1) + " of " + totalCount);
    card.tabIndex = -1;
    card.setAttribute("data-project-title", projectTitle);
    card.style.setProperty("--card-stagger-index", String(index));
    card.style.setProperty("--card-enter-from-x", "0px");
    card.style.setProperty("--card-enter-from-y", "24px");
    card.style.setProperty("--card-enter-rotate-x", "1.1deg");
    card.style.setProperty("--card-enter-rotate-y", "0deg");
    card.style.setProperty("--card-enter-rotate-z", "0deg");
    card.style.setProperty("--card-enter-scale", "0.955");
    card.style.setProperty("--card-enter-origin-x", "50%");
    card.style.setProperty("--card-enter-origin-y", "50%");
    inner.className = "depth-highlight-card-inner";

    if (!imageMeta.hideImage) {
      var picture = document.createElement("picture");
      picture.className = "depth-highlight-card-picture";

      var avifSource = document.createElement("source");
      avifSource.type = "image/avif";
      avifSource.srcset = optimizedBasePath + ".avif";

      var webpSource = document.createElement("source");
      webpSource.type = "image/webp";
      webpSource.srcset = optimizedBasePath + ".webp";

      var image = document.createElement("img");
      image.className = "depth-highlight-card-image";
      image.src = optimizedBasePath + ".jpg";
      image.alt = projectTitle + " " + orderLabel;
      image.decoding = "async";
      image.loading = index === 0 ? "eager" : "lazy";
      picture.appendChild(avifSource);
      picture.appendChild(webpSource);
      picture.appendChild(image);
      inner.appendChild(picture);
    }

    var topContent = document.createElement("div");
    topContent.className = "depth-highlight-card-copy depth-highlight-card-copy--top";

    var eyebrow = document.createElement("p");
    eyebrow.className = "depth-highlight-card-eyebrow";
    eyebrow.textContent = imageMeta.eyebrow;

    var headline = document.createElement("p");
    headline.className = "depth-highlight-card-headline";
    headline.textContent = imageMeta.headline;

    topContent.appendChild(eyebrow);
    topContent.appendChild(headline);
    inner.appendChild(topContent);

    if (imageMeta.footer) {
      var bottomContent = document.createElement("div");
      bottomContent.className = "depth-highlight-card-copy depth-highlight-card-copy--bottom";

      var footer = document.createElement("p");
      footer.className = "depth-highlight-card-footer";
      footer.textContent = imageMeta.footer;

      bottomContent.appendChild(footer);
      inner.appendChild(bottomContent);
    }
    card.appendChild(inner);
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

    var index = blurOverlayState.currentCardIndex;
    blurOverlayState.prevButton.disabled = index <= 0;
    blurOverlayState.nextButton.disabled = index >= total - 1;
  };

  var updateActiveCardState = function () {
    if (!blurOverlayState.track) {
      return;
    }

    var cards = blurOverlayState.track.children;
    if (!cards.length) {
      return;
    }

    var activeIndex = blurOverlayState.currentCardIndex;

    for (var i = 0; i < cards.length; i += 1) {
      var isActive = i === activeIndex;
      cards[i].classList.toggle("is-selected", isActive);
      cards[i].setAttribute("aria-current", isActive ? "true" : "false");
      cards[i].tabIndex = isActive ? 0 : -1;
    }
  };

  var announceSelectedCard = function () {
    if (!blurOverlayState.status || !blurOverlayState.track) {
      return;
    }

    var cards = blurOverlayState.track.children;
    if (!cards.length) {
      return;
    }

    var activeIndex = blurOverlayState.currentCardIndex;
    if (activeIndex === blurOverlayState.lastAnnouncedIndex) {
      return;
    }

    var card = cards[activeIndex];
    var projectTitle = card ? card.getAttribute("data-project-title") || "Project" : "Project";
    blurOverlayState.status.textContent =
      projectTitle + " card " + (activeIndex + 1) + " of " + cards.length;
    blurOverlayState.lastAnnouncedIndex = activeIndex;
  };

  var focusCardByIndex = function (index) {
    if (!blurOverlayState.track) {
      return;
    }

    var cards = blurOverlayState.track.children;
    if (!cards.length) {
      return;
    }

    if (index < 0 || index > cards.length - 1) {
      return;
    }

    var target = cards[index];
    if (!target || typeof target.focus !== "function") {
      return;
    }

    try {
      target.focus({ preventScroll: true });
    } catch (error) {
      target.focus();
    }
  };

  var isEditableElement = function (element) {
    if (!element || typeof element.matches !== "function") {
      return false;
    }

    return (
      element.matches("input, textarea, select") ||
      element.isContentEditable === true
    );
  };

  var isInOverlayContext = function () {
    if (!blurOverlayState.overlay) {
      return false;
    }

    var active = document.activeElement;
    return Boolean(active && blurOverlayState.overlay.contains(active));
  };

  var setActiveCardIndex = function (activeIndex) {
    if (!blurOverlayState.track) {
      return;
    }

    var cards = blurOverlayState.track.children;
    if (!cards.length) {
      return;
    }

    var clamped = activeIndex;
    if (clamped < 0) {
      clamped = 0;
    } else if (clamped > cards.length - 1) {
      clamped = cards.length - 1;
    }

    blurOverlayState.currentCardIndex = clamped;
    updateNavButtons();
    updateActiveCardState();
    announceSelectedCard();
  };

  var getTrackPaddingLeft = function () {
    if (!blurOverlayState.track) {
      return 0;
    }

    var computedTrackStyle = window.getComputedStyle(blurOverlayState.track);
    return parseFloat(computedTrackStyle.paddingLeft || "0") || 0;
  };

  var getCardScrollLeft = function (card) {
    if (!card) {
      return 0;
    }

    return Math.max(0, card.offsetLeft - getTrackPaddingLeft());
  };

  var findNearestCardIndexFromScroll = function () {
    if (!blurOverlayState.track) {
      return 0;
    }

    var cards = blurOverlayState.track.children;
    if (!cards.length) {
      return 0;
    }

    var currentLeft = blurOverlayState.track.scrollLeft;
    var nearestIndex = 0;
    var nearestDistance = Infinity;

    for (var i = 0; i < cards.length; i += 1) {
      var candidateLeft = getCardScrollLeft(cards[i]);
      var distance = Math.abs(candidateLeft - currentLeft);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = i;
      }
    }

    return nearestIndex;
  };

  var syncSelectedIndexFromScroll = function () {
    if (!blurOverlayState.track) {
      return;
    }
    if (blurOverlayState.suppressScrollSync) {
      updateNavButtons();
      updateActiveCardState();
      return;
    }

    var cards = blurOverlayState.track.children;
    if (!cards.length) {
      return;
    }

    var nearestIndex = findNearestCardIndexFromScroll();
    if (nearestIndex !== blurOverlayState.currentCardIndex) {
      setActiveCardIndex(nearestIndex);
      focusCardByIndex(nearestIndex);
      return;
    }

    updateNavButtons();
    updateActiveCardState();
  };

  var suppressScrollSyncFor = function (durationMs) {
    blurOverlayState.suppressScrollSync = true;

    if (blurOverlayState.suppressScrollSyncTimer) {
      window.clearTimeout(blurOverlayState.suppressScrollSyncTimer);
    }

    blurOverlayState.suppressScrollSyncTimer = window.setTimeout(function () {
      blurOverlayState.suppressScrollSync = false;
      blurOverlayState.suppressScrollSyncTimer = 0;
    }, durationMs || 160);
  };

  var clearScrollSyncSuppression = function () {
    if (blurOverlayState.suppressScrollSyncTimer) {
      window.clearTimeout(blurOverlayState.suppressScrollSyncTimer);
      blurOverlayState.suppressScrollSyncTimer = 0;
    }
    blurOverlayState.suppressScrollSync = false;
  };

  var scrollToCardIndex = function (nextIndex, behavior, shouldFocusCard) {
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

    setActiveCardIndex(clamped);

    var card = cards[clamped];
    var targetLeft = getCardScrollLeft(card);
    suppressScrollSyncFor(220);
    if ((behavior || "auto") === "auto") {
      // Arrow/home/end and button nav should advance exactly one card without smooth lag.
      blurOverlayState.track.scrollLeft = targetLeft;
    } else {
      blurOverlayState.track.scrollTo({
        left: targetLeft,
        behavior: behavior,
      });
    }

    if (shouldFocusCard) {
      focusCardByIndex(clamped);
    }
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

    syncSelectedIndexFromScroll();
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

    var orderedFocusables = [];
    if (blurOverlayState.track) {
      var cards = blurOverlayState.track.children;
      if (cards.length && blurOverlayState.currentCardIndex >= 0) {
        orderedFocusables.push(cards[blurOverlayState.currentCardIndex]);
      }
    }
    if (blurOverlayState.prevButton && !blurOverlayState.prevButton.disabled) {
      orderedFocusables.push(blurOverlayState.prevButton);
    }
    if (blurOverlayState.nextButton && !blurOverlayState.nextButton.disabled) {
      orderedFocusables.push(blurOverlayState.nextButton);
    }
    if (blurOverlayState.closeButton) {
      orderedFocusables.push(blurOverlayState.closeButton);
    }

    var focusables = [];
    for (var i = 0; i < orderedFocusables.length; i += 1) {
      var candidate = orderedFocusables[i];
      if (!candidate || candidate.disabled || !blurOverlayState.overlay.contains(candidate)) {
        continue;
      }
      if (focusables.indexOf(candidate) === -1) {
        focusables.push(candidate);
      }
    }

    if (!focusables.length) {
      focusables = Array.from(getFocusableElements(blurOverlayState.overlay));
    }

    if (!focusables.length) {
      event.preventDefault();
      return;
    }

    var current = document.activeElement;
    var currentIndex = focusables.indexOf(current);
    var targetIndex = 0;

    if (currentIndex < 0) {
      targetIndex = event.shiftKey ? focusables.length - 1 : 0;
    } else if (event.shiftKey) {
      targetIndex = currentIndex <= 0 ? focusables.length - 1 : currentIndex - 1;
    } else {
      targetIndex = currentIndex >= focusables.length - 1 ? 0 : currentIndex + 1;
    }

    event.preventDefault();
    focusables[targetIndex].focus();
  };

  var renderProjectHighlights = function (project) {
    if (!blurOverlayState.track || !blurOverlayState.title) {
      return;
    }

    var projectTitle = getProjectTitle(project);
    blurOverlayState.title.textContent = projectTitle;
    blurOverlayState.track.innerHTML = "";

    for (var cardIndex = 0; cardIndex < HIGHLIGHT_CARD_COUNT; cardIndex += 1) {
      var imageMeta = BOOSTER_PACK_IMAGES[cardIndex];
      blurOverlayState.track.appendChild(
        createHighlightCard(projectTitle, cardIndex, HIGHLIGHT_CARD_COUNT, imageMeta)
      );
    }

    blurOverlayState.track.scrollTo({ left: 0, behavior: "auto" });
    suppressScrollSyncFor(260);
    blurOverlayState.currentCardIndex = 0;
    blurOverlayState.lastAnnouncedIndex = -1;
    setActiveCardIndex(0);
  };

  var navigateTrackByCard = function (direction, shouldFocusCard) {
    if (!blurOverlayState.track || !blurOverlayState.isOpen) {
      return;
    }

    var currentIndex = blurOverlayState.currentCardIndex;
    scrollToCardIndex(currentIndex + direction, "auto", shouldFocusCard);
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
    resetIdentityGeometry(blurOverlayState.overlay);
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
    if (blurOverlayState.suppressScrollSyncTimer) {
      window.clearTimeout(blurOverlayState.suppressScrollSyncTimer);
      blurOverlayState.suppressScrollSyncTimer = 0;
    }
    blurOverlayState.suppressScrollSync = false;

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

    var activeElement = document.activeElement;
    var hasOverlayFocus = isInOverlayContext();
    var isEditableInOverlay =
      Boolean(activeElement) &&
      blurOverlayState.overlay &&
      blurOverlayState.overlay.contains(activeElement) &&
      isEditableElement(activeElement);

    if (isEditableInOverlay) {
      return;
    }

    if (event.key === "Tab") {
      if (!hasOverlayFocus) {
        return;
      }
      trapFocusInOverlay(event);
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      navigateTrackByCard(1, true);
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      navigateTrackByCard(-1, true);
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      navigateTrackByCard(-HIGHLIGHT_CARD_COUNT, true);
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      navigateTrackByCard(HIGHLIGHT_CARD_COUNT, true);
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
    overlay.setAttribute("aria-roledescription", "carousel dialog");
    overlay.hidden = true;

    var closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "depth-blur-overlay-close";
    closeButton.setAttribute("aria-label", "Close highlights overlay");
    closeButton.textContent = "X";

    var content = document.createElement("div");
    content.className = "depth-blur-overlay-content";

    var title = document.createElement("p");
    title.className = "depth-blur-overlay-title sr-only";
    title.id = "depthBlurOverlayTitle";
    title.textContent = "Untitled Project";
    overlay.setAttribute("aria-labelledby", title.id);

    var track = document.createElement("div");
    track.className = "depth-blur-overlay-track";
    track.id = "depthBlurOverlayTrack";
    track.setAttribute("role", "group");
    track.setAttribute("aria-roledescription", "carousel");
    track.setAttribute("aria-label", "Highlights carousel");
    track.setAttribute("aria-describedby", "depthBlurOverlayInstructions");

    var nav = document.createElement("div");
    nav.className = "depth-blur-overlay-nav";

    var prevButton = document.createElement("button");
    prevButton.type = "button";
    prevButton.className = "depth-blur-overlay-nav-button";
    prevButton.setAttribute("aria-label", "Previous highlight card");
    prevButton.setAttribute("aria-controls", track.id);
    prevButton.textContent = "\u2039";
    prevButton.style.setProperty("--nav-button-index", "0");

    var nextButton = document.createElement("button");
    nextButton.type = "button";
    nextButton.className = "depth-blur-overlay-nav-button";
    nextButton.setAttribute("aria-label", "Next highlight card");
    nextButton.setAttribute("aria-controls", track.id);
    nextButton.textContent = "\u203a";
    nextButton.style.setProperty("--nav-button-index", "1");

    nav.appendChild(prevButton);
    nav.appendChild(nextButton);

    content.appendChild(track);
    content.appendChild(nav);
    overlay.appendChild(title);
    overlay.appendChild(content);
    var status = document.createElement("p");
    status.className = "sr-only";
    status.setAttribute("aria-live", "polite");
    status.setAttribute("aria-atomic", "true");
    overlay.appendChild(status);
    var instructions = document.createElement("p");
    instructions.className = "sr-only";
    instructions.id = "depthBlurOverlayInstructions";
    instructions.textContent =
      "Use left and right arrow keys to move between cards. Press Home for the first card and End for the last card.";
    overlay.appendChild(instructions);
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
    track.addEventListener("pointerdown", function (event) {
      if (event.button !== 0) {
        return;
      }
      if (event.pointerType !== "mouse") {
        return;
      }
      clearScrollSyncSuppression();

      blurOverlayState.dragPointerId = event.pointerId;
      blurOverlayState.dragStartX = event.clientX;
      blurOverlayState.dragStartScrollLeft = track.scrollLeft;
      blurOverlayState.didTrackDrag = false;
      track.classList.add("is-dragging");

      if (typeof track.setPointerCapture === "function") {
        try {
          track.setPointerCapture(event.pointerId);
        } catch (error) {
          // No-op: pointer capture can fail on some browsers for non-primary pointers.
        }
      }
    });
    track.addEventListener(
      "wheel",
      function () {
        // User-initiated wheel interaction should always drive the selected card immediately.
        clearScrollSyncSuppression();
      },
      { passive: true }
    );
    track.addEventListener("pointermove", function (event) {
      if (blurOverlayState.dragPointerId !== event.pointerId) {
        return;
      }
      if (event.pointerType !== "mouse") {
        return;
      }

      var deltaX = event.clientX - blurOverlayState.dragStartX;
      if (Math.abs(deltaX) > 3) {
        blurOverlayState.didTrackDrag = true;
      }

      track.scrollLeft = blurOverlayState.dragStartScrollLeft - deltaX;
      if (blurOverlayState.didTrackDrag) {
        event.preventDefault();
      }
    });
    var onTrackPointerRelease = function (event) {
      if (blurOverlayState.dragPointerId !== event.pointerId) {
        return;
      }

      if (typeof track.releasePointerCapture === "function") {
        try {
          track.releasePointerCapture(event.pointerId);
        } catch (error) {
          // No-op: release can throw if capture was not active.
        }
      }

      blurOverlayState.dragPointerId = null;
      blurOverlayState.dragStartX = 0;
      blurOverlayState.dragStartScrollLeft = 0;
      track.classList.remove("is-dragging");
    };
    track.addEventListener("pointerup", onTrackPointerRelease);
    track.addEventListener("pointercancel", onTrackPointerRelease);
    track.addEventListener("click", function (event) {
      if (blurOverlayState.didTrackDrag) {
        blurOverlayState.didTrackDrag = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }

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
      navigateTrackByCard(-1, true);
    });
    nextButton.addEventListener("click", function () {
      navigateTrackByCard(1, true);
    });
    closeButton.addEventListener("click", closeBlurOverlay);

    blurOverlayState.overlay = overlay;
    blurOverlayState.closeButton = closeButton;
    blurOverlayState.prevButton = prevButton;
    blurOverlayState.nextButton = nextButton;
    blurOverlayState.title = title;
    blurOverlayState.track = track;
    blurOverlayState.status = status;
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

    focusCardByIndex(blurOverlayState.currentCardIndex);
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
