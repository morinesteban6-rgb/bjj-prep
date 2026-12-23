import re,json,base64,glob,os
s=open('dl/3sln-donki-lle-voice-multi-0.1.1/package/voice.js').read();d=json.loads(s[s.index('{'):s.rindex('}')+1]);os.makedirs('m/onnx',exist_ok=True)
for n,f in d['files'].items():
    b=b''
    for p in f['parts']:
        m=re.match(r'@3sln/([\w-]+)@0\.1\.1/(c/\d+\.js)',p);t=open(f'dl/3sln-{m[1]}-0.1.1/package/{m[2]}').read();b+=base64.b64decode(t[t.index('"')+1:t.rindex('"')])
    assert len(b)==f['size'],n;open('m/onnx/'+n,'wb').write(b)
import numpy as np
v=open('m/onnx/voice.bin','rb').read();print(np.frombuffer(v[:48],'<i8'));u=np.fromfile('m/onnx/unicode_indexer.bin','<i4');print(u.shape,u[65:70],u.max());print(open('m/onnx/tts.json').read()[:300])
