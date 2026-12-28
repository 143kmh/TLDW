const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('tldwUpdates',{
  check:()=>ipcRenderer.invoke('release-check'),
  download:()=>ipcRenderer.invoke('release-download'),
  progress:fn=>{
    const receive=(_,n)=>fn(n)
    ipcRenderer.on('release-progress',receive)
    return ()=>ipcRenderer.removeListener('release-progress',receive)
  }
})
