'use strict'
const path=require('node:path')
module.exports=async function screenshots({wc,run,shot,delay,poll,dialog,win,bench}){
 const open=async f=>{
  dialog.showOpenDialog=async()=>({filePaths:[path.join(bench,f)],canceled:false})
  await run("openFile().then(()=>true)")
 }
 async function snap(name,code){
  if(code)await run('(()=>{'+code+';return true})()')
  await run("$('#toasts').replaceChildren();true")
  await delay(400);await shot('help-'+name)
 }
 await snap('main')
 await snap('templates',"templates()")
 await run("$('#dialog').finish('cancel');true")
 await open('ui-short.zhp')
 await snap('cell',"jump(5300);selectObject('p1.clinic.c02')")
 await snap('move',"chooseEvent('ev02')")
 await snap('sound',"chooseClip('clip02');U.kind='audio';leftPanel()")
 await open('shape.zhp');await snap('shape',"jump(5400);selectObject('p1.clinic')")
 await open('dock-packed.zhp');await snap('dock',"jump(6100);U.assetTab='personal';leftPanel();selectObject('p1.ward.c01')")
 await open('case3.zhp');await snap('animation',"jump(18000);chooseEvent(P().events.find(e=>e.atMs>14100&&e.atMs<20000)?.id,false,false)")
 await open('case4.zhp');await snap('notice',"jump(14000);U.tab='layers';leftPanel()")
 await snap('export',"exportFile()")
 await run("$('#dialog').finish('cancel');true")
 await open('case2.zhp');win.setContentSize(1180,720)
 await snap('compact',"jump(9900);selectObject('p1.ward.c03')")
 console.log('Saved help screens')
}
