// tools/insect-credits.mjs가 GLB 원본 표기에서 추출. public/insects/LICENSE.txt에 전체 제목과 수정 사항 수록.
const originals:[string,string,boolean,string][]=[
 ["07215be55dd34f38aefdf1fbe48f6eb9","Digital Archive of Natural History (DiNArDa)",false,"https://sketchfab.com/3d-models/anoplophora-chinensis-07215be55dd34f38aefdf1fbe48f6eb9"],
 ["11056cd43a844f8abc67831314dfc762","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/grasshopper-oxya-japonica-11056cd43a844f8abc67831314dfc762"],
 ["188f61a191bb4f0b8b8b5e5247e38645","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/large-brown-cicada-g-nigrofuscata-188f61a191bb4f0b8b8b5e5247e38645"],
 ["19b10fb1cc5d4ef390972b6dbddc6991","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/l-japanese-ground-beetle-d-blaptoides-19b10fb1cc5d4ef390972b6dbddc6991"],
 ["20a41658fa284141815977b277a08520","Digital Archive of Natural History (DiNArDa)",false,"https://sketchfab.com/3d-models/melitaea-britomartis-20a41658fa284141815977b277a08520"],
 ["242c1dd3f30843f9a99832cb1efdccc8","pendekar_mouse",false,"https://sketchfab.com/3d-models/bee-242c1dd3f30843f9a99832cb1efdccc8"],
 ["24e49a42c4724ff09dd884cb7db44a57","Digital Archive of Natural History (DiNArDa)",false,"https://sketchfab.com/3d-models/sitophilus-oryzae-24e49a42c4724ff09dd884cb7db44a57"],
 ["27c5c17dab7c4143821a7ecc1bfa2def","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/l-rhinoceros-beetle-t-dichotomus-27c5c17dab7c4143821a7ecc1bfa2def"],
 ["3630fcff2ba04d74be1c4194d592c226","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/longheaded-locust-acrida-cinerea-3630fcff2ba04d74be1c4194d592c226"],
 ["3f386921374241cea9c088b61eec9700","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/orthetrum-albistylum-speciosum-3f386921374241cea9c088b61eec9700"],
 ["4119ac2975e84a659f164b37025c558e","University Libraries at Virginia Tech",false,"https://sketchfab.com/3d-models/tiger-swallowtail-4119ac2975e84a659f164b37025c558e"],
 ["420c247cf177416ba39eee9171919737","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/european-hornet-vespa-crabro-420c247cf177416ba39eee9171919737"],
 ["42541e2242dc40f9928b714aeb3e434b","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/giant-water-bug-kirkaldyia-deyrolli-42541e2242dc40f9928b714aeb3e434b"],
 ["64e742a4b5e54943907595ee75ef41a8","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/water-strider-aquarius-paludum-64e742a4b5e54943907595ee75ef41a8"],
 ["6f651650a2594f2e92a9f2b2f208154f","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/tsuku-tsuku-boshi-cicada-m-opalifera-6f651650a2594f2e92a9f2b2f208154f"],
 ["7b2b1df0b54648c98117f7b1a9609249","Digital Archive of Natural History (DiNArDa)",false,"https://sketchfab.com/3d-models/polyphylla-fullo-7b2b1df0b54648c98117f7b1a9609249"],
 ["83a27b2b104e4f7f8b42c3c8654153db","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/carpenter-bee-xylocopa-appendiculata-83a27b2b104e4f7f8b42c3c8654153db"],
 ["83be3dfb337d4acf9ec71dde66619ec4","Digital Archive of Natural History (DiNArDa)",false,"https://sketchfab.com/3d-models/anthaxia-nitidula-83be3dfb337d4acf9ec71dde66619ec4"],
 ["92d86ba23a814868b52b9a160603bb39","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/drone-beetle-rhomborrhina-japonica-92d86ba23a814868b52b9a160603bb39"],
 ["942948687b7b45a2a55b6591fa6270d0","Digital Archive of Natural History (DiNArDa)",false,"https://sketchfab.com/3d-models/typhaeus-typhoeus-942948687b7b45a2a55b6591fa6270d0"],
 ["95c3db9bf741487d8ef80f6bfb6683f9","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/diving-beetle-c-t-orientalis-95c3db9bf741487d8ef80f6bfb6683f9"],
 ["9b46e54611c543f3aeeacd2580994c34","Ginny Sutton",false,"https://sketchfab.com/3d-models/ladybird-9b46e54611c543f3aeeacd2580994c34"],
 ["a2b49d2142c1498cb91566bd0841200b","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/golden-ringed-dragonfly-a-sieboldii-a2b49d2142c1498cb91566bd0841200b"],
 ["a9bffd4e61f640d0aaec983c408b4c99","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/black-burying-beetles-n-concolor-a9bffd4e61f640d0aaec983c408b4c99"],
 ["aa71ef8982204af19a3a1c4ff3e7da2e","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/water-scorpion-laccotrephes-japonensis-aa71ef8982204af19a3a1c4ff3e7da2e"],
 ["b13a625c2e3b4b6aa26a27711a0cac39","Digital Archive of Natural History (DiNArDa)",false,"https://sketchfab.com/3d-models/cicindela-campestris-b13a625c2e3b4b6aa26a27711a0cac39"],
 ["c682154a95b449b780819a35750208ba","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/l-mountain-oak-longhorned-beetle-c682154a95b449b780819a35750208ba"],
 ["d5b278d3353e4aaf9386e4cca6306df7","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/spined-stick-insects-neohirasea-japonica-d5b278d3353e4aaf9386e4cca6306df7"],
 ["dcd767affcb54b35834fa5297f52f9cb","wattinstitution",false,"https://sketchfab.com/3d-models/polyommatus-icarus-common-blue-dcd767affcb54b35834fa5297f52f9cb"],
 ["e658ed425b1d489190e3bc4ab9c1c353","FifthElement",false,"https://sketchfab.com/3d-models/small-butterfly-e658ed425b1d489190e3bc4ab9c1c353"],
 ["e6cf4080c85747689483b78f88c0cd7d","Digital Archive of Natural History (DiNArDa)",false,"https://sketchfab.com/3d-models/zygaena-filipendulae-e6cf4080c85747689483b78f88c0cd7d"],
 ["e821b05809e54ab18d53b51de529666e","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/m-miyama-stag-beetle-e821b05809e54ab18d53b51de529666e"],
 ["eccb69c46a574d97ba0d755ed5a8b9a7","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/asian-mantis-hierodula-patellifera-eccb69c46a574d97ba0d755ed5a8b9a7"],
 ["f2d648e6bd944cb6814ae2bef9fe00ef","Digital Archive of Natural History (DiNArDa)",false,"https://sketchfab.com/3d-models/rutpela-maculata-f2d648e6bd944cb6814ae2bef9fe00ef"],
 ["fadf83bbabd24da89fc5043c7f621596","ffish.asia / floraZia.com",false,"https://sketchfab.com/3d-models/water-stick-insect-ranatra-chinensis-fadf83bbabd24da89fc5043c7f621596"]
]
export const specimenFiles:Record<string,string>={}
export const credits=new Map<string,{artist:string;cc0:boolean;url:string}>()
for(const [file,artist,cc0,url] of originals){
 const id=file.length===32?'ff-'+file.slice(0,8):file
 specimenFiles[id]=file
 credits.set(id,{artist,cc0,url})
}
