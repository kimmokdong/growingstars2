"""산호·조개·바위·수생식물 스캔을 게임용 형태로 줄이고 표면 무늬를 굽는다.

blender -b --factory-startup -P tools/aquarium/kit.py -- <원본 폴더> <작업 폴더> <조각 번호>/<조각 수>
여러 조각을 동시에 돌린 뒤 pack.py로 합친다.
"""
import bpy,sys,os,glob,json,math,random
import numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
raw,work,share=sys.argv[sys.argv.index('--')+1:][:3]
turn,total=[int(v) for v in share.split('/')]
os.makedirs(work,exist_ok=True)
# 이름, 파일, 삼각형 수, 무늬 칸, 세우는 각도(x축), 표본 받침대를 잘라 낼 높이(0~1)
corals=[
 ('stag0','acropora_cervicornis_31d1',3000,512,0,0),('stag1','acropora_cervicornis_8e3e',2400,384,0,0),
 ('finger','madrepora_humilis_c921',2800,512,0,.215),('bush','madrepora_formosa_03d6',3600,512,0,0),
 ('table0','madrepora_cytherea_ad22',3200,512,-90,.13),('table1','madrepora_hyacinthus_1a0a',3400,512,-90,.245),
 ('elk','acropora_palmata_6fd3',2200,512,-90,.255),
 ('lace','pocillopora_damicornis_1951',2800,384,0,0),('cauli0','pocillopora_grandis_1101',2600,384,-45,0),
 ('cauli1','pocillopora_meandrina_16d8',2800,512,0,0),('cauli2','pocillopora_nobilis_25e7',2800,512,-20,0),
 ('brain0','diploria_labyrinthiformis_8773',1300,512,-135,0),('brain1','pseudodiploria_strigosa_73f7',1200,512,0,0),
 ('brain2','meandrina_meandrites_74dc',1100,512,-90,0),('mound','porites_lobata_0102',1500,512,0,0),
 ('star','diploastrea_heliopora_4876',1200,384,0,0),('cactus','pavona_cactus_1b48',3400,512,0,0),
 ('ruffle','leptoseris_gardineri_d8e6',2200,384,0,0),('plate','agaricia_lamarcki_ec2c',1400,384,-90,0),
 ('violet','distichopora_violacea_14eb',2600,256,-90,0),('fungia','fungia_crassa_d134',800,256,-60,0),
 ('pillar','porites_cylindrica_1bc9',1700,384,0,0),
 ('linckia','linckia_laevigata_aff2',700,256,0,0),('goniaster','goniaster_tessellatus_3ee6',1100,256,-90,0),
 ('clam','tridacna_flodacna_squamosa_701a',1500,384,-90,0),('cone','conus_textile_c29a',420,128,0,0),
 ('lambis','lambis_shell',1300,256,0,0),
]
# 멀리 있거나 작은 군체에 쓰는 간략 모형. 무늬도 작은 칸에 따로 굽는다.
corals+=[(n+'~',f,max(260,int(t*.17)),160,tilt,cut) for n,f,t,c,tilt,cut in corals if n not in('linckia','goniaster','clam','cone','lambis','fungia')]
rocks=[('rock0','namaqualand_boulder_03',None,1300),('rock1','namaqualand_boulder_05',None,1200),('rock2','boulder_01',None,1500),('rock3','namaqualand_boulder_02',None,1700),
 ('rock4','rock_07',None,620),('rock5','rock_09',None,620),('stone0','rock_moss_set_01','rock_moss_set_01_rock01',150),('stone1','rock_moss_set_01','rock_moss_set_01_rock04',150),
 ('stone2','rock_moss_set_01','rock_moss_set_01_rock06',90),('stone3','stone_01',None,130)]

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def bring(path,pick=None):
    bpy.ops.import_scene.gltf(filepath=path);bpy.context.view_layer.update()
    ms=[o for o in bpy.data.objects if o.type=='MESH' and (not pick or o.name.split('.')[0]==pick)]
    for o in ms:o.data=o.data.copy();o.data.transform(o.matrix_world)
    return ms
