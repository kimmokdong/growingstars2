# 잘라 낸 부위와 잎을 <이름>.bin 하나로 묶는다. [머리글 길이][머리글][자료...]
# python -I pack.py <작업 폴더> <출력 폴더> [이름...]
import sys,os,io,json,struct
import numpy as np
from PIL import Image
S,O=sys.argv[1],sys.argv[2];only=set(sys.argv[3:]);os.makedirs(O,exist_ok=True)
def webp(im,q,size=None):
    if size and max(im.size)>size: k=size/max(im.size);im=im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
    b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6,exact=True);return b.getvalue()
def write(name,head,bufs):
    pos=0;head['at']={}
    for k,b in bufs: head['at'][k]=[pos,len(b)];pos+=(len(b)+3)&~3
    h=json.dumps(head,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
    with open(f'{O}/{name}.bin','wb') as f:
        f.write(struct.pack('<I',len(h)));f.write(h)
        for _,b in bufs: f.write(b+b'\0'*(-len(b)%4))
def mesh(P,N,U):
    lo=P.min(0);sp=float(np.ptp(P,axis=0).max());p=np.round((P-lo)/sp*65535).astype(np.uint16);n=np.round(np.clip(N,-1,1)*127).astype(np.int8);u=np.round(np.clip(U,-.0,1)*65535).astype(np.uint16)
    key=np.concatenate([p.astype(np.int32),n.astype(np.int32),u.astype(np.int32)],1);_,i,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1)
    # 처음 나온 순서로 다시 세워 압축과 캐시에 유리하게 한다.
    o=np.argsort(i);r=np.empty(len(o),int);r[o]=np.arange(len(o));i=i[o];inv=r[inv];big=len(i)>65535
    n4=np.zeros((len(i),4),np.int8);n4[:,:3]=n[i];p4=np.zeros((len(i),4),np.uint16);p4[:,:3]=p[i]
    return dict(nv=len(i),ni=len(inv),lo=[round(float(v),5) for v in lo],sp=round(sp,6),big=big,hi=[round(float(v),4) for v in P.max(0)]),[('p',p4.tobytes()),('n',n4.tobytes()),('u',u[i].tobytes()),('i',inv.astype(np.uint32 if big else np.uint16).tobytes())]
def gltf(path,bin):
    g=json.load(open(path));b=open(bin,'rb').read();D={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8};W=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4)
    def acc(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];w=W[a['type']];return np.frombuffer(b,D[a['componentType']],a['count']*w,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,w)
    for m in g['meshes']:
        P,N,U=[],[],[]
        for p in m['primitives']: i=acc(p['indices']).reshape(-1);A=p['attributes'];P.append(acc(A['POSITION'])[i]);N.append(acc(A['NORMAL'])[i]);U.append(acc(A['TEXCOORD_0'])[i]*[1,-1]+[0,1])
        yield m['name'],np.concatenate(P).astype(float),np.concatenate(N).astype(float),np.concatenate(U).astype(float)
def box(a,r):
    for ax in(0,1):
        n=a.shape[ax];p=np.concatenate([np.zeros_like(np.take(a,[0],ax)),a],ax).cumsum(ax,dtype=np.float64);hi=np.minimum(np.arange(n)+r+1,n);lo=np.maximum(np.arange(n)-r,0);a=((np.take(p,hi,ax)-np.take(p,lo,ax))/(2*r+1)).astype(np.float32)
    return a
def fade(c,a):
    # 투명한 곳에 이웃한 잎 색을 번지게 해 검은 테두리를 막는다.
    k=np.array(a,np.float32)[...,None]/255;s=(k>.8).astype(np.float32);x=np.array(c,np.float32)*s;w=s
    for r in(2,6,16,40):
        b=lambda v:box(v,r)
        f,g=b(x),b(w);z=w<.01;x=np.where(z,f/np.maximum(g,1e-4),x);w=np.where(z,(g>1e-3).astype(np.float32),w)
    o=Image.fromarray(np.where(s>0,np.array(c,np.float32),x).clip(0,255).astype(np.uint8));o.putalpha(a);return o
