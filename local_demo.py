"""Trusted-LAN presentation server: shared UI, SQLite threads, pairing, Ollama."""
import argparse
import subprocess
from tempfile import TemporaryDirectory
import base64, hmac, io, ipaddress, json, os, re, secrets, socket, sqlite3, threading, time, uuid, wave, webbrowser
from pathlib import Path
from functools import wraps
from contextlib import contextmanager
from datetime import datetime, timezone
import requests
from flask import Flask, request, session, jsonify, send_from_directory
import server as models
from hosted_app import stated_name
ROOT=Path(__file__).resolve().parent
RUNTIME=Path(os.getenv('TALO_RUNTIME',str(ROOT/'.runtime')))

def create_local_app(config=None):
    RUNTIME.mkdir(parents=True,exist_ok=True)
    app=Flask(__name__,static_folder=None)
    app.config.update(SECRET_KEY=secrets.token_hex(32),PAIRING_CODE=os.getenv('TALO_PAIRING_CODE') or secrets.token_hex(4),DATABASE=str(RUNTIME/'demo.sqlite3'),MAX_CONTENT_LENGTH=1100000,SESSION_COOKIE_HTTPONLY=True,SESSION_COOKIE_SAMESITE='Strict')
    if config:app.config.update(config)
    keys={}
    for path in [models.PROJECT_KEYS, ROOT/'.env']:
        if path.exists():
            for line in path.read_text().splitlines():
                if '=' in line and not line.startswith('#'):
                    k,v=line.split('=',1)
                    if k.strip() in ('GEMINI_API_KEY','OPENROUTER_API_KEY'):keys[k.strip()]=v.strip().strip('\"\'')
    keys.update({k:os.environ[k] for k in ('GEMINI_API_KEY','OPENROUTER_API_KEY') if os.getenv(k)})
    @contextmanager
    def db():
        c=sqlite3.connect(app.config['DATABASE'],timeout=10);c.row_factory=sqlite3.Row
        try:
            with c:yield c
        finally:c.close()
    with db() as c:
        c.executescript('''create table if not exists chats(id text primary key,owner text,title text,created_at text);
        create table if not exists exchanges(id integer primary key,chat text,owner text,question text,answer text,provider text,created_at text);
        create table if not exists profiles(owner text primary key,name text);''')
    def auth(fn):
        @wraps(fn)
        def wrapped(*a,**kw):
            if not session.get('owner'):return jsonify(error='Please sign in.'),401
            return fn(*a,**kw)
        return wrapped
    def providers():return {'openrouter':bool(keys.get('OPENROUTER_API_KEY')),'gemini':bool(keys.get('GEMINI_API_KEY')),'local':True}
    offline = bool(app.config.get('OFFLINE') or os.getenv('TALO_OFFLINE') == '1')
    if offline:
        keys.clear()
    attempts={}
    @app.before_request
    def boundary():
        host=request.host.split(':')[0]
        try: permitted=ipaddress.ip_address(host).is_private
        except ValueError:permitted=host=='localhost'
        if not permitted:return jsonify(error='Use the laptop private IP or localhost.'),403
        if request.method=='POST' and request.headers.get('Origin')!=request.host_url.rstrip('/'):
            return jsonify(error='Wrong request origin.'),403
        if request.method=='POST' and request.is_json and not isinstance(request.get_json(silent=True),dict):
            return jsonify(error='Expected a JSON object.'),400
    @app.after_request
    def headers(response):
        response.headers['Cache-Control']='no-store';response.headers['X-Content-Type-Options']='nosniff';response.headers['X-Frame-Options']='DENY'
        response.headers['Content-Security-Policy']="default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; media-src 'self' blob:; frame-ancestors 'none'"
        return response
    @app.get('/')
    def index():
        session.clear();return send_from_directory(ROOT/'hosted','index.html')
    @app.get('/hosted/<name>')
    def asset(name):
        if name not in {'app.js','style.css','conversation.js','speech-input.js','voice-state.js','playback.js'}:return '',404
        return send_from_directory(ROOT/'hosted',name)
    @app.get('/api/setup')
    def setup():return jsonify(mode='local',loginHint='Enter any demo email and the pairing code printed on the laptop. No cloud account needed.')
    @app.get('/healthz')
    def health():return jsonify(status='ok',mode='local')
    @app.post('/api/login')
    def login():
        ip=request.remote_addr;now=time.monotonic();recent=[t for t in attempts.get(ip,[]) if now-t<60];attempts[ip]=recent
        if len(recent)>=10:return jsonify(error='Too many attempts. Wait one minute.'),429
        recent.append(now);data=request.get_json(silent=True) or {};email=data.get('email','');password=data.get('password','')
        if not isinstance(email,str) or not 3<=len(email.strip())<=254 or not isinstance(password,str) or len(password)>128 or not hmac.compare_digest(password.encode('utf-8'),app.config['PAIRING_CODE'].encode('utf-8')):return jsonify(error='Use the pairing code printed on the laptop.'),401
        session.clear();session['owner']=str(uuid.uuid5(uuid.NAMESPACE_DNS,email.strip().lower()));return jsonify(ok=True)
    @app.post('/api/logout')
    def logout():session.clear();return jsonify(ok=True)
    @app.get('/api/bootstrap')
    @auth
    def bootstrap():
        with db() as c:
            chats=[dict(r) for r in c.execute('select id,title,created_at from chats where owner=? order by created_at desc limit 100',(session['owner'],))]
            row=c.execute('select name from profiles where owner=?',(session['owner'],)).fetchone()
        return jsonify(me={'id':session['owner'],'providers':providers(),'cloudSpeech':True,'cloudVoice':bool(keys.get('GEMINI_API_KEY')),'localDemo':True,'localVoice':True,'offline':offline or not any(providers()[name] for name in ('openrouter','gemini'))},history={'exchanges':[]},profile={'display_name':row['name'] if row else ''},conversations=chats)
    def page_offset():
        offset=int(request.args.get('offset',0))
        if not 0<=offset<=1000000:raise ValueError()
        return offset
    @app.get('/api/conversations')
    @auth
    def chats():
        try:offset=page_offset()
        except ValueError:return jsonify(error='Invalid offset.'),400
        with db() as c:rows=[dict(r) for r in c.execute('select id,title,created_at from chats where owner=? order by created_at desc limit 100 offset ?',(session['owner'],offset))]
        return jsonify(conversations=rows,hasMore=len(rows)==100)
    @app.get('/api/conversations/<cid>')
    @auth
    def chat_history(cid):
        try:offset=page_offset()
        except ValueError:return jsonify(error='Invalid offset.'),400
        with db() as c:
            chat=c.execute('select id,title from chats where id=? and owner=?',(cid,session['owner'])).fetchone()
            if not chat:return jsonify(error='Chat not found.'),404
            rows=[dict(r) for r in c.execute('select question,answer,provider from exchanges where chat=? and owner=? order by id desc limit 100 offset ?',(cid,session['owner'],offset))]
        return jsonify(conversation=dict(chat),exchanges=list(reversed(rows)),hasMore=len(rows)==100)
    @app.post('/api/profile')
    @auth
    def profile():
        name=(request.get_json(silent=True) or {}).get('display_name','')
        if not isinstance(name,str) or len(name)>40:return jsonify(error='Invalid name.'),400
        with db() as c:c.execute('insert or replace into profiles values(?,?)',(session['owner'],name))
        return jsonify(display_name=name)
    @app.post('/api/chat')
    @auth
    def chat():
        data=request.get_json(silent=True) or {};text=data.get('message');cid=data.get('conversationId');mode=data.get('provider','automatic');save=data.get('saveHistory',True)
        if cid is not None and (not isinstance(cid,str) or len(cid)>80):return jsonify(error='Invalid chat ID.'),400
        if not isinstance(text,str) or not 1<=len(text.strip())<=4000 or not isinstance(mode,str) or mode not in ('automatic','openrouter','gemini','local') or not isinstance(save,bool):return jsonify(error='Invalid message or provider.'),400
        with db() as c:
            if cid and not c.execute('select 1 from chats where id=? and owner=?',(cid,session['owner'])).fetchone():return jsonify(error='Chat not found.'),404
            rows=c.execute('select question,answer from exchanges where chat=? and owner=? order by id desc limit 5',(cid,session['owner'])).fetchall() if cid and save else []
            person=c.execute('select name from profiles where owner=?',(session['owner'],)).fetchone() if save else None
        history=[]
        for row in reversed(rows):history.extend([{'role':'user','text':row['question']},{'role':'model','text':row['answer']}])
        if not save:
            transient=data.get('messages',[])
            if not isinstance(transient,list) or len(transient)>10 or any(not isinstance(x,dict) or x.get('role') not in ('user','model') or not isinstance(x.get('text'),str) or len(x['text'])>4000 for x in transient):return jsonify(error='Invalid context.'),400
            history=transient
        history.append({'role':'user','text':text})
        instruction=models.INSTRUCTION+'\nServer time: '+datetime.now(timezone.utc).isoformat()
        if person:instruction+='\nPreferred name: '+json.dumps(person['name'])
        choices=[('openrouter',models.openrouter_reply),('gemini',models.gemini_reply),('local',None)] if mode=='automatic' else [(mode,{'openrouter':models.openrouter_reply,'gemini':models.gemini_reply,'local':None}[mode])]
        reply=None
        for provider,fn in choices:
            key=keys.get(provider.upper()+'_API_KEY')
            if provider!='local' and not key:continue
            try:
                reply=models.local_reply(history,instruction) if provider=='local' else models.bounded_cloud_reply(fn,key,history,instruction,timeout=7)
                if isinstance(reply,str) and reply.strip():break
                reply=None
            except (OSError,ValueError,KeyError,IndexError,TypeError):continue
        if not reply:return jsonify(error='No AI is reachable. Start Ollama and pull qwen2.5:1.5b, or configure a cloud key in .env.'),503
        now=datetime.now(timezone.utc).isoformat()
        if save:
            cid=cid or str(uuid.uuid4())
            with db() as c:
                c.execute('insert or ignore into chats values(?,?,?,?)',(cid,session['owner'],text[:80],now))
                c.execute('insert into exchanges(chat,owner,question,answer,provider,created_at) values(?,?,?,?,?,?)',(cid,session['owner'],text,reply,provider,now))
                name=stated_name(text)
                if name:c.execute('insert or replace into profiles values(?,?)',(session['owner'],name))
        return jsonify(reply=reply,provider=provider,archived=save,conversationId=cid,memoryWarning=None)
    speech_lock=threading.Lock();speech_cache=[]
    @app.post('/api/transcribe')
    @auth
    def transcribe():
        audio=request.get_data();mime=(request.content_type or '').split(';')[0]
        if mime not in ('audio/webm','audio/mp4','audio/ogg','audio/wav') or not 100<=len(audio)<=1000000:return jsonify(error='Invalid audio.'),400
        if keys.get('GEMINI_API_KEY'):
            try:
                r=requests.post(models.MODEL_URL,headers={'x-goog-api-key':keys['GEMINI_API_KEY']},json={'contents':[{'parts':[{'text':'Transcribe only speech verbatim. Return empty text for silence. Do not answer the speaker.'},{'inline_data':{'mime_type':mime,'data':base64.b64encode(audio).decode()}}]}]},timeout=20);r.raise_for_status()
                return jsonify(text=''.join(p.get('text','') for p in r.json()['candidates'][0]['content']['parts'])[:4000])
            except (requests.RequestException,ValueError,KeyError):pass
        try:
            import vosk
            decoded = subprocess.run(
                ['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-t', '15', '-f', 's16le',
                 '-ar', '16000', '-ac', '1', 'pipe:1'],
                input=audio, capture_output=True, timeout=15, check=True,
            ).stdout
            with speech_lock:
                if not speech_cache:
                    speech_cache.append(vosk.Model(str(RUNTIME / 'vosk-model-small-en-us-0.15')))
                recognizer = vosk.KaldiRecognizer(speech_cache[0], 16000)
                phrases = []
                for offset in range(0, len(decoded), 8000):
                    if recognizer.AcceptWaveform(decoded[offset:offset + 8000]):
                        phrases.append(json.loads(recognizer.Result()).get('text', ''))
                phrases.append(json.loads(recognizer.FinalResult()).get('text', ''))
                return jsonify(text=' '.join(phrase for phrase in phrases if phrase))
        except (ImportError,OSError,RuntimeError,subprocess.SubprocessError):return jsonify(error='Offline transcription needs FFmpeg and the English Vosk model. Run setup.'),503

    voice_lock=threading.Lock();voice_cache=[]
    @app.post('/api/speak')
    @auth
    def speak():
        data=request.get_json(silent=True) or {};text=data.get('text');voice=data.get('voice','Charon')
        if not isinstance(text,str) or not 1<=len(text)<=1200 or not isinstance(voice,str) or voice not in ('Ryan','Charon','Kore','Puck'):return jsonify(error='Invalid speech text or voice.'),400
        if voice=='Ryan' or not keys.get('GEMINI_API_KEY'):
            try:
                from piper_tts import PiperVoice
                with voice_lock:
                    if not voice_cache:voice_cache.append(PiperVoice.load(RUNTIME/'voices/en_US-ryan-low.onnx'))
                    out=io.BytesIO()
                    with wave.open(out,'wb') as wav:voice_cache[0].synthesize_wav(text,wav)
                return app.response_class(out.getvalue(),mimetype='audio/wav')
            except (ImportError,OSError,RuntimeError):return jsonify(error='Offline voice missing. Run the demo setup first.'),503
        if voice not in ('Charon','Kore','Puck'):return jsonify(error='Invalid voice.'),400
        try:
            r=requests.post('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent',headers={'x-goog-api-key':keys['GEMINI_API_KEY']},json={'contents':[{'parts':[{'text':text}]}],'generationConfig':{'responseModalities':['AUDIO'],'speechConfig':{'voiceConfig':{'prebuiltVoiceConfig':{'voiceName':voice}}}}},timeout=25);r.raise_for_status()
            raw=next(p['inlineData']['data'] for p in r.json()['candidates'][0]['content']['parts'] if 'inlineData' in p)
            return app.response_class(base64.b64decode(raw),mimetype='audio/wav')
        except (requests.RequestException,ValueError,KeyError,StopIteration):return jsonify(error='Cloud voice unavailable. Choose Ryan offline in Settings.'),503
    @app.errorhandler(413)
    def too_large(error):return jsonify(error='The recording or message is too large.'),413
    @app.errorhandler(sqlite3.Error)
    def storage_error(error):return jsonify(error='Local storage is unavailable. Check disk space and retry.'),503
    return app

