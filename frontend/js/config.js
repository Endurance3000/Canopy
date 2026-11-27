// Runtime frontend configuration.
// Empty API_BASE_URL uses same-origin /api/* paths (forwarded via Vercel rewrites or local dev proxy).
// On Vercel, you can optionally overwrite this file at build time from CANOPY_API_URL.
window.CANOPY_CONFIG = Object.assign(
  {
    API_BASE_URL: "",
  },
  window.CANOPY_CONFIG || {}
);
