'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const other=path.resolve(process.argv[2]||path.join(root,'bench','重建核验','源代码'))
const A=require('../src/archive.cjs')
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const info=f=>read(path.join(other,'bench',f))
const app='release/编辑器/程序文件/resources/app'
let sourceFiles=0
function check(dir){
 for(const item of fs.readdirSync(path.join(root,dir))){
   const f=path.join(dir,item)
   if(fs.statSync(path.join(root,f)).isDirectory())check(f)
   else{
    assert.equal(A.digest(fs.readFileSync(path.join(root,f))),A.digest(fs.readFileSync(path.join(other,f))),f)
    sourceFiles++
   }
 }
}
check(app)
const rerun=info('studio-report.json')
assert.deepEqual(rerun,read(path.join(root,'bench/studio-report.json')))
const tap=fs.readFileSync(path.join(other,'bench/core.tap'),'utf8')
assert(tap.includes('# pass 18')&&tap.includes('# fail 0'))
const player=[]
for(const k of ['short','shape','case3','motion']){
 const result=info('player-'+k+'.json')
 assert(result.ok&&result.playback.controls&&result.playback.complete)
 const ref=read(path.join(root,'bench',k+'.check.json'))
 const re=info(k+'.check.json')
 assert.equal(re.videoSha,ref.videoSha)
 assert.equal(re.mixSha,ref.mixSha)
 assert.deepEqual(result.checks.map(s=>s.sha256),ref.samples.map(s=>s.sha256))
 player.push({case:k,checks:result.checks.length,videoSha256:re.videoSha,mixSha256:re.mixSha,playedToEndMs:result.playback.end,playbackElapsedMs:result.playback.elapsedMs})
}
const names=['case1','case2','case3','case4','short','shape','converted','hd','motion']
for(const k of names){
 const ref=read(path.join(root,'bench',k+'.check.json'))
 const re=info(k+'.check.json')
 assert.equal(re.videoSha,ref.videoSha,'视频不一致 '+k)
 assert.equal(re.mixSha,ref.mixSha,'混音不一致 '+k)
}
const result={method:'独立目录复建，输入为交付源码、相邻编辑器的打包资源与依赖。重编译启动器和播放器，再运行 retest.ps1。以导出视频、混音和逐帧像素进行交叉比较。',identicalApplicationFiles:sourceFiles,tests:18,studioChecks:rerun.results.length,errors:rerun.errors,player,identicalVideoAndWav:names}
fs.writeFileSync(path.join(root,'bench','rebuild.json'),JSON.stringify(result,null,2))
console.log(sourceFiles,'项文件相同，',names.length,'组视频与声音一致，',player.length,'个单文件试放完成')

