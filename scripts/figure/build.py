# headless Blender: puts the whole figure together and writes flat arrays for the site. args: -- full|lite
import bpy,bmesh,sys,time,json,math,numpy as np
from collections import Counter,defaultdict
import os; HERE=os.path.dirname(os.path.abspath(__file__)); S=os.environ["FIGURE_WORK"]+"/"; sys.path.insert(0,HERE)
LV=sys.argv[sys.argv.index("--")+1]; FULL=LV=="full"; t0=time.time()
import pose as PZ, lib3; from lib3 import tris,raster,save,load
V0,F,WT,ix,names=PZ.V,PZ.F,PZ.WT,PZ.ix,PZ.names; NB=len(names); R,P=PZ.pose(1.); B=PZ.skin(V0,WT,R,P)
wd=np.load(S+"weights2.npz"); PV,HS=wd['pivot'],float(wd['hs']); hh=np.load(S+"head1.npz"); ht=np.load(S+"headtex.npz"); ey=np.load(S+"eyes1.npz"); hd=hh['hd']; H=hh['H']
lin=lambda x:np.where(np.asarray(x,float)<=.04045,np.asarray(x,float)/12.92,((np.asarray(x,float)+.055)/1.055)**2.4)
rgb=lambda *c:lin(np.array(c)/255.)
hp=lambda q:PV+HS*(np.asarray(q)/1000-PV)            # head space (mm) -> body
rng=np.random.default_rng(3); parts=[]
def wrap_noise(p,s,sd):
    r=np.random.default_rng(sd); o=np.zeros(len(p))
    for k in range(6): v=r.normal(size=3); v/=np.linalg.norm(v); o+=np.sin((p@v)/s*(1+.35*k)+r.random()*7)
    return o/6
def add(name,v,f,uv=None,col=(1,1,1),rough=.5,w=None,n=None,cuv=None):
    """uv per vertex, or cuv per face corner (quads or triangles); atlas halves: 0..1 = skin sheet, 1..2 = cloth sheet"""
    v=np.asarray(v,float); f=np.asarray(f); t=tris(f) if f.shape[1]==4 else f; N=lib3.normals(v*1000,t) if n is None else n
    col=np.broadcast_to(np.asarray(col,float),(len(v),3)).copy(); rough=np.broadcast_to(np.asarray(rough,float),(len(v),)).copy()
    if w is None: w=near(v)
    if cuv is not None:
        ct=np.r_[cuv[:,[0,1,2]],cuv[:,[0,2,3]]] if f.shape[1]==4 else cuv; k=np.c_[t.reshape(-1),np.round(ct.reshape(-1,2)*8192).astype(int)]; u,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True)
        vi=t.reshape(-1)[i]; v,N,col,rough,w,uv=v[vi],N[vi],col[vi],rough[vi],w[vi],ct.reshape(-1,2)[i]; t=inv.reshape(-1,3)
    elif uv is None: uv=np.tile([1.995,.005],(len(v),1))
    parts.append(dict(name=name,v=v,t=t,n=N,uv=np.asarray(uv,float),col=col,r=rough,w=w)); print(f"  {name:9s} {len(v):7d} v {len(t):7d} t  {time.time()-t0:5.1f}s")
body_ok=np.where(WT[:,ix['head']]<.9)[0]; _g=defaultdict(list)
for i in body_ok: _g[tuple(np.floor(B[i]/.04).astype(int))].append(i)
def near(v):
    out=np.zeros((len(v),NB)); cache={}
    for i,p in enumerate(v):
        c=np.floor(p/.04).astype(int); k=tuple(c)
        if k not in cache:
            q=[j for a in (-1,0,1) for b in (-1,0,1) for d in (-1,0,1) for j in _g.get((c[0]+a,c[1]+b,c[2]+d),())]; cache[k]=np.array(q if q else body_ok)
        q=cache[k]; d=((B[q]-p)**2).sum(1); m=np.argsort(d)[:4] if len(q)>4 else np.arange(len(q)); ww=1/(d[m]+1e-5); out[i]=(WT[q[m]]*ww[:,None]).sum(0)/ww.sum()
    return out
