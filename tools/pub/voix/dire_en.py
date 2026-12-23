import sys,json,numpy as np,soundfile as sf,logging
from supertonic import TTS
from supertonic.core import Style
json.dump(np.fromfile('m/onnx/unicode_indexer.bin','<i4').tolist(),open('m/onnx/unicode_indexer.json','w'))
import os;os.makedirs('m/voice_styles',exist_ok=True)
t=TTS(model_dir='m',auto_download=False);SR=t.sample_rate
f=np.frombuffer(open('m/onnx/voice.bin','rb').read()[48:],'<f4');n=10*50*256
ttl,dp=f[:n].reshape(10,50,256),f[n:].reshape(10,8,16)
PH=[("New to jiu-jitsu? Or coming back after a break?",.4),("No pressure.",.4),("B J J Prep builds every workout around your level.",.35),("Each exercise is explained, step by step.",.4),("Log your rounds after class, and watch your progress.",.45),("Go at your own pace.",.55),("B J J Prep.",.4),("Coming soon to iPhone and Android.",.3)]
def f0(x):
    o=[];w=int(.04*SR)
    for i in range(0,len(x)-w,w):
        s=x[i:i+w]*np.hanning(w)
        if (s**2).mean()<2e-4:continue
        a=np.fft.irfft(np.abs(np.fft.rfft(s,4*w))**2);lo,hi=int(SR/350),int(SR/65);k=lo+a[lo:hi].argmax()
        if a[k]>.35*a[0]:o.append(SR/k)
    return np.percentile(o,[10,50,90]).round()
for v in ([int(a) for a in sys.argv[1:]] or range(10)):
    st=Style(ttl[v:v+1].copy(),dp[v:v+1].copy());out=[]
    for p,s in PH:
        np.random.seed(7);w,_=t.synthesize(p,st,total_steps=16,speed=1.02,lang='en');out+=[np.ravel(w),np.zeros(int(s*SR))]
    x=np.concatenate(out).astype(np.float32);sf.write(f'e{v}.wav',x,SR);L=[round(len(o)/SR,2) for o in out];json.dump(L,open(f'e{v}.json','w'));print(L,v,'durée',round(len(x)/SR,1),'hauteur',f0(x),'max',round(float(abs(x).max()),2),flush=True)
