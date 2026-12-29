# 사진 속 잎·꽃잎을 오려 밑이 아래, 끝이 위로 오는 조각으로 편다.
# python -I leafcut.py <사진 폴더> <출력 폴더> [이름...]
import sys,os,json
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
src,out=sys.argv[1],sys.argv[2]
def blur(a,r):
    # 상자 흐림 세 번 = 가우스 근사
    r=max(1,int(r))
    for _ in range(3):
        for ax in (0,1):
            p=np.pad(a,[(r+1,r) if i==ax else (0,0) for i in range(a.ndim)],'edge').cumsum(ax,dtype=np.float64)
            n=a.shape[ax];a=((np.take(p,range(2*r+1,2*r+1+n),ax)-np.take(p,range(0,n),ax))/(2*r+1)).astype(np.float32)
    return a
def biggest(m,seed):
    im=Image.fromarray((m*255).astype(np.uint8)).copy();x,y=seed
    if im.getpixel((x,y))==0:
        ys,xs=np.nonzero(m);k=np.argmin((xs-x)**2+(ys-y)**2);x,y=int(xs[k]),int(ys[k])
    ImageDraw.floodfill(im,(x,y),128);r=np.array(im)==128
    h=Image.fromarray((r*255).astype(np.uint8));h2=Image.new('L',(h.width+2,h.height+2));h2.paste(h,(1,1));ImageDraw.floodfill(h2,(0,0),200);return np.array(h2)[1:-1,1:-1]!=200
