import bpy,sys,os,math
import numpy as np
from mathutils import Vector,Matrix,Quaternion
args=sys.argv[sys.argv.index('--')+1:];out='solid/'
sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=1;sc.cycles.use_denoising=False
sc.render.bake.use_selected_to_active=True;sc.render.bake.margin=6;sc.render.bake.margin_type='EXTEND'
# 이름: 파일, 칸 크기, 목표 삼각형, 방식
SPEC=dict(
 rud=('raw2/obj/eee1a1.glb',1024,4200,'keep'),gym=('raw2/obj/a240d6.glb',1024,3200,'gym'),trunk=('raw2/obj/9438e6.glb',1024,2000,'trunk'),orchid=('raw2/obj/ed453c.glb',1024,3400,'keep'),
 earth=('raw2/obj/9e49c8.glb',512,1700,'earth'),amanita0=('raw2/obj/fc4ad1.glb',512,1100,'up'),amanita1=('raw2/obj/e5964d.glb',512,1100,'up'),boletus=('raw2/obj/d4ce6c.glb',512,800,'up'),
 birch=('raw2/obj/65602e.glb',512,900,'up'),chanter=('raw2/obj/81b06e.glb',512,900,'up'),trich=('raw2/obj/4949f9.glb',512,900,'up'),bracket=('raw2/obj/fc7ef8.glb',512,1500,'bracket'),
 cone0=('raw2/obj/798217.glb',512,1500,'keep'),cone1=('raw2/obj/87334b.glb',256,1500,'keep'),pome=('raw2/ph/food_pomegranate_01/food_pomegranate_01_1k.gltf',512,800,'keep'),
 acorn0=('raw2/obj/940e99.glb',256,500,'keep'),acorn1=('raw2/obj/31d225.glb',256,700,'keep'),acorn2=('raw2/obj/94bf08.glb',256,600,'keep'))
def verts(me):
    c=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',c);return c.reshape(-1,3)
def vcolor(o):
    # 꼭짓점마다 사진 색을 읽는다.
    me=o.data;im=[i for i in bpy.data.images if i.size[0]>2 and i.colorspace_settings.name=='sRGB' and i.users]
    img=[n for n in me.materials[0].node_tree.nodes if n.type=='TEX_IMAGE' and n.image][0].image
    w,h=img.size;px=np.empty(w*h*4,np.float32);img.pixels.foreach_get(px);px=px.reshape(h,w,4)
    uv=np.empty(len(me.loops)*2,np.float32);me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2);vi=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',vi)
    c=px[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1),:3];r=np.zeros((len(me.vertices),3),np.float32);r[vi]=c;return r
def keepv(o,mask):
    import bmesh
    b=bmesh.new();b.from_mesh(o.data);b.verts.ensure_lookup_table();bmesh.ops.delete(b,geom=[v for v,m in zip(b.verts,mask) if not m],context='VERTS');b.to_mesh(o.data);b.free()
