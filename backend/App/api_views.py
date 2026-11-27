"""JSON API views for Canopy standalone frontend using Django's built-in JsonResponse."""

import json

from django.conf import settings
from django.contrib.auth import login, logout
from django.contrib.auth.forms import AuthenticationForm, UserCreationForm
from django.contrib.auth.models import User
from django.db import connection
from django.db.models import Count, Q
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_http_methods, require_POST
from PIL import Image, UnidentifiedImageError

from .models import Category, Photo
from .views import extract_exif_data


def _parse_body(request):
    """Parse JSON request body when Content-Type is JSON, otherwise return request.POST."""
    content_type = request.content_type or ''
    if 'application/json' in content_type:
        if not request.body:
            return {}
        try:
            data = json.loads(request.body.decode('utf-8'))
            return data if isinstance(data, dict) else {}
        except (ValueError, UnicodeDecodeError):
            return None
    return request.POST


def _format_full_date(dt):
    if not dt:
        return ''
    return f"{dt.strftime('%B')} {dt.day}, {dt.year}"


def _format_month_year(dt):
    if not dt:
        return ''
    return dt.strftime('%B %Y')


def _safe_file_url(file_field):
    if not file_field:
        return ''
    try:
        return file_field.url
    except ValueError:
        return ''


def _user_summary(user):
    if not user or not user.is_authenticated:
        return {
            'is_authenticated': False,
            'username': None,
            'avatar_url': '',
        }
    profile = getattr(user, 'profile', None)
    return {
        'is_authenticated': True,
        'username': user.username,
        'avatar_url': _safe_file_url(profile.avatar) if profile else '',
    }


def _serialize_photo(photo, liked_photo_ids=None, request_user=None):
    likes_count = getattr(photo, 'like_count', None)
    if likes_count is None:
        likes_count = photo.likes.count()

    if liked_photo_ids is not None:
        is_liked = photo.id in liked_photo_ids
    elif request_user is not None and request_user.is_authenticated:
        is_liked = photo.likes.filter(id=request_user.id).exists()
    else:
        is_liked = False

    return {
        'id': photo.id,
        'title': photo.title,
        'description': photo.description or '',
        'image_url': _safe_file_url(photo.image),
        'category': (
            {'id': photo.category.id, 'name': photo.category.name}
            if photo.category
            else None
        ),
        'username': photo.user.username,
        'camera_model': photo.camera_model or '',
        'aperture': photo.aperture or '',
        'shutter_speed': photo.shutter_speed or '',
        'iso': photo.iso,
        'focal_length': photo.focal_length or '',
        'location': photo.location or '',
        'views': photo.views,
        'likes_count': likes_count,
        'is_liked': is_liked,
        'is_featured': photo.is_featured,
        'uploaded_at': photo.uploaded_at.isoformat() if photo.uploaded_at else '',
        'uploaded_date': _format_full_date(photo.uploaded_at),
    }


def _liked_ids_for_user(user):
    if not user or not user.is_authenticated:
        return set()
    return set(user.liked_photos.values_list('id', flat=True))


def _validate_uploaded_image(uploaded_file, field_label='image'):
    """Validate file size, image format, and Pillow integrity before saving."""
    max_mb = getattr(settings, 'MAX_UPLOAD_IMAGE_SIZE_MB', 10)
    max_bytes = getattr(settings, 'MAX_UPLOAD_IMAGE_BYTES', max_mb * 1024 * 1024)
    allowed_formats = set(getattr(settings, 'ALLOWED_IMAGE_FORMATS', ('JPEG', 'PNG', 'WEBP')))

    if uploaded_file.size is not None and uploaded_file.size > max_bytes:
        return f'"{uploaded_file.name}" exceeds the maximum allowed size of {max_mb} MB.'

    try:
        if hasattr(uploaded_file, 'seek'):
            uploaded_file.seek(0)
        with Image.open(uploaded_file) as img:
            img_format = (img.format or '').upper()
            if img_format not in allowed_formats:
                allowed_list = ', '.join(sorted(allowed_formats))
                return f'"{uploaded_file.name}" has unsupported format "{img_format or "unknown"}". Allowed formats: {allowed_list}.'
            img.verify()
    except (UnidentifiedImageError, OSError, ValueError):
        return f'"{uploaded_file.name}" is not a valid image file.'
    finally:
        if hasattr(uploaded_file, 'seek'):
            uploaded_file.seek(0)

    return None


@require_GET
def api_health(request):
    """Verify application and PostgreSQL database connectivity."""
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            cursor.fetchone()
        return JsonResponse({'status': 'ok', 'database': 'connected'})
    except Exception as exc:
        payload = {'status': 'error', 'database': 'disconnected'}
        if settings.DEBUG:
            payload['detail'] = str(exc)
        return JsonResponse(payload, status=500)


