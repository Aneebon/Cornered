# Blood shapes, one channel. The value says how early blood gets to a spot: raise the cut and it shrinks, lower it and it spreads.
import numpy as np,cv2
from scipy.ndimage import distance_transform_edt as edt
S=512; B=2048; K=B//S; O='../tex/blood.webp'
st=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
G=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
def fb(n,seed,o=6,p=.55,s=B):
    r=np.random.default_rng(seed); x=sum(cv2.resize(r.random((max(2,int(n*2**k)+1),max(2,int(n*2**k)+1))).astype(np.float32),(s,s),interpolation=cv2.INTER_CUBIC)*p**k for k in range(o)); return (x-x.min())/(x.max()-x.min())
yy,xx=np.mgrid[0:B,0:B].astype(np.float32)/B*2-1
sheet=np.zeros((4*S,4*S),np.float32)
def put(i,F): y,x=(i//4)*S,(i%4)*S; f=cv2.resize(F.astype(np.float32),(S,S),interpolation=cv2.INTER_AREA); f[:3]=f[-3:]=0; f[:,:3]=f[:,-3:]=0; sheet[y:y+S,x:x+S]=np.clip(f,0,1)
_n=fb(13,900,5,.6)
def field(mask,inn=.10,out=.02): # .5 at the edge; rises inwards over inn of the tile, falls outwards over out
    d=edt(mask>.5)/B; e=edt(mask<=.5)/B; return np.where(mask>.5,.5+.5*np.clip(d/inn,0,1)**.6*(.42+.72*_n),.5-.5*np.clip(e/out,0,1)).astype(np.float32)
fill=lambda m,x,y,rx,ry,a,v=1.:cv2.ellipse(m,(int((x+1)/2*B*16),int((y+1)/2*B*16)),(max(8,int(rx/2*B*16)),max(8,int(ry/2*B*16))),float(np.degrees(a)),0,360,v,-1,cv2.LINE_AA,4)
def tear(m,x,y,r,a,asp): # a drop that hit at a slant: round head, tail away from where it came from
    fill(m,x,y,r*asp**.35,r,a); n=14
    for k in range(1,n): t=k/n; q=r*(1-t)**1.15*.9; fill(m,x+np.cos(a)*r*asp*1.25*t,y+np.sin(a)*r*asp*1.25*t,max(q,r*.10),max(q,r*.10),a)
# ---- 0-2: pools. A front that creeps outward unevenly, quicker along dips in the floor.
def pool(i,seed):
    a=fb(2.2,seed,3); b=fb(5,seed+1,4); c=fb(16,seed+2,3); wx=xx+(fb(3,seed+3,3)-.5)*.42; wy=yy+(fb(3,seed+4,3)-.5)*.42; r=np.hypot(wx,wy*(1.0+.12*(seed%3-1)))
    lim=.60+.34*(a-.5)*2*.62+.20*(b-.5)+.035*(c-.5); F=1-.5*r/np.maximum(lim,.2); F*=st(1.0,.93,np.maximum(abs(xx),abs(yy))); m=F>.5
    n,l=cv2.connectedComponents(m.astype(np.uint8)); keep=l==l[B//2,B//2]; F=np.where(m&~keep,.49-.2*(F-.5),F)
    from scipy.ndimage import binary_fill_holes as fillh, binary_opening as op
    z=512; f=cv2.resize(F.astype(np.float32),(z,z),interpolation=cv2.INTER_AREA); E=np.zeros((z,z),np.float32) # no holes at any moment of the spreading, no fuzzy rims
    for q in np.linspace(.42,1,117): E=np.where(fillh(f>q),q,E)
    E=G(cv2.resize(E,(B,B),interpolation=cv2.INTER_CUBIC),14); k=fillh(E>.5); d=edt(k)/B; e=edt(~k)/B; put(i,np.where(k,np.maximum(E,.5+np.clip(d*3.2,0,.10)),.5-np.clip(e*9,0,.5)))
for i,s in enumerate((11,32,57)): pool(i,s)
# ---- 3: a smear where a body slid or a hand dragged
def smear():
    g=np.random.default_rng(3); m=np.zeros((B,B),np.float32); s=fb(1,9,1); n=cv2.resize(g.random((B//10,3)).astype(np.float32),(B,B),interpolation=cv2.INTER_CUBIC); n2=cv2.resize(g.random((B//4,5)).astype(np.float32),(B,B),interpolation=cv2.INTER_CUBIC)
    w=.36*st(-1.0,-.55,xx)*(1-.55*st(-.4,.95,xx))+.16*(fb(4,5,4)-.5); body=st(w,w-.10,abs(yy+(fb(2,6,2)-.5)*.2)); fade=st(.92,-.35,xx)*st(-.93,-.75,xx+.25*(fb(5,7,3)-.5)); q=body*(.30+.75*n*.6+.75*n2*.4)*fade
    m=(G(q,2)>.33).astype(np.float32); put(3,field(m,.05,.012))
smear()
# ---- 4-7: what goes on through and hits the wall behind
def blobs(m,g,n,R,size,squash=1,cx=0,cy=0,lo=.10):
    for _ in range(n): r=abs(g.normal(0,R)); a=g.uniform(0,6.283); s=size*g.lognormal(0,.55)*(1-.55*min(1,r/(R*2.6))); fill(m,cx+np.cos(a)*r,cy+np.sin(a)*r*squash,s*g.uniform(.8,1.5),s,a)
def spatter(i,seed,off=(0,0),core=.16,n=620,squash=1.,spin=0.,mist=2600):
    g=np.random.default_rng(seed); m=np.zeros((B,B),np.float32); cx,cy=off; lob=g.uniform(0,6.283,5); amp=g.uniform(.35,1,5)
    q=np.zeros((B,B),np.float32); blobs(q,g,46,core*.62,core*.26,squash,cx,cy); q=G(q,B*.0075)+.62*(fb(11,seed+5,6,.68)-.5); q=np.where(np.hypot(xx-cx,(yy-cy)/squash)<core*3,q,0)*(G(q,B*.02)>.12); m=np.maximum(m,(q>.42).astype(np.float32))
    # holes and thin places in the heavy part
    m*=1-(st(.70,.74,fb(26,seed+6,3))*st(core*.45,core*1.3,np.hypot(xx-cx,yy-cy))>.5)
    for _ in range(n):
        k=g.integers(0,5); a=lob[k]+g.normal(0,.42/amp[k]) if g.random()<.72 else g.uniform(0,6.283); r=core*.55+g.exponential(.21*(.6+.7*amp[k])); 
        if r>.93: continue
        s=.0062*g.lognormal(0,.72)*(1.15-.55*r); s=min(s,.036); asp=1+min(5,r*g.uniform(1.6,6.5)); x=cx+np.cos(a)*r; y=cy+np.sin(a)*r*squash
        if max(abs(x),abs(y))>.93: continue
        tear(m,x,y,s,np.arctan2(np.sin(a)*squash,np.cos(a)),asp if g.random()<.7 else 1.1)
    for _ in range(int(9+g.integers(0,7))): # long fingers thrown out of the middle
        a=lob[g.integers(0,5)]+g.normal(0,.35); L=core*g.uniform(1.3,2.9); w=.010*g.lognormal(0,.4); 
        for t in np.linspace(.3,1,60): z=w*(1.25-t)*(1+.35*np.sin(t*23+a*5)); fill(m,cx+np.cos(a)*L*t,cy+np.sin(a)*L*t*squash,z,z,0)
        fill(m,cx+np.cos(a)*L*1.05,cy+np.sin(a)*L*1.05*squash,w*1.0,w*.7,a)
    for _ in range(mist): a=g.uniform(0,6.283) if g.random()<.4 else lob[g.integers(0,5)]+g.normal(0,.6); r=core*.7+g.exponential(.17); s=.0022*g.lognormal(0,.45); x,y=cx+np.cos(a)*r,cy+np.sin(a)*r*squash; (max(abs(x),abs(y))<.95) and fill(m,x,y,s,s,0)
    put(i,field(m,.055,.010))
spatter(4,41); spatter(5,77,core=.21,n=760); spatter(6,103,off=(-.08,.05),core=.13,n=800,mist=3400); spatter(7,210,core=.18,n=520,squash=.72)
# ---- 8-9: thrown along the floor, away from the shot (towards +x of the tile)
def cast(i,seed):
    g=np.random.default_rng(seed); m=np.zeros((B,B),np.float32); q=np.zeros((B,B),np.float32)
    for _ in range(34): t=abs(g.normal(0,.22)); s=.052*g.lognormal(0,.5)*(1-t); fill(q,-.66+t,g.normal(0,.05+.16*t),s*1.5,s,g.normal(0,.3))
    m=np.maximum(m,(G(q,B*.007)+.60*(fb(12,seed+4,6,.68)-.5)*(G(q,B*.02)>.12)>.42).astype(np.float32))
    for _ in range(520): r=.12+g.exponential(.40); a=g.normal(0,.27); s=min(.03,.0072*g.lognormal(0,.75)*(1.2-.5*min(1,r))); x=-.72+np.cos(a)*r; y=np.sin(a)*r; (max(abs(x),abs(y))<.92) and tear(m,x,y,s,a,1+r*g.uniform(1.2,4))
    for _ in range(1500): r=.05+g.exponential(.42); a=g.normal(0,.36); s=.0023*g.lognormal(0,.4); x,y=-.72+np.cos(a)*r,np.sin(a)*r; (max(abs(x),abs(y))<.95) and fill(m,x,y,s,s,0)
    put(i,field(m,.05,.010))
cast(8,301); cast(9,388)
# ---- 10-11: runs down a wall, from the top of the tile. They start together and stop where they run dry.
def runs(i,seed,n):
    g=np.random.default_rng(seed); F=np.zeros((B,B),np.float32); xs=np.sort(g.uniform(-.62,.62,n))
    for k in range(n):
        L=g.uniform(.35,1.78)*(1-.35*abs(xs[k])); w=g.uniform(.009,.021)*(.7+.5*L/1.78); x=xs[k]; wob=g.uniform(0,6.283); drift=0
        N=int(L*B/2/5)
        for j in range(N):
            t=j/N; y=-.95+L*t; drift+=g.normal(0,.0011)-.02*drift; ww=w*(1-.42*t)*(1+.16*np.sin(t*17+wob)+.10*np.sin(t*41+wob*2)); ww=ww if t<.94 else w*(.60+.75*np.sin((t-.94)/.06*3.1416))
            v=1-.46*(y+.95)/1.9; q=int(ww*B/2)+14; cx,cy=int((x+drift+1)/2*B),int((y+1)/2*B); x0,x1=max(0,cx-q),min(B,cx+q)
            row=np.abs(np.arange(x0,x1)-(x+drift+1)/2*B); p=np.clip((ww*B/2-row)/9+.5,0,1); h=min(B,cy+6); F[cy:h,x0:x1]=np.maximum(F[cy:h,x0:x1],p*v)
    put(i,G(F,2.0))
runs(10,5,11); runs(11,29,7)
# ---- 12-13: drops that fell by themselves, with their crowns
def drops(i,seed,n,big):
    g=np.random.default_rng(seed); m=np.zeros((B,B),np.float32)
    for k in range(n):
        x,y=(0,0) if n==1 else (g.normal(0,.36),g.normal(0,.36)); r=big*(1 if n==1 else g.uniform(.35,1)); 
        if max(abs(x),abs(y))+r*1.6>.92: continue
        th=np.linspace(0,6.283,220,endpoint=False); e=np.zeros(220); 
        for f in range(2,34): e+=g.normal(0,1)*np.sin(f*th+g.uniform(0,6.28))*(.030 if f<5 else .014)*(1+.6*np.sin(th+k))
        e=1+e+.05*np.maximum(0,np.sin(th*17+3*np.sin(th*2)))*g.random(220); sq=g.uniform(.86,1); p=np.stack([(x+np.cos(th)*r*e+1)/2*B,(y+np.sin(th)*r*e*sq+1)/2*B],1); cv2.fillPoly(m,[np.int32(p*16)],1.,cv2.LINE_AA,4)
        for q in range(int(g.integers(4,12))): a=g.uniform(0,6.283); u=r*g.uniform(1.35,2.3); s=r*g.uniform(.03,.10); (max(abs(x+np.cos(a)*u),abs(y+np.sin(a)*u))<.94) and fill(m,x+np.cos(a)*u,y+np.sin(a)*u,s*1.5,s,a)
    put(i,field(m,.09,.012))
drops(12,8,1,.40); drops(13,15,15,.13)
# ---- 14: a boot print, toe towards the top
def boot():
    m=np.zeros((B,B),np.float32); sole=np.zeros((B,B),np.float32); P=[(.02,-.88),(.17,-.84),(.27,-.70),(.31,-.48),(.29,-.24),(.20,-.02),(.17,.18),(.19,.36),(.24,.56),(.21,.76),(.10,.88),(-.04,.89),(-.17,.80),(-.23,.62),(-.22,.42),(-.19,.20),(-.21,-.02),(-.26,-.24),(-.28,-.48),(-.24,-.70),(-.12,-.85)]
    p=np.array([[(x+1)/2*B,(y+1)/2*B] for x,y in P]); cv2.fillPoly(sole,[np.int32(p)],1.); sole=(G(sole,22)>.5).astype(np.float32); inner=edt(sole>.5)/B
    arch=(yy>.02)&(yy<.30); u=(yy*9.5+np.abs(xx-.02)*5.0)%1; lug=((u>.30)&(inner>.012)&~arch).astype(np.float32); rim=((inner>.0)&(inner<.011)&~arch).astype(np.float32); t=np.maximum(lug,rim)*(abs(xx-.02)>.016); t=t*(fb(16,70,4)>.30)*(fb(4,71,3)>.10); put(14,field(t,.016,.008))
boot()
# ---- 15: the big wet slap where a body lands
def slap():
    g=np.random.default_rng(66); m=np.zeros((B,B),np.float32); q=np.zeros((B,B),np.float32); blobs(q,g,70,.20,.07); m=np.maximum(m,(G(q,B*.009)+.66*(fb(10,67,6,.68)-.5)*(G(q,B*.02)>.12)>.40).astype(np.float32))
    for _ in range(420): a=g.uniform(0,6.283); r=.30+g.exponential(.16); s=min(.03,.0085*g.lognormal(0,.6)); x,y=np.cos(a)*r,np.sin(a)*r; (max(abs(x),abs(y))<.92) and tear(m,x,y,s,a,1+r*g.uniform(1,5))
    put(15,field(m,.09,.012))
slap()
u=(np.clip(sheet,0,1)*255).astype(np.uint8); cv2.imwrite(O,u,[cv2.IMWRITE_WEBP_QUALITY,84])
import os; print(os.path.getsize(O)//1024,'KB')
# preview: as it would look thresholded
t=st(.5,.75,sheet)[...,None]; a=st(.485,.515,sheet)[...,None]; c=np.array([20,16,120])*(1-t)+np.array([6,5,38])*t; cv2.imwrite('/tmp/blood.jpg',np.uint8(np.array([178,186,184])*(1-a)+c*a))
