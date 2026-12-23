const fs=require('node:fs')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
process.umask(0o077)
fs.chownSync('/data',1000,1000)
async function api(path,data,token){
 const r=await fetch('http://vault:8200/v1/'+path,{method:data?'PUT':'GET',body:data&&JSON.stringify(data),headers:token?{'X-Vault-Token':token}:{},signal:AbortSignal.timeout(10000)})
 if(!r.ok)throw Error(path+' HTTP '+r.status)
 return r.status===204?{}:r.json()
}
async function start(){
 const file='/bootstrap/init.json'
 if(!(await api('sys/init')).initialized){
  if(fs.existsSync(file))throw Error('Vault storage mismatch')
  fs.writeFileSync(file,JSON.stringify(await api('sys/init',{secret_shares:1,secret_threshold:1})),{flag:'wx'})
 }
 const {keys,root_token:root}=JSON.parse(fs.readFileSync(file))
 if((await api('sys/seal-status')).sealed)await api('sys/unseal',{key:keys[0]})
 const mounts=await api('sys/mounts',null,root)
 if(!mounts['cv/'])await api('sys/mounts/cv',{type:'kv',options:{version:'1'}},root)
 await api('sys/policies/acl/cvlens',{policy:'path "cv/openai" { capabilities = ["create","update","read","delete"] }'},root)
 const {auth}=await api('auth/token/create',{policies:['cvlens'],no_default_policy:true,ttl:'2h'},root)
 fs.writeFileSync('/access/tmp',auth.client_token)
 fs.chownSync('/access/tmp',1000,1000)
 fs.renameSync('/access/tmp','/access/token')
 fs.writeFileSync('/tmp/ready','1')
}
;(async()=>{for(;;){
 try{
  await start()
  for(let i=0;i<120;i++){await sleep(30000);if((await api('sys/seal-status')).sealed)break}
 }catch(e){console.error(e.message);await sleep(3000)}
}})()
