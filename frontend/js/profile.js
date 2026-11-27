(function () {
  const { apiFetch, resolveMediaUrl, escapeHtml } = window.CanopyAPI;

  function getUsername() {
    const params = new URLSearchParams(window.location.search);
    const userParam = params.get("user");
    if (userParam) return userParam;
    const match = window.location.pathname.match(/\/profile\/([^/]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }

  function renderPhotoCards(photos, emptyIcon, emptyText) {
    if (!photos.length) {
      return `
        <div class="text-center py-5 text-muted">
          <i class="bi ${emptyIcon} fs-1 d-block mb-2"></i>
          <p>${escapeHtml(emptyText)}</p>
        </div>`;
    }

    return `
      <div class="row g-3">
        ${photos
          .map((photo) => {
            const imgUrl = resolveMediaUrl(photo.image_url);
            return `
              <div class="col-md-6 col-lg-4">
                <a href="/photo.html?id=${encodeURIComponent(photo.id)}" class="text-decoration-none">
                  <div class="card border-0 rounded-4 overflow-hidden shadow-sm h-100">
                    <img src="${escapeHtml(imgUrl)}" class="card-img-top" alt="${escapeHtml(photo.title)}" style="height: 200px; object-fit: cover;">
                    <div class="card-body p-2 text-center bg-light">
                      <small class="brand-font brand-color d-block text-truncate">${escapeHtml(photo.title)}</small>
                    </div>
                  </div>
                </a>
              </div>`;
          })
          .join("")}
      </div>`;
  }

  function renderProfile(data) {
    const container = document.getElementById("profileContainer");
    if (!container) return;

    const pUser = data.profile_user;
    const profile = data.profile;
    const isOwner = Boolean(data.is_owner);
    document.title = `${pUser.username}'s Profile | Canopy`;

    const avatarHtml = profile.avatar_url
      ? `<img src="${escapeHtml(resolveMediaUrl(profile.avatar_url))}" alt="${escapeHtml(pUser.username)}" class="rounded-circle shadow" style="width: 120px; height: 120px; object-fit: cover; border: 4px solid #556b2f;">`
      : `<div class="rounded-circle shadow d-flex align-items-center justify-content-center brand-font text-white fs-1" style="width: 120px; height: 120px; background-color: #b85b14; border: 4px solid #556b2f;">${escapeHtml(pUser.username.charAt(0).toUpperCase())}</div>`;

    const editBtnHtml = isOwner
      ? `<button class="btn btn-canopy-outline rounded-pill btn-sm px-3" data-bs-toggle="modal" data-bs-target="#editProfileModal">
           <i class="bi bi-pencil-square me-1"></i>Edit Profile
         </button>`
      : "";

    const locationHtml = profile.location
      ? `<div><i class="bi bi-geo-alt-fill me-2"></i>${escapeHtml(profile.location)}</div>`
      : "";
    const gearHtml = profile.primary_gear
      ? `<div><i class="bi bi-camera-fill me-2"></i>${escapeHtml(profile.primary_gear)}</div>`
      : "";

    const editModalHtml = isOwner
      ? `
        <div class="modal fade" id="editProfileModal" tabindex="-1" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content rounded-4 border-0 p-3">
              <div class="modal-header border-0">
                <h5 class="modal-title brand-font fs-3 brand-color">EDIT PROFILE</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
              </div>
              <form id="editProfileForm" enctype="multipart/form-data">
                <div class="modal-body">
                  <div id="editProfileError" class="alert alert-danger d-none py-2 px-3 small"></div>
                  <div class="mb-3">
                    <label class="form-label text-secondary fw-semibold small">Profile Avatar</label>
                    <input type="file" name="avatar" class="form-control rounded-pill">
                  </div>
                  <div class="mb-3">
                    <label class="form-label text-secondary fw-semibold small">Bio</label>
                    <textarea name="bio" rows="3" class="form-control rounded-3">${escapeHtml(profile.bio || "")}</textarea>
                  </div>
                  <div class="mb-3">
                    <label class="form-label text-secondary fw-semibold small">Location</label>
                    <input type="text" name="location" class="form-control rounded-pill" value="${escapeHtml(profile.location || "")}">
                  </div>
                  <div class="mb-3">
                    <label class="form-label text-secondary fw-semibold small">Primary Gear</label>
                    <input type="text" name="primary_gear" class="form-control rounded-pill" value="${escapeHtml(profile.primary_gear || "")}">
                  </div>
                </div>
                <div class="modal-footer border-0">
                  <button type="submit" id="saveProfileBtn" class="btn btn-canopy rounded-pill w-100 brand-font fs-5">SAVE CHANGES</button>
                </div>
              </form>
            </div>
          </div>
        </div>`
      : "";

    container.innerHTML = `
      <div class="d-flex align-items-center gap-4 mb-4 pb-3 border-bottom border-secondary border-opacity-25">
        <div class="position-relative">${avatarHtml}</div>
        <div>
          <div class="d-flex align-items-center gap-3">
            <h2 class="brand-font fs-1 brand-color mb-0">${escapeHtml(pUser.username)}</h2>
            ${editBtnHtml}
          </div>
          <p class="text-secondary small mb-0">Member since ${escapeHtml(pUser.date_joined)}</p>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-4">
          <div class="card border-0 rounded-4 p-4 shadow-sm" style="background-color: rgba(85, 107, 47, 0.85); color: #fefae0;">
            <h5 class="brand-font fs-4 mb-3 border-bottom border-light border-opacity-25 pb-2">ABOUT PHOTOGRAPHER</h5>
            <p class="small opacity-90 mb-3">${escapeHtml(profile.bio || "No bio added yet.")}</p>
            <div class="small d-flex flex-column gap-2 mb-4">
              ${locationHtml}
              ${gearHtml}
            </div>
            <h6 class="brand-font fs-5 mb-2 border-bottom border-light border-opacity-25 pb-1">ANALYTICS</h6>
            <div class="d-flex justify-content-between small text-center bg-black bg-opacity-25 p-3 rounded-3">
              <div>
                <div class="fw-bold fs-5">${data.uploads_count}</div>
                <div class="opacity-75">Uploads</div>
              </div>
              <div class="border-end border-light border-opacity-25"></div>
              <div>
                <div class="fw-bold fs-5">${data.total_likes_received}</div>
                <div class="opacity-75">Likes Received</div>
              </div>
            </div>
          </div>
        </div>

        <div class="col-lg-8">
          <ul class="nav nav-tabs border-bottom border-secondary border-opacity-25 mb-4" id="profileTabs" role="tablist">
            <li class="nav-item" role="presentation">
              <button class="nav-link active brand-font fs-5 text-dark" id="posts-tab" data-bs-toggle="tab" data-bs-target="#posts-tab-pane" type="button" role="tab">
                Posts (${data.user_photos.length})
              </button>
            </li>
            <li class="nav-item" role="presentation">
              <button class="nav-link brand-font fs-5 text-dark" id="liked-tab" data-bs-toggle="tab" data-bs-target="#liked-tab-pane" type="button" role="tab">
                Liked <i class="bi bi-heart-fill brand-color ms-1"></i> (${data.liked_photos.length})
              </button>
            </li>
          </ul>

          <div class="tab-content" id="profileTabsContent">
            <div class="tab-pane fade show active" id="posts-tab-pane" role="tabpanel">
              ${renderPhotoCards(data.user_photos, "bi-camera", "No nature shots uploaded yet.")}
            </div>
            <div class="tab-pane fade" id="liked-tab-pane" role="tabpanel">
              ${renderPhotoCards(data.liked_photos, "bi-heart", "No liked photos yet.")}
            </div>
          </div>
        </div>
      </div>
      ${editModalHtml}`;

    const editForm = document.getElementById("editProfileForm");
    if (editForm) {
      editForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        const errBox = document.getElementById("editProfileError");
        const saveBtn = document.getElementById("saveProfileBtn");
        if (errBox) errBox.classList.add("d-none");
        if (saveBtn) saveBtn.disabled = true;

        try {
          const formData = new FormData(editForm);
          const updated = await apiFetch(`/api/profiles/${encodeURIComponent(pUser.username)}/`, {
            method: "POST",
            body: formData,
          });
          const modalEl = document.getElementById("editProfileModal");
          const modalInstance = bootstrap.Modal.getInstance(modalEl);
          if (modalInstance) modalInstance.hide();
          renderProfile(updated);
          if (window.CanopyLayout && typeof window.CanopyLayout.refresh === "function") {
            window.CanopyLayout.refresh();
          }
        } catch (err) {
          if (errBox) {
            errBox.textContent = err.message || "Failed to update profile.";
            errBox.classList.remove("d-none");
          }
          if (saveBtn) saveBtn.disabled = false;
        }
      });
    }
  }

  async function loadProfile() {
    const container = document.getElementById("profileContainer");
    if (!container) return;

    let username = getUsername();
    const bootstrapData = await window.CanopyLayout.ready;
    if (!username && bootstrapData && bootstrapData.user && bootstrapData.user.is_authenticated) {
      username = bootstrapData.user.username;
    }

    if (!username) {
      container.innerHTML = `<div class="alert alert-warning">No photographer specified. <a href="/index.html">Return home</a>.</div>`;
      return;
    }

    try {
      const data = await apiFetch(`/api/profiles/${encodeURIComponent(username)}/`);
      renderProfile(data);
    } catch (err) {
      console.error("Failed to load profile:", err);
      container.innerHTML = `<div class="alert alert-danger">Photographer profile not found. <a href="/index.html">Back to Home</a></div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", loadProfile);
})();
