# 스캔 원본에서 부위 하나를 잘라 경량화하고 색과 법선을 굽는다.
# blender -b --factory-startup -P cut.py -- <원본 폴더> <출력 폴더> <부위>...
# 좌표는 원본 상자 기준 0~10. f=(x,z) 정면, s=(y,z) 옆, t=(x,y) 위.
import bpy,bmesh,sys,os,math
import numpy as np
from mathutils import Vector,Matrix
a=sys.argv[sys.argv.index('--')+1:];src,out=os.path.abspath(a[0]),os.path.abspath(a[1])
box=lambda x0,x1,y0,y1:[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
flip=lambda p:[(10-x,10-y) for x,y in p]
pink=lambda c:c[:,0]>c[:,1]*1.18
# 이름: 원본, 자르기, 붙는 점, 바깥 방향 점, 삼각형 수, 무늬 크기, 색 거르개
P={
 'rose':('0c214b',[('f',box(4.4,10.1,5.4,10.1))],(6.4,3.4,6.8),(8.2,3.1,8.3),9000,1024),
 'rosebud':('78127e',[('f',box(1.75,2.75,4.9,6.9)),('s',box(0,6,0,10))],(2.3,3,5.0),(2.3,3,6.8),1600,512,lambda c:(c[:,0]>c[:,1]*.95)),
 'hydrablue':('69fd19',[('f',[(.8,5.6),(3.2,4.95),(4.9,4.9),(5.6,5.5),(6.5,6.2),(6.7,8.4),(5.6,10.1),(2,10.1),(.8,8)])],(4.4,4.6,5.2),(4.4,4.6,9),12000,1024,lambda c:~((c[:,1]>c[:,2]*1.35)&(c[:,1]>c[:,0]*1.12))),
 'hydrapink':('fed561',[('f',box(.9,10.1,4.4,10.1))],(5.0,4.6,5.3),(5.4,4.4,9),12000,1024,lambda c:c[:,0]>c[:,1]*1.08),
 'tulip':('822764',[('f',box(2.3,10.1,7.35,10.1)),('s',box(-1,5.4,7.35,10.1))],(4.1,4.7,7.8),(6.6,2.1,9.2),6000,1024),
 'lily':('b11d9f',[('f',[(4.75,8.1),(5.25,8.55),(5.6,9.8),(7.3,9.8),(9.2,8.9),(9.2,5.6),(7.2,4.9),(5.2,5.4),(5.35,6.6),(5.6,7.1),(4.75,7.4)])],(6.4,6.6,7.3),(6.4,2,7.3),9000,1024),
 'lilybud':('b11d9f',[('f',box(3.5,4.62,8.95,10.1)),('s',box(-.1,4.6,8.8,10.1))],(4.1,4.2,9.6),(4.1,.7,9.2),1500,512),
 'lilyleaves':('b11d9f',[('f',[(2.3,3.5),(4.0,3.5),(4.1,4.6),(6.4,4.6),(6.4,-.1),(2.3,-.1)])],(4.4,5.9,.1),(4.4,5.9,4),5000,1024),
 'iris':('b1aced',[('f',[(-.1,5.3),(3.2,5.6),(4.4,5.6),(5.6,6.2),(6.2,7.2),(6.2,10.1),(-.1,10.1)])],(3.6,5.4,5.6),(3.6,5.4,9.4),9000,1024),
 'camellia':('ec873a',[('s',[(-.1,5.2),(1.3,9),(2.1,10.1),(2.5,9.2),(3.2,7.9),(4.7,7),(5.15,6),(4.85,4.8),(2.5,4.6),(-.1,4.9)]),('f',box(2.7,6.7,4.6,10))],(4.9,4.9,5.5),(4.8,1.2,7),7000,1024,lambda c:~((c[:,1]>c[:,0]*1.03)&(c.max(1)<.45))),
 'azalea':('2f5a16',[('f',box(4.12,8.3,.5,10.1)),('s',box(-.1,5.6,0,10.1))],(6.3,5.4,5.3),(6.3,1,5.6),7000,1024,pink),
 'orchid':('ed453c',[('s',[(2.4,4.85),(2.4,10.1),(6.1,10.1),(5.75,7.2),(6.5,5.8),(6.3,4.85)]),('f',box(2.4,10,4.85,10.1))],(6.2,5.4,7.0),(6.2,2.4,7.2),8000,1024),
 'orchidbud':('ed453c',[('f',box(-.1,2.1,.65,2.72)),('s',box(2.6,4.3,.6,2.75))],(1.1,3.5,2.7),(1.0,3.5,.7),900,512),
 'waterlily':('e7830f',[('f',[(5.2,10.1),(5.2,8.4),(6.1,7.25),(7.3,7.25),(7.9,8.4),(7.9,10.1)]),('s',box(4.1,7.6,7.2,10.1))],(6.7,6.05,7.2),(6.7,6.05,9.6),9000,1024),
 'cactus':('8b1baf',[('s',box(-.1,10.1,3.0,10.1))],(5,5,3.0),(5,5,9),9000,1024),
 'cactuscol':('8b1baf',[('s',box(-.1,3.25,3.05,10.1))],(4.5,2.2,3.1),(4.5,2.0,9.2),4000,1024),
 'cactusflower':('54f4fd',[('f',box(1.3,10.1,-.1,10.1))],(2.0,3.8,2.2),(6.6,4.5,5),8000,1024),
 'aloe':('ceb04f',[('s',box(-.1,10.1,4.72,10.1))],(4.7,4.9,4.8),(4.7,4.9,9),7000,1024,lambda c:c[:,1]>c[:,2]*.97),
 'aloeleaf':('ceb04f',[('t',flip([(-.1,7.4),(2,7.25),(4.1,7.0),(4.5,6.3),(4.1,5.75),(2,6.0),(-.1,6.7)])),('s',box(-.1,10.1,4.9,10.1))],(5.4,3.8,5.3),(10,3.1,8.4),1400,512),
 'jade':('16b1d3',[('f',box(-.1,10.1,5.22,10.1))],(6,5,5.2),(6,5,9),9000,1024,lambda c:c[:,1]>c[:,2]*1.12),
 'jadesprig':('16b1d3',[('t',flip(box(5.6,10.1,-.1,6.3))),('f',box(-.1,10.1,5.5,10.1))],(2.4,7.4,5.6),(2.4,7.0,9),4200,512,lambda c:c[:,1]>c[:,2]*1.12),
 'jadeleaf':('16b1d3',[('t',flip([(1.35,1.8),(1.6,2.7),(2.6,3.15),(4.0,2.6),(3.9,1.8),(2.6,.9)])),('f',box(-.1,10.1,5.5,10.1))],(6.0,7.7,7.0),(8.5,8.2,7.2),700,512,lambda c:c[:,1]>c[:,2]*1.12),
 'kalanchoe':('09990a',[('f',box(-.1,10.1,1.0,10.1))],(5.2,4.6,1.0),(5.2,4.6,8),12000,1024,lambda c:~((c[:,0]>c[:,1]*1.2)&(c[:,2]>.18)&(c[:,0]<.88))),
 'kalflower':('09990a',[('f',box(5.0,7.2,7.75,10.1))],(6.1,5,7.8),(6.1,5,9.8),5000,1024),
 'pitcher':('639d6e',[],(8.9,9.0,.2),(4.6,3.4,9),3400,512),
 'aeonium':('d3b465',[('f',box(-.1,10.1,6.1,10.1))],(3.9,4.3,6.5),(3.9,4.3,9.5),9000,1024),
 'pepper':('33bcfd',[],(4.8,4.6,9.9),(4.8,4.9,.2),4200,1024),
 'sweettuber':('8370fa',[],(1,9.4,8.8),(6,1,2.5),2600,1024),
 'sweetsprout':('57f085',[],(5,4,2),(5,4,8),4200,1024),
 'onion':('3de79a',[('f',box(.4,10.1,.9,10.1))],(5.2,4.4,1.4),(5.2,4.4,9.5),3000,1024),
 'broccoli':('0acdfc',[('f',box(-.1,10.1,2.4,10.1))],(5,5,2.4),(5,5,9.5),11000,1024),
 'cabbageyoung':('267b25',[],(3.8,5,.8),(3.8,5,9),10000,1024),
 'cabbagehead':('4cc04b',[],(4.4,5,.6),(4.6,5,9),10000,1024),
 'pumpkin':('5866a5',[('f',box(3.0,7.0,.25,10.1)),('s',box(3.0,7.0,.25,10.1))],(5,5,9.7),(5,5,.3),3000,1024),
 'cornear':('459556',[],(5,5,.2),(5,5,9),6000,1024),
 'wheatear':('ddff74',[('s',box(-.1,.72,-.1,10.1))],(5,.4,.2),(5,.4,9),5200,512),
 'eggplant':('5d35a6',[],(5,5.8,9.9),(5,5,.2),2400,512),
 'carrot':('985240',[],(5,.2,5),(5,9.9,5),2600,1024),
 'cherry':('01e9b3',[],(4.6,5.2,9.9),(4.8,5.2,.2),3600,1024),
 'daylily':('cc8c5a',[('f',[(5.6,-.1),(5.6,6),(3,7.2),(3,10.1),(9.1,10.1),(9.1,5.9),(6.7,5.9),(6.7,-.1)])],(6.05,6.2,0),(6.05,6.2,9),8000,1024),
 'daylilyleaf':('cc8c5a',[('f',[(-.1,10.1),(-.1,7),(4.1,-.1),(5.45,-.1),(5.3,2),(3.7,5.8),(3.0,7),(2.6,10.1)])],(4.75,6.3,0),(4.75,6.3,9),1200,512),
 'daylily2':('cf9bd4',[('f',[(4.1,10.1),(4.1,6.6),(5.9,5),(5.9,-.1),(8.9,-.1),(8.9,10.1)])],(6.8,8.0,.5),(6.8,8.0,9),7000,1024),
 'starlily':('cb851e',[('f',box(3.85,9.75,-.1,10.1))],(5.66,6.3,0),(5.66,6.3,9),12000,1024),
 'starlilysmall':('cb851e',[('f',box(-.1,3.82,-.1,10.1))],(2.6,6.0,.3),(2.6,6.0,9),6000,1024),
 'starlilyleaf':('cb851e',[('f',box(-.1,3.82,-.1,5.0))],(2.6,6.0,.3),(2.6,6.0,9),4000,1024),
 'hibiscus':('ab103e',[('f',box(-.1,7.7,-.1,10.1))],(3.65,5.3,0),(3.65,5.3,9),11000,1024),
 'hibiscusleaf':('ab103e',[('f',box(-.1,7.7,-.1,10.1)),('s',[(-.1,-.1),(-.1,4.1),(4.5,4.1),(5.1,10.1),(10.1,10.1),(10.1,-.1)])],(3.65,5.3,0),(3.65,5.3,9),5000,1024,lambda c:~((c[:,0]>c[:,2]*1.5)&(c[:,0]>c[:,1]*.97)&(c[:,0]>.55))),
 'thistle':('c08288',[('f',box(-.1,9.15,-.1,10.1))],(4.85,6.4,0),(4.85,6.4,9),14000,1024),
 'thistleyoung':('c08288',[('f',box(-.1,9.15,2.9,6.6)),('s',box(3.4,10.1,-.1,10.1))],(5.2,6.4,2.9),(5.2,6.4,9),6000,1024,lambda c:c[:,1]>c[:,2]*1.02),
 'lettuce':('0e3052',[],(4.6,5,2.6),(4.6,5,9),11000,1024),
 'romanesco':('20d6bb',[],(5,5,.9),(5,5,9),12000,1024),
 'flowercabbage':('f92fe8',[('f',box(-.1,10.1,4.62,10.1))],(5.3,4.5,4.6),(5.3,4.5,9),11000,1024),
 'haworthia':('8b1202',[('f',box(-.1,10.1,5.72,10.1))],(4.9,5,5.75),(4.9,5,9),11000,1024),
 'echeveria':('acce0c',[('f',box(-.1,10.1,5.5,10.1))],(4.9,5,5.5),(4.9,5,9),11000,1024),
 'adromischus':('de99d6',[('f',box(-.1,10.1,5.42,10.1))],(5,5,5.4),(5,5,9),7000,1024),
 'banyan':('b9bbb7',[('f',box(-.1,10.1,3.68,10.1))],(4,5,3.7),(4,5,9),13000,1024),
 'redbud':('c926ce',[('f',box(-.1,10.1,3.88,10.1))],(2.4,6.2,3.9),(2.4,6.2,9),5000,1024),
 'rosebranch':('47594b',[],(9.9,3.0,1.0),(3.3,4.1,6.6),11000,1024),
 'rosepink':('3a56a2',[],(.6,6.1,.1),(2.6,5.8,3.4),8000,1024),
 'rubus':('14111c',[('f',box(-.1,9.1,-.1,10.1))],(5.25,1,.1),(5.25,1,9),10000,1024),
 'sawahydra':('272723',[('f',box(-.1,9.3,-.1,10.1))],(3.0,4.7,0),(3.0,4.7,9),10000,1024),
 'sawahydraleaf':('272723',[('f',[(-.1,-.1),(-.1,6.9),(3.6,6.7),(4.4,6.4),(5.6,6.7),(9.3,6.9),(9.3,-.1)])],(3.0,4.7,0),(3.0,4.7,9),4500,1024,lambda c:~((c.min(1)>.45)|(c[:,2]>c[:,1]))),
 'gentian':('1de59f',[('f',box(-.1,7.7,-.1,10.1))],(4,5,0),(4,5,9),10000,1024),
 'gentianleaf':('1de59f',[('f',box(-.1,7.7,-.1,10.1))],(4,5,0),(4,5,9),6000,1024,lambda c:~((c[:,2]>c[:,1]*1.08)&(c[:,2]>c[:,0]*.98))),
 'garlic':('233ab4',[],(5,5,.1),(5,5,9),2600,1024),
 'grapevine':('f59fa3',[('f',box(-.1,10.1,1.15,10.1))],(4.6,5,1.1),(4.6,5,9),14000,1024),
 'snakeplant':('7f335a',[('f',box(-.1,10.1,2.75,10.1))],(4.6,5,2.75),(4.6,5,9),11000,1024),
 'coleus':('3fca50',[('f',box(-.1,10.1,4.15,10.1))],(5,5,4.15),(5,5,9),11000,1024),
 'basil':('24eb04',[],(5,5,0),(5,5,9),11000,1024),
 'rubusleaf':('14111c',[('f',box(-.1,9.1,-.1,8.05))],(5.25,1,.1),(5.25,1,9),6000,1024),
 'guzmanialeaf':('f175f9',[('f',box(-.1,10.1,-.1,5.3))],(5.05,5,.3),(5.05,5,9),9000,1024,lambda c:c[:,1]>c[:,0]*.95),
 'echeveriayoung':('acce0c',[('f',box(-.1,10.1,5.5,7.85))],(4.9,5,5.5),(4.9,5,9),9000,1024,lambda c:~((c[:,0]>c[:,1]*1.12)&(c.max(1)>.3))),
 'thistlebud':('c08288',[('f',box(-.1,9.15,-.1,10.1))],(4.85,6.4,0),(4.85,6.4,9),11000,1024,lambda c:~((c[:,0]>c[:,1]*1.12)&(c[:,2]>c[:,1]*1.02))),
 'gerbera':('b4f61f',[],(5,5,2.2),(5,5,9),13000,1024),
 'gerberaleaf':('b4f61f',[('f',box(-.1,10.1,-.1,7.2))],(5,5,2.2),(5,5,9),9000,1024,lambda c:~((c[:,0]>.55)&(c[:,0]>c[:,2]*1.8)&(c[:,0]>c[:,1]*1.05))),
 'croton':('6fbf15',[('f',box(-.1,10.1,3.28,10.1))],(4.7,6.3,3.3),(4.7,6.3,9),10000,1024),
 'agavevic':('b3b6c9',[('f',box(-.1,10.1,5.0,10.1))],(5,5,5.0),(5,5,9),36000,1024),
 'dracaena':('c2207e',[('f',box(-.1,10.1,2.52,10.1))],(4.5,4.4,2.5),(4.5,4.4,9),12000,1024),
 'spidera':('e21199',[('f',box(5.9,10.1,-.1,10.1))],(7.3,5,4.8),(7.3,5,9),12000,1024),
 'yucca':('b9b932',[('f',box(-.1,10.1,2.66,10.1))],(5.1,4.4,2.66),(5.1,4.4,9),8000,1024),
 'peacelily':('becff3',[('f',box(-.1,10.1,4.32,10.1))],(6.0,4.2,4.3),(6.0,4.2,9),6000,1024),
 'bromeliad':('9b51f0',[('f',box(-.1,10.1,3.68,10.1))],(4.4,5.7,3.7),(4.4,5.7,9),11000,1024),
 'lithopsa':('82772d',[],(5,5,2.6),(5,5,9),13000,1024),
 'lithopsb':('2afa64',[],(5,5,2.2),(5,5,9),13000,1024),
 'rattle':('03a227',[('f',box(-.1,10.1,5.28,10.1))],(5.3,6.3,5.3),(5.3,6.3,9),10000,1024),
 'agaveatt':('4c1200',[('f',box(-.1,10.1,5.85,10.1))],(5.7,5.1,5.9),(5.7,5.1,9),11000,1024),
 'afterglow':('3bc3a6',[('f',box(1.2,7.4,6.75,10.1))],(4.2,4.75,6.75),(4.2,4.75,9),9000,1024),
 'trigona':('828ba9',[('f',box(-.1,10.1,5.45,10.1))],(5.2,5,5.5),(5.2,5,9),9000,1024),
 'jasmine':('73579b',[('f',box(-.1,8.2,-.1,10.1))],(2.4,6.4,10),(3.6,5,3),10000,1024),
 'sedum':('90588b',[('f',box(-.1,7.9,-.1,10.1))],(4.2,5.1,0),(4.2,5.1,9),10000,1024),
 'barrel':('fed5e1',[('f',box(-.1,10.1,5.5,10.1))],(5,5,5.5),(5,5,9),45000,1024),
 'pineapple':('d5eea4',[],(5,5,.6),(5,5,9),12000,1024),
 'pinecrown':('d5eea4',[('f',box(-.1,10.1,5.15,10.1))],(5,5,5.2),(5,5,9),7000,1024),
 'guzmania':('f175f9',[],(5.05,5,.3),(5.05,5,9),15000,1024),
 'spiky':('a4e856',[('f',box(-.1,10.1,3.25,10.1))],(5.85,4.3,3.3),(5.85,4.3,9),6000,1024),
 'poinsettia':('a47341',[('f',box(-.1,10.1,3.9,10.1))],(5,5.4,3.9),(5,5.4,9),13000,1024),
 'bunny':('3bb759',[('f',box(-.1,10.1,3.4,10.1))],(5.3,5.3,3.4),(5.3,5.3,9),8000,1024),
 'sunhead':('sunf9_1',[],None,None,16000,1024),
 'berry':('straw4',[],None,None,7000,1024),
}
sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=1;sc.cycles.use_denoising=False;sc.render.threads_mode='FIXED';sc.render.threads=4
sc.render.bake.use_selected_to_active=True;sc.render.bake.margin=8;sc.render.bake.margin_type='EXTEND'
def verts(me):
    c=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',c);return c.reshape(-1,3)
def inside(p,poly):
    q=np.zeros(len(p),bool);n=len(poly)
    for i in range(n):
        (x0,y0),(x1,y1)=poly[i],poly[(i+1)%n]
        if y0==y1: continue
        c=((y0>p[:,1])!=(y1>p[:,1]))&(p[:,0]<(x1-x0)*(p[:,1]-y0)/(y1-y0)+x0);q^=c
    return q
def paint(o):
    # 꼭짓점마다 사진 색을 읽는다.
    me=o.data;r=np.zeros((len(me.vertices),3),np.float32);vi=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',vi)
    uv=np.empty(len(me.loops)*2,np.float32);me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
    lm=np.empty(len(me.polygons),np.int32);me.polygons.foreach_get('material_index',lm);tot=np.empty(len(me.polygons),np.int32);me.polygons.foreach_get('loop_total',tot);lm=np.repeat(lm,tot)
    for k,m in enumerate(me.materials):
        im=[n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and n.image.colorspace_settings.name=='sRGB']
        if not im: continue
        w,h=im[0].size;px=np.empty(w*h*4,np.float32);im[0].pixels.foreach_get(px);px=px.reshape(h,w,4);s=lm==k
        r[vi[s]]=px[(uv[s,1]*h).astype(int)%h,(uv[s,0]*w).astype(int)%w,:3]
    return r
for name in a[2:]:
    spec=P[name];k,cuts,base,tip,target,size=spec[:6];flt=spec[6] if len(spec)>6 else None
    before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f'{src}/{k}.glb');new=set(bpy.data.objects)-before
    bpy.context.view_layer.update();ms=[o for o in new if o.type=='MESH' and len(o.data.polygons)]
    for o in ms: M=o.matrix_world.copy();o.parent=None;o.data=o.data.copy();o.data.transform(M);o.matrix_world=Matrix()
    for o in new:
        if o not in ms: bpy.data.objects.remove(o)
    lo=np.min([verts(o.data).min(0) for o in ms],0);hi=np.max([verts(o.data).max(0) for o in ms],0);d=(hi-lo)/10
    n0=0
    for o in list(ms):
        c=(verts(o.data)-lo)/d;w=np.ones(len(c),bool)
        for v,poly in cuts: w&=inside(c[:,dict(f=(0,2),s=(1,2),t=(0,1))[v]],poly)
        if flt is not None and w.any(): w&=flt(paint(o))
        if not w.any(): ms.remove(o);bpy.data.objects.remove(o);continue
        if not w.all():
            b=bmesh.new();b.from_mesh(o.data);b.verts.ensure_lookup_table();bmesh.ops.delete(b,geom=[v for v,m in zip(b.verts,w) if not m],context='VERTS');b.to_mesh(o.data);b.free()
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active=ms[0]
    if len(ms)>1: bpy.ops.object.join()
    H=bpy.context.view_layer.objects.active;me=H.data;c=verts(me);span=float(np.ptp(c,axis=0).max())
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=span*1e-5);bpy.ops.object.mode_set(mode='OBJECT')
    # 떨어져 나온 부스러기를 버린다.
    n=len(me.vertices);e=np.empty(len(me.edges)*2,np.int32);me.edges.foreach_get('vertices',e);e=e.reshape(-1,2);lab=np.arange(n)
    for _ in range(4000):
        m=np.minimum(lab[e[:,0]],lab[e[:,1]]);old=lab.copy();np.minimum.at(lab,e[:,0],m);np.minimum.at(lab,e[:,1],m);lab=lab[lab]
        if (lab==old).all(): break
    u,inv,cnt=np.unique(lab,return_inverse=True,return_counts=True);small=cnt[inv]<max(12,cnt.max()*.004)
    if small.any() and small.mean()<.5:
        b=bmesh.new();b.from_mesh(me);b.verts.ensure_lookup_table();bmesh.ops.delete(b,geom=[v for v,m in zip(b.verts,small) if m],context='VERTS');b.to_mesh(me);b.free()
    c=verts(me)
    if base is None:
        B=np.array([0,0,0.]);A=Vector((0,0,1));B=(c.min(0)+c.max(0))/2
        if name=='sunhead': A=Vector((0,-1,0))
        if name=='berry': A=Vector((0,0,-1));B[2]=c[:,2].max()
    else:
        B=np.array(base)*d+lo;A=Vector((np.array(tip)-np.array(base))*d).normalized()
    M=A.rotation_difference(Vector((0,0,1))).to_matrix().to_4x4()@Matrix.Translation(-Vector(B));me.transform(M);c=verts(me);span=float(np.ptp(c,axis=0).max());me.transform(Matrix.Scale(1/span,4));c=verts(me)
    for m in me.materials:
        t=m.node_tree;bs=[x for x in t.nodes if x.type=='BSDF_PRINCIPLED'];tx=[x for x in t.nodes if x.type=='TEX_IMAGE' and x.image and x.image.colorspace_settings.name=='sRGB'];va=[x for x in t.nodes if x.type in('VERTEX_COLOR','ATTRIBUTE')]
        e=t.nodes.new('ShaderNodeEmission');e.name='gsE';df=t.nodes.new('ShaderNodeBsdfDiffuse');df.name='gsD'
        if tx and not(name=='berry'): t.links.new(tx[0].outputs[0],e.inputs[0])
        else:
            v=t.nodes.new('ShaderNodeVertexColor');v.layer_name=me.color_attributes[0].name if me.color_attributes else '';t.links.new(v.outputs[0],e.inputs[0])
            if not me.color_attributes and bs: t.links.new(bs[0].inputs['Base Color'].links[0].from_socket,e.inputs[0]) if bs[0].inputs['Base Color'].links else e.inputs.__getitem__(0).__setattr__('default_value',bs[0].inputs['Base Color'].default_value)
    tris=sum(len(p.vertices)-2 for p in me.polygons);L=H.copy();L.data=me.copy();sc.collection.objects.link(L)
    bpy.ops.object.select_all(action='DESELECT');L.select_set(True);bpy.context.view_layer.objects.active=L
    if tris>target: q=L.modifiers.new('d','DECIMATE');q.ratio=target/tris;q.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
    ld=L.data;ld.materials.clear();mat=bpy.data.materials.new('b');mat.use_nodes=True;ld.materials.append(mat)
    while ld.uv_layers: ld.uv_layers.remove(ld.uv_layers[0])
    ld.uv_layers.new(name='u');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=5/size,area_weight=.2);bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.shade_smooth()
    node=mat.node_tree.nodes.new('ShaderNodeTexImage');mat.node_tree.nodes.active=node
    al={}
    for m in me.materials:
        b=[x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED']
        if b and b[0].inputs['Alpha'].links: al[m]=b[0].inputs['Alpha'].links[0].from_socket
    for kind in ('EMIT','ALPHA','NORMAL') if al else ('EMIT','NORMAL'):
        if kind=='ALPHA':
            for m in me.materials:
                t=m.node_tree;e=t.nodes['gsE']
                for l in list(e.inputs[0].links): t.links.remove(l)
                e.inputs[0].default_value=(1,1,1,1)
                if m in al: t.links.new(al[m],e.inputs[0])
        img=bpy.data.images.new(name+kind,size,size,alpha=True);img.colorspace_settings.name='sRGB' if kind!='NORMAL' else 'Non-Color';node.image=img
        for m in me.materials:
            t=m.node_tree;o=[x for x in t.nodes if x.type=='OUTPUT_MATERIAL'][0];bs=[x for x in t.nodes if x.type=='BSDF_PRINCIPLED'];t.links.new((t.nodes['gsE'] if kind!='NORMAL' else bs[0] if bs else t.nodes['gsD']).outputs[0],o.inputs[0])
        bpy.ops.object.select_all(action='DESELECT');H.select_set(True);L.select_set(True);bpy.context.view_layer.objects.active=L
        bpy.ops.object.bake(type='NORMAL' if kind=='NORMAL' else 'EMIT',cage_extrusion=.010,max_ray_distance=.035,normal_space='TANGENT')
        img.filepath_raw=f"{out}/{name}_{dict(EMIT='c',ALPHA='a',NORMAL='n')[kind]}.png";img.file_format='PNG';img.save()
    ld.calc_loop_triangles();q=len(ld.loop_triangles);li=np.empty(q*3,np.int32);ld.loop_triangles.foreach_get('loops',li);vi=np.empty(len(ld.loops),np.int32);ld.loops.foreach_get('vertex_index',vi)
    co=verts(ld);no=np.empty(len(ld.loops)*3,np.float32);ld.corner_normals.foreach_get('vector',no);uv=np.empty(len(ld.loops)*2,np.float32);ld.uv_layers[0].data.foreach_get('uv',uv)
    np.savez(f'{out}/{name}.npz',P=co[vi[li]][:,[0,2,1]]*[1,1,-1],N=no.reshape(-1,3)[li][:,[0,2,1]]*[1,1,-1],U=uv.reshape(-1,2)[li])
    print('@@',name,'원본',tris,'결과',q,'상자',np.round(co.min(0),2),np.round(co.max(0),2),flush=True)
    for o in (H,L): bpy.data.objects.remove(o)
    bpy.ops.outliner.orphans_purge(do_recursive=True)
