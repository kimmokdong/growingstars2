"""Blender 백그라운드에서 실행한다. 수정한 .blend를 열어 -- --export를 주면 곡선만 다시 굽는다."""
from pathlib import Path
from math import sin, cos, sqrt, pi
import json
import sys
import bpy
from mathutils.geometry import interpolate_bezier

root = Path(__file__).resolve().parents[1]
folder = root / 'evidence' / 'avatar-studio'
folder.mkdir(parents=True, exist_ok=True)
names = ['바람 숏컷', '포근한 앞머리', '구름 곱슬', '가벼운 단발', '높이 묶은 머리', '긴 생머리',
         '리본 양갈래', '옆가르마 숏컷', '사과 머리', '물결 단발', '양쪽 당고', '쉼표 머리',
         '스포츠 컷', '댄디 투블록', '리젠트 컷', '스파이키 컷']
scale = (.172, .371, .194)


def point(p):
    return (scale[0]*p[0], -scale[2]*p[2], scale[1]*p[1])


def guide(group, path, width, label):
    curve = bpy.data.curves.new(label, 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = width * scale[0]
    curve.bevel_resolution = 2
    curve.use_fill_caps = True
    curve.resolution_u = 4
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(path)-1)
    for pt, p in zip(spline.bezier_points, path):
        pt.co = point(p)
        pt.radius = p[3]
        pt.handle_left_type = pt.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(label, curve)
    group.objects.link(obj)
    obj.location = group['offset']
    curve.materials.append(bpy.data.materials['밤빛'])


def scalp(angle, height, offset, radius, center):
    r = sqrt(max(0, 1-((max(.436, height)-.478)/.534)**2)) + offset
    return (center * max(0, (height-.765)/.247) + .987*r*sin(angle), height, .996*r*cos(angle)-.067, radius)


def ponytail(group):
    # 머리끈을 기준으로 안쪽 세 갈래, 바깥 두 갈래, 가장자리의 가벼운 잔가닥 순서.
    # 폭, 아치 높이, 좌우 벌어짐, 깊이, 끝의 높이와 좌우·앞뒤 위치
    layers = [
        (.184, .165, -.018, -.671, -.851,  .105, -1.085),
        (.148, .116, -.161, -.552, -.773, -.169,  -.886),
        (.153, .131,  .143, -.584, -.764,  .295,  -.883),
        (.131, .145,  .122, -.774, -.745,  .237, -1.103),
        (.119, .161, -.135, -.758, -.814,  .006, -1.156),
        (.064, .094, -.246, -.625, -.658, -.311,  -.75),
        (.078, .111,  .243, -.637, -.637,  .345,  -.867),
        (.066, .189,  .015, -.833, -.646,  .009, -1.152),
        (.055, .143, -.214, -.746, -.746, -.317, -1.003),
    ]
    for j,(width, high, x, z, end, tx, tz) in enumerate(layers):
        guide(group, [(x*.38, -.064, .196, .84),
                      (x*.36, .072, -.115, .791),
                      (x*.86, high, -.318, .906),
                      (x-.004, high-.031, z*.5-.179, .964),
                      (x-.028, high-.156, z+.047, 1),
                      (x-.076, end*.494, z-.012, .818),
                      (.69*x+.31*tx-.072+.053*sin(j*3.1+1), end*.818, .55*z+.45*tz, .421),
                      (tx, end, tz, .004)], width, '묶음')


