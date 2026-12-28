// 독립 HTML에서는 로컬 파일 모듈을 따로 불러오지 않는다. 글꼴과 이용 조건도 내장한다.
import { readFile, writeFile } from 'node:fs/promises'
const read = name => readFile(name,'utf8')
const html = await read('dist/index.html')
const bundle = html.match(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/)
const css = html.match(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/)
if (!bundle || !css) throw new Error('Vite 출력 경로를 확인하세요.')
const js = await read('dist/'+bundle[1])
const styles = await read('dist/'+css[1])
const notices = ['three', '@fontsource/jua', '@fontsource-variable/nunito']
const legal = (await Promise.all(notices.map(async pkg =>
  pkg + '  ' + JSON.parse(await read('node_modules/'+pkg+'/package.json')).version+'\n'+await read('node_modules/'+pkg+'/LICENSE')
))).join('\n\n')
const file = html
  .replace(css[0], () => '<style>'+styles+'</style>')
  .replace(bundle[0], () => '<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace('</body>', () => '<template id="third-party-licenses"><pre>'+legal.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></template>\n</body>')
if(/(?:src|href)=["']\.\/assets\//.test(file)) throw new Error('HTML에 묶이지 않은 리소스가 있습니다.')
await Promise.all([
  writeFile('dist/THIRD_PARTY_NOTICES.txt',legal),
  writeFile('THIRD_PARTY_NOTICES.txt',legal),
  writeFile('그로잉스타즈2.html',file)
])
console.log('오프라인 실행 파일 그로잉스타즈2.html ('+Math.round(Buffer.byteLength(file)/1024)+' KB)')