def subsurf(v,f,lv=1,smooth=0,extra=None):
    m=bpy.data.meshes.new("t"); fl=[list(dict.fromkeys(x)) for x in f.tolist()]; m.from_pydata(v.tolist(),[],fl); o=bpy.data.objects.new("t",m); bpy.context.scene.collection.objects.link(o)
    if smooth: q=o.modifiers.new("s",'SMOOTH'); q.factor=.5; q.iterations=smooth
    if lv: q=o.modifiers.new("u",'SUBSURF'); q.levels=lv; q.render_levels=lv
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); vv=np.array([x.co for x in e.vertices]); ff=np.array([list(p.vertices)+[p.vertices[-1]]*(4-len(p.vertices)) for p in e.polygons]); bpy.data.objects.remove(o); return vv,ff
bpy.ops.wm.read_factory_settings(use_empty=True)
hbone=np.zeros(NB); hbone[ix['head']]=1; handb=lambda s:np.eye(NB)[ix['hand.'+s]]
# ================================================================ head, eyes, teeth
HB=B[hd]; fh=ht['F']; uvh=ht['UV'].copy(); uvh[...,1]=uvh[...,1]
# the throat, where the chin's own movement ends, is one calm surface
_hb0=H; _tw=np.clip((1462-_hb0[:,2])/12,0,1)*np.clip((_hb0[:,2]-1404)/18,0,1)*np.clip((-_hb0[:,1]-45)/25,0,1)*np.clip((58-np.abs(_hb0[:,0]))/16,0,1)*np.clip((-_hb0[:,1]-0)/1,0,1); _tw*=1-np.clip((-_hb0[:,1]-122)/10,0,1)
_e=np.r_[fh[:,[0,1]],fh[:,[1,2]],fh[:,[2,3]],fh[:,[3,0]]]; _e=np.r_[_e,_e[:,::-1]]; _cnt=np.maximum(np.bincount(_e[:,0],minlength=len(HB)),1)[:,None]
for _ in range(40): _m=np.stack([np.bincount(_e[:,0],HB[_e[:,1],k],minlength=len(HB)) for k in range(3)],1)/_cnt; HB=HB+(_m-HB)*(.6*_tw)[:,None]
print("throat verts",int((_tw>.2).sum()))
add("head",HB,fh,cuv=uvh,rough=.5,w=WT[hd])
parts[-1]['r'][:]=.52
RE=12.; st,hhh=.885,.112; ec=ht['eyes']
for i,s in enumerate("RL"):
    n1,n2=(28,12) if FULL else (18,8); A1,A2=np.meshgrid(np.linspace(0,2*np.pi,n1+1),np.linspace(0,np.pi*.5,n2+1)); nn=np.stack([np.sin(A2)*np.cos(A1),-np.cos(A2),np.sin(A2)*np.sin(A1)],-1).reshape(-1,3)
    bul=1+.03*np.clip(1-(A2.reshape(-1)/.5)**2,0,1); pp=ec[i]+nn*RE*bul[:,None]; uu=np.c_[.352+.112*(.5+(nn[:,0]+np.sign(ec[i][0])*.10)*.5),st+hhh*(.5+nn[:,2]*.5)]   # both eyes turned in a little: he looks at you, not past you
    ff=np.array([[j*(n1+1)+k,(j+1)*(n1+1)+k,(j+1)*(n1+1)+k+1,j*(n1+1)+k+1] for j in range(n2) for k in range(n1)]); lidz=(pp[:,2]-ec[i][2]); sh=.88-.30*np.clip((lidz-.5)/3.5,0,1)
    f3=tris(ff); vv=hp(pp); c_=np.cross(vv[f3[:,1]]-vv[f3[:,0]],vv[f3[:,2]]-vv[f3[:,0]]); flip=(c_*nn[f3[:,0]]).sum(1)<0; f3[flip]=f3[flip][:,::-1]
    add("eye"+s,vv,f3,uv=uu,col=np.repeat(sh[:,None],3,1)*.98,rough=.15,w=np.tile(hbone,(len(pp),1)),n=nn)
tv,tf,tu=ht['tv'],ht['tf'],ht['tuv']; add("teeth",hp(tv),tf,uv=tu,col=.95,rough=.3,w=np.tile(hbone,(len(tv),1)),n=np.tile([0,-1.,0],(len(tv),1)))
# the dark of the mouth and of the eye sockets, behind them
mc=tv.mean(0); bx=np.array([[x*np.ptp(tv[:,0])*.47+mc[0],tv[:,1].max()+2,z*(np.ptp(tv[:,2])*.5)+mc[2]] for x,z in ((-1,-1),(1,-1),(1,1),(-1,1))]); add("mouth",hp(bx),np.array([[0,1,2,3]]),col=rgb(30,10,9),rough=.6,w=np.tile(hbone,(4,1)),n=np.tile([0,-1.,0],(4,1)))
for i in (0,1):  # flesh behind each eyeball, so nothing shows through at the corners
    inn=-np.sign(ec[i][0]); sk=np.array([[ec[i][0]+x*inn,ec[i][1]-1.,ec[i][2]+z] for x,z in ((-12.5,-7),(17,-7),(17,6),(-12.5,6))]); fq=np.array([[0,1,2,3]]) if inn>0 else np.array([[3,2,1,0]])
    add("socket",hp(sk),fq,col=rgb(128,74,64),rough=.4,w=np.tile(hbone,(4,1)),n=np.tile([0,-1.,0],(4,1)))
# upper lashes: a fringe along the lid
W=hh['W']
for loop,c0,s in ((ey['er'],ec[0],-1),(ey['el'],ec[1],1)):
    q=W[loop]; o=np.argsort(q[:,0]); q=q[o]; bins=np.linspace(q[:,0].min(),q[:,0].max(),13); up=np.array([q[(q[:,0]>=a-.8)&(q[:,0]<=b+.8)][:,:][np.argmax(q[(q[:,0]>=a-.8)&(q[:,0]<=b+.8)][:,2])] for a,b in zip(bins[:-1],bins[1:])]); n_=len(up); x=np.linspace(0,1,n_); out=up-c0; out/=np.linalg.norm(out,axis=1,keepdims=True); ln=1.9*np.sin(np.pi*np.clip(x*.9+.05,0,1))**.5
    a=up+out*.25; b=up+out*(ln*.75)[:,None]+np.c_[0*x,-ln*.55,ln*.12]; vv=np.r_[a,b]; ff=np.array([[i,i+1,n_+i+1,n_+i] for i in range(n_-1)]); add("lash",hp(vv),ff,col=rgb(38,26,22),rough=.8,w=np.tile(hbone,(len(vv),1)),n=np.tile([0,-.8,.6],(len(vv),1)))
# ================================================================ bare skin: chest under the open collar, arms, hands
used=np.zeros(len(V0),bool); used[hd[np.unique(fh)]]=True
arm_t={}
for s in "LR":
    a,b=PZ.HD[ix['arm.'+s]],PZ.HD[ix['forearm.'+s]]; u=(b-a)/np.linalg.norm(b-a); arm_t[s]=(V0-a)@u
