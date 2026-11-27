<div align="center">

# 🌲 Canopy

### An editorial-grade nature photography showcase platform.

<p align="center">
  Discover, share, and explore nature photography presented with the craft of a print magazine.
</p>

<p align="center">
  <a href="https://endurancecanopy.vercel.app/">
    <img src="https://img.shields.io/badge/Live%20Demo-endurancecanopy.vercel.app-283618?style=flat-square" alt="Live Demo" />
  </a>
  <a href="https://github.com/Endurance3000/Canopy">
    <img src="https://img.shields.io/github/stars/Endurance3000/Canopy?style=flat-square&color=c48b71" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/Endurance3000/Canopy/issues">
    <img src="https://img.shields.io/github/issues/Endurance3000/Canopy?style=flat-square&color=789461" alt="GitHub Issues" />
  </a>
  <img src="https://img.shields.io/badge/Python-3.12.8-607274?style=flat-square" alt="Python 3.12.8" />
  <img src="https://img.shields.io/badge/Django-6.1-8a6552?style=flat-square" alt="Django 6.1" />
</p>

<p align="center">
  <a href="#-overview"><strong>Overview</strong></a> ·
  <a href="#-key-features"><strong>Features</strong></a> ·
  <a href="#️-system-architecture"><strong>Architecture</strong></a> ·
  <a href="#️-technology-stack"><strong>Tech Stack</strong></a> ·
  <a href="#-project-structure"><strong>Project Structure</strong></a> ·
  <a href="#️-local-setup--installation"><strong>Local Setup</strong></a> ·
  <a href="#-environment-variables"><strong>Environment</strong></a> ·
  <a href="#-deployment"><strong>Deployment</strong></a>
</p>

</div>

---

## 🌟 Overview

**Canopy** is a nature photography platform built around a calm, forest-inspired editorial aesthetic. Photographers can upload high-resolution captures with automatic EXIF metadata extraction, browse curated trending views, filter by nature categories, and manage personal portfolios.

The project uses a separated frontend and backend architecture: a static Vanilla HTML, CSS, and JavaScript frontend hosted on **Vercel**, communicating via same-origin `/api/*` rewrites with a **Django** backend on **Render**, backed by **Neon PostgreSQL** and **Cloudinary** media storage.

