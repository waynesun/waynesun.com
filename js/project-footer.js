(function () {
  var disabledActionTooltipState = {
    element: null,
    activeAnchor: null,
    isListening: false,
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
        var overlay = window.siteBlurOverlay.ensure();
        window.siteBlurOverlay.setOrigin(overlay, event, window.siteBlurOverlay.getSourceRect(actionControl));
        window.siteBlurOverlay.open(actionControl, project);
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
})();