def cropped(group, i):
    # 앞쪽에 큰 실루엣을 먼저 둔다. 먼 거리에서는 이 곡선들만 남긴다.
    def arc(points, width, name):
        guide(group, [scalp(a,h,d,r,0) for a,h,d,r in points], width, name)

    if i == 12:
        # 짧은 헤어라인과 방향이 엇갈리는 짧은 모끝
        for j in range(-3,4):
            a = .233*j
            h = .716 + .027*sin(4.6*j) - .032*abs(j)/3
            arc([(a+.25,.967,-.088,.03),(a+.174,.88,.019,.91),
                 (a+.097,.796,.02,1),(a,h,-.027,.004)], .146, '짧은 앞머리')
        for j in range(-3,4):
            x=j*.179
            h=1.016-.251*x*x+.017*cos(j*2.28)
            guide(group,[(x+.088,.851,-.404,.025),(x+.057,h-.063,-.153,.94),
                         (x,h-.039,.124,1),(x-.117,h-.016,.32+.085*cos(j*3),.005)],.156,'윗머리')
        for j in range(-4,5):
            a=j*.247
            arc([(a+.36,.965,-.077,.01),(a+.287,.913,.029,.88),
                 (a+.18,.851,.061,1),(a+.028,.797+.032*sin(j*3.89),.066,.005)],.082,'짧은 잔결')
    elif i == 13:
        # 둥근 윗머리를 눈썹 위까지 내리고 관자놀이 아래는 짧게 남긴다.
        for j,h in enumerate([.492,.58,.557,.586,.542,.566,.566,.467]):
            a=(j-3.5)*.239
            arc([(a*.33+.20,.983,-.035,.04),(a*.64+.209,.881,.092,.82),
                 (a*.84+.124,.729,.127,1),(a+.026,h+.081,.096,.71),
                 (a-.049,h,-.029,.003)],.196 if j%2 else .182,'댄디 앞머리')
        for s in (-1,1):
            for j in range(5):
                a=s*(1.02+.449*j)
                y=.468+.092*sin(j*1.13+.15*s)
                arc([(a-.18,.971,-.014,.04),(a-.124,.827,.033,.9),
                     (a,.694,.029,1),(a+.055,y+.094,-.031,.69),
                     (a+.164,y,-.131,.005)], .208, '투블록 경계')
        for j in range(-2,3):
            a=j*.318
            arc([(a*.46+.182,.955,-.065,.036),(a+.158,.838,.21,.871),
                 (a+.067,.681,.215,1),(a-.083,.57+.023*sin(j),.034,.005)],.052,'댄디 잔결')
    elif i == 14:
        # 이마에서 위로 띄운 앞머리를 한쪽 뒤로 넘긴다.
        for j in range(-3,4):
            x=j*.173
            h=1.094-.388*(x+.101)**2
            z=.768-.47*x*x
            guide(group, [(x,.711,z-.146,.046),(x-.041,.819-.17*x*x,z+.008,.921),
                          (x-.104,h-.096,z-.129,1),(x+.077,h-.039,.326,.837),
                          (x+.19,h-.056,.034,.554),(x+.342,h-.127,-.328,.004)],
                  .176,'넘긴 앞머리')
        for s in (-1,1):
            for j in range(4):
                a=s*(.587+.057*j)
                h=.63+.068*j
                arc([(a,h,-.12,.006),(a+s*.315,h+.091,-.041,.79),
                     (a+s*.814,h+.069,-.038,1),(a+s*1.396,h+.011,-.048,.65),
                     (a+s*1.983,h-.123,-.107,.004)],.124,'넘긴 옆머리')
        for j in range(-3,4):
            a=pi+.235*j
            arc([(a-.704,.964,-.039,.01),(a-.391,.884,-.012,.86),
                 (a-.089,.782+.019*j,-.039,1),(a+.202,.639+.051*sin(j*2.83),-.082,.003)],.154,'리젠트 뒷결')
    else:
        # 삐죽한 끝이 일정한 톱니 모양이 되지 않도록 길이와 기울기를 다르게 둔다.
        for x,h,z in [(-.991,.873,.315),(-.72,1.042,.238),(-.406,1.092,.377),
                      (.219,1.125,.189),(.704,1.042,.264),(.958,.909,.181)]:
            guide(group, [(x*.36,.741,.32,.025),(x*.491,.811,.387,.983),
                          (x*.746-.068,h*.901,.381,.938),(x,h,z,.004)],.244,'솟은 머리')
        for s in (-1,1):
            for j in range(4):
                a=s*(1.017+.618*j)
                h=.674+.073*sin(4*j+s)
                arc([(a-.4*s,.91,-.087,.015),(a-.213*s,.819,.022,.98),
                     (a+.025*s,h+.073,.076,.856),(a+.384*s,h,.19,.002)],.203,'뻗친 옆머리')
        for j,h in enumerate([.478,.607,.542,.612,.517]):
            a=(j-2)*.353
            arc([(a*.64+.156,.973,-.046,.03),(a+.127,.855,.093,.79),
                 (a+.08,.744,.138,1),(a-.06,h,.043,.004)],.198,'뾰족한 앞머리')
        for j in range(-2,3):
            a=pi+j*.557
            arc([(a,.721,-.17,.03),(a,.804,.011,.908),
                 (a-.079,.876,.127,.879),(a-.263,.932+.029*sin(j*4),.283,.004)],.201,'뻗친 뒷머리')
        for j in range(-2,3):
            x=j*.263
            guide(group,[(x*.68,.811,.181,.04),(x*.746,.916,.094,.864),
                         (x,.995-.23*x*x,-.141,1),(x+.143,1.053-.27*x*x+.024*sin(7*j),-.441,.008)],
                  .211,'정수리 층')
    # 짧게 친 목덜미 위로 길이가 조금씩 다른 끝을 덮는다.
    if i==12:
        return
    for j in range(-4,5):
        a=pi+j*.296
        h=[.379,.349,.329][i-13]+.065*sin(j*2.54+.71)+.115*(j/4)**2
        d=[-.046,-.084,-.069][i-13]
        arc([(a-.331,.843,-.107,.032),(a-.172,.696+.043*sin(j*4.7),d,.91),
             (a-.05,h+.142,d-.027,.81),(a+.108,h,d-.094,.004)],.148+.037*sin(j*2.61),'목덜미 잔결')


