# The voices: two guards talking, the captain, a man at the door, and control on the radio.
import sys,json,subprocess,numpy as np
sys.argv=['x']; from kokoro_onnx import Kokoro
K=Kokoro('kokoro-v1.0.int8.onnx','voices-v1.0.bin'); SR=32000
A,B,C,D,F='am_michael','am_onyx','bm_george','am_fenrir','af_heart'
L=[('talk0',A,1.0,"You hear about the night shift?"),('talk1',B,.95,"Yeah. Two of them never came back."),('talk2',A,1.0,"They said it was a gas leak."),('talk3',B,.95,"A gas leak doesn't take your boots."),
('talk4',A,1.0,"So when does the truck leave?"),('talk5',B,.95,"Four o'clock. Same gate as always."),('talk6',A,1.0,"And the papers?"),('talk7',B,.95,"On the truck. Nobody opens the box. Nobody."),
('talk8',A,1.0,"Who's driving?"),('talk9',B,.95,"The captain. He doesn't trust us with it."),
('heard',B,1.05,"Quiet. Did you hear that?"),('huh0',A,1.1,"What was that?"),('huh1',B,1.0,"Who's there?"),
('cover',C,1.15,"Cover me! I'm getting out of here!"),('dawn',D,.95,"We move him at dawn. Watch that door."),('stopit',D,1.15,"He's at the radio! Shut it off!"),
('ctl0',F,1.0,"We hear you. Keep it running."),('ctl1',F,1.0,"Half of it is here. Hold on."),('ctl2',F,1.05,"That's everything. Get out of there."),('ctl3',F,1.0,"We lost you. Find another set."),
('bkFlank',A,1.15,"Go round the side!"),('bkFlank',D,1.1,"I'll go around. Keep him there."),('bkReload',B,1.15,"He's reloading! Move up!"),('bkReload',A,1.2,"He's empty! Go!"),('bkFlash',D,1.2,"Flash out!"),('bkFlash',C,1.2,"Flash! Look away!"),('bkCover',B,1.1,"Covering!"),('bkLost',A,1.05,"Where did he go?"),('bkLost',C,1.0,"I lost him. Check the corners."),('bkDown',D,1.15,"Man down! Man down!"),('bkHurt',A,1.15,"I'm hit!"),('bkSee',C,1.15,"There! I see him!"),('bkQuiet',B,.95,"Lights off. He's close.")]
from numpy.fft import rfft,irfft,rfftfreq
def eq(x,lo=0,hi=1e9,sl=2):
    n=len(x)+2048; X=rfft(x,n); f=rfftfreq(n,1/SR)+1e-6; H=np.ones_like(f)
    if lo: H/=np.sqrt(1+(lo/f)**(2*sl))
    if hi<SR/2: H/=np.sqrt(1+(f/hi)**(2*sl))
    return irfft(X*H,n)[:len(x)].astype(np.float32)
pk=lambda x,v=.94:x*v/(np.abs(x).max()+1e-9); sat=lambda x,d:np.tanh(x*d)/np.tanh(d)
def rs(x,a): 
    p=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(a),'-ac','1','-i','-','-f','f32le','-ar',str(SR),'-'],input=x.astype(np.float32).tobytes(),capture_output=True); return np.frombuffer(p.stdout,np.float32).copy()
def trim(x,th=.015): i=np.flatnonzero(np.abs(x)>th*np.abs(x).max()); return x[max(0,i[0]-300):i[-1]+900]
rng=np.random.default_rng(3); out=[]; idx={}; pos=0; G=int(.25*SR)
def put(k,x):
    global pos; x=pk(x); x[:200]*=np.linspace(0,1,200); x[-500:]*=np.linspace(1,0,500); out.extend([np.zeros(G,np.float32),x]); pos+=G; idx.setdefault(k,[]).append([round(pos/SR-.02,4),round(len(x)/SR+.06,4),1]); pos+=len(x)
raw={}
for k,v,s,t in L:
    x,a=K.create(t,voice=v,speed=s,lang='en-gb' if v[0]=='b' else 'en-us'); x=trim(rs(x,a)); raw.setdefault(k,x)
    if k.startswith('ctl'): y=eq(sat(pk(x),2.6),420,2900); y=pk(y)+eq(rng.standard_normal(len(y)).astype(np.float32),500,3000)*.03
    else: y=eq(sat(pk(x),1.3),110,5200)  # a cloth mask over the mouth
    put(k,y)
# Too far off to make out: the same two voices with nothing left but the tune of it.
for a,b in (('talk5','talk0'),('talk7','talk8'),('talk3','talk4')): put('murmur',eq(np.concatenate([raw[a],np.zeros(int(.35*SR),np.float32),raw[b]]),120,620,3))
y=np.concatenate(out+[np.zeros(G,np.float32)]); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','64k','/home/claude/cornered/snd/talk.mp3'],input=y.tobytes()); json.dump(idx,open('talk.json','w'))
print({k:v[0][1] for k,v in idx.items()},round(len(y)/SR,1)); 
