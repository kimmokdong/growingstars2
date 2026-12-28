import './common.css'
const page=location.pathname.replace(/\/$/,'')
const app=document.querySelector('#app')!
async function mount(){
 switch(page){
  case '/assets-lab':document.title='3D 에셋 도감 · 그로잉스타즈 2';return (await import('./catalog')).start()
  case '/student':document.title='학생 · 그로잉스타즈 2';return (await import('./student')).start()
  case '/teacher':document.title='교사 · 그로잉스타즈 2';return (await import('./teacher')).start()
  case '/tv':document.title='교실 TV · 그로잉스타즈 2';return (await import('./tv')).start()
  default:return (await import('./launcher')).start()
 }
}
mount().catch(e=>{console.error(e);app.textContent='화면을 불러오지 못했습니다. 서버 상태를 확인한 후 새로 고쳐 주세요.'})
