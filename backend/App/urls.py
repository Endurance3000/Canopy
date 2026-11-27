from django.urls import path
from django.conf import settings
from django.conf.urls.static import static
from . import api_views, views

urlpatterns = [
    # Existing Django template routes (preserved)
    path('', views.testfun, name='home'),
    path('signup/', views.signup_view, name='signup'),
    path('login/', views.login_view, name='login'),
    path('logout/', views.logout_view, name='logout'),
    path('upload/', views.upload, name='upload'),
    path('photo/<int:pk>/', views.photo_detail, name='photo_detail'),
    path('photo/<int:pk>/like/', views.like_photo, name='like_photo'),
    path('profile/<str:username>/', views.profile_view, name='profile'),
    path('explore/', views.explore, name='explore'),

    # JSON API routes for the standalone frontend
    path('api/health/', api_views.api_health, name='api_health'),
    path('api/auth/csrf/', api_views.api_csrf, name='api_csrf'),
    path('api/bootstrap/', api_views.api_bootstrap, name='api_bootstrap'),
    path('api/auth/signup/', api_views.api_signup, name='api_signup'),
    path('api/auth/login/', api_views.api_login, name='api_login'),
    path('api/auth/logout/', api_views.api_logout, name='api_logout'),
    path('api/photos/', api_views.api_photos, name='api_photos'),
    path('api/photos/upload/', api_views.api_upload, name='api_upload'),
    path('api/photos/<int:pk>/', api_views.api_photo_detail, name='api_photo_detail'),
    path('api/photos/<int:pk>/like/', api_views.api_like_photo, name='api_like_photo'),
    path('api/explore/', api_views.api_explore, name='api_explore'),
    path('api/profiles/<str:username>/', api_views.api_profile, name='api_profile'),
]

if settings.DEBUG and not getattr(settings, 'USE_CLOUDINARY', False):
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
