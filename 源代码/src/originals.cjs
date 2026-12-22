'use strict'
const fs=require('node:fs'),path=require('node:path'),{promisify}=require('node:util')
const execFile=promisify(require('node:child_process').execFile)
const {digest}=require('./archive.cjs')
async function checkInputs(folder,paths){
 const manifest=JSON.parse(fs.readFileSync(path.join(paths.assets,'inputs.json')))
 const results=[]
 for(const row of manifest){
  const f=path.join(folder,row.name)
  if(!fs.existsSync(f)){results.push({...row,ok:false,error:'未找到文件'});continue}
  try{
   const hash=digest(await fs.promises.readFile(f))
   const {stdout}=await execFile(path.join(paths.tools,'ffprobe.exe'),['-loglevel','error','-show_entries','format=duration:stream=codec_name,width,height,avg_frame_rate,sample_rate,channels','-of','json',f],{windowsHide:true,timeout:25000})
   const info=JSON.parse(stdout),v=info.streams.find(s=>s.width),a=info.streams.find(s=>s.sample_rate)
   const ok=hash===row.sha256&&Math.abs(+info.format.duration-row.duration)<.01&&v.width===row.w&&v.height===row.h&&v.avg_frame_rate===row.rate&&a.sample_rate===row.hz&&a.channels===row.channels&&v.codec_name===row.video&&a.codec_name===row.audio
   results.push({...row,actual:hash,actualDuration:+info.format.duration,ok,error:ok?'':'版本或媒体信息不匹配'})
  }catch{results.push({...row,ok:false,error:'文件无法读取或探测失败'})}
 }
 return results
}
module.exports={checkInputs}
