'use strict'
const net=require('node:net'),os=require('node:os')
const {randomUUID}=require('node:crypto')
const prop=(type,description)=>({type,description})
const id=prop('string','变更预览的 ID'),revision=prop('integer','读取到的工程版本')
const startMs=prop('integer','起点毫秒'),endMs=prop('integer','终点毫秒')
const tools=[
 ['project.inspect','读取当前授权工程的页面、对象、版本与选中项'],
 ['assets.list','列出已登记素材和配对，不读取文件路径',{query:prop('string','按 ID 或名称筛选')}],
 ['timeline.query','查询时间段内的事件与声音片段',{startMs,endMs}],
 ['project.propose','校验批量命令并预览。支持 addPage、addObject、resizeGrid、patch、addEvent、addClip、updateEvent、updateClip、removeEvent、removeClip。示例 {"op":"addEvent","event":{"atMs":5000,"name":"揭示","actions":[{"op":"setCell","target":"p1.clinic.c02","patch":{"iconId":"face-06"}}]}}',{revision,commands:{type:'array',items:{type:'object',additionalProperties:true}}},['revision','commands']],
 ['project.apply','提交拟定的变更，由作者在编辑器内确认。重复提交不会重复写入。',{id,revision},['id','revision']],
 ['project.undo','经确认撤销一次',{revision},['revision']],
 ['project.save','经确认保存当前工程，路径由作者决定',{revision},['revision']],
 ['preview.seek','定位并返回当前页、活动声音与焦点格',{atMs:startMs},['atMs']],
 ['preview.play','从起点或当前位置播放，可设置终点',{startMs,endMs}],
 ['preview.pause','暂停并读取当前位置'],
 ['assistant.propose','用编辑器里已启用的模型生成计划，需作者确认发送。',{provider:{type:'string',enum:['Claude','Gemini','DeepSeek','GPT']},prompt:prop('string','创作指令')},['provider','prompt']]
].map(([name,description,properties={},required=[]])=>({name,description,inputSchema:{type:'object',properties,required,additionalProperties:false}}))
function rpc(msg,call){
 const {id,method,params={}}=msg
 const ok=result=>({jsonrpc:'2.0',id,result})
 const error=(code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
 if(msg.jsonrpc!=='2.0')return error(-32600,'Invalid Request')
 if(method==='initialize')return ok({protocolVersion:['2024-11-05','2025-03-26','2025-06-18','2025-11-25'].includes(params.protocolVersion)?params.protocolVersion:'2025-11-25',capabilities:{tools:{listChanged:false}},serverInfo:{name:'zhapi-studio',version:'1.0.0'}})
 if(method==='ping')return ok({})
 if(method==='tools/list')return ok({tools})
 if(method==='tools/call'){
  const tool=tools.find(t=>t.name===params.name)
  if(!tool)return error(-32602,'未登记的工具')
  const args=params.arguments||{}
  if(tool.inputSchema.required.some(k=>!Object.hasOwn(args,k))||Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k)))return error(-32602,'参数缺失或未知')
  for(const [k,v] of Object.entries(args)){
    const field=tool.inputSchema.properties[k]
    if(field.enum&&!field.enum.includes(v))return error(-32602,'可选参数不匹配 '+k)
    if(field.type==='integer'?!Number.isSafeInteger(v):field.type==='array'?!Array.isArray(v):typeof v!==field.type)return error(-32602,'参数类型不正确 '+k)
  }
  return Promise.resolve().then(()=>call(tool.name,args)).then(x=>ok({content:[{type:'text',text:JSON.stringify(x)}]}),e=>ok({isError:true,content:[{type:'text',text:e.message}]}))
 }
 if(id===undefined)return null
 return error(-32601,'Method not found')
}
class Bridge{
 constructor(win){
  this.win=win;this.enabled=false;this.pending=new Map();this.sockets=new Set()
  require('electron').ipcMain.on('external-reply',(e,id,d)=>{
    if(e.sender!==win.webContents||!this.pending.has(id))return
    const item=this.pending.get(id)
    clearTimeout(item.timer);this.pending.delete(id)
    if(d.error)item.reject(Error(d.error));else item.resolve(d.result)
  })
 }
 call(method,params){
  if(!this.enabled)return Promise.reject(Error('外部连接未启用'))
  return new Promise((resolve,reject)=>{
    const id=randomUUID()
    const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('等待作者确认超时'))},180000)
    this.pending.set(id,{resolve,reject,timer})
    this.win.webContents.send('external',{method,params,id})
  })
 }
 async start(){
  if(this.enabled)return
  const user=os.userInfo().username.replace(/[^a-zA-Z0-9]/g,'_')
  const addr='\\\\.\\pipe\\ZhaPi-Studio-'+user
  this.server=net.createServer(socket=>{
    this.sockets.add(socket)
    let line=''
    socket.setTimeout(210000,()=>socket.destroy())
    socket.setEncoding('utf8')
    socket.on('data',async d=>{
      line+=d
      if(line.length>1024*1024){socket.destroy();return}
      if(!line.includes('\n'))return
      try{
       const request=JSON.parse(line.trim())
       const result=await rpc(request,(name,args)=>this.call(name,args))
       socket.end(JSON.stringify(result)+'\n')
      }catch{socket.end('{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}\n')}
    })
    socket.on('close',()=>this.sockets.delete(socket));socket.on('error',()=>socket.destroy())
  })
  const current=this.server
  await new Promise((resolve,reject)=>{
   const failed=()=>{
     if(this.server===current){this.enabled=false;this.server=null}
     reject(Error('MCP 连接不可用，请检查其他已打开的编辑器是否占用了连接'))
   }
   current.once('error',failed)
   current.listen(addr,()=>{
    current.removeListener('error',failed)
    current.on('error',()=>{if(this.server===current)this.stop()})
    this.enabled=this.server===current
    resolve()
   })
  })

 }
 stop(){
  this.enabled=false
  for(const {reject,timer} of this.pending.values()){clearTimeout(timer);reject(Error('外部连接已断开'))}
  this.pending.clear()
  for(const s of this.sockets)s.destroy()
  this.server?.close();this.server=null
 }
}
module.exports={Bridge,rpc,tools}
