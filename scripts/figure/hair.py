# short dark wavy hair: a soft body of hair with some thousand curved locks over it
HAIR=rgb(19,15,14); W_=hh['W']; Hb=hh['H']; earf=np.isin(hh['hs'],(4,5))
def hline(p):
    an=np.degrees(np.abs(np.arctan2(p[:,0],-(p[:,1]+45)))); return np.interp(an,[0,20,35,48,58,66,74,82,92,100,112,130,150,180],[1631,1632,1628,1617,1597,1574,1553,1545,1572,1578,1560,1512,1487,1482]),an
hl,an=hline(Hb); up=Hb[:,2]-hl; sel=(up>-3)&~earf&(Hb[:,2]>1470); fk=sel[fh].all(1); u=np.unique(fh[fk]); r=np.full(len(Hb),-1); r[u]=np.arange(len(u)); hv0,hf0=HB[u],r[fh[fk]]; hbse=Hb[u]
bm=bmesh.new(); lay_=[bm.verts.layers.float.new(n) for n in ("x","y","z")]; lay=[bm.verts.layers.float[n] for n in ("x","y","z")]; vs=[bm.verts.new(p) for p in hv0]
for q in hf0:
    try: bm.faces.new([vs[i] for i in dict.fromkeys(q.tolist())])
    except ValueError: pass
for v,b in zip(vs,hbse): v[lay[0]],v[lay[1]],v[lay[2]]=b
# the cut edge of the scalp is a staircase: lay it on the hairline itself
for v in bm.verts:
    if v.is_boundary:
        b=np.array([[v[lay[0]],v[lay[1]],v[lay[2]]]]); h_,a_=hline(b); d=float(h_[0]-b[0,2])+3.0+.7*math.sin(a_[0]*.33)+.5*math.sin(a_[0]*1.13+1)
        if abs(d)<14: v.co.z+=d*HS/1000; v.co.y+=max(0,1-a_[0]/70)*.38*d*HS/1000; v[lay[2]]+=d
if FULL: bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges],cuts=1,use_grid_fill=True)
bmesh.ops.triangulate(bm,faces=bm.faces); bm.verts.ensure_lookup_table(); hv=np.array([v.co for v in bm.verts]); hb=np.array([[v[l] for l in lay] for v in bm.verts]); bm.verts.index_update(); hf=np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free()
hn=lib3.normals(hv*1000,hf); ct=hp(np.array([0,-40,1590.])); 
if ((hv-ct)*hn).sum(1).mean()<0: hf=hf[:,::-1]; hn=-hn
def thickness(b):
    """millimetres of hair over the scalp (base head coordinates): high on top, a fade at the sides"""
    h,a=hline(b); up=np.clip(b[:,2]-h,0,None); z=b[:,2]; t=np.interp(z,[1480,1520,1560,1585,1605,1625,1645,1670],[.8,1.3,2.0,2.8,4.4,7.6,11.5,14.0]); si=np.interp(a,[42,66,140,165],[0,1,1,0]); t=t*(1-si)+np.minimum(t,np.interp(z,[1480,1560,1600,1622,1640,1656,1672],[.7,1.4,2.3,3.8,7.0,10.,13.]))*si; front=np.interp(a,[0,40,75],[1,1,0]); t=np.maximum(t,front*np.interp(up,[0,5,12,26,40],[1.2,5.5,10.5,15.0,16.0])); side=np.interp(a,[60,80,110,130],[0,1,1,0]); t=t*(1-side*.30*np.clip((1625-z)/25,0,1)); return t*np.clip(up/11+.04,0,1)*HS
