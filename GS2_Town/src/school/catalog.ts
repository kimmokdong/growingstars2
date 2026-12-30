import { Box3, Group, Mesh, MeshLambertMaterial, Object3D, Vector3, type BufferGeometry, type Texture } from 'three'
import { Parts, type V } from './craft.ts'
import { chair, desk, deskMat, grain, labels, notebook, pencilCase, type SchoolFinish } from './desks.ts'
import { CHAIR, DESK, type SchoolData, type Seat } from './layout.ts'
import { plant, souvenir, souvenirLabels } from './objects.ts'
import {
  bench, bookcase, chalkFrame, classroomDoor, entrance, lockers, mirror, monitor, shoePair,
  shoeRack, teachersDesk, timetableFrame, wallClock, windowFrame,
} from './rooms.ts'
import { blackboard } from './surfaces.ts'
import { artwork, curtain, glass } from './works.ts'
import { displayCabinet, exhibitTop, showSlots } from './showcase.ts'
import { baitBox, fishingRod, float, foldingBucket, handGrip, lineGuide } from './equipment.ts'

export interface SchoolAsset {
  id: string
  name: string
  group: string
  source: string
  notes: string
  create: () => Object3D
}

type Build = (group: Group, pieces: Parts) => void
type Point = { name: string; xyz: V }
type Placement = {
  module?: string
  yaw?: number
  fixedPivot?: boolean
  collision?: string
  points?: Point[]
  inUse?: boolean
  assetCoordinates?: boolean
}
const side = -Math.PI / 2
const canonical: Seat = { x: 0, z: 0, yaw: 0, stand: { x: .686, z: -.63 }, chair: { x: 0, z: -.61 } }
const student: SchoolData = {
  seats: [{ id: 's01', name: '별하', display: null, online: true }],
  layout: 'pairs', me: 's01', shares: [], board: '',
}

function solid(group: Group, geometry: BufferGeometry, map?: Texture | null) {
  const model = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, map: map ?? null }))
  model.castShadow = model.receiveShadow = true
  group.add(model)
}

function item(id: string, name: string, group: string, notes: string, build: Build,
  settings: Placement = {}): SchoolAsset {
  const source = '자체 제작 · src/school/' + (settings.module ?? 'rooms') + '.ts'
  const assetId = 'school-' + id
  return {
    id: assetId, name, group, source, notes,
    create() {
      const root = new Group(), model = new Group(), parts = new Parts()
      root.name = name
      build(model, parts)
      if (parts.count) parts.mesh(model, name + ' · 본체')
      model.rotation.y = settings.yaw ?? 0
      const box = new Box3().setFromObject(model, true)
      const size = box.getSize(new Vector3())
      if (!settings.fixedPivot) {
        const center = box.getCenter(new Vector3())
        model.position.set(-center.x, -box.min.y, -center.z)
      }
      root.add(model)
      const points = (settings.points ?? []).map(({ name, xyz }) => {
        const location = new Vector3(...xyz)
        if (settings.assetCoordinates) location.applyQuaternion(model.quaternion).add(model.position)
        return { name, xyz: location.toArray() as V }
      })
      for (const point of points) {
        if (model.getObjectByName(point.name)) continue
        const socket = new Object3D()
        socket.name = point.name
        socket.position.set(...point.xyz)
        root.add(socket)
      }
      root.userData.school = {
        id: assetId, name, source, module: settings.module ?? 'rooms',
        license: '프로젝트 자체 제작 형상 및 질감',
        units: 'm', up: '+Y', forward: '+Z', size: size.toArray(),
        pivot: id.startsWith('chair-') ? '좌판 중심 아래 바닥' : '바닥 중심',
        collision: settings.collision ?? '장식, 별도 충돌 없음', sockets: points,
        lod: /^(desk|chair)-/.test(id) ? '실내 24석 인스턴스, 복도 너머 단순형' : '근거리 단일 단계',
        validation: /^(desk|chair)-/.test(id) ? '앞뒤 렌더와 학생 착석 및 가방 걸이 확인' :
          points.some(point => point.name === 'grip') ? '앞뒤 렌더와 학생 손잡이 접촉 확인' :
          '앞뒤 렌더 및 규격 확인',
        usage: settings.inUse === false ? '교체 견본' : '시연 교실의 실물', notes,
      }
      return root
    },
  }
}