for name in args:
    f,size,target,mode=SPEC[name]
    f=f if os.path.exists(f) else [os.path.join(os.path.dirname(f),x) for x in os.listdir(os.path.dirname(f)) if x.endswith('.gltf')][0]
    before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f);new=set(bpy.data.objects)-before
    bpy.context.view_layer.update();ms=[o for o in new if o.type=='MESH']
    for o in ms: M=o.matrix_world.copy();o.parent=None;o.data=o.data.copy();o.data.transform(M);o.matrix_world=Matrix()
    for o in new:
        if o.type!='MESH': bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    hi=ms[0];bpy.context.view_layer.objects.active=hi
    if len(ms)>1: bpy.ops.object.join()
    hi=bpy.context.view_layer.objects.active;me=hi.data
    # 흩어진 정점을 합쳐야 줄일 때 틈이 벌어지지 않는다.
    c=verts(me);span=np.ptp(c,axis=0).max()
    if mode!='x':
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=span*1e-5);bpy.ops.object.mode_set(mode='OBJECT');c=verts(me)
    if mode=='up':
        z=c[:,2];top=c[z>z.min()+np.ptp(z)*.72].mean(0);foot=c[z<z.min()+np.ptp(z)*.12].mean(0)
        q=Vector(top-foot).rotation_difference(Vector((0,0,1)))
        if name=='trich' : hi.data.transform(q.to_matrix().to_4x4())
        elif name=='birch' or name=='boletus': hi.data.transform(Quaternion().slerp(q,.6).to_matrix().to_4x4())
    if mode=='gym' or mode=='earth':
        k=vcolor(hi);w=np.ones(len(c),bool)
        for _ in range(8):
            A=np.c_[c[w][:,:2],np.ones(w.sum())];pl=np.linalg.lstsq(A,c[w][:,2],rcond=None)[0];up_=c[:,2]-np.c_[c[:,:2],np.ones(len(c))]@pl;w=up_<np.percentile(up_,45)
        tan=(k[:,0]>.30)&(k[:,0]-k[:,2]>.11);cen=c[tan&(up_>np.percentile(up_[tan],80))];mid=np.median(cen,axis=0)
        d=np.linalg.norm(c[:,:2]-mid[:2],axis=1);body=tan&(up_>np.ptp(up_)*(.16 if mode=='gym' else .22));R=np.percentile(d[body],93);p=c[body&(d<R*1.05)]
        print('@@',name,'body',body.sum(),'mid',mid,'R',R,'plane',pl)
        n=Vector((-pl[0],-pl[1],1)).normalized();q=n.rotation_difference(Vector((0,0,1)))
        tall=tan&(up_>np.percentile(up_[tan],97)*.45)&(d<R*1.05);R=np.percentile(d[tall],90)*1.12;print('@@ R',R)
        near=(d<R)&(up_<np.percentile(up_[tall],99.5)*1.06);keepv(hi,near);hi.data.transform(Matrix.Translation(-Vector(mid)));hi.data.transform(q.to_matrix().to_4x4());c=verts(hi.data)
        r=np.hypot(c[:,0],c[:,1])/R;c[:,2]-=np.clip((r-.72)/.28,0,1)**2*R*.32;hi.data.vertices.foreach_set('co',c.ravel());hi.data.update();me=hi.data
    if mode=='bracket':
        k=vcolor(hi);warm=(k[:,0]-k[:,2]>.16)&(k[:,0]>k[:,1]*1.35);p=c[warm];lo,up_=np.percentile(p,2,axis=0),np.percentile(p,98,axis=0);mid=(lo+up_)/2
        rest=c[~warm];n=mid-rest.mean(0);n[2]=0;n/=np.linalg.norm(n);h=c@n;cut=np.percentile(rest@n,90)
        print('@@ bracket n',n,'cut',cut,'max',h.max(),lo,up_)
        pad=(up_-lo)*.06;tt=c@np.array([-n[1],n[0],0]);wt=p@np.array([-n[1],n[0],0]);keepv(hi,(h>cut+.004*span)&(c[:,2]>lo[2]-pad[2])&(c[:,2]<up_[2]+pad[2])&(tt>np.percentile(wt,1))&(tt<np.percentile(wt,99)));
        # 붙는 면이 -y를 등지게 돌린다: 바깥이 +Y(블렌더 -Y)
        a=math.atan2(n[1],n[0]);hi.data.transform(Matrix.Rotation(-math.pi/2-a,4,'Z'));c=verts(me)
    if mode=='trunk':
        # 휜 몸통을 곧게 펴서 곤충이 걷는 윗면을 평평하게 한다.
        c-=c.mean(0);w,v=np.linalg.eigh(np.cov(c[::7].T));ax=Vector(v[:,2]);qq=ax.rotation_difference(Vector((1,0,0)));me.transform(Matrix.Translation(-Vector(verts(me).mean(0))));me.transform(qq.to_matrix().to_4x4());c=verts(me)
        x=c[:,0];bins=np.linspace(x.min(),x.max(),25);ctr=[]
        for a,b in zip(bins[:-1],bins[1:]):
            s=c[(x>=a)&(x<b)];ctr.append([(a+b)/2,(s[:,1].min()+s[:,1].max())/2,np.percentile(s[:,2],99.5)])
        ctr=np.array(ctr)
        c[:,1]-=np.interp(x,ctr[:,0],np.convolve(np.pad(ctr[:,1],2,'edge'),np.ones(5)/5,'valid'));c[:,2]-=np.interp(x,ctr[:,0],np.convolve(np.pad(ctr[:,2],1,'edge'),np.ones(3)/3,'valid'))
        me.vertices.foreach_set('co',c.ravel());me.update()
    c=verts(me);span=np.ptp(c,axis=0).max();print('@@',name,'high',len(me.polygons),np.round(np.ptp(c,axis=0),3))
    for m in me.materials:
        # 조명 없이 사진 색만 굽는다.
        t=m.node_tree;b=[n for n in t.nodes if n.type=='BSDF_PRINCIPLED'];tx=[n for n in t.nodes if n.type=='TEX_IMAGE' and n.image]
        e=t.nodes.new('ShaderNodeEmission');e.name='gsE';df=t.nodes.new('ShaderNodeBsdfDiffuse');df.name='gsD'
        l=b[0].inputs['Base Color'].links if b else None
        if l: t.links.new(l[0].from_socket,e.inputs[0])
        elif tx: t.links.new(tx[0].outputs[0],e.inputs[0])
    lo=hi.copy();lo.data=hi.data.copy();sc.collection.objects.link(lo)
    bpy.ops.object.select_all(action='DESELECT');lo.select_set(True);bpy.context.view_layer.objects.active=lo
    n=sum(len(p.vertices)-2 for p in lo.data.polygons)
    if name=='rud':
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=span*.0035);bpy.ops.object.mode_set(mode='OBJECT');n=sum(len(p.vertices)-2 for p in lo.data.polygons);print('@@ merged',n)
    if n>target: m=lo.modifiers.new('d','DECIMATE');m.ratio=target/n;m.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
    lo.data.materials.clear();mat=bpy.data.materials.new('b');mat.use_nodes=True;lo.data.materials.append(mat)
    while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
    lo.data.uv_layers.new(name='u');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False) if mode in('up','keep') and name!='rud' else None
    bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=6/size,area_weight=.2);bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth()
    node=mat.node_tree.nodes.new('ShaderNodeTexImage');mat.node_tree.nodes.active=node
    for kind in ('EMIT','NORMAL'):
        img=bpy.data.images.new(name+kind,size,size,alpha=True,float_buffer=False);img.colorspace_settings.name='sRGB' if kind=='EMIT' else 'Non-Color';node.image=img
        for m in me.materials:
            t=m.node_tree;o=[x for x in t.nodes if x.type=='OUTPUT_MATERIAL'][0];e=t.nodes.get('gsE');b=[x for x in t.nodes if x.type=='BSDF_PRINCIPLED']
            if e: t.links.new(e.outputs[0] if kind=='EMIT' else (b[0] if b else t.nodes['gsD']).outputs[0],o.inputs[0])
        bpy.ops.object.select_all(action='DESELECT');hi.select_set(True);lo.select_set(True);bpy.context.view_layer.objects.active=lo
        bpy.ops.object.bake(type=kind,cage_extrusion=span*.012,max_ray_distance=span*.04,normal_space='TANGENT')
        img.filepath_raw=os.path.abspath(out+name+('_c.png' if kind=='EMIT' else '_n.png'));img.file_format='PNG';img.save()
    ld=lo.data;ld.calc_loop_triangles();q=len(ld.loop_triangles);li=np.empty(q*3,np.int32);ld.loop_triangles.foreach_get('loops',li);vi=np.empty(len(ld.loops),np.int32);ld.loops.foreach_get('vertex_index',vi)
    co=verts(ld);no=np.empty(len(ld.loops)*3,np.float32);ld.corner_normals.foreach_get('vector',no);uv=np.empty(len(ld.loops)*2,np.float32);ld.uv_layers[0].data.foreach_get('uv',uv)
    np.savez(out+name+'.npz',P=co[vi[li]][:,[0,2,1]]*[1,1,-1],N=no.reshape(-1,3)[li][:,[0,2,1]]*[1,1,-1],U=uv.reshape(-1,2)[li])
    print('@@',name,'low',q,flush=True)
    for o in (hi,lo): bpy.data.objects.remove(o)
    bpy.ops.outliner.orphans_purge(do_recursive=True)
