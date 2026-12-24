# headless Blender: body + armature + pose. writes posed.npz (rest, posed, weights, joints)
import bpy,sys,numpy as np,math
from mathutils import Vector,Matrix,Quaternion
import os; HERE=os.path.dirname(os.path.abspath(__file__)); S=os.environ["FIGURE_WORK"]+"/"
bpy.ops.wm.read_factory_settings(use_empty=True)
d=np.load(S+"body1.npz"); V=d['co'].copy(); F=d['li'].reshape(-1,4); h=np.load(S+"head1.npz"); V[h['hd']]=h['W']/1000
me=bpy.data.meshes.new("body"); me.from_pydata(V.tolist(),[],F.tolist()); me.validate(); ob=bpy.data.objects.new("body",me); bpy.context.collection.objects.link(ob)
def ctr(z,x0,x1,ax=2):
    k=(abs(V[:,2]-z)<.012)&(V[:,0]>x0)&(V[:,0]<x1); return V[k].mean(0)
def arm(p,q,t):   # middle of the arm at a fraction of the way
    p,q=np.array(p),np.array(q); u=(q-p)/np.linalg.norm(q-p); c=p+(q-p)*t; s=(V-c)@u; k=(abs(s)<.012)&(np.linalg.norm(V-c,axis=1)<.09); return V[k].mean(0)
sh=np.array([.168,.012,1.345]); el=arm((.172,0,1.323),(.27,0,1.11),1.0); wr=arm((.27,0,1.11),(.373,0,.865),1.0); tip=V[np.argmin(np.where(V[:,0]>.3,V[:,2],9))]
kn=ctr(.447,.05,.3); an=ctr(.085,.08,.3); hip=np.array([.088,.0,.86]); toe=np.array([an[0]+.02,-.13,.02])
print("elbow",el,"wrist",wr,"tip",tip,"knee",kn,"ankle",an)
A=bpy.data.armatures.new("rig"); ao=bpy.data.objects.new("rig",A); bpy.context.collection.objects.link(ao); bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT')
def bone(n,a,b,p=None,con=False):
    e=A.edit_bones.new(n); e.head=Vector(a); e.tail=Vector(b); e.parent=A.edit_bones.get(p) if p else None; e.use_connect=con; return e
bone("hips",(0,.01,.90),(0,.01,1.00)); bone("spine",(0,.01,1.00),(0,.02,1.16),"hips"); bone("chest",(0,.02,1.16),(0,.03,1.385),"spine"); bone("neck",(0,.012,1.385),(0,-.022,1.50),"chest"); bone("head",(0,-.022,1.50),(0,-.022,1.67),"neck")
for s,n in ((1,"L"),(-1,"R")):
    m=lambda p:(p[0]*s,p[1],p[2])
    bone("clavicle."+n,m((.02,-.02,1.375)),m(sh),"chest"); bone("arm."+n,m(sh),m(el),"clavicle."+n); bone("forearm."+n,m(el),m(wr),"arm."+n); bone("hand."+n,m(wr),m(wr+(tip-wr)*.6),"forearm."+n)
    bone("thigh."+n,m(hip),m(kn),"hips"); bone("shin."+n,m(kn),m(an),"thigh."+n); bone("foot."+n,m(an),m(toe),"shin."+n)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active=ao
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
names=[b.name for b in A.bones]; WT=np.zeros((len(V),len(names)))
gi={g.index:names.index(g.name) for g in ob.vertex_groups}
for v in me.vertices:
    for g in v.groups: WT[v.index,gi[g.group]]=g.weight
print("unweighted",(WT.sum(1)<.01).sum())
bad=np.where(WT.sum(1)<.01)[0]
if len(bad):
    good=np.where(WT.sum(1)>=.01)[0]
    for i in bad: WT[i]=WT[good[np.argmin(((V[good]-V[i])**2).sum(1))]]
WT[(V[:,2]>1.53)]=np.eye(len(names))[names.index("head")]
WT/=WT.sum(1,keepdims=True)
np.savez(S+"weights.npz",V=V,F=F,WT=WT,names=np.array(names),heads=np.array([b.head_local[:] for b in A.bones]),tails=np.array([b.tail_local[:] for b in A.bones]),parent=np.array([names.index(b.parent.name) if b.parent else -1 for b in A.bones]))
