# headless Blender: polo or jeans, cut from the body, sewn loose and simulated while the body moves into its stance
import bpy,bmesh,sys,time,numpy as np,math
from mathutils import Vector
import os; HERE=os.path.dirname(os.path.abspath(__file__)); S=os.environ["FIGURE_WORK"]+"/"; sys.path.insert(0,HERE)
which=sys.argv[sys.argv.index("--")+1]; import pose as PZ; V,F,WT,ix=PZ.V,PZ.F,PZ.WT,PZ.ix; t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
hand=WT[:,ix['hand.L']]+WT[:,ix['hand.R']]; fore=WT[:,ix['forearm.L']]+WT[:,ix['forearm.R']]; head=WT[:,ix['head']]; foot=WT[:,ix['foot.L']]+WT[:,ix['foot.R']]
def mesh(n,v,f):
    m=bpy.data.meshes.new(n); m.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new(n,m); sc.collection.objects.link(o); return o
def sub(keepv):
    fk=keepv[F].all(1); u=np.unique(F[fk]); r=np.full(len(V),-1); r[u]=np.arange(len(u)); return u,r[F[fk]]
arm=lambda s:(PZ.HD[ix['arm.'+s]],PZ.HD[ix['forearm.'+s]])
# ---- collider: the body without what the garment never touches, moving from the modelled stance to the final one
cu,cf=sub((hand<.5)&(V[:,2]<1.5)&((fore<.6)|(V[:,2]>.0))) if which=="polo" else sub((hand<.02)&(fore<.02)&(V[:,2]<1.25))
col=mesh("body",V[cu],cf); steps=8; col.shape_key_add(name="Basis"); MOVE=20
for k in range(1,steps+1):
    R,P=PZ.pose(k/steps); W=PZ.skin(V[cu],WT[cu],R,P); sk=col.shape_key_add(name=f"p{k}"); sk.data.foreach_set("co",W.ravel())
    f1=1+MOVE*(k-1)/steps; f2=1+MOVE*k/steps; f3=1+MOVE*(k+1)/steps
    for f,v in ((f1,0),(f2,1))+(((f3,0),) if k<steps else ()): sk.value=v; sk.keyframe_insert("value",frame=f)
for fc in (col.data.shape_keys.animation_data.action.fcurves if hasattr(col.data.shape_keys.animation_data.action,"fcurves") else [c for l in col.data.shape_keys.animation_data.action.layers for st in l.strips for bag in st.channelbags for c in bag.fcurves]):
    for kp in fc.keyframe_points: kp.interpolation='LINEAR'
md=col.modifiers.new("col",'COLLISION'); cs=col.collision; cs.thickness_outer=.004; cs.thickness_inner=.02; cs.cloth_friction=12 if which=="polo" else 20; cs.damping=.5
# ---- pattern
if which=="polo": keepv=(V[:,2]>.8)&(V[:,2]<1.5)&(fore<.75)&(hand<.01)&(head<.4)
else: keepv=(V[:,2]<1.06)&(hand<.01)&(fore<.01)&(V[:,2]>.055)
gu,gf=sub(keepv); N=np.zeros_like(V)
import lib3; N=lib3.normals(V,lib3.tris(F))
ease=.0145 if which=="polo" else .009
if which=="polo":
    hem=np.clip((1.12-V[gu,2])/.25,0,1); off=ease+.010*hem
else:
    z=V[gu,2]; off=ease+.02*np.clip((.66-z)/.4,0,1)-.004*np.clip((z-.85)/.1,0,1)
G=V[gu]+N[gu]*off[:,None]; g=mesh("cloth",G,gf); bm=bmesh.new(); bm.from_mesh(g.data)
def cut(co,no,sel=lambda c:True,clear=True):
    fs=[f for f in bm.faces if sel(f.calc_center_median())]; geom=list(set([v for f in fs for v in f.verts]))+list(set([e for f in fs for e in f.edges]))+fs
    bmesh.ops.bisect_plane(bm,geom=geom,plane_co=Vector(co),plane_no=Vector(no),dist=1e-5)
    if clear:
        n=Vector(no); c=Vector(co); bmesh.ops.delete(bm,geom=[f for f in bm.faces if sel(f.calc_center_median()) and (f.calc_center_median()-c).dot(n)>0],context='FACES')
