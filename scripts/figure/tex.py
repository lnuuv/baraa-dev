import sys,numpy as np,time
import os; HERE=os.path.dirname(os.path.abspath(__file__)); S=os.environ["FIGURE_WORK"]+"/"
sys.path.insert(0,HERE); from marks import *; from lib3 import *
SZ=1024
d=np.load(S+"body1.npz"); F0=d['li'].reshape(-1,4); uv0=d['uv'].reshape(-1,4,2); fs0=d['fs']
h=np.load(S+"head1.npz"); W,H,HF,hd,hs=h['W'],h['H'],h['F'],h['hd'],h['hs']
keep=np.full(len(d['co']),-1); keep[hd]=np.arange(len(hd)); fk=np.where((keep[F0]>=0).all(1))[0]; FS=fs0[fk]; U0=uv0[fk]
fit=np.load(S+"fit.npz"); cams,fl,cc=fit['cams'],fit['f'],fit['c']; ey=np.load(S+"eyes1.npz")
srgb=lambda x:np.where(x<=.0031308,12.92*x,1.055*np.maximum(x,1e-9)**(1/2.4)-.055); lin=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
# ---------------------------------------------------------------- unwrap: a cylinder round the head, wide at the face, one seam at the back
def gz(z): return np.where(z<1640,(z-1395)/245*.84,.84+np.minimum(z-1640,55)/55*.035)
ear=np.isin(FS,(4,5)); UV=np.zeros((len(HF),4,2)); c=W[HF]
th=np.arctan2(c[...,0],-(c[...,1]+45)); m=th.mean(1); wrap=(np.ptp(th,axis=1)>np.pi); th[wrap]=np.where(th[wrap]<0,th[wrap]+2*np.pi,th[wrap]) ; t=th/np.pi
a=1.2; UV[...,0]=.5+.5*np.sign(t)*(1+a)*abs(t)/(1+a*abs(t))*.985; UV[...,1]=np.clip(gz(c[...,2]),.002,.874)
strip=.885; hh=.112
for s,tile,x0 in ((5,(0,0),.005),(4,(0,2),.12)):
    k=FS==s; q=U0[k]-tile; lo=q.reshape(-1,2).min(0); sc=hh/(q.reshape(-1,2).max(0)-lo)[1]; UV[k]=(q-lo)*sc+[x0,strip]
use=(H[HF][...,2].min(1)>1372)&~np.isin(FS,(2,3)); print("faces kept",use.sum())
T=tris(np.arange(len(HF)*4).reshape(-1,4)); vi=HF.reshape(-1); tf=np.r_[np.arange(len(HF)),np.arange(len(HF))]; T=T[use[tf]]
P=UV.reshape(-1,2)*SZ; P=np.c_[P[:,0],SZ-P[:,1]]
rad=np.hypot(W[vi,0],W[vi,1]+45)   # where the cylinder overlaps itself the outermost surface wins
tid,bar,_=raster(P,-rad,T,SZ,SZ); on=tid>=0; tt=T[tid[on]]; b=bar[on]
N=normals(W,tris(HF)); HN=tris(HF)
pos=(W[vi[tt]]*b[...,None]).sum(1); nor=(N[vi[tt]]*b[...,None]).sum(1); nor/=np.linalg.norm(nor,axis=1,keepdims=True); base=(H[vi[tt]]*b[...,None]).sum(1); tfs=hs[vi[tt]][:,0]
# vertex on the other side of the face
from collections import defaultdict
g=defaultdict(list)
for i,p in enumerate(np.round(H/2).astype(int)): g[tuple(p)].append(i)
mir=np.arange(len(H))
for i,p in enumerate(H*[-1,1,1]):
    q=np.round(p/2).astype(int); cd=[j for dx in(-1,0,1) for dy in(-1,0,1) for dz in(-1,0,1) for j in g.get((q[0]+dx,q[1]+dy,q[2]+dz),())]
    if cd: mir[i]=min(cd,key=lambda j:((H[j]-p)**2).sum())
