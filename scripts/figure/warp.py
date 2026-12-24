import sys,numpy as np
import os; HERE=os.path.dirname(os.path.abspath(__file__)); S=os.environ["FIGURE_WORK"]+"/"
sys.path.insert(0,HERE); from marks import *; from lib3 import *
d=np.load(S+"body1.npz"); V=d['co']*1000; F=d['li'].reshape(-1,4); fs=d['fs']
fsv=np.zeros(len(V),int)
for k in (22,17,1,5,4,7,8,3,2): fsv[F[fs==k].ravel()]=k
f=np.load(S+"fit.npz"); X0,X,names,cams,fl,cc=f['X0'],f['X'],list(f['names']),f['cams'],f['f'],f['c']
hd=np.where(V[:,2]>1340)[0]; keep=np.full(len(V),-1); keep[hd]=np.arange(len(hd)); hf=F[(keep[F]>=0).all(1)]; HF=keep[hf]; T=tris(HF); H=V[hd]; hs=fsv[hd]
# the lower lip and jaw side of the mouth line
corner=X0[names.index('mcR')]; cx=abs(corner[0])
import heapq
nb=[[] for _ in range(len(H))]
for q in HF:
    for i in range(4): nb[q[i]].append(q[(i+1)%4]); nb[q[(i+1)%4]].append(q[i])
nb=[sorted(set(x)) for x in nb]
fv=[[] for _ in range(len(H))]
for k,q in enumerate(HF):
    for i in q: fv[i].append(k)
def edgeloop(start,sgn):
    """follows the edge loop through quads, starting sideways from a vertex of the midline"""
    v=start; nxt=max(nb[v],key=lambda j:sgn*(H[j,0]-H[v,0])); out=[v,nxt]
    while len(out)<80:
        a,b_=out[-2],out[-1]
        if len(nb[b_])!=4: break
        fa=[k for k in fv[b_] if a in HF[k]]; side=set(np.concatenate([HF[k] for k in fa])); c=[j for j in nb[b_] if j not in side]
        if len(c)!=1 or c[0] in out: break
        out.append(c[0])
    return out
near=lambda y,z:int(np.argmin(np.hypot(np.hypot(H[:,1]-y,H[:,2]-z),H[:,0]*3)))
def halves(y,z):
    """the ring of edges round the mouth, cut at the two corners into its upper and lower half"""
    v=near(y,z); r=edgeloop(v,-1); l=edgeloop(v,1); r=r[:1+int(np.argmin(H[r[:45],0]))]; l=l[:1+int(np.argmax(H[l[:45],0]))]
    q=np.array(r[::-1]+l[1:]); print("half",len(q),"middle",np.round(H[v],1),"ends",np.round(H[q[0]],1),np.round(H[q[-1]],1)); return q
LU=halves(-151.2,1502.8); LL=halves(-150.9,1501.3)
def geo(src):
    dd=np.full(len(H),1e9); h=[(0.,int(v)) for v in src]; dd[src]=0; heapq.heapify(h)
    while h:
        e,v=heapq.heappop(h)
        if e>dd[v]: continue
        for j in nb[v]:
            t_=e+float(np.linalg.norm(H[j]-H[v]))
            if t_<dd[j]: dd[j]=t_; heapq.heappush(h,(t_,j))
    return dd
