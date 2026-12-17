import sys
import unittest
from pathlib import Path
from unittest.mock import patch, Mock
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from hosted_app import create_app, stated_name

USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
ORIGIN = 'https://talo.example'

class HostedTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app({'TESTING':True, 'SUPABASE_URL':'https://test.supabase.co',
            'SUPABASE_PUBLISHABLE_KEY':'test-public-key', 'PUBLIC_ORIGIN':ORIGIN,
            'OPENROUTER_API_KEY':'test-provider-key', 'GEMINI_API_KEY':''})
        self.client = self.app.test_client()
        self.client.set_cookie('talo_access','user-a-token',path='/api')

    def response(self, data, status=200):
        obj = Mock(status_code=status)
        obj.json.return_value = data
        obj.raise_for_status.return_value = None
        return obj

    def test_render_origin_is_selected_without_guessing_hostname(self):
        with patch.dict('os.environ', {'SUPABASE_URL':'https://test.supabase.co','SUPABASE_PUBLISHABLE_KEY':'test-public-key','RENDER_EXTERNAL_URL':'https://actual-assigned-name.onrender.com'}, clear=True):
            app=create_app({'TESTING':True})
            self.assertEqual(app.config['PUBLIC_ORIGIN'],'https://actual-assigned-name.onrender.com')

    def test_opening_page_clears_old_cookie_and_requires_fresh_login(self):
        result = self.client.get('/')
        self.assertEqual(result.status_code,200)
        self.assertIn('Max-Age=0',result.headers['Set-Cookie'])
        result.close()
        with patch('hosted_app.requests.request') as remote:
            self.assertEqual(self.client.get('/api/me').status_code,401)
            remote.assert_not_called()

    def test_missing_session_never_calls_provider(self):
        self.client.delete_cookie('talo_access',path='/api')
        with patch('hosted_app.requests.request') as remote:
            self.assertEqual(self.client.get('/api/history').status_code,401)
            remote.assert_not_called()

    def test_cross_site_posts_are_rejected_before_login_or_provider(self):
        with patch('hosted_app.requests.request') as remote:
            result=self.client.post('/api/chat',json={'message':'hi'},headers={'Origin':'https://other.example'})
            self.assertEqual(result.status_code,403)
            remote.assert_not_called()

    def test_expired_session_rejected(self):
        with patch('hosted_app.requests.request',return_value=self.response({},401)):
            self.assertEqual(self.client.get('/api/history').status_code,401)

    def test_history_is_scoped_to_verified_account_not_query_parameter(self):
        with patch('hosted_app.requests.request',side_effect=[self.response({'id':USER_A}),self.response([])]) as remote:
            result=self.client.get('/api/history?user_id='+USER_B)
            self.assertEqual(result.status_code,200)
            url=remote.call_args_list[1].args[1]
            self.assertIn('user_id=eq.'+USER_A,url)
            self.assertNotIn(USER_B,url)
            self.assertEqual(remote.call_args_list[1].kwargs['headers']['Authorization'],'Bearer user-a-token')

    def test_chat_uses_server_history_and_saves_verified_owner(self):
        with patch('hosted_app.requests.request',side_effect=[self.response({'id':USER_A}),self.response([{'question':'My name is Davit','answer':'Hello Davit'}]),self.response([{'display_name':'Davit'}]),self.response({},201),self.response({},201)]) as remote, patch('hosted_app.providers.bounded_cloud_reply',return_value='Your name is Davit.') as ai:
            result=self.client.post('/api/chat',json={'message':'What is my name?','provider':'automatic','consent':True,'user_id':USER_B},headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,200)
            self.assertEqual(result.json['provider'],'openrouter')
            self.assertEqual(ai.call_args.args[2][0]['text'],'My name is Davit')
            self.assertIn('Davit', ai.call_args.args[3])
            self.assertEqual(remote.call_args_list[-1].kwargs['json']['user_id'],USER_A)

    def test_memory_off_uses_session_context_without_database_access(self):
        context = [{'role':'user','text':'My name is Davit'}]
        with patch('hosted_app.requests.request', return_value=self.response({'id':USER_A})) as remote, patch('hosted_app.providers.bounded_cloud_reply',return_value='Hello Davit') as ai:
            result=self.client.post('/api/chat',json={'message':'Hi','consent':True,'saveHistory':False,'messages':context},headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,200)
            self.assertFalse(result.json['archived'])
            self.assertEqual(remote.call_count,1)
            self.assertEqual(ai.call_args.args[2],context + [{"role":"user","text":"Hi"}])

    def test_empty_cloud_reply_falls_back_to_gemini(self):
        self.app.config['GEMINI_API_KEY'] = 'test-gemini-key'
        with patch('hosted_app.requests.request', return_value=self.response({'id':USER_A})), patch('hosted_app.providers.bounded_cloud_reply', side_effect=['  ', 'Gemini answer']) as ai:
            result=self.client.post('/api/chat',json={'message':'Hi','consent':True,'saveHistory':False},headers={'Origin':ORIGIN})
        self.assertEqual(result.status_code,200)
        self.assertEqual(result.json['provider'],'gemini')
        self.assertEqual(result.json['reply'],'Gemini answer')
        self.assertEqual(ai.call_count,2)

    def test_empty_cloud_replies_report_unavailable(self):
        self.app.config['GEMINI_API_KEY'] = 'test-gemini-key'
        with patch('hosted_app.requests.request', return_value=self.response({'id':USER_A})), patch('hosted_app.providers.bounded_cloud_reply', side_effect=['', None]):
            result=self.client.post('/api/chat',json={'message':'Hi','consent':True,'saveHistory':False},headers={'Origin':ORIGIN})
        self.assertEqual(result.status_code,502)
        self.assertIn('unavailable',result.json['error'])

    def test_audio_requires_authentication(self):
        self.client.delete_cookie('talo_access',path='/api')
        with patch('hosted_app.requests.post') as speech:
            result=self.client.post('/api/transcribe',data=b'a'*200,content_type='audio/webm',headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,401)
            speech.assert_not_called()

    def test_audio_transcription_uses_server_key_and_does_not_archive(self):
        self.app.config['GEMINI_API_KEY']='test-gemini-key'
        with patch('hosted_app.requests.request',return_value=self.response({'id':USER_A})) as auth, patch('hosted_app.requests.post',return_value=self.response({'candidates':[{'content':{'parts':[{'text':'Talo hello'}]}}]})) as speech:
            result=self.client.post('/api/transcribe',data=b'a'*200,content_type='audio/webm;codecs=opus',headers={'Origin':ORIGIN})
            self.assertEqual(result.json,{'text':'Talo hello'})
            self.assertEqual(auth.call_count,1)
            self.assertEqual(speech.call_args.kwargs['headers']['x-goog-api-key'],'test-gemini-key')
            self.assertNotIn('test-gemini-key',result.get_data(as_text=True))

    def test_audio_rejects_invalid_format_and_size_before_provider(self):
        self.app.config['GEMINI_API_KEY']='test-key'
        with patch('hosted_app.requests.request',return_value=self.response({'id':USER_A})), patch('hosted_app.requests.post') as speech:
            for mime,data,status in [('text/plain',b'a'*200,415),('audio/webm',b'a',400),('audio/webm',b'a'*1000001,400)]:
                result=self.client.post('/api/transcribe',data=data,content_type=mime,headers={'Origin':ORIGIN})
                self.assertEqual(result.status_code,status)
            speech.assert_not_called()

    def test_bootstrap_verifies_once_and_keeps_data_scoped(self):
        def remote_response(method, url, **kwargs):
            if url.endswith('/auth/v1/user'): return self.response({'id':USER_A})
            self.assertIn('user_id=eq.'+USER_A,url)
            self.assertEqual(kwargs['headers']['Authorization'],'Bearer user-a-token')
            if 'talo_profiles' in url: return self.response([{'display_name':'Davit'}])
            return self.response([{'question':'Hi','answer':'Hello'}])
        with patch('hosted_app.requests.request',side_effect=remote_response) as remote:
            result=self.client.get('/api/bootstrap')
            self.assertEqual(result.status_code,200)
            self.assertEqual(result.json['profile']['display_name'],'Davit')
            self.assertEqual(result.json['history']['exchanges'],[])
            self.assertEqual(len(result.json['conversations']),1)
            self.assertEqual(remote.call_count,3)
            self.assertEqual(sum(call.args[1].endswith('/auth/v1/user') for call in remote.call_args_list),1)

    def test_new_chat_starts_without_prior_chat_messages(self):
        with patch('hosted_app.requests.request',side_effect=[self.response({'id':USER_A}),self.response([]),self.response({},201),self.response({},201)]) as remote, patch('hosted_app.providers.bounded_cloud_reply',return_value='Hello') as ai:
            result=self.client.post('/api/chat',json={'message':'Hi','conversationId':None,'consent':True},headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,200)
            self.assertTrue(result.json['archived'])
            self.assertEqual(ai.call_args.args[2],[{'role':'user','text':'Hi'}])
            self.assertEqual(remote.call_args_list[-1].kwargs['json']['conversation_id'],result.json['conversationId'])
            self.assertFalse(any('/talo_exchanges?' in call.args[1] for call in remote.call_args_list))

    def test_foreign_chat_is_not_sent_to_provider(self):
        with patch('hosted_app.requests.request',side_effect=[self.response({'id':USER_A}),self.response([])]) as remote, patch('hosted_app.providers.bounded_cloud_reply') as ai:
            result=self.client.post('/api/chat',json={'message':'Hi','conversationId':USER_B,'consent':True},headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,404)
            self.assertIn('user_id=eq.'+USER_A,remote.call_args_list[-1].args[1])
            ai.assert_not_called()

    def test_switch_to_gemini_keeps_selected_chat_context(self):
        self.app.config['GEMINI_API_KEY']='test-gemini-key'
        with patch('hosted_app.requests.request',side_effect=[self.response({'id':USER_A}),self.response([{'id':USER_A}]),self.response([{'question':'Earlier OpenRouter question','answer':'Earlier reply'}]),self.response([]),self.response({},201)]) as remote, patch('hosted_app.providers.bounded_cloud_reply',return_value='Hello') as ai:
            result=self.client.post('/api/chat',json={'message':'Hi','provider':'gemini','conversationId':USER_A,'consent':True},headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,200)
            self.assertEqual(result.json['provider'],'gemini')
            self.assertEqual(ai.call_args.args[2][0]['text'],'Earlier OpenRouter question')
            self.assertIn('conversation_id=eq.'+USER_A,remote.call_args_list[2].args[1])
            self.assertEqual(remote.call_args_list[-1].kwargs['json']['conversation_id'],USER_A)

    def test_cloud_voice_returns_audio_without_archiving(self):
        import base64
        self.app.config['GEMINI_API_KEY']='test-key'
        audio=b'RIFF'+b'a'*100
        with patch('hosted_app.requests.request',return_value=self.response({'id':USER_A})) as auth, patch('hosted_app.requests.post',return_value=self.response({'candidates':[{'content':{'parts':[{'inlineData':{'data':base64.b64encode(audio).decode()}}]}}]})):
            result=self.client.post('/api/speak',json={'text':'Hello','voice':'Kore'},headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,200)
            self.assertEqual(result.mimetype,'audio/wav')
            self.assertEqual(result.data,audio)
            self.assertEqual(auth.call_count,1)

    def test_cloud_voice_rejects_unknown_voice_and_oversize_text(self):
        with patch('hosted_app.requests.request',return_value=self.response({'id':USER_A})),patch('hosted_app.requests.post') as speech:
            for data in [{'text':'Hello','voice':'unknown'},{'text':'a'*1201}]:
                self.assertEqual(self.client.post('/api/speak',json=data,headers={'Origin':ORIGIN}).status_code,400)
            speech.assert_not_called()

    def test_missing_consent_prevents_provider_call(self):
        with patch('hosted_app.requests.request',return_value=self.response({'id':USER_A})),patch('hosted_app.providers.bounded_cloud_reply') as ai:
            result=self.client.post('/api/chat',json={'message':'Hi'},headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,400)
            ai.assert_not_called()

    def test_login_cookie_has_secure_flags_and_does_not_return_token(self):
        with patch('hosted_app.requests.request',return_value=self.response({'access_token':'test-access','expires_in':3600})):
            result=self.client.post('/api/login',json={'email':'demo@example.com','password':'test-only'},headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,200)
            self.assertNotIn('test-access',result.get_data(as_text=True))
            for flag in ('Secure','HttpOnly','SameSite=Strict','Path=/api'):
                self.assertIn(flag,result.headers['Set-Cookie'])

    def test_preferred_name_survives_empty_recent_history(self):
        with patch('hosted_app.requests.request',side_effect=[self.response({'id':USER_A}),self.response([]),self.response([{'display_name':'Davit'}]),self.response({},201),self.response({},201)]), patch('hosted_app.providers.bounded_cloud_reply',return_value='Davit.') as ai:
            result=self.client.post('/api/chat',json={'message':'What is my name?','consent':True},headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,200)
            self.assertIn('Davit',ai.call_args.args[3])

    def test_profile_owner_is_verified_not_client_selected(self):
        with patch('hosted_app.requests.request',side_effect=[self.response({'id':USER_A}),self.response({},201)]) as remote:
            response=self.client.post('/api/profile',json={'display_name':'Davit','user_id':USER_B},headers={'Origin':ORIGIN})
            self.assertEqual(response.status_code,200)
            self.assertEqual(remote.call_args.kwargs['json']['user_id'],USER_A)
            self.assertEqual(remote.call_args.kwargs['headers']['Authorization'],'Bearer user-a-token')

    def test_explicit_name_is_persisted_after_reply(self):
        with patch('hosted_app.requests.request',side_effect=[self.response({'id':USER_A}),self.response([]),self.response({},201),self.response({},201),self.response({},201)]) as remote, patch('hosted_app.providers.bounded_cloud_reply',return_value='Hello Davit.'):
            result=self.client.post('/api/chat',json={'message':'My name is Davit','consent':True},headers={'Origin':ORIGIN})
            self.assertEqual(result.status_code,200)
            self.assertEqual(result.json['displayName'],'Davit')
            self.assertIn('/rest/v1/talo_profiles',remote.call_args_list[2].args[1])
            self.assertEqual(remote.call_args_list[2].kwargs['json'],{'user_id':USER_A,'display_name':'Davit'})

    def test_name_extraction_requires_explicit_statement(self):
        self.assertEqual(stated_name('Hello, my name is Davit.'),'Davit')
        self.assertEqual(stated_name('მე მქვია დავითი'),'დავითი')
        self.assertIsNone(stated_name('Call me later'))
        self.assertIsNone(stated_name('Davit likes robots'))

    def test_non_object_json_rejected(self):
        self.assertEqual(self.client.post('/api/login',json=['invalid'],headers={'Origin':ORIGIN}).status_code,400)

    def test_static_allowlist_does_not_expose_server_or_secrets(self):
        for path in ('/hosted/../hosted_app.py','/server.py','/.env','/hosted/requirements-hosted.txt'):
            self.assertEqual(self.client.get(path).status_code,404)

    def test_local_model_is_not_offered_as_cloud_capability(self):
        with patch('hosted_app.requests.request',return_value=self.response({'id':USER_A})):
            response=self.client.post('/api/chat',json={'message':'hi','provider':'local','consent':True},headers={'Origin':ORIGIN})
            self.assertEqual(response.status_code,400)

if __name__ == '__main__':
    unittest.main()
