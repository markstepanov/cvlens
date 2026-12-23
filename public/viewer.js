const demoText=`Алексей Орлов
Technical Support Lead  •  Tashkent, Uzbekistan

EXPERIENCE
Technical Support Lead  /  Logistics SaaS

Responsible for customer support
Reduced first response time from 60 to 2 minutes
Improved SLA performance

SKILLS
SQL, Postman, FMCSA, ELD, HOS`
let cleanup=()=>{}
const tip=document.createElement('div')
tip.id='tip'
tip.hidden=true
document.body.append(tip)
document.addEventListener('scroll',()=>tip.hidden=true,true)
function highlight(sheet,nodes,phrases,found){
 const positions=[]
 let text=''
 function normalize(s,add){
  let result=''
  for(let i=0;i<s.length;i++){
   const c=s[i].normalize('NFKC').toLowerCase().replace(/[\s\u00ad\u200b]/g,'').replace(/[–—‑]/g,'-')
   result+=c
   if(add)for(let j=0;j<c.length;j++)add(i)
  }
  return result
 }
 for(const n of nodes)text+=normalize(n.data,i=>positions.push([n,i]))
 const box=sheet.getBoundingClientRect()
 sheet.querySelectorAll('.hit').forEach(h=>h.remove())
 for(const x of phrases){
  const q=normalize(x.quote||'')
  if(!q)continue
  for(let at=text.indexOf(q);at>=0;at=text.indexOf(q,at+q.length)){
   const end=at+q.length,lines=[]
   for(let i=at;i<end;){
    const [node,start]=positions[i]
    while(i<end&&positions[i][0]===node)i++
    const r=document.createRange()
    r.setStart(node,start);r.setEnd(node,positions[i-1][1]+1)
    for(const b of r.getClientRects()){
     if(!b.width||!b.height)continue
     const prev=lines.at(-1)
     if(prev&&Math.abs(b.top-prev.top)<b.height*0.28&&b.left>=prev.left&&b.left-prev.left-prev.width<b.height){
      prev.width=Math.max(prev.width,b.right-prev.left)
     }else lines.push({left:b.left,top:b.top,width:b.width,height:b.height})
    }
   }
   for(const b of lines){
     found.add(x)
     const h=document.createElement('button')
     h.className='hit '+x.kind
     h.setAttribute('aria-label',x.quote+' — '+x.why)
     Object.assign(h.style,{left:(b.left-box.left)/box.width*100+'%',top:(b.top-box.top)/box.height*100+'%',width:b.width/box.width*100+'%',height:b.height/box.height*100+'%'})
     h.onfocus=h.onmouseenter=()=>{
      const a=h.getBoundingClientRect()
      tip.textContent=x.why||'Нет пояснения'
      tip.hidden=false
      tip.style.left=Math.max(8,Math.min(a.left,innerWidth-350))+'px'
      tip.style.top=(a.top>tip.offsetHeight+12?a.top-tip.offsetHeight-8:a.bottom+8)+'px'
     }
     h.onblur=h.onmouseleave=()=>tip.hidden=true
     sheet.append(h)
   }
  }
 }
}
async function showCV(source,phrases,root=document.getElementById('viewer')){
 cleanup()
 root.innerHTML='<section><h2>Резюме с пометками</h2><span class="weak">Слабая</span><span class="unclear">Нужно уточнить</span><span class="strong">Сильная</span></section><small>Открываем документ…</small><div class="pages"></div>'
 const pages=root.lastChild,status=root.querySelector('small'),found=new Set()
 let task,observer
 cleanup=()=>{tip.hidden=true;observer?.disconnect();task?.destroy()}
 function sheet(){
  const s=document.createElement('div')
  s.className='sheet';pages.append(s);return s
 }
 try{
  if(typeof source==='string'){
   const s=sheet(),pre=document.createElement('pre')
   pre.textContent=source;s.append(pre)
   const draw=()=>highlight(s,[pre.firstChild],phrases,found)
   draw();observer=new ResizeObserver(draw);observer.observe(pre)
  }else{
   const pdf=await import('./pdf/pdf.mjs')
   pdf.GlobalWorkerOptions.workerSrc='./pdf/pdf.worker.mjs'
   if(!root.isConnected)return
   task=pdf.getDocument({data:source,isEvalSupported:false,useSystemFonts:true})
   const doc=await task.promise
   for(let i=1;i<=doc.numPages;i++){
    if(!root.isConnected)return
    status.textContent='Страница '+i+' из '+doc.numPages
    const page=await doc.getPage(i),s=sheet()
    const scale=s.clientWidth/page.getViewport({scale:1}).width
    const viewport=page.getViewport({scale})
    const canvas=document.createElement('canvas'),layer=document.createElement('div')
    const ratio=Math.min(2,Math.sqrt(4000000/(viewport.width*viewport.height)))
    canvas.width=Math.round(viewport.width*ratio);canvas.height=Math.round(viewport.height*ratio)
    layer.className='textLayer'
    layer.style.setProperty('--total-scale-factor',scale*page.userUnit)
    s.append(canvas,layer)
    await page.render({canvas,viewport,transform:[ratio,0,0,ratio,0,0]}).promise
    const tl=new pdf.TextLayer({container:layer,viewport,textContentSource:await page.getTextContent()})
    await tl.render()
    highlight(s,tl.textDivs.map(t=>t.firstChild).filter(n=>n?.nodeType===3),phrases,found)
    layer.remove()
    page.cleanup()
   }
   await task.destroy();task=null
  }
  status.textContent='Подсвечено '+found.size+' из '+phrases.length+' цитат. '+(found.size<phrases.length?'Для остальных нет точного совпадения в текстовом слое. Разбор ниже.':'Наведите курсор на выделенный текст для пояснения.')
 }catch(e){console.error(e);status.textContent='Не удалось полностью отобразить CV. Разбор цитат доступен ниже.'}
}