sg=np.sign(V0[:,0]); al=np.where(sg>0,arm_t['L'],arm_t['R']); aw=sum(WT[:,ix[k+s]] for k in ('arm.','forearm.','hand.') for s in 'LR')
hid=(WT[:,[ix['hand.L'],ix['hand.R']]].sum(1)>.5)&(B[:,2]<.795); armv=(aw>.5)&(al>.118)&(abs(V0[:,0])>.15)&~hid; chest=(V0[:,2]>1.2)&(V0[:,2]<1.40)&(abs(V0[:,0])<.10)&(V0[:,1]<-.0); isH=np.zeros(len(F),bool)
hset=set(map(tuple,np.sort(hd[fh],1).tolist())); isH=np.array([tuple(x) in hset for x in np.sort(F,1).tolist()])
# ================================================================ polo
g=np.load(S+"polo.npz"); pv,pf=g['v'].copy(),g['f']; pv,_=subsurf(pv,pf,0,3); nbp=defaultdict(set)
for q in pf.tolist():
    for a,b in zip(q,q[1:]+q[:1]):
        if a!=b: nbp[a].add(b); nbp[b].add(a)
cl_=[i for i in range(len(pv)) if abs(pv[i,0])<.045 and not g['border'][i]]; wcl=1-np.abs(pv[:,0])/.045
for _ in range(26):
    q_=pv.copy()
    for i in cl_: q_[i]+= (pv[list(nbp[i])].mean(0)-pv[i])*.8*wcl[i]
    pv=q_
pborder=g['border']
J=np.load(S+"jeans.npz"); jv,jf=J['v'].copy(),J['f']
# trousers stay under the shirt
def push_out(v,base,bn,gap,lim=.05):
    """keeps v at least `gap` outside the surface sampled by base/bn"""
    G=defaultdict(list)
    for i,p in enumerate(base): G[tuple(np.floor(p/.025).astype(int))].append(i)
    v=v.copy()
    for i,p in enumerate(v):
        c=np.floor(p/.025).astype(int); q=[j for a in (-1,0,1) for b in (-1,0,1) for d in (-1,0,1) for j in G.get((c[0]+a,c[1]+b,c[2]+d),())]
        if not q: continue
        q=np.array(q); d=((base[q]-p)**2).sum(1); m=q[np.argsort(d)[:3]]; n=bn[m].mean(0); n/=np.linalg.norm(n)+1e-9; s=((p-base[m].mean(0))@n)
        if s<gap and s>-lim: v[i]=p+n*(gap-s)
    return v
jv,_=subsurf(jv,jf,0,2)
jn=lib3.normals(jv*1000,tris(jf)); jn*=np.sign((jn[:,:2]*(jv[:,:2]-np.c_[np.sign(jv[:,0])*.09*(jv[:,2]<.8),0*jv[:,0]])).sum(1).mean())
low=pv[:,2]<1.0; pv[low]=push_out(pv[low],jv,jn,.0065)
# hand in the pocket: below the pocket's edge the denim goes round the hand
def legc(z,s): 
    t=np.clip((.9-z)/.8,0,1); return np.c_[s*(.09+.028*t),.012+.03*t]
def phi(p):   # 0 inseam, 90 front, 180 outseam, 270 back
    s=np.where(p[:,0]>=0,1,-1); c=legc(p[:,2],s); th=np.degrees(np.arctan2((p[:,0]-c[:,0])*s,-(p[:,1]-c[:,1]))); return (th+90)%360
def pocket(ph): return np.interp(ph,[60,95,120,150,180,200],[.885,.862,.846,.822,.80,.80])
jr_=np.linalg.norm(jv[:,:2]-legc(jv[:,2],np.where(jv[:,0]>=0,1,-1)),axis=1); jph=phi(jv); js=np.where(jv[:,0]>=0,1,-1)
hk=np.where((WT[:,[ix['hand.L'],ix['hand.R'],ix['forearm.L'],ix['forearm.R']]].sum(1)>.5)&(B[:,2]<.94))[0]; q=B[hk]; qs=np.where(q[:,0]>=0,1,-1); qc=legc(q[:,2],qs); qr=np.linalg.norm(q[:,:2]-qc,axis=1); qp=phi(q); lo_=pocket(qp)
for n_,i in enumerate(hk):
    m=np.where((js==qs[n_])&(abs(jv[:,2]-q[n_,2])<.02))[0]; dphi=np.abs((jph[m]-qp[n_]+180)%360-180); m=m[np.argsort(dphi)[:5]]; e=qr[n_]-jr_[m].mean(); gt=np.clip((lo_[n_]+.045-q[n_,2])/.045,0,1); gt=gt*gt*(3-2*gt); e2=.017*np.tanh(e/.017)-.002; r_=qr[n_]+(e2-e)*gt; B[i,:2]=qc[n_]+(q[n_,:2]-qc[n_])*r_/qr[n_]
hv=(WT[:,[ix['hand.L'],ix['hand.R']]].sum(1)>.5)|((WT[:,[ix['forearm.L'],ix['forearm.R']]].sum(1)>.5)&(B[:,2]<.93)); HV=B[hv]
jv1,jf1=subsurf(jv,jf,1 if FULL else 0); ph=phi(jv1); s=np.where(jv1[:,0]>=0,1,-1); c=legc(jv1[:,2],s); rad=np.c_[jv1[:,0]-c[:,0],jv1[:,1]-c[:,1]]; rl=np.linalg.norm(rad,axis=1); ru=rad/rl[:,None]
want=np.zeros(len(jv1)); cand=np.where((jv1[:,2]>.66)&(jv1[:,2]<.93)&(ph>50)&(ph<235))[0]
hs_=np.where(HV[:,0]>=0,1,-1)
for i in cand:
    q=HV[(hs_==s[i])&(abs(HV[:,2]-jv1[i,2])<.02)]
    if not len(q): continue
    d=q[:,:2]-c[i]; a=d@ru[i]; b=np.abs(d@np.array([-ru[i][1],ru[i][0]])); k=b<.016
    if k.any(): want[i]=min(.021,max(0,a[k].max()+.004-rl[i]))