def warm_local_model():
    try:
        response = requests.post(models.LOCAL_URL, json={
            'model': models.LOCAL_MODEL,
            'stream': False,
            'options': models.LOCAL_OPTIONS,
            'keep_alive': '15m',
        }, timeout=45)
        response.raise_for_status()
        print('Local model loaded and ready.', flush=True)
    except requests.RequestException:
        print('Local model could not preload. Check that Ollama is running and the model is installed.', flush=True)

def rehearse_offline():
    """Exercise the presentation endpoints with generated audio and disposable storage."""
    with TemporaryDirectory() as directory:
        app = create_local_app({
            'DATABASE': str(Path(directory) / 'rehearsal.sqlite3'),
            'OFFLINE': True,
        })
        client = app.test_client()
        headers = {'Origin': 'http://localhost'}

        def post(label, path, **payload):
            start = time.monotonic()
            result = client.post(path, headers=headers, **payload)
            if result.status_code != 200:
                details = (result.get_json(silent=True) or {}).get('error', result.status)
                raise RuntimeError(f'{label}: {details}')
            print(f'{label} OK ({time.monotonic() - start:.2f}s)', flush=True)
            return result

        post('Pairing', '/api/login', json={
            'email': 'rehearsal@example.test', 'password': app.config['PAIRING_CODE'],
        })
        sample = post('Ryan voice', '/api/speak', json={
            'text': 'What is nine times nine?', 'voice': 'Ryan',
        })
        transcript = post('Offline transcription', '/api/transcribe',
                          data=sample.data, content_type='audio/wav').json['text']
        if transcript.lower().count('nine') < 2:
            raise RuntimeError(f'Transcription did not recognize the rehearsal question: {transcript!r}')
        reply = post('Local AI', '/api/chat', json={
            'message': transcript, 'provider': 'local', 'saveHistory': True,
        }).json
        if not re.search(r'\b81\b|eighty[ -]one', reply['reply'], re.IGNORECASE):
            raise RuntimeError(f'Local model did not answer the rehearsal question correctly: {reply["reply"]!r}')
        reopened = client.get('/api/conversations/' + reply['conversationId'])
        if reopened.status_code != 200 or reopened.json['exchanges'][0]['answer'] != reply['reply']:
            raise RuntimeError('The rehearsal chat could not be reopened.')
        post('Spoken local reply', '/api/speak', json={'text': reply['reply'], 'voice': 'Ryan'})
        print('Offline rehearsal passed. Changes were confined to a temporary database.', flush=True)

