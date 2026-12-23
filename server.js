const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto')
const {db,hash,matches}=require('./accounts')
const product=require('./product')
const origin=process.env.ORIGIN
const sessions=new Map(), limits=new Map()
db.prepare('INSERT OR IGNORE INTO config VALUES(1,?,?)').run(fs.readFileSync('prompt.txt','utf8'),fs.readFileSync('guide.txt','utf8'))
db.exec('CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY, prior TEXT)')
db.exec('BEGIN IMMEDIATE')
if(db.prepare("INSERT OR IGNORE INTO migrations SELECT 'guide-v1',rewrite FROM config WHERE id=1").run().changes)
 db.prepare('UPDATE config SET rewrite=? WHERE id=1').run(fs.readFileSync('guide.txt','utf8'))
if(crypto.createHash('sha256').update(db.prepare('SELECT rewrite FROM config WHERE id=1').get().rewrite).digest('hex')==='897f351be513a76268440a7debafa40af2cf59c380b2d8b9293522a53375c3ab')
 db.prepare('UPDATE config SET rewrite=? WHERE id=1').run(fs.readFileSync('guide.txt','utf8'))
db.exec('CREATE TABLE IF NOT EXISTS job_prompt(id INTEGER PRIMARY KEY,text TEXT NOT NULL)')
db.prepare('INSERT OR IGNORE INTO job_prompt VALUES(1,?)').run(fs.readFileSync('jobs.txt','utf8'))
const employerSection='# TOP DOMAIN EMPLOYERS'
if(db.prepare("INSERT OR IGNORE INTO migrations SELECT 'employers-v1',analysis FROM config WHERE id=1").run().changes){
 const prompt=fs.readFileSync('prompt.txt','utf8')
 db.prepare("UPDATE config SET analysis=analysis || ? WHERE id=1 AND instr(analysis,?)=0").run('\n\n'+prompt.slice(prompt.indexOf(employerSection)),employerSection)
}
db.exec('COMMIT')
const prompts=()=>db.prepare('SELECT analysis,rewrite,(SELECT text FROM job_prompt WHERE id=1) AS search FROM config WHERE id=1').get()
const user=login=>db.prepare('SELECT * FROM users WHERE login=?').get(login)
function fail(message,status=400){throw Object.assign(Error(message),{status})}
async function vault(method='GET',key){
 const res=await fetch('http://vault:8200/v1/cv/openai',{method,headers:{'X-Vault-Token':fs.readFileSync('/access/token','utf8'),'Content-Type':'application/json'},body:key?JSON.stringify({key}):undefined,signal:AbortSignal.timeout(6000)})
 if(method==='GET'&&res.status===404)return ''
 if(!res.ok)fail('Vault недоступен',503)
 if(method==='GET')return (await res.json()).data.key
}
async function getKey(){return await vault()||fail('Администратор ещё не добавил ключ OpenAI.')}
const dummy=hash(crypto.randomUUID())
const cookie=(sid,age)=>'cv_session='+sid+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age+(origin.startsWith('https:')?'; Secure':'')
function limit(k,max,window){
 let r=limits.get(k)
 if(!r||r.until<Date.now())limits.set(k,r={until:Date.now()+window,n:0})
 if(++r.n>max)fail('Слишком много запросов. Попробуйте позже.',429)
}
setInterval(()=>{
 for(const [id,s] of sessions)if(s.until<Date.now())sessions.delete(id)
 for(const [k,r] of limits)if(r.until<Date.now())limits.delete(k)
},60000).unref()
async function body(req,max){
 let size=0,parts=[]
 for await(const b of req){size+=b.length;if(size>max)fail('Запрос слишком большой',413);parts.push(b)}
 try{const data=JSON.parse(Buffer.concat(parts));if(data&&typeof data==='object')return data}catch{}
 fail('Неверный формат')
}
const files={'/':'index.html','/ui.js':'ui.js','/viewer.js':'viewer.js','/web.js':'web.js','/export.css':'export.css','/web.css':'web.css','/pdf/pdf.mjs':'pdf/pdf.mjs','/pdf/pdf.worker.mjs':'pdf/pdf.worker.mjs'}
const mime={js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html'}
http.createServer(async(req,res)=>{
 const path=req.url
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data??null))}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Referrer-Policy','no-referrer')
 try{
  if(req.method==='GET'&&path==='/health')return send({ok:true})
  if(req.method==='GET'&&Object.hasOwn(files,path)){
   const file=files[path]
   res.setHeader('Content-Type',mime[file.split('.').pop()]+'; charset=utf-8')
   return res.end(fs.readFileSync('public/'+file))
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')fail('Недопустимый источник запроса',403)
  const sid=req.headers.cookie?.match(/(?:^|; *)cv_session=([a-f0-9]{64})(?:;|$)/)?.[1]
  if(path==='/login'){
   limit(req.socket.remoteAddress,30,60000)
   const {login,password}=await body(req,2048)
   if(typeof login!=='string'||typeof password!=='string')fail('Неверные данные')
   const account=user(login)
   if(!matches(password,account?.hash||dummy)||!account)fail('Неверный логин или пароль',401)
   const token=crypto.randomBytes(32).toString('hex')
   sessions.delete(sid)
   sessions.set(token,{login,role:account.role,hash:account.hash,until:Date.now()+8*3600000,product:product(getKey,prompts)})
   res.setHeader('Set-Cookie',cookie(token,28800))
   return send({login,role:account.role})
  }
  const s=sessions.get(sid)
  if(!s||s.until<Date.now()||s.hash!==user(s.login)?.hash){sessions.delete(sid);fail('Войдите в систему',401)}
  if(path==='/me')return send({login:s.login,role:s.role})
  if(path==='/logout'){sessions.delete(sid);res.setHeader('Set-Cookie',cookie('',0));return send(true)}
  if(path.startsWith('/admin/')){
   if(s.role!=='admin')fail('Нет доступа',403)
   const b=await body(req,300000)
   if(path==='/admin/state')return send({...prompts(),configured:!!await vault(),users:db.prepare('SELECT login,role FROM users ORDER BY login').all()})
   if(path==='/admin/key'){
    if(b.remove===true)await vault('DELETE')
    else{
     if(typeof b.key!=='string'||!/^sk-[\w-]{16,500}$/.test(b.key))fail('Проверьте формат ключа OpenAI')
     await vault('PUT',b.key)
    }
   }else if(path==='/admin/prompts'){
    if([b.analysis,b.rewrite,b.search].some(v=>typeof v!=='string'||!v.trim()||v.length>50000))fail('Заполните все промпты')
    db.prepare('UPDATE config SET analysis=?,rewrite=? WHERE id=1').run(b.analysis,b.rewrite)
    db.prepare('UPDATE job_prompt SET text=? WHERE id=1').run(b.search)
   }else if(path==='/admin/users'){
    if(typeof b.login!=='string'||! /^[a-zA-Z0-9_.@-]{3,64}$/.test(b.login)||typeof b.password!=='string'||b.password.length<12||b.password.length>128)fail('Логин от 3 символов, пароль от 12 до 128')
    if(user(b.login))fail('Этот логин занят')
    db.prepare('INSERT INTO users VALUES(?,?,?)').run(b.login,hash(b.password),'user')
   }else if(path==='/admin/delete'){
    db.prepare("DELETE FROM users WHERE login=? AND role='user'").run(b.login)
    for(const [k,v] of sessions)if(v.login===b.login&&v.role==='user')sessions.delete(k)
   }else fail('Не найдено',404)
   return send(true)
  }
  const action=path.slice(1)
  if(!Object.hasOwn(s.product,action))fail('Не найдено',404)
  if(s.busy)fail('Дождитесь завершения запроса',409)
  limit('u:'+s.login,60,60000)
  s.busy=true
  try{
   const args=await body(req,action==='run'?14500000:30000)
   if(!Array.isArray(args))fail('Некорректный запрос')
   try{return send(await s.product[action](...args))}
   catch(e){if(e.status)throw e;fail(/^[А-ЯЁ]|^OpenAI HTTP/.test(e.message)?e.message:'Не удалось выполнить операцию. Проверьте файл и доступ к OpenAI.')}
  }finally{s.busy=false}
 }catch(e){send({error:e.status?e.message:'Сервис временно недоступен'},e.status||500)}
}).listen(3080,'0.0.0.0')
