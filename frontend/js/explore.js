(function () {
  const { apiFetch, resolveMediaUrl, downloadImage, escapeHtml } = window.CanopyAPI;

  let photosById = new Map();

  function openLightbox(photo) {
    if (!photo) return;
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
    document.getElementById("lightboxDescription").innerText = photo.description || "No description provided.";
    document.getElementById("lightboxViews").innerText = String(photo.views ?? 0);
    document.getElementById("lightboxLikes").innerText = String(photo.likes_count ?? 0);

    const downloadBtn = document.getElementById("lightboxDownloadBtn");
    downloadBtn.href = resolvedUrl;
    downloadBtn.dataset.photoTitle = photo.title || "canopy-photo";
    document.getElementById("lightboxDetailBtn").href = `/photo.html?id=${encodeURIComponent(photo.id)}`;

    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById("lightboxModal"));
    modal.show();
  }

  async function loadExplore() {
    const grid = document.getElementById("trendingGrid");
    if (!grid) return;

    try {
      const data = await apiFetch("/api/explore/");
      const photos = data.trending_photos || [];
      photosById = new Map(photos.map((p) => [p.id, p]));

      if (!photos.length) {
        grid.innerHTML = `<p class="text-secondary">No captures uploaded yet.</p>`;
        return;
      }

      grid.innerHTML = photos
        .map((photo) => {
          const imgUrl = resolveMediaUrl(photo.image_url);
          return `
            <div class="col-md-4 col-lg-3">
              <div class="card border-0 rounded-4 overflow-hidden shadow-sm h-100" style="background-color: rgba(254, 250, 224, 0.9)">
                <img
                  src="${escapeHtml(imgUrl)}"
                  class="card-img-top explore-quick-trigger"
                  alt="${escapeHtml(photo.title)}"
                  data-photo-id="${photo.id}"
                  style="height: 240px; object-fit: cover; cursor: pointer"
                />
                <div class="card-body p-3 d-flex flex-column justify-content-between">
                  <div>
                    <h5 class="brand-font fs-4 brand-color mb-0">${escapeHtml(photo.title)}</h5>
                    <p class="text-secondary small mb-2">By ${escapeHtml(photo.username)}</p>
                  </div>
                  <div class="pt-2 border-top">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                      <div class="d-flex gap-2 w-100">
                        <button
                          type="button"
                          class="btn btn-sm btn-canopy-outline rounded-pill flex-grow-1 py-1 fw-bold explore-quick-trigger"
                          data-photo-id="${photo.id}"
                        >
                          <i class="bi bi-eye-fill me-1"></i> Quick View
                        </button>
                        <a
                          href="/photo.html?id=${encodeURIComponent(photo.id)}"
                          class="btn btn-sm btn-canopy rounded-pill px-3 py-1"
                        >View Page</a>
                      </div>
                    </div>
                    <div class="d-flex justify-content-between align-items-center small text-muted">
                      <span><i class="bi bi-eye"></i> ${photo.views}</span>
                      <span><i class="bi bi-heart-fill brand-color"></i> ${photo.likes_count}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>`;
        })
        .join("");

      grid.querySelectorAll(".explore-quick-trigger").forEach((el) => {
        el.addEventListener("click", function () {
          const id = Number(this.getAttribute("data-photo-id"));
          openLightbox(photosById.get(id));
        });
      });
    } catch (err) {
      console.error("Failed to load explore feed:", err);
      grid.innerHTML = `<p class="text-danger">Unable to load trending captures.</p>`;
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    const lbDownloadBtn = document.getElementById("lightboxDownloadBtn");
    if (lbDownloadBtn) {
      lbDownloadBtn.addEventListener("click", function (e) {
        const url = this.getAttribute("href");
        if (!url || url === "#") return;
        e.preventDefault();
        downloadImage(url, this.dataset.photoTitle);
      });
    }
    loadExplore();
  });
})();