- **Live Application:** [https://endurancecanopy.vercel.app/](https://endurancecanopy.vercel.app/)
- **Backend Service:** [https://canopy-e1i0.onrender.com](https://canopy-e1i0.onrender.com)
- **Repository:** [https://github.com/Endurance3000/Canopy](https://github.com/Endurance3000/Canopy)

---

## 🚀 Key Features

- **Editorial Design System:** Custom palette pairing warm cornsilk (`#FEFAE0`) with deep forest moss (`#283618`) and terracotta (`#BC6C25`) accents, styled with Bootstrap 5, Bootstrap Icons, and Cormorant Garamond / Lora / Space Mono typography.
- **Interactive Spotlight Carousel:** Horizontally scrollable hero carousel with pointer-drag support, navigation buttons, active-card scaling, and a live scroll progress indicator.
- **Masonry Discovery Grid & Lightbox:** Responsive multi-column masonry layout displaying view counts, like counts, and EXIF badges, paired with an adaptive lightbox modal for quick metadata inspection and image downloads.
- **Search, Category Filtering & Sorting:** Filter captures by nature category, search across photo titles, locations, and camera models, and sort by newest, most viewed, or most liked.
- **Explore Feed:** Dedicated trending captures view ordered by engagement and views, with quick-view modal and full detail links.
- **EXIF Metadata Engine & Multi-File Uploads:** Drag-and-drop multi-file uploader with live image previews, thumbnail switching, Pillow-based format/size validation (`JPEG`, `PNG`, `WEBP`), and automatic EXIF extraction (camera model, aperture, shutter speed, ISO, and focal length) with manual override support.
- **Session Auth, Profiles & Photographer Directory:** Django session-authenticated registration, login, and logout with CSRF protection, auto-created user profiles, editable profile details (avatar, bio, location, primary gear), Posts/Liked tabs, and a floating community photographer directory.
- **Customized Django Admin:** Forest-themed Django administration interface for managing categories and photo submissions.

---

## 🏗️ System Architecture

In production, the frontend is served as static assets from **Vercel**. API and media fallback requests use same-origin paths (`/api/*` and `/media/*`) defined in `frontend/vercel.json`, which Vercel proxies to **Render**. Routing API requests through Vercel keeps Django session and CSRF cookies first-party (`SameSite=Lax`) without relying on third-party cookies. Render also continues to serve the Django Admin interface and legacy Django-rendered routes.

```mermaid
flowchart LR
    User["User Browser"] -->|HTTPS Static Pages & Assets| Vercel["Vercel Frontend\n(endurancecanopy.vercel.app)"]
    User -->|Same-Origin /api/* & /media/*| Vercel
    Vercel -->|Rewrite Proxy| Render["Render Backend\nDjango 6.1 + Gunicorn + WhiteNoise\n(canopy-e1i0.onrender.com)"]
    Render -->|SQL over SSL| Neon["Neon PostgreSQL"]
    Render -->|Media Upload & Delivery| Cloudinary["Cloudinary"]
```

---

## 🛠️ Technology Stack

| Component | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+ Fetch API) | Standalone static UI, client-side rendering, and API integration |
| **UI Framework** | [Bootstrap 5](https://getbootstrap.com/) + Bootstrap Icons | Responsive grid, modals, dropdowns, and iconography |
| **Backend** | [Python 3.12.8](https://www.python.org/) + [Django 6.1](https://www.djangoproject.com/) | JSON API (`JsonResponse`), session auth, CSRF, EXIF extraction, and Django Admin |
| **WSGI & Static** | [Gunicorn](https://gunicorn.org/) + [WhiteNoise](https://whitenoise.readthedocs.io/) | Production WSGI server and compressed static file serving |
| **Database** | [PostgreSQL](https://www.postgresql.org/) on [Neon](https://neon.tech/) | Persistent storage for users, profiles, categories, photos, and likes |
| **Media & Imaging** | [Pillow](https://python-pillow.org/) + [Cloudinary](https://cloudinary.com/) | Image validation, EXIF extraction, and production cloud media storage |
| **Hosting** | [Vercel](https://vercel.com/) + [Render](https://render.com/) | Independent frontend and backend hosting |

---

## 📂 Project Structure

```text
Canopy/
├── frontend/                           # Standalone static frontend (Vercel Root Directory)
│   ├── index.html                      # Home gallery, hero carousel, search, filters, lightbox
│   ├── explore.html                    # Trending captures grid & quick-view lightbox
│   ├── photo.html                      # Dedicated photo detail & EXIF specs view
│   ├── profile.html                    # Photographer profile, analytics, tabs & edit modal
│   ├── upload.html                     # Multi-file drag-and-drop uploader & EXIF inputs
│   ├── login.html                      # User sign-in page
│   ├── signup.html                     # User registration page
│   ├── vercel.json                     # API/media proxy rewrites & clean URL routes
│   ├── .env.example                    # Optional frontend API base URL reference
│   ├── css/
│   │   └── style.css                   # Custom Canopy design system
│   └── js/
│       ├── config.js                   # Runtime API_BASE_URL configuration
│       ├── api.js                      # Fetch wrapper, CSRF handling, media URL & download helpers
│       ├── layout.js                   # Shared navbar, auth state & photographer directory
│       ├── carousel.js                 # Spotlight carousel drag, scroll & active-card logic
│       ├── index.js                    # Home gallery, search, filter, sort & like interactions
│       ├── explore.js                  # Explore feed & lightbox modal
│       ├── photo.js                    # Photo detail loading & like toggle
│       ├── profile.js                  # Profile rendering & edit-profile submission
│       ├── upload.js                   # File preview, thumbnail strip & FormData upload
│       └── auth.js                     # Login & signup form submission and error rendering
│
├── backend/                            # Django backend (Render Root Directory)
│   ├── manage.py                       # Django management CLI
│   ├── requirements.txt                # Pinned Python dependencies
│   ├── .python-version                 # Production Python version (3.12.8)
│   ├── .env.example                    # Backend environment variable template
│   ├── Canopy/
│   │   ├── settings.py                 # Environment-driven Django, DB, CORS/CSRF & storage settings
│   │   ├── urls.py                     # Root URL routing (admin, app routes, local media)
│   │   ├── wsgi.py                     # WSGI entry point for Gunicorn
│   │   └── asgi.py                     # ASGI entry point
│   ├── App/
│   │   ├── models.py                   # Category, Photo, and Profile models + signup signal
│   │   ├── api_views.py                # JSON API endpoints for the standalone frontend
│   │   ├── views.py                    # EXIF extraction helper & preserved Django views
│   │   ├── urls.py                     # API (/api/*) and Django route mappings
│   │   ├── admin.py                    # Django Admin registration
│   │   ├── context_processors.py       # Categories and registered users context processor
│   │   ├── tests.py                    # Backend API, validation, and security tests
│   │   ├── migrations/                 # Database migrations (0001–0005)
│   │   ├── static/css/admin.css        # Custom Django Admin stylesheet
│   │   └── templates/                  # Preserved Django templates
│   ├── templates/admin/
│   │   └── base_site.html              # Custom Django Admin header template
│   └── scripts/
│       └── migrate_media_to_cloudinary.py  # Idempotent local-to-Cloudinary media migration script
│
├── dev_frontend.py                     # Local frontend server with same-origin /api/* & /media/* proxy
└── .gitignore
```

---

## ⚙️ Local Setup & Installation

### Prerequisites

- **Python 3.12.8** (matches `backend/.python-version` and Django 6.1's `>=3.12` requirement)
- **PostgreSQL** running locally
- **Git**

### 1. Clone the Repository

```powershell
git clone https://github.com/Endurance3000/Canopy.git
cd Canopy
```

### 2. Create and Activate a Virtual Environment

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

### 3. Install Backend Dependencies

```powershell
pip install -r backend\requirements.txt
```

### 4. Configure Environment Variables

Copy the example environment file and fill in your local PostgreSQL details:

```powershell
Copy-Item backend\.env.example backend\.env
```

In `backend\.env`, keep `DEBUG=True` and `USE_CLOUDINARY=False` for local development. Ensure your local PostgreSQL database (e.g., `Canopy2`) exists, then either update `DATABASE_URL` with your local credentials or comment out `DATABASE_URL` and set `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT`.

### 5. Apply Migrations & Create a Superuser

```powershell
python backend\manage.py migrate
python backend\manage.py createsuperuser
```

### 6. Run Backend and Frontend Locally

Open **two PowerShell terminals** in the `Canopy` root directory (with `venv` activated in the backend terminal):

**Terminal 1 — Django Backend:**
```powershell
python backend\manage.py runserver 127.0.0.1:8000
```

**Terminal 2 — Frontend Dev Proxy (`dev_frontend.py`):**
```powershell
python dev_frontend.py
```

> **Why `dev_frontend.py` instead of `python -m http.server`?**  
> `frontend/js/config.js` leaves `API_BASE_URL` empty (`""`) so all API calls use same-origin `/api/*` paths, matching `frontend/vercel.json` in production. `dev_frontend.py` serves `frontend/` at `http://127.0.0.1:5500`, handles clean page routes (`/explore`, `/upload`, `/login`, `/signup`, `/photo/<id>`, `/profile/<username>`), and proxies `/api/*` and `/media/*` same-origin to `http://127.0.0.1:8000` so session cookies and CSRF work without third-party cookie issues.

Open [`http://127.0.0.1:5500`](http://127.0.0.1:5500) for the frontend, or [`http://127.0.0.1:8000/admin/`](http://127.0.0.1:8000/admin/) for Django Admin.

### 7. Run Backend Tests

```powershell
python backend\manage.py test App --verbosity=2
```

---

## 🔐 Environment Variables

### Backend (`backend/.env` / Render)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `SECRET_KEY` | Yes (when `DEBUG=False`) | Dev fallback when `DEBUG=True` | Django cryptographic signing key |
| `DEBUG` | No | `False` | Enables debug mode (`True` locally, `False` in production) |
| `ALLOWED_HOSTS` | Yes (in production) | `127.0.0.1,localhost` when `DEBUG=True` | Comma-separated allowed hostnames (include both Render and Vercel hostnames because `USE_X_FORWARDED_HOST=True`) |
| `RENDER_EXTERNAL_HOSTNAME` | Auto-set by Render | — | Automatically appended to `ALLOWED_HOSTS` and `CSRF_TRUSTED_ORIGINS` |
| `DATABASE_URL` | Recommended | — | Full PostgreSQL connection string (used for Neon in production) |
| `DB_SSL_REQUIRE` | No | `True` for remote DB when `DEBUG=False` | Enforces SSL on PostgreSQL connections |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | If `DATABASE_URL` is unset | `Canopy2`, `postgres`, `""`, `localhost`, `5432` | Individual PostgreSQL connection parameters |
| `CORS_ALLOWED_ORIGINS` | Optional with Vercel proxy | Local dev origins when `DEBUG=True` | Comma-separated allowed CORS origins |
| `CSRF_TRUSTED_ORIGINS` | Yes (in production) | Local dev origins when `DEBUG=True` | Comma-separated trusted origins with `https://` scheme (include Vercel and Render URLs) |
| `SESSION_COOKIE_SECURE` | No | `not DEBUG` | Marks session cookie `Secure` (`False` locally, `True` in production) |
| `CSRF_COOKIE_SECURE` | No | `not DEBUG` | Marks CSRF cookie `Secure` (`False` locally, `True` in production) |
| `SESSION_COOKIE_SAMESITE` | No | `Lax` | `SameSite` policy for session cookies |
| `CSRF_COOKIE_SAMESITE` | No | `Lax` | `SameSite` policy for CSRF cookies |
| `USE_CLOUDINARY` | No | `False` | Uses local `backend/images/` when `False`; Cloudinary when `True` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | If `USE_CLOUDINARY=True` | `""` | Cloudinary credentials (alternatively provide `CLOUDINARY_URL`) |
| `CLOUDINARY_URL` | Alternative to 3 keys above | — | Combined Cloudinary configuration URL |
| `MAX_UPLOAD_IMAGE_SIZE_MB` | No | `10` | Maximum uploaded image file size in MB |
| `ALLOWED_IMAGE_FORMATS` | No | `JPEG,PNG,WEBP` | Comma-separated Pillow image formats accepted on upload |

### Frontend & Local Proxy

- `BACKEND_URL` *(optional, `dev_frontend.py`)* — target Django URL for local proxy (defaults to `http://127.0.0.1:8000`).
- `FRONTEND_PORT` *(optional, `dev_frontend.py`)* — local frontend port (defaults to `5500`).
- `CANOPY_API_URL` *(optional, `frontend/.env.example`)* — only needed if bypassing `vercel.json` same-origin rewrites by generating `js/config.js` at build time.

---

## ☁️ Deployment

| Component | Platform | Configuration |
| :--- | :--- | :--- |
| **Frontend** | Vercel | Root Directory: `frontend` · Framework Preset: `Other` · Output Directory: `.` · Uses `frontend/vercel.json` to rewrite `/api/*` and `/media/*` to Render |
| **Backend** | Render | Root Directory: `backend` · Python `3.12.8` (`.python-version`) |
| **Database** | Neon | PostgreSQL connected via `DATABASE_URL` with SSL |
| **Media Storage** | Cloudinary | Enabled via `USE_CLOUDINARY=True` |

### Render Commands

- **Build Command:**
  ```bash
  pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate
  ```
- **Start Command:**
  ```bash
  gunicorn Canopy.wsgi:application --bind 0.0.0.0:$PORT
  ```

---

## 🤝 Contributing

Contributions are welcome — whether you are refining the UI, extending the EXIF engine, or fixing bugs.

1. **Fork** this repository.
2. **Create a feature branch:**
   ```powershell
   git checkout -b feature/your-feature-name
   ```
3. **Commit your changes:**
   ```powershell
   git commit -m "Describe your change"
   ```
4. **Push to your branch:**
   ```powershell
   git push origin feature/your-feature-name
   ```
5. **Open a Pull Request** describing your changes.

---

## 🐛 Issue Reporting & Support

If you encounter a bug or have a feature suggestion, please open an issue on the [GitHub Issues](https://github.com/Endurance3000/Canopy/issues) tracker including steps to reproduce, expected vs. observed behavior, and browser or environment details.

---

<div align="center">
  <sub>Made for the quiet moments spent looking closer at the natural world.</sub><br>
  <strong>Canopy — Nature photography, presented with care.</strong>
</div>
