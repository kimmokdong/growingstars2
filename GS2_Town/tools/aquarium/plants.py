"""압착 표본 사진에서 물풀과 해조류를 오려 무늬판 한 장으로 만든다.

원본 폴더에서 실행한다: python tools/aquarium/plants.py <원본 폴더> <출력 폴더>
원본과 출처는 src/field/terrarium/sea/SOURCES.md에 적어 둔다.
"""
import sys,os,json,glob
import numpy as np
from PIL import Image,ImageFilter,ImageDraw
from concurrent.futures import ThreadPoolExecutor
Image.MAX_IMAGE_PIXELS=None
raw,out=sys.argv[1:3]
W,H=4096,2304

def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def dilate(rgb,a):
    # 투명한 곳을 가까운 잎 색으로 채워 밉맵 가장자리의 흰 테를 없앤다.
    m=(a>.93).astype(np.float32);lv=[(rgb*m[...,None],m)]
    while min(lv[-1][1].shape)>1:
        c,k=lv[-1];h,w=k.shape[0]//2,k.shape[1]//2
        lv.append((c[:h*2,:w*2].reshape(h,2,w,2,3).sum((1,3)),k[:h*2,:w*2].reshape(h,2,w,2).sum((1,3))))
    c,k=lv[-1];cur=c/np.maximum(k,1e-6)[...,None]
    for c,k in lv[-2::-1]:
        up=np.repeat(np.repeat(cur,2,0),2,1);up=np.pad(up,((0,k.shape[0]-up.shape[0]),(0,k.shape[1]-up.shape[1]),(0,0)),'edge')
        t=np.minimum(k,1)[...,None];cur=np.where(k[...,None]>0,c/np.maximum(k,1e-6)[...,None]*t+up*(1-t),up)
    return cur
def photo(name,long):
    im=Image.open(f'{raw}/press/{name}.jpg').convert('RGB')
    s=long/max(im.size)
    if s<1:im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS)
    return np.asarray(im).astype(np.float32)/255
def sample(im,x,y):
    h,w=im.shape[:2];x=np.clip(x,0,w-1.001);y=np.clip(y,0,h-1.001);i=x.astype(int);j=y.astype(int);u=(x-i)[...,None];v=(y-j)[...,None]
    return (im[j,i]*(1-u)+im[j,i+1]*u)*(1-v)+(im[j+1,i]*(1-u)+im[j+1,i+1]*u)*v
def spline(p,n):
    p=np.array(p,float);q=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]);o=[]
    for i in range(1,len(q)-2):
        t=np.linspace(0,1,64,endpoint=False)[:,None];a,b,c,d=q[i-1:i+3]
        o.append(b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*b-a-3*c+d))))
    o=np.vstack(o+[p[-1:]]);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(o,axis=0),axis=1))]
    return np.c_[np.interp(np.linspace(0,s[-1],n),s,o[:,0]),np.interp(np.linspace(0,s[-1],n),s,o[:,1])]
def key(rgb,paper,lo=.13,hi=.30):
    d=np.max(paper-rgb,axis=-1);c=(rgb.max(-1)-rgb.min(-1))-(paper.max()-paper.min())
    return smooth(lo,hi,np.maximum(d,c*1.15))
def close(a,r):
    # 표본을 고정한 흰 종이띠가 지나간 틈을 메운다.
    im=Image.fromarray((a*255).astype(np.uint8));k=2*r+1
    return np.maximum(a,np.asarray(im.filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k))).astype(np.float32)/255)