mt=mir[vi[tt]]; mpos=(W[mt]*b[...,None]).sum(1); mnor=(N[mt]*b[...,None]).sum(1); mnor/=np.maximum(np.linalg.norm(mnor,axis=1,keepdims=True),1e-9)
# ---------------------------------------------------------------- the photo
ph=lin(load(S+"photos/p04.png")); ph_h,ph_w=ph.shape[:2]
def bil(im,p):
    x=np.clip(p[:,0]-.5,0,im.shape[1]-1.001); y=np.clip(p[:,1]-.5,0,im.shape[0]-1.001); i,j=x.astype(int),y.astype(int); u,v=x-i,y-j
    if im.ndim==3: u,v=u[:,None],v[:,None]
    return im[j,i]*(1-u)*(1-v)+im[j,i+1]*u*(1-v)+im[j+1,i]*(1-u)*v+im[j+1,i+1]*u*v
def poly(pts,w,h_):
    yy,xx=np.mgrid[0:h_,0:w]+.5; ins=np.zeros((h_,w),bool); q=np.array(pts,float)
    for i in range(len(q)):
        x1,y1=q[i];x2,y2=q[(i+1)%len(q)]; cr=((y1>yy)!=(y2>yy)); ins^=cr&(xx<(x2-x1)*(yy-y1)/((y2-y1) if y2!=y1 else 1e-9)+x1)
    return ins
def blur(a,r):
    k=np.exp(-.5*(np.arange(-3*r,3*r+1)/r)**2); k/=k.sum(); 
    for ax in (0,1): a=np.apply_along_axis(lambda v:np.convolve(np.pad(v,3*r,mode='edge'),k,'valid'),ax,a)
    return a
OUTL=[(143,360),(149,380),(158,400),(171,420),(187,438),(202,454),(216,464),(231,471),(250,476),(268,477),(290,473.5),(308,464),(325,450),(343,434),(362,416),(380,397),(396,372),(402,350),(405,339),(419,339.5),(436,325),(451,292),(446,255),(438,232),(427,222.5),(418,215),(418,190),(416,130),(405,100),(385,80),(330,62),(255,45),(180,75),(135,130),(125,160),(122,250),(116,257),(109.5,290),(112,320),(120,350),(138,369.5)]
ok=blur(poly(OUTL,ph_w,ph_h).astype(float),5); ok=np.clip((ok-.78)/.2,0,1)
R=rot(cams[0][:3])@AX; eyepos=C0-R.T@(cams[0][3:]*100)
K=2; vp,vz=cam(W,cams[0],fl[0],cc[0]); _,_,zb=raster(vp*K,vz,HN,ph_w*K,ph_h*K); zb=np.where(np.isfinite(zb),zb,1e6)
def look(p,n):
    q,z=cam(p,cams[0],fl[0],cc[0]); v=eyepos-p; v/=np.linalg.norm(v,axis=1,keepdims=True); f=(n*v).sum(1)
    see=(z<bil(zb,q*K)+3.0); return q,np.clip(f,0,1)*see*bil(ok,q)
qd,wd=look(pos,nor); qm,wm=look(mpos,mnor); cd=bil(ph,qd); cm=bil(ph,qm)
# ---------------------------------------------------------------- take the light of that evening out of the photo
def sh(n): x,y,z=n.T; return np.c_[np.ones(len(n)),x,y,z,x*y,y*z,x*z,x*x-y*y,3*z*z-1]
lum=cd@[.3,.6,.1]
feat=np.zeros((ph_h,ph_w)); 
for q in ([(191,364),(230,357),(250,358),(277,350),(325,352),(320,368),(298,392),(255,406),(215,396)],[(150,268),(160,246),(195,243),(224,256),(222,268),(180,272)],[(278,256),(290,238),(315,230),(352,242),(350,252),(310,256)],
          [(140,240),(150,218),(195,210),(228,218),(226,232),(180,232)],[(262,222),(275,205),(320,190),(362,206),(362,220),(310,216)],[(210,340),(218,324),(250,322),(285,322),(292,332),(250,345)]): feat+=poly(q,ph_w,ph_h)
