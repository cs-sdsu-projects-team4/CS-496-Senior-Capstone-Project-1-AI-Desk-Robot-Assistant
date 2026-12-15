import json
import sys
import tempfile
import threading
import unittest
import urllib.request
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


class RoutingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.history = patch.object(server, 'HISTORY_PATH', Path(self.temp.name) / 'history.sqlite')
        self.history.start()
        self.httpd = ThreadingHTTPServer(('127.0.0.1', 0), partial(server.Handler, directory=str(server.ROOT)))
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join()
        self.history.stop()
        self.temp.cleanup()

    def chat(self, **options):
        port = self.httpd.server_port
        data = {'messages': [{'role': 'user', 'text': 'Where are the swords?'}], **options}
        request = urllib.request.Request(f'http://127.0.0.1:{port}/api/chat', data=json.dumps(data).encode(), headers={'Origin': f'http://127.0.0.1:{port}', 'X-Assistant-Token': server.TOKEN, 'Content-Type': 'application/json'}, method='POST')
        with urllib.request.urlopen(request, timeout=10) as response:
            return json.load(response)

    def test_openrouter_selection_does_not_use_local(self):
        with patch.object(server, 'openrouter_reply', return_value='Cloud answer') as cloud, patch.object(server, 'local_reply') as local:
            result = self.chat(primary='openrouter', openRouterKey='test')
            self.assertEqual((result['provider'], result['reply']), ('openrouter', 'Cloud answer'))
            cloud.assert_called_once()
            local.assert_not_called()

    def test_automatic_falls_back_locally_after_cloud_failure(self):
        with patch.object(server, 'gemini_reply', side_effect=OSError('offline')), patch.object(server, 'local_reply', return_value='Local answer') as local:
            result = self.chat(primary='hybrid', apiKey='test')
            self.assertEqual((result['provider'], result['reply']), ('local', 'Local answer'))
            local.assert_called_once()

    def test_automatic_prefers_openrouter(self):
        with patch.object(server, 'openrouter_reply', return_value='OpenRouter answer') as first, patch.object(server, 'gemini_reply') as second, patch.object(server, 'local_reply') as local:
            result = self.chat(primary='hybrid', apiKey='gemini-test', openRouterKey='router-test')
            self.assertEqual(result['provider'], 'openrouter')
            first.assert_called_once()
            second.assert_not_called()
            local.assert_not_called()

    def test_local_mode_can_use_web_lookup(self):
        with patch.object(server, 'web_lookup', return_value=[('Sverd i fjell', 'Three swords near Stavanger.')]), patch.object(server, 'local_reply', return_value='Stavanger') as local:
            result = self.chat(primary='local', webSearch=True)
            self.assertEqual(result['lookup'], 'Sverd i fjell')
            self.assertIn('Three swords near Stavanger', local.call_args.args[1])

    def test_local_works_if_web_lookup_fails(self):
        with patch.object(server, 'web_lookup', side_effect=OSError('offline')), patch.object(server, 'local_reply', return_value='Offline answer'):
            result = self.chat(primary='local', webSearch=True)
            self.assertEqual(result['reply'], 'Offline answer')
            self.assertNotIn('lookup', result)


if __name__ == '__main__':
    unittest.main()