# 이름: 사진, 밑(%), 끝(%), 다각형(%), 색 가르기 방식, 출력 폭, 높이, 음영 걷기
L=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'leaves.json'),encoding='utf8'))
for name in (sys.argv[3:] or L):
    s=L[name];im=Image.open(os.path.join(src,s['src']+('' if '.' in s['src'] else '.jpg')))
    # 확대 화면에서 읽은 좌표는 사진 전체의 백분율로 바꾼다.
    if 'box' in s:
        (bx0,by0,bx1,by1),(pw,ph)=s['box'],s['px'];cv=lambda q:[bx0+q[0]/pw*(bx1-bx0),by0+q[1]/ph*(by1-by0)]
        s=dict(s,**{k:([cv(q) for q in s[k]] if k in('poly','spine') else [[cv(q) for q in h] for h in s[k]] if k=='heal' else cv(s[k])) for k in('poly','spine','heal','base','tip','mid') if k in s})
    if 'spine' in s: s=dict(s,base=s['spine'][0],tip=s['spine'][-1])
    if s.get('mode')=='strip':
        (ax,ay),(bx,by)=s['base'],s['tip'];s=dict(s,poly=[[min(p[0] for p in s['spine'])-s['pad'],min(p[1] for p in s['spine'])-s['pad']],[max(p[0] for p in s['spine'])+s['pad'],min(p[1] for p in s['spine'])-s['pad']],[max(p[0] for p in s['spine'])+s['pad'],max(p[1] for p in s['spine'])+s['pad']],[min(p[0] for p in s['spine'])-s['pad'],max(p[1] for p in s['spine'])+s['pad']]])
    # 필요한 자리만 잘라 작업 크기로 줄인다.
    W0,H0=im.size;q=np.array(s['poly']+[s['base'],s['tip']],float)*[W0/100,H0/100];pad=np.ptp(q,axis=0).max()*.09
    x0,y0=np.maximum(q.min(0)-pad,0).astype(int);x1,y1=np.minimum(q.max(0)+pad,[W0,H0]).astype(int);sc=min(1,max(s['size'])*1.45/max(x1-x0,y1-y0))
    im=im.crop((x0,y0,x1,y1)).resize((round((x1-x0)*sc),round((y1-y0)*sc)),Image.LANCZOS);alpha=np.array(im.getchannel('A'),np.float32)/255 if im.mode=='RGBA' else None
    rgb=np.array(im.convert('RGB'),np.float32)/255;H,W=rgb.shape[:2]
    P=lambda q:np.array([(q[0]*W0/100-x0)*sc,(q[1]*H0/100-y0)*sc])
    poly=[tuple(P(q)) for q in s['poly']];msk=Image.new('L',(W,H));ImageDraw.Draw(msk).polygon(poly,fill=255);inn=np.array(msk)>0
    mode=s.get('mode','poly')
    if alpha is not None:
        m=inn&(alpha>alpha.max()*.4)
        if s.get('halo'):
            mn,mx=rgb.min(2),rgb.max(2);m&=~((mn>.42)&(mx-mn<.30*mx));m=blur(m.astype(np.float32),2)>.62
            m=biggest(m,tuple(int(v) for v in (P(s['base'])*.5+P(s['tip'])*.5)))
    elif mode in('poly','strip'): m=inn
    else:
        # 안쪽 색과 바깥 색의 군집을 비교해 경계를 다시 찾는다.
        g=int(max(np.ptp([p[0] for p in poly]),np.ptp([p[1] for p in poly]))*s.get('band',.05));core=np.array(msk.resize((W//4,H//4)).filter(ImageFilter.MinFilter(2*max(1,g//4)+1)).resize((W,H)))>127
        wide=np.array(msk.resize((W//4,H//4)).filter(ImageFilter.MaxFilter(2*max(1,g//4)+1)).resize((W,H)))>127
        f=blur(rgb,1);lum=f.mean(2,keepdims=True);F=np.concatenate([f/(lum+.08)*.55,lum*s.get('lum',1.0)],2)
        rnd=np.random.default_rng(3)
        def km(M,k):
            X=F[M];X=X[rnd.choice(len(X),min(6000,len(X)),False)];C=X[rnd.choice(len(X),k,False)]
            for _ in range(14):
                d=((X[:,None]-C[None])**2).sum(2).argmin(1);C=np.array([X[d==i].mean(0) if (d==i).any() else C[i] for i in range(k)])
            return C
        A,B=km(core,s.get('kin',5)),km(wide&~inn,s.get('kout',8));X=F.reshape(-1,4)
        near=lambda C:np.min([((X-c)**2).sum(1) for c in C],0).reshape(H,W)
        df=np.sqrt(near(B))-np.sqrt(near(A));df=blur(df.astype(np.float32),2);m=(df>s.get('bias',0))&inn|core
        m=biggest(m,tuple(int(v) for v in (P(s['base'])*.35+P(s['tip'])*.65)))
    m=blur(m.astype(np.float32),1.2)
    for h in s.get('heal',[]):
        hm=Image.new('L',(W,H));ImageDraw.Draw(hm).polygon([tuple(P(q)) for q in h],fill=255);hm=blur((np.array(hm.filter(ImageFilter.MaxFilter(5)))>0).astype(np.float32),1);ok=((hm<.01)&(m>.6)).astype(np.float32);r=max(6,int(np.ptp([P(q) for q in h],axis=0).max()*.22))
        f=blur(rgb*ok[...,None],r)/(blur(ok,r)+1e-3)[...,None];g=np.random.default_rng(1).normal(0,.018,(H,W,1));hh=np.clip(hm*2,0,1)[...,None];rgb=np.clip(rgb*(1-hh)+(f+g)*hh,0,1).astype(np.float32);m=np.maximum(m,hm*(blur(m,r)>.5))
    b,t=P(s['base']),P(s['tip']);ax=t-b;ln=np.hypot(*ax);u=ax/ln;v=np.array([-u[1],u[0]])*(-1 if s.get('mirror') else 1)
    pts=np.array(poly)-b;U=pts@u;V=pts@v;lo,hi=min(0,U.min())/ln-.015,max(1,U.max()/ln)+.015;hw=max(abs(V).max()/ln+.012,.05)
    w,h=s['size'];yy,xx=np.mgrid[0:h,0:w];a=(hi-(yy+.5)/h*(hi-lo))*ln;c=((xx+.5)/w*2-1)*hw*ln
    X=b[0]+u[0]*a+v[0]*c;Y=b[1]+u[1]*a+v[1]*c
    if 'spine' in s:
        # 굽은 중심선을 따라가며 읽어 곧게 편다.
        q=np.array([P(p) for p in s['spine']]);tk=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];tk/=tk[-1];n=len(q);ts=np.linspace(0,1,400)
        fine=np.array([np.interp(ts,tk,q[:,i]) for i in(0,1)]).T
        for _ in range(60): fine[1:-1]=(fine[:-2]+fine[2:])/2*.5+fine[1:-1]*.5
        sl=np.r_[0,np.cumsum(np.hypot(*np.diff(fine,axis=0).T))];ln=sl[-1];tg=np.gradient(fine,axis=0);tg/=np.linalg.norm(tg,axis=1,keepdims=True)
        hw=s['half'];lo,hi=s.get('range',[-.02,1.02]) if mode!='strip' else [0,1];a=(hi-(np.arange(h)+.5)/h*(hi-lo))*ln
        cx=np.interp(a,sl,fine[:,0])+np.where(a<0,a,np.where(a>ln,a-ln,0))*np.where(a<0,tg[0,0],tg[-1,0]);cy=np.interp(a,sl,fine[:,1])+np.where(a<0,a,np.where(a>ln,a-ln,0))*np.where(a<0,tg[0,1],tg[-1,1])
        tx=np.interp(a,sl,tg[:,0]);ty=np.interp(a,sl,tg[:,1]);c=((np.arange(w)+.5)/w*2-1)*hw*ln
        X=cx[:,None]-ty[:,None]*c;Y=cy[:,None]+tx[:,None]*c
    k=max(1,ln*(hi-lo)/h/1.3);R=blur(rgb,k/2) if k>1.8 else rgb;Mk=blur(m,k/2) if k>1.8 else m
    def samp(I):
        x=np.clip(X-.5,0,W-1.001);y=np.clip(Y-.5,0,H-1.001);x0=x.astype(int);y0=y.astype(int);fx=x-x0;fy=y-y0
        if I.ndim==3: fx=fx[...,None];fy=fy[...,None]
        return (I[y0,x0]*(1-fx)+I[y0,x0+1]*fx)*(1-fy)+(I[y0+1,x0]*(1-fx)+I[y0+1,x0+1]*fx)*fy
    C=samp(R);M=samp(Mk);M[(X<0)|(Y<0)|(X>=W)|(Y>=H)]=0
    # 한쪽만 밝은 햇빛을 걷어 고른 색으로 만든다.
    e=s.get('flat',.65);r=max(6,min(w,h)//s.get('soft',7));mk=np.clip(M,0,1)
    lm=C@np.array([.3,.59,.11]);base=blur(lm*mk,r)/(blur(mk,r)+1e-3);mean=(lm*mk).sum()/mk.sum();gain=(mean/np.maximum(base,.04))**e;C=np.clip(C*gain[...,None],0,1)
    # 가장자리 바깥으로 잎 색을 번지게 해 밉맵 테두리를 막는다.
    solid=(mk>.85).astype(np.float32);fill=C*solid[...,None];wt=solid.copy()
    for rr in (2,5,12,30,70):
        f2=blur(fill,rr);w2=blur(wt,rr);z=(wt<.01)[...,None]&(w2>1e-4)[...,None];fill=np.where(z,f2/np.maximum(w2,1e-5)[...,None],fill);wt=np.maximum(wt,(w2>1e-4).astype(np.float32))
    C=np.where((mk>.85)[...,None],C,fill)
    if 'sat' in s: g=C@np.array([.3,.59,.11]);C=np.clip(g[...,None]+(C-g[...,None])*s['sat'],0,1)
    if 'tint' in s: C=np.clip(C*np.array(s['tint']),0,1)
    if 'gamma' in s: C=C**s['gamma']
    ed=np.clip((mk-.5)*3+.5,0,1)
    if mode=='strip':
        # 위아래가 이어지도록 끝을 겹쳐 섞는다.
        n=h//5;f=np.linspace(0,1,n)[:,None,None];C2=C[:h-n].copy();C2[:n]=C[h-n:]*(1-f)+C[:n]*f;C=np.array(Image.fromarray((np.clip(C2,0,1)*255).astype(np.uint8)).resize((w,h),Image.LANCZOS),np.float32)/255;ed=np.ones((h,w))
    info={}
    if 'mid' in s: d0=P(s['mid'])-b;info=dict(cu=float((d0@v)/ln/hw*.5+.5),cv=float((d0@u/ln-lo)/(hi-lo)))
    if s.get('solid'):
        pr=[]
        for i in range(25):
            r0=ed[min(h-1,int((1-i/24)*(h-1)))]>.5;x=np.nonzero(r0)[0];pr.append([round(float(x[0]/w),4),round(float((x[-1]+1)/w),4)] if len(x) else [.5,.5])
        info['prof']=pr
    Image.fromarray((np.dstack([C,ed])*255+.5).astype(np.uint8),'RGBA').save(f'{out}/{name}.png')
    # 밝기의 잔무늬를 높이로 보아 잎맥의 굴곡을 만든다.
    lm=C@np.array([.3,.59,.11]);hgt=(blur(lm,1)-blur(lm,max(5,w//14)))*s.get('relief',1.0)*(-1 if s.get('sunk') else 1);gy,gx=np.gradient(hgt);q=w/26
    n=np.dstack([-gx*q*8,gy*q*8,np.ones_like(gx)]);n/=np.linalg.norm(n,axis=2,keepdims=True);Image.fromarray(((n*.5+.5)*255).astype(np.uint8)).save(f'{out}/{name}_n.png')
    json.dump(dict(aspect=2*hw/(hi-lo),low=lo/(hi-lo),span=hi-lo,**info),open(f'{out}/{name}.json','w'));print(name,'폭비',round(2*hw,3),'덮음',round(float(ed.mean()),2))
