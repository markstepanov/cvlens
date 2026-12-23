const {DatabaseSync}=require('node:sqlite')
const crypto=require('node:crypto')
process.umask(0o077)
const db=new DatabaseSync('/data/cv.db')
db.exec(`PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS users(login TEXT PRIMARY KEY,hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('admin','user')));
CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY,analysis TEXT,rewrite TEXT);`)
function hash(password,salt=crypto.randomBytes(16).toString('hex')){
 return salt+':'+crypto.scryptSync(password,salt,64,{N:32768,maxmem:64*1024*1024}).toString('hex')
}
function matches(password,value){
 const candidate=hash(password,value.split(':')[0])
 return crypto.timingSafeEqual(Buffer.from(candidate),Buffer.from(value))
}
module.exports={db,hash,matches}
if(require.main===module){
 const reset=process.argv[2]==='reset'
 const pw=crypto.randomBytes(18).toString('base64url')
 const result=db.prepare('INSERT INTO users VALUES(?,?,?) ON CONFLICT(login) DO '+(reset?'UPDATE SET hash=excluded.hash': 'NOTHING')).run('admin',hash(pw),'admin')
 console.log(result.changes?'Логин: admin\nПароль: '+pw+'\nСохраните пароль. Повторно он не выводится.':'Администратор уже создан. Используйте сохранённый пароль.')
}
