import bpy,bmesh,sys,os,glob,json,math,random
import numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
random.seed(7)
out=sys.argv[sys.argv.index('--')+1]
cache={}
def load(asset):
    if asset in cache: return cache[asset]
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=(glob.glob(f'raw/{asset}/*.gltf')+glob.glob(f'raw2/ph/{asset}/*.gltf'))[0])
    d={}
    for o in set(bpy.data.objects)-before:
        if o.type=='MESH':
            o.data.transform(o.matrix_world);o.matrix_world=Matrix();o.parent=None;d[o.name.split('.')[0]]=o.data
    cache[asset]=d;return d
def dec(me,target):
    me=me.copy();n=sum(len(p.vertices)-2 for p in me.polygons)
    if target and n>target:
        o=bpy.data.objects.new('t',me);bpy.context.scene.collection.objects.link(o)
        m=o.modifiers.new('d','DECIMATE');m.ratio=target/n;m.use_collapse_triangulate=True
        dg=bpy.context.evaluated_depsgraph_get();r=bpy.data.meshes.new_from_object(o.evaluated_get(dg));bpy.data.objects.remove(o);return r
    return me
def tri(me,M=None,tile=None,smooth=True):
    # 위치, 법선, uv를 세 꼭짓점 단위로 꺼낸다. Blender z-up → three y-up
    me=me.copy()
    if M: me.transform(M)
    me.calc_loop_triangles();n=len(me.loop_triangles)
    li=np.empty(n*3,np.int32);me.loop_triangles.foreach_get('loops',li)
    vi=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',vi)
    co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
    no=np.empty(len(me.loops)*3,np.float32);me.corner_normals.foreach_get('vector',no);no=no.reshape(-1,3)
    uv=np.zeros(len(me.loops)*2,np.float32)
    if me.uv_layers: me.uv_layers[0].data.foreach_get('uv',uv)
    uv=uv.reshape(-1,2)[li].copy()
    P=co[vi[li]][:,[0,2,1]]*[1,1,-1];N=no[li][:,[0,2,1]]*[1,1,-1]
    if tile:
        x,y,s,w=tile;uv=np.clip(uv,.002,.998);uv=np.c_[(x+uv[:,0]*s)/4096,1-(y+(1-uv[:,1])*s)/3072]
    return P,N,uv
parts=[]
def ao(P,N,foliage,floor=True,rays=20):
    # 잎과 줄기 사이의 가려짐을 미리 계산해 접지감과 깊이를 만든다.
    key=np.round(P,5);u,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel()
    t=BVHTree.FromPolygons([Vector(p) for p in P],[(i,i+1,i+2) for i in range(0,len(P),3)])
    size=float(np.ptp(P,axis=0).max());low=float(P[:,1].min())
    nn=np.zeros_like(u);np.add.at(nn,inv,N)
    res=np.empty(len(u))
    dirs=[]
    for i in range(rays):
        y=(i+.5)/rays;a=i*2.399963;r=math.sqrt(1-y*y);dirs.append((r*math.cos(a),y,r*math.sin(a)))
    for i,p in enumerate(u):
        n=Vector(nn[i]);n=n.normalized() if n.length>1e-6 else Vector((0,1,0));hit=0;tot=0
        for d in dirs:
            v=Vector(d)
            if not foliage:
                k=v.dot(n)
                if k<0: v=v-2*k*n;k=-k
                w=k
            else: w=.4+.6*d[1]
            o=Vector(p)+v*size*.012+(n*size*.004 if not foliage else Vector())
            h=t.ray_cast(o,v,size*.6)
            blocked=(1-h[3]/(size*.6))**.5 if h[0] else 0
            if floor and v.y<0: blocked=max(blocked,.75)
            hit+=w*blocked;tot+=w
        res[i]=1-hit/tot
    return res[inv]
