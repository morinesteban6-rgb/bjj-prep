import sys,json,numpy as np,soundfile as sf,logging
from supertonic import TTS
from supertonic.core import Style
json.dump(np.fromfile('m/onnx/unicode_indexer.bin','<i4').tolist(),open('m/onnx/unicode_indexer.json','w'))
import os;os.makedirs('m/voice_styles',exist_ok=True)
t=TTS(model_dir='m',auto_download=False);SR=t.sample_rate
f=np.frombuffer(open('m/onnx/voice.bin','rb').read()[48:],'<f4');n=10*50*256
ttl,dp=f[:n].reshape(10,50,256),f[n:].reshape(10,8,16)
PH=[("Tu débutes le jiu-jitsu, ou tu reviens après une pause ?",.45),("Pas de pression.",.55),("Bé Ji Ji Prep te prépare une séance à ton niveau, et t'explique chaque mouvement, pas à pas.",.5),("Tu avances à ton rythme.",.6),("Bé Ji Ji Prep. La prépa physique du jiu-jitsu.",.3)]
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
        np.random.seed(7);w,_=t.synthesize(p,st,total_steps=16,speed=.94,lang='fr');out+=[np.ravel(w),np.zeros(int(s*SR))]
    x=np.concatenate(out).astype(np.float32);sf.write(f'b{v}.wav',x,SR);print(v,'durée',round(len(x)/SR,1),'hauteur',f0(x),'max',round(float(abs(x).max()),2),flush=True)