def body(a,seed):
    # 표본 몸통과 이어진 부분만 남기고 글자, 눈금, 부스러기를 버린다.
    h,w=a.shape;k=4;m=a[:h//k*k,:w//k*k].reshape(h//k,k,w//k,k).max((1,3))>.45;g=m&seed(np.linspace(0,1,m.shape[1])[None],np.linspace(0,1,m.shape[0])[:,None]);n=0
    while n!=g.sum():
        n=g.sum()
        for _ in range(12):
            q=g.copy();q[1:]|=g[:-1];q[:-1]|=g[1:];q[:,1:]|=g[:,:-1];q[:,:-1]|=g[:,1:];q[1:,1:]|=g[:-1,:-1];q[:-1,:-1]|=g[1:,1:];q[1:,:-1]|=g[:-1,1:];q[:-1,1:]|=g[1:,:-1];g=q&m
    g=np.repeat(np.repeat(g,k,0),k,1);o=np.zeros((h,w),bool);o[:g.shape[0],:g.shape[1]]=g;return a*o
def ramp(rgb,a,tone,keep):
    # 마른 표본의 결은 남기고 살아 있을 때의 색으로 옮긴다. tone은 어두운 곳·중간·밝은 곳.
    l=rgb@np.array([.3,.56,.14]);m=a>.93;lo,hi=np.percentile(l[m],[4,97]) if m.sum()>50 else (0,1)
    t=np.clip((l-lo)/max(hi-lo,1e-3),0,1)[...,None];d,k,b=[np.array(c,float) for c in tone]
    c=np.where(t<.5,d+(k-d)*t*2,k+(b-k)*(t*2-1))
    return np.clip(c*(1-keep)+rgb*keep,0,1)

GREEN=((.06,.16,.05),(.20,.42,.12),(.52,.72,.26));MOSS=((.05,.13,.05),(.16,.34,.12),(.42,.60,.26));LIME=((.10,.22,.05),(.33,.55,.13),(.68,.83,.34))
OLIVE=((.10,.09,.03),(.33,.27,.08),(.66,.56,.22));AMBER=((.13,.08,.03),(.42,.27,.08),(.76,.57,.22));RED=((.17,.03,.04),(.50,.12,.10),(.86,.40,.25));ROSE=((.18,.03,.07),(.56,.12,.20),(.88,.42,.46));PLUM=((.12,.05,.13),(.40,.20,.44),(.74,.55,.78))
# 이름, 사진, 읽을 해상도, 밑동→끝 중심선, 폭, 칸 크기, 색, 원래 색 비율, 틈 메우기
strips=[
 ('hyd0','hydrilla',1920,[(.60,.69),(.565,.63),(.545,.52),(.53,.38),(.527,.232)],.135,(192,1024),GREEN,.35,6),
 ('hyd1','hydrilla',1920,[(.150,.64),(.20,.54),(.225,.45),(.250,.36),(.222,.27),(.130,.182)],.13,(192,1024),GREEN,.35,6),
 ('egeria','egeria',1920,[(.69,.60),(.62,.575),(.53,.49),(.505,.38),(.575,.275),(.715,.180)],.165,(256,1024),LIME,.3,6),
 ('myrio','myrio',3000,[(.615,.655),(.70,.672),(.80,.645),(.86,.55),(.855,.45),(.79,.395),(.69,.385),(.585,.425)],.125,(256,1024),MOSS,.25,2),
 ('cerat0','cerato2',3000,[(.155,.80),(.163,.68),(.170,.56),(.140,.44),(.150,.32),(.160,.200)],.125,(256,1024),LIME,.3,2),
 ('cerat1','cerato',3000,[(.51,.70),(.54,.62),(.59,.53),(.63,.45),(.605,.355)],.30,(384,768),MOSS,.25,2),
 ('cerat2','cerato',3000,[(.43,.42),(.385,.375),(.325,.29),(.285,.175)],.19,(256,512),MOSS,.25,2),
 ('ludw0','ludwig',2000,[(.36,.585),(.30,.50),(.245,.41),(.205,.30),(.215,.145)],.22,(256,768),RED,.25,5),
 ('ludw1','ludwig',2000,[(.69,.60),(.665,.55),(.645,.46),(.665,.35),(.675,.245)],.15,(224,768),RED,.25,5),
 ('rotala0','rotala2',3000,[(.225,.875),(.155,.86),(.120,.78),(.115,.69),(.135,.585)],.085,(160,768),RED,.35,2),
 ('rotala1','rotala2',3000,[(.46,.50),(.445,.43),(.465,.34),(.485,.215)],.095,(160,768),RED,.35,2),
 ('myrio2','myrio2',1920,[(.42,.72),(.54,.67),(.68,.60),(.70,.51),(.60,.41),(.52,.30),(.47,.115)],.20,(256,1024),LIME,.2,6),
 ('val0','vallis',4200,[(.345,.65),(.43,.573),(.50,.513),(.57,.447),(.62,.387),(.66,.340),(.71,.262)],.026,(80,1024),LIME,.4,0),
 ('val1','vallis',4200,[(.265,.697),(.35,.607),(.43,.520),(.52,.420),(.61,.333),(.70,.257),(.755,.235)],.032,(80,1024),GREEN,.35,0),
 ('val2','vallis',4200,[(.39,.893),(.57,.830),(.70,.773),(.80,.713),(.873,.615),(.856,.570)],.022,(80,1024),GREEN,.3,0),
 ('kelp0','sacch',2000,[(.190,.925),(.222,.82),(.205,.68),(.222,.52),(.240,.385)],.155,(256,1024),AMBER,.45,0),
 ('kelp1','sacch2',2000,[(.45,.90),(.475,.82),(.455,.70),(.470,.52),(.530,.30)],.205,(256,1024),AMBER,.45,0),
 ('kelp2','sacch2',2000,[(.198,.81),(.193,.65),(.190,.50),(.182,.30),(.176,.13)],.068,(128,1024),OLIVE,.45,0),
 ('kelp3','alaria2',2000,[(.255,.885),(.300,.76),(.345,.60),(.385,.42),(.420,.25),(.440,.115)],.235,(256,1024),OLIVE,.45,2),
]
# 이름, 사진, 해상도, 네모(왼쪽·위·오른쪽·아래), 칸 크기, 색, 원래 색 비율, 빼낼 다각형
boxes=[
 ('undaria','undaria',2000,(.06,.056,.90,.835),(512,576),OLIVE,.45,[]),
 ('costaria','costar',2000,(.115,0,.83,.86),(384,640),OLIVE,.45,[]),
 ('sargas0','sargas',2000,(.045,.008,.185,.462),(224,1024),AMBER,.3,[]),
 ('sargas1','sargas',2000,(.182,.055,.318,.412),(224,768),AMBER,.3,[]),
 ('sargas2','sargas2',2000,(.515,.24,.895,.70),(448,640),AMBER,.3,[]),
 ('gorgon','gorgon',2000,(0,0,1,.685),(768,704),PLUM,.0,'fan'),
 ('plocam','plocam',4096,(.30,.40,.63,.65),(448,448),ROSE,.4,[]),
 ('chond0','chond',2000,(.465,.435,.885,.755),(448,448),RED,.35,[]),
 ('chond1','chond2',2000,(.515,.36,.82,.62),(384,448),RED,.5,[]),
 ('gelid','gelid',2000,(.03,.505,.635,.955),(448,448),ROSE,.2,[]),
 ('crypto','crypto',1920,(.09,.145,.90,.575),(448,448),MOSS,.3,[[(.14,.445),(.30,.425),(.385,.505),(.385,.56),(.30,.60),(.14,.60)]]),
 ('java','java',1920,(.40,.10,.90,.66),(320,512),GREEN,.3,[[(.66,.36),(1,.36),(1,.66),(.66,.66)],[(.40,.30),(.40,.10),(.50,.10),(.44,.26)],[(.52,.44),(.70,.40),(.70,.50),(.52,.50)],[(0,.55),(.42,.55),(.42,.7),(0,.7)]]),
]
def strip(spec):
    name,src,res,path,width,(w,h),tone,keep,gap=spec
    im=photo(src,res);ih,iw=im.shape[:2];p=spline([(x*iw,y*ih) for x,y in path],h)
    t=np.gradient(p,axis=0);k=np.ones(41)/41
    t=np.c_[np.convolve(np.pad(t[:,0],20,'edge'),k,'valid'),np.convolve(np.pad(t[:,1],20,'edge'),k,'valid')];t/=np.linalg.norm(t,axis=1)[:,None]
    n=np.c_[-t[:,1],t[:,0]];u=(np.arange(w)+.5)/w-.5
    X=p[:,0,None]+n[:,0,None]*u*width*iw;Y=p[:,1,None]+n[:,1,None]*u*width*iw
    rgb=sample(im,X,Y)[::-1].copy();paper=np.percentile(im[ih//6:ih*3//4,iw//8:iw*7//8].reshape(-1,3),82,axis=0)
    if name.startswith('val'):
        # 나사말은 여러 장이 겹쳐 있어 한 장의 결만 쓰고 윤곽은 새로 그린다.
        v=np.linspace(1,0,h)[:,None];x=abs((np.arange(w)+.5)/w*2-1)[None]
        a=smooth(1,.93,x/np.maximum(.94*np.minimum(1,np.minimum((1-v)*9,1))**.6,1e-3))*np.ones((h,w));a*=smooth(0,.012,1-v)
        m=key(rgb,paper)<.5;rgb[m]=np.median(rgb[~m],axis=0) if (~m).any() else .3
    else:
        k0=key(rgb,paper);a=close(k0,gap) if gap else k0
        a=a*smooth(1,.90,abs(u*2))[None]
        if name[:4]=='kelp' and name!='kelp3':
            # 접힌 부분 앞에서 끊고 끝을 둥글게 다듬는다.
            v=np.linspace(1,0,h)[:,None];a=a*smooth(1,.94,abs(u*2)[None]/np.maximum(np.minimum(1,(1-v)*(5 if name=='kelp2' else 3.4))**.55*(.90+.05*np.sin(v*61)),1e-3))
        a=body(a,lambda x,y:abs(x-.5)<.16);a0=np.minimum(a,k0)
    if name.startswith('val'):a0=a
    c=ramp(rgb,a0,tone,keep)
    if name.startswith('val'):
        # 눌린 잎의 접힌 자국은 대나무 마디처럼 보인다. 길이 방향으로 고르게 펴고 세로 잎맥만 남긴다.
        q=np.cumsum(np.pad(c,((131,130),(0,0),(0,0)),mode='edge'),0);q=(q[261:]-q[:-261])/261;q=np.pad(q,((0,h-len(q)),(0,0),(0,0)),mode='edge');c=np.clip(q*.86+c*.14,0,1)
    if name[:4] in('ludw','rota'):
        # 붉은 유경초도 빛을 덜 받는 아래쪽은 올리브색이다.
        v=np.linspace(1,0,h)[:,None,None];g=ramp(rgb,a0,OLIVE,.2)*np.array([.8,1.12,.9]);c=c*smooth(.05,.75,v)+g*(1-smooth(.05,.75,v))
    return name,np.dstack([dilate(c,a0),a])
def box(spec):
    name,src,res,(x0,y0,x1,y1),(w,h),tone,keep,cut=spec
    im=photo(src,res);ih,iw=im.shape[:2];paper=np.percentile(im[ih//8:ih*3//4,iw//8:iw*7//8].reshape(-1,3),84,axis=0)
    if name=='gorgon':
        paper=np.percentile(im[:ih*2//3].reshape(-1,3),93,axis=0);a=key(im,paper,.30,.52)
        yy,xx=np.mgrid[0:ih,0:iw].astype(np.float32);xx/=iw;yy/=iw;bx,by=.485,.465
        r=np.hypot(xx-bx,yy-by);an=np.arctan2(xx-bx,by-yy);edge=.462+.014*np.sin(an*9)+.010*np.sin(an*23+1)
        a*=smooth(edge+.004,edge-.004,r);a*=(yy*iw/ih<.685);a*=~((xx<.155)&(yy*iw/ih>.47));a*=~((xx>.80)&(yy*iw/ih>.375))
        rgb=im
    else:
        a=key(im,paper);rgb=im
        if cut:
            m=Image.new('L',(iw,ih),255);d=ImageDraw.Draw(m)
            for poly in cut:d.polygon([(x*iw,y*ih) for x,y in poly],fill=0)
            a=a*(np.asarray(m)/255.)
    s=np.s_[int(y0*ih):int(y1*ih),int(x0*iw):int(x1*iw)];rgb,a=rgb[s],a[s]
    a0=a
    if name in('crypto','java','ludw'):a=close(a,8 if name=='crypto' else 4)
    a=body(a,lambda x,y:(abs(x-.5)<.3)&(abs(y-.5)<.28))
    if name=='costaria':
        # 사진 위쪽에서 잘린 잎끝을 둥글게 다듬는다.
        vv,uu=np.mgrid[0:a.shape[0],0:a.shape[1]].astype(np.float32);vv/=a.shape[0];uu=abs(uu/a.shape[1]*2-1);a=a*smooth(1,.96,uu/np.maximum((1-np.clip((.42-vv)/.42,0,1)**2)**.5*(1+.03*np.sin(vv*70)),1e-3))
    # 가장자리가 칸에 닿으면 이웃 칸이 비치므로 여백을 둔다.
    a=a.copy();a[:2]=a[-1:]=0;a[:,:2]=a[:,-2:]=0
    a0=np.minimum(a0,a);c=dilate(ramp(rgb,a0,tone,keep),a0);pm=np.dstack([c*a[...,None],a])
    im=[Image.fromarray(pm[...,i]).resize((w-8,h-8),Image.LANCZOS) for i in range(4)];pm=np.dstack([np.asarray(i) for i in im])
    o=np.zeros((h,w,4),np.float32);o[4:-4,4:-4]=np.clip(pm,0,1);a=o[...,3];c=o[...,:3]/np.maximum(a,1e-3)[...,None]
    return name,np.dstack([dilate(np.clip(c,0,1),a),a])
def leaf(name,asset,size):
    # 잎까지 입체로 만들어진 모형의 색 그림은 그대로 줄여 담는다.
    f=glob.glob(f'{raw}/ph/{asset}/textures/*diff*')[0];d=np.asarray(Image.open(f).convert('RGB').resize((size,size),Image.LANCZOS)).astype(np.float32)/255
    g=glob.glob(f'{raw}/ph/{asset}/textures/*alpha*');a=np.asarray(Image.open(g[0]).convert('L').resize((size,size),Image.LANCZOS)).astype(np.float32)/255 if g else np.ones((size,size),np.float32)
    return name,np.dstack([dilate(d,a) if g else d,a])
with ThreadPoolExecutor(10) as ex:
    jobs=[ex.submit(strip,s) for s in strips]+[ex.submit(box,b) for b in boxes]+[ex.submit(leaf,*l) for l in [('anthurium','anthurium_botany_01',512),('calathea','calathea_orbifolia_01',384),('fern','fern_02',512),('moss','moss_01',256)]]
    tiles=[j.result() for j in jobs]
# 키가 큰 것부터 선반에 꽂듯 채운다.
sheet=np.zeros((H,W,4),np.float32);cells={};free=[(0,0,W,H)]
for name,t in sorted(tiles,key=lambda n:(-n[1].shape[0],-n[1].shape[1])):
    h,w=t.shape[:2];fit=[r for r in free if r[2]>=w and r[3]>=h]
    if not fit:raise SystemExit('무늬판에 자리가 없습니다: '+name)
    x,y,rw,rh=min(fit,key=lambda r:(r[3]-h,r[2]-w,r[0]));free.remove((x,y,rw,rh))
    # 남는 자리를 되도록 큰 한 덩어리로 남긴다.
    wide=(rw-w)*rh<rw*(rh-h)
    free+=[r for r in ([(x+w,y,rw-w,h),(x,y+h,rw,rh-h)] if wide else [(x+w,y,rw-w,rh),(x,y+h,w,rh-h)]) if r[2]>31 and r[3]>31]
    sheet[y:y+h,x:x+w]=t;cells[name]=[x,y,w,h]
im=Image.fromarray((np.clip(sheet,0,1)*255+.5).astype(np.uint8),'RGBA')
os.makedirs(out,exist_ok=True);im.save(f'{out}/plants.webp',quality=80,alpha_quality=80,method=4,exact=True)
json.dump(cells,open(f'{out}/cells.json','w'))
bg=Image.new('RGBA',im.size,(40,110,125,255));bg.alpha_composite(im);bg.convert('RGB').resize((2048,H//2),Image.LANCZOS).save(f'{out}/plants-check.jpg',quality=90)
print(json.dumps(cells),os.path.getsize(f'{out}/plants.webp')//1024,'KB','남은 칸',sorted(free,key=lambda r:-r[2]*r[3])[:4])
