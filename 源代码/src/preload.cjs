const {contextBridge,ipcRenderer}=require('electron')
const channels=['boot','save','open','recover','autosave','import','replace','audio','prepare','video','frame','finish','exe','cancel','discard','showFile','quit','dirty','providers','configure','models','chat','connect','inputFolder','relink','initial','docs']
const bridge=Object.fromEntries(channels.map(k=>[k,(...args)=>ipcRenderer.invoke(k,...args)]))
for(const k of ['progress','closing','loadFile','external']){
 bridge['on'+k]=(cb)=>ipcRenderer.on(k,(_e,data)=>cb(data))
}
bridge.respond=(id,d)=>ipcRenderer.send('external-reply',id,d)
contextBridge.exposeInMainWorld('desktop',bridge)