def add(name,groups,foliage=True,center=True,soft=.45,ground=0.,floor=True):
    P=np.concatenate([g[0] for g in groups]).astype(np.float64);N=np.concatenate([g[1] for g in groups]);U=np.concatenate([g[2] for g in groups])
    if center:
        low=P[:,1].min();base=P[P[:,1]<low+np.ptp(P[:,1])*.12]
        P-=[base[:,0].mean(),low+ground,base[:,2].mean()]
    N=N/np.maximum(np.linalg.norm(N,axis=1),1e-6)[:,None]
    A=ao(P,N,foliage,floor)
    if foliage:
        h=P[:,1]/max(P[:,1].max(),1e-6);A=np.clip(A*(.42+.58*np.clip(h*1.7,0,1)**.7),.08,1)
        # 얇은 잎이 하나의 덩어리로 빛을 받도록 바깥·위쪽 방향을 조금 섞는다.
        out_=P-np.array([0,P[:,1].max()*.15,0]);out_/=np.maximum(np.linalg.norm(out_,axis=1),1e-6)[:,None]
        s=np.sign((N*(out_+[0,.5,0])).sum(1));s[s==0]=1
        N=N*s[:,None]*(1-soft)+(out_*.5+[0,.5,0])*soft;N/=np.maximum(np.linalg.norm(N,axis=1),1e-6)[:,None]
    lo,hi=P.min(0),P.max(0);sc=max((hi-lo).max(),1e-6)/65534*2;mid=(lo+hi)/2
    q=np.round((P-mid)/sc).astype(np.int16)
    n8=np.round(N*127).astype(np.int8);a8=np.round(A*255).astype(np.uint8)
    um=np.array([U.min(0),np.ptp(U,axis=0)]);um[1]=np.maximum(um[1],1e-6)
    u16=np.round((U-um[0])/um[1]*65535).astype(np.uint16)
    rec=np.zeros(len(P),dtype=[('p','<i2',3),('a','<u2'),('n','i1',4),('u','<u2',2)])
    rec['p']=q;rec['a']=a8.astype(np.uint16)*257;rec['n'][:,:3]=n8;rec['u']=u16
    v,ix=np.unique(rec,return_inverse=True);ix=ix.ravel().astype(np.uint16);assert len(v)<65536
    # 정점 캐시와 압축을 위해 처음 등장한 순서로 정렬한다.
    order=np.full(len(v),-1,np.int64);seq=[];
    for i in ix:
        if order[i]<0: order[i]=len(seq);seq.append(i)
    v=v[seq];ix=order[ix].astype(np.uint16)
    parts.append((name,v,ix,dict(s=sc,o=[round(float(x),6) for x in mid],u=[round(float(x),7) for x in um.ravel()],size=[round(float(x),4) for x in hi-lo])))
    print('@@',name,len(ix)//3,'tris',len(v),'verts',[round(float(x),3) for x in hi-lo],flush=True)
T=dict(fern=(0,0,1024,0),nettle=(1024,0,1024,0),dock=(2048,0,1024,0),celandine=(3072,0,1024,0),moss=(2048,1024,512,0),dandelion=(2560,1024,512,0),sorrel=(3072,1024,512,0),grass1=(3584,1024,512,0),grass2=(2048,1536,512,0),twig=(2560,1536,512,0),
 gazania=(1024,2048,512,0),ursinia=(1536,2048,512,0),periwinkle=(1024,2560,512,0),empodium=(1536,2560,512,0),heliophila=(2048,2048,512,0),shrub3=(2048,2560,512,0),shrub4=(2560,2048,512,0))
def one(name,asset,obj,target,tile,**k): add(name,[tri(dec(load(asset)[obj],target),tile=T[tile])],**k)
def rnd(a,b): return random.uniform(a,b)
def clump(name,asset,objs,target,tile,count,radius,tilt,scale=(.75,1.25)):
    src=[dec(load(asset)[o],target) for o in objs];src=[s for s in src];g=[]
    for i in range(count):
        me=src[i%len(src)];c=np.array([v.co[:] for v in me.vertices]);b=c[c[:,2]<c[:,2].min()+np.ptp(c[:,2])*.15].mean(0)
        r=radius*math.sqrt((i+.5)/count);a=i*2.399963+rnd(-.3,.3)
        M=Matrix.Translation((r*math.cos(a),r*math.sin(a),0))@Matrix.Rotation(rnd(0,6.28),4,'Z')@Matrix.Rotation(rnd(0,tilt),4,'X')@Matrix.Scale(rnd(*scale)*(1.1-.35*r/max(radius,1e-6)),4)@Matrix.Translation((-b[0],-b[1],-c[:,2].min()))
        g.append(tri(me,M,T[tile]))
    add(name,g)
for i,(o,t) in enumerate([('fern_02_a',784),('fern_02_b',1100),('fern_02_c',1050),('fern_02_d',816)]): one(f'fern{i}','fern_02',o,t,'fern',soft=.35)
one('nettle0','nettle_plant','nettle_plant_medium_a_LOD0',900,'nettle');one('nettle1','nettle_plant','nettle_plant_tall_a_LOD0',1000,'nettle');one('nettle2','nettle_plant','nettle_plant_small_a_LOD0',500,'nettle')
for i,o in enumerate('abd'): one(f'dock{i}','weed_plant_02',f'weed_plant_02_{o}_LOD0',480,'dock')
one('celandine0','celandine_01','celandine_01_a_LOD0',622,'celandine');one('celandine1','celandine_01','celandine_01_b_LOD0',599,'celandine');one('celandine2','celandine_01','celandine_01_d_LOD0',800,'celandine')
one('dandelion0','dandelion_01','dandelion_01_c_LOD0',700,'dandelion');one('dandelion1','dandelion_01','dandelion_01_b_LOD0',1500,'dandelion')
S='shrub_sorrel_01_';clump('sorrel0','shrub_sorrel_01',[S+c for c in 'abcef'],120,'sorrel',8,.075,.22);clump('sorrel1','shrub_sorrel_01',[S+c for c in 'deb'],150,'sorrel',4,.04,.2)
M='moss_01_';clump('moss0','moss_01',[M+c+'_LOD0' for c in ['i','j','g','h','e','b']],0,'moss',64,.052,.5,(.8,1.35));clump('moss1','moss_01',[M+c+'_LOD0' for c in ['j','h','i','g']],0,'moss',30,.030,.55,(.8,1.35))
G='grass_medium_01_';one('grass0','grass_medium_01',G+'tall_a_LOD0',0,'grass1');one('grass1','grass_medium_01',G+'tall_c_LOD0',0,'grass1');clump('grass2','grass_medium_01',[G+c+'_LOD0' for c in ['tiny_a','tiny_b','tiny_c']],0,'grass1',9,.05,.25)
one('grass3','grass_medium_02','grass_medium_02_a',300,'grass2');one('grass4','grass_medium_02','grass_medium_02_c',360,'grass2')
for i,o in enumerate('abc'): one(f'twig{i}','dry_branches_medium_01','dry_branches_medium_01_'+o,190,'twig',foliage=False,center=True)
def rock(name,asset,obj,target):
    me=dec(load(asset)[obj],target);P,N,_=tri(me);size=np.ptp(P,axis=0).max();P=P/size
    # 사진 무늬가 늘어나지 않게 면마다 가장 가까운 축으로 투영한다.
    fn=np.cross(P[1::3]-P[::3],P[2::3]-P[::3]);ax=np.repeat(np.abs(fn).argmax(1),3)
    U=np.where((ax==0)[:,None],P[:,[2,1]],np.where((ax==1)[:,None],P[:,[0,2]],P[:,[0,1]]))+ax[:,None]*.37
    add(name,[(P,N,U)],foliage=False)
rock('rock0','rock_moss_set_01','rock_moss_set_01_rock04',620);rock('rock1','rock_moss_set_02','rock_moss_set_02_rock11',620);rock('rock2','rock_moss_set_02','rock_moss_set_02_rock10',480);rock('rock3','rock_moss_set_01','rock_moss_set_01_rock06',560)
rock('pebble0','rock_moss_set_02','rock_moss_set_02_rock08',56);rock('pebble1','rock_moss_set_02','rock_moss_set_02_rock13',64)
add('log',[tri(dec(load('dead_tree_trunk_02')['dead_tree_trunk_02'],2200))],foliage=False)
# 꽃이 핀 들풀과 관목. 모두 촬영 스캔을 줄인 것이다.
for i,(o,t) in enumerate([('d',620),('f',820),('h',1050)]): one(f'gazania{i}','flower_gazania',f'flower_gazania_{o}_LOD0',t,'gazania')
for i,(o,t) in enumerate([('b',1500),('c',1200)]): one(f'ursinia{i}','flower_ursinia',f'flower_ursinia_{o}_LOD0',t,'ursinia')
for i,(o,t) in enumerate([('a',560),('c',700)]): one(f'empodium{i}','flower_empodium',f'flower_empodium_{o}_LOD0',t,'empodium')
one('heliophila0','flower_heliophila','flower_heliophila_small',2200,'heliophila')
for i,(o,t) in enumerate([('04',700),('05',620),('06',520)]): one(f'periwinkle{i}','periwinkle_plant',f'periwinkle_plant_{o}_LOD0',t,'periwinkle')
for i,o in enumerate('ab'): one(f'mint{i}','shrub_03','shrub_03_'+o,1000,'shrub3')
def split(asset,obj):
    # 한 모형에 나란히 놓인 그루를 빈틈에서 나눈다.
    me=load(asset)[obj];c=np.array([v.co[:] for v in me.vertices]);xs=np.sort(c[:,0]);g=np.where(np.diff(xs)>.012)[0];cut=[-1e9]+[(xs[i]+xs[i+1])/2 for i in g]+[1e9];r=[]
    for a,b in zip(cut[:-1],cut[1:]):
        k=(c[:,0]>a)&(c[:,0]<b)
        if k.sum()<200: continue
        bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table();bmesh.ops.delete(bm,geom=[v for v,q in zip(bm.verts,k) if not q],context='VERTS');n=bpy.data.meshes.new('p');bm.to_mesh(n);bm.free();r.append(n)
    return r
for i,me in enumerate(split('shrub_04',list(load('shrub_04'))[0])[:3]): add(f'shrub{i}',[tri(dec(me,1100),tile=T['shrub4'])])
# 위에서 구운 꽃 그림을 실제 꽃잎의 높낮이를 따라 휜 면에 입힌다.
Hh=np.load('solid/bloom_grid.npz')['H'];K,M=Hh.shape[0]-1,Hh.shape[1]
def disc(k,m,x,y):
    def pt(j,i):
        r=(j/k)**.85*1.08;a=i/m*2*math.pi;f=j/k*K;j0=min(K-1,int(f));q=i*M//m%M;h=Hh[j0,q]*(1-f+j0)+Hh[j0+1,q]*(f-j0);return (r*math.cos(a),h,-r*math.sin(a))
    P=[];U=[]
    for j in range(k):
        for i in range(m):
            c=[(j,i),(j+1,i),(j+1,i+1),(j,i+1)]
            for t in ([0,1,2],[0,2,3]):
                if j==0 and t==[0,2,3]: continue
                for q in t: p=pt(*c[q]);P.append(p);U.append(((x+(.5+p[0]/2.24)*512)/4096,1-(y+(.5+p[2]/2.24)*512)/3072))
    P=np.array(P);n=np.cross(P[1::3]-P[::3],P[2::3]-P[::3]);n=np.repeat(n,3,0);key=np.round(P,5);_,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel();s=np.zeros((inv.max()+1,3));np.add.at(s,inv,n);N=s[inv];N/=np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None];N[N[:,1]<0]*=-1
    return P,N,np.array(U)