th_=thickness(hb)/1000; lum=wrap_noise(hv*1000,5.2,41)*.6+wrap_noise(hv*1000,2.6,42)*.4; big=wrap_noise(hv*1000,9.5,43)
# hair springs up and slightly to his left, as in the photo
flow0=np.array([.30,-.12,.40]); sh_=hv+hn*(th_*(.58+.30*lum+.34*big*np.clip(th_/.012,0,1)))[:,None]+flow0*th_[:,None]*.16
hn2=lib3.normals(sh_*1000,hf); edge=(hb[:,2]-hline(hb)[0])+2.4*wrap_noise(hv*1000,1.7,44)+1.5*wrap_noise(hv*1000,4,45); root=np.clip((edge+2.2)/3.4,0,1)[:,None]; root=root*root*(3-2*root); add("cap",sh_,hf,col=np.clip(HAIR*(.62+.5*np.clip(lum+.35,0,1))[:,None]*root+rgb(118,84,64)*(1-root),0,1),rough=.5,w=np.tile(hbone,(len(sh_),1)),n=hn2)
rg=np.random.default_rng(11); T_=hf; ar=np.linalg.norm(np.cross(hv[T_[:,1]]-hv[T_[:,0]],hv[T_[:,2]]-hv[T_[:,0]]),axis=1); fe=((hline(hb)[1][T_].mean(1)<62)&((hb[:,2]-hline(hb)[0])[T_].mean(1)<30)); pr=ar*np.clip(th_[T_].mean(1)/.008,.45,1.4)*(1+3.2*fe); pr/=pr.sum(); NL=8600 if FULL else 2500; sg_=6 if FULL else 5
tk=rg.choice(len(T_),NL,p=pr); bc=rg.dirichlet([1,1,1],NL); mixv=lambda A:(A[T_[tk]]*bc[...,None]).sum(1); rp=mixv(hv); rn=mixv(hn); rn/=np.linalg.norm(rn,axis=1,keepdims=True); rt=(th_[T_[tk]]*bc).sum(1); rb=mixv(hb)
sw=np.c_[wrap_noise(rp*1000,16,51),wrap_noise(rp*1000,16,52),wrap_noise(rp*1000,16,53)]
fwd=np.clip((-rn[:,1]-.45)/.4,0,1)[:,None]; fl=np.array([.85,-.30,-.05])*(1-fwd)+np.array([.42,-.1,.95])*fwd+sw*.55+rg.normal(size=(NL,3))*(.08+.26*(rg.random(NL)<.05)[:,None]); backf=np.clip((rb[:,1]+10)/60,0,1)[:,None]; sidef=np.clip((1624-rb[:,2])/26,0,1)[:,None]*np.clip((np.abs(rb[:,0])-38)/20+backf[:,0],0,1)[:,None]
fl=fl*(1-backf)+(np.array([.15,.55,-.45])+sw*.4+rg.normal(size=(NL,3))*.17)*backf; fl=fl*(1-sidef)+(np.array([0,.45,-1.])+rg.normal(size=(NL,3))*.16)*sidef
ha_=hline(rb); sa=np.degrees(np.arctan2(rb[:,0],-(rb[:,1]+45))); nz=np.sin(sa*.19+1.1)+.7*np.sin(sa*.43+2.3)+.45*np.sin(sa*.91+.4); fri=(ha_[1]<50)&(rb[:,2]-ha_[0]<15)&(rg.random(NL)<np.clip(.10+.42*nz,.04,.7)*np.interp(sa,[-50,-10,12,50],[1,1,.7,.45])); nf=int(fri.sum()); fl[fri]=np.array([.55,-.25,-.85])+np.c_[.45*np.sin(sa[fri]*.37+2),0*sa[fri],0*sa[fri]]+rg.normal(size=(nf,3))*np.array([.16,.06,.12])
fl-=rn*(fl*rn).sum(1,keepdims=True); fl/=np.linalg.norm(fl,axis=1,keepdims=True); bi=np.cross(rn,fl); L_=rt*rg.uniform(1.5,2.5,NL)+.0032; cr=np.clip(rt/.018,.04,1)*rg.uniform(.0014,.0038,NL); L_[fri]=rg.uniform(.006,.015,nf)+.010*np.clip(nz[fri]/1.6,0,1); cr[fri]=rg.uniform(.0010,.0022,nf); rt=np.where(fri,np.maximum(rt,.0045),rt); ph_=rg.random(NL)*6.283; tw_=rg.choice([-1,1],NL)*rg.uniform(2.0,3.9,NL); wid=(.00185 if FULL else .0036)*rg.uniform(.6,1.4,NL)*np.clip(rt/.014,.5,1)*np.where(fri,.72,1)
pts=[];wv=[];nm=[]
for j in range(sg_):
    t=j/(sg_-1); lift=rt*(.66+.46*np.sin(min(t*1.5,1.57)))*(1-.22*t*t); c=rp+rn*lift[:,None]+fl*(L_*t*.86)[:,None]+(bi*np.cos(ph_+tw_*t)[:,None]+rn*np.sin(ph_+tw_*t)[:,None]*.75)*(cr*t**.7)[:,None]+flow0*(rt*.16)[:,None]; pts.append(c); wv.append(wid*np.interp(t,[0,.25,.7,1],[.8,1,.8,.12]))
