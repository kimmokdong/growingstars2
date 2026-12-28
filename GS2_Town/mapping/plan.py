"""원본 외곽과 게임용 좌표의 차이를 보는 검수도. Pillow 외에 지도 API는 사용하지 않는다."""
from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont


@lru_cache(maxsize=50)
def font(size, bold=False):
    variants = ['C:/Windows/Fonts/malgunbd.ttf' if bold else 'C:/Windows/Fonts/malgun.ttf',
                '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
                '/System/Library/Fonts/AppleSDGothicNeo.ttc']
    return ImageFont.truetype(next(v for v in variants if Path(v).exists()),size)


def draw(test, items, runtime, pads, trails, anchors, sources):
    base = '#f7f6f0'
    ink = '#21394b'
    weak = '#627886'
    violet = '#8b4385'
    original = '#c84244'
    green = '#007859'
    data = {i['id']:i for i in items}

    def panel(w,h,cx,cz,s,detail=False):
        image = Image.new('RGB',(w,h),'#e9ede1')
        d = ImageDraw.Draw(image)
        def px(p):
            return round((p[0]-cx)*s+w/2),round((p[1]-cz)*s+h/2)
        def line(pts,col,width):
            d.line([px(p) for p in pts],fill=col,width=max(1,int(round(width))),joint='curve')
        def circ(p,r,fill,outline=None,width=1):
            x,y=px(p)
            d.ellipse((x-r,y-r,x+r,y+r),fill,outline,width)
        def text(p,title,size=18,color=ink):
            d.text(px(p),title,fill=color,font=font(size,True),anchor='mm',stroke_width=2,stroke_fill=base)
        for layer in ('parcel','green','campus','pitch','playground','road','path','node','building'):
            for obj in runtime:
                if obj['layer'] != layer:
                    continue
                xy=obj['xy']
                pts=[px(p) for p in xy]
                if layer in ('parcel','green','campus','pitch','playground'):
                    if obj['closed']:
                        col={'parcel':'#dce8d3','green':'#aecf97','campus':'#fff8d7',
                             'pitch':'#f2d697','playground':'#f7b687'}[layer]
                        if obj['kind']=='construction':
                            col='#ddcaba'
                        d.polygon(pts,col,outline='#8cac93',width=2)
                elif layer in ('road','path'):
                    if layer=='road':
                        line(xy,'#fffdfa',s*obj['width']+4)
                        line(xy,'#afb9bd',s*obj['width'])
                    else:
                        line(xy,'#ffffff',s*obj['width']+3)
                        line(xy,green if obj['kind']=='footway' else '#4993a5',s*obj['width'])
                elif layer=='node':
                    if obj['kind']=='turning_circle':
                        circ(xy[0],int(s*8),'#afb9bd')
                    else:
                        circ(xy[0],6,'#175195','#fff',2)
                elif layer=='building':
                    fill='#adc8df' if obj['kind']=='apartments' else '#d2c8d7'
                    if obj['kind']=='school':
                        fill='#acb9d4'
                    # 딱 겹치는 두 선을 읽을 수 있도록 같은 중심선에 선 굵기만 다르게 표시한다.
                    d.polygon(pts,fill)
                    line(data[obj['id']]['raw'],original,5 if detail else 3)
                    line(xy+[xy[0]],ink,2 if detail else 1)
        for link in trails:
            line(link['xy'],base,s*link['width']+3)
            line(link['xy'],violet,s*link['width'])
        for pad in pads:
            d.polygon([px(p) for p in pad['xy']],'#ffbd54','#864919',2)
        for obj in runtime:
            if obj['layer']=='building' and obj['number']:
                a,b,c,e=obj['bounds']
                text(((a+c)/2,(b+e)/2),obj['number']+'동' if detail else obj['number'],14 if detail else 12)
        if not detail:
            circ([0,0],round(300*s),None,'#395577',3)
            for pid in ('S','W','M','N','D1','D2','T','A7'):
                p=anchors[pid]['raw']
                circ(p,5,'#2a517c','#fff',2)
                text((p[0]+3,p[1]-10),{'S':'운정초','W':'와석초','M':'운정중','N':'북쪽 교회',
                     'D1':'696','D2':'700','T':'정류장 기준점','A7':'7단지'}[pid],16)
            text((21,104),'동서대로')
            text((50,-180),'와석순환로')
            text((77,-74),'한빛로')
            text((-199,68),'보행 녹지')
        else:
            text((-23,-16),'운정초등학교',15)
            text((28,31),'운동장',16)
            text((52,-2),'교문',14)
            for p,label in [((60.7,27),'생활'),((33,69.5),'모험'),((-8,69.5),'전투')]:
                circ(p,round(s*5),'#8cdab2','#217251',2)
                text(p,label,13)
        for pad in pads:
            p=pad['raw']
            q=(pad['x'],pad['z'])
            line([p,q],original,3)
            circ(p,6,'#fff',original,3)
            if not detail:
                x,z={'P0':(15,20),'P1':(-108,-26),'P2':(-76,-74),'P3':(-141,15),'P4':(-137,-93)}[pad['id']]
                text((x,z),pad['id'],18,'#70340d')
            else:
                text(q,pad['id'],17,'#70340d')
        d.rounded_rectangle((14,h-52,179,h-10),radius=10,fill=base)
        dist=25 if detail else 50
        d.line([(26,h-29),(26+int(dist*s),h-29)],fill=ink,width=4)
        d.text((36+int(dist*s),h-30),str(dist)+' m',font=font(14,True),anchor='lm',fill=ink)
        if not detail:
            d.text((w-36,30),'N',font=font(17,True),anchor='mm',fill=ink)
            d.polygon([(w-36,45),(w-47,77),(w-36,69),(w-25,77)],ink)
        return image

    whole=panel(1110,1110,0,0,1.75)
    detail=panel(940,750,-48,-10,3.57,True)
    result=Image.new('RGB',(2160,1340),base)
    d=ImageDraw.Draw(result)
    def caption(x,y,t,size=20,strong=False,col=ink):
        d.text((x,y),t,fill=col,font=font(size,strong),anchor='lt')
    caption(44,30,'운정초에서 한빛마을까지',40,True)
    caption(44,91,'반경 300 m  /  북쪽이 위  /  미터 단위 실제 배율',21,True,weak)
    caption(1180,35,'운동장과 서쪽 놀이터',30,True)
    caption(1180,84,'등록점과 게임용 놀이 공간을 대조했습니다.',20,False,weak)
    result.paste(whole,(42,140))
    result.paste(detail,(1180,140))
    legend=[('원본 건물선',original),('게임 건물선',ink),('지도 보행로',green),('가상 연결로',violet),('게임 놀이터','#ed9a39')]
    for j,(title,c) in enumerate(legend):
        x=1184+j*187
        d.rounded_rectangle((x,924,x+21,945),radius=4,fill=c)
        caption(x+31,924,title,19,True)
    caption(1184,978,'빨간 빈 원은 등록점이며 선은 위치 조정량입니다. 이동 경로가 아닙니다.',19,True)
    caption(1184,1017,'시설 번호',17,True,weak)
    caption(1530,1017,'등록 면적',17,True,weak)
    caption(1700,1017,'중심 보정',17,True,weak)
    caption(1860,1017,'보정한 주된 이유',17,True,weak)
    for j,pad in enumerate(pads):
        y=1058+j*39
        caption(1184,y,pad['id']+'   '+pad['name'],18,True)
        caption(1530,y,str(pad['area'])+' ㎡',17)
        caption(1700,y,format(pad['move'],'.2f')+' m',17)
        caption(1860,y,['교사동 안 등록점','단지 보행로와 겹침','717동 인접','빈 공간 유지','711동과 겹침'][j],17)
    d.line([(40,1270),(2120,1270)],fill='#c8d2d2',width=2)
    caption(43,1291,'© OpenStreetMap contributors  ·  ODbL  ·  openstreetmap.org/copyright  ·  '+sources['timestamp'][:10],18,False,weak)
    caption(1180,1291,'단지 개방 여부와 세부 기구 위치는 미확인입니다. 실제 길 안내에 사용할 수 없습니다.',18,True)
    result.save(test/'plane.png')
    result.resize((1296,804),Image.Resampling.LANCZOS).save(test/'plane-small.png')
