import {cp,mkdir,copyFile,readdir} from 'node:fs/promises'
import {resolve} from 'node:path'

const town=['walk','map','pilotSchoolPlan','campuses','crossings','railDeck','waterBridges','surfaces','mapPatch','pilotDistrict','lakePlan','daylight'].map(name=>'src/town/'+name+'.ts')
const filesToCopy=[...town,'src/river/species.ts']
const folders=['server','src/field/shared']

export async function copyServer(cwd){
 await mkdir(resolve(cwd,'src/town'),{recursive:true})
 await mkdir(resolve(cwd,'src/river'),{recursive:true})
 for(const folder of folders)await cp(folder,resolve(cwd,folder),{recursive:true})
 for(const file of filesToCopy)await copyFile(file,resolve(cwd,file))
}

export async function serverFiles(){
 const files=[...filesToCopy]
 for(const folder of folders){
  const entries=await readdir(folder,{recursive:true,withFileTypes:true})
  files.push(...entries.filter(f=>f.isFile()).map(f=>resolve(f.parentPath,f.name)))
 }
 return files.sort()
}
