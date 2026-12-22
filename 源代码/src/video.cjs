'use strict'
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
class Encoder{
 constructor(binary,filename,settings,audio,report=()=>{}){
   this.binary=binary;this.target=filename;this.report=report
   const {width,height,fps,duration}=settings
   if(![24,25,27,30,50,60].includes(fps)||![width,height].every(x=>Number.isInteger(x)&&x>=128&&x%2===0&&x<=6144)||duration>3600000||duration<1)throw Error('分辨率、时长或帧率无效')
   this.w=width;this.h=height;this.fps=fps;this.total=Math.ceil(duration*fps/1000)
   this.dir=fs.mkdtempSync(path.join(path.dirname(filename),'.zp-render-'))
   this.n=0;this.unique=0;this.lines=['ffconcat version 1.0'];this.cancelled=false
   try{fs.writeFileSync(path.join(this.dir,'audio.wav'),audio)}catch(e){this.clean();throw e}
 }
 frame(at,bytes){
   if(this.cancelled)throw Error('已取消')
   if(!Number.isInteger(at)||at<0||at>=this.total||(this.unique&&at<=this.last)||(!this.unique&&at!==0))throw Error('画面序号无效')
   const b=Buffer.from(bytes)
   if(b.length<24||b.toString('ascii',1,4)!=='PNG'||b.readUInt32BE(16)!==this.w||b.readUInt32BE(20)!==this.h)throw Error('画面文件无效')
   if(this.unique)this.addDuration(at)
   this.last=at
   const f='f'+this.unique+++'.png'
   fs.writeFileSync(path.join(this.dir,f),b)
   this.lines.push('file '+f,'option framerate '+this.fps)
   this.report(.48*at/this.total,'正在绘制第 '+(at+1)+' / '+this.total+' 帧')
 }
 addDuration(end){
    const micros=i=>Math.round(i*1000000/this.fps)
    this.lines.push('duration '+((micros(end)-micros(this.last))/1000000).toFixed(6))
 }
 async finish(){
  if(!this.unique||this.cancelled)throw Error('没有可编码的画面')
  try{
    this.addDuration(this.total)
    this.lines.push('file f'+(this.unique-1)+'.png','option framerate '+this.fps)
    fs.writeFileSync(path.join(this.dir,'list.txt'),this.lines.join('\n')+'\n')
    const params=['-hide_banner','-loglevel','error','-nostdin','-threads','2','-protocol_whitelist','file','-f','concat','-safe','0','-i','list.txt','-i','audio.wav',
     '-map','0:v:0','-map','1:a:0','-vf','fps='+this.fps+':start_time=0:round=near,format=yuv420p',
     '-c:v','libx264','-preset','veryfast','-threads','6','-crf','16','-pix_fmt','yuv420p','-fps_mode','passthrough',
     '-c:a','aac','-ar','48000','-b:a','192k','-af','apad','-t',(this.total/this.fps).toFixed(8),
     '-movflags','+faststart','-progress','pipe:1','-nostats','out.mp4']
    const ps=this.ps=spawn(this.binary,params,{cwd:this.dir,windowsHide:true,stdio:['ignore','pipe','pipe']})
    let err=''
    ps.stderr.on('data',b=>err=(err+b.toString()).slice(-2000))
    this.report(.48,'正在编码 H.264 和 AAC')
    ps.stdout.on('data',b=>{
      const m=b.toString().match(/frame=\s*(\d+)/)
      if(m)this.report(.48+.51*(+m[1])/this.total,'正在编码　'+m[1]+' / '+this.total)
    })
    const [code]=await once(ps,'close')
    if(this.cancelled)throw Error('已取消')
    if(code!==0)throw Error('编码失败 '+err)
    const file=path.join(this.dir,'out.mp4')
    if(!fs.existsSync(file)||fs.statSync(file).size<1000)throw Error('编码器未生成有效文件')
    fs.renameSync(file,this.target)
    this.report(1,'视频已导出')
    return {frames:this.total,unique:this.unique}
  }finally{this.clean()}
 }
 cancel(){
   this.cancelled=true
   if(this.ps)this.ps.kill()
   else this.clean()
 }
 clean(){
   if(!this.dir)return
   const d=path.resolve(this.dir)
   if(path.dirname(d)!==path.resolve(path.dirname(this.target))||!path.basename(d).startsWith('.zp-render-'))throw Error('临时目录无效')
   // Delete this job's own files only. Never follow a user-selected directory recursively.
   if(fs.existsSync(d)){
    for(const f of fs.readdirSync(d))if(/^(f\d+\.png|audio\.wav|out\.mp4|list\.txt)$/.test(f))fs.unlinkSync(path.join(d,f))
    try{fs.rmdirSync(d)}catch{}
   }
   this.dir=null
 }
}
module.exports={Encoder}
