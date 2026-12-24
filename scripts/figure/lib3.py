import numpy as np, OpenImageIO as oiio
def load(p):
    i=oiio.ImageInput.open(p); a=i.read_image("float"); i.close(); return np.asarray(a)[...,:3].copy()
def save(p,a):
    a=np.clip(a,0,1).astype(np.float32); h,w=a.shape[:2]; c=1 if a.ndim==2 else a.shape[2]
    o=oiio.ImageOutput.create(p); o.open(p,oiio.ImageSpec(w,h,c,"uint8")); o.write_image(np.ascontiguousarray(a.reshape(h,w,c))); o.close()
def tris(F): return np.r_[F[:,[0,1,2]],F[:,[0,2,3]]]
def normals(V,T):
    n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); N=np.zeros_like(V)
    for k in range(3): np.add.at(N,T[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def raster(P,z,T,w,h,chunk=4000):
    """P: Nx2 pixel positions, z depth (smaller = nearer). returns tri id (-1) and barycentrics"""
    a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]]; area=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b[:,1]-a[:,1])
    x0=np.maximum(np.floor(np.minimum(np.minimum(a[:,0],b[:,0]),c[:,0])-.5),0).astype(int); x1=np.minimum(np.ceil(np.maximum(np.maximum(a[:,0],b[:,0]),c[:,0])+.5),w-1).astype(int)
    y0=np.maximum(np.floor(np.minimum(np.minimum(a[:,1],b[:,1]),c[:,1])-.5),0).astype(int); y1=np.minimum(np.ceil(np.maximum(np.maximum(a[:,1],b[:,1]),c[:,1])+.5),h-1).astype(int)
    ok=(abs(area)>1e-9)&(x1>=x0)&(y1>=y0); ids=np.where(ok)[0]
    ww=x1[ids]-x0[ids]+1; hh=y1[ids]-y0[ids]+1; n=ww*hh
    zb=np.full(w*h,np.inf); tid=np.full(w*h,-1); bar=np.zeros((w*h,3))
    order=np.argsort(n); ids,ww,hh,n=ids[order],ww[order],hh[order],n[order]; s=0
    while s<len(ids):
        e=s; tot=0
        cs=np.cumsum(n[s:s+200000]); e=s+max(1,np.searchsorted(cs,2_000_000))
        k=np.repeat(np.arange(s,e),n[s:e]); off=np.arange(len(k))-np.repeat(np.r_[0,np.cumsum(n[s:e])[:-1]],n[s:e])
        t=ids[k]; px=x0[t]+off%ww[k]; py=y0[t]+off//ww[k]; X=px+.5; Y=py+.5
        w0=((b[t,0]-X)*(c[t,1]-Y)-(c[t,0]-X)*(b[t,1]-Y))/area[t]; w1=((c[t,0]-X)*(a[t,1]-Y)-(a[t,0]-X)*(c[t,1]-Y))/area[t]; w2=1-w0-w1
        m=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6); t,w0,w1,w2=t[m],w0[m],w1[m],w2[m]; q=py[m]*w+px[m]
        zz=w0*z[T[t,0]]+w1*z[T[t,1]]+w2*z[T[t,2]]
        o=np.lexsort((zz,q)); q,zz,t,w0,w1,w2=q[o],zz[o],t[o],w0[o],w1[o],w2[o]
        f=np.r_[True,q[1:]!=q[:-1]]; q,zz,t,w0,w1,w2=q[f],zz[f],t[f],w0[f],w1[f],w2[f]
        g=zz<zb[q]; q=q[g]; zb[q]=zz[g]; tid[q]=t[g]; bar[q]=np.c_[w0[g],w1[g],w2[g]]; s=e
    return tid.reshape(h,w),bar.reshape(h,w,3),zb.reshape(h,w)
def rot(w):
    a=np.linalg.norm(w)
    if a<1e-12: return np.eye(3)
    k=w/a; K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
C0=np.array([0,-60,1530.]); AX=np.array([[1,0,0],[0,0,-1],[0,1,0]],float)
def cam(X,p,f,c):
    q=(X-C0)@(rot(p[:3])@AX).T+p[3:]*100; return f*q[:,:2]/q[:,2:]+c,q[:,2]
def rbf(P,D,Q,lam=.5,far=None):
    """smooth 3D displacement through points P (value D), evaluated at Q"""
    K=np.linalg.norm(P[:,None]-P[None],axis=2); n=len(P); A=np.c_[np.ones(n),P/100]
    l=lam if np.ndim(lam) else np.full(n,lam)
    M=np.block([[-K-np.diag(l)*1.0,A],[A.T,np.zeros((4,4))]]); w=np.linalg.solve(M,np.r_[D,np.zeros((4,3))])
    out=np.empty_like(Q)
    for s in range(0,len(Q),4000):
        q=Q[s:s+4000]; out[s:s+4000]=-np.linalg.norm(q[:,None]-P[None],axis=2)@w[:n]+np.c_[np.ones(len(q)),q/100]@w[n:]
    return out