nbj=defaultdict(set)
for q in jf1.tolist():
    for a,b in zip(q,q[1:]+q[:1]):
        if a!=b: nbj[a].add(b); nbj[b].add(a)
gate=np.clip((pocket(ph)-jv1[:,2])/.006+.5,0,1); w0=want*gate
for it in range(16 if FULL else 7):
    w1=w0.copy()
    for i in cand:
        if gate[i]>.5: n_=[j for j in nbj[i] if gate[j]>.5]; w1[i]=max(want[i],np.mean([w0[j] for j in n_]) if n_ else 0)
    w0=w1
lip=np.exp(-((jv1[:,2]-pocket(ph)+.006)/.007)**2)*np.clip((ph-85)/8,0,1)*np.clip((186-ph)/8,0,1)*(jv1[:,2]>.7)
d_=w0+lip*.0022; jv1[:,0]+=ru[:,0]*d_; jv1[:,1]+=ru[:,1]*d_; jv1[:,2]-=.004*np.clip(w0/.02,0,1)
print("hand bulge max mm",round(w0.max()*1000,1))
def pp(x): x=np.abs(x)%2; return np.where(x>1,2-x,x)
for nm,mask in (("arms",armv),("chest",chest)):
    k=mask[F].all(1)&~isH; u=np.unique(F[k]); r=np.full(len(V0),-1); r[u]=np.arange(len(u)); v=B[u]
    a1=V0[u]; ang=np.arctan2(a1[:,0]-np.sign(a1[:,0])*.25,a1[:,1]); uv=np.c_[.237+.108*pp(a1[:,1]*16+a1[:,0]*5),st+.004+.104*pp(a1[:,2]*14)]
    nail=0; c=np.ones((len(u),3)); kn=np.clip((1.02-v[:,2])/.1,0,1)*(WT[u][:,[ix['hand.L'],ix['hand.R']]].sum(1)>.4); c*=(1-kn[:,None]*np.array([.06,.14,.16])); c*=(1+.05*wrap_noise(v*1000,14,4))[:,None]
    add(nm,v,r[F[k]],uv=uv,col=np.clip(c,0,1.05),rough=.55,w=WT[u])
# the forearm presses the shirt in where it crosses it
pv1,pf1=subsurf(pv,pf,1 if FULL else 0)
arm3=np.where((WT[:,[ix['forearm.L'],ix['forearm.R'],ix['hand.L'],ix['hand.R']]].sum(1)>.6))[0]; An=lib3.normals(B*1000,tris(F)); lowp=(pv1[:,2]<1.02)&(abs(pv1[:,0])>.09); 
pk=np.where(lowp)[0]
for i in pk:
    p=pv1[i]; d=((B[arm3]-p)**2).sum(1); j=arm3[np.argmin(d)]; e=(p-B[j])@An[j]
    if e<.003 and d.min()<.035**2: pv1[i,0]-=np.sign(p[0])*min(.03,(.003-e)); pv1[i,1]+=min(.012,(.003-e)*.35)
pn=lib3.normals(pv1*1000,tris(pf1)); 
def orient(v,f,n,cen):
    if ((n*(v-cen)).sum(1)).mean()<0: return f[:,::-1],-n
    return f,n
pf1,pn=orient(pv1,pf1,pn,np.array([0,.0,1.15]))
POLO=rgb(27,28,31); fold=wrap_noise(pv1*1000*[1,1,.35],9,31)
hemz=pv1[pv1[:,2]<.93]; c=np.tile(POLO,(len(pv1),1))*(1+.10*fold)[:,None]
sl=np.where(pv1[:,0]>0,1,-1)
add("polo",pv1,pf1,col=np.clip(c,0,1),rough=.86,n=pn)
def thick(name,v,f,col,rough,d=.0022,uv=None):   # an inner side for open edges, only along the border
    e=Counter(tuple(sorted(k)) for q in f.tolist() for k in zip(q,q[1:]+q[:1]) if k[0]!=k[1]); b=[(a,c_) for q in f.tolist() for a,c_ in zip(q,q[1:]+q[:1]) if a!=c_ and e[tuple(sorted((a,c_)))]==1]
    n=lib3.normals(v*1000,tris(f)); used_=sorted({i for k in b for i in k}); r={i:j for j,i in enumerate(used_)}; m=len(used_); vv=np.r_[v[used_],v[used_]-n[used_]*d]
    # a second ring further in, so the inside reads as cloth and not as a cut
    adj=defaultdict(list)
    for q in f.tolist():
        for a in q: adj[a]+=q
    inn=np.array([np.mean([v[j] for j in adj[i]],0) for i in used_]); dirn=inn-v[used_]; dirn/=np.linalg.norm(dirn,axis=1,keepdims=True)+1e-9; vv=np.r_[vv,v[used_]-n[used_]*(d*1.6)+dirn*.02]
    ff=[[r[c_],r[a],m+r[a],m+r[c_]] for a,c_ in b]+[[m+r[c_],m+r[a],2*m+r[a],2*m+r[c_]] for a,c_ in b]; ff=np.array(ff); add(name,vv,ff,col=np.broadcast_to(col,(3,))*1.0,rough=rough)