def single(o,name):
    # 이름표 없는 새 물체 하나로 옮기고 나머지는 지운다.
    q=bpy.data.objects.new(name,o.data);bpy.context.scene.collection.objects.link(q);return q
def lone(o):
    for x in list(bpy.data.objects):x.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o
def coords(me):
    c=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',c);return c.reshape(-1,3)
def settle(me,size=1.):
    # 가장 긴 변을 1로 맞추고 밑동 가운데를 원점에 둔다.
    c=coords(me);lo,hi=c.min(0),c.max(0);s=size/float((hi-lo).max());b=c[c[:,2]<lo[2]+(hi[2]-lo[2])*.14]
    me.transform(Matrix.Scale(s,4)@Matrix.Translation((-float((b[:,0].min()+b[:,0].max())/2),-float((b[:,1].min()+b[:,1].max())/2),-float(lo[2]))))
def reduce(o,target,solid=False):
    n=sum(len(p.vertices)-2 for p in o.data.polygons)
    if n<=target:return o
    m=o.modifiers.new('d','DECIMATE');m.ratio=target/n;m.use_collapse_triangulate=True
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));q=bpy.data.objects.new('low',me);bpy.context.scene.collection.objects.link(q)
    if solid and len(me.polygons)>target*1.25:
        # 구멍이 많은 스캔은 그대로 줄지 않는다. 겉면을 새로 떠서 다시 줄인다.
        o.modifiers.clear();r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=.011
        full=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.modifiers.clear();bpy.data.objects.remove(q)
        t=bpy.data.objects.new('skin',full);bpy.context.scene.collection.objects.link(t);bpy.context.view_layer.update()
        n=sum(len(p.vertices)-2 for p in full.polygons);m=t.modifiers.new('d','DECIMATE');m.ratio=target/n;m.use_collapse_triangulate=True
        me=bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()));bpy.data.objects.remove(t);q=bpy.data.objects.new('low',me);bpy.context.scene.collection.objects.link(q)
    return q
def arrays(me):
    me.calc_loop_triangles();n=len(me.loop_triangles);li=np.empty(n*3,np.int32);me.loop_triangles.foreach_get('loops',li)
    vi=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',vi);no=np.empty(len(me.loops)*3,np.float32);me.corner_normals.foreach_get('vector',no)
    uv=np.zeros(len(me.loops)*2,np.float32)
    if me.uv_layers:me.uv_layers.active.data.foreach_get('uv',uv)
    return coords(me)[vi[li]][:,[0,2,1]]*[1,1,-1],no.reshape(-1,3)[li][:,[0,2,1]]*[1,1,-1],uv.reshape(-1,2)[li]
def shade(P,N,rays=26,reach=.55,leafy=False):
    # 가지 사이와 밑동의 가려짐을 꼭짓점에 미리 새긴다.
    u,inv=np.unique(np.round(P,5),axis=0,return_inverse=True);inv=inv.ravel();t=BVHTree.FromPolygons([Vector(p) for p in P],[(i,i+1,i+2) for i in range(0,len(P),3)])
    s=float(np.ptp(P,axis=0).max());nn=np.zeros_like(u);np.add.at(nn,inv,N);r=np.empty(len(u))
    dirs=[(math.sqrt(1-((i+.5)/rays*1.25-.25)**2)*math.cos(i*2.399963),(i+.5)/rays*1.25-.25,math.sqrt(1-((i+.5)/rays*1.25-.25)**2)*math.sin(i*2.399963)) for i in range(rays)]
    for i,p in enumerate(u):
        n=Vector(nn[i]);n=n.normalized() if n.length>1e-6 else Vector((0,1,0));hit=tot=0
        for d in dirs:
            v=Vector(d);k=v.dot(n);w=.4+.6*max(0,d[1])
            if not leafy:
                if k<=0:continue
                w*=k
            h=t.ray_cast(Vector(p)+v*s*.01+(n*s*.006 if not leafy else Vector()),v,s*reach);tot+=w
            if h[0]:hit+=w*(1-h[3]/(s*reach))**.5
        r[i]=1-hit/max(tot,1e-6)
    return r[inv]
