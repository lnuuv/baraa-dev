# pose: hands to the front pockets, legs under the hips. body only, numpy
import sys,numpy as np
import os; HERE=os.path.dirname(os.path.abspath(__file__)); S=os.environ["FIGURE_WORK"]+"/"; sys.path.insert(0,HERE)
d=np.load(S+"weights2.npz",allow_pickle=False); V=d['V'];F=d['F'];WT=d['WT'];names=[str(n) for n in d['names']];HD=d['heads'];TL=d['tails'];PA=d['parent']
ix={n:i for i,n in enumerate(names)}
def swing(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def axis(u,t):
    u=np.array(u,float); u/=np.linalg.norm(u); K=np.array([[0,-u[2],u[1]],[u[2],0,-u[0]],[-u[1],u[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def ik(a,b,la,lb,pole):
    d_=b-a; D=np.linalg.norm(d_); D=min(D,(la+lb)*.999); u=d_/np.linalg.norm(d_); x=(la*la+D*D-lb*lb)/(2*D); h=np.sqrt(max(la*la-x*x,0)); p=np.array(pole,float); p-=u*(p@u); p/=np.linalg.norm(p); return a+u*x+p*h
def pose(t=1.):
    """world rotation and position of every bone; t 0 = as modelled, 1 = the final stance"""
    R=[np.eye(3)]*len(names); P=HD.copy()
    def put(n,rot,pos=None):
        i=ix[n]; R[i]=rot
        if pos is not None: P[i]=pos
        elif PA[i]>=0: p=PA[i]; P[i]=P[p]+R[p]@(HD[i]-HD[p])
    for n in ("hips","spine","chest","neck","head"): put(n,np.eye(3))
    for s,n in ((1,"L"),(-1,"R")):
        put("clavicle."+n,axis([0,s,0],np.radians(3.)*t))
        i=ix["arm."+n]; p=PA[i]; sh=P[p]+R[p]@(HD[i]-HD[p]); a,b=HD[i],HD[ix["forearm."+n]]; w=HD[ix["hand."+n]]; la=np.linalg.norm(b-a); lb=np.linalg.norm(w-b)
        w1=np.array([.156*s,-.107,.905]) if s>0 else np.array([.158*s,-.105,.900])
        we=w+(w1-w)*t; e0=HD[ix["forearm."+n]]; pole=np.array([s*.50,.90,0]); el=ik(sh,we,la,lb,pole); el=e0+(el-e0)*min(1,t*1.) if t<1 else el; el=sh+(el-sh)/np.linalg.norm(el-sh)*la
        R1=swing(b-a,el-sh); put("arm."+n,R1,sh); fd=we-el; R2=swing(R1@(w-b),fd)@R1; tw=axis(fd,s*np.radians(-18)*t); put("forearm."+n,tw@R2,el); hp=el+tw@R2@(w-b)
        hd=tw@R2@(TL[ix["hand."+n]]-w); tg=np.array([-.06*s,.17,-1.]); q=swing(hd,hd/np.linalg.norm(hd)*(1-t)+tg/np.linalg.norm(tg)*t+1e-9); put("hand."+n,axis(tg,s*np.radians(52)*t)@q@tw@R2,hp)
        i=ix["thigh."+n]; h=HD[i]; k=HD[ix["shin."+n]]; an=HD[ix["foot."+n]]; a1=np.array([.118*s,.03,an[2]+.0]) if s>0 else np.array([.112*s,.05,an[2]])
        an1=an+(a1-an)*t; L1=np.linalg.norm(k-h); L2=np.linalg.norm(an-k); kn=ik(h,an1,L1,L2,[.18*s,-1,0]); Rt=swing(k-h,kn-h); put("thigh."+n,Rt,h); Rs=swing(Rt@(an-k),an1-kn)@Rt; put("shin."+n,Rs,kn); put("foot."+n,axis([0,0,1],np.radians(-7*s)*t),kn+Rs@(an-k))
    return np.array(R),P
def skin(Vv,W,R,P):
    out=np.zeros_like(Vv)
    for i in range(len(names)):
        k=W[:,i]>0
        if k.any(): out[k]+=W[k,i:i+1]*((Vv[k]-HD[i])@R[i].T+P[i])
    return out
if __name__=="__main__":
    from lib3 import *
    R,P=pose(1.); W=skin(V,WT,R,P); print("feet",W[:,2].min(),"wrist",P[ix['hand.L']],"elbow",P[ix['forearm.L']]); np.savez(S+"posed.npz",V=W,R=R,P=P)
    T=tris(F); out=[]
    for a in (0,.7,1.57,3.14):
        c,s=np.cos(a),np.sin(a); Q=W@np.array([[c,-s,0],[s,c,0],[0,0,1]]).T; n=normals(Q*1000,T); px=np.c_[190+Q[:,0]*430,770-Q[:,2]*430]; tid,b,_=raster(px,Q[:,1],T,380,800); o=np.full((800,380,3),.2); on=tid>=0; nn=(n[T[tid[on]]]*b[on][...,None]).sum(1); o[on]=(np.clip(nn@np.array([-.45,-.75,.5]),0,1)*.8+.15)[:,None]*[.55,.6,.65]; out.append(o)
    save(S+"pose.png",np.hstack(out))