@require_GET
@ensure_csrf_cookie
def api_csrf(request):
    """Ensure CSRF cookie is set and return token for cross-origin or SPA requests."""
    return JsonResponse({'csrfToken': get_token(request)})


@require_GET
@ensure_csrf_cookie
def api_bootstrap(request):
    """Return global navbar/layout data: auth user, categories, photographers directory, and CSRF token."""
    categories = [
        {'id': cat.id, 'name': cat.name}
        for cat in Category.objects.all().order_by('id')
    ]
    registered_users = []
    for photographer in User.objects.all().select_related('profile').order_by('username'):
        profile = getattr(photographer, 'profile', None)
        registered_users.append({
            'username': photographer.username,
            'avatar_url': _safe_file_url(profile.avatar) if profile else '',
        })

    return JsonResponse({
        'csrfToken': get_token(request),
        'user': _user_summary(request.user),
        'categories': categories,
        'registered_users': registered_users,
    })


@require_GET
def api_photos(request):
    """List photos with optional category filter, search query, sort order, and community stats."""
    category_id = request.GET.get('category', '').strip()
    search_query = request.GET.get('q', '').strip()
    sort_by = request.GET.get('sort', 'recent').strip()

    photos = Photo.objects.select_related('user', 'category').annotate(like_count=Count('likes'))

    if category_id:
        if category_id.isdigit():
            photos = photos.filter(category_id=int(category_id))
        else:
            photos = photos.none()

    if search_query:
        photos = photos.filter(
            Q(title__icontains=search_query)
            | Q(location__icontains=search_query)
            | Q(camera_model__icontains=search_query)
        )

    sort_order = {
        'views': ['-views', '-uploaded_at'],
        'likes': ['-like_count', '-uploaded_at'],
        'recent': ['-uploaded_at'],
    }
    if sort_by not in sort_order:
        sort_by = 'recent'
    photos = photos.order_by(*sort_order[sort_by])

    liked_ids = _liked_ids_for_user(request.user)
    categories = [{'id': cat.id, 'name': cat.name} for cat in Category.objects.all().order_by('id')]

    total_photos_count = Photo.objects.count()
    photographers_count = User.objects.filter(photos__isnull=False).distinct().count()

    return JsonResponse({
        'photos': [_serialize_photo(photo, liked_photo_ids=liked_ids) for photo in photos],
        'categories': categories,
        'selected_category': category_id or None,
        'sort_by': sort_by,
        'total_photos_count': total_photos_count,
        'photographers_count': photographers_count,
        'categories_count': len(categories),
    })


@require_GET
def api_explore(request):
    """Return trending and recent photos for the Explore page."""
    liked_ids = _liked_ids_for_user(request.user)

    trending_photos = (
        Photo.objects.select_related('user', 'category')
        .annotate(like_count=Count('likes'))
        .order_by('-like_count', '-views')[:12]
    )
    recent_photos = (
        Photo.objects.select_related('user', 'category')
        .annotate(like_count=Count('likes'))
        .order_by('-uploaded_at')[:8]
    )

    return JsonResponse({
        'trending_photos': [_serialize_photo(p, liked_photo_ids=liked_ids) for p in trending_photos],
        'recent_photos': [_serialize_photo(p, liked_photo_ids=liked_ids) for p in recent_photos],
    })


@require_GET
def api_photo_detail(request, pk):
    """Increment photo view counter and return full photo metadata."""
    photo = get_object_or_404(Photo.objects.select_related('user', 'category'), pk=pk)
    photo.views += 1
    photo.save(update_fields=['views'])

    return JsonResponse({
        'photo': _serialize_photo(photo, request_user=request.user),
    })


@require_POST
def api_like_photo(request, pk):
    """Toggle like state for an authenticated user without HTML redirects."""
    if not request.user.is_authenticated:
        return JsonResponse({'detail': 'Authentication required.'}, status=401)

    photo = get_object_or_404(Photo, pk=pk)
    if photo.likes.filter(id=request.user.id).exists():
        photo.likes.remove(request.user)
        is_liked = False
    else:
        photo.likes.add(request.user)
        is_liked = True

    return JsonResponse({
        'liked': is_liked,
        'likes_count': photo.likes.count(),
    })


