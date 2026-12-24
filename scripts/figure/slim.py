# his build: slimmer than the base body, head a little larger in proportion (measured on the full-length photo)
import numpy as np
import os; HERE=os.path.dirname(os.path.abspath(__file__)); S=os.environ["FIGURE_WORK"]+"/"
d=dict(np.load(S+"weights.npz")); V=d['V'].copy(); WT=d['WT']; n=[str(x) for x in d['names']]; HD=d['heads'].copy(); TL=d['tails'].copy(); ix={k:i for i,k in enumerate(n)}
def body(p):
    p=p.copy(); z=p[:,2]; k=np.clip((1.46-z)/.06,0,1); k=k*k*(3-2*k); ax=np.abs(p[:,0]); lim=.165; low=np.clip((z-.95)/.12,0,1); f=.185*low+.06*(1-low)
    p[:,0]=np.sign(p[:,0])*(ax-k*f*np.minimum(ax,lim)); p[:,1]=p[:,1]*(1-.07*k*np.clip((z-.9)/.1,0,1)); return p
V0=V; V=body(V); HD=body(HD); TL=body(TL)
def thin(b,amt):
    global V
    i=ix[b]; a,c=HD[i],TL[i]; u=(c-a)/np.linalg.norm(c-a); w=WT[:,i:i+1]; r=(V-a)-((V-a)@u)[:,None]*u; V=V-r*w*amt
for s in "LR":
    thin("arm."+s,.15); thin("forearm."+s,.11); thin("hand."+s,.04); thin("thigh."+s,.09); thin("shin."+s,.08)
thin("neck",-.05)
# a fuller, rounder jaw and ears closer to the head: seen from a few metres his face is an oval (his standing photos),
# and the one close portrait the shape is fitted to does not show how wide the jaw is further back
_h=np.load(S+"head1.npz"); _i=_h['hd']; _w=_h['W']/1000; _e=np.isin(_h['hs'],(4,5)); _x=np.abs(_w[:,0]); _z=_w[:,2]
_g=np.interp(_z,[1.462,1.472,1.482,1.492,1.503,1.514,1.525,1.538],[0,1.0,2.8,4.6,5.6,4.8,2.6,0])/1000; _l=np.clip((_x-.014)/.030,0,1); _jw=np.interp(_w[:,1],[-.150,-.130,-.100,-.060,-.030,-.010],[1.464,1.466,1.472,1.484,1.500,1.510])
_g=_g*_l*_l*(3-2*_l)*np.clip((_z-_jw+.010)/.014,0,1)*np.clip((.005-_w[:,1])/.025,0,1)
V[_i,0]+=np.sign(_w[:,0])*(_g-.0028*np.clip((_x-.070)/.010,0,1)*_e)
PV=np.array([0,-.022,1.475]); HS=1.165; h=ix["head"]
# the jaw and the chin belong to the head: they grow with it (the base weights fade out from the mouth down)
_b=_h['H']; _zj=np.interp(_b[:,1],[-150,-125,-90,-60,-30,0,20],[1436,1438,1443,1455,1468,1488,1508]); _q=np.clip((_b[:,2]-_zj+13)/26,0,1); _q=_q*_q*(3-2*_q)
_o=WT[_i]; _t=np.maximum(_o[:,h],_q); _r=1-_o[:,h]; _s=np.where(_r>1e-6,(1-_t)/np.maximum(_r,1e-6),1)[:,None]; _n2=_o*_s; _n2[:,h]=_t; WT=WT.copy(); WT[_i]=_n2
V=V+WT[:,h:h+1]*(HS-1)*(V-PV); TL[h]=PV+(TL[h]-PV)*HS
# the pelvis under trousers is flat at the front: laid on a smooth curve between the hips
k=(V[:,1]<-.02)&(V[:,2]>.74)&(V[:,2]<1.0)&(abs(V[:,0])<.12)
z=V[:,2]; front=-.093-.012*np.clip((z-.86)/.1,0,1)+.05*np.clip((.86-z)/.12,0,1)**1.5; curve=front+1.6*V[:,0]**2; w=np.clip((z-.74)/.05,0,1)*np.clip((1.0-z)/.05,0,1)*np.clip((.075-abs(V[:,0]))/.03,0,1); w=w*w*(3-2*w)
m=k&(V[:,1]<curve); V[m,1]+=((curve-V[:,1])*w)[m]
d.update(WT=WT,V=V,heads=HD,tails=TL); np.savez(S+"weights2.npz",**d,pivot=PV,hs=HS)
q=(WT[:,h]<.5); sh=V[q&(V[:,2]>1.25)]; print("height",V[:,2].max(),"shoulders",np.ptp(V[(V[:,2]>1.25)&(V[:,2]<1.36)][:,0]))
