(function () {
  const { apiFetch, resolveMediaUrl, setCsrfToken, escapeHtml } = window.CanopyAPI;

  let outsideClickBound = false;

  function renderNavbarAndDirectory(bootstrap) {
    const user = (bootstrap && bootstrap.user) || { is_authenticated: false };
    const categories = (bootstrap && bootstrap.categories) || [];
    const photographers = (bootstrap && bootstrap.registered_users) || [];

    const navPlaceholder = document.getElementById("canopy-navbar-root");
    if (navPlaceholder) {
      const categoryItems = categories.length
        ? categories
            .map(
              (cat) => `
              <li>
                <a class="dropdown-item" href="/index.html?category=${encodeURIComponent(cat.id)}">
                  ${escapeHtml(cat.name)}
                </a>
              </li>`
            )
            .join("")
        : `<li><span class="dropdown-item text-muted">No categories available</span></li>`;

      const avatarMarkup = user.avatar_url
        ? `<img src="${escapeHtml(resolveMediaUrl(user.avatar_url))}" alt="${escapeHtml(user.username)}" style="width: 100%; height: 100%; object-fit: cover" />`
        : `<div class="w-100 h-100 d-flex align-items-center justify-content-center brand-font text-white" style="background-color: #b85b14; font-size: 1.2rem; font-weight: 600;">${escapeHtml((user.username || "?").charAt(0).toUpperCase())}</div>`;

      const authSection = user.is_authenticated
        ? `
          <a href="/upload.html" class="btn btn-canopy rounded-pill px-3 py-1 me-3 brand-font text-uppercase d-flex align-items-center gap-2" style="font-size: 0.9rem">
            <i class="bi bi-cloud-arrow-up-fill fs-6"></i>
            <span>Upload Photo</span>
          </a>
          <span class="brand-font fs-5 text-uppercase me-3 brand-color">HI, ${escapeHtml(user.username)}</span>
          <div class="dropdown">
            <button class="avatar-btn p-0 border-0 rounded-circle overflow-hidden" type="button" data-bs-toggle="dropdown" aria-expanded="false">
              ${avatarMarkup}
            </button>
            <ul class="dropdown-menu dropdown-menu-end dropdown-menu-canopy">
              <li>
                <a class="dropdown-item" href="/profile.html?user=${encodeURIComponent(user.username)}">My Profile</a>
              </li>
              <li><hr class="dropdown-divider opacity-10" /></li>
              <li>
                <button type="button" id="canopy-logout-btn" class="dropdown-item text-danger">Log Out</button>
              </li>
            </ul>
          </div>`
        : `
          <a class="nav-link-custom text-uppercase me-3" href="/login.html">LOG IN</a>
          <a class="btn btn-canopy rounded-pill px-4 brand-font text-uppercase fw-semibold" href="/signup.html">SIGN UP</a>`;

      navPlaceholder.innerHTML = `
        <nav class="navbar navbar-expand-lg canopy-nav sticky-top py-3">
          <div class="container-fluid px-lg-5">
            <a class="navbar-brand fw-bold fs-2 brand-color brand-font text-uppercase d-flex align-items-center" href="/index.html">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="#bc6c25" class="bi bi-tree-fill me-2" viewBox="0 0 16 16">
                <path d="M8.416.223a.5.5 0 0 0-.832 0l-3 4.5A.5.5 0 0 0 5 5.5h.098L3.076 8.739A.5.5 0 0 0 3.5 9.5h.191l-1.638 3.276a.5.5 0 0 0 .447.724H7V16h2v-2.5h4.5a.5.5 0 0 0 .447-.724L12.31 9.5h.191a.5.5 0 0 0 .424-.761L10.902 5.5H11a.5.5 0 0 0 .416-.777l-3-4.5z" />
              </svg>
              CANOPY
            </a>

            <div class="d-flex align-items-center me-auto ms-4 gap-4">
              <a class="nav-link-custom text-uppercase" href="/explore.html">EXPLORE</a>
              <div class="nav-item dropdown">
                <a class="nav-link-custom text-uppercase dropdown-toggle" href="#" id="categoriesDropdown" role="button" data-bs-toggle="dropdown" aria-expanded="false" style="text-decoration: none">
                  CATEGORIES
                </a>
                <ul class="dropdown-menu dropdown-menu-canopy" aria-labelledby="categoriesDropdown">
                  <li><a class="dropdown-item" href="/index.html">All Shots</a></li>
                  <li><hr class="dropdown-divider opacity-10" /></li>
                  ${categoryItems}
                </ul>
              </div>
            </div>

            <div class="d-flex align-items-center">${authSection}</div>
          </div>
        </nav>`;

      const logoutBtn = document.getElementById("canopy-logout-btn");
      if (logoutBtn) {
        logoutBtn.addEventListener("click", async function () {
          try {
            await apiFetch("/api/auth/logout/", { method: "POST" });
            window.location.href = "/index.html";
          } catch (err) {
            console.error("Logout failed:", err);
          }
        });
      }
    }

    const dirPlaceholder = document.getElementById("canopy-directory-root");
    if (dirPlaceholder) {
      const listMarkup = photographers.length
        ? photographers
            .map((p) => {
              const avatar = p.avatar_url
                ? `<img src="${escapeHtml(resolveMediaUrl(p.avatar_url))}" alt="${escapeHtml(p.username)}" />`
                : `<span class="photographer-directory-avatar-fallback">${escapeHtml(p.username.charAt(0).toUpperCase())}</span>`;
              const isMe = user.is_authenticated && user.username === p.username;
              return `
                <a href="/profile.html?user=${encodeURIComponent(p.username)}" class="photographer-directory-user">
                  ${avatar}
                  <span class="photographer-directory-user-name">
                    ${escapeHtml(p.username)}${isMe ? " <small>You</small>" : ""}
                  </span>
                  <i class="bi bi-arrow-up-right" aria-hidden="true"></i>
                </a>`;
            })
            .join("")
        : `<p class="photographer-directory-empty">No photographers have joined yet.</p>`;

      dirPlaceholder.innerHTML = `
        <div class="photographer-directory" id="photographer-directory">
          <div id="photographer-directory-panel" class="photographer-directory-panel" role="dialog" aria-labelledby="photographer-directory-title" aria-hidden="true">
            <div class="photographer-directory-header">
              <div>
                <span class="photographer-directory-kicker">The Canopy community</span>
                <h2 id="photographer-directory-title" class="brand-font">Photographers</h2>
              </div>
              <span class="photographer-directory-count">${photographers.length}</span>
            </div>
            <div class="photographer-directory-list">${listMarkup}</div>
          </div>
          <button type="button" class="photographer-directory-toggle" aria-label="Open photographers directory" aria-expanded="false" aria-controls="photographer-directory-panel">
            <i class="bi bi-people-fill" aria-hidden="true"></i>
          </button>
        </div>`;

      const directory = document.getElementById("photographer-directory");
      const panel = directory.querySelector(".photographer-directory-panel");
      const toggle = directory.querySelector(".photographer-directory-toggle");

      toggle.addEventListener("click", function () {
        const isOpen = directory.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", String(isOpen));
        toggle.setAttribute(
          "aria-label",
          isOpen ? "Close photographers directory" : "Open photographers directory"
        );
        panel.setAttribute("aria-hidden", String(!isOpen));
      });

      if (!outsideClickBound) {
        outsideClickBound = true;
        document.addEventListener("click", function (event) {
          const activeDir = document.getElementById("photographer-directory");
          if (!activeDir || activeDir.contains(event.target)) return;
          const activePanel = activeDir.querySelector(".photographer-directory-panel");
          const activeToggle = activeDir.querySelector(".photographer-directory-toggle");
          activeDir.classList.remove("is-open");
          if (activeToggle) {
            activeToggle.setAttribute("aria-expanded", "false");
            activeToggle.setAttribute("aria-label", "Open photographers directory");
          }
          if (activePanel) {
            activePanel.setAttribute("aria-hidden", "true");
          }
        });
      }
    }
  }

  async function loadBootstrap() {
    try {
      const data = await apiFetch("/api/bootstrap/");
      if (data && data.csrfToken) setCsrfToken(data.csrfToken);
      renderNavbarAndDirectory(data);
      return data;
    } catch (err) {
      console.error("Failed to load layout bootstrap:", err);
      renderNavbarAndDirectory({ user: { is_authenticated: false }, categories: [], registered_users: [] });
      return null;
    }
  }

  window.CanopyLayout = {
    ready: loadBootstrap(),
    refresh: loadBootstrap,
  };
})();
