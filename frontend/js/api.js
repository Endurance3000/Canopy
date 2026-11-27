(function () {
  let cachedCsrfToken = null;

  function getApiBaseUrl() {
    const raw = (window.CANOPY_CONFIG && window.CANOPY_CONFIG.API_BASE_URL) || "";
    return raw.replace(/\/+$/, "");
  }

  function buildApiUrl(path) {
    const cleanPath = path.startsWith("/") ? path : "/" + path;
    const base = getApiBaseUrl();
    return base ? base + cleanPath : cleanPath;
  }

  function resolveMediaUrl(url) {
    if (!url) return "";
    if (/^https?:\/\//i.test(url) || url.startsWith("data:") || url.startsWith("blob:")) {
      return url;
    }
    const base = getApiBaseUrl();
    if (!base) return url;
    return url.startsWith("/") ? base + url : base + "/" + url;
  }

  function setCsrfToken(token) {
    if (token) cachedCsrfToken = token;
  }

  function getCookie(name) {
    const prefix = name + "=";
    const parts = document.cookie ? document.cookie.split(";") : [];
    for (let i = 0; i < parts.length; i++) {
      const item = parts[i].trim();
      if (item.startsWith(prefix)) {
        return decodeURIComponent(item.slice(prefix.length));
      }
    }
    return "";
  }

  async function ensureCsrfToken() {
    const cookieToken = getCookie("csrftoken");
    if (cookieToken) {
      cachedCsrfToken = cookieToken;
      return cookieToken;
    }
    if (cachedCsrfToken) return cachedCsrfToken;

    const res = await fetch(buildApiUrl("/api/auth/csrf/"), {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.csrfToken) {
        cachedCsrfToken = data.csrfToken;
      }
    }
    return getCookie("csrftoken") || cachedCsrfToken;
  }

  async function apiFetch(path, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = Object.assign({ Accept: "application/json" }, options.headers || {});
    const isMutating = !["GET", "HEAD", "OPTIONS", "TRACE"].includes(method);

    if (isMutating) {
      const token = await ensureCsrfToken();
      if (token) {
        headers["X-CSRFToken"] = token;
      }
    }

    let body = options.body;
    if (body && !(body instanceof FormData) && typeof body === "object") {
      if (!headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }
      body = JSON.stringify(body);
    }

    const response = await fetch(buildApiUrl(path), {
      method,
      headers,
      body,
      credentials: "include",
    });

    const contentType = response.headers.get("content-type") || "";
    let data = null;
    if (contentType.includes("application/json")) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = text ? { detail: text } : {};
    }

    if (data && data.csrfToken) {
      setCsrfToken(data.csrfToken);
    }

    if (!response.ok) {
      const error = new Error((data && data.detail) || `Request failed (${response.status})`);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  }

  async function downloadImage(url, title) {
    if (!url) return;
    const safeName = (title || "canopy-photo")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "canopy-photo";

    try {
      const response = await fetch(url, { mode: "cors" });
      if (!response.ok) throw new Error("Download fetch failed");
      const blob = await response.blob();
      const extMatch = (blob.type || "").match(/image\/(jpeg|png|webp|gif)/i);
      const ext = extMatch ? (extMatch[1].toLowerCase() === "jpeg" ? "jpg" : extMatch[1].toLowerCase()) : "jpg";
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${safeName}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
      window.open(url, "_blank", "noopener");
    }
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  window.CanopyAPI = {
    apiFetch,
    buildApiUrl,
    resolveMediaUrl,
    setCsrfToken,
    downloadImage,
    escapeHtml,
  };
})();
