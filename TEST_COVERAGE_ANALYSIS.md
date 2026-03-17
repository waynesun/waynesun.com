# Test Coverage Analysis

## Current State

The codebase has **14 JavaScript source files** (~2,800 lines of interactive logic) and **1 test file** with **11 E2E tests** — all focused on the carousel/modal in `blur-overlay.js`.

| Area | Files | Tests |
|------|-------|-------|
| Carousel modal (`blur-overlay.js`) | 1 | 11 (E2E) |
| Navigation dropdown (`company-nav-dropdown.js`) | 1 | 0 |
| Scroll/animation modules (6 files) | 6 | 0 |
| Physics/interaction modules (3 files) | 3 | 0 |
| Utility/platform modules (3 files) | 3 | 0 |

**CI gap**: The GitHub Actions workflow does not run `npm run test:e2e` — only color literal and WCAG checks.

---

## Recommended Test Additions (Priority Order)

### 1. Company Nav Dropdown — E2E Tests (High Priority)

**File**: `company-nav-dropdown.js` (730 lines, 0 tests)

This is the second-most complex interactive component after the carousel and has significant keyboard accessibility logic. Proposed tests:

- **Keyboard navigation**: Arrow up/down cycles through items, Enter/Space toggles menu, Escape closes
- **Scroll-driven section switching**: Scrolling to a new project section updates the dropdown label
- **Velocity hysteresis**: Fast scrolling doesn't cause fluttering between sections (the hysteresis scale ranges from 0.72x–1.55x based on scroll velocity)
- **Menu positioning**: Menu flips direction when near viewport edges
- **Selection lock**: After manual selection, auto-switching is suppressed for 360ms
- **Menu auto-close**: Wheel/touch events close an open menu

### 2. Blur Overlay — Additional E2E Tests (High Priority)

**File**: `blur-overlay.js` (1,254 lines, 11 tests — but gaps remain)

The existing carousel tests are solid for index tracking and keyboard nav. Missing coverage:

- **Focus restoration**: After closing the modal, focus returns to the trigger button
- **Scroll lock**: Body scroll is disabled while modal is open, re-enabled on close
- **Inert siblings**: Elements outside the modal get `inert` attribute while open
- **Image fallback chain**: AVIF → WebP → JPEG fallback when formats aren't supported
- **Drag vs. click disambiguation**: A pointer movement > 3px during a click should prevent navigation
- **Nav button press states**: Previous/next buttons update selected card and announce via live region
- **Escape from any focus position**: Escape closes regardless of which element has focus

### 3. Utility Functions — Unit Tests (Medium Priority, Quick Win)

**File**: `utils.js` + pure logic extracted from other modules

These are the easiest to test and would provide a foundation for unit testing:

- **`clamp(value, min, max)`**: Boundary conditions (below min, above max, at boundaries, min > max edge case)
- **`header-time.js` `toCityLabel()`**: Timezone-to-city-code mapping for known zones, fallback generation for unmapped zones (multi-word splitting, 3-letter truncation)
- **`header-time.js` `formatTime()`**: Colon vs. space separator, AM/PM formatting
- **`scroll-prompt.js` typing delays**: Character classification (space→14ms, punctuation→130ms, default→24ms)
- **`company-nav-dropdown.js` `getVelocityHysteresisScale()`**: Returns correct scale factor at velocity breakpoints
- **`footer-wave-edge.js` `buildPath()`**: SVG path generation from wave point arrays

> **Suggestion**: Introduce Vitest for unit tests. These pure functions can be tested without a browser.

### 4. Header Swap — E2E Tests (Medium Priority)

**File**: `header-swap.js` (175 lines, 0 tests)

The nav bar state machine has nuanced behavior worth verifying:

- **Compact mode activation**: Scrolling past the first company header triggers compact nav
- **Solid background hysteresis**: Enter threshold is 24px, exit threshold is 10px (prevents flicker)
- **Startup jitter correction**: Within 1600ms of page load, small scroll offsets (≤12px) are corrected to 0
- **Back-to-top**: Clicking the back button smooth-scrolls to top

### 5. Scroll Prompt — E2E Tests (Medium Priority)

**File**: `scroll-prompt.js` (404 lines, 0 tests)

Complex state machine with multiple animation phases:

- **Typewriter reveal**: Characters appear sequentially with correct variable delays
- **Scroll hide/show**: Prompt hides when scrollY > 20px, shows when scrollY ≤ 4px
- **Reduced motion**: Full text shown immediately, no animation
- **Rail indicator**: Appears after typing completes, settles to resting opacity after 1s hold

### 6. Hero Video Scroll — E2E Tests (Medium Priority)

**File**: `hero-video-scroll.js` (209 lines, 0 tests)

- **Scroll-based opacity**: Video fades out as user scrolls down
- **Autoplay gating**: Video does not autoplay on slow connections (2G) or with save-data enabled
- **Reduced motion**: Video paused when prefers-reduced-motion is set
- **Resume recovery**: After tab switch, video playback resumes (with up to 2 reload retries)

### 7. Physics/Interaction Modules — Targeted E2E Tests (Lower Priority)

**Files**: `avatar-interaction.js`, `image-tilt.js`, `footer-wave-edge.js`

These are visual polish effects — harder to assert on and less likely to cause functional regressions. If tested:

- **Avatar warp mesh**: Corner radius values stay within 42–60% clamp range
- **Image tilt dead zone**: No tilt applied when pointer is within 15% of card center
- **Wave impulse decay**: Impulse decays by 0.92x per frame and clamps at 16

### 8. Accessibility Regression Suite (High Impact)

Cross-cutting tests that verify accessibility across multiple components:

- **Reduced motion**: With `prefers-reduced-motion: reduce`, no animations play (video paused, typing skipped, wave static)
- **Keyboard-only navigation**: Full site walkthrough using only Tab, Enter, Escape, Arrow keys
- **Focus visibility**: All interactive elements show visible focus indicators
- **Screen reader announcements**: Modal open/close, carousel card changes announce via ARIA live regions

---

## CI Integration

Add E2E tests to the CI pipeline in `.github/workflows/ci.yml`:

```yaml
- name: Install Playwright browsers
  run: npx playwright install --with-deps chromium

- name: Run E2E tests
  run: npm run test:e2e
```

---

## Summary

| Priority | Area | Type | Estimated Tests |
|----------|------|------|-----------------|
| High | Company nav dropdown | E2E | ~8 |
| High | Blur overlay (gaps) | E2E | ~7 |
| Medium | Utility/pure functions | Unit (Vitest) | ~15 |
| Medium | Header swap | E2E | ~4 |
| Medium | Scroll prompt | E2E | ~4 |
| Medium | Hero video scroll | E2E | ~4 |
| Lower | Physics modules | E2E | ~3 |
| High | Accessibility regression | E2E | ~5 |
| **Total** | | | **~50** |

The biggest wins come from testing the **company nav dropdown** (complex, 0 tests, user-facing navigation), filling **blur overlay gaps** (focus management, scroll lock, a11y), and adding a **unit test layer** for pure functions that currently have no test harness at all.
