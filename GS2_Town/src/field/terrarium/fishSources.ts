// tools/prepare-aquarium.mjs로 생성. 원본별 작가, 출처와 이용 조건은 public/fish/LICENSE.txt에 수록.
const sources:[string,number,string,string,string][]=[
 ["silver",4101,"ffish.asia / floraZia.com","https://sketchfab.com/3d-models/zacco-platypus-b1ddc3a76994493b91204b287bba569c","オイカワ Zacco platypus"],
 ["horse",4102,"Rigsters","https://sketchfab.com/3d-models/seahorse-2651aa6a55944f34abdd12f29dcf99a2","Seahorse"],
 ["tang",4103,"bronze82","https://sketchfab.com/3d-models/bluetang-d06263fcde564bbc90af26a914d18b44","BlueTang"],
 ["clown",4104,"Bindestrek","https://sketchfab.com/3d-models/clownfish-ba24a46bfa464cd2b59f5f6fcb718ad5","Clownfish"],
 ["piranha",4105,"Julian Johnson-Mortimer","https://sketchfab.com/3d-models/piranha-cde3fbf23ed64366b5eb953a0bb27510","Piranha"],
 ["ray",4106,"ffish.asia / floraZia.com","https://sketchfab.com/3d-models/red-stingray-dasyatis-akajei-493bf6de7b89426a8c82f559d35d9df9","アカエイ Red stingray, Dasyatis akajei"],
 ["puffer",4107,"ffish.asia / floraZia.com","https://sketchfab.com/3d-models/grass-puffer-takifugu-niphobles-12385c7b9f434a7b9d4023f581cb6faa","クサフグ Grass Puffer, Takifugu niphobles"],
 ["shark",4108,"Michael Janes-Villiard","https://sketchfab.com/3d-models/whale-shark-9cdd9a151ff04a3b9228f66a2e00b1f4","Whale shark"]
]
export const importedFish=Object.fromEntries(sources.map(([key,id])=>[key,id]))
export const fishCredits=new Map(sources.map(([key,,artist,url])=>[key,{artist,url,cc0:false}]))