hairl=poly([(131,280),(133,235),(146,190),(152,166),(172,148),(200,134),(230,122),(255,112),(290,108),(322,112),(345,128),(362,150),(378,178),(392,210),(400,240),(405,338),(402,350),(380,397),(325,450),(268,477),(202,454),(149,380)],ph_w,ph_h)
skin=(wd>.35)&(bil(feat,qd)<.05)&(bil(hairl.astype(float),qd)>.98)&(tfs!=5)&(tfs!=4); print("skin texels",skin.sum())
B=sh(nor); wt=skin*1.; coef=None
for it in range(6):
    A=B*wt[:,None]; coef=np.linalg.lstsq(A.T@B+np.diag([0]+[skin.sum()*4e-4]*3+[skin.sum()*3e-3]*5),A.T@cd,rcond=None)[0]
    r=np.log(np.maximum(cd,1e-4)/np.maximum(B@coef,1e-3)).mean(1); wt=skin*np.exp(-(r/.22)**2)
def light(n): s=sh(n)@coef; return s
mean=np.average(cd[skin],axis=0,weights=wt[skin]); print("mean skin (srgb)",np.round(srgb(mean)*255))
TARGET=lin(np.array([177,122,106.])/255)
def albedo(col,n):
    s=light(n)/mean; g=np.clip(s@[.3,.6,.1],.42,1.75)[:,None]; tint=np.clip(s/g,.8,1.25); return col/(g*tint)**.88
ad,am=albedo(cd,nor),albedo(cm,mnor); gain=TARGET/np.average(ad[skin],axis=0,weights=wt[skin]); ad*=gain; am*=gain; print("gain",np.round(gain,2))
pd=np.clip((wd-.24)/.45,0,1)**2; pm=np.clip((wm-.24)/.45,0,1)**2*.2
earT=np.isin(tfs,(4,5)); rs=pos[:,0]<0; pd[earT&rs]*=.02     # his left ear is the clear one: it serves for both sides
tot=pd+pm; col=(ad*pd[:,None]+am*pm[:,None])/np.maximum(tot,1e-6)[:,None]; conf=np.clip(tot/.06,0,1)
# ---------------------------------------------------------------- hair ground, neck and everything the photo does not show
q2=(qd*pd[:,None]+qm*pm[:,None])/np.maximum(tot,1e-6)[:,None]
def hairline(p):  # height of the hairline (base head, mm) by angle round the head
    an=np.degrees(np.abs(np.arctan2(p[:,0],-(p[:,1]+45)))); return np.interp(an,[0,20,35,48,58,66,74,82,92,100,112,130,150,180],[1627,1628,1624,1614,1595,1573,1553,1545,1572,1578,1560,1512,1487,1482])
hl=hairline(base); hairM=np.clip((base[:,2]-hl)/7+.5,0,1); hairM[earT]=0
rng=np.random.default_rng(1)
def noise(p,s,sd): 
    r_=np.random.default_rng(sd); o=np.zeros(len(p))
    for k in range(6): v=r_.normal(size=3); v/=np.linalg.norm(v); o+=np.sin((p@v)/s*(1+.35*k)+r_.random()*7)
    return o/6
