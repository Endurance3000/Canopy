(function () {
  const { apiFetch, resolveMediaUrl, escapeHtml } = window.CanopyAPI;

  function getPhotoId() {
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get("id");
    if (idParam) return idParam;
    const match = window.location.pathname.match(/\/photo\/(\d+)/);
    return match ? match[1] : null;
  }

  async function loadPhotoDetail() {
    const container = document.getElementById("photoDetailContainer");
    if (!container) return;

    const photoId = getPhotoId();
    if (!photoId) {
      container.innerHTML = `<div class="alert alert-warning">No photo specified. <a href="/index.html">Return home</a>.</div>`;
      return;
    }

    try {
      const [bootstrapData, detailData] = await Promise.all([
        window.CanopyLayout.ready,
        apiFetch(`/api/photos/${encodeURIComponent(photoId)}/`),
      ]);

      const photo = detailData.photo;
      const isAuthenticated = Boolean(bootstrapData && bootstrapData.user && bootstrapData.user.is_authenticated);
      document.title = `${photo.title} | Canopy`;

      const imgUrl = resolveMediaUrl(photo.image_url);
      const categoryHtml = photo.category
        ? `<span class="photo-category badge rounded-pill px-3 py-2">${escapeHtml(photo.category.name)}</span>`
        : "";
      const locationHtml = photo.location
        ? ` <span class="photo-location">&#8226; &#128205; ${escapeHtml(photo.location)}</span>`
        : "";

      const likeActionHtml = isAuthenticated
        ? `<button
             id="like-btn"
             type="button"
             class="btn ${photo.is_liked ? "btn-canopy" : "btn-canopy-outline"} rounded-pill px-4 btn-sm d-flex align-items-center gap-2"
           >
             <i id="like-icon" class="bi ${photo.is_liked ? "bi-heart-fill" : "bi-heart"}"></i>
             <span id="like-text">${photo.is_liked ? "Liked" : "Like"}</span>
           </button>`
        : `<a href="/login.html" class="btn btn-canopy-outline rounded-pill px-3 btn-sm">Log in to Like</a>`;

      const descriptionHtml = photo.description
        ? `<section class="photo-detail-description-section my-4">
             <h6 class="brand-font fs-5 brand-color mb-2">Description</h6>
             <p class="photo-detail-description text-dark mb-0">${escapeHtml(photo.description)}</p>
           </section>`
        : "";

      const isoText = photo.iso !== null && photo.iso !== undefined && photo.iso !== "" ? String(photo.iso) : "N/A";

      container.innerHTML = `
        <div class="photo-detail-card card overflow-hidden">
          <img
            src="${escapeHtml(imgUrl)}"
            class="photo-detail-image card-img-top w-100"
            alt="${escapeHtml(photo.title)}"
          />
          <div class="card-body p-4">
            <div class="photo-detail-heading d-flex justify-content-between align-items-center mb-4">
              <div>
                <div class="d-flex align-items-center gap-2 flex-wrap">
                  <h2 class="brand-font fs-2 brand-color mb-1">${escapeHtml(photo.title)}</h2>
                  ${categoryHtml}
                </div>
                <p class="text-secondary small mb-0">
                  Shot by ${escapeHtml(photo.username)} on ${escapeHtml(photo.uploaded_date)}${locationHtml}
                </p>
              </div>
              <a href="/index.html" class="btn btn-canopy-outline rounded-pill px-4">Back to Home</a>
            </div>

            <div class="photo-detail-metrics d-flex align-items-center justify-content-between my-3 p-3 rounded-3">
              <div class="d-flex gap-4 text-muted small">
                <span class="d-flex align-items-center gap-1">
                  <i class="bi bi-eye"></i>
                  <strong>${photo.views}</strong> Views
                </span>
                <span class="d-flex align-items-center gap-1">
                  <i class="bi bi-heart-fill brand-color"></i>
                  <strong id="detail-like-count">${photo.likes_count}</strong> Likes
                </span>
              </div>
              ${likeActionHtml}
            </div>

            ${descriptionHtml}

            <div class="photo-detail-exif border-top border-secondary border-opacity-10 pt-3 mt-4">
              <h6 class="brand-font fs-5 brand-color mb-2">Camera Specs (EXIF)</h6>
              <div class="photo-detail-specs p-3 rounded-3 small">
                <div class="photo-detail-spec-row d-flex justify-content-between py-2 border-bottom">
                  <span class="text-muted">Camera</span>
                  <span class="fw-bold">${escapeHtml(photo.camera_model || "N/A")}</span>
                </div>
                <div class="photo-detail-spec-row d-flex justify-content-between py-2 border-bottom">
                  <span class="text-muted">Aperture</span>
                  <span class="fw-bold">${escapeHtml(photo.aperture || "N/A")}</span>
                </div>
                <div class="photo-detail-spec-row d-flex justify-content-between py-2 border-bottom">
                  <span class="text-muted">Shutter Speed</span>
                  <span class="fw-bold">${escapeHtml(photo.shutter_speed || "N/A")}</span>
                </div>
                <div class="photo-detail-spec-row d-flex justify-content-between py-2 border-bottom">
                  <span class="text-muted">ISO</span>
                  <span class="fw-bold">${escapeHtml(isoText)}</span>
                </div>
                <div class="photo-detail-spec-row d-flex justify-content-between py-2">
                  <span class="text-muted">Focal Length</span>
                  <span class="fw-bold">${escapeHtml(photo.focal_length || "N/A")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>`;

      const likeBtn = document.getElementById("like-btn");
      if (likeBtn) {
        likeBtn.addEventListener("click", async function (e) {
          e.preventDefault();
          try {
            const res = await apiFetch(`/api/photos/${encodeURIComponent(photo.id)}/like/`, {
              method: "POST",
            });
            document.getElementById("detail-like-count").innerText = String(res.likes_count);
            const icon = document.getElementById("like-icon");
            const text = document.getElementById("like-text");
            if (res.liked) {
              likeBtn.classList.remove("btn-canopy-outline");
              likeBtn.classList.add("btn-canopy");
              icon.classList.remove("bi-heart");
              icon.classList.add("bi-heart-fill");
              text.innerText = "Liked";
            } else {
              likeBtn.classList.remove("btn-canopy");
              likeBtn.classList.add("btn-canopy-outline");
              icon.classList.remove("bi-heart-fill");
              icon.classList.add("bi-heart");
              text.innerText = "Like";
            }
          } catch (err) {
            if (err.status === 401) {
              window.location.href = "/login.html";
            } else {
              console.error("Error toggling like:", err);
            }
          }
        });
      }
    } catch (err) {
      console.error("Failed to load photo detail:", err);
      container.innerHTML = `<div class="alert alert-danger">Photo not found or unavailable. <a href="/index.html">Back to Home</a></div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", loadPhotoDetail);
})();
