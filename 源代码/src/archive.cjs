'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const digest=buf=>crypto.createHash('sha256').update(buf).digest('hex')
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
const u64=n=>{const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(n));return b}
const magic=Buffer.from('ZHPROJ01')
const tail=Buffer.from('ZHPLEX01')
const safeName=k=>typeof k==='string'&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(?:png|jpg|webp|flac|wav|ttf|txt|ogg|mp3)$/i.test(k)
function pack(data,files){
 const entries=[],parts=[]
 for(const [k,b] of files){
  if(!safeName(k))throw Error('无效的素材编号 '+k)
  entries.push([k,b.length,digest(b)])
  parts.push(b)
 }
 const head=Buffer.from(JSON.stringify({data,entries}))
 return Buffer.concat([magic,u32(head.length),head,...parts])
}
function unpack(b){
 if(b.length<12||!b.subarray(0,8).equals(magic))throw Error('请打开扎啤医院模板工程或模板文件')
 const n=b.readUInt32LE(8)
 if(n>64*1024*1024||n+12>b.length)throw Error('工程头已损坏')
 const {data,entries}=JSON.parse(b.subarray(12,12+n).toString())
 const files=new Map(),bad=[]
 let cursor=12+n
 for(const [k,size,hash] of entries){
  if(!safeName(k)||files.has(k)||!Number.isSafeInteger(size)||size<0||size>b.length-cursor)throw Error('工程素材索引无效')
  const buf=b.subarray(cursor,cursor+size);cursor+=size
  if(digest(buf)===hash)files.set(k,buf)
  else bad.push(k)
 }
 if(cursor!==b.length)throw Error('工程长度与索引不符')
 return {data,files,bad}
}
function readPlayer(filename){
 const fd=fs.openSync(filename,'r')
 try{
  const n=fs.fstatSync(fd).size,b=Buffer.alloc(16)
  fs.readSync(fd,b,0,16,n-16)
  if(!b.subarray(8).equals(tail))throw Error('文件中没有可播放的作品')
  const len=Number(b.readBigUInt64LE(0))
  if(len>n-32||len>1500000000)throw Error('作品文件索引无效')
  const buf=Buffer.allocUnsafe(len)
  if(fs.readSync(fd,buf,0,len,n-16-len)!==len)throw Error('作品文件不完整')
  const obj=unpack(buf)
  if(obj.bad.length)throw Error('播放素材损坏 '+obj.bad.join(', '))
  return obj
 }finally{fs.closeSync(fd)}
}
function writeAtomic(filename,bytes){
 const dst=filename+'.'+crypto.randomBytes(6).toString('hex')+'.tmp'
 try{
  const fd=fs.openSync(dst,'wx')
  try{for(const part of Array.isArray(bytes)?bytes:[bytes])fs.writeFileSync(fd,part);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  fs.renameSync(dst,filename)
 }finally{if(fs.existsSync(dst))fs.unlinkSync(dst)}
}
function assetResponse(request,read){
 try{
  const url=new URL(request.url),key=decodeURIComponent(url.pathname.slice(1))
  if(url.hostname!=='asset'||!safeName(key))return new Response(null,{status:404})
  const buf=read(key)
  if(!buf)return new Response(null,{status:404})
  const ext=key.split('.').pop()
  const headers={'Content-Type':({png:'image/png',webp:'image/webp',jpg:'image/jpeg',flac:'audio/flac',wav:'audio/wav',mp3:'audio/mpeg',ogg:'audio/ogg',ttf:'font/ttf'})[ext]||'application/octet-stream','Accept-Ranges':'bytes','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}
  const range=request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
  if(range){
    const start=Number(range[1]),end=range[2]?Math.min(+range[2],buf.length-1):buf.length-1
    if(end<start||start>=buf.length)return new Response(null,{status:416})
    headers['Content-Range']='bytes '+start+'-'+end+'/'+buf.length
    headers['Content-Length']=String(end+1-start)
    return new Response(buf.subarray(start,end+1),{headers,status:206})
  }
  headers['Content-Length']=String(buf.length)
  return new Response(buf,{headers})
 }catch{return new Response(null,{status:404})}
}
function lockWindow(w){
 w.webContents.on('will-navigate',e=>e.preventDefault())
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 w.webContents.on('will-attach-webview',e=>e.preventDefault())
 w.webContents.session.setPermissionRequestHandler((_,__,ask)=>ask(false))
 w.webContents.session.setPermissionCheckHandler(()=>false)
 w.webContents.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_,cb)=>cb({cancel:true}))
}
module.exports={digest,pack,unpack,readPlayer,writeAtomic,assetResponse,safeName,lockWindow,u32,u64,tail}
