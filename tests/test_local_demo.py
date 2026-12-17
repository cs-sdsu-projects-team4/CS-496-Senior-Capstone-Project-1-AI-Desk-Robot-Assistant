import os, socket, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest.mock import Mock, patch
from local_demo import create_local_app
class LocalDemoTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.app=create_local_app({'TESTING':True,'DATABASE':str(Path(self.tmp.name)/'test.sqlite3'),'PAIRING_CODE':'demo-test'});self.c=self.app.test_client();self.headers={'Origin':'http://localhost'}
 def tearDown(self):self.tmp.cleanup()
 def login(self,email='one@demo.local'):
  return self.c.post('/api/login',json={'email':email,'password':'demo-test'},headers=self.headers)
 def test_pairing_and_origin(self):
  self.assertEqual(self.c.get('/api/bootstrap').status_code,401)
  self.assertEqual(self.c.post('/api/login',json={},headers={'Origin':'https://evil.example'}).status_code,403)
  self.assertEqual(self.login().status_code,200)
  self.assertEqual(self.c.get('/api/bootstrap').json['conversations'],[])
 def test_busy_port_does_not_print_a_pairing_code(self):
  with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as occupied:
   if os.name == 'nt': occupied.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
   occupied.bind(('0.0.0.0', 0)); occupied.listen(1)
   env={**os.environ,'TALO_PORT':str(occupied.getsockname()[1]),'TALO_RUNTIME':self.tmp.name}
   result=subprocess.run([sys.executable,str(Path(__file__).resolve().parents[1]/'local_demo.py')],env=env,capture_output=True,text=True,timeout=20)
  self.assertNotEqual(result.returncode,0)
  self.assertIn('Could not start Talo on port',result.stderr)
  self.assertNotIn('pairing code',result.stdout.lower())
 def test_chat_roundtrip_and_owner_isolation(self):
  self.login()
  with patch('local_demo.models.local_reply',return_value='81'):
   r=self.c.post('/api/chat',json={'message':'9*9','provider':'local'},headers=self.headers)
  self.assertEqual(r.status_code,200);cid=r.json['conversationId']
  self.assertEqual(self.c.get('/api/conversations/'+cid).json['exchanges'][0]['answer'],'81')
  self.login('two@demo.local')
  self.assertEqual(self.c.get('/api/conversations/'+cid).status_code,404)
  self.assertEqual(self.c.get('/api/bootstrap').json['conversations'],[])
 def test_memory_off_does_not_archive(self):
  self.login()
  with patch('local_demo.models.local_reply',return_value='hello'):
   self.c.post('/api/chat',json={'message':'hi','provider':'local','saveHistory':False},headers=self.headers)
  self.assertEqual(self.c.get('/api/bootstrap').json['conversations'],[])
 def test_new_page_requires_pairing_again(self):
  self.login();self.c.get('/').close();self.assertEqual(self.c.get('/api/bootstrap').status_code,401)

 def test_invalid_request_shapes_do_not_crash(self):
  self.login()
  for endpoint in ['/api/chat','/api/profile','/api/speak','/api/login']:
   for body in [[],[1],42,'bad']:
    with self.subTest(endpoint=endpoint,body=body):
     self.assertEqual(self.c.post(endpoint,json=body,headers=self.headers).status_code,400)
  for body in [{'message':'hi','provider':{}},{'message':'hi','conversationId':[]},{'message':'hi','conversationId':12}]:
   self.assertEqual(self.c.post('/api/chat',json=body,headers=self.headers).status_code,400)
 def test_unicode_pairing_is_rejected_without_crashing(self):
  self.assertEqual(self.c.post('/api/login',json={'email':'one@demo.local','password':'პაროლი'},headers=self.headers).status_code,401)
 def test_invalid_pagination_is_rejected(self):
  self.login()
  for offset in ['-1','nope','9999999999999999999999999']:
   self.assertEqual(self.c.get('/api/conversations?offset='+offset).status_code,400)
 def test_stated_name_persists_only_with_memory_enabled(self):
  self.login()
  with patch('local_demo.models.local_reply',return_value='Hello'):
   self.c.post('/api/chat',json={'message':'My name is Davit','provider':'local'},headers=self.headers)
  self.assertEqual(self.c.get('/api/bootstrap').json['profile']['display_name'],'Davit')
  with patch('local_demo.models.local_reply',return_value='Hello') as reply:
   self.c.post('/api/chat',json={'message':'Hi','provider':'local','saveHistory':False},headers=self.headers)
  self.assertNotIn('Davit',reply.call_args.args[1])

 def test_offline_transcription_keeps_finalized_segments(self):
  self.app = create_local_app({'TESTING': True, 'OFFLINE': True,
    'DATABASE': str(Path(self.tmp.name) / 'offline.sqlite3'), 'PAIRING_CODE': 'demo-test'})
  self.c = self.app.test_client()
  self.login()
  recognizer = Mock()
  recognizer.AcceptWaveform.side_effect = [True, False]
  recognizer.Result.return_value = '{"text":"what is nine"}'
  recognizer.FinalResult.return_value = '{"text":"times nine"}'
  vosk = Mock()
  vosk.KaldiRecognizer.return_value = recognizer
  with patch.dict(sys.modules, {'vosk': vosk}), patch('local_demo.subprocess.run', return_value=Mock(stdout=bytes(16000))):
   result = self.c.post('/api/transcribe', data=bytes(200), content_type='audio/wav', headers=self.headers)
  self.assertEqual(result.json, {'text': 'what is nine times nine'})

 def test_automatic_provider_fallback_order(self):
  with patch.dict('local_demo.os.environ', {'OPENROUTER_API_KEY':'test-openrouter','GEMINI_API_KEY':'test-gemini'}):
   self.app = create_local_app({'TESTING': True, 'DATABASE': str(Path(self.tmp.name)/'routing.sqlite3'), 'PAIRING_CODE':'demo-test'})
  self.c = self.app.test_client()
  self.login()
  attempted=[]
  def cloud(fn,key,history,instruction,timeout):
   attempted.append(fn.__name__)
   raise OSError('unavailable')
  def local(history,instruction):
   attempted.append('local')
   return 'Local response'
  with patch.dict('local_demo.os.environ',{},clear=False), patch('local_demo.models.bounded_cloud_reply',side_effect=cloud), patch('local_demo.models.local_reply',side_effect=local):
   result=self.c.post('/api/chat',json={'message':'hi','provider':'automatic','saveHistory':False},headers=self.headers)
  self.assertEqual(result.status_code,200)
  self.assertEqual(attempted, ['openrouter_reply','gemini_reply','local'])

 def test_automatic_skips_empty_cloud_reply(self):
  with patch.dict('local_demo.os.environ', {'OPENROUTER_API_KEY':'test-openrouter','GEMINI_API_KEY':'test-gemini'}):
   self.app = create_local_app({'TESTING': True, 'DATABASE': str(Path(self.tmp.name)/'empty.sqlite3'), 'PAIRING_CODE':'demo-test'})
  self.c = self.app.test_client()
  self.login()
  with patch('local_demo.models.bounded_cloud_reply',side_effect=['   ','Gemini response']) as cloud:
   result=self.c.post('/api/chat',json={'message':'hi','provider':'automatic','saveHistory':False},headers=self.headers)
  self.assertEqual(result.status_code,200)
  self.assertEqual(result.json['provider'],'gemini')
  self.assertEqual(cloud.call_count,2)
