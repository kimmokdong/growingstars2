# python -X utf8 credits.py · 실제로 쓴 재료만 골라 원작자와 사용 조건을 CREDITS.txt 에 적는다.
import json,re,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));S=R+'/sources'
rows={}
for f in('cand.json','cand2.json','cand3.json'):
    for r in json.load(open(f'{S}/{f}',encoding='utf8')): rows[r['k']]=r
old={'sunf9_1':('Sunflower','Polygonal Miniatures','https://sketchfab.com/3d-models/sunflower-569a71ccf4d94c1585c9573521fb998f'),'sunfl5':('Sunflower','zvanstone','https://sketchfab.com/3d-models/sunflower-3a9514b8df044abe809432201b8f1c6e'),'straw4':('Strawberry','taylorchavez','https://sketchfab.com/3d-models/strawberry-e66e65af490642d9956a83d330320c01')}
cut=dict(re.findall(r"^ '(\w+)':\('(\w+)'",open(R+'/tools/cut.py',encoding='utf8').read(),re.M));leaf=json.load(open(R+'/tools/leaves.json',encoding='utf8'))
hv={b:a for a,b in re.findall(r"\('(\w+)','(\w+)','",open(R+'/tools/pack.py',encoding='utf8').read())}
used=json.load(open(R+'/tools/shots.json',encoding='utf8'))['used'];src=open(R+'/src/crops.ts',encoding='utf8').read();name=dict(re.findall(r"(?:one|two)\('(\w+)','([^']+)'",src));name.update(strawberry='딸기',tomato='방울토마토',sunflower='해바라기',glory='나팔꽃',bean='강낭콩')
sheets=dict(straw='i_straw',bean='i_bean',nil='i_nil',tom='i_tom',sweet='i_sweet',pep='i_pep',egg='i_egg',pump='i_pump',dio='i_dio',nep='i_nep',dro='i_dro',pin='i_pin');sk,ph,inat={},{},{}
def put(d,k,c): d.setdefault(k,[]);c in d[k] or d[k].append(c)
miss=set()
for c,names in used.items():
    if c not in name: continue
    for n in names:
        if n in('sky',): put(ph,'studio_garden','조명');continue
        if n in('soil',): put(ph,'farm_soil','흙');continue
        if n=='bark': put(ph,'bark_willow','나무줄기');continue
        if n=='cane': put(ph,'bamboo_wall','지지대');continue
        if n=='pot': put(ph,'planter_pot_clay','화분');continue
        if n.startswith('dand'): put(ph,'dandelion_01',name[c]);continue
        h=n.split('_')[0]
        if h in hv: put(ph,hv[h],name[c]);continue
        k=cut.get(n)
        if n.startswith('c_'):
            s=leaf[n[2:]]['src'];b=s.split('.')[0];m=re.match(r'(straw|bean|nil|tom|sweet|pep|egg|pump|dio|nep|dro|pin)_(\d+)$',b)
            if m:
                p=json.load(open(f"{S}/{sheets[m[1]]}.json",encoding='utf8'))[int(m[2])];put(inat,(p[3],p[2],p[0]),name[c]);continue
            k=b.rsplit('_',1)[0]
        if k in rows or k in old: put(sk,k,name[c])
        else: miss.add(n)
o=['그로잉스타즈 2 식물 성장 관찰실 · 사용한 자료','','모든 자료는 부위를 자르고 면 수와 무늬 크기를 줄였으며, 성장 단계에 맞게 배치하고 일부는 색을 바꿨습니다.','','[3D 스캔과 모형 · Sketchfab, Objaverse 수록본]','CC BY 4.0: https://creativecommons.org/licenses/by/4.0/','CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/','']
L=lambda v:', '.join(v[:6])+(f' 등 {len(v)}종' if len(v)>6 else '')
for k,v in sorted(sk.items(),key=lambda x:x[1][0]):
    if k in old: t,a,u=old[k];l='CC BY 4.0'
    else: r=rows[k];t,a,u,l=r['name'],r['author'],r['url'].replace('/none-','/'),'CC0 1.0' if 'CC0' in r['lic'] else 'CC BY 4.0';assert not r['noai'],k
    o+=[f'{L(v)} · "{t}" · {a} · {l}',u,'']
o+=['[폴리헤이븐 · CC0 1.0]','']
for k,v in sorted(ph.items()): o+=[f'{L(v)} · https://polyhaven.com/a/{k}']
o+=['','[잎과 꽃 사진 · iNaturalist 관찰자가 CC0 으로 공개한 사진]','']
for (t,ob,p),v in sorted(inat.items()): o+=[f'{L(v)} · {t} · https://www.inaturalist.org/observations/{ob} (사진 {p})']
open(R+'/CREDITS.txt','w',encoding='utf8',newline='\n').write('\n'.join(o)+'\n');print('스캔',len(sk),'폴리헤이븐',len(ph),'사진',len(inat),'못 찾음',miss)