thick("poloedge",pv1,pf1,POLO*.8,.86)
# ================================================================ collar, placket, buttons
bd=np.where(pborder&(g['rest'][:,2]>1.24)&(abs(g['rest'][:,0])<.13)&(g['rest'][:,2]>1.25))[0]; bs=set(bd.tolist()); ec_=Counter(k for q in pf.tolist() for k in {tuple(sorted(x)) for x in zip(q,q[1:]+q[:1]) if x[0]!=x[1]}); adj=defaultdict(list)
for (a,b),c_ in ec_.items():
    if c_==1 and a in bs and b in bs: adj[a].append(b); adj[b].append(a)
start=min(bd,key=lambda i:g['rest'][i,2]); ch=[start]; prev=None; cur=start; nxt=min(adj[start],key=lambda j:g['rest'][j,0])
while nxt is not None and nxt!=start and len(ch)<1000: ch.append(nxt); prev,cur=cur,nxt; q=[j for j in adj[cur] if j!=prev]; nxt=q[0] if q else None
ch=np.array(ch); C=pv[ch]; Cr=g['rest'][ch]; print("neck loop",len(ch),"start",C[0].round(3))
fr=np.where((Cr[:,1]<-.03)&(abs(Cr[:,0])<.06)); 
hL=int(np.argmax(np.where(np.arange(len(ch))<len(ch)*.35,Cr[:,2]*1.0-abs(Cr[:,0])*.0,-9)*(Cr[:,1]<-.02))); 
def corner(rngs): 
    best=None
    for i in rngs:
        q_=Cr[i,2]-.55*abs(Cr[i,0]) if Cr[i,1]<-.02 and abs(Cr[i,0])<.046 else -9
        if best is None or q_>best[0]: best=(q_,i)
    return best[1]
