import numpy as np,cv2,json,sys,struct,base64
i=sys.argv[1]; J=json.load(open(f's{i}.json')); f=open(f's{i}.in','rb'); H=np.fromfile(f,np.uint32,12); nV,nS,nT,nL,nX,nC,nP,W,HH,nWin,GW,GH=[int(x) for x in H]
f.seek(48+nV*12+nS*8+nT*12+nT+768*4+nL*36+12+nWin*44+3*GW*GH*2+nL); T=np.fromfile(f,np.uint32,nX); nR=nX+nC+nP; a=np.fromfile(f's{i}.out',np.float32).reshape(6,nR,3); D,G,DD,GD,FD,FG=a
O='../lm/'; M=np.zeros(W*HH,np.uint8); M[T]=1; M=M.reshape(HH,W)
def atlas(x): o=np.zeros((W*HH,x.shape[1]),np.float32); o[T]=x; return o.reshape(HH,W,-1)
gi=atlas(np.c_[G[:nX],GD[:nX],FG[:nX]]); w=M.astype(np.float32); k=1.1 # smooth only the bounce light, inside each chart
bl=lambda x:cv2.GaussianBlur(x,(5,5),k)
gi=np.dstack([bl(gi[:,:,j]*w) for j in range(9)])/np.maximum(bl(w),1e-4)[...,None]*w[...,None]
C=atlas(D[:nX])+gi[:,:,:3]; Q=atlas(DD[:nX])+gi[:,:,3:6]; F=atlas(FD[:nX])+gi[:,:,6:]; lum=C@np.array([.3,.5,.2],np.float32); Q=Q/np.maximum(lum,1e-5)[...,None]; F=np.clip(F/np.maximum(lum,1e-5)[...,None],0,1); F/=np.maximum(F.sum(2,keepdims=True),1)
m=M.copy()
for _ in range(4): # bleed edges outwards so filtering never picks up black
    w=m.astype(np.float32); kk=np.ones((3,3),np.float32); n=cv2.filter2D(w,-1,kk); new=(m==0)&(n>0)
    for X in(C,Q,F): s=np.dstack([cv2.filter2D(X[:,:,j]*w,-1,kk) for j in range(3)]); X[new]=s[new]/n[new][:,None]
    m[new]=1
mx=float(np.percentile(C[M>0],99.97)); r=np.random.default_rng(1); e=np.clip(C/mx,0,1)**(1/3)*255; e=np.clip(e+r.random(e.shape)-.0,0,255).astype(np.uint8); e[m==0]=int(e[m>0].mean())
cv2.imwrite(O+f's{i}_c.webp',e[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,93]); d=np.clip(Q*.5+.5,0,1); d[m==0]=.5; d=(cv2.resize(d,(W//2,HH//2),interpolation=cv2.INTER_AREA)*255).astype(np.uint8); cv2.imwrite(O+f's{i}_d.webp',d[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,90]); F[m==0]=0; F=(cv2.resize(F,(W//2,HH//2),interpolation=cv2.INTER_AREA)*255).astype(np.uint8); cv2.imwrite(O+f's{i}_f.webp',F[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,86])
v=slice(nX,nX+nC); C=D[v]+G[v]; lum=C@np.array([.3,.5,.2],np.float32)+1e-6; Q=(DD[v]+GD[v])/lum[:,None]; s=C.sum(1)+1e-6; vm=float(np.percentile(s,99.9)); y=(np.clip(s/vm,0,1)**.5*65535).astype(np.uint16); ch=np.clip(C[:,[0,2]]/s[:,None]*255,0,255).round().astype(np.uint8); q=np.clip(np.round(Q*127),-127,127).astype(np.int8)
fv=np.clip((FD[v]+FG[v])/lum[:,None],0,1); fv/=np.maximum(fv.sum(1,keepdims=True),1); fv=(fv*255).round().astype(np.uint8)
p=slice(nX+nC,nR); pr=G[p]; pl=(pr@np.array([.3,.5,.2],np.float32)).reshape(-1,12).sum(1)+1e-7; pf=np.clip(FG[p].reshape(-1,12,3).sum(1)/pl[:,None],0,1); pf/=np.maximum(pf.sum(1,keepdims=True),1); pf=(pf*255).round().astype(np.uint8); pm=float(pr.max()); pb=(np.clip(pr/pm,0,1)**.5*255).round().astype(np.uint8)
b=struct.pack('<4I4f',J['stamp'],nC,J['cells'],0,mx,vm,pm,0)+y.tobytes()+ch[:,0].tobytes()+ch[:,1].tobytes()+q[:,0].tobytes()+q[:,1].tobytes()+q[:,2].tobytes()+pb.tobytes()+fv.tobytes()+pf.tobytes(); open(O+f's{i}.bin.json','w').write('{"base64":"'+base64.b64encode(b).decode()+'"}')
import os; print('max',mx,vm,pm,'mean',C.mean(0),[(x,os.path.getsize(O+x)//1024) for x in sorted(os.listdir(O))])
