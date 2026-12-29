import numpy as np,glob,os,sys,json
only=sys.argv[1:]
from PIL import Image,ImageFilter,ImageDraw
from concurrent.futures import ThreadPoolExecutor
rng=np.random.default_rng(11)
out='pack/'
def load(p,mode='RGB',size=None):
    im=Image.open(p).convert(mode)
    if size: im=im.resize((size,size),Image.LANCZOS)
    return np.asarray(im).astype(np.float32)/255
def dilate(rgb,a):
    # 투명한 곳을 가장 가까운 잎 색으로 채워 밉맵 가장자리의 검은 테를 없앤다.
    h,w=a.shape;m=(a>.5).astype(np.float32);col=rgb*m[...,None];lv=[(col,m)]
    while min(lv[-1][1].shape)>1:
        c,k=lv[-1];hh,ww=k.shape[0]//2,k.shape[1]//2
        lv.append((c[:hh*2,:ww*2].reshape(hh,2,ww,2,3).sum((1,3)),k[:hh*2,:ww*2].reshape(hh,2,ww,2).sum((1,3))))
    c,k=lv[-1];cur=c/np.maximum(k,1e-6)[...,None]
    for c,k in lv[-2::-1]:
        up=np.repeat(np.repeat(cur,2,0),2,1)[:k.shape[0],:k.shape[1]]
        t=np.minimum(k,1)[...,None];cur=np.where(k[...,None]>0,c/np.maximum(k,1e-6)[...,None]*t+up*(1-t),up)
    return cur
def plant(k,size):
    d=load(glob.glob(f'raw/{k}/textures/*diff*')[0],size=size)
    a=load(f'raw/{k}/textures/{k}_alpha_1k.png','L',size)
    return np.dstack([dilate(d,a*((d.max(2)>.085)|(k in('moss_01','fern_02')))),a])
def noise(n,cells,seed):
    r=np.random.default_rng(seed).random((cells+1,cells+1)).astype(np.float32)
    return np.asarray(Image.fromarray((r*255).astype(np.uint8)).resize((n,n),Image.BICUBIC)).astype(np.float32)/255
def pic(a): return Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8),'RGBA')
W,H=4096,3072
def leafset(name,box,turn,w,h):
    # 낱장 스캔에서 잎 하나를 잘라 잎자루가 아래로 오게 세운다.
    d=f'raw2/acg/{name}/{name}_2K-JPG_';c=Image.open(d+'Color.jpg').convert('RGB').crop(box);m=Image.open(d+'Opacity.jpg').convert('L').crop(box)
    if turn: c=c.transpose(turn);m=m.transpose(turn)
    k=np.asarray(m)>110;ys,xs=np.where(k);q=(max(0,xs.min()-2),max(0,ys.min()-2),xs.max()+3,ys.max()+3);c=c.crop(q);m=m.crop(q)
    g=6;o=np.zeros((h,w,4),np.float32);o[g:h-g,g:w-g,:3]=np.asarray(c.resize((w-2*g,h-2*g),Image.LANCZOS))/255.;o[g:h-g,g:w-g,3]=np.asarray(m.resize((w-2*g,h-2*g),Image.LANCZOS))/255.
    print('leaf',name,'aspect',round((q[2]-q[0])/(q[3]-q[1]),3));n=max(w,h);pad=np.zeros((n,n,4),np.float32);pad[:h,:w]=o
    return np.dstack([dilate(pad[...,:3],pad[...,3])[:h,:w],o[...,3]])
def photo(p,size,al=None):
    # 구운 그림의 투명한 가장자리를 잎 색으로 채운다.
    im=Image.open(p).convert('RGBA');a=np.asarray(im).astype(np.float32)/255;pm=a.copy();pm[...,:3]*=pm[...,3:]
    r=np.dstack([np.asarray(Image.fromarray((pm[...,k]*255).astype(np.uint8)).resize((size,size),Image.LANCZOS)) for k in range(4)]).astype(np.float32)/255;r[...,:3]/=np.maximum(r[...,3:],1e-3)
    return np.dstack([dilate(np.clip(r[...,:3],0,1),r[...,3]),r[...,3]])
