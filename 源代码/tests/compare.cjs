'use strict'
const fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path'),assert=require('node:assert/strict')
const A=require('../src/archive.cjs')
const root=path.resolve(__dirname,'..')
process.chdir(path.join(root,'bench'))
const read=f=>fs.readFileSync(f)
const json=f=>JSON.parse(read(f))
const ff=(f,params=[])=>cp.execFileSync(path.join(root,'vendor','ffmpeg.exe'),['-v','error','-i',f,'-an',...params,'-fps_mode','passthrough','-pix_fmt','rgba','-f','rawvideo','pipe:1'],{windowsHide:true,maxBuffer:48*1024*1024})
const all=[]
for(const k of ['short','shape']){
 const exp=k==='short'?'ui-short':k
 const v=json(k+'.check.json'),preview=json('preview-'+k+'.json'),player=json('player-'+k+'.json')
 const exe=exp+'.exe',movie=exp+'.mp4',story=A.readPlayer(exe),cls=v.settings
 assert.equal(digestVideo(movie),v.videoSha)
 assert.equal(player.audioMs,cls.duration)
 assert(player.ok&&player.playedMs>200)
 assert(player.playback?.complete&&player.playback.controls)
 assert.equal(player.playback.end,cls.duration)
 assert.equal(A.digest(story.files.get('story.wav')),v.mixSha)
 const q={key:k,checks:[],mixPCM:v.mixSha,playerMs:player.playedMs,continuous:player.playback,mediaMs:player.audioMs,exeSHA256:A.digest(read(exe)),mp4SHA256:v.videoSha,projectSHA256:A.digest(read(exp+'.zhp')),assetCount:story.files.size,onlyExe:true}
 const isolated=path.resolve('offline',k)
 assert.deepEqual(fs.readdirSync(isolated),['示例 播放器.exe'])
 assert.equal(A.digest(read(path.join(isolated,'示例 播放器.exe'))),q.exeSHA256)
 const items=preview.slice().sort((a,b)=>a.atMs-b.atMs)
 const frameOf=t=>Math.floor(t*cls.fps/1000)
 const stride=cls.width*cls.height*4
 const data=ff(movie,['-vf','select='+items.map(r=>'eq(n\\,'+frameOf(r.atMs)+')').join('+')])
 assert.equal(data.length,items.length*stride)
 for(const [i,m] of items.entries()){
    const a=v.samples.find(s=>s.atMs===m.atMs),b=player.checks.find(s=>s.atMs===m.atMs)
    for(const field of ['page','focus','active','sha256']){
       assert.deepEqual(a[field],m[field]);assert.deepEqual(b[field],m[field])
    }
    const ref=ff('preview-'+k+'-'+m.atMs+'.png')
    assert.equal(A.digest(ref),m.sha256)
    const pixels=data.subarray(stride*i,stride*(i+1))
    let err=0,abs=0
    for(let j=0;j<pixels.length;j++)if((j%4)!==3){const d=pixels[j]-ref[j];err+=d*d;abs+=Math.abs(d)}
    const count=stride*3/4
    const psnr=10*Math.log10(255**2/(err/count))
    assert(psnr>26)
    q.checks.push({...m,encodedFrame:frameOf(m.atMs),rgbaExact:true,maeRGB:+(abs/count).toFixed(4),psnrRGB:+psnr.toFixed(3)})
 }
 all.push(q)
 console.log(k,items.length,'same RGBA / matched WAV, decoded MP4 RGB PSNR',q.checks.map(s=>s.psnrRGB))
}
function digestVideo(file){return A.digest(read(file))}
fs.writeFileSync(path.join(root,'docs','双导出对照.json'),JSON.stringify(all,null,2))

