# 원경 관목과 수관에 쓰는 가지 카드. 촬영 스캔 관목 여러 그루를 겹쳐 정면에서 굽는다.
import bpy,sys,glob,math,os,random
import numpy as np
from mathutils import Vector,Matrix
which=sys.argv[sys.argv.index('--')+1:]
sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=32;sc.cycles.use_denoising=False;sc.cycles.transparent_max_bounces=64;sc.cycles.max_bounces=3
sc.render.film_transparent=True;sc.render.resolution_x=sc.render.resolution_y=768;sc.view_settings.view_transform='Standard';sc.render.image_settings.color_mode='RGBA'
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[1].default_value=1.25;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=1.12;cam.location=(0,-6,.52);cam.rotation_euler=(math.pi/2,0,0)
def load(d,al):
    before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=glob.glob(d+'/*.gltf')[0]);bpy.context.view_layer.update()
    im=bpy.data.images.load(os.path.abspath(al));im.colorspace_settings.name='Non-Color';res=[]
    for o in [x for x in set(bpy.data.objects)-before if x.type=='MESH']:
        o.data.transform(o.matrix_world);o.parent=None;o.matrix_world=Matrix()
        for m in o.data.materials:
            t=m.node_tree;b=[x for x in t.nodes if x.type=='BSDF_PRINCIPLED'][0];src=b.inputs['Base Color'].links[0].from_socket
            i=t.nodes.new('ShaderNodeTexImage');i.image=im;g=t.nodes.new('ShaderNodeMath');g.operation='GREATER_THAN';g.inputs[1].default_value=.35;t.links.new(i.outputs[0],g.inputs[0])
            d1=t.nodes.new('ShaderNodeBsdfDiffuse');d2=t.nodes.new('ShaderNodeBsdfTranslucent');mx=t.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=.35;tr=t.nodes.new('ShaderNodeBsdfTransparent');fin=t.nodes.new('ShaderNodeMixShader')
            for d in (d1,d2): t.links.new(src,d.inputs[0])
            t.links.new(d1.outputs[0],mx.inputs[1]);t.links.new(d2.outputs[0],mx.inputs[2]);t.links.new(g.outputs[0],fin.inputs[0]);t.links.new(tr.outputs[0],fin.inputs[1]);t.links.new(mx.outputs[0],fin.inputs[2])
            t.links.new(fin.outputs[0],[x for x in t.nodes if x.type=='OUTPUT_MATERIAL'][0].inputs[0])
        # 한 모형에 나란히 놓인 여러 그루를 x축 빈틈에서 나눈다.
        me=o.data;c=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',c);c=c.reshape(-1,3);xs=np.sort(c[:,0]);gaps=np.where(np.diff(xs)>.012)[0];cuts=[-1e9]+[(xs[g]+xs[g+1])/2 for g in gaps]+[1e9]
        import bmesh
        for a,b_ in zip(cuts[:-1],cuts[1:]):
            keep=(c[:,0]>a)&(c[:,0]<b_)
            if keep.sum()<200: continue
            bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table();bmesh.ops.delete(bm,geom=[v for v,k in zip(bm.verts,keep) if not k],context='VERTS');n=bpy.data.meshes.new('p');bm.to_mesh(n);bm.free()
            for m in me.materials: n.materials.append(m)
            q=c[keep];base=q[q[:,2]<q[:,2].min()+np.ptp(q[:,2])*.08].mean(0);n.transform(Matrix.Translation((-base[0],-base[1],-q[:,2].min())));res.append((n,float(np.ptp(q[:,2]))))
        bpy.data.objects.remove(o)
    print('@@',d,[round(h,2) for _,h in res]);return sorted(res,key=lambda r:-r[1])
S4=lambda:load('raw/shrub_04','raw/shrub_04/textures/shrub_04_alpha_1k.png')
S1=lambda:load('raw2/ph/shrub_01','raw2/ph/shrub_01/alpha/Alpha.png')
S3=lambda:load('raw2/ph/shrub_03','raw2/ph/shrub_03/alpha/Alpha.png')
def card(name,src,n,seed,spread,tall):
    r=random.Random(seed);made=[]
    for i in range(n):
        me,h=src[i%len(src)];k=r.uniform(.72,1.)*tall/h;a=(i/(n-1)-.5)*spread+r.uniform(-.1,.1);o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
        o.matrix_world=Matrix.Translation((a*.10,r.uniform(-.2,.3),r.uniform(0,.16)*(1-abs(a))))@Matrix.Rotation(a,4,'Y')@Matrix.Rotation(r.uniform(0,6.28),4,'Z')@Matrix.Scale(k*(1-.30*abs(a)**1.5),4);made.append(o)
    sc.render.filepath=os.path.abspath(f'solid/{name}.png');bpy.ops.render.render(write_still=True)
    for o in made: bpy.data.objects.remove(o)
if '4' in which: s=S4();card('spray0',s,17,3,2.2,.86);card('spray1',s,13,8,1.7,.92)
if '1' in which: s=S1();card('spray2',s,17,5,1.9,.86)
if '3' in which: s=S3();card('spray3',s,18,9,1.7,.9)
