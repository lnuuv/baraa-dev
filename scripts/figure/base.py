# headless Blender: reads the base body and the eyeballs out of Blender Studio's human base meshes. args: -- bundle.blend
import bpy,os,sys,numpy as np
S=os.environ["FIGURE_WORK"]+"/"; bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; N="GEO-body_male_realistic"
with bpy.data.libraries.load(sys.argv[sys.argv.index("--")+1],link=False) as (a,b): b.objects=[N,N+".eye.R",N+".eye.L"]
for o in b.objects: sc.collection.objects.link(o)
B=bpy.data.objects[N]
for m in B.modifiers: m.levels=1; m.render_levels=1
bpy.context.view_layer.update(); me=B.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
def get(c,k,n,t=float): a=np.empty(n,t); c.foreach_get(k,a); return a
n=len(me.vertices); co=get(me.vertices,'co',n*3).reshape(-1,3); q=len(me.polygons); l=len(me.loops)
fs=np.zeros(q,int); a=me.attributes.get('.sculpt_face_set')
if a: a.data.foreach_get('value',fs)
np.savez(S+"body1.npz",co=co,lt=get(me.polygons,'loop_total',q,int),ls=get(me.polygons,'loop_start',q,int),li=get(me.loops,'vertex_index',l,int),uv=get(me.uv_layers[0].data,'uv',l*2).reshape(-1,2),fs=fs)
for e in "RL":
    o=bpy.data.objects[N+".eye."+e]; v=np.array([(o.matrix_world@x.co)[:] for x in o.data.vertices])-np.array(B.location)
    np.savez(S+f"eye{e}.npz",co=v,f=np.array([list(p.vertices)+[p.vertices[-1]]*(4-len(p.vertices)) for p in o.data.polygons]),uv=np.array([u.uv[:] for u in o.data.uv_layers[0].data]))
print("base",n,"vertices")