fill=TARGET*np.array([.95,.92,.9])*(1+.05*noise(pos,9,1)+.04*noise(pos,3,2))[:,None]
fill=np.where(earT[:,None],TARGET*[1.0,.86,.82],fill)
HAIR=lin(np.array([24,19,17.])/255); fill=fill*(1-hairM[:,None])+HAIR*(1+.5*noise(pos*[1,1,.4],1.4,5))[:,None]*hairM[:,None]
conf=conf*np.where(earT,1,np.clip((base[:,2]-1454)/10,0,1)*np.clip((nor[:,2]+.62)/.27,0,1)); sidef=np.clip((base[:,2]-(hl+16))/8,0,1)*(~earT); conf=conf*(1-sidef)
out=col*conf[:,None]+fill*(1-conf[:,None])
fm=np.clip(bil(blur(np.clip(feat,0,1),2),q2),0,1); sk_=np.zeros((SZ,SZ)); lm=np.zeros((SZ,SZ,3)); w_=(conf>.5)*(1-hairM)*(1-fm)*(~earT); sk_[on]=w_; lm[on]=np.log(np.maximum(out,1e-3))*w_[:,None]
g_w=blur(sk_,26)+1e-6; lowf=np.stack([blur(lm[...,i],26)/g_w for i in range(3)],-1); mean_l=np.log(TARGET*np.array([.97,.94,.92])); corr=np.clip((mean_l-lowf)*.62,-.5,.5)[on]*(np.clip(g_w[on]/.15,0,1)*(1-hairM)*np.clip(conf/.5,0,1)*(1-.5*fm)*(~earT))[:,None]; out=out*np.exp(corr)
# folds and shadows of that evening's smile: kept, but as a hint (the 3D light draws its own)
lm2=np.zeros((SZ,SZ,3)); w2_=(conf>.3)*(1-hairM)*(1-np.clip(fm*2,0,1))*(~earT); sk2=np.zeros((SZ,SZ)); sk2[on]=w2_; lo_=np.log(np.maximum(out,1e-3)); lm2[on]=lo_*w2_[:,None]; g2=blur(sk2,15)+1e-6; md=np.stack([blur(lm2[...,i],15)/g2 for i in range(3)],-1)[on]
dl=(lo_-md)@[.3,.6,.1]; ch_=(lo_-md)-dl[:,None]; zone=(np.clip(g2[on]/.2,0,1)*w2_*(base[:,2]<1560)); ds=np.where(dl<0,-.5*dl,-.15*dl)-np.minimum(dl,0)*.45*np.clip((1482-base[:,2])/14,0,1); out=out*np.exp((ds[:,None]-.6*ch_)*zone[:,None])
# the hairline: fine single hairs growing over the skin, no edge
hrng=np.random.default_rng(5); ang_=np.degrees(np.arctan2(base[:,0],-(base[:,1]+45))); up_=base[:,2]-hl; hs_=np.zeros(len(base)); front_=(~earT)&(np.abs(ang_)<100)&(up_>-16)&(up_<8); fi=np.where(front_)[0]; ax_=ang_[fi]*1.35; uz=up_[fi]
for k_ in range(2100):
    a0=hrng.uniform(-135,135); z0=7-hrng.exponential(2.7); ln=hrng.uniform(3,7); sl=hrng.uniform(-.2,.75); wd_=hrng.uniform(.14,.26); m_=(np.abs(ax_-a0)<9)&(uz>z0-.5)&(uz<z0+ln+.5); 
    if m_.any(): t_=(uz[m_]-z0)/ln; dx_=np.abs(ax_[m_]-a0-sl*ln*t_*t_); hs_[fi[m_]]=np.maximum(hs_[fi[m_]],np.clip(1.4-dx_/wd_,0,1)*np.clip(t_*3,0,1)*.8)
out=out*(1-hs_[:,None])+HAIR*1.3*hs_[:,None]
br=np.zeros((ph_h,ph_w)); 
for q in ([(138,242),(150,216),(195,208),(230,217),(228,234),(180,234)],[(260,224),(274,203),(320,188),(364,204),(364,222),(310,218)]): br+=poly(q,ph_w,ph_h)
bm_=bil(blur(np.clip(br,0,1),2),q2)*(conf>.2); l_=out@[.3,.6,.1]; l0=TARGET@[.3,.6,.1]; out=out*(1-bm_[:,None]*(1-np.clip(l_/(l0*.86),.1,1)[:,None]**.95))
# the inside of the lips, which the photo cannot see: dark, not skin
_lp=W[np.r_[ey['ulip'],ey['llip']]]; _dd=np.full(len(pos),9e9); _nb=np.where((np.abs(pos[:,0]-_lp[:,0].mean())<40)&(np.abs(pos[:,2]-_lp[:,2].mean())<16)&(pos[:,1]<_lp[:,1].max()+14))[0]
for _s in range(0,len(_nb),4000): _k=_nb[_s:_s+4000]; _dd[_k]=np.sqrt(((pos[_k][:,None]-_lp[None])**2).sum(2).min(1))
_in=np.clip((3.2-_dd)/1.2,0,1)*np.clip((.34-wd)/.16,0,1); _in=np.maximum(_in,((conf<.35)&(np.abs(base[:,0])<31)&(base[:,2]>1497.5)&(base[:,2]<1510)&(base[:,1]<-60))*1.); out=out*(1-_in[:,None])+lin(np.array([104,52,46.])/255)*_in[:,None]; print("inner lip texels",int((_in>.5).sum()))
im=np.zeros((SZ,SZ,3)); im[on]=np.clip(out,.002,1); rough=np.zeros((SZ,SZ)); 
lipM=np.zeros(len(pos)); lp=poly(VU04[0:]+VL04[::-1],ph_w,ph_h).astype(float); lipM=bil(blur(lp,1),qd)*(wd>.1)*(pos[:,2]<1535)
im[on]*=1-lipM[:,None]*(1-np.array([.86,.70,.72]))   # his lips are a shade darker than the skin round them
rough[on]=np.clip(.52-.17*lipM+.2*hairM-.05*np.exp(-((pos[:,0])/14)**2)*(base[:,2]>1535)*(1-hairM)+.03*noise(pos,1.1,8),.2,.9)
def dilate(im,on,n):
    im=im.copy(); on=on.copy()
    for _ in range(n):
        s=np.zeros_like(im); c_=np.zeros(on.shape)
        for dy,dx in ((0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)):
            o=np.roll(on,(dy,dx),(0,1)); s+=np.roll(im,(dy,dx),(0,1))*(o[...,None] if im.ndim==3 else o); c_+=o
        new=~on&(c_>0); im[new]=s[new]/(c_[new][:,None] if im.ndim==3 else c_[new]); on|=new
    return im