k1=corner(range(0,len(ch)//3)); k2=corner(range(len(ch)-1,2*len(ch)//3,-1)); print("corners",k1,k2,C[k1].round(3),C[k2].round(3))
def resample(p,n):
    s_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; t=np.linspace(0,s_[-1],n); return np.c_[[np.interp(t,s_,p[:,i]) for i in range(3)]].T
def smoothp(p,n):
    for _ in range(n): p[1:-1]=.5*p[1:-1]+.25*(p[:-2]+p[2:])
    return p
NC=72 if FULL else 34; base=smoothp(resample(C[k1:k2+1],NC),6); s_=np.linspace(0,1,NC); fr_=np.abs(s_*2-1)     # 1 at the front corners, 0 at the nape
ctr=np.array([0,.028,0]); out=base-ctr; out[:,2]=0; out/=np.linalg.norm(out,axis=1,keepdims=True)
sk=np.where((WT[:,ix['arm.L']]+WT[:,ix['arm.R']]<.3)&(B[:,2]>1.2)&(B[:,2]<1.56))[0]
def neckr(p,o): # distance of the neck's skin from its axis in this direction, at this height
    q=B[sk]; k=abs(q[:,2]-p[2])<.012; d=q[k][:,:2]-ctr[:2]; a=d@o[:2]; b=np.abs(d@np.array([-o[1],o[0]])); m=(b<.014)&(a>0); return a[m].max() if m.any() else .06
sth=.030-.008*fr_**2; top=base+np.c_[np.zeros((NC,2)),sth]; 
rr=np.array([neckr(top[i],out[i]) for i in range(NC)]); rr=smoothp(np.c_[rr],8)[:,0] if NC>3 else rr; r0=np.linalg.norm((base-ctr)[:,:2],axis=1); rt=np.maximum(rr+.007,r0-.022); rt=rt+(np.maximum(rt,r0+.004)-rt)*np.clip((fr_-.72)/.28,0,1)*.9
top[:,:2]=ctr[:2]+out[:,:2]*rt[:,None]
fall=.043+.012*fr_**3; rows=[base-np.c_[out[:,:2]*0,.004+0*s_]]; rows.append(base*.5+top*.5+out*.001); rows.append(top); rows.append(top+out*.0035+[0,0,.0022]); nf=6 if FULL else 4
side=np.array([1.,0,0])*np.sign(s_-.5)[:,None]
for j in range(1,nf+1):
    t=j/nf; spread=out*(.005+(.010+.016*fr_**1.5)*t**.85)[:,None]; tip=np.clip((fr_-.80)/.20,0,1)**1.5; rows.append(top+spread-np.c_[0*s_,0*s_,fall*t*(1-.10*tip)]+side*(tip*t*.014)[:,None]+np.array([0,-1,0])*(tip*t*.010)[:,None])
cv=np.array(rows); 
flat=cv.reshape(-1,3).copy(); kf=np.arange(len(flat))>=4*NC; T0=tris(pf1); before=flat.copy()
for _ in range(2): flat[kf]=push_out(flat[kf],pv1,pn,.0042,.022)
dv=(flat-before).reshape(-1,NC,3); print("collar push mm",(np.linalg.norm(dv,axis=2)*1000).round(0)[-1][::6])
for _ in range(10): dv[:,1:-1]=np.maximum(0,1)*(.5*dv[:,1:-1]+.25*(dv[:,:-2]+dv[:,2:]))
cv=before.reshape(-1,NC,3)+dv
def lie(p,off):
    d=((pv1-p)**2).sum(1); m=np.argsort(d)[:6]; w=1/(d[m]+1e-6); n=(pn[m]*w[:,None]).sum(0); n/=np.linalg.norm(n); c0=(pv1[m]*w[:,None]).sum(0)/w.sum(); return p-n*((p-c0)@n-off)
for a in range(5,cv.shape[0]):
    t=(a-4)/(cv.shape[0]-5); L=np.array([lie(q_,.0062) for q_ in cv[a]]); g_=(t**1.1*.92)*np.clip(1.25-fr_,.25,1)[:,None]; cv[a]=cv[a]*(1-g_)+L*g_
    for _ in range(4): cv[a][1:-1]=.5*cv[a][1:-1]+.25*(cv[a][:-2]+cv[a][2:])
last=cv[-1]; und=last-out*.0026-[0,0,.0005]; inner=cv[-2]-out*.0032; cv=np.concatenate([cv,und[None],inner[None]]); nr=len(cv)
cf=np.array([[a*NC+b,a*NC+b+1,(a+1)*NC+b+1,(a+1)*NC+b] for a in range(nr-1) for b in range(NC-1)]); v_=cv.reshape(-1,3); v2,f2=subsurf(v_,cf,1 if FULL else 0); n2=lib3.normals(v2*1000,tris(f2)); 
mid=(abs(v2-cv[3].mean(0)).sum(1)<9); outn=(v2-ctr); outn[:,2]=0; fallv=(n2*outn).sum(1)
# the falling part must face outwards
test=np.linalg.norm(v2[:,None,:][:1]-v2[:1],axis=2); a_=cv[5,NC//2]; j_=np.argmin(((v2-a_)**2).sum(1)); 
if n2[j_]@out[NC//2]<0: f2=f2[:,::-1]; n2=-n2
bw=np.tile((np.eye(NB)[ix['chest']]*.8+np.eye(NB)[ix['neck']]*.2),(len(v2),1)); add("collar",v2,f2,col=POLO*1.12,rough=.84,n=n2,w=bw)
def surf(p,off):  # point on the shirt nearest to p
    d=((pv1-p)**2).sum(1); m=np.argsort(d)[:4]; w=1/(d[m]+1e-7); n=(pn[m]*w[:,None]).sum(0); n/=np.linalg.norm(n); q=p-n*((p-(pv1[m]*w[:,None]).sum(0)/w.sum())@n); return q+n*off,n
edges=((C[:k1+1][::-1],-1),(C[k2:],1)); btn=[]
for e,sgn in edges:
    e=np.r_[e,[C[0]]] if sgn>0 else e; m=14 if FULL else 8; q=smoothp(resample(e,m),2); q=np.r_[q,[q[-1]+[0,0,-.013],q[-1]+[0,0,-.026]]]; m=len(q); rowsP=[]
    for i,p in enumerate(q):
        o_=np.array([sgn*1.,0,0]); l=[]
        for a,h_ in ((-.0015,.0004),(-.0005,.0026),(.0095,.003),(.0215,.003),(.0235,.0004)): z,n=surf(p+o_*a,h_); l.append(z)
        rowsP.append(l)
    v_=np.array(rowsP).reshape(-1,3); ff=np.array([[a*5+b,a*5+b+1,(a+1)*5+b+1,(a+1)*5+b] for a in range(m-1) for b in range(4)]); n=lib3.normals(v_*1000,tris(ff)); 
    if n[:,1].mean()>0: ff=ff[:,::-1]; n=-n
    add("placket",v_,ff,col=POLO*(1.2 if sgn<0 else 1.05),rough=.84,n=n,w=near(v_))
    if sgn<0:
        for t in (.34,.80): 
            i=t*(m-3); a=int(i); p=q[a]+(q[a+1]-q[a])*(i-a); z,n=surf(p+[sgn*.0115,0,0],.0032); btn.append((z,n))
for z,n in btn:
    u=np.cross(n,[0,0,1.]); u/=np.linalg.norm(u); w_=np.cross(n,u); m=20 if FULL else 12; prof=((0,.0018),(.0014,.0016),(.0036,.0017),(.0044,.0027),(.0056,.0026),(.0062,.0012),(.0062,-.001)); v_=[];c_=[]
    for r,hgt in prof:
        for k in range(m): a=k/m*2*np.pi; v_.append(z+(u*np.cos(a)+w_*np.sin(a))*r+n*hgt); c_.append(rgb(236,233,226) if r>.0012 else rgb(120,114,106))
    ff=np.array([[j*m+k,(j+1)*m+k,(j+1)*m+(k+1)%m,j*m+(k+1)%m] for j in range(len(prof)-1) for k in range(m)]); v_=np.array(v_); nn=lib3.normals(v_*1000,tris(ff)); 
    if (nn@n).mean()<0: ff=ff[:,::-1]; nn=-nn
    add("button",v_,ff,col=np.array(c_),rough=.3,n=nn,w=near(np.tile(z,(1,1))).repeat(len(v_),0))
# ================================================================ jeans
jf1,jnn=(lambda n:(jf1,n))(lib3.normals(jv1*1000,tris(jf1)))
if (jnn[:,:2]*ru).sum(1).mean()<0: jf1=jf1[:,::-1]; jnn=-jnn
fs=np.where(jv1[jf1][:,:,0].mean(1)>=0,1,-1); pc=np.zeros((len(jf1),4))
for k in range(4):
    p=jv1[jf1[:,k]]; c=legc(p[:,2],fs); pc[:,k]=(np.degrees(np.arctan2((p[:,0]-c[:,0])*fs,-(p[:,1]-c[:,1])))+90)%360
wr=np.ptp(pc,axis=1)>180; pc[wr]=np.where(pc[wr]<180,pc[wr]+360,pc[wr]); cuv=np.stack([1.02+.96*pc/400,.02+.96*np.clip(jv1[jf1][:,:,2]/1.0,0,1)],-1)
cm=1-.35*np.exp(-(jv1[:,0]/.004)**2)*(jv1[:,2]>.72); deep=np.clip(1-w0/.03*.0,0,1); shade=1-.45*np.exp(-((jv1[:,2]-pocket(ph)-.004)/.006)**2)*(w0*0+np.clip((ph-95)/8,0,1)*np.clip((180-ph)/8,0,1))*(jv1[:,2]>.7)
add("jeans",jv1,jf1,col=np.repeat((cm*shade)[:,None],3,1),rough=.88,cuv=cuv,n=jnn)
thick("jeanedge",jv1,jf1,rgb(120,140,165),.88,.003)
# ================================================================ bracelet on his left wrist, shoes
a,b=P[ix['forearm.L']],P[ix['hand.L']]; ax=(b-a)/np.linalg.norm(b-a)
for off,rt_,cc_,ro,bead in ((-.030,.0032,rgb(20,18,18),.5,0),(-.0385,.0026,rgb(112,110,112),.28,1)):
    ce=b+ax*off; q=B[(WT[:,ix['forearm.L']]+WT[:,ix['hand.L']]>.6)]; q=q[abs((q-ce)@ax)<.006]; ce=q.mean(0); u=np.cross(ax,[0,1.,0]); u/=np.linalg.norm(u); w_=np.cross(ax,u); m=64 if FULL else 28; v_=[]; mm=8 if FULL else 5
    an=np.arctan2((q-ce)@w_,(q-ce)@u); ra=np.linalg.norm((q-ce)-((q-ce)@ax)[:,None]*ax,axis=1)
    rad_=[]
    for k in range(m):
        t=k/m*2*np.pi; d=np.abs((an-t+np.pi)%(2*np.pi)-np.pi); rad_.append(ra[np.argsort(d)[:5]].mean())
    rad_=np.array(rad_); rad_=(rad_+np.roll(rad_,1)+np.roll(rad_,-1))/3
    for k in range(m):
        t=k/m*2*np.pi; d=u*np.cos(t)+w_*np.sin(t); rk=rt_*(1+(.28*np.cos(k*np.pi) if bead else .08*np.cos(k*2.1)))
        for j in range(mm): g_=j/mm*2*np.pi; v_.append(ce+d*(rad_[k]+rt_*.75+rk*np.cos(g_))+ax*rk*1.25*np.sin(g_))
    v_=np.array(v_); ff=np.array([[k*mm+j,k*mm+(j+1)%mm,((k+1)%m)*mm+(j+1)%mm,((k+1)%m)*mm+j] for k in range(m) for j in range(mm)]); nn=lib3.normals(v_*1000,tris(ff)); dd=v_-ce
    if (nn*dd).sum(1).mean()<0: ff=ff[:,::-1]; nn=-nn
    add("band",v_,ff,col=cc_,rough=ro,n=nn,w=near(np.tile(b,(1,1))).repeat(len(v_),0))
SOLE=.024
for s,sgn in (("L",1),("R",-1)):
    k=WT[:,ix['foot.'+s]]>.5; q=B[k&(B[:,2]<.11)]; q0=q[:,:2]-q[:,:2].mean(0); fd=np.linalg.svd(q0,full_matrices=False)[2][0]; fd=fd*np.sign(-fd[1]); sd=np.array([-fd[1],fd[0]]); print('foot turned',round(float(np.degrees(np.arctan2(fd[0],-fd[1]))),1)); l=q[:,:2]@fd; a0,a1=l.min()-.006,l.max()+.004; ns,nc=(26,20) if FULL else (14,12); v_=[];cc=[];rv=[]
    m0=q[:,:2]@sd
    ts=(1-np.cos(np.linspace(0,np.pi,ns)))/2
    for t in ts:
        x=a0+(a1-a0)*t; e=np.sqrt(np.clip(1-(2*t-1)**8,0,1)); near_=abs(l-x)<.018; cx=np.interp(t,[0,.25,.6,1],[np.median(m0[l<a0+.07])]*2+[np.median(m0[l>a1-.09])]*2); wd_=np.interp(t,[0,.06,.2,.42,.68,.85,.95,1],[.004,.026,.031,.032,.040,.037,.026,.004]); ht_=np.interp(t,[0,.05,.16,.30,.45,.62,.8,.93,1],[.030,.070,.080,.082,.068,.050,.040,.030,.006])
        for j in range(nc):
            g_=np.pi*j/(nc-1); cu,su=np.cos(g_),np.sin(g_); xw=np.sign(cu)*abs(cu)**.62*wd_*(.9+.1*(1-su)); z=su**.72*ht_; pxy=fd*x+sd*(cx+xw); v_.append([pxy[0],pxy[1],z]); 
            lace=(.30<t<.62)*(abs(cu)<.42); cc.append(rgb(226,223,216)*(1-.16*lace*(.5+.5*np.cos(t*150)))); rv.append(.62)
    v_=np.array(v_); ff=np.array([[i*nc+j,i*nc+j+1,(i+1)*nc+j+1,(i+1)*nc+j] for i in range(ns-1) for j in range(nc-1)]); nn=lib3.normals(v_*1000,tris(ff)); 
    if nn[:,2].mean()<0: ff=ff[:,::-1]; nn=-nn
    wf=np.tile(np.eye(NB)[ix['foot.'+s]],(len(v_),1)); add("shoe",v_,ff,col=np.array(cc),rough=.62,n=nn,w=wf)
    # sole
    v_=[]; m=ns*2; ring=[]
    for t in ts: 
        x=a0+(a1-a0)*t; cx=np.interp(t,[0,.25,.6,1],[np.median(m0[l<a0+.07])]*2+[np.median(m0[l>a1-.09])]*2); wd_=np.interp(t,[0,.06,.2,.42,.68,.85,.95,1],[.012,.028,.032,.033,.041,.038,.027,.010])+.003; ring.append((x+(.004 if t>.5 else -.004)*abs(2*t-1)**6,cx-wd_,cx+wd_))
    loop=[fd*x+sd*a for x,a,b_ in ring]+[fd*x+sd*b_ for x,a,b_ in ring[::-1]]; m=len(loop); cxy=np.mean(loop,0)
    for z,sc_ in ((.004,.985),(.002,1.),(-SOLE+.004,1.0),(-SOLE,.985)):
        for q_ in loop: d=q_-cxy; v_.append([*(cxy+d*sc_),z])
    v_=np.array(v_); ff=np.array([[i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j] for i in range(3) for j in range(m)]); nn=lib3.normals(v_*1000,tris(ff)); dd=np.c_[v_[:,:2]-cxy,0*v_[:,2]]
    if (nn*dd).sum(1).mean()<0: ff=ff[:,::-1]; nn=-nn
    add("sole",v_,ff,col=rgb(206,203,196),rough=.75,n=nn,w=np.tile(np.eye(NB)[ix['foot.'+s]],(len(v_),1)))
# ================================================================ hair
exec(open(HERE+"/hair.py",encoding="utf8").read())
# ================================================================ shading: how much of the sky does each point see
VV=np.vstack([p['v'] for p in parts]); NN=np.vstack([p['n'] for p in parts]); off=np.cumsum([0]+[len(p['v']) for p in parts]); TT=np.vstack([p['t']+off[i] for i,p in enumerate(parts)]); print("total",len(VV),len(TT))
import os; ns_=int(os.environ.get('NAO',30 if FULL else 24)); gi=np.arange(ns_)+.5; phg=np.arccos(1-2*gi/ns_); thg=np.pi*(1+5**.5)*gi; Dn=np.c_[np.cos(thg)*np.sin(phg),np.sin(thg)*np.sin(phg),np.cos(phg)]; acc=np.zeros(len(VV)); wsum=np.full(len(VV),1e-6); SZ=int(os.environ.get('AOSZ',420)); dbl=np.zeros(len(VV))
isdbl=np.concatenate([np.full(len(p['v']),p['name'] in ('locks','lash')) for p in parts])
for d in Dn:
    u=np.cross(d,[0,0,1.] if abs(d[2])<.9 else [1.,0,0]); u/=np.linalg.norm(u); w_=np.cross(d,u); a=VV@u; b=VV@w_; z=-(VV@d); lo=np.array([a.min(),b.min()]); k=(SZ-8)/max(np.ptp(a),np.ptp(b)); px=(np.c_[a,b]-lo)*k+4; _,_,zb=raster(px,z,TT,SZ,SZ); bias=.006
    xi=np.clip(px[:,0].astype(int),0,SZ-1); yi=np.clip(px[:,1].astype(int),0,SZ-1); vis=1/(1+np.exp((z-zb[yi,xi]-bias)*900)); c_=np.clip(NN@d,0,1); c_=np.where(isdbl,.5,c_); hemi=.35+.65*np.clip(d[2]*.5+.5,0,1); acc+=vis*c_*hemi; wsum+=c_*hemi
ao=np.clip(acc/wsum,0,1); ao=.30+.70*np.clip(ao*1.12,0,1)**.9
for i,p in enumerate(parts):
    a=ao[off[i]:off[i+1]]
    if p['name'] in ('head',): a=.62+.38*a
    if p['name'] in ('mouth',): a=np.ones_like(a)*.6
    if p['name'] in ('teeth',): a=np.interp(np.abs(p['v'][:,0]),[0,.014,.030],[1,.95,.6])
    if p['name'].startswith('eye'): a=.8+.2*a
    p['col']=p['col']*a[:,None]
print("shaded",round(time.time()-t0,1))
# ================================================================ out: metres, y up, facing +z
SC=1.80/(1.6862+SOLE); 
def gl(v): return np.c_[v[:,0],v[:,2]+SOLE,-v[:,1]]*SC
V=gl(VV); N=np.c_[NN[:,0],NN[:,2],-NN[:,1]]; uv=np.vstack([p['uv'] for p in parts]); uv=np.c_[uv[:,0]/2,1-uv[:,1]]; col=np.vstack([p['col'] for p in parts]); r=np.concatenate([p['r'] for p in parts]); w=np.vstack([p['w'] for p in parts])
top=np.argsort(-w,1)[:,:4]; tw=np.take_along_axis(w,top,1); tw/=tw.sum(1,keepdims=True); q=np.round(tw*255).astype(int); q[:,0]+=255-q.sum(1); top=np.where(q>0,top,0)
o=S+f"out_{LV}"; meta=dict(count=len(V),tris=len(TT),names=[n.replace(".","_") for n in names],parent=PZ.PA.tolist(),at=gl(P).tolist(),parts=[dict(name=p['name'],first=int(off[i]),count=len(p['v'])) for i,p in enumerate(parts)])
with open(o+".bin","wb") as f:
    for a in (V.astype('<f4'),N.astype('<f4'),uv.astype('<f4'),np.c_[np.clip(col,0,1)**.5,r].astype('<f4'),top.astype('u1'),q.astype('u1'),TT.astype('<u4')): f.write(a.tobytes())
json.dump(meta,open(o+".json","w")); print("height",V[:,1].min().round(3),V[:,1].max().round(3),"done",round(time.time()-t0,1))