@require_POST
def api_upload(request):
    """Upload one or more photos with automatic Pillow EXIF extraction fallback."""
    if not request.user.is_authenticated:
        return JsonResponse({'detail': 'Authentication required.'}, status=401)

    uploaded_files = request.FILES.getlist('file')
    if not uploaded_files:
        return JsonResponse({'detail': 'Please select at least one photo file.'}, status=400)

    for uploaded_file in uploaded_files:
        validation_error = _validate_uploaded_image(uploaded_file, field_label='file')
        if validation_error:
            return JsonResponse(
                {'detail': validation_error, 'errors': {'file': [validation_error]}},
                status=400,
            )

    photo_title = request.POST.get('title') or 'Untitled Shot'
    description = request.POST.get('description', '')
    category_id = request.POST.get('category', '').strip()
    location = request.POST.get('location', '')

    category_obj = None
    if category_id and category_id.isdigit():
        category_obj = Category.objects.filter(id=int(category_id)).first()

    created_photos = []
    for uploaded_file in uploaded_files:
        exif_info = extract_exif_data(uploaded_file)
        if hasattr(uploaded_file, 'seek'):
            uploaded_file.seek(0)

        camera_model = request.POST.get('camera_model') or exif_info['camera_model']
        aperture = request.POST.get('aperture') or exif_info['aperture']
        shutter_speed = request.POST.get('shutter_speed') or exif_info['shutter_speed']
        focal_length = request.POST.get('focal_length') or exif_info['focal_length']

        iso_input = request.POST.get('iso', '').strip()
        iso = int(iso_input) if iso_input.isdigit() else exif_info['iso']

        photo = Photo.objects.create(
            user=request.user,
            image=uploaded_file,
            title=photo_title,
            description=description,
            category=category_obj,
            location=location,
            camera_model=camera_model,
            aperture=aperture,
            shutter_speed=shutter_speed,
            iso=iso,
            focal_length=focal_length,
        )
        created_photos.append(_serialize_photo(photo, request_user=request.user))

    return JsonResponse(
        {
            'detail': f'Uploaded {len(created_photos)} photo(s) successfully.',
            'photos': created_photos,
        },
        status=201,
    )


@require_http_methods(['GET', 'POST'])
def api_profile(request, username):
    """Retrieve a photographer's profile/photos or update own profile details."""
    profile_user = get_object_or_404(User.objects.select_related('profile'), username=username)

    if request.method == 'POST':
        if not request.user.is_authenticated:
            return JsonResponse({'detail': 'Authentication required.'}, status=401)
        if request.user != profile_user:
            return JsonResponse({'detail': 'You can only edit your own profile.'}, status=403)

        profile = profile_user.profile
        avatar = request.FILES.get('avatar')
        if avatar:
            validation_error = _validate_uploaded_image(avatar, field_label='avatar')
            if validation_error:
                return JsonResponse(
                    {'detail': validation_error, 'errors': {'avatar': [validation_error]}},
                    status=400,
                )
        profile.bio = request.POST.get('bio', '')
        profile.location = request.POST.get('location', '')
        profile.primary_gear = request.POST.get('primary_gear', '')
        if avatar:
            profile.avatar = avatar
        profile.save()

    user_photos = (
        Photo.objects.filter(user=profile_user)
        .select_related('user', 'category')
        .annotate(like_count=Count('likes'))
        .order_by('-uploaded_at')
    )
    liked_photos = (
        profile_user.liked_photos.all()
        .select_related('user', 'category')
        .annotate(like_count=Count('likes'))
        .order_by('-uploaded_at')
    )
    total_likes_received = sum(photo.like_count for photo in user_photos)
    viewer_liked_ids = _liked_ids_for_user(request.user)
    profile = profile_user.profile

    return JsonResponse({
        'profile_user': {
            'username': profile_user.username,
            'date_joined': _format_month_year(profile_user.date_joined),
        },
        'profile': {
            'avatar_url': _safe_file_url(profile.avatar),
            'bio': profile.bio or '',
            'location': profile.location or '',
            'primary_gear': profile.primary_gear or '',
        },
        'is_owner': request.user.is_authenticated and request.user == profile_user,
        'uploads_count': user_photos.count(),
        'total_likes_received': total_likes_received,
        'user_photos': [_serialize_photo(p, liked_photo_ids=viewer_liked_ids) for p in user_photos],
        'liked_photos': [_serialize_photo(p, liked_photo_ids=viewer_liked_ids) for p in liked_photos],
    })


@require_POST
def api_signup(request):
    """Register a new user account using Django's UserCreationForm and start a session."""
    data = _parse_body(request)
    if data is None:
        return JsonResponse({'detail': 'Invalid JSON payload.'}, status=400)

    form = UserCreationForm(data)
    if form.is_valid():
        user = form.save(commit=False)
        email = (data.get('email') or '').strip()
        if email:
            user.email = email
        user.save()
        login(request, user)
        return JsonResponse({'user': _user_summary(user)}, status=201)

    return JsonResponse({'errors': form.errors.get_json_data()}, status=400)


@require_POST
def api_login(request):
    """Authenticate an existing user via Django's AuthenticationForm and start a session."""
    data = _parse_body(request)
    if data is None:
        return JsonResponse({'detail': 'Invalid JSON payload.'}, status=400)

    form = AuthenticationForm(request, data=data)
    if form.is_valid():
        user = form.get_user()
        login(request, user)
        return JsonResponse({'user': _user_summary(user)})

    return JsonResponse({'errors': form.errors.get_json_data()}, status=400)


@require_POST
def api_logout(request):
    """Log out the current authenticated session."""
    logout(request)
    return JsonResponse({'detail': 'Logged out successfully.'})
