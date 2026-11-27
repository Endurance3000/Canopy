(function () {
  const { apiFetch, resolveMediaUrl, downloadImage, escapeHtml } = window.CanopyAPI;

  let currentPhotos = [];
  let photosById = new Map();
  let currentLightboxPhotoId = null;

  const state = {
    category: "",
    q: "",
    sort: "recent",
  };

  function readStateFromUrl() {
    const params = new URLSearchParams(window.location.search);
    state.category = params.get("category") || "";
    state.q = params.get("q") || "";
    state.sort = params.get("sort") || "recent";
    const searchInput = document.getElementById("searchInput");
    if (searchInput) searchInput.value = state.q;
  }

  function updateUrlFromState() {
    const params = new URLSearchParams();
    if (state.category) params.set("category", state.category);
    if (state.q) params.set("q", state.q);
    if (state.sort && state.sort !== "recent") params.set("sort", state.sort);
    const qs = params.toString();
    const newUrl = qs ? `/index.html?${qs}` : "/index.html";
    window.history.replaceState({}, "", newUrl);
  }

  function updateLightboxLikeUI(isLiked) {
    const lbLikeBtn = document.getElementById("lightboxLikeBtn");
    const lbIcon = document.getElementById("lightboxLikeIcon");
    const lbText = document.getElementById("lightboxLikeText");
    if (!lbLikeBtn || !lbIcon || !lbText) return;

    if (isLiked) {
      lbLikeBtn.classList.remove("btn-canopy-outline");
      lbLikeBtn.classList.add("btn-canopy");
      lbIcon.classList.remove("bi-heart");
      lbIcon.classList.add("bi-heart-fill");
      lbText.innerText = "Liked";
    } else {
      lbLikeBtn.classList.remove("btn-canopy");
      lbLikeBtn.classList.add("btn-canopy-outline");
      lbIcon.classList.remove("bi-heart-fill");
      lbIcon.classList.add("bi-heart");
      lbText.innerText = "Like";
    }
  }

  function openLightbox(photo) {
    if (!photo) return;
    currentLightboxPhotoId = photo.id;

    const imgElem = document.getElementById("lightboxImg");
    const infoPanel = document.querySelector(".lightbox-info-side");
    if (infoPanel) infoPanel.style.height = "auto";

    imgElem.onload = function () {
      if (window.innerWidth > 992 && infoPanel && imgElem.clientHeight > 0) {
        infoPanel.style.height = imgElem.clientHeight + "px";
      }
    };

    const resolvedUrl = resolveMediaUrl(photo.image_url);
    imgElem.src = resolvedUrl;

    document.getElementById("lightboxTitle").innerText = photo.title || "";
    document.getElementById("lightboxAuthor").innerText = "Shot by " + (photo.username || "");
    document.getElementById("lightboxLocation").innerText = photo.location ? "📍 " + photo.location : "";
    document.getElementById("lightboxDescription").innerText = photo.description || "";
    document.getElementById("lightboxViews").innerText = String(photo.views ?? 0);
    document.getElementById("lightboxLikes").innerText = String(photo.likes_count ?? 0);

    document.getElementById("lightboxCamera").innerText = photo.camera_model || "N/A";
    document.getElementById("lightboxAperture").innerText = photo.aperture || "N/A";
    document.getElementById("lightboxShutter").innerText = photo.shutter_speed || "N/A";
    document.getElementById("lightboxISO").innerText = photo.iso !== null && photo.iso !== undefined && photo.iso !== "" ? String(photo.iso) : "N/A";
    document.getElementById("lightboxFocal").innerText = photo.focal_length || "N/A";

    const downloadBtn = document.getElementById("lightboxDownloadBtn");
    downloadBtn.href = resolvedUrl;
    downloadBtn.dataset.photoTitle = photo.title || "canopy-photo";
    updateLightboxLikeUI(Boolean(photo.is_liked));

    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById("lightboxModal"));
    modal.show();
  }

  function renderCarousel(photos) {
    const container = document.getElementById("carouselContainer");
    if (!container) return;

    if (!photos.length) {
      container.innerHTML = `
        <div class="carousel-card">
          <span class="glass-tag">FORESTS</span>
          <img src="https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=600&q=80" alt="Forest" />
          <div class="card-overlay">
            <h5 class="brand-font fs-3 mb-1 text-white">Misty Pine Canopy</h5>
            <p class="small mb-0 text-white opacity-75">by Sanish</p>
          </div>
        </div>`;
    } else {
      container.innerHTML = photos
        .map((photo) => {
          const tag = photo.category ? photo.category.name.toUpperCase() : "FEATURED";
          const imgUrl = resolveMediaUrl(photo.image_url);
          return `
            <div class="carousel-card" data-photo-id="${photo.id}">
              <span class="glass-tag">${escapeHtml(tag)}</span>
              <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(photo.title)}" />
              <div class="card-overlay">
                <h5 class="brand-font fs-3 mb-1 text-white">${escapeHtml(photo.title)}</h5>
                <p class="small mb-0 text-white opacity-75">by ${escapeHtml(photo.username)}</p>
              </div>
            </div>`;
        })
        .join("");

      container.querySelectorAll(".carousel-card[data-photo-id]").forEach((card) => {
        card.addEventListener("click", function () {
          const id = Number(this.getAttribute("data-photo-id"));
          openLightbox(photosById.get(id));
        });
      });
    }

    if (typeof window.initCanopyCarousel === "function") {
      window.initCanopyCarousel();
    }
  }

  function renderCategoryPills(categories, selectedCategory) {
    const pillsContainer = document.getElementById("categoryPills");
    if (!pillsContainer) return;

    const allBtn = `<a href="/index.html" data-category="" class="filter-pill ${!selectedCategory ? "active" : ""}">All Shots</a>`;
    const catBtns = categories
      .map((cat) => {
        const isActive = String(selectedCategory) === String(cat.id);
        return `<a href="/index.html?category=${encodeURIComponent(cat.id)}" data-category="${cat.id}" class="filter-pill ${isActive ? "active" : ""}">${escapeHtml(cat.name)}</a>`;
      })
      .join("");

    pillsContainer.innerHTML = allBtn + catBtns;

    pillsContainer.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.addEventListener("click", function (e) {
        e.preventDefault();
        state.category = this.getAttribute("data-category") || "";
        updateUrlFromState();
        loadPhotos();
      });
    });
  }

  function renderSortUI(sortBy) {
    const labelMap = {
      recent: "Newest",
      views: "Most viewed",
      likes: "Most liked",
    };
    const label = document.getElementById("discoveriesSortLabel");
    if (label) label.textContent = labelMap[sortBy] || "Newest";

    document.querySelectorAll("#discoveries-sort-options button[data-sort]").forEach((btn) => {
      const isCurrent = btn.getAttribute("data-sort") === sortBy;
      btn.setAttribute("aria-current", isCurrent ? "true" : "false");
    });
  }

  function renderMasonryGrid(photos) {
    const grid = document.getElementById("masonryGrid");
    if (!grid) return;

    if (!photos.length) {
      grid.innerHTML = `<p class="text-secondary">No photos found matching your criteria.</p>`;
      return;
    }

    grid.innerHTML = photos
      .map((photo) => {
        const imgUrl = resolveMediaUrl(photo.image_url);
        const categoryBadge = photo.category
          ? `<span class="badge bg-success bg-opacity-25 text-success rounded-pill small px-2">${escapeHtml(photo.category.name)}</span>`
          : "";
        const exifText = photo.aperture || "EXIF Available";
        const heartClass = photo.is_liked ? "bi-heart-fill brand-color" : "bi-heart";

        return `
          <div class="masonry-item">
            <div class="card border-0 rounded-4 overflow-hidden shadow-sm" style="background-color: rgba(254, 250, 224, 0.9)">
              <img
                src="${escapeHtml(imgUrl)}"
                class="masonry-card-img"
                alt="${escapeHtml(photo.title)}"
                data-photo-id="${photo.id}"
              />
              <div class="card-body d-flex flex-column justify-content-between p-3">
                <div>
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <h5 class="brand-font fs-4 brand-color mb-0">${escapeHtml(photo.title)}</h5>
                    ${categoryBadge}
                  </div>
                  <p class="text-secondary small mb-2">By ${escapeHtml(photo.username)}</p>

                  <div class="d-flex justify-content-between align-items-center small text-secondary mb-2 opacity-75">
                    <span class="d-flex align-items-center gap-1">
                      <i class="bi bi-eye"></i> ${photo.views}
                    </span>
                    <span class="d-flex align-items-center gap-1">
                      <i class="bi bi-heart-fill brand-color"></i>
                      <span id="card-like-count-${photo.id}">${photo.likes_count}</span>
                    </span>
                  </div>
                </div>

                <div class="pt-2 border-top border-secondary border-opacity-10 d-flex justify-content-between align-items-center">
                  <span class="exif-badge">${escapeHtml(exifText)}</span>
                  <div class="d-flex gap-2">
                    <button
                      type="button"
                      class="btn btn-canopy-outline btn-sm rounded-circle d-flex align-items-center justify-content-center card-like-btn"
                      style="width: 32px; height: 32px"
                      data-photo-id="${photo.id}"
                      title="Like"
                    >
                      <i class="bi ${heartClass} card-like-icon-${photo.id}"></i>
                    </button>
                    <a
                      href="/photo.html?id=${encodeURIComponent(photo.id)}"
                      class="btn btn-canopy-outline btn-sm rounded-pill px-3"
                    >View</a>
                  </div>
                </div>
              </div>
            </div>
          </div>`;
      })
      .join("");

    grid.querySelectorAll(".masonry-card-img").forEach((img) => {
      img.addEventListener("click", function () {
        const id = Number(this.getAttribute("data-photo-id"));
        openLightbox(photosById.get(id));
      });
    });

    grid.querySelectorAll(".card-like-btn").forEach((btn) => {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        const photoId = Number(this.getAttribute("data-photo-id"));
        toggleLike(photoId);
      });
    });
  }

  async function toggleLike(photoId) {
    try {
      const data = await apiFetch(`/api/photos/${photoId}/like/`, { method: "POST" });
      const photo = photosById.get(photoId);
      if (photo) {
        photo.is_liked = data.liked;
        photo.likes_count = data.likes_count;
      }

      const countElem = document.getElementById(`card-like-count-${photoId}`);
      if (countElem) countElem.innerText = String(data.likes_count);

      const icon = document.querySelector(`.card-like-icon-${photoId}`);
      if (icon) {
        if (data.liked) {
          icon.classList.remove("bi-heart");
          icon.classList.add("bi-heart-fill", "brand-color");
        } else {
          icon.classList.remove("bi-heart-fill", "brand-color");
          icon.classList.add("bi-heart");
        }
      }

      if (currentLightboxPhotoId === photoId) {
        document.getElementById("lightboxLikes").innerText = String(data.likes_count);
        updateLightboxLikeUI(data.liked);
      }
    } catch (err) {
      if (err.status === 401) {
        window.location.href = "/login.html";
      } else {
        console.error("Error toggling like:", err);
      }
    }
  }

  async function loadPhotos() {
    const params = new URLSearchParams();
    if (state.category) params.set("category", state.category);
    if (state.q) params.set("q", state.q);
    if (state.sort) params.set("sort", state.sort);

    const qs = params.toString();
    const path = qs ? `/api/photos/?${qs}` : "/api/photos/";

    try {
      const data = await apiFetch(path);
      currentPhotos = data.photos || [];
      photosById = new Map(currentPhotos.map((p) => [p.id, p]));

      document.getElementById("statTotalPhotos").innerText = String(data.total_photos_count ?? 0);
      document.getElementById("statPhotographers").innerText = String(data.photographers_count ?? 0);
      document.getElementById("statCategories").innerText = String(data.categories_count ?? 0);

      renderCarousel(currentPhotos);
      renderCategoryPills(data.categories || [], data.selected_category);
      renderSortUI(data.sort_by || "recent");
      renderMasonryGrid(currentPhotos);
    } catch (err) {
      console.error("Error loading photos:", err);
      const grid = document.getElementById("masonryGrid");
      if (grid) {
        grid.innerHTML = `<p class="text-danger">Unable to load photos right now. Please try again later.</p>`;
      }
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    readStateFromUrl();

    const searchForm = document.getElementById("searchForm");
    if (searchForm) {
      searchForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const input = document.getElementById("searchInput");
        state.q = input ? input.value.trim() : "";
        updateUrlFromState();
        loadPhotos();
      });
    }

    const sortMenu = document.querySelector(".discoveries-sort-menu");
    const sortTrigger = document.querySelector(".discoveries-sort-trigger");
    if (sortMenu && sortTrigger) {
      sortTrigger.addEventListener("click", function () {
        const isOpen = sortMenu.classList.toggle("is-open");
        sortTrigger.setAttribute("aria-expanded", String(isOpen));
      });

      document.addEventListener("click", function (event) {
        if (!sortMenu.contains(event.target)) {
          sortMenu.classList.remove("is-open");
          sortTrigger.setAttribute("aria-expanded", "false");
        }
      });

      sortMenu.querySelectorAll("button[data-sort]").forEach((btn) => {
        btn.addEventListener("click", function () {
          state.sort = this.getAttribute("data-sort") || "recent";
          sortMenu.classList.remove("is-open");
          sortTrigger.setAttribute("aria-expanded", "false");
          updateUrlFromState();
          loadPhotos();
        });
      });
    }

    const lbLikeBtn = document.getElementById("lightboxLikeBtn");
    if (lbLikeBtn) {
      lbLikeBtn.addEventListener("click", function (e) {
        e.preventDefault();
        if (currentLightboxPhotoId) {
          toggleLike(currentLightboxPhotoId);
        }
      });
    }

    const lbDownloadBtn = document.getElementById("lightboxDownloadBtn");
    if (lbDownloadBtn) {
      lbDownloadBtn.addEventListener("click", function (e) {
        const url = this.getAttribute("href");
        if (!url || url === "#") return;
        e.preventDefault();
        downloadImage(url, this.dataset.photoTitle);
      });
    }

    loadPhotos();
  });
})();