jobs={}
for f in sorted(os.listdir(S+'/part')):
    if not f.endswith('.npz'): continue
    def go(k=f[:-4]):
        z=np.load(f'{S}/part/{k}.npz');h,b=mesh(z['P'],z['N'],z['U']);c=Image.open(f'{S}/part/{k}_c.png').convert('RGB');leafy=os.path.exists(f'{S}/part/{k}_a.png');c=fade(c,Image.open(f'{S}/part/{k}_a.png').convert('L')) if leafy else c;n=Image.open(f'{S}/part/{k}_n.png').convert('RGB')
        if k=='barrel':
            # 원본에서 검게 비어 있는 가시 색을 금호선인장의 누런 가시로 채운다.
            x=np.array(c);d=x[...,:3].max(2)<58;x[d,:3]=np.array([222,196,120]);c=Image.fromarray(x,c.mode)
        write(k,dict(k='part',leafy=leafy,**h),b+[('c',webp(c,82)),('m',webp(n,78,640))])
    jobs['p:'+f[:-4]]=(f[:-4],go)
names=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'leaves.json'),encoding='utf8'))
for k,s in names.items():
    def go(k=k,s=s):
        c=Image.open(f'{S}/card/{k}.png');n=Image.open(f'{S}/card/{k}_n.png');j=json.load(open(f'{S}/card/{k}.json'));strip=s.get('mode')=='strip'
        write('c_'+k,dict(k='strip' if strip else 'card',px=c.size,**j),[('c',webp(c.convert('RGB') if strip else c,84)),('m',webp(n,80,512))])
    jobs['c:'+k]=('c_'+k,go)
def pot():
    # 화분은 흙 윗면이 0, 바닥이 −.88, 반지름 .66 이 되게 맞춘다.
    _,P,N,U=next(gltf(S+'/ph/planter/planter.gltf',S+'/ph/planter/planter_pot_clay.bin'));print('화분',P.min(0),P.max(0));P=P.copy();P[:,[0,2]]-=(P.max(0)+P.min(0))[[0,2]]/2;P[:,1]-=P[:,1].min();P[:,[0,2]]*=.70/np.abs(P[:,[0,2]]).max();P[:,1]*=.98/P[:,1].max();P[:,1]-=.88
    t=S+'/ph/planter/textures/planter_pot_clay_';h,b=mesh(P,N,U);write('pot',dict(k='part',**h),b+[('c',webp(Image.open(t+'diff_1k.jpg').convert('RGB'),84)),('m',webp(Image.open(t+'nor_gl_1k.jpg').convert('RGB'),82))])
jobs['pot']=('pot',pot)
def dand():
    d=S+'/../raw/dandelion_01/';c=Image.open(d+'textures/dandelion_01_diff_1k.jpg').convert('RGB');c.putalpha(Image.open(d+'textures/dandelion_01_alpha_1k.png').convert('L'));n=Image.open(d+'textures/dandelion_01_nor_gl_1k.jpg').convert('RGB');write('dandtex',dict(k='tex'),[('c',webp(c,86)),('m',webp(n,80,768))])
    for i,(_,P,N,U) in enumerate(gltf(d+'dandelion_01_1k.gltf',d+'dandelion_01.bin')): h,b=mesh(P/.27,N,U);write('dand'+'abcde'[i],dict(k='part',tex='dandtex',**h),b)
jobs['dand']=('dandtex',dand)
def ground():
    t=S+'/ph/tex/farm_soil_';o=lambda k:Image.open(t+k+'.jpg');write('soil',dict(k='tex'),[('c',webp(o('Diffuse').convert('RGB'),82)),('m',webp(o('nor_gl').convert('RGB'),82)),('h',webp(o('Displacement').convert('L').convert('RGB').resize((256,256)),90))])
    t=S+'/ph/tex/bark_willow_';write('bark',dict(k='tex'),[('c',webp(o('Diffuse').convert('RGB').crop((0,0,512,1024)),82,512)),('m',webp(o('nor_gl').convert('RGB').crop((0,0,512,1024)),80,512))])
