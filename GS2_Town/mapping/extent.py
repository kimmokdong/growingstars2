"""전체 지형의 배치와 도로 단절을 확인하는 개발용 평면도."""
from world import OUT,BASE,TEST,read,save,R
from PIL import Image, ImageDraw
from plan import font
import math


def view(cx=0,cz=0,length=1900,size=1920,annotate=True):
    core=read(OUT/'town.json')
    features=core['features']+read(OUT/'outer.json')['features']
    im=Image.new('RGB',(size,size),'#e8ecdf')
    d=ImageDraw.Draw(im)
    k=size/length
    def screen(x,z):return round((x-cx)*k+size/2),round((z-cz)*k+size/2)
    def label(p,name,c='#213944',sz=16):
        d.text(screen(*p),name,fill=c,font=font(sz,True),anchor='mm',stroke_width=2,stroke_fill='#fffff3')
    def line(xy,col,w):
        d.line([screen(*p) for p in xy],fill=col,width=max(1,round(w*k)),joint='curve')
    def disk(x,z,r,c,stroke=None):
        a,b=screen(x,z);v=max(2,round(r*k))
        d.ellipse([a-v,b-v,a+v,b+v],fill=c,outline=stroke,width=2)
    for layer in ('parcel','green','park','campus','pitch','parking','playground','road','rail','water','path','building','node'):
        for f in features:
            if f['layer']!=layer:continue
            pts=[screen(*p) for p in f['xy']]
            if layer=='road':
                if f.get('tunnel'):
                    line(f['xy'],'#d0d0be',f['width']*.72)
                    continue
                line(f['xy'],'#f3f1f0',f['width']+1)
                line(f['xy'],'#7f8f9c' if f['kind']!='trunk' else '#4a526a',f['width'])
            elif layer=='node':
                if f['kind']=='turning_circle':disk(*f['xy'][0],8,'#7f8f9c')
                if f['kind']=='crossing':disk(*f['xy'][0],1.6,'#ffad5e')
            elif layer=='path':
                line(f['xy'],'#fffcef',f['width']+1)
                line(f['xy'],'#be614d' if f.get('bridge') else '#ffae29' if f.get('crossing') else '#0d916c',f['width'])
            elif layer=='rail':line(f['xy'],'#803c67',f['width'])
            elif layer=='water':line(f['xy'],'#50b2d4',f['width'])
            elif f['closed']:
                col={'parcel':'#dedfd1','green':'#a5c989','campus':'#fbdea4','playground':'#f19e65',
                     'park':'#abd299','pitch':'#f1c467','parking':'#b3afb8','building':'#a4bed0'}[layer]
                if f['kind']=='construction':col='#cbb399'
                d.polygon(pts,col,outline='#728999' if layer=='building' else '#92af9e')
                for hole in f.get('holes',[]):d.polygon([screen(*p) for p in hole],'#fbdea4')
                if layer=='building' and f['kind']=='library':d.polygon(pts,'#9367bd')
    for l in core['trails']:line(l['xy'],'#76568e',l['width'])
    for p in core['pads']:d.polygon([screen(*q) for q in p['xy']],'#f5b269')
    if (OUT/'links.json').exists():
        for l in read(OUT/'links.json')['trails']:line(l['xy'],'#863280',l['width'])
    disk(0,0,R,None,'#285267')
    disk(0,0,300,None,'#489681')
    if annotate:
        grid=100 if length>600 else 25
        for i in range(-950,951,grid) if grid==25 else range(-900,901,grid):
            line([(i,-950),(i,950)],'#bbcbbf',1/k)
            line([(-950,i),(950,i)],'#bbcbbf',1/k)
            label((i,cz-length*.47),str(i),sz=13)
            label((cx-length*.47,i),str(i),sz=13)
        for f in features:
            if f['layer']=='park' or f['kind'] in ('library','train_station') or f['layer']=='campus':
                x,z,a,b=f['bounds']
                label(((x+a)/2,(z+b)/2),f.get('name') or ('야당역' if f['kind']=='train_station' else f['kind']))
    if size>=600:
        caption='© OpenStreetMap contributors · ODbL  |  게임용 도면 · 보라색은 가상 연결로'
        f=font(max(13,round(size/102)),True)
        extent=d.textlength(caption,font=f)
        d.rounded_rectangle((size-extent-36,size-48,size-10,size-10),8,fill='#ffffef')
        d.text((size-22,size-29),caption,fill='#294742',font=f,anchor='rm')
    return im


if __name__=='__main__':
    view().save(TEST/'grid900.png')
