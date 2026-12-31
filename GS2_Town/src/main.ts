import './common.css'
let page=location.pathname.replace(/\/$/,'')
const app=document.querySelector('#app')!
async function mount(){
 const online=document.documentElement.hasAttribute('data-online')
 const demo=!online&&document.documentElement.hasAttribute('data-demo')
 if(online){
  const {enter}=await import('./sign-in')
  const slot=await enter(page)
  document.documentElement.dataset.slot=slot
  if(page===''||page==='/student'||page==='/index.html')page='/student'
  // 지도 모듈이 처음 읽는 학급 키를 고정한다.
  history.replaceState(null,'',location.pathname+'?room=stars'+(page==='/teacher'?location.hash:''))
 }else if(demo&&['/teacher','/tv','/student'].includes(page)){
  const query=new URLSearchParams(location.search)
  query.set('room','stars')
  history.replaceState(null,'',page+'?'+query)
 }
 switch(page){
  case '/assets-lab':document.title='3D 에셋 도감 · 그로잉스타즈 2';return (await import('./catalog')).start()
  case '/student':document.title='학생 · 그로잉스타즈 2';return (await import('./student')).start()
  case '/teacher':{
   document.title='교사 · 그로잉스타즈 2'
   const query=new URLSearchParams(location.search)
   if(online||!demo&&query.get('room')==='stars'&&query.get('view')==='admin')
    return (await import('./admin')).start()
   return (await import('./teacher')).start()
  }
  case '/tv':document.title='교실 TV · 그로잉스타즈 2';return (await import('./tv')).start()
  default:return (await import('./launcher')).start()
 }
}
mount().catch(e=>{console.error(e);app.textContent='화면을 불러오지 못했습니다. 서버 상태를 확인한 후 새로 고쳐 주세요.'})