const seats = [
  ['maple', '단풍나무', '강관 다리와 다층 합판'],
  ['lagoon', '민트', '그물 서랍과 손잡이 등받이'],
  ['walnut', '호두나무', '가위형 보강대와 가로살 등받이'],
] as const satisfies readonly [SchoolFinish, string, string][]
const furniture = seats.flatMap(([finish, name, description]) => {
  const common = { fixedPivot: true, module: 'desks', inUse: finish === 'maple' }
  return [
    item('desk-' + finish, name + ' 책상', '교실 가구',
      description + ' 조합. 상판 83.5×53.4cm, 높이 73.5cm, 전시판 지름 28.4cm.',
      root => solid(root, desk(finish), grain()), {
        ...common, collision: '직사각형 0.835×0.534m',
        points: [
          { name: 'display', xyz: [-.243, .746, .088] },
          { name: 'mat', xyz: [-.243, DESK.top, .088] },
          { name: 'nameplate', xyz: [.104, DESK.top, .166] },
          { name: 'notebook', xyz: [.042, DESK.top, -.08] },
          { name: 'case', xyz: [.281, DESK.top, -.048] },
          { name: 'chair', xyz: [0, 0, -CHAIR.pushed] },
        ],
      }),
    item('chair-' + finish, name + ' 의자', '교실 가구',
      description + ' 조합. 좌판 42cm, 등받이 상단 82.5cm, 가방 걸이는 뒤쪽 중앙.',
      root => solid(root, chair(finish)), {
        ...common, collision: '직사각형 0.425×0.477m, 착석 시 책상 쪽으로 37.5cm 이동',
        points: [
          { name: 'seat', xyz: [0, CHAIR.height, 0] },
          { name: 'bag', xyz: [0, CHAIR.back, -.267] },
        ],
      }),
  ]
})
const gifts = Object.entries(souvenirLabels).map(([key, name]) =>
  item('gift-' + key, name, ['life', 'explore', 'quest', 'battle', 'fish'].includes(key) ? '활동 기념품' : '책상 장식',
    '책상과 학급 전시대에 놓는 실물. 폭 30cm 이내, 매트 상단에서 높이 30cm 이내.' +
      (key === 'explore' ? ' 실제 플레이에서는 촬영한 엽서를 넣습니다.' : ''),
    root => { root.add(souvenir(key)) }, { module: 'objects', fixedPivot: true }))