mid_=lambda q:q[(abs(H[q,0])<26)]
df=geo(mid_(LU))-geo(mid_(LL)); low=np.clip(df/9+.5,0,1); low=low*low*(3-2*low)
up_only={'ub1','ub2','ulbot','ut1','ut2','ultop'}; lo_only={'lt1','lt2','lltop','lb1','lb2','llbot'}
base=lambda n:n if n in C else n[:-1]
iu=[i for i,n in enumerate(names) if base(n) not in lo_only]; il=[i for i,n in enumerate(names) if base(n) not in up_only]
# anchors: the neck stays where it is, the skull keeps its form (only its general size follows)
rg=np.random.default_rng(3)
nk=np.where(H[:,2]<1432)[0]; nk=nk[rg.permutation(len(nk))[:60]]
D=X-X0
sk=np.where((H[:,2]>1640)|((H[:,1]>0)&(H[:,2]>1500)))[0]; sk=sk[rg.permutation(len(sk))[:50]]
wx=(X[names.index('earTL')][0]-X[names.index('earTR')][0])/(X0[names.index('earTL')][0]-X0[names.index('earTR')][0]); print("skull width factor",round(wx,3))
up=np.clip((H[sk,2]-1590)/94,0,1)
Dsk=np.c_[H[sk,0]*(wx-1-.03*up),np.zeros(len(sk)),-13*up**1.3]
ex_p=[H[nk],H[sk]]; ex_d=[np.zeros((len(nk),3)),Dsk]
region=None and (np.isin(hs,(22,17)))&(H[:,2]>1452)&(H[:,1]<-15)&(abs(H[:,0])<80)
# nothing of the neck: below the jaw line, surface facing down or back
def build(cp,cd):
    P=np.vstack(ex_p+([cp] if len(cp) else [])); DD=np.vstack(ex_d+([cd] if len(cd) else [])); l=np.r_[np.full(len(nk)+len(sk),2.),np.full(len(cp),1.5)]
    a=rbf(np.r_[X0[iu],P],np.r_[D[iu],DD],H,np.r_[np.full(len(iu),.3),l]); b=rbf(np.r_[X0[il],P],np.r_[D[il],DD],H,np.r_[np.full(len(il),.3),l])
    return H+a*(1-low[:,None])+b*low[:,None]
W=build([],[])
# the jaw: a fixed chain of points along the lower edge of the face, slid only across the outline seen in the photos
JAW=[(-69.5,1520),(-66.5,1506),(-62.5,1492),(-55,1480.5),(-46,1472),(-36,1464),(-25,1458),(-12,1455)]
cand=np.where(np.isin(hs,(17,22))&(H[:,1]<-20)&(H[:,2]>1448)&(H[:,2]<1530))[0]
jr=[]
for x,z in JAW:
    e=np.hypot(H[cand,0]-x,H[cand,2]-z); n=cand[e<e.min()+1.2]; jr.append(n[np.argmin(e[e<e.min()+1.2])])
jr=np.array(jr); jl=np.array([np.argmin(((H-H[j]*[-1,1,1])**2).sum(1)) for j in jr])
def arc(P): l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; return l/l[-1],l
def along(P,s): a,_=arc(P); return np.c_[np.interp(s,a,P[:,0]),np.interp(s,a,P[:,1])]
OUT={0:(np.array([(143,360),(149,380),(158,400),(171,420),(187,438),(202,454),(216,464),(231,471),(250,476),(268,477)],float),
        np.array([(402,350),(396,372),(380,397),(362,416),(343,434),(325,450),(308,464),(290,473.5),(268,477)],float),1.),
     2:(np.array([(126,198),(133,212),(146,223),(163,231),(183,234)],float),np.array([(231,183),(229,192),(224,206),(217,217),(203,228),(183,234)],float),.45)}
ch=names.index('chin'); chv=np.argmin(((H-X0[ch])**2).sum(1)); acc=np.zeros((len(jr),3))
for it in range(5):
    tot=np.zeros((len(jr),3)); wt=0; off=[]
    for v,(ER,EL,w) in OUT.items():
        R=rot(cams[v][:3])@AX
        for side,chain,E in ((1,jr,ER),(-1,jl,EL)):
            p2,z=cam(W[np.r_[chain,chv]],cams[v],fl[v],cc[v]); sa,_=arc(p2); tg=along(E,sa)[:-1]
            t=np.gradient(along(E,np.linspace(0,1,41)),axis=0); t=np.c_[np.interp(sa[:-1],np.linspace(0,1,41),t[:,0]),np.interp(sa[:-1],np.linspace(0,1,41),t[:,1])]; t/=np.linalg.norm(t,axis=1,keepdims=True)
            n2=np.c_[-t[:,1],t[:,0]]; e=((tg-p2[:-1])*n2).sum(1)/(fl[v]/z[:-1]); mv=(np.c_[n2*e[:,None],np.zeros(len(e))]@R); mv=mv*[side,1,1]; tot+=mv*w; off.append(abs(e)*(w>.9)); 
            if side==1: wt+=2*w
    acc+=tot/wt*.9
    cp=np.r_[H[jr],H[jl]]; cd=np.r_[acc,acc*[-1,1,1]]
    W=build(cp,cd); print("jaw outline off by mm",round(float(np.mean(off[0]+off[1]))/2,2))