def cup():
    rs=[(.40,-.085),(.37,-.10),(.28,-.135),(.17,-.19),(.09,-.29),(.052,-.44)];m=16;P=[];U=[]
    f=lambda j,i:(rs[j][0]*math.cos(i/m*6.28318),rs[j][1],-rs[j][0]*math.sin(i/m*6.28318))
    for j in range(5):
        for i in range(m):
            for a,b in ((j,i),(j+1,i+1),(j,i+1),(j,i),(j+1,i),(j+1,i+1)):
                p=f(a,b);P.append(p);d=.5/.418*max(math.hypot(p[0],p[2]),.13);U.append(((3840+256*(.5+d*math.cos(b/m*6.28318)))/4096,1-(1536+256*(.5+d*math.sin(b/m*6.28318)))/3072))
    P=np.array(P);N=P*[1,0,1];N/=np.linalg.norm(N,axis=1)[:,None];N=N+[0,-.15,0];return P,N/np.linalg.norm(N,axis=1)[:,None],np.array(U)
for i in range(4):
    x,y=i%2*512,1024+i//2*512;add(f'bloom{i}',[disc(12,64,x,y),cup()],foliage=False,center=False,floor=False);add(f'floret{i}',[disc(6,26,x,y),cup()],foliage=False,center=False,floor=False)