if which=="polo":
    for s,sg in (("L",1),("R",-1)):
        a,b=arm(s); u=(b-a)/np.linalg.norm(b-a); cut(a+u*.158,u,lambda c:c.x*sg>.1605+max(0,1.15-c.z)*.15)
    cut((0,0,.905),(0,0,-1),lambda c:True)
    cut((0,-.075,1.398),(0,-.42,.907),lambda c:c.z>1.33 and abs(c.x)<.13)
    zv,w=1.302,.033; h=1.40-zv; L=math.hypot(w,h)
    for sg in (1,-1): cut((0,0,zv),(sg*h/L,0,-w/L),lambda c:c.y<-.02 and c.z>zv-.004 and abs(c.x)<.09,False)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if (lambda c:c.y<-.02 and c.z>zv and abs(c.x)<w*(c.z-zv)/h-1e-5)(f.calc_center_median())],context='FACES')
else:
    cut((0,0,.985),(0,0,1)); cut((0,0,.105),(0,0,-1))
bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0012)
if which=="jeans":   # legs reach the shoes
    for _ in range(3):
        ed=[e for e in bm.edges if e.is_boundary and max(v.co.z for v in e.verts)<.2]; r=bmesh.ops.extrude_edge_only(bm,edges=ed); vs=[x for x in r['geom'] if isinstance(x,bmesh.types.BMVert)]
        bmesh.ops.translate(bm,verts=vs,vec=(0,0,-.017))
        for sg in (1,-1):
            q=[v for v in vs if v.co.x*sg>0]; c=sum((v.co for v in q),Vector())/len(q)
            for v in q: v.co.x=c.x+(v.co.x-c.x)*1.02; v.co.y=c.y+(v.co.y-c.y)*1.02
bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(g.data); bm.free()
me=g.data; co=np.array([v.co for v in me.vertices]); print(which,"verts",len(co),"loops of border",sum(1 for e in me.edges if e.is_loose))
bcount=np.zeros(len(co)); 
from collections import Counter
ec=Counter(k for p in me.polygons for k in p.edge_keys); border=np.zeros(len(co),bool)
for (a,b),c in ec.items():
    if c==1: border[a]=border[b]=True
pin=g.vertex_groups.new(name="pin")
if which=="polo":
    neck=border&(co[:,2]>1.24)&(abs(co[:,0])<.12)
    for i in np.where(neck)[0]: pin.add([int(i)],.9,'REPLACE')
    z=co[:,2]; near=(~neck)&(z>1.33)&(np.abs(co[:,0])<.12)
else:
    top=border&(co[:,2]>.9)
    for i in np.where(top)[0]: pin.add([int(i)],1.,'REPLACE')
# the pinned border follows the body
R,P=PZ.pose(1.); from bisect import bisect
def follow(pts):
    out=[]
    d2=((V[gu][None]-pts[:,None])**2).sum(2); j=gu[d2.argmin(1)]; return j
bi=np.where(border)[0]; j=follow(co[bi]); g.shape_key_add(name="Basis")
sk=g.shape_key_add(name="end"); q=co.copy(); Wd=WT[j]; out=np.zeros((len(bi),3))
for b in range(len(PZ.names)):
    out+=Wd[:,b:b+1]*((co[bi]-PZ.HD[b])@R[b].T+P[b])
q[bi]=out; sk.data.foreach_set("co",q.ravel()); sk.value=0; sk.keyframe_insert("value",frame=1); sk.value=1; sk.keyframe_insert("value",frame=1+MOVE)
m=g.modifiers.new("cloth",'CLOTH'); s=m.settings; polo=which=="polo"
s.quality=4; s.mass=.22 if polo else .45; s.air_damping=1.5; s.tension_stiffness=18 if polo else 45; s.compression_stiffness=18 if polo else 45; s.shear_stiffness=5 if polo else 18; s.bending_stiffness=.25 if polo else 3.5; s.tension_damping=8; s.compression_damping=8; s.shear_damping=8; s.bending_damping=.6
s.vertex_group_mass="pin"; s.pin_stiffness=3; s.shrink_min=-.045 if polo else -.012; s.shrink_max=s.shrink_min
c=m.collision_settings; c.collision_quality=2; c.distance_min=.003; c.use_self_collision=not polo and False; c.self_distance_min=.003; c.friction=8
END=46; m.point_cache.frame_start=1; m.point_cache.frame_end=END; sc.frame_start=1; sc.frame_end=END
for f in range(1,END+1): sc.frame_set(f)
dg=bpy.context.evaluated_depsgraph_get(); e=g.evaluated_get(dg).to_mesh(); out=np.array([v.co for v in e.vertices]); polys=np.array([list(p.vertices)+[p.vertices[-1]]*(4-len(p.vertices)) for p in e.polygons])
print("bounds",out.min(0).round(3),out.max(0).round(3),"sec",round(time.time()-t0,1)); np.savez(S+f"{which}.npz",v=out,f=polys,rest=co,border=border)