# exact edges: the lips' and lids' own vertex loops are laid on the lines drawn on the main photo
jawp,jawd=cp,cd
FS=d['fs'][(keep[F]>=0).all(1)]
def between(a,b):
    A=np.zeros(len(H),bool);B=np.zeros(len(H),bool)
    A[HF[np.isin(FS,a)].ravel()]=1; B[HF[np.isin(FS,b)].ravel()]=1; return np.where(A&B)[0]
er=between([3],[17]); el_=between([2],[17]); print("loops",len(LU),len(LL),len(er),len(el_))
def onphoto(vs,pts,s,v=0):
    """moves vertices sideways only, so that they appear at the given place of the curve"""
    q=np.array(pts,float); tg=along(q,s); p2,z=cam(W[vs],cams[v],fl[v],cc[v]); R=rot(cams[v][:3])@AX
    return W[vs]-H[vs]+(np.c_[(tg-p2)/(fl[v]/z)[:,None],np.zeros(len(vs))]@R)
def chain(vs): o=np.argsort(H[vs,0]); vs=vs[o]; return vs,arc(H[vs][:,[0,2]])[0]
up_v,up_s=LU,arc(H[LU])[0]; lo_v,lo_s=LL,arc(H[LL])[0]
vu=[];vl=[]
for x in np.linspace(-cx+3,cx-3,13):
    for lst,zz in ((vu,np.interp(abs(x),[0,7,17,24,cx],[1511.2,1511.8,1507.4,1504.6,1502.6])),(vl,np.interp(abs(x),[0,9,18,24,cx],[1492.2,1492.8,1495.4,1498.2,1501]))):
        c=np.where((H[:,1]<-130)&((low<.5) if lst is vu else (low>.5)))[0]; lst.append(c[np.argmin(np.hypot(H[c,0]-x,H[c,2]-zz)-.0*H[c,1])])
vu=np.array(vu); vl=np.array(vl); sx=(H[vu,0]+cx)/(2*cx); sl=(H[vl,0]+cx)/(2*cx)
def eye(vs,E,side):
    c=H[vs]; o=np.argsort(np.arctan2(c[:,2]-c[:,2].mean(),c[:,0]-c[:,0].mean())); vs=vs[o]; c=H[vs]
    a,b=np.argmin(c[:,0]),np.argmax(c[:,0]); n=len(vs); up=[];lo=[]
    # counter-clockwise from the right-most vertex: first the upper lid, then the lower
    k=b
    while k!=a: up.append(vs[k]); k=(k+1)%n
    up.append(vs[a]); k=a
    while k!=b: lo.append(vs[k]); k=(k+1)%n
    lo.append(vs[b]); up=np.array(up[::-1]); lo=np.array(lo)
    if H[up,2].mean()<H[lo,2].mean(): up,lo=lo,up
    L,R=(E['out'],E['inn']) if side=='R' else (E['inn'],E['out'])
    return (up,[L]+E['up']+[R]),(lo,[L]+E['lo']+[R])
eyes=[*eye(er,EYE_R,'R'),*eye(el_,EYE_L,'L')]
drop={'eo','ei','eu1','eu2','eu3','el1','el2','el3','mc','ub1','ub2','lt1','lt2','ulbot','lltop','ut1','ut2','ultop','lb1','lb2','llbot'}
keepn=[i for i,n in enumerate(names) if base(n) not in drop]
for it in range(3):
    both=[(jr,acc),(jl,acc*[-1,1,1])]+[(vs,onphoto(vs,c,arc(H[vs][:,[0,2]])[0])) for vs,c in eyes]
    A=both+[(up_v,onphoto(up_v,U04,up_s)),(vu,onphoto(vu,VU04,sx))]; B=both+[(lo_v,onphoto(lo_v,L04,lo_s)),(vl,onphoto(vl,VL04,sl))]
    def go(lst):
        P=np.vstack([X0[keepn],H[nk],H[sk]]+[H[a] for a,_ in lst]); DD=np.vstack([D[keepn],np.zeros((len(nk),3)),Dsk]+[b for _,b in lst])
        l=np.r_[np.full(len(keepn),.4),np.full(len(nk)+len(sk),2.)]+0; l=np.r_[l,np.full(len(jr)*2,1.5),np.full(len(P)-len(l)-2*len(jr),.03)]
        _,u=np.unique(np.round(P,2),axis=0,return_index=True); return rbf(P[u],DD[u],H,l[u])
    W=H+go(A)*(1-low[:,None])+go(B)*low[:,None]
