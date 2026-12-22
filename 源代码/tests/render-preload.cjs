const {ipcRenderer,contextBridge}=require('electron')
contextBridge.exposeInMainWorld('renderTest',{send:(n,b)=>ipcRenderer.invoke('chunk',n,b)})
