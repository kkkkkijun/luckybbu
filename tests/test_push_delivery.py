"""Exercise a partial push attempt and the scheduled retry without sending traffic."""
import importlib.util
import os
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import patch


class WebPushError(Exception):
    def __init__(self, status):
        self.response = types.SimpleNamespace(status_code=status)


class TestDelivery(unittest.TestCase):
    def test_partial_failure_retries_only_failed_device(self):
        delivered = []
        attempts = []
        store = {}
        first = 'https://example.invalid/a'
        second = 'https://example.invalid/b'

        def send(subscription_info, **kwargs):
            endpoint = subscription_info['endpoint']
            attempts.append(endpoint)
            if endpoint == second and second not in delivered:
                delivered.append(second)
                raise WebPushError(503)

        def request(method, url, body=None):
            path = url.split('/rooms/', 1)[1].split('/', 1)[1].removesuffix('.json')
            if method == 'PUT':
                store[path] = body
            elif path == 'push':
                return {'da01': {'endpoint': first}, 'db01': {'endpoint': second}}
            elif path.startswith('pushLog/deliveries/'):
                return {k.rsplit('/', 1)[1]: v for k, v in store.items() if k.startswith(path + '/')}
            return store.get(path)

        fake_push = types.SimpleNamespace(WebPushException=WebPushError, webpush=send)
        spec = importlib.util.spec_from_file_location('push_fixture', Path(__file__).resolve().parents[1] / 'scripts' / 'push_send.py')
        module = importlib.util.module_from_spec(spec)
        with patch.dict(sys.modules, {'pywebpush': fake_push}):
            spec.loader.exec_module(module)
        module.call = request
        module.db_url = lambda: 'https://example.invalid'
        with patch.dict(os.environ, {'PUSH_ROOM_ID': 'a' * 24, 'VAPID_PRIVATE_KEY': 'TEST PRIVATE KEY', 'PUSH_TEST': '', 'PUSH_AUTH_EMAIL': '', 'PUSH_AUTH_PASSWORD': ''}):
            with self.assertRaises(SystemExit) as failure:
                module.main()
            self.assertEqual(failure.exception.code, 1)
            self.assertNotIn('pushLog/report', store)
            module.main()
            self.assertIn('pushLog/report', store)
            module.main()
        self.assertEqual(attempts, [first, second, second])