# eyeballs: 24 mm across, their front as deep as the lids allow; then the lids are laid on them
RE=12.0; eb=[]; lay=[]
for s_,loop in (('R',er),('L',el_)):
    c0=np.load(S+f"eye{s_}.npz")['co'].mean(0)*1000; m=W[loop]; mid=m.mean(0); cen=np.argsort(abs(m[:,0]-mid[0]))[:14]
    c=np.array([mid[0]*1.0+np.sign(mid[0])*.6,0,mid[2]-.6]); c[1]=(m[cen,1]+np.sqrt((RE+.55)**2-((m[cen][:,[0,2]]-c[[0,2]])**2).sum(1))).mean()
    r2=((m[:,[0,2]]-c[[0,2]])**2).sum(1); y=c[1]-np.sqrt(np.maximum((RE+.55)**2-r2,9.)); lay.append((loop,np.c_[m[:,0],y,m[:,2]]-H[loop])); eb.append(c)
    print("eye",s_,"centre",np.round(c,1),"lids moved in depth",np.round(np.abs(y-m[:,1]).mean(),1))
lid={x:i for i,x in enumerate(np.r_[er,el_])}; both=[x for x in both if not (len(x[0]) and int(x[0][0]) in lid)]
A=[x for x in A if int(x[0][0]) not in lid]+lay; B=[x for x in B if int(x[0][0]) not in lid]+lay
W=H+go(A)*(1-low[:,None])+go(B)*low[:,None]
# his neck is slimmer than the base body's
nz=np.clip((W[:,2]-1395)/45,0,1)*np.clip((1530-W[:,2])/45,0,1); nz=nz*nz*(3-2*nz); isn=(H[:,1]>-85)|(H[:,2]<1448); ns=1-.115*nz*isn*np.clip((78-abs(W[:,0]))/10,0,1)
W=np.c_[W[:,0]*ns,(W[:,1]+30)*(1-(1-ns)*.7)-30,W[:,2]]
np.savez(S+"head1.npz",W=W,H=H,F=HF,hd=hd,low=low,hs=hs)
np.savez(S+"eyes1.npz",c=np.array(eb),er=er,el=el_,ulip=up_v,llip=lo_v)
# overlay on the main photo
ph=load(S+"photos/p04.png"); h,w=ph.shape[:2]
def shade(v,photo,zoom=False):
    ph=load(S+"photos/"+photo); h,w=ph.shape[:2]; k=(4 if zoom else 2) if w<600 else 1
    p2,z=cam(W,cams[v],fl[v],cc[v]); tid,b,zb=raster(p2*k,z,T,w*k,h*k); N=normals(W,T)
    n=(N[T[tid]]*b[...,None]).sum(2)@(rot(cams[v][:3])@AX).T; l=np.clip(-(n@np.array([.35,.45,.8])/1.0),0,1)*.75+.2
    big=np.repeat(np.repeat(ph,k,0),k,1); img=np.where((tid>=0)[...,None],l[...,None]*np.array([.95,.85,.78]),big*.5)
    edge=(tid>=0)&((np.roll(tid,1,0)<0)|(np.roll(tid,-1,0)<0)|(np.roll(tid,1,1)<0)|(np.roll(tid,-1,1)<0)|(abs(np.roll(zb,1,1)-zb)>12)|(abs(np.roll(zb,1,0)-zb)>12))
    ov=big.copy(); ov[edge]=[0,1,.3]
    mix=np.where((tid>=0)[...,None],big*.45+l[...,None]*.55,big)
    return ov,img,mix
o,i,m=shade(0,"p04.png",True); e=np.s_[4*225:4*425,4*140:4*365]; save(S+"ov4.png",np.hstack([o[e],i[e]]))