def lum(c): return c@np.array([.3,.55,.15],np.float32)
def bloom(kind,size=512):
    # 꽃 한 송이를 네 가지 꽃잎 색으로 쓴다. 결과 얼룩은 사진의 명암을 그대로 따른다.
    a=photo('solid/bloom.png',size);c=a[...,:3];y,x=np.mgrid[0:size,0:size]/size-.5;r=np.hypot(x,y)*2.24;sat=c.max(2)-c.min(2);k=np.maximum(np.clip((sat-.44)/.12,0,1)*np.clip((r-.13)/.02,0,1),np.clip((r-.25)/.04,0,1))
    L=lum(c);L=np.maximum(L,np.median(L[(k>.8)&(a[...,3]>.5)])*np.clip((r-.2)*3,0,.72));L=L/np.median(L[(k>.8)&(a[...,3]>.5)]);warm=np.clip((.62-r)/.45,0,1)[...,None]
    if kind==0: q=c*[.98,.92,1.]
    elif kind==1: q=np.array([.70,.36,.60])*(1-warm)+np.array([.56,.22,.44])*warm;q=q*np.clip(L,.35,1.5)[...,None]**1.05
    elif kind==2: q=np.array([.90,.89,.84])*(1-warm)+np.array([.80,.81,.62])*warm;q=q*np.clip(L,.3,1.12)[...,None]**.75
    else: q=np.array([.92,.71,.10])*np.clip(L,.35,1.3)[...,None]
    m=k[...,None];return np.dstack([np.clip(c*(1-m)+q*m,0,1),a[...,3]])
def uvmask(name,size):
    U=np.load(f'solid/{name}.npz')['U'];im=Image.new('L',(size,size));d=ImageDraw.Draw(im)
    for t in U.reshape(-1,3,2): d.polygon([(u*size,(1-v)*size) for u,v in t],fill=255)
    return (np.asarray(im)>0).astype(np.float32)
def baked(name,size,kind='c'):
    src=Image.open(f'solid/{name}_{kind}.png').convert('RGB');n=src.size[0];m=uvmask(name,n);c=np.asarray(src).astype(np.float32)/255
    if kind=='c' and name in('gym','earth'):
        # 그늘에서 찍혀 푸르게 나온 바닥 흙만 숲 바닥의 갈색으로 맞춘다.
        w=np.clip((c[...,2]-c[...,0]+.10)/.14,0,1)[...,None];c=c*(1-w)+lum(c)[...,None]*np.array([1.02,.88,.58],np.float32)*w
    c=dilate(c,m)
    return c if n==size else np.asarray(pic(np.dstack([c,m*0+1])).convert('RGB').resize((size,size),Image.LANCZOS)).astype(np.float32)/255
def plant2(k,size):
    r=f'raw2/ph/{k}' if os.path.exists(f'raw2/ph/{k}') else f'raw/{k}';d=load(glob.glob(r+'/textures/*diff*')[0],size=size)
    al=glob.glob(r+'/alpha/Alpha.png') or glob.glob(r+'/textures/*alpha*');a=load(al[0],'L',size);return np.dstack([dilate(d,a*(d.max(2)>.06)),a])
