(function () {
  const CARD_WIDTH = 300;
  const CARD_GAP = 32; // 2rem
  const SCROLL_AMOUNT = CARD_WIDTH + CARD_GAP;
  const DRAG_THRESHOLD = 5;

  let container = null;
  let progressBar = null;
  let cards = [];
  let cardCenters = [];
  let maxScroll = 0;
  let activeIndex = -1;
  let scrollTicking = false;
  let listenersBound = false;
  let isPointerDown = false;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartScroll = 0;
  let pendingScrollLeft = null;
  let dragTicking = false;

  function measure() {
    if (!container) return;
    maxScroll = container.scrollWidth - container.clientWidth;
    cardCenters = cards.map((card) => card.offsetLeft + card.offsetWidth / 2);
  }

  function applyActiveCard() {
    scrollTicking = false;
    if (!container || cards.length === 0) return;

    const viewportCenter = container.scrollLeft + container.clientWidth / 2;

    let nearestIndex = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < cardCenters.length; i++) {
      const dist = Math.abs(cardCenters[i] - viewportCenter);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIndex = i;
      }
    }

    if (nearestIndex !== activeIndex) {
      cards.forEach((c) => c.classList.remove('active'));
      if (cards[nearestIndex]) {
        cards[nearestIndex].classList.add('active');
      }
      activeIndex = nearestIndex;
    }

    if (progressBar) {
      if (maxScroll > 0) {
        const percent = container.scrollLeft / maxScroll;
        progressBar.style.transform = `translateX(${percent * 233.33}%)`;
      } else {
        progressBar.style.transform = 'translateX(0%)';
      }
    }
  }

  function onScroll() {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(applyActiveCard);
    }
  }

  function applyDragScroll() {
    dragTicking = false;
    if (!container || pendingScrollLeft === null) return;
    container.scrollLeft = pendingScrollLeft;
    pendingScrollLeft = null;
  }

  function bindGlobalListeners() {
    if (listenersBound || !container) return;
    listenersBound = true;

    const leftBtn = document.getElementById('scrollLeft');
    const rightBtn = document.getElementById('scrollRight');

    container.addEventListener('scroll', onScroll, { passive: true });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        measure();
        onScroll();
      }, 150);
    });

    if (leftBtn) {
      leftBtn.addEventListener('click', () => {
        container.scrollBy({ left: -SCROLL_AMOUNT, behavior: 'smooth' });
      });
    }
    if (rightBtn) {
      rightBtn.addEventListener('click', () => {
        container.scrollBy({ left: SCROLL_AMOUNT, behavior: 'smooth' });
      });
    }

    container.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      isPointerDown = true;
      isDragging = false;
      dragStartX = e.clientX;
      dragStartScroll = container.scrollLeft;
      container.classList.add('is-dragging');
      container.setPointerCapture(e.pointerId);
    });

    container.addEventListener('pointermove', (e) => {
      if (!isPointerDown) return;
      const delta = e.clientX - dragStartX;
      if (!isDragging) {
        if (Math.abs(delta) < DRAG_THRESHOLD) return;
        isDragging = true;
      }
      e.preventDefault();
      pendingScrollLeft = dragStartScroll - delta * 1.2;
      if (!dragTicking) {
        dragTicking = true;
        requestAnimationFrame(applyDragScroll);
      }
    });

    function endDrag(e) {
      if (!isPointerDown) return;
      isPointerDown = false;
      container.classList.remove('is-dragging');
      try {
        container.releasePointerCapture(e.pointerId);
      } catch (err) {
        /* pointer already released */
      }
    }

    container.addEventListener('pointerup', endDrag);
    container.addEventListener('pointercancel', endDrag);
  }

  function initCanopyCarousel() {
    container = document.getElementById('carouselContainer');
    progressBar = document.getElementById('scrollProgressBar');
    cards = container ? Array.from(container.querySelectorAll('.carousel-card')) : [];

    if (!container || cards.length === 0) return;

    bindGlobalListeners();

    activeIndex = -1;
    isDragging = false;
    container.scrollLeft = 0;

    container.querySelectorAll('img').forEach((img) => {
      img.setAttribute('draggable', 'false');
      if (!img.dataset.carouselDragBound) {
        img.dataset.carouselDragBound = '1';
        img.addEventListener('dragstart', (e) => e.preventDefault());
      }
    });

    cards.forEach((card) => {
      if (!card.dataset.carouselClickBound) {
        card.dataset.carouselClickBound = '1';
        card.addEventListener(
          'click',
          (e) => {
            if (isDragging) {
              e.stopImmediatePropagation();
              e.preventDefault();
              isDragging = false;
            }
          },
          true
        );
      }
    });

    measure();
    requestAnimationFrame(applyActiveCard);
  }

  window.initCanopyCarousel = initCanopyCarousel;
  document.addEventListener('DOMContentLoaded', initCanopyCarousel);
})();
