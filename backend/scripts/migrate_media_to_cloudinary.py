"""
Safely migrate existing Canopy local media files to Cloudinary and update
corresponding ImageField paths in the target Neon PostgreSQL database.

Dry-run by default. Pass --execute to perform uploads and database updates.
"""

import argparse
import os
from pathlib import Path, PurePosixPath
import sys


BACKEND_DIR = Path(__file__).resolve().parent.parent


def _setup_django():
    if str(BACKEND_DIR) not in sys.path:
        sys.path.insert(0, str(BACKEND_DIR))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "Canopy.settings")
    import django
    django.setup()


def _validate_environment():
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError(
            "DATABASE_URL environment variable is required. "
            "Refusing to fall back to local database settings."
        )

    from django.conf import settings
    from django.db import connection

    db_cfg = settings.DATABASES["default"]
    db_name = str(db_cfg.get("NAME") or "").strip()
    db_host = str(db_cfg.get("HOST") or "").strip().lower()

    if db_name != "canopy" or db_name.lower() == "canopy2":
        raise RuntimeError(
            f"Refusing to run: target database NAME is {db_name!r}, expected 'canopy'."
        )

    if not db_host or db_host in ("localhost", "127.0.0.1", "::1", "0.0.0.0"):
        raise RuntimeError(
            f"Refusing to run against local/unspecified host ({db_host!r})."
        )

    with connection.cursor() as cursor:
        cursor.execute("SELECT current_database()")
        live_db = cursor.fetchone()[0]
    if live_db != "canopy":
        raise RuntimeError(
            f"Refusing to run: connected PostgreSQL database is {live_db!r}, expected 'canopy'."
        )

    if not getattr(settings, "USE_CLOUDINARY", False):
        raise RuntimeError(
            "USE_CLOUDINARY must be True before running this migration script."
        )

    cs = getattr(settings, "CLOUDINARY_STORAGE", {})
    has_creds = bool(
        os.environ.get("CLOUDINARY_URL", "").strip()
        or (cs.get("CLOUD_NAME") and cs.get("API_KEY") and cs.get("API_SECRET"))
    )
    if not has_creds:
        raise RuntimeError(
            "Cloudinary credentials are missing. Set CLOUDINARY_URL or "
            "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
        )

    return settings, db_host, live_db


def _configure_cloudinary(settings):
    import cloudinary

    if os.environ.get("CLOUDINARY_URL", "").strip():
        cloudinary.config(secure=True)
        return

    cs = settings.CLOUDINARY_STORAGE
    cloudinary.config(
        cloud_name=cs["CLOUD_NAME"],
        api_key=cs["API_KEY"],
        api_secret=cs["API_SECRET"],
        secure=True,
    )


def _target_folder_and_public_id(stored_name):
    rel = PurePosixPath(stored_name.replace("\\", "/"))
    parent = rel.parent.as_posix()
    folder = f"media/{parent}" if parent and parent != "." else "media"
    return folder, rel.stem


def _process_record(obj, label, field_name, media_root, execute, counts):
    import cloudinary.uploader

    field = getattr(obj, field_name)
    stored_name = field.name if field else ""

    if not stored_name:
        counts["skipped"] += 1
        print(f"[SKIP] {label}: empty {field_name}")
        return

    if stored_name.startswith("media/"):
        counts["skipped"] += 1
        print(f"[SKIP] {label}: already migrated ({stored_name})")
        return

    local_path = media_root / stored_name
    if not local_path.is_file():
        counts["failed"] += 1
        print(f"[FAIL] {label}: local file not found at {local_path}")
        return

    folder, public_id = _target_folder_and_public_id(stored_name)
    expected_full_id = f"{folder}/{public_id}"

    if not execute:
        counts["would_upload"] += 1
        print(f"[DRY-RUN] {label}: {stored_name} -> {expected_full_id}")
        return

    try:
        result = cloudinary.uploader.upload(
            str(local_path),
            folder=folder,
            public_id=public_id,
            unique_filename=False,
            overwrite=True,
            resource_type="image",
            tags=["media"],
        )
        returned_public_id = result["public_id"]
        setattr(obj, field_name, returned_public_id)
        obj.save(update_fields=[field_name])
        counts["uploaded"] += 1
        print(f"[OK] {label}: {stored_name} -> {returned_public_id}")
    except Exception as exc:
        counts["failed"] += 1
        print(f"[FAIL] {label}: {stored_name} ({exc})")


def main():
    parser = argparse.ArgumentParser(
        description="Migrate local Canopy media files to Cloudinary for Neon DB."
    )
    parser.add_argument(
        "--execute",
        action="store_true",
        help="Perform actual Cloudinary uploads and database updates (default is dry-run).",
    )
    args = parser.parse_args()

    _setup_django()
    settings, db_host, live_db = _validate_environment()
    _configure_cloudinary(settings)

    from App.models import Photo, Profile

    media_root = Path(settings.MEDIA_ROOT)
    mode = "EXECUTE" if args.execute else "DRY-RUN"
    print(f"=== Canopy Cloudinary Media Migration ({mode}) ===")
    print(f"Target DB: {live_db} @ {db_host}")
    print(f"Local MEDIA_ROOT: {media_root}")

    counts = {"uploaded": 0, "would_upload": 0, "skipped": 0, "failed": 0}

    for photo in Photo.objects.order_by("id"):
        _process_record(
            photo,
            f"Photo#{photo.id} ({photo.title})",
            "image",
            media_root,
            args.execute,
            counts,
        )

    for profile in Profile.objects.select_related("user").order_by("id"):
        _process_record(
            profile,
            f"Profile#{profile.id} ({profile.user.username})",
            "avatar",
            media_root,
            args.execute,
            counts,
        )

    print("\n=== Migration Summary ===")
    if args.execute:
        print(f"Uploaded & updated: {counts['uploaded']}")
    else:
        print(f"Would upload:       {counts['would_upload']}")
    print(f"Skipped:            {counts['skipped']}")
    print(f"Failed:             {counts['failed']}")

    if counts["failed"] > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
