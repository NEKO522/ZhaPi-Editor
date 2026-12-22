const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('player',{
  load:()=>ipcRenderer.invoke('load'),
  full:()=>ipcRenderer.send('full'),
  close:()=>ipcRenderer.send('close'),
  checked:result=>ipcRenderer.send('checked',result)
})
