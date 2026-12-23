const el=id=>document.getElementById(id)
async function api(path,data={}){
 const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const v=await r.json()
 if(r.status===401&&!['me','login'].includes(path))location.reload()
 if(!r.ok)throw Error(v.error)
 return v
}
let file,encoded
async function result(path,args){
 const r=await api(path,args)
 if(r?.source!=null){
  encoded=r.pdf?r.source:null
  if(r.pdf)r.source=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
  else file=new File([r.source],file.name,{type:'text/plain'})
 }
 return r
}
const cv={
 pick:()=>new Promise(resolve=>{
  const picker=document.createElement('input')
  picker.type='file';picker.accept='.pdf,.txt'
  picker.oncancel=()=>resolve()
  picker.onchange=()=>{file=picker.files[0];encoded=null;resolve(file?.name)}
  picker.click()
 }),
 async run(){
  if(!file?.size||file.size>10485760||!/[.](pdf|txt)$/i.test(file.name))throw Error('Выберите PDF или TXT до 10 МБ')
  const text=encoded||await new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)
  })
  return result('run',[text,/\.pdf$/i.test(file.name)])
 },
 demo:()=>api('demo',[]),guide:(...a)=>api('guide',a),
 copy:t=>navigator.clipboard.writeText(t),pdf:()=>{window.print();return false}
}
const header=document.querySelector('header'),main=document.querySelector('main')
function enter(v){
 el('gate').hidden=true
 header.hidden=main.hidden=false
 el('identity').textContent=v.login+' · '+v.role
 el('manage').hidden=v.role!=='admin'
}
api('me').then(enter).catch(()=>{})
el('loginForm').onsubmit=async e=>{
 e.preventDefault()
 try{enter(await api('login',Object.fromEntries(new FormData(e.target))));e.target.reset()}
 catch(err){el('authError').textContent=err.message}
}
el('logout').onclick=async()=>{await api('logout');location.reload()}
function tab(id){
 for(const b of document.querySelectorAll('[data-tab]')){
  const active=b.dataset.tab===id
  b.classList.toggle('active',active);el(b.dataset.tab).hidden=!active
 }
 el('adminMsg').textContent=''
}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>tab(b.dataset.tab)
async function settings(initial=false){
 const state=await api('admin/state')
 el('accounts').replaceChildren()
 for(const u of state.users){
  const row=document.createElement('section')
  const name=document.createElement('b'),role=document.createElement('small')
  name.textContent=u.login;role.textContent=u.role
  row.append(name,role)
  if(u.role==='user'){
   const btn=document.createElement('button')
   btn.textContent='Удалить';btn.onclick=()=>confirm('Удалить '+u.login+'?')&&save('delete',{login:u.login})
   row.append(btn)
  }
  el('accounts').append(row)
 }
 el('keyStatus').textContent=state.configured?'Ключ сохранён в Vault':'Ключ ещё не добавлен'
 el('deleteKey').hidden=!state.configured
 if(initial)for(const k of ['analysis','rewrite','search'])el('promptsForm').elements[k].value=state[k]
}
el('manage').onclick=async()=>{
 main.hidden=!main.hidden
 el('adminPanel').hidden=!main.hidden
 el('demo').hidden=main.hidden
 el('manage').textContent=main.hidden?'К резюме':'Администрирование'
 if(main.hidden){tab('usersTab');try{await settings(true)}catch(e){el('adminMsg').textContent=e.message}}
}
async function save(action,data,form){
 try{
  await api('admin/'+action,data)
  if(action!=='prompts')form?.reset()
  await settings()
  el('adminMsg').textContent='Изменения сохранены'
 }catch(e){el('adminMsg').textContent=e.message}
}
for(const [id,action] of Object.entries({addUser:'users',keyForm:'key',promptsForm:'prompts'})){
 el(id).onsubmit=e=>{e.preventDefault();save(action,Object.fromEntries(new FormData(e.target)),e.target)}
}
el('deleteKey').onclick=()=>confirm('Удалить общий ключ OpenAI?')&&save('key',{remove:true})