CW,CCW=Image.ROTATE_270,Image.ROTATE_90
DRY=[('LeafSet012',(0,60,1024,480)),('LeafSet012',(0,600,1024,980)),('LeafSet012',(0,1090,1024,1560)),('LeafSet012',(0,1590,1024,2048)),('LeafSet030',(0,60,512,440)),('LeafSet030',(0,560,512,960)),('LeafSet030',(512,560,1024,960)),('LeafSet030',(1024,1640,1536,2048))]
FRESH=[('LeafSet016',(0,0,620,1000)),('LeafSet016',(620,0,1260,1000)),('LeafSet016',(0,1060,680,2048)),('LeafSet024',(0,680,560,1380))]
IVY=[('LeafSet017',(0,0,1000,720)),('LeafSet017',(0,720,1000,1440)),('LeafSet017',(1060,0,2048,720))]
def atlas():
    A=np.zeros((H,W,4),np.float32);jobs=[]
    put=lambda x,y,f,*a: jobs.append((x,y,f,a))
    for x,y,k,n in [(0,0,'fern_02',1024),(1024,0,'nettle_plant',1024),(2048,0,'weed_plant_02',1024),(3072,0,'celandine_01',1024),(2048,1024,'moss_01',512),(2560,1024,'dandelion_01',512),(3072,1024,'shrub_sorrel_01',512),(3584,1024,'grass_medium_01',512),(2048,1536,'grass_medium_02',512)]: put(x,y,plant,k,n)
    for x,y,k in [(1024,2048,'flower_gazania'),(1536,2048,'flower_ursinia'),(1024,2560,'periwinkle_plant'),(1536,2560,'flower_empodium'),(2048,2048,'flower_heliophila'),(2048,2560,'shrub_03'),(2560,2048,'shrub_04')]: put(x,y,plant2,k,512)
    for i in range(4): put(i%2*512,1024+i//2*512,bloom,i);put(1024+i%2*512,1024+i//2*512,photo,f'solid/spray{i}.png',512)
    for i,(n,b) in enumerate(DRY): put(2560+192*i,2560,leafset,n,b,CW,192,512)
    for i,(n,b) in enumerate(FRESH): put(3072+256*i,2048,leafset,n,b,None,256,512)
    for i,(n,b) in enumerate(IVY): put(3072+256*i,1536,leafset,n,b,None,256,256)
    put(0,2048,lambda:np.dstack([baked('orchid',1024),np.ones((1024,1024))]))
    put(2560,1536,lambda:np.dstack([load(glob.glob('raw/dry_branches_medium_01/textures/*diff*')[0],size=512),np.ones((512,512))]))
    def sepal():
        im=photo('solid/under.png',1024);q=im[512-191:512+191,512-191:512+191];return np.asarray(pic(q).resize((256,256),Image.LANCZOS)).astype(np.float32)/255
    put(3840,1536,sepal)
    def stem():
        # 꽃줄기 옆면의 결을 세로 띠로 옮긴다.
        im=Image.open('solid/side.png').convert('RGBA').crop((508,484,530,890)).convert('RGB').resize((64,256),Image.LANCZOS);return np.dstack([np.asarray(im)/255.,np.ones((256,64))])
    put(3072,1792,stem)
    put(3136,1792,lambda:np.dstack([load('raw/tex_bark_brown_02/Diffuse.jpg' if os.path.exists('raw/tex_bark_brown_02/Diffuse.jpg') else glob.glob('raw/tex_bark_brown_02/**/*diff*',recursive=True)[0],size=512)[128:384,128:256],np.ones((256,128))]))
    with ThreadPoolExecutor(8) as ex:
        for (x,y,f,a),t in zip(jobs,ex.map(lambda j:j[2](*j[3]),jobs)): A[y:y+t.shape[0],x:x+t.shape[1]]=t
    im=pic(A);im.save(out+'leaves.webp',quality=82,alpha_quality=82,method=5,exact=True)
    bg=Image.new('RGBA',im.size,(70,90,120,255));bg.alpha_composite(im);bg.convert('RGB').resize((2048,1536)).save('work/atlas.jpg',quality=88)
# 버섯, 열매, 솔방울, 통나무. 줄인 모형에 원본의 색과 요철을 구워 한 장에 모은다.
SOLID=dict(gym=(0,0,1024),trunk=(1024,0,1024),amanita0=(0,1024,512),amanita1=(512,1024,512),boletus=(1024,1024,512),birch=(1536,1024,512),chanter=(0,1536,512),trich=(512,1536,512),bracket=(1024,1536,512),earth=(1536,1536,512),
 cone0=(0,2048,512),pome=(512,2048,512),cone1=(1024,2048,256),acorn0=(1280,2048,256),acorn1=(1024,2304,256),acorn2=(1280,2304,256))
def solids():
    C=np.zeros((2560,2048,3),np.float32);N=np.zeros((2560,2048,3),np.float32);N[...]=[.5,.5,1]
    for n,(x,y,s) in SOLID.items(): C[y:y+s,x:x+s]=baked(n,s);q=baked(n,s,'n');q[...,2]=1;N[y:y+s,x:x+s]=q
    Image.fromarray((np.clip(C,0,1)*255+.5).astype(np.uint8)).save(out+'solid.webp',quality=82,method=5);Image.fromarray((np.clip(N,0,1)*255+.5).astype(np.uint8)).save(out+'solid-n.jpg',quality=84,subsampling=0,optimize=True)
    Image.open(out+'solid.webp').resize((1024,1280)).save('work/solid.jpg',quality=88)
def surf(name,src,q=80,size=1024):
    g=glob.glob
    d=(g(src+'/Diffuse.jpg') or g(src+'/textures/*diff*'))[0];nr=(g(src+'/nor_gl.jpg') or g(src+'/textures/*nor_gl*'))[0];ar=(g(src+'/arm.jpg') or g(src+'/textures/*arm*'))[0]
    Image.open(d).convert('RGB').resize((size,size),Image.LANCZOS).save(out+name+'.webp',quality=q,method=5)
    n=load(nr,size=size);a=load(ar,size=size)
    # 법선 x·y와 차폐를 세 채널에 담는다. z는 셰이더에서 복원한다.
    Image.fromarray((np.dstack([n[...,0],n[...,1],a[...,0]])*255+.5).astype(np.uint8)).save(out+name+'-n.jpg',quality=82,subsampling=0,optimize=True)
def sky():
    # 파노라마는 화면에 보이지 않고 빛의 색과 방향, 젖은 표면의 반사 계산에만 쓴다.
    raw=open('raw/hdri/mossy_forest_4k.hdr','rb').read();i=raw.index(b'\n\n')+2;j=raw.index(b'\n',i);h,w=[int(v) for v in raw[i:j].split()[1::2]]
    b=np.frombuffer(raw,np.uint8,offset=j+1);p=0;H,W=128,256;acc=np.zeros((H,W,3));fy,fx=h//H,w//W
    for yy in range(h):
        p+=4;row=np.empty((4,w),np.uint8)
        for c in range(4):
            x=0
            while x<w:
                k=int(b[p])
                if k>128: row[c,x:x+k-128]=b[p+1];x+=k-128;p+=2
                else: row[c,x:x+k]=b[p+1:p+1+k];x+=k;p+=1+k
        v=row[:3].T*np.exp2(row[3].astype(np.float32)-136)[:,None]
        acc[min(H-1,yy//fy)]+=v.reshape(W,fx,3).mean(1)/fy
    acc=np.minimum(acc,40)
    y,x=np.mgrid[0:H,0:W];th=(y+.5)/H*np.pi;ph=((x+.5)/W-.5)*2*np.pi
    dirs=np.dstack([np.sin(th)*np.cos(ph),np.cos(th),np.sin(th)*np.sin(ph)]);dw=np.sin(th)*(np.pi/H)*(2*np.pi/W)
    X,Y,Z=dirs[...,0],dirs[...,1],dirs[...,2]
    B=[.282095+0*X,.488603*Y,.488603*Z,.488603*X,1.092548*X*Y,1.092548*Y*Z,.315392*(3*Z*Z-1),1.092548*X*Z,.546274*(X*X-Y*Y)]
    sh=np.array([(acc*(b*dw)[...,None]).sum((0,1)) for b in B]);k=1/(sh[0].mean()*.282095)
    m=acc*k;e=np.ceil(np.log2(np.maximum(m.max(2),1e-9)));q=np.clip(m/np.exp2(e)[...,None]*255,0,255).astype(np.uint8)
    open(out+'light.bin','wb').write(np.dstack([q,np.clip(e+128,0,255).astype(np.uint8)]).tobytes())
    json.dump([[round(float(v*k),4) for v in r] for r in sh],open('work/sh.json','w'));print('sh',json.load(open('work/sh.json'))[:4])
if only:
    for k in only: globals()[k]()
    sys.exit()
with ThreadPoolExecutor(8) as ex:
    fs=[ex.submit(atlas),ex.submit(solids),ex.submit(sky)]+[ex.submit(surf,*a) for a in [('bark','raw/tex_bark_brown_02',84),('litter','raw/tex_forest_leaves_02',80),('moss','raw/tex_forrest_ground_01',78),('leaf','raw/tex_leaves_forest_ground',78),('rock','raw/tex_mossy_rock',80),('log','raw/dead_tree_trunk_02',80)]]
    for f in fs: f.result()
for f in sorted(os.listdir(out)): print(f,os.path.getsize(out+f)//1024,'KB')