pts=np.array(pts)
# locks gather into curls: towards the tip each one leans to the middle of its clump, and the clump itself waves
for grp,K,big_,hold in ((np.where(~fri)[0],330,(.0022,.0050),.70),(np.where(fri)[0],26,(.0012,.0028),.80)):
    if len(grp)<K: continue
    cc=grp[rg.choice(len(grp),K,replace=False)]; own=np.concatenate([np.argmin(((rp[g_][:,None]-rp[cc][None])**2).sum(2),1) for g_ in np.array_split(grp,12)]); ro=rg.uniform(*big_,K)*np.clip(rt[cc]/.013,.05,1); p0=rg.random(K)*6.283; tw0=rg.choice([-1,1],K)*rg.uniform(2.6,4.6,K)
    for j in range(sg_):
        t=j/(sg_-1); mid=pts[j][cc]+(bi[cc]*np.cos(p0+tw0*t)[:,None]+rn[cc]*np.sin(p0+tw0*t)[:,None]*.9)*(ro*t**.8)[:,None]; pts[j][grp]+=(mid[own]-pts[j][grp])*(hold*t**1.15*np.clip(rt[grp]/.009,.1,1))[:,None]
tan=np.gradient(pts,axis=0); tan/=np.linalg.norm(tan,axis=2,keepdims=True)+1e-9
v_=np.zeros((NL,sg_,2,3)); n_=np.zeros_like(v_)
for j in range(sg_):
    s=np.cross(tan[j],rn); s/=np.linalg.norm(s,axis=1,keepdims=True)+1e-9; v_[:,j,0]=pts[j]-s*wv[j][:,None]; v_[:,j,1]=pts[j]+s*wv[j][:,None]; o_=pts[j]-ct; o_/=np.linalg.norm(o_,axis=1,keepdims=True); f_=np.cross(s,tan[j]); f_*=np.sign((f_*o_).sum(1,keepdims=True)+1e-9); a=f_*.62+o_*.5
    n_[:,j,0]=a-s*.45; n_[:,j,1]=a+s*.45
n_/=np.linalg.norm(n_,axis=3,keepdims=True); id_=np.arange(NL)[:,None]*sg_*2+np.arange(sg_-1)[None]*2; q=np.stack([id_,id_+1,id_+3,id_+2],-1).reshape(-1,4); vv=v_.reshape(-1,3); q3=tris(q); fn=np.cross(vv[q3[:,1]]-vv[q3[:,0]],vv[q3[:,2]]-vv[q3[:,0]]); fl_=(fn*n_.reshape(-1,3)[q3[:,0]]).sum(1)<0; q3[fl_]=q3[fl_][:,::-1]
sh=rg.uniform(.7,1.25,NL)[:,None]*np.interp(np.arange(sg_)/(sg_-1),[0,.5,1],[.55,1,1.25])[None]; cl=(HAIR[None,None]*sh[...,None]).repeat(2,1).reshape(-1,3)
add("locks",vv,q3,col=np.clip(cl,0,1),rough=.58,w=np.tile(hbone,(len(vv),1)),n=n_.reshape(-1,3))
