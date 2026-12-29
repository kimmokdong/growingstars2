# 꽃을 위에서 내려다본 색·윤곽·높이로 옮긴다. 얇은 꽃잎이 부서지지 않는다.
import bpy,math,os,numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath='raw2/obj/eee1a1.glb');bpy.context.view_layer.update()
ms=[x for x in bpy.data.objects if x.type=='MESH']
for x in ms: W=x.matrix_world.copy();x.parent=None;x.data=x.data.copy();x.data.transform(W);x.matrix_world=Matrix();x.select_set(True);print('@@ part',x.name,len(x.data.polygons),[round(v,3) for v in x.dimensions])
bpy.context.view_layer.objects.active=ms[0]
if len(ms)>1: bpy.ops.object.join()
o=bpy.context.view_layer.objects.active;me=o.data
def V(m): c=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',c);return c.reshape(-1,3)
c=V(me);print('@@ box',c.min(0),c.max(0))
def fit(c):
    z=c[:,2];top=c[z>z.min()+np.ptp(z)*.45];m=(top[:,:2].min(0)+top[:,:2].max(0))/2;r=np.hypot(*(top[:,:2]-m).T);return top,m,r
top,m0,r=fit(c);ring=top[r>r.max()*.45];A=np.c_[ring[:,:2],np.ones(len(ring))];pl=np.linalg.lstsq(A,ring[:,2],rcond=None)[0]
q=Vector((-pl[0],-pl[1],1)).normalized().rotation_difference(Vector((0,0,1)));me.transform(q.to_matrix().to_4x4());c=V(me);top,m0,r=fit(c)
R=np.percentile(r,99.8);ctr=np.array([m0[0],m0[1],np.percentile(top[r>R*.6][:,2],50)]);me.transform(Matrix.Scale(1/R,4)@Matrix.Translation(-Vector(ctr)));c=V(me);me.update()
print('@@ R',R,'tilt',pl,'z',c[:,2].min(),c[:,2].max())
for m in me.materials:
    t=m.node_tree;bs=[k for k in t.nodes if k.type=='BSDF_PRINCIPLED'];l=bs[0].inputs['Base Color'].links if bs else [];tx=[k for k in t.nodes if k.type=='TEX_IMAGE' and k.image]
    e=t.nodes.new('ShaderNodeEmission');src=l[0].from_socket if l else tx[0].outputs[0] if tx else None
    print('@@ mat',m.name,[k.image.name for k in tx],None if src else tuple(bs[0].inputs['Base Color'].default_value))
    if src: t.links.new(src,e.inputs[0])
    else: e.inputs[0].default_value=bs[0].inputs['Base Color'].default_value
    al=bs[0].inputs['Alpha'].links if bs else [];out=[k for k in t.nodes if k.type=='OUTPUT_MATERIAL'][0]
    if al:
        mix=t.nodes.new('ShaderNodeMixShader');tr=t.nodes.new('ShaderNodeBsdfTransparent');t.links.new(al[0].from_socket,mix.inputs[0]);t.links.new(tr.outputs[0],mix.inputs[1]);t.links.new(e.outputs[0],mix.inputs[2]);t.links.new(mix.outputs[0],out.inputs[0])
    else: t.links.new(e.outputs[0],out.inputs[0])
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=12;sc.cycles.use_denoising=False;sc.cycles.transparent_max_bounces=32;sc.render.film_transparent=True;sc.render.resolution_x=sc.render.resolution_y=1024;sc.view_settings.view_transform='Standard';sc.render.image_settings.color_mode='RGBA'
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=2.24;cam.data.clip_start=.01
for name,z in (('bloom',5),('under',-5)):
    cam.location=(0,0,z);cam.rotation_euler=(0,0,0) if z>0 else (math.pi,0,0);sc.render.filepath=os.path.abspath('solid/%s.png'%name);bpy.ops.render.render(write_still=True)
cam.location=(0,-5,-.45);cam.rotation_euler=(math.pi/2,0,0);sc.render.filepath=os.path.abspath('solid/side.png');bpy.ops.render.render(write_still=True)
tree=BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())
M,K=64,13;H=np.full((K+1,M),np.nan)
for j in range(K+1):
    rr=(j/K)**.85*1.08
    for i in range(M):
        hs=[]
        for da in (-.03,0,.03):
            a=(i/M)*2*math.pi+da;h=tree.ray_cast(Vector((rr*math.cos(a),rr*math.sin(a),2)),Vector((0,0,-1)))
            if h[0] is not None and h[0].z>-.35: hs.append(h[0].z)
        if hs: H[j,i]=max(hs)
for j in range(K+1):
    for _ in range(40):
        bad=np.isnan(H[j]);
        if not bad.any() or bad.all(): break
        s=np.nanmean(np.stack([np.roll(H[j],1),np.roll(H[j],-1)]),axis=0);H[j][bad]=s[bad]
    if np.isnan(H[j]).any(): H[j]=np.where(np.isnan(H[j]),H[j-1],H[j])
H=(np.roll(H,1,1)+2*H+np.roll(H,-1,1))/4;H[0]=H[0].mean()
print('@@ height',np.round(H.mean(1),3))
np.savez('solid/bloom_grid.npz',H=H,M=M,K=K)
