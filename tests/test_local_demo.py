import tempfile, unittest
from pathlib import Path
from unittest.mock import patch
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
