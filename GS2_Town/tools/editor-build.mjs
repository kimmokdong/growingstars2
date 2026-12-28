import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const [layer,plan]=await Promise.all(['../mapping/environment-editor.js','../src/town/environment.json']
 .map(f=>readFile(new URL(f,import.meta.url),'utf8')))
const environment=layer.replace(/\r\n?/g,'\n').replace('__ENVIRONMENT__',()=>plan.trim().replaceAll('<','\\u003c'))
const template=new URL('../mapping/editor.html',import.meta.url)
const output=new URL('../public/building-map.html',import.meta.url)

export function sourceJSON(html){
 const parts=html.split('<script type="application/json" id="source">')
 if(parts.length!==2||!parts[1].includes('</script>'))throw Error('지도 원본을 하나만 찾을 수 있어야 합니다.')
 const raw=parts[1].slice(0,parts[1].indexOf('</script>'))
 const data=JSON.parse(raw)
 if(!Array.isArray(data.buildings)||!data.buildings.length)throw Error('건물 원본이 비어 있습니다.')
 return raw
}

export function rebuild(editor,html){
 const raw=sourceJSON(html)
 if(editor.split('__DATA__').length!==2)throw Error('지도 틀의 원본 위치를 확인해 주세요.')
 // 원본의 공백, 숫자 표기와 이스케이프를 그대로 보존한다.
 const ready=editor.replace(/\r\n?/g,'\n').replace('__DATA__',()=>raw).replace('/* 환경 배치 */',()=>environment)
 if(sourceJSON(ready)!==raw)throw Error('지도 원본이 달라졌습니다.')
 return ready
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [editor,html]=await Promise.all([readFile(template,'utf8'),readFile(output,'utf8')])
 const ready=rebuild(editor,html)
 if(ready!==html)await writeFile(output,ready,'utf8')
 console.log('public/building-map.html · 지도 원본을 그대로 넣었습니다.')
}
