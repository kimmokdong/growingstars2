"""구운 조각과 촬영 질감을 게임에 싣는 파일로 합친다.

python tools/aquarium/pack.py <원본 폴더> <작업 폴더> <출력 폴더>
"""
import sys,os,json,glob
import numpy as np
from PIL import Image,ImageFilter
from concurrent.futures import ThreadPoolExecutor
raw,work,out=sys.argv[1:4]
W,H=3072,2048
cells=json.load(open(f'{out}/cells.json'));PW,PH=4096,2304
parts={os.path.basename(f)[:-4]:np.load(f) for f in sorted(glob.glob(f'{work}/*.npz')) if not f.endswith('-map.npz')}
meta={k:json.loads(str(v['meta'])) for k,v in parts.items()}
maps={k:np.load(f'{work}/{k}-map.npz') for k in parts if 'cell' in meta[k]}
free=[(0,0,W,H)];spot={};colour=np.zeros((H,W,3),np.uint8);normal=np.zeros((H,W,3),np.uint8);normal[...]=(128,128,255)
for k in sorted(maps,key=lambda k:-maps[k]['c'].shape[0]):
    s=maps[k]['c'].shape[0];fit=[r for r in free if r[2]>=s and r[3]>=s]
    if not fit:raise SystemExit('무늬판에 자리가 없습니다: '+k)
    x,y,rw,rh=min(fit,key=lambda r:(min(r[2]-s,r[3]-s),r[1],r[0]));free.remove((x,y,rw,rh))
    free+=[r for r in ([(x+s,y,rw-s,s),(x,y+s,rw,rh-s)] if rw-s<rh-s else [(x+s,y,rw-s,rh),(x,y+s,s,rh-s)]) if r[2]>63 and r[3]>63]
    c=maps[k]['c'].astype(np.float32)/255;l=c.mean(2);ok=l>.02
    # 표본은 탈색된 뼈대라 밝기만 고르게 맞추고 실제 색은 게임에서 칠한다.
    m=l[ok].mean();keep=k.rstrip('~') in('linckia','goniaster','clam','cone','lambis')
    g=np.clip((c if keep else (c*.35+l[...,None]*.65))/m*(m if keep else .52),0,1);g[~ok]=(m if keep else .52)
    colour[y:y+s,x:x+s]=g*255;n=maps[k]['n'].copy()
    # 펼친 조각 사이의 빈칸이 검게 남으면 멀리서 볼 때 섞여 들어 산호가 까맣게 보인다.
    hole=(n[...,0]<6)&(n[...,1]<6);n[hole]=(128,128,int(n[~hole][:,2].mean()));normal[y:y+s,x:x+s]=n;spot[k]=(x,y,s)
Image.fromarray(colour).save(f'{out}/coral.webp',quality=80,method=5);Image.fromarray(normal).save(f'{out}/coral-n.jpg',quality=75,subsampling=0,optimize=True)
Image.fromarray(colour).resize((1536,1024)).save(f'{out}/coral-check.jpg',quality=88)
rows=[];blob=b''
def add(data):
    global blob
    at=len(blob);blob+=data.tobytes();blob+=b'\0'*(-len(blob)%4);return at
