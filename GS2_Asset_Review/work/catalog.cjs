const {read,save}=require('./common.cjs')
const data='window.CATALOG='+read('work/picks.json').replace(/</g,'\\u003c')
save('catalog.html',read('work/catalog-layout.html').replace('/*DATA*/',()=>data).replace('/*CATALOG*/',()=>read('work/catalog.js')))