def store(name,P,N,U,A,**extra):
    np.savez_compressed(f'{work}/{name}.npz',P=P.astype(np.float32),N=N.astype(np.float32),U=U.astype(np.float32),A=A.astype(np.float32),meta=json.dumps(extra))
    print('@@',name,len(P)//3,[round(float(v),3) for v in np.ptp(P,axis=0)],flush=True)

def coral(name,file,target,cell,tilt,cut):
    clear();f=glob.glob(f'{raw}/coral/{file}.glb')+glob.glob(f'{raw}/ph/{file}/*.gltf');src=max(bring(f[0]),key=lambda o:len(o.data.polygons))
    high=single(src,'high');me=high.data;me.transform(Matrix.Rotation(math.radians(tilt),4,'X'))
    c=coords(me);lo,hi=c[:,2].min(),c[:,2].max()
    if cut:
        import bmesh
        b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=(hi-lo)*1e-5);z=lo+(hi-lo)*cut;bmesh.ops.delete(b,geom=[v for v in b.verts if v.co.z<z],context='VERTS');b.verts.index_update()
        # 잘린 뒤 떨어져 나온 부스러기를 버리고 가장 큰 덩어리만 남긴다.
        b.verts.ensure_lookup_table();seen=set();best=[]
        for v in b.verts:
            if v.index in seen:continue
            stack=[v];seen.add(v.index);grp=[]
            while stack:
                q=stack.pop();grp.append(q)
                for e in q.link_edges:
                    w=e.other_vert(q)
                    if w.index not in seen:seen.add(w.index);stack.append(w)
            if len(grp)>len(best):best=grp
        keep=set(best);bmesh.ops.delete(b,geom=[v for v in b.verts if v not in keep],context='VERTS');b.to_mesh(me);b.free()
    settle(me);bpy.context.view_layer.update()
    # 스캔의 무늬 좌표는 조각나 있으므로 합친 뒤 새로 펼친다.
    lone(high);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=1e-5);bpy.ops.object.mode_set(mode='OBJECT')
    low=reduce(high,target,True);lone(low);low.data.shade_smooth()
    while low.data.uv_layers:low.data.uv_layers.remove(low.data.uv_layers[0])
    low.data.uv_layers.new(name='flat');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(64),island_margin=3/cell,area_weight=.4);bpy.ops.object.mode_set(mode='OBJECT')
    # 원본 색은 빛 계산 없이 그대로 옮긴다.
    for m in high.data.materials:
        nt=m.node_tree;tex=next((n for n in nt.nodes if n.type=='TEX_IMAGE' and n.image and n.image.colorspace_settings.name.startswith('sRGB')),None)
        o=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL');e=nt.nodes.new('ShaderNodeEmission')
        if tex:nt.links.new(tex.outputs[0],e.inputs[0])
        nt.links.new(e.outputs[0],o.inputs[0])
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.render.threads_mode='FIXED';sc.render.threads=3
    if not sc.world:sc.world=bpy.data.worlds.new('w')
    m=bpy.data.materials.new('low');m.use_nodes=True;low.data.materials.clear();low.data.materials.append(m)
    def bake(kind,samples,linear):
        im=bpy.data.images.new(kind,cell,cell,float_buffer=False);im.colorspace_settings.name='Non-Color' if linear else 'sRGB'
        n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.nodes.active=n;sc.cycles.samples=samples
        for x in list(bpy.data.objects):x.select_set(False)
        high.select_set(True);low.select_set(True);bpy.context.view_layer.objects.active=low
        bpy.ops.object.bake(type=kind,use_selected_to_active=True,cage_extrusion=.02,max_ray_distance=.05,margin=6,normal_space='TANGENT')
        px=np.empty(cell*cell*4,np.float32);im.pixels.foreach_get(px);return px.reshape(cell,cell,4)[::-1,:,:3]
    colour,normal=bake('EMIT',1,False),bake('NORMAL',1,True)
    # 줄인 모형이 원본을 가리지 않도록 원본 표면끼리의 그늘만 굽는다.
    for m0 in high.data.materials:
        nt=m0.node_tree;e=next(n for n in nt.nodes if n.type=='EMISSION');a=nt.nodes.new('ShaderNodeAmbientOcclusion');a.samples=12;a.only_local=True;a.inputs['Distance'].default_value=.2;nt.links.new(a.outputs['AO'],e.inputs[0])
    occ=bake('EMIT',4,True)
    np.savez_compressed(f'{work}/{name}-map.npz',c=(np.clip(colour,0,1)*255).astype(np.uint8),n=(np.clip(np.dstack([normal[...,:2],occ[...,0]]),0,1)*255).astype(np.uint8))
    P,N,U=arrays(low.data);store(name,P,N,U,shade(P,N),cell=name)