jobs['soil']=('soil',ground)
def cane():
    # 대나무 벽 사진에서 한 줄기만 떼어 지지대 겉면으로 쓴다.
    im=Image.open(S+'/ph/tex/bamboo4.jpg').convert('RGB').crop((686,30,762,1700)).resize((96,2048),Image.LANCZOS);a=np.array(im,float)/255;l=a.mean(2,keepdims=True);col=l.mean(0,keepdims=True);a=np.clip(a*(l.mean()/col)**.8*1.25,0,1);g=a.mean(2);gy,gx=np.gradient(g);n=np.dstack([-gx*3,gy*3,np.ones_like(g)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
    write('cane',dict(k='strip',px=[96,2048],aspect=96/2048),[('c',webp(Image.fromarray((a*255).astype(np.uint8)),84,2048)),('m',webp(Image.fromarray(((n*.5+.5)*255).astype(np.uint8)),80,1024))])
jobs['cane']=('cane',cane)
def sky(k):
    # 실내 사진의 빛 분포. 256x128 로 줄여 RGBE 로 담는다.
    d=open(f'{S}/ph/tex/{k}.hdr','rb').read();p=d.index(b'\n\n')+2;q=d.index(b'\n',p);_,h,_,w=d[p:q].split();h,w=int(h),int(w);a=np.frombuffer(d,np.uint8);i=q+1;im=np.empty((h,w,4),np.uint8)
    for y in range(h):
        i+=4
        for c in range(4):
            x=0
            while x<w:
                n=int(a[i])
                if n>128: im[y,x:x+n-128,c]=a[i+1];x+=n-128;i+=2
                else: im[y,x:x+n,c]=a[i+1:i+1+n];x+=n;i+=n+1
    f=im[...,:3]*np.ldexp(1.0,im[...,3].astype(int)-136)[...,None];f=f.reshape(128,h//128,256,w//256,3).mean((1,3));f=np.minimum(f,40);m=f.max(2);e=np.ceil(np.log2(np.maximum(m,1e-9)));o=np.dstack([np.clip(f/np.exp2(e)[...,None]*255,0,255),e+128]).astype(np.uint8);print(k,'평균',f.mean((0,1)).round(3));write('sky',dict(k='sky',w=256,h=128),[('d',o.tobytes())])
jobs['sky']=('sky',lambda:sky('studio_garden'))
# 폴리헤이븐 식물. 크기가 다른 포기가 그대로 성장 단계가 된다. 이름_포기.bin 과 겉면 이름_t번호.bin 을 만든다.
def haven(k,short,names,size=1024):
    d=f'{S}/phm/{k}/';g=json.load(open(d+k+'.gltf',encoding='utf8'));b=open(d+next(x['uri'] for x in g['buffers']),'rb').read();D={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8};W=dict(SCALAR=1,VEC2=2,VEC3=3)
    def acc(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];w=W[a['type']];return np.frombuffer(b,D[a['componentType']],a['count']*w,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,w)
    img=lambda t:Image.open(d+g['images'][g['textures'][t['index']]['source']]['uri'])
    use=set();G={}
    for n in g['nodes']:
        if 'mesh' not in n: continue
        for z in names:
            if n['name'].replace(k,'').replace('_LOD0','') in names[z]:
                for p in g['meshes'][n['mesh']]['primitives']:
                    i=acc(p['indices']).reshape(-1);A=p['attributes'];sc=np.array(n.get('scale',[1,1,1]));q=n.get('rotation',[0,0,0,1]);P=acc(A['POSITION'])[i].astype(float)*sc;N=acc(A['NORMAL'])[i].astype(float)
                    x,y,zz,w=q;R=np.array([[1-2*(y*y+zz*zz),2*(x*y-zz*w),2*(x*zz+y*w)],[2*(x*y+zz*w),1-2*(x*x+zz*zz),2*(y*zz-x*w)],[2*(x*zz-y*w),2*(y*zz+x*w),1-2*(x*x+y*y)]]);m=p.get('material',0);use.add(m)
                    G.setdefault(z,[]).append((m,P@R.T,N@R.T,acc(A['TEXCOORD_0'])[i]*[1,-1]+[0,1]))
    for m in use:
        M=g['materials'][m];c=img(M['pbrMetallicRoughness']['baseColorTexture']).convert('RGB');al=[f for f in os.listdir(d+'textures') if 'alpha' in f.lower()]+(['../alpha/'+f for f in os.listdir(d+'alpha')] if os.path.isdir(d+'alpha') else [])
        al=[f for f in al if len(use)==1 or any(w in f for w in('leaves','leaf')) and 'leaves' in g['images'][g['textures'][M['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['uri']]
        if al: c.putalpha(Image.open(d+'textures/'+al[0]).convert('L').resize(c.size))
        n=img(M['normalTexture']).convert('RGB');write(f'{short}_t{m}',dict(k='tex',leafy=bool(al)),[('c',webp(c,84,size)),('m',webp(n,78,size*3//4))])
    for z,L in G.items():
        A=np.concatenate([x[1] for x in L]);lo=A.min(0);o=np.array([np.median(A[A[:,1]<lo[1]+.12*np.ptp(A[:,1])][:,0]),0,np.median(A[A[:,1]<lo[1]+.12*np.ptp(A[:,1])][:,2])]);r=[]
        for m in sorted(set(x[0] for x in L)):
            Q=[x for x in L if x[0]==m];h,bf=mesh(np.concatenate([x[1] for x in Q])-o,np.concatenate([x[2] for x in Q]),np.concatenate([x[3] for x in Q]));write(f'{short}_{z}'+(f'_{m}' if len(use)>1 else ''),dict(k='part',tex=f'{short}_t{m}',**h),bf);r.append((h['ni']//3,h['lo'],h['hi']))
        print(short,z,r)
def auto(k,short,order):
    g=json.load(open(f'{S}/phm/{k}/{k}.gltf',encoding='utf8'));N=[n['name'] for n in g['nodes'] if 'mesh' in n];haven(k,short,{str(i+1):[n.replace(k,'').replace('_LOD0','') for n in N if n.replace('_LOD0','').endswith(o)] for i,o in enumerate(order)})
HAVEN=[('anthurium_botany_01','anthu','_f _d _b _c _a'),('calathea_orbifolia_01','calat','_d _e _c _b _a'),('pachira_aquatica_01','pachi','_b _a _c _d'),('crystalline_iceplant','icepl','_h _f _d _c _a'),('flower_stinkkruid','stink','_d _c _b'),('cheiridopsis_succulent','cheir','_a _b _d _f _h'),('periwinkle_plant','vinca','_06 _05 _04 _03 _01'),('nettle_plant','nettl','small_b small_a medium_a tall_b tall_a'),('fern_02','fern','_d _a _c _b'),('shrub_sorrel_01','sorre','_k _j _i _a _e _d _b'),('weed_plant_02','weed','_e _d _c _b _a'),('flower_empodium','empod','_e _d _b _c _a'),('flower_gazania','gazan','_a _b _d _e _h'),('potted_plant_02','heart','_leaves'),('flower_ursinia','ursin','_e _d _c _b _a'),('celandine_01','celan','_e _d _c _a _b')]
for k,sh,o in HAVEN: jobs['h:'+sh]=(sh,lambda k=k,sh=sh,o=o:auto(k,sh,o.split()))
for j,(n,f) in jobs.items():
    if not only or n in only or j in only: f();print(n,(os.path.getsize(f'{O}/{n}.bin')//1024 if os.path.exists(f'{O}/{n}.bin') else ''),'KB',flush=True)