# 버섯, 열매, 솔방울, 통나무
SOLID=dict(gym=(0,0,1024),trunk=(1024,0,1024),amanita0=(0,1024,512),amanita1=(512,1024,512),boletus=(1024,1024,512),birch=(1536,1024,512),chanter=(0,1536,512),trich=(512,1536,512),bracket=(1024,1536,512),earth=(1536,1536,512),
 cone0=(0,2048,512),pome=(512,2048,512),cone1=(1024,2048,256),acorn0=(1280,2048,256),acorn1=(1024,2304,256),acorn2=(1280,2304,256))
def spin(ax,deg): return np.array(Matrix.Rotation(math.radians(deg),3,ax))
def solid(name,R=None,by=1,center=True,mode=None,sink=0.):
    z=np.load(f'solid/{name}.npz');P,N,U=z['P'].astype(np.float64),z['N'].astype(np.float64),z['U']
    if R is not None: P=P@R.T;N=N@R.T
    e=np.ptp(P,axis=0);P/=e[by] if by is not None else e.max()
    x,y,s=SOLID[name];W=(2048,2560);U=np.c_[(x+np.clip(U[:,0],.001,.999)*s)/W[0],1-(y+(1-np.clip(U[:,1],.001,.999))*s)/W[1]]
    if mode=='trunk': P-=[(P[:,0].min()+P[:,0].max())/2,np.percentile(P[:,1],99.6),(P[:,2].min()+P[:,2].max())/2]
    if mode=='wall': P-=[(P[:,0].min()+P[:,0].max())/2,(P[:,1].min()+P[:,1].max())/2,P[:,2].min()]
    add(name,[(P,N,U)],foliage=False,center=center,ground=sink)
