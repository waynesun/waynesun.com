(function () {
  var dropdown = document.getElementById("navCompanyDropdown");
  var labelEl = document.getElementById("navCompanyLabel");
  var labelTextEl = document.getElementById("navCompanyLabelText");
  var iconEl = document.getElementById("navCompanyIcon");
  var menu = document.getElementById("navCompanyMenu");
  var menuItems = menu
    ? Array.prototype.slice.call(menu.querySelectorAll(".nav-company-menu-item"))
    : [];
  var navSwap = document.getElementById("navSwap");
  var nav = document.querySelector(".top-nav");
  var sections = Array.prototype.slice.call(
    document.querySelectorAll(".project-company, .details, .bio-footer")
  );
  var nikeSection = document.querySelector('.project-company[data-company="nike"]');
  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };
  var labelMeasureEl = null;

  if (!dropdown || !labelEl || !labelTextEl || !iconEl || !nav || !sections.length) {
    return;
  }

  var activeCompanyKey = "";
  var lastScrollY = window.scrollY || 0;
  var lastScrollTs = window.performance && window.performance.now ? window.performance.now() : Date.now();
  var scrollVelocityPxPerMs = 0;
  var scrollDirection = "down";
  var isMenuOpen = false;
  var isMenuClosing = false;
  var closeMenuTimer = null;
  var scrollIdleTimer = null;
  var menuOpenScrollY = 0;
  var menuAnchorGap = 2;
  var viewportGap = 8;
  var menuMaxHeightRatio = 0.6;
  var menuDismissScrollThreshold = 8;
  var menuCloseAnimationMs = 100;
  var menuItemClickFeedbackMs = 70;
  // Hysteresis: require the incoming section to be meaningfully more visible before switching.
  var sectionSwitchMarginPx = 64;
  var sectionSwitchMarginRatio = 0.16;
  var sectionSwitchVelocitySlow = 0.25;
  var sectionSwitchVelocityFast = 1.4;
  var selectionLockMs = 360;
  var selectionLockUntil = 0;
  var selectionLockedCompanyKey = "";
  var debugEnabled =
    /(?:\?|&)navDebug=1(?:&|$)/.test(window.location.search) ||
    window.localStorage.getItem("navDebug") === "1";
  var debugEl = null;
  var dropdownIconByCompany = {
    figma: "./assets/company-icons/figma-72.png",
    nothing: "./assets/company-icons/nothing-72.png",
    microsoft: "./assets/company-icons/msft-72.png",
    "blue-apron": "./assets/company-icons/blueapron-72.png",
    nike: "./assets/company-icons/nike-72.png",
    "etc-bio": "./assets/company-icons/etc-72.png"
  };
  var dropdownLabelByCompany = {
    nothing: "nothing",
    nike: "R/GA Nike",
    "etc-bio": "etc & bio"
  };

  var syncActiveMenuItem = function () {
    if (!menuItems.length) {
      return;
    }
    menuItems.forEach(function (item) {
      var isActive = item.getAttribute("data-nav-action") === activeCompanyKey;
      item.classList.toggle("is-active", isActive);
      if (isActive) {
        item.setAttribute("aria-current", "true");
      } else {
        item.removeAttribute("aria-current");
      }
    });
  };

  var focusMenuItem = function (index) {
    if (!menuItems.length) {
      return;
    }
    var boundedIndex = Math.max(0, Math.min(menuItems.length - 1, index));
    menuItems[boundedIndex].focus();
  };

  var ensureLabelMeasureEl = function () {
    if (labelMeasureEl) {
      return;
    }
    labelMeasureEl = document.createElement("span");
    labelMeasureEl.setAttribute("aria-hidden", "true");
    labelMeasureEl.style.position = "absolute";
    labelMeasureEl.style.visibility = "hidden";
    labelMeasureEl.style.pointerEvents = "none";
    labelMeasureEl.style.left = "-9999px";
    labelMeasureEl.style.top = "-9999px";
    labelMeasureEl.style.whiteSpace = "pre";
    document.body.appendChild(labelMeasureEl);
  };

  var updateDropdownWidth = function (nextLabel) {
    if (!dropdown || !labelTextEl) {
      return;
    }

    ensureLabelMeasureEl();
    if (!labelMeasureEl) {
      return;
    }

    var label = typeof nextLabel === "string" ? nextLabel : labelTextEl.textContent || "";
    var labelStyles = window.getComputedStyle(labelTextEl);

    labelMeasureEl.style.fontFamily = labelStyles.fontFamily;
    labelMeasureEl.style.fontSize = labelStyles.fontSize;
    labelMeasureEl.style.fontWeight = labelStyles.fontWeight;
    labelMeasureEl.style.fontStyle = labelStyles.fontStyle;
    labelMeasureEl.style.letterSpacing = labelStyles.letterSpacing;
    labelMeasureEl.style.textTransform = labelStyles.textTransform;
    labelMeasureEl.textContent = label;

    var labelWidth = Math.ceil(labelMeasureEl.getBoundingClientRect().width);
    // 3 + 24 + 4 + label + 4 + 24 + 3
    var dropdownWidth = 62 + labelWidth;
    dropdown.style.setProperty("--nav-company-dropdown-width", dropdownWidth + "px");
  };

  var ensureDebug = function () {
    if (!debugEnabled || debugEl) {
      return;
    }
    debugEl = document.createElement("div");
    debugEl.setAttribute("id", "navDebugOverlay");
    debugEl.style.position = "fixed";
    debugEl.style.left = "12px";
    debugEl.style.bottom = "12px";
    debugEl.style.zIndex = "9999";
    debugEl.style.padding = "8px 10px";
    debugEl.style.border = "1px solid var(--color-border-overlay-control-disabled, rgba(255,255,255,0.2))";
    debugEl.style.borderRadius = "8px";
    debugEl.style.background = "var(--color-surface-debug-overlay, rgba(0,0,0,0.72))";
    debugEl.style.color = "var(--color-text-content-strong, rgba(255,255,255,0.9))";
    debugEl.style.fontFamily = "monospace";
    debugEl.style.fontSize = "12px";
    debugEl.style.lineHeight = "1.4";
    debugEl.style.pointerEvents = "none";
    debugEl.style.whiteSpace = "pre";
    document.body.appendChild(debugEl);
  };

  var updateDebug = function (text) {
    if (!debugEnabled) {
      return;
    }
    ensureDebug();
    if (debugEl) {
      debugEl.textContent = text;
    }
  };

  var positionMenu = function () {
    if (!menu || !dropdown || menu.hidden) {
      return;
    }

    menu.style.left = "";
    menu.style.right = "";
    menu.style.top = "";
    menu.style.bottom = "";
    menu.style.maxHeight = "";

    var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
    var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    var triggerRect = dropdown.getBoundingClientRect();
    var menuRect = menu.getBoundingClientRect();
    var maxMenuHeight = Math.max(160, Math.floor(viewportHeight * menuMaxHeightRatio));
    menu.style.maxHeight = maxMenuHeight + "px";

    var wouldOverflowRight = triggerRect.left + menuRect.width > viewportWidth - viewportGap;
    var wouldOverflowLeft = triggerRect.right - menuRect.width < viewportGap;
    var alignRight = wouldOverflowRight && !wouldOverflowLeft;

    if (alignRight) {
      menu.style.right = "0";
      menu.style.left = "auto";
      menu.setAttribute("data-align", "right");
    } else {
      menu.style.left = "0";
      menu.style.right = "auto";
      menu.setAttribute("data-align", "left");
    }

    var spaceBelow = viewportHeight - triggerRect.bottom - viewportGap;
    var spaceAbove = triggerRect.top - viewportGap;
    var shouldOpenUp = spaceBelow < Math.min(menuRect.height, maxMenuHeight) && spaceAbove > spaceBelow;

    if (shouldOpenUp) {
      menu.style.bottom = "calc(100% + " + menuAnchorGap + "px)";
      menu.style.top = "auto";
      menu.setAttribute("data-direction", "up");
      menu.style.maxHeight = Math.max(120, Math.floor(spaceAbove)) + "px";
    } else {
      menu.style.top = "calc(100% + " + menuAnchorGap + "px)";
      menu.style.bottom = "auto";
      menu.setAttribute("data-direction", "down");
      menu.style.maxHeight = Math.max(120, Math.floor(spaceBelow)) + "px";
    }
  };

  var closeMenu = function (restoreFocus) {
    if (!menu) {
      return;
    }

    if (!isMenuOpen && !isMenuClosing) {
      if (dropdown) {
        dropdown.setAttribute("aria-expanded", "false");
        dropdown.classList.remove("is-open");
      }
      return;
    }

    isMenuOpen = false;
    isMenuClosing = true;
    if (closeMenuTimer) {
      window.clearTimeout(closeMenuTimer);
      closeMenuTimer = null;
    }
    menu.classList.add("is-closing");
    dropdown.setAttribute("aria-expanded", "false");
    dropdown.classList.remove("is-open");
    closeMenuTimer = window.setTimeout(function () {
      menu.hidden = true;
      menu.classList.remove("is-closing");
      isMenuClosing = false;
      closeMenuTimer = null;
    }, menuCloseAnimationMs);

    if (restoreFocus) {
      dropdown.focus();
    }
  };

  var openMenu = function (focusFirstItem) {
    if (!menu || isMenuOpen) {
      return;
    }
    if (closeMenuTimer) {
      window.clearTimeout(closeMenuTimer);
      closeMenuTimer = null;
    }
    isMenuClosing = false;
    menu.classList.remove("is-closing");
    isMenuOpen = true;
    menuOpenScrollY = window.scrollY || window.pageYOffset || 0;
    menu.hidden = false;
    syncActiveMenuItem();
    positionMenu();
    dropdown.setAttribute("aria-expanded", "true");
    dropdown.classList.add("is-open");
    if (focusFirstItem) {
      focusMenuItem(0);
    }
  };

  var toggleMenu = function () {
    if (isMenuOpen) {
      closeMenu(false);
      return;
    }
    openMenu(false);
  };

  var markDropdownScrolling = function () {
    if (!dropdown) {
      return;
    }
    dropdown.classList.add("is-scrolling");
    if (scrollIdleTimer) {
      window.clearTimeout(scrollIdleTimer);
    }
    scrollIdleTimer = window.setTimeout(function () {
      dropdown.classList.remove("is-scrolling");
      scrollIdleTimer = null;
    }, 120);
  };

  var dismissMenuOnDocumentScroll = function () {
    if (!isMenuOpen) {
      return;
    }

    var currentY = window.scrollY || window.pageYOffset || 0;
    if (Math.abs(currentY - menuOpenScrollY) >= menuDismissScrollThreshold) {
      closeMenu(false);
    }
  };

  var getCompanyMeta = function (section) {
    var nameEl = section.querySelector(".project-company-name");
    var companyKey = section.getAttribute("data-company") || "";
    var label = nameEl ? nameEl.textContent.trim() : "";

    return {
      key: companyKey,
      label: dropdownLabelByCompany[companyKey] || label,
      src: dropdownIconByCompany[companyKey] || "",
      srcset: ""
    };
  };

  var getSectionVisibilityHeight = function (section, anchorY, viewportBottom) {
    if (!section) {
      return 0;
    }
    var rect = section.getBoundingClientRect();
    var visibleTop = Math.max(rect.top, anchorY);
    var visibleBottom = Math.min(rect.bottom, viewportBottom);
    return Math.max(0, visibleBottom - visibleTop);
  };

  var findSectionByCompanyKey = function (companyKey) {
    if (!companyKey) {
      return null;
    }
    for (var i = 0; i < sections.length; i += 1) {
      if (sections[i].getAttribute("data-company") === companyKey) {
        return sections[i];
      }
    }
    return null;
  };

  var getVelocityHysteresisScale = function () {
    var absVelocity = Math.abs(scrollVelocityPxPerMs);
    if (absVelocity <= sectionSwitchVelocitySlow) {
      return 0.72;
    }
    if (absVelocity >= sectionSwitchVelocityFast) {
      return 1.55;
    }
    var t =
      (absVelocity - sectionSwitchVelocitySlow) /
      (sectionSwitchVelocityFast - sectionSwitchVelocitySlow);
    return 0.72 + (1.55 - 0.72) * t;
  };

  var setVisible = function (visible) {
    dropdown.classList.toggle("is-visible", visible);
    if (navSwap) {
      navSwap.classList.toggle("has-company", visible);
    }
    if (!visible) {
      closeMenu();
    }
  };

  var animateLabelSwap = function (nextLabel) {
    updateDropdownWidth(nextLabel);

    if (reducedMotionQuery.matches) {
      labelTextEl.textContent = nextLabel;
      return;
    }

    var inClass = scrollDirection === "up" ? "is-animating-in-down" : "is-animating-in-up";
    var outClass = scrollDirection === "up" ? "is-animating-out-down" : "is-animating-out-up";

    var outgoing = labelTextEl.cloneNode(true);
    outgoing.classList.add("is-animating-out", outClass);
    labelEl.appendChild(outgoing);

    labelTextEl.textContent = nextLabel;
    labelTextEl.classList.remove("is-animating-in-up", "is-animating-in-down");
    void labelTextEl.offsetWidth;
    labelTextEl.classList.add(inClass);

    window.setTimeout(function () {
      outgoing.remove();
      labelTextEl.classList.remove("is-animating-in-up", "is-animating-in-down");
    }, 250);
  };

  var animateIconSwap = function (companyMeta) {
    if (!companyMeta.src) {
      return;
    }

    if (reducedMotionQuery.matches) {
      iconEl.setAttribute("src", companyMeta.src);
      if (companyMeta.srcset) {
        iconEl.setAttribute("srcset", companyMeta.srcset);
      } else {
        iconEl.removeAttribute("srcset");
      }
      return;
    }

    var outgoing = iconEl.cloneNode(true);
    outgoing.classList.add("is-animating-out");
    iconEl.parentNode.appendChild(outgoing);

    iconEl.setAttribute("src", companyMeta.src);
    if (companyMeta.srcset) {
      iconEl.setAttribute("srcset", companyMeta.srcset);
    } else {
      iconEl.removeAttribute("srcset");
    }

    iconEl.classList.remove("is-animating-in");
    void iconEl.offsetWidth;
    iconEl.classList.add("is-animating-in");

    window.setTimeout(function () {
      outgoing.remove();
      iconEl.classList.remove("is-animating-in");
    }, 250);
  };

  var applyCompany = function (companyMeta) {
    if (!companyMeta || !companyMeta.key) {
      return;
    }

    if (companyMeta.key === activeCompanyKey) {
      syncActiveMenuItem();
      updateDropdownWidth(companyMeta.label || "");
      return;
    }

    activeCompanyKey = companyMeta.key;
    syncActiveMenuItem();
    animateLabelSwap(companyMeta.label || "");
    animateIconSwap(companyMeta);
  };

  var onScroll = function () {
    var currentY = window.scrollY || window.pageYOffset || 0;
    var nowTs = window.performance && window.performance.now ? window.performance.now() : Date.now();
    var dt = Math.max(1, nowTs - lastScrollTs);
    var dy = currentY - lastScrollY;
    var instantVelocity = dy / dt;
    // Smooth velocity to reduce noisy threshold swings.
    scrollVelocityPxPerMs = scrollVelocityPxPerMs * 0.7 + instantVelocity * 0.3;

    if (currentY !== lastScrollY) {
      scrollDirection = currentY > lastScrollY ? "down" : "up";
      lastScrollY = currentY;
    }
    lastScrollTs = nowTs;

    var compactActive = navSwap && navSwap.classList.contains("state-compact");
    if (!compactActive) {
      setVisible(false);
      return;
    }

    var anchorY = (nav ? nav.getBoundingClientRect().height : 0) + 8;
    var viewportBottom = window.innerHeight || document.documentElement.clientHeight || 0;
    var currentSection = null;
    var bestVisibleHeight = -1;
    var bestTopDistance = Number.POSITIVE_INFINITY;
    var nearestSection = null;
    var nearestDistance = Number.POSITIVE_INFINITY;

    sections.forEach(function (section) {
      var rect = section.getBoundingClientRect();
      var visibleHeight = getSectionVisibilityHeight(section, anchorY, viewportBottom);
      var topDistance = Math.abs(rect.top - anchorY);

      if (
        visibleHeight > bestVisibleHeight ||
        (visibleHeight === bestVisibleHeight && topDistance < bestTopDistance)
      ) {
        bestVisibleHeight = visibleHeight;
        bestTopDistance = topDistance;
        currentSection = section;
      }

      if (topDistance < nearestDistance) {
        nearestDistance = topDistance;
        nearestSection = section;
      }
    });

    if (!currentSection) {
      currentSection = nearestSection || sections[0] || null;
    }

    if (Date.now() < selectionLockUntil && selectionLockedCompanyKey) {
      var lockedSection = findSectionByCompanyKey(selectionLockedCompanyKey);
      if (lockedSection) {
        currentSection = lockedSection;
      }
    } else if (selectionLockedCompanyKey) {
      selectionLockedCompanyKey = "";
    }

    if (currentSection && activeCompanyKey) {
      var activeSection = findSectionByCompanyKey(activeCompanyKey);

      if (activeSection && activeSection !== currentSection) {
        var hysteresisScale = getVelocityHysteresisScale();
        var activeVisibleHeight = getSectionVisibilityHeight(activeSection, anchorY, viewportBottom);
        var requiredVisibleForSwitch = Math.max(
          activeVisibleHeight + sectionSwitchMarginPx * hysteresisScale,
          activeVisibleHeight * (1 + sectionSwitchMarginRatio * hysteresisScale)
        );

        if (bestVisibleHeight < requiredVisibleForSwitch) {
          currentSection = activeSection;
        }
      }
    }

    // Best-practice boundary gate:
    // don't flip to "etc & bio" until Nike is fully past the sticky-nav anchor line.
    if (
      currentSection &&
      currentSection.getAttribute("data-company") === "etc-bio" &&
      nikeSection &&
      !(Date.now() < selectionLockUntil && selectionLockedCompanyKey === "etc-bio")
    ) {
      var nikeRect = nikeSection.getBoundingClientRect();
      if (nikeRect.bottom > anchorY) {
        currentSection = nikeSection;
      }
    }

    if (!currentSection) {
      setVisible(true);
      return;
    }

    setVisible(true);
    applyCompany(getCompanyMeta(currentSection));
    if (isMenuOpen) {
      positionMenu();
    }
    updateDebug(
      "active: " +
        (activeCompanyKey || "-") +
        "\ncandidate: " +
        (currentSection ? currentSection.getAttribute("data-company") : "-") +
        "\nvelocity(px/ms): " +
        scrollVelocityPxPerMs.toFixed(3) +
        "\nlock(ms): " +
        Math.max(0, selectionLockUntil - Date.now())
    );
  };

  window.addEventListener(
    "scroll",
    function () {
      markDropdownScrolling();
      dismissMenuOnDocumentScroll();
      onScroll();
    },
    { passive: true }
  );
  window.addEventListener("resize", function () {
    updateDropdownWidth();
    if (isMenuOpen) {
      closeMenu(false);
    }
    onScroll();
    positionMenu();
  });
  window.addEventListener("pageshow", function () {
    updateDropdownWidth();
    onScroll();
    positionMenu();
  });

  dropdown.addEventListener("click", function () {
    if (!dropdown.classList.contains("is-visible")) {
      return;
    }
    toggleMenu();
  });

  dropdown.addEventListener("keydown", function (event) {
    if (!dropdown.classList.contains("is-visible")) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isMenuOpen) {
        openMenu(true);
        return;
      }
      focusMenuItem(0);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!isMenuOpen) {
        openMenu(true);
        focusMenuItem(menuItems.length - 1);
        return;
      }
      focusMenuItem(menuItems.length - 1);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleMenu();
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
    }
  });

  if (menuItems.length) {
    menuItems.forEach(function (item, itemIndex) {
      item.addEventListener("click", function () {
        var action = item.getAttribute("data-nav-action");

        item.classList.add("is-click-feedback");
        window.setTimeout(function () {
          item.classList.remove("is-click-feedback");

          var topPadding = (nav ? nav.getBoundingClientRect().height : 0) + 8;
          var etcTopPadding = (nav ? nav.getBoundingClientRect().height : 0) + 32;
          var currentY = window.scrollY || window.pageYOffset || 0;

          if (action === "etc-bio") {
            var detailsSection = document.querySelector(".details");
            if (detailsSection) {
              selectionLockedCompanyKey = action;
              selectionLockUntil = Date.now() + selectionLockMs;
              var detailsY =
                detailsSection.getBoundingClientRect().top + currentY - etcTopPadding;
              var clampedDetailsY = Math.max(0, detailsY);
              scrollDirection = clampedDetailsY >= currentY ? "down" : "up";
              if ("scrollBehavior" in document.documentElement.style) {
                window.scrollTo({ top: clampedDetailsY, behavior: "smooth" });
              } else {
                window.scrollTo(0, clampedDetailsY);
              }
            }
            closeMenu(false);
            return;
          }

          var targetSection = document.querySelector('.project-company[data-company="' + action + '"]');
          if (targetSection) {
            selectionLockedCompanyKey = action || "";
            selectionLockUntil = Date.now() + selectionLockMs;
            var nextY = targetSection.getBoundingClientRect().top + currentY - topPadding;
            var clampedY = Math.max(0, nextY);
            scrollDirection = clampedY >= currentY ? "down" : "up";
            if ("scrollBehavior" in document.documentElement.style) {
              window.scrollTo({ top: clampedY, behavior: "smooth" });
            } else {
              window.scrollTo(0, clampedY);
            }
          }
          closeMenu(false);
        }, menuItemClickFeedbackMs);
      });

      item.addEventListener("keydown", function (event) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          focusMenuItem(itemIndex + 1 >= menuItems.length ? 0 : itemIndex + 1);
          return;
        }

        if (event.key === "ArrowUp") {
          event.preventDefault();
          focusMenuItem(itemIndex - 1 < 0 ? menuItems.length - 1 : itemIndex - 1);
          return;
        }

        if (event.key === "Home") {
          event.preventDefault();
          focusMenuItem(0);
          return;
        }

        if (event.key === "End") {
          event.preventDefault();
          focusMenuItem(menuItems.length - 1);
          return;
        }

        if (event.key === "Escape") {
          event.preventDefault();
          closeMenu(true);
        }
      });
    });
  }

  document.addEventListener("click", function (event) {
    if (!isMenuOpen) {
      return;
    }
    var target = event.target;
    if (dropdown.contains(target) || (menu && menu.contains(target))) {
      return;
    }
    closeMenu(false);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeMenu(true);
      return;
    }

    if (!isMenuOpen) {
      return;
    }

    var target = event.target;
    if ((menu && menu.contains(target)) || dropdown.contains(target)) {
      return;
    }

    if (
      event.key === " " ||
      event.key === "Spacebar" ||
      event.key === "PageDown" ||
      event.key === "PageUp" ||
      event.key === "Home" ||
      event.key === "End" ||
      event.key === "ArrowDown" ||
      event.key === "ArrowUp"
    ) {
      closeMenu(false);
    }
  });

  window.addEventListener(
    "wheel",
    function (event) {
      if (!isMenuOpen || !menu) {
        return;
      }
      if (menu.contains(event.target)) {
        return;
      }
      closeMenu(false);
    },
    { passive: true }
  );

  window.addEventListener(
    "touchmove",
    function (event) {
      if (!isMenuOpen || !menu) {
        return;
      }
      if (menu.contains(event.target)) {
        return;
      }
      closeMenu(false);
    },
    { passive: true }
  );

  updateDropdownWidth(labelTextEl.textContent || "");
  onScroll();
})();