im=dilate(im,on,8); rough=dilate(rough,on,8)
# ---------------------------------------------------------------- strip on top: a skin patch, an eye, the teeth
yy,xx=np.mgrid[0:SZ,0:SZ]; U=(xx+.5)/SZ; Vv=1-(yy+.5)/SZ
def patch(x0,w): k=(U>=x0)&(U<x0+w)&(Vv>=strip-.004); return k,(U[k]-x0)/w,(Vv[k]-strip)/hh
k,u,v=patch(.235,.112); p=np.c_[u*60,v*60,0*u]; im[k]=TARGET*np.array([.95,.92,.9])*(1+.035*noise(p,4,11)+.03*noise(p,1.2,12)+.02*noise(p,9,13))[:,None]; rough[k]=.55
k,u,v=patch(.352,.112); r=np.hypot(u-.5,v-.5)*2*12.   # eye seen from the front: r in mm from the middle of the iris
an=np.arctan2(v-.5,u-.5); st=.5+.5*np.sin(an*37+3*np.sin(an*5)); iris=lin(np.array([46,27,17.])/255)*(.65+.7*st*np.clip((r-2)/3,0,1))[:,None]*(1-.75*np.clip((r-4.9)/1.0,0,1))[:,None]
scl=lin(np.array([214,203,196.])/255)*(1-.28*np.clip((r-7)/5,0,1))[:,None]*np.array([1,.97,.95]); vein=np.clip(noise(np.c_[u*30,v*30,0*u],1.5,21)-.35,0,1)[:,None]*np.clip((r-7)/4,0,1)[:,None]; scl=scl*(1-vein*[.1,.5,.5])
e_=np.clip((r-5.75)/.5,0,1)[:,None]; c_=iris*(1-e_)+scl*e_; pu=np.clip((r-1.9)/.35,0,1)[:,None]; im[k]=np.clip(c_*pu+.002*(1-pu),0,1); rough[k]=.06
# teeth: the real ones, from the photo, on a shallow arch behind the lips
up,lo=ey['ulip'],ey['llip']; lip=np.r_[W[up],W[lo]]; cz=lip[:,2]; xc=(W[up[0],0]+W[up[-1],0])/2; hw=(W[up[-1],0]-W[up[0],0])/2+1.5
yf=W[up[len(up)//2],1]+5.0; nx,nz=29,9; gx=np.linspace(-1,1,nx); gz_=np.linspace(lip[:,2].min()-3,lip[:,2].max()+3,nz)
TX=xc+gx*hw; TY=yf+ (gx*hw)**2/46.; tv=np.array([[TX[i],TY[i],gz_[j]] for j in range(nz) for i in range(nx)]); tf_=np.array([[j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i] for j in range(nz-1) for i in range(nx-1)])
tx0,tw=.47,.5; tuv=np.array([[tx0+tw*(gx[i]+1)/2,strip+hh*j/(nz-1)] for j in range(nz) for i in range(nx)])
k,u,v=patch(tx0-.004,tw+.008); u=np.clip(u*(tw+.008)/tw-.004/tw,0,1); px=xc+(u*2-1)*hw; tp=np.c_[px,yf+(px-xc)**2/46.,gz_[0]+v*(gz_[-1]-gz_[0])]
q,_=cam(tp,cams[0],fl[0],cc[0]); U_,L_=np.array(U04,float),np.array(L04,float); top=np.interp(q[:,0],U_[:,0],U_[:,1])+1.6; bot=np.interp(q[:,0],L_[:,0],L_[:,1])-1.6; m_=(top+bot)/2; bad=top>bot; top[bad]=bot[bad]=m_[bad]
q[:,1]=np.clip(q[:,1],top,bot); q[:,0]=np.clip(q[:,0],193,323); tc=bil(ph,q)*gain*.80; g_=tc@[.3,.6,.1]; sat=.42; tc=g_[:,None]+(tc-g_[:,None])*sat; im[k]=np.clip(tc,.002,.85); rough[k]=.22
save(S+"skin.png",srgb(im)); save(S+"skin_r.png",rough)
np.savez(S+"headtex.npz",UV=UV[use],F=HF[use],W=W,fs=FS[use],tv=tv,tf=tf_,tuv=tuv,eyes=ey['c'],hairline=np.zeros(1))
# ---------------------------------------------------------------- preview: the head itself, from the photo's camera and from the front
def view(p,f,c,w,hgt,R_):
    V=[W,tv]; Tt=[tris(HF[use])]; UVc=[UV[use].reshape(-1,2)]
    Vs=W[HF[use]].reshape(-1,3); Ns=N[HF[use]].reshape(-1,3); Us=UV[use].reshape(-1,2); Q=np.arange(len(Vs)).reshape(-1,4)
    tn=np.tile([0,-1,0.],(len(tf_)*4,1)); 
    Vs=np.r_[Vs,tv[tf_].reshape(-1,3)]; Ns=np.r_[Ns,tn]; Us=np.r_[Us,tuv[tf_].reshape(-1,2)]
    for i,ec in enumerate(ey['c']):   # eyeballs
        n1,n2=24,16; a1=np.linspace(0,2*np.pi,n1+1); a2=np.linspace(0,np.pi*.5,n2+1); A1,A2=np.meshgrid(a1,a2); nn=np.stack([np.sin(A2)*np.cos(A1),-np.cos(A2),np.sin(A2)*np.sin(A1)],-1); pp=ec+nn*RE; uu=np.stack([.352+.112*(.5+nn[...,0]*.5),strip+hh*(.5+nn[...,2]*.5)],-1)
        ql=np.array([[j*(n1+1)+i_,j*(n1+1)+i_+1,(j+1)*(n1+1)+i_+1,(j+1)*(n1+1)+i_] for j in range(n2) for i_ in range(n1)])
        Vs=np.r_[Vs,pp.reshape(-1,3)[ql].reshape(-1,3)]; Ns=np.r_[Ns,nn.reshape(-1,3)[ql].reshape(-1,3)]; Us=np.r_[Us,uu.reshape(-1,2)[ql].reshape(-1,2)]
    Q=tris(np.arange(len(Vs)).reshape(-1,4)); p2,z=cam(Vs,p,f,c); tid,b,_=raster(p2,z,Q,w,hgt); on=tid>=0; q=Q[tid[on]]; b=b[on][...,None]
    n=(Ns[q]*b).sum(1); u=(Us[q]*b).sum(1); col=bil(im,np.c_[u[:,0],1-u[:,1]]*SZ); L=np.array([-.45,-.75,.5]); L/=np.linalg.norm(L); L2=np.array([.8,-.4,.2]); L2/=np.linalg.norm(L2)
    s=np.clip((n@L+.25)/1.25,0,1)*1.5+np.clip(n@L2,0,1)*.4+.3; o=np.full((hgt,w,3),.05); o[on]=col*s[:,None]; return srgb(np.clip(o,0,1))
RE=12.0
b_=np.repeat(np.repeat(srgb(ph)[60:480,110:450],1,0),1,1); a=view(cams[0],fl[0],cc[0]-[110,60],340,420,None)
vs=[view(np.array([0,t_,0,0,0,14.]),2000,(180,190),360,420,None) for t_ in (0,-.6,.6,-1.3)]
save(S+"pv.png",np.hstack([b_,a]+vs))