solid('gym',by=0);solid('earth',by=0)
for n in ('amanita0','amanita1','boletus','birch','chanter','trich'): solid(n)
solid('bracket',by=0,center=False,mode='wall');solid('trunk',by=0,center=False,mode='trunk')
solid('cone0',by=0);solid('cone1',spin('X',88),by=2);solid('pome',spin('Z',62)@spin('X',18),by=0)
solid('acorn0',spin('X',84),by=2);solid('acorn1',by=0);solid('acorn2',spin('X',112),by=2)
z=np.load('solid/orchid.npz');P=z['P'].astype(np.float64);P/=np.ptp(P[:,1]);U=z['U'];add('orchid',[(P,z['N'],np.c_[U[:,0]*1024/4096,1-(2048+(1-U[:,1])*1024)/3072])],foliage=False)
head=[];blob=b''
for n,v,ix,m in parts:
    head.append(dict(n=n,v=len(v),i=len(ix),at=len(blob),**m));blob+=v.tobytes()+ix.tobytes()
    blob+=b'\0'*(-len(blob)%4)
h=json.dumps(head,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
open(out,'wb').write(len(h).to_bytes(4,'little')+h+blob);print('@@ total',sum(len(p[2]) for p in parts)//3,'tris',(len(h)+len(blob))//1024,'KB')