const selected: [string,string,string][] = [
  ['life','butterfly-0','배추흰나비'], ['life','stag-0','사슴벌레'],
  ['fish','silver','은점피라미'], ['fish','sunny','해님붕어'], ['fish','loach','초롱미꾸리'], ['fish','koi','별꼬리잉어'],
  ['battle','arena1','통통 지우개'], ['battle','arena2','잉크 달팽이'], ['battle','arena3','클립 집게'],
  ['battle','arena4','책장 올빼미'], ['battle','arena5','줄자 도마뱀']
]
export const schoolAssets: SchoolAsset[] = [
  ...furniture,
  item('mat', '기념품 매트', '책상 장식', '상판에 부착. 지름 28.4cm, 위쪽 전시 지점까지 1.1cm.',
    (_, p) => deskMat(p, 0, 0, 0xffce44), { module: 'desks', points: [{ name: 'display', xyz: [0, .011, 0] }] }),
  item('notebook', '공책과 연필', '책상 장식', '상판 개인 필기 자리. 펼친 폭 27.1cm.',
    root => solid(root, notebook()), { module: 'desks' }),
  item('case', '지퍼 필통', '책상 장식', '상판 오른쪽. 폭 9.9cm, 길이 23.7cm.',
    (_, p) => pencilCase(p, canonical, 0x5aa990), { module: 'desks' }),
  item('nameplate', '개인 이름표', '책상 장식', '책상 앞쪽 36.8cm 폭. 시연에서는 좌석 순서에 맞춘 공유 질감을 사용합니다.',
    (root, p) => labels(root, [canonical], student, p), { module: 'desks' }),
  ...gifts,
  ...selected.map(([category,key,name]) => item('edition-' + category + '-' + key, name + ' 장식', '개인 전시품',
    '활동을 마치고 내 책상에 올리는 작은 기념품. 지름 28.4cm의 매트에 놓습니다.',
    root => {
      const model = souvenir(category, undefined, 0, key)
      root.add(model)
    }, {module:'objects',fixedPivot:true})),
  item('teacher', '교탁과 노트북', '교실 가구', '칠판 옆. 상판 134.2×66.4cm, 높이 88.6cm.',
    teachersDesk, { collision: '직사각형 1.32×0.63m' }),
  item('chalkboard', '칠판과 분필', '교실 설비', '정면 벽. 칠판 너비 4.71m, 하단 83cm, 학급 공지를 표시합니다.',
    (root, p) => { chalkFrame(p); blackboard(root, '오늘은 교실 뒤 전시대를 살펴보세요!') },
    { collision: '벽면 4.66×0.27m' }),
  item('clock', '아날로그 벽시계', '교실 설비', '정면 벽 칠판 위. 지름 약 50cm, 수업 공간 장식용 고정 모형.',
    (_, p) => wallClock(p)),
  item('schedule', '예시 시간표', '교실 설비', '칠판 옆 벽면. 나무틀 115.7×137.5cm, 교실용 예시 시간표.', timetableFrame),
  item('screen', '교실 TV', '교실 설비', '교탁 뒤 벽면. 폭 179.3cm, 학급 게임 로고를 띄운 교실 장식.', monitor),
  item('mirror', '전신 거울', '교실 가구', '교실 앞쪽 외모 변경 지점. 폭 98.5cm, 거울면 높이 174cm.',
    mirror, { collision: '직사각형 0.965×0.325m' }),
  item('library', '학급문고와 전시대', '교실 가구', '독서 코너. 폭 2.48m, 기본 4칸이며 다섯 점부터 뒷단이 올라옵니다.',
    bookcase, { yaw: side, collision: '직사각형 2.48×0.565m',
      points: showSlots(4, 1.196 - .009) }),
  item('cubbies', '24칸 사물함', '교실 가구', '교실 뒤쪽. 12칸씩 두 줄, 폭 8.96m, 앞뒤 양면 번호판.',
    (_, p) => lockers(p), { collision: '직사각형 8.96×0.47m' }),
  item('window', '교실 창호', '교실 설비', '옆 벽의 한 칸. 창틀 폭 238cm, 창 반사와 커튼 포함.',
    (root, p) => { windowFrame(p, p, 0); glass(root, [0]) }, { yaw: side }),
  item('curtain', '연두색 묶음 커튼', '교실 설비', '창틀에 부착. 위쪽 폭 36.6cm, 길이 약 1.9m.',
    (_, p) => curtain(p, 0), { yaw: side, module: 'works' }),
  item('pupil-art', '집게로 건 그림', '교실 설비', '작품 여섯 장과 게시판. 폭 3.64m, 벽면에 부착.',
    root => artwork(root, 0, 0, 0, 3.545, true), { yaw: side, module: 'works' }),
  item('class-entry', '6학년 2반 출입문', '복도와 현관', '복도 방향에서 보는 문. 유효 통로 폭 152.4cm, 문턱 1.8cm.',
    (root, p) => classroomDoor(root, p, 0, 0, false), { yaw: side, collision: '문기둥 2개와 벽 사이 통로' }),
  item('yard-entry', '운동장 현관', '복도와 현관', '중앙 통로 폭 2.05m, 표지판과 낮은 양옆 난간.',
    entrance, { collision: '양옆 고정 난간, 가운데 구역 연결점' }),
  item('hall-bench', '복도 벤치', '복도와 현관', '현관 창가. 전체 길이 2.17m, 상단 높이 47.6cm.',
    (_, p) => bench(p), { yaw: side, collision: '직사각형 2.17×0.53m' }),
  item('shoe-rack', '24칸 신발장', '복도와 현관', '복도 벽면. 8칸씩 세 줄, 전체 폭 4.28m, 실내화 포함.',
    shoeRack, { yaw: side, collision: '직사각형 4.28×0.545m' }),
  item('slippers', '실내화 한 켤레', '복도와 현관', '신발장에 들어가는 좌우 한 쌍. 길이 31.9cm.',
    (_, p) => shoePair(p, 0, 0, 0, 0x508d88), { yaw: side }),
  item('plant', '창가 화분', '교실 가구', '교실 바닥과 창가에 배치. 바닥용 화분 지름 약 45cm.',
    (_, p) => plant(p, 0, 0, 0, 1.41), { fixedPivot: true, module: 'objects', collision: '바닥용 약 0.50×0.51m' }),
  ...([4, 8] as const).map(n => item('exhibit-' + n, '발견 선반 ' + n + '칸', '전시 가구',
    '교체 견본. 폭 245cm, 상판 97.1cm. 한 사람당 종류별 한 점씩, display-1부터 display-' + n + '까지 교체할 수 있습니다.',
    (root, p) => displayCabinet(root, p, n),
    { fixedPivot: true, points: showSlots(n, exhibitTop), module: 'showcase', inUse: false,
      collision: '직사각형 2.45×0.575m' })),
  item('rod', '개울 낚싯대', '수변 도구', '확장용 견본. 손잡이 지름 5.3cm, 릴과 찌를 달았습니다. 손바닥은 grip에 맞춥니다.',
    (_, p) => fishingRod(p), { module: 'equipment', inUse: false, assetCoordinates: true,
      points: [{ name: 'grip', xyz: handGrip }, { name: 'line', xyz: lineGuide }] }),
  item('float', '줄무늬 찌', '수변 도구', '확장용 견본. 전체 길이 23.6cm, 밑 고리 지점에 낚싯줄을 연결합니다.',
    (_, p) => float(p), { module: 'equipment', inUse: false, assetCoordinates: true,
      points: [{ name: 'line', xyz: [0, .011, 0] }] }),
  item('bait-case', '물고기 미끼 상자', '수변 도구', '확장용 견본. 폭 44.6cm, 열린 뚜껑과 인조 미끼를 담은 네 칸.',
    baitBox, { module: 'equipment', inUse: false, assetCoordinates: true,
      points: [{ name: 'grip', xyz: [0, .061, .198] }, { name: 'lid', xyz: [0, .15, -.132] }],
      collision: '바닥 배치 시 0.45×0.45m' }),
  item('bucket', '접이식 양동이', '수변 도구', '확장용 견본. 지름 34.4cm, 펼친 상태의 입체 주름과 둥근 손잡이.',
    (_, p) => foldingBucket(p), { module: 'equipment', inUse: false, assetCoordinates: true,
      points: [{ name: 'grip', xyz: [0, .397, -.05] }], collision: '바닥 배치 시 반지름 0.17m' }),
]
