(function () {
  var cards = document.querySelectorAll(".project-media-wrap");
  if (!cards.length) return;

  var finePointerQuery = window.matchMedia ? window.matchMedia("(pointer: fine)") : null;
  if (finePointerQuery && !finePointerQuery.matches) return;

  var clamp = function (value, min, max) {
    return Math.max(min, Math.min(max, value));
  };

  var computeTiltTarget = function (card, clientX, clientY) {
    var rect = card.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var nx = clamp((clientX - cx) / (rect.width / 2), -1, 1);
    var ny = clamp((clientY - cy) / (rect.height / 2), -1, 1);

    // Dead zone near center to prevent abrupt trigger/jitter on entry.
    var deadZone = 0.15;
    var ax = Math.abs(nx) < deadZone ? 0 : (Math.abs(nx) - deadZone) / (1 - deadZone);
    var ay = Math.abs(ny) < deadZone ? 0 : (Math.abs(ny) - deadZone) / (1 - deadZone);

    // Ease response curve so edge positions feel smooth, not snappy.
    ax = Math.pow(clamp(ax, 0, 1), 0.9) * Math.sign(nx);
    ay = Math.pow(clamp(ay, 0, 1), 0.9) * Math.sign(ny);

    return {
      tx: ax * 3.6,
      ty: -ay * 3.2,
      intensity: Math.min(1, (Math.abs(ax) + Math.abs(ay)) * 0.55),
    };
  };

  var state = Array.prototype.map.call(cards, function (card) {
    return {
      card: card,
      hover: false,
      tx: 0,
      ty: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      ts: 1,
      s: 1,
      vs: 0,
      tl: 0,
      l: 0,
      vl: 0,
      ta: 0,
      a: 0,
      va: 0,
    };
  });

  var bind = function (item) {
    var card = item.card;

    card.addEventListener("pointerenter", function (event) {
      var target = computeTiltTarget(card, event.clientX, event.clientY);
      item.hover = true;
      item.tx = target.tx;
      item.ty = target.ty;
      item.ts = 1;
      item.tl = 0;
      item.ta = 0.72 + target.intensity * 0.28;

      // Zero momentum on entry to avoid a "late snap" feeling.
      item.vx = 0;
      item.vy = 0;
      item.vs = 0;
      item.vl = 0;
      item.va = 0;
      card.classList.add("is-tilting");
    });

    card.addEventListener("pointermove", function (event) {
      var target = computeTiltTarget(card, event.clientX, event.clientY);
      item.tx = target.tx;
      item.ty = target.ty;
      item.ta = 0.6 + target.intensity * 0.4;
    });

    var reset = function () {
      item.hover = false;
      item.tx = 0;
      item.ty = 0;
      item.ts = 1;
      item.tl = 0;
      item.ta = 0;
    };

    card.addEventListener("pointerleave", reset);
    card.addEventListener("pointercancel", reset);
  };

  state.forEach(bind);

  var animate = function () {
    var active = false;

    state.forEach(function (item) {
      var stiff = 0.1;
      var damp = 0.82;

      item.vx += (item.tx - item.x) * stiff;
      item.vy += (item.ty - item.y) * stiff;
      item.vs += (item.ts - item.s) * stiff;
      item.vl += (item.tl - item.l) * stiff;
      item.va += (item.ta - item.a) * stiff;

      item.vx *= damp;
      item.vy *= damp;
      item.vs *= damp;
      item.vl *= damp;
      item.va *= damp;

      item.x += item.vx;
      item.y += item.vy;
      item.s += item.vs;
      item.l += item.vl;
      item.a += item.va;

      item.card.style.setProperty("--tilt-y", item.x.toFixed(3) + "deg");
      item.card.style.setProperty("--tilt-x", item.y.toFixed(3) + "deg");
      item.card.style.setProperty("--hover-scale", item.s.toFixed(4));
      item.card.style.setProperty("--lift-y", item.l.toFixed(3) + "px");

      var shadowA = Math.max(0, item.a * 0.16);
      var shadowB = Math.max(0, item.a * 0.1);
      item.card.style.setProperty("--shadow-alpha-a", shadowA.toFixed(4));
      item.card.style.setProperty("--shadow-alpha-b", shadowB.toFixed(4));

      if (
        item.hover ||
        Math.abs(item.x) > 0.01 ||
        Math.abs(item.y) > 0.01 ||
        Math.abs(item.s - 1) > 0.0005 ||
        Math.abs(item.l) > 0.01 ||
        item.a > 0.005
      ) {
        active = true;
      } else {
        item.card.classList.remove("is-tilting");
      }
    });

    if (active) {
      window.requestAnimationFrame(animate);
    }
  };

  var kick = function () {
    window.requestAnimationFrame(animate);
  };

  cards.forEach(function (card) {
    card.addEventListener("pointerenter", kick);
  });
})();
