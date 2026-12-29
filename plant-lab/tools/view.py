# 스캔을 한 방향에서 직교 투영해 앞면만 그린다. 잎을 오릴 원판이 된다.
import bpy,sys,os
import numpy as np
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:];src,out=os.path.abspath(a[0]),os.path.abspath(a[1]);sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine='BLENDER_WORKBENCH';s=sc.display.shading;s.light='FLAT';s.color_type='TEXTURE';s.show_backface_culling=True;sc.view_settings.view_transform='Standard';sc.render.film_transparent=True;sc.display.render_aa='16'
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.type='ORTHO';cam.data.clip_start=1e-5;cam.data.clip_end=1e6
for spec in a[2:]:
    k,vs,R=spec.split(':')
    path=next((p for p in(f'{src}/{k}.glb',f'{src}/{k}/{k}.gltf') if os.path.exists(p)),None)
    if not path: print('@@ 없음',k);continue
    before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=path);new=list(set(bpy.data.objects)-before);bpy.context.view_layer.update();lo=np.full(3,1e9);hi=-lo
    for o in new:
        if o.type!='MESH': continue
        c=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',c);M=np.array(o.matrix_world);c=c.reshape(-1,3)@M[:3,:3].T+M[:3,3];lo=np.minimum(lo,c.min(0));hi=np.maximum(hi,c.max(0))
        for m in o.data.materials:
            if m: m.use_backface_culling=True
    for v in vs:
        m=(lo+hi)/2;d=hi-lo;u,w,dr=dict(f=(0,2,(0,-1,0)),s=(1,2,(1,0,0)),t=(0,1,(0,0,1)),b=(0,2,(0,1,0)))[v];W,H=float(d[u]),float(d[w]);q=int(R)/max(W,H)
        sc.render.resolution_x=round(W*q);sc.render.resolution_y=round(H*q);cam.data.ortho_scale=max(W,H);dv=Vector(dr);cam.location=Vector(m)+dv*float(np.linalg.norm(d));cam.rotation_euler=(-dv).to_track_quat('-Z','Y').to_euler()
        sc.render.filepath=f'{out}/{k}_{v}.png';bpy.ops.render.render(write_still=True)
    for o in new: bpy.data.objects.remove(o)
    bpy.ops.outliner.orphans_purge(do_recursive=True)