def comb(group, i):
    if i>=12:
        cropped(group,i)
        return
    # 각 헤어별 가르마의 출발점, 이마를 지나가는 방향과 끝점 높이
    center = [.081,.014,.025,.025,-.056,-.078,.025,.138,.014,.025,.025,.138][i]
    part = [.24,.04,-.14,.06,-.12,-.235,.08,.31,.08,.06,-.19,.16][i]
    fringe = [[-.9,-.57,-.25,.28,.64],[-.89,-.61,.52,.83],[-.86,-.52,-.18,.18,.51,.87],
              [-.81,-.53,-.19,.12,.38,.68],[-.88,-.47,-.13,.26,.72],[-.93,-.72,.27,.63,.87],
              [-.81,-.5,-.09,.18,.44,.83],[-.93,-.73,-.52,.57,.81],
              [-.89,-.62,-.34,.34,.74],[-.82,-.51,-.17,.16,.47,.81],[-.79,-.49,.38,.69,.87],
              [-.89,-.63,.09,.55,.83]][i]
    for j, tip in enumerate(fringe):
        s = 1 if tip > part else -1
        y = [.541,.581,.566,.549,.536,.594,.54,.591,.565,.536,.57,.559][i]
        y += .034*sin(j*4.88+i) - .133*max(0, (abs(tip)-.674)*4)
        if abs(tip)<.73:
            y = max(y, .556 if abs(tip)>.18 else .523)
        curl = .128 if i==2 else -.09 if i in (0,7) else .039*sin(i+j)
        if i==11 and j==2:
            curl=-.27
        start = part*.62+tip*.38 if i in (2,3,6,9) else part
        near = (start+tip)*.5 + curl
        if i in (1,5,7,8) and abs(tip)<.67:
            y+=.045
        path = [scalp(start,.973,-.028,.02,center),
                scalp(near*.77+start*.23,.879,.125,.74,center),
                scalp(near*.65+tip*.35,.745,.172,1,center),
                scalp(tip-.053*s+curl*.6,.602+(y-.54)*.79,.118,.59,center),
                scalp(tip,y,.026,.009,center)]
        guide(group,path,.047 if j%2 else .079,'앞머리')
    for s in (-1,1):
        long = i in (3,5,9)
        for j in range(3):
            tip = s*(.932+.219*j)
            y = (.053+.058*j if long else .298+.054*j) + s*.017
            flick = s*(.046 if i in (2,9) else -.027)
            guide(group, [scalp(tip*.58,.938,-.019,.03,center),
                          scalp(tip*.87,.793,.102,.61,center),
                          scalp(tip,.549,.135,1,center),
                          scalp(tip+flick,.224+.52*y,.047,.61,center),
                          scalp(tip-flick,y,.019 if long else -.038,.01,center)],
                  [.073,.042,.098][j],'옆머리')
        # 가르마 가장자리의 가늘게 들뜬 한 가닥
        if i not in (8,10) and s==(-1 if i%2 else 1):
            guide(group,[(center,.966,.137,.025),(center+s*.141,1.012,.086,.86),
                         (center+s*.344,.998,.054,.49),(center+s*.489,.946,.019,.002)],.032,'잔머리')
    if i==4:
        ponytail(group)


def bake():
    data = [[] for _ in names]
    for group in bpy.data.collections:
        if 'style' not in group:
            continue
        for obj in group.objects:
            if obj.type!='CURVE':
                continue
            curve=obj.data
            pts=curve.splines[0].bezier_points
            xyz=[]
            for j in range(1,len(pts)):
                a,b=pts[j-1],pts[j]
                arc=interpolate_bezier(a.co,a.handle_right,b.handle_left,b.co,4)
                for k,p in enumerate(arc):
                    if j>1 and k==0:
                        continue
                    radius=curve.bevel_depth*(a.radius+(b.radius-a.radius)*k/3)/scale[0]
                    xyz.extend(round(v,4) for v in (p.x/scale[0],p.z/scale[1],-p.y/scale[2],radius))
            data[group['style']].append([int(obj.name.startswith('묶음'))]+xyz)
    assert all(data)
    path=root/'src'/'avatar'/'locks.json'
    path.write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    print('헤어 곡선',sum(map(len,data)),path)


if '--export' not in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat=bpy.data.materials.new('밤빛')
    mat.diffuse_color=(.133,.07,.23,1)
    for i, label in enumerate(names):
        group=bpy.data.collections.new(f'{i:02} {label}')
        group['style']=i
        group['offset']=((i%4-1.5)*.58,0,(1.5-i//4)*.63)
        bpy.context.scene.collection.children.link(group)
        comb(group,i)
        for obj in group.objects:
            if obj.name.startswith('묶음'):
                obj.location.z+=.692*scale[1]
                obj.location.y+=.925*scale[2]
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=group['offset'])
        skull=bpy.context.object
        skull.name=label+' · 두상 기준'
        skull.location.z+=.478*scale[1]
        skull.location.y+=.067*scale[2]
        skull.scale=(.985*scale[0],.534*scale[1],.993*scale[2])
        skull.display_type='WIRE'
        skull.hide_render=True
        for old in list(skull.users_collection):
            old.objects.unlink(skull)
        group.objects.link(skull)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/f'헤어_{len(names)}종.blend'),compress=True)
bake()