def rock(name,asset,pick,target):
    clear();ms=bring(glob.glob(f'{raw}/ph/{asset}/*.gltf')[0],pick)
    if not ms:raise SystemExit(asset+' '+str([o.name for o in bpy.data.objects]))
    o=single(max(ms,key=lambda o:len(o.data.polygons)),name);settle(o.data);lone(o)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=1e-5);bpy.ops.object.mode_set(mode='OBJECT')
    low=reduce(o,target);low.data.shade_smooth();P,N,U=arrays(low.data);store(name,P,N,U*0,shade(P,N))
def green(name,asset,pick,target,cell,soft):
    clear();ms=[o for o in bring(glob.glob(f'{raw}/ph/{asset}/*.gltf')[0]) if pick(o.name)]
    print('@@',asset,[(o.name,len(o.data.polygons)) for o in bpy.data.objects if o.type=='MESH'][:12])
    o=single(ms[0],name);settle(o.data);low=reduce(o,target);P,N,U=arrays(low.data)
    N/=np.maximum(np.linalg.norm(N,axis=1),1e-6)[:,None];A=shade(P,N,18,.6,True)
    # 얇은 잎이 하나의 덩어리로 빛을 받도록 바깥·위쪽 방향을 섞는다.
    o_=P-[0,P[:,1].max()*.15,0];o_/=np.maximum(np.linalg.norm(o_,axis=1),1e-6)[:,None];s=np.sign((N*(o_+[0,.5,0])).sum(1));s[s==0]=1
    N=N*s[:,None]*(1-soft)+(o_*.5+[0,.5,0])*soft;N/=np.maximum(np.linalg.norm(N,axis=1),1e-6)[:,None]
    store(name,P,N,U,A,leaf=cell)
jobs=[(coral,c) for c in corals]
light=[(rock,r) for r in rocks]
for i,k in enumerate('abc'):
    light.append((green,(f'sword{i}','anthurium_botany_01',lambda n,i=i:n.split('.')[0].endswith('_'+'abc'[i]) or n.split('.')[0].endswith('_'+'abc'[i]+'_LOD0'),1500,'anthurium',.35)))
    light.append((green,(f'round{i}','calathea_orbifolia_01',lambda n,i=i:n.split('.')[0].endswith('_'+'abc'[i]) or n.split('.')[0].endswith('_'+'abc'[i]+'_LOD0'),1200,'calathea',.35)))
for i,k in enumerate('abcd'):light.append((green,(f'fern{i}','fern_02',lambda n,k=k:n.split('.')[0].endswith('_'+k),800,'fern',.35)))
mine=(jobs+light)[turn::total] if total>1 else jobs+light
only=os.environ.get('ONLY','').split(',') if os.environ.get('ONLY') else None
for f,a in mine:
    if only and a[0] not in only:continue
    if os.path.exists(f'{work}/{a[0]}.npz') and not only:continue
    try:f(*a)
    except Exception as e:
        import traceback;print('@@ 실패',a[0],e,flush=True);traceback.print_exc()
