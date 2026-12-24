import sys,numpy as np
import os; HERE=os.path.dirname(os.path.abspath(__file__)); S=os.environ["FIGURE_WORK"]+"/"
sys.path.insert(0,HERE); from marks import *
d=np.load(S+"body1.npz"); V=d['co']*1000; F=d['li'].reshape(-1,4); fs=d['fs']
fsv=np.zeros(len(V),int)
for k in (22,17,1,5,4,7,8,3,2): fsv[F[fs==k].ravel()]=k
head=np.where(V[:,2]>1430)[0]
# --- mesh landmarks: front-most vertex close to the picked spot
def pick(x,z,kind):
    c=head[np.isin(fsv[head],(17,22,3,2))]; c=c[V[c,1]<-60]
    if kind=='u': c=c[V[c,2]>1502.5]
    if kind=='l': c=c[V[c,2]<1502.4]
    e=np.hypot(V[c,0]-x,V[c,2]-z); near=c[e<e.min()+1.6]
    if kind in 'ul': near=near[(V[near,2]>1500)&(V[near,2]<1505)] if len(near[(V[near,2]>1500)&(V[near,2]<1505)]) else near
    return near[np.argmin(V[near,1]*0.6+np.hypot(V[near,0]-x,V[near,2]-z))]
names=[];idx=[]
for n,(x,z,k) in C.items(): names.append(n); idx.append(pick(x,z,k))
for n,(x,z,k) in H.items():
    names+= [n+'R',n+'L']; i=pick(x,z,k); m=V[i]*[-1,1,1]; idx+=[i,head[np.argmin(((V[head]-m)**2).sum(1))]]
for s,k in (('R',5),('L',4)):
    c=np.where(fsv==k)[0]
    for n,i in (('earT',np.argmax(V[c,2])),('earO',np.argmax(abs(V[c,0]))),('earB',np.argmin(V[c,2]))): names.append(n+s); idx.append(c[i])
idx=np.array(idx); X0=V[idx].copy(); N=len(names); ix={n:i for i,n in enumerate(names)}
pairs=[(ix[n],ix[n[:-1]+'L']) for n in names if n.endswith('R')]; mid=[ix[n] for n in C]
def rot(w):
    a=np.linalg.norm(w); 
    if a<1e-12: return np.eye(3)
    k=w/a; K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
C0=np.array([0,-60,1530.])
# camera space: x right, y down, z forward.  mesh x -> +x (his right is image-left), z up, y depth
AX=np.array([[1,0,0],[0,0,-1],[0,1,0]],float)
def proj(X,p,f): 
    q=(X-C0)@(rot(p[:3])@AX).T+[p[3]*100,p[4]*100,p[5]*100]; return f*q[:,:2]/q[:,2:]
views=[(P04,(268,290),2350.,1.0,1.0),(P05,(515,780),2000.,3.5,1.4),(P02,(178,150),1150.,1.6,1.4)]
obs=[]
for P,c,f,sig,_ in views:
    n=[k for k in P if k in ix]; obs.append((np.array([ix[k] for k in n]),np.array([P[k] for k in n],float)-c,f,sig,n))
loose={'mc','ub1','ub2','lt1','lt2','lb1','lb2','ut1','ut2','ulbot','lltop','llbot','ultop','mcrease','chin'}
sg=np.array([[14,9,14] if (n in loose or n[:-1] in loose) else ([7,8,8] if n.startswith('ear') else [6,5,6]) for n in names],float)
def res(q):
    X=q[:3*N].reshape(N,3); r=[((X-X0)/sg).ravel()]
    for v,(i,uv,f,sig,_) in enumerate(obs): r.append(((proj(X[i],q[3*N+6*v:3*N+6*v+6],f)-uv)/sig).ravel())
    for a,b in pairs: r.append((X[b]-X[a]*[-1,1,1])/0.9)
    r.append(X[mid,0]/0.7)
    return np.concatenate(r)
q=np.concatenate([X0.ravel()]+[np.array([0,0,0,0,0,z]) for z in (11.5,21.,19.)])
def solve(q,free,it):
    lam=1e-2; r=res(q); c=r@r
    for _ in range(it):
        J=np.empty((len(r),len(free)))
        for k,j in enumerate(free):
            h=1e-4 if j>=3*N else 1e-2; p=q.copy(); p[j]+=h; J[:,k]=(res(p)-r)/h
        A=J.T@J; g=J.T@r
        for _ in range(6):
            s=np.linalg.solve(A+lam*np.diag(np.diag(A)+1e-9),-g); p=q.copy(); p[free]+=s; r2=res(p); c2=r2@r2
            if c2<c: q,r,lam=p,r2,lam*.3; done=c-c2<1e-4*c; c=c2; break
            lam*=5
        else: break
        if done: break
    return q,c
cam=np.arange(3*N,3*N+18); q,c=solve(q,cam,40); print("cameras only",c)
q,c=solve(q,np.arange(len(q)),25); print("all",c)
# the face's overall proportions become the new starting point, so only the finer differences stay penalised
rig=np.array([k for k,n in enumerate(names) if not (n in loose or n[:-1] in loose)])
for rnd in range(2):
    Xc=q[:3*N].reshape(N,3); k=1.0
    A=np.c_[X0[rig]*[1,1,1],np.ones(len(rig))]; M,*_=np.linalg.lstsq(np.r_[A,1e1*np.eye(4)],np.r_[Xc[rig],1e1*np.eye(4)[:,:3]],rcond=None)
    X0=np.c_[X0,np.ones(N)]@M; sg=sg*0.75
    q,c=solve(q,np.arange(len(q)),25); print("refine",rnd,c)
X0=V[idx].copy()
X=q[:3*N].reshape(N,3); X=np.array(X)
for v,(i,uv,f,sig,n) in enumerate(obs):
    p=q[3*N+6*v:3*N+6*v+6]; e=np.hypot(*(proj(X[i],p,f)-uv).T); fw=(rot(p[:3])@AX).T@[0,0,1.]
    print("view",v,"rms px",round(np.sqrt((e**2).mean()),2),"max",[(n[k],round(e[k],1)) for k in np.argsort(-e)[:5]],"dist mm",round(p[5]*100),"yaw",round(np.degrees(np.arctan2(fw[0],fw[1])),1),"pitch",round(np.degrees(np.arcsin(-fw[2])),1))
D=X-X0
for n in ('nasion','ntip','subn','chin','eoR','eiR','alaR','mcR','ulbot','lltop','llbot','earTR','earOR','earBR'): print(n,np.round(X0[ix[n]],1),"->",np.round(X[ix[n]],1),"d",np.round(D[ix[n]],1))
np.savez(S+"fit.npz",X0=X0,X=X,idx=idx,names=np.array(names),cams=q[3*N:].reshape(3,6),f=np.array([o[2] for o in obs]),c=np.array([v[1] for v in views],float))
