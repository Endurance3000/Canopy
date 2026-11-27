import io
import json
import tempfile
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from PIL import Image

from .models import Category, Photo, Profile


def _make_test_image(name='sample.jpg', color=(40, 100, 60), fmt='JPEG', content_type='image/jpeg'):
    buf = io.BytesIO()
    img = Image.new('RGB', (40, 40), color=color)
    img.save(buf, format=fmt)
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type=content_type)


class CanopyAPITests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.user = User.objects.create_user(username='alice', password='StrongPassword123!')
        self.other_user = User.objects.create_user(username='bob', password='StrongPassword123!')
        self.cat_forest = Category.objects.create(name='Forests')
        self.cat_alpine = Category.objects.create(name='Mountains')

        self.temp_media = tempfile.TemporaryDirectory()
        self.override = override_settings(MEDIA_ROOT=self.temp_media.name)
        self.override.enable()

        self.photo1 = Photo.objects.create(
            user=self.user,
            title='Pine Mist',
            description='Morning fog in pines',
            category=self.cat_forest,
            image=_make_test_image('pine.jpg'),
            camera_model='Sony A7IV',
            aperture='f/2.8',
            location='Pokhara',
            views=10,
        )
        self.photo2 = Photo.objects.create(
            user=self.other_user,
            title='Alpine Ridge',
            description='Snow peak',
            category=self.cat_alpine,
            image=_make_test_image('ridge.jpg'),
            camera_model='Canon R5',
            aperture='f/4.0',
            location='Annapurna',
            views=50,
        )
        self.photo2.likes.add(self.user)

    def tearDown(self):
        self.override.disable()
        self.temp_media.cleanup()

    def _get_csrf(self):
        res = self.client.get('/api/auth/csrf/')
        self.assertEqual(res.status_code, 200)
        return res.json()['csrfToken']

    def test_health_and_bootstrap(self):
        health = self.client.get('/api/health/')
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()['status'], 'ok')

        boot = self.client.get('/api/bootstrap/')
        self.assertEqual(boot.status_code, 200)
        payload = boot.json()
        self.assertFalse(payload['user']['is_authenticated'])
        self.assertEqual(len(payload['categories']), 2)
        self.assertEqual([u['username'] for u in payload['registered_users']], ['alice', 'bob'])

    def test_photos_filter_search_and_sort(self):
        res_all = self.client.get('/api/photos/')
        self.assertEqual(res_all.status_code, 200)
        data = res_all.json()
        self.assertEqual(data['total_photos_count'], 2)
        self.assertEqual(data['photographers_count'], 2)
        self.assertEqual(data['categories_count'], 2)

        res_cat = self.client.get(f'/api/photos/?category={self.cat_forest.id}')
        self.assertEqual(len(res_cat.json()['photos']), 1)
        self.assertEqual(res_cat.json()['photos'][0]['title'], 'Pine Mist')

        res_search = self.client.get('/api/photos/?q=Canon')
        self.assertEqual(len(res_search.json()['photos']), 1)
        self.assertEqual(res_search.json()['photos'][0]['title'], 'Alpine Ridge')

        res_views = self.client.get('/api/photos/?sort=views')
        self.assertEqual(res_views.json()['photos'][0]['title'], 'Alpine Ridge')

        res_likes = self.client.get('/api/photos/?sort=likes')
        self.assertEqual(res_likes.json()['photos'][0]['title'], 'Alpine Ridge')

    def test_explore_and_photo_detail_increments_views(self):
        explore = self.client.get('/api/explore/')
        self.assertEqual(explore.status_code, 200)
        self.assertEqual(len(explore.json()['trending_photos']), 2)

        detail = self.client.get(f'/api/photos/{self.photo1.id}/')
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()['photo']['views'], 11)
        self.photo1.refresh_from_db()
        self.assertEqual(self.photo1.views, 11)

    def test_auth_signup_login_logout_and_csrf(self):
        csrf = self._get_csrf()
        signup_res = self.client.post(
            '/api/auth/signup/',
            data=json.dumps({
                'username': 'charlie',
                'email': 'charlie@example.com',
                'password1': 'CanopyTestPass99!',
                'password2': 'CanopyTestPass99!',
            }),
            content_type='application/json',
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(signup_res.status_code, 201)
        self.assertTrue(User.objects.filter(username='charlie').exists())
        self.assertTrue(Profile.objects.filter(user__username='charlie').exists())

        csrf = self._get_csrf()
        logout_res = self.client.post('/api/auth/logout/', HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(logout_res.status_code, 200)

        bad_login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({'username': 'alice', 'password': 'wrong'}),
            content_type='application/json',
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(bad_login.status_code, 400)

        good_login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({'username': 'alice', 'password': 'StrongPassword123!'}),
            content_type='application/json',
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(good_login.status_code, 200)
        self.assertTrue(good_login.json()['user']['is_authenticated'])

    def test_like_toggle_and_auth_guard(self):
        csrf = self._get_csrf()
        unauth = self.client.post(f'/api/photos/{self.photo1.id}/like/', HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(unauth.status_code, 401)

        self.client.force_login(self.user)
        csrf = self._get_csrf()
        like_res = self.client.post(f'/api/photos/{self.photo1.id}/like/', HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(like_res.status_code, 200)
        self.assertTrue(like_res.json()['liked'])
        self.assertEqual(like_res.json()['likes_count'], 1)

        unlike_res = self.client.post(f'/api/photos/{self.photo1.id}/like/', HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(unlike_res.status_code, 200)
        self.assertFalse(unlike_res.json()['liked'])
        self.assertEqual(unlike_res.json()['likes_count'], 0)

    def test_multi_file_upload(self):
        csrf = self._get_csrf()
        unauth = self.client.post('/api/photos/upload/', HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(unauth.status_code, 401)

        self.client.force_login(self.user)
        csrf = self._get_csrf()
        upload_res = self.client.post(
            '/api/photos/upload/',
            data={
                'title': 'Twin Peaks',
                'category': str(self.cat_alpine.id),
                'location': 'Mustang',
                'camera_model': 'Nikon Z8',
                'aperture': 'f/5.6',
                'shutter_speed': '1/500s',
                'iso': '200',
                'focal_length': '35mm',
                'file': [_make_test_image('one.jpg'), _make_test_image('two.jpg')],
            },
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(upload_res.status_code, 201)
        self.assertEqual(len(upload_res.json()['photos']), 2)
        self.assertEqual(Photo.objects.filter(title='Twin Peaks').count(), 2)

    def test_profile_get_and_owner_update(self):
        res_get = self.client.get('/api/profiles/alice/')
        self.assertEqual(res_get.status_code, 200)
        self.assertFalse(res_get.json()['is_owner'])

        self.client.force_login(self.other_user)
        csrf = self._get_csrf()
        forbidden = self.client.post(
            '/api/profiles/alice/',
            data={'bio': 'Hacked'},
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(forbidden.status_code, 403)

        self.client.force_login(self.user)
        csrf = self._get_csrf()
        updated = self.client.post(
            '/api/profiles/alice/',
            data={
                'bio': 'Forest photographer',
                'location': 'Kathmandu',
                'primary_gear': 'Sony A7IV',
                'avatar': _make_test_image('avatar.jpg'),
            },
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(updated.status_code, 200)
        payload = updated.json()
        self.assertTrue(payload['is_owner'])
        self.assertEqual(payload['profile']['bio'], 'Forest photographer')
        self.assertEqual(payload['profile']['location'], 'Kathmandu')
        self.assertTrue(payload['profile']['avatar_url'])

    def test_upload_validation_rejects_invalid_and_oversized_files(self):
        self.client.force_login(self.user)
        csrf = self._get_csrf()

        # Non-image content disguised with .jpg extension
        fake_file = SimpleUploadedFile('evil.jpg', b'<html>not an image</html>', content_type='image/jpeg')
        res_fake = self.client.post(
            '/api/photos/upload/',
            data={'title': 'Bad', 'file': fake_file},
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res_fake.status_code, 400)
        self.assertEqual(Photo.objects.filter(title='Bad').count(), 0)

        # Unsupported image format (BMP)
        bmp_file = _make_test_image('sample.bmp', fmt='BMP', content_type='image/bmp')
        res_bmp = self.client.post(
            '/api/photos/upload/',
            data={'title': 'BmpShot', 'file': bmp_file},
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res_bmp.status_code, 400)
        self.assertIn('unsupported format', res_bmp.json()['detail'].lower())

        # File size limit enforcement
        with override_settings(MAX_UPLOAD_IMAGE_SIZE_MB=1, MAX_UPLOAD_IMAGE_BYTES=10):
            res_big = self.client.post(
                '/api/photos/upload/',
                data={'title': 'TooBig', 'file': _make_test_image('big.jpg')},
                HTTP_X_CSRFTOKEN=csrf,
            )
        self.assertEqual(res_big.status_code, 400)
        self.assertIn('maximum allowed size', res_big.json()['detail'].lower())

        # Multi-file upload does not save partial batch when one file is invalid
        res_batch = self.client.post(
            '/api/photos/upload/',
            data={
                'title': 'PartialBatch',
                'file': [_make_test_image('good.jpg'), SimpleUploadedFile('bad.jpg', b'corrupt', content_type='image/jpeg')],
            },
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res_batch.status_code, 400)
        self.assertEqual(Photo.objects.filter(title='PartialBatch').count(), 0)

        # Invalid avatar rejected on profile update
        res_avatar = self.client.post(
            '/api/profiles/alice/',
            data={'bio': 'Attempt', 'avatar': SimpleUploadedFile('avatar.jpg', b'bad-bytes', content_type='image/jpeg')},
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res_avatar.status_code, 400)

    def test_legacy_like_endpoint_requires_post(self):
        self.client.force_login(self.user)
        initial_likes = self.photo1.likes.count()

        get_res = self.client.get(f'/photo/{self.photo1.id}/like/')
        self.assertEqual(get_res.status_code, 405)
        self.assertEqual(self.photo1.likes.count(), initial_likes)

        csrf = self._get_csrf()
        post_res = self.client.post(
            f'/photo/{self.photo1.id}/like/',
            HTTP_X_CSRFTOKEN=csrf,
            HTTP_ACCEPT='application/json',
        )
        self.assertEqual(post_res.status_code, 200)
        self.assertEqual(post_res.json()['likes_count'], initial_likes + 1)

    def test_health_endpoint_hides_error_details_when_debug_false(self):
        with override_settings(DEBUG=False), patch('App.api_views.connection.cursor', side_effect=RuntimeError('secret-db-host')):
            res = self.client.get('/api/health/')
        self.assertEqual(res.status_code, 500)
        body = res.json()
        self.assertEqual(body['status'], 'error')
        self.assertNotIn('detail', body)
        self.assertNotIn('secret-db-host', res.content.decode())