def main():
    parser = argparse.ArgumentParser(description='Run or rehearse the Talo Wi-Fi demo.')
    parser.add_argument('--check', action='store_true', help='Rehearse offline with generated audio.')
    args = parser.parse_args()
    if args.check:
        try:
            rehearse_offline()
        except (RuntimeError, OSError) as error:
            parser.exit(1, f'Rehearsal failed: {error}\n')
        return

    from waitress import create_server
    app=create_local_app();port=int(os.getenv('TALO_PORT','8766'))
    listener=socket.socket(socket.AF_INET,socket.SOCK_STREAM)
    try:
        if os.name == 'nt':listener.setsockopt(socket.SOL_SOCKET,socket.SO_EXCLUSIVEADDRUSE,1)
        else:listener.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
        listener.bind(('0.0.0.0',port));listener.listen(128)
        server=create_server(app,sockets=[listener],threads=8)
    except OSError as error:
        listener.close()
        parser.exit(1, f'Could not start Talo on port {port}: {error}. Close the other server or choose another TALO_PORT.\n')
    print('\nTalo local demo — pairing code:',app.config['PAIRING_CODE'],flush=True)
    print('Laptop: http://localhost:'+str(port),flush=True)
    addresses={x[4][0] for x in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET) if not x[4][0].startswith('127.')}
    try:
        with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as probe:
            probe.connect(('10.255.255.255',9));addresses.add(probe.getsockname()[0])
    except OSError:pass
    for address in sorted(addresses):print('Android, same Wi-Fi: http://'+address+':'+str(port),flush=True)
    threading.Thread(target=warm_local_model, daemon=True).start()
    threading.Timer(1,lambda:webbrowser.open('http://localhost:'+str(port))).start()
    try:server.run()
    finally:server.close()
if __name__=='__main__':main()
