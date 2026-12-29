import {cp,mkdir,copyFile,readdir} from 'node:fs/promises'
import {resolve} from 'node:path'

const town=['walk','map','campuses','crossings','railDeck','waterBridges','surfaces','mapPatch','pilotDistrict','lakePlan','daylight'].map(name=>'src/town/'+name+'.ts')
const folders=['server','src/field/shared']

export async function copyServer(cwd){
 await mkdir(resolve(cwd,'src/town'),{recursive:true})
 for(const folder of folders)await cp(folder,resolve(cwd,folder),{recursive:true})
 for(const file of town)await copyFile(file,resolve(cwd,file))
}

export async function serverFiles(){
 const files=[...town]
 for(const folder of folders){
  const entries=await readdir(folder,{recursive:true,withFileTypes:true})
  files.push(...entries.filter(f=>f.isFile()).map(f=>resolve(f.parentPath,f.name)))
 }
 return files.sort()
}
