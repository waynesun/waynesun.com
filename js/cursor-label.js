(function () {
  var cards = document.querySelectorAll('.project-media-wrap, .talk-row');
  if (!cards.length) {
    return;
  }

  var finePointerQuery = window.matchMedia ? window.matchMedia('(any-pointer: fine)') : null;
  if (finePointerQuery && !finePointerQuery.matches) {
    return;
  }

  var label = document.createElement('div');
  label.className = 'cursor-readmore';
  label.setAttribute('aria-hidden', 'true');
  label.innerHTML =
    '<span class="cursor-readmore-text"><span class="cursor-readmore-verb">Explore</span><span class="cursor-readmore-noun">Figma UI3</span><span class="cursor-readmore-arrow" aria-hidden="true">↗</span></span>';
  document.body.appendChild(label);

  var textNode = label.querySelector('.cursor-readmore-text');
  var defaultVerb = 'Explore';
  var defaultNoun = 'Figma UI3';

  var isVisible = false;
  var activeCard = null;
  var x = -9999;
  var y = -9999;

  var render = function () {
    label.style.transform = 'translate3d(' + x + 'px, ' + y + 'px, 0)';
  };

  var setVisible = function (nextVisible) {
    if (isVisible === nextVisible) {
      return;
    }
    isVisible = nextVisible;
    label.classList.toggle('is-visible', nextVisible);
  };

  var updatePosition = function (event) {
    x = event.clientX + 12;
    y = event.clientY + 12;
    render();
  };

  var findCard = function (target) {
    if (!target || !target.closest) {
      return null;
    }
    return target.closest('.project-media-wrap, .talk-row');
  };

  var syncLabelForCard = function (card) {
    var verb = defaultVerb;
    var noun = defaultNoun;
    var suffix = '';
    var variant = '';

    if (card) {
      verb = card.getAttribute('data-cursor-verb') || '';
      noun = card.getAttribute('data-cursor-noun') || defaultNoun;
      suffix = card.getAttribute('data-cursor-suffix') || '';
      variant = card.getAttribute('data-cursor-variant') || '';
    }

    if (textNode) {
      var pieces = [];
      if (verb) {
        pieces.push('<span class="cursor-readmore-verb">' + verb + '</span>');
      }
      pieces.push('<span class="cursor-readmore-noun">' + noun + '</span>');
      if (suffix) {
        pieces.push('<span class="cursor-readmore-suffix">' + suffix + '</span>');
      }
      pieces.push('<span class="cursor-readmore-arrow" aria-hidden="true">↗</span>');
      textNode.innerHTML = pieces.join('');
    }

    label.classList.toggle('is-muted', variant === 'muted');
  };

  document.addEventListener('pointermove', function (event) {
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') {
      return;
    }

    var card = findCard(event.target);
    activeCard = card;
    if (card) {
      syncLabelForCard(card);
    }
    updatePosition(event);
    setVisible(Boolean(card));
  }, { passive: true });

  document.addEventListener('pointerdown', function (event) {
    var card = findCard(event.target);
    activeCard = card;
    syncLabelForCard(card);
    updatePosition(event);
    setVisible(Boolean(card));
  });

  document.addEventListener('pointercancel', function () {
    activeCard = null;
    setVisible(false);
  });

  window.addEventListener('scroll', function () {
    if (activeCard && activeCard.matches(':hover')) {
      setVisible(true);
    } else if (isVisible) {
      activeCard = null;
      setVisible(false);
    }
  }, { passive: true });

  window.addEventListener('blur', function () {
    activeCard = null;
    setVisible(false);
  });

  document.addEventListener('mouseleave', function () {
    activeCard = null;
    setVisible(false);
  });

  cards.forEach(function (card) {
    card.addEventListener('mouseenter', function (event) {
      activeCard = card;
      syncLabelForCard(card);
      updatePosition(event);
      setVisible(true);
    });

    card.addEventListener('mousemove', function (event) {
      activeCard = card;
      updatePosition(event);
      setVisible(true);
    });

    card.addEventListener('mouseleave', function () {
      if (activeCard === card) {
        activeCard = null;
      }
      setVisible(false);
    });
  });
})();