total=0
for k,v in parts.items():
    P,N,U,A=[v[q].astype(np.float64) for q in 'PNUA']
    if k in spot:x,y,s=spot[k];U=np.c_[(x+np.clip(U[:,0],0,1)*s)/W,1-(y+(1-np.clip(U[:,1],0,1))*s)/H]
    elif 'leaf' in meta[k]:x,y,w,h=cells[meta[k]['leaf']];U=np.c_[(x+np.clip(U[:,0],.002,.998)*w)/PW,1-(y+(1-np.clip(U[:,1],.002,.998))*h)/PH]
    N/=np.maximum(np.linalg.norm(N,axis=1),1e-6)[:,None];lo,hi=P.min(0),P.max(0);mid=(lo+hi)/2;sc=(hi-lo).max()/2
    rec=np.zeros(len(P),dtype=[('p','<i2',4),('n','i1',4),('u','<u2',2)])
    rec['p'][:,:3]=np.round((P-mid)/sc*32767);rec['p'][:,3]=np.round(np.clip(A,0,1)*32767);rec['n'][:,:3]=np.round(N*127);rec['u']=np.round(np.clip(U,0,1)*65535)
    u,ix=np.unique(rec,return_inverse=True);ix=ix.ravel();order=np.full(len(u),-1);seq=[]
    for i in ix:
        if order[i]<0:order[i]=len(seq);seq.append(i)
    u=u[seq];ix=order[ix].astype(np.uint16);assert len(u)<65536
    rows.append(dict(n=k,v=len(u),i=len(ix),p=add(u['p']),q=add(u['n']),u=add(u['u']),x=add(ix),s=round(float(sc),6),o=[round(float(c),6) for c in mid],size=[round(float(c),4) for c in hi-lo]));total+=len(ix)//3
head=json.dumps(dict(parts=rows,cells=cells,sheet=[PW,PH]),separators=(',',':')).encode();head+=b' '*(-len(head)%4)
open(f'{out}/kit.bin','wb').write(len(head).to_bytes(4,'little')+head+blob)
def tile(name,src,q=78,size=1024,flat=False):
    d=f'{raw}/tex/{src}';im=Image.open(d+'/Diffuse.jpg').convert('RGB').resize((size,size),Image.LANCZOS);im.save(f'{out}/{name}.webp',quality=q,method=5)
    n=np.asarray(Image.open(d+'/nor_gl.jpg').convert('RGB').resize((size,size),Image.LANCZOS));a=np.asarray(Image.open(d+'/arm.jpg').convert('RGB').resize((size,size),Image.LANCZOS))
    if flat:os.remove(f'{out}/{name}.webp')
    Image.fromarray(np.dstack([n[...,:2],a[...,0]])).save(f'{out}/{name}-n.jpg',quality=80,subsampling=0,optimize=True)
def caustic(n=512,photons=2600):
    # 잔물결을 지난 햇빛이 바닥에 모이는 모습을 빛줄기 수백만 개로 계산한다. 사방이 이어진다.
    rng=np.random.default_rng(5);g=np.arange(photons)/photons;x,y=np.meshgrid(g,g);dx=np.zeros_like(x);dy=np.zeros_like(x)
    for _ in range(46):
        k=rng.integers(-9,10,2);m=np.hypot(*k)
        if m<1.5:continue
        a=.0033*rng.uniform(.5,1.2)/m**.9;p=2*np.pi*(k[0]*x+k[1]*y)+rng.uniform(0,6.28);c=np.cos(p)*a;dx+=k[0]*c;dy+=k[1]*c
    o=[]
    for z in (.92,1.0):
        i=((x+dx*z)%1*n).astype(int)%n;j=((y+dy*z)%1*n).astype(int)%n;o.append(np.bincount((j*n+i).ravel(),minlength=n*n).reshape(n,n)/(photons/n)**2)
    f=[np.clip((v/9.)**.62,0,1) for v in o];b=np.asarray(Image.fromarray((np.tile(f[1],(3,3))*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(7)))[n:2*n,n:2*n]
    Image.fromarray(np.dstack([(f[0]*255).astype(np.uint8),(f[1]*255).astype(np.uint8),b])).save(f'{out}/caustic.webp',quality=84,method=5)
with ThreadPoolExecutor(8) as ex:
    for j in [ex.submit(caustic)]+[ex.submit(tile,*t) for t in [('sand','coast_sand_01'),('ripple','aerial_beach_01',70,512,True),('pebble','ganges_river_pebbles'),('rubble','coral_ground_02',74),('rock','rock_boulder_dry'),('crust','coral_fort_wall_01'),('wood','metasequoia_bark')]]:j.result()
print(total,'삼각형',len(parts),'종');print(', '.join(f'{f} {os.path.getsize(out+"/"+f)//1024}KB' for f in sorted(os.listdir(out))))
