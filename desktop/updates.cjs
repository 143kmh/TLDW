// Only the main process selects the repository, asset, path and digest.
// The renderer cannot supply a URL or launch an installer.
const { createHash } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const repo = '143kmh/TLDW'
const api = 'https://api.github.com/repos/'+repo+'/releases/latest'
const version = require('./package.json').version
const headers={'User-Agent':'TLDW/'+version,Accept:'application/vnd.github+json'}

function select(release,platform,current=version) {
  if(release.draft||release.prerelease||!/^v\d+\.\d+\.\d+$/.test(release.tag_name))throw Error('Unexpected version')
  const tag=release.tag_name.slice(1)
  const a=tag.split('.').map(Number),b=current.split('.').map(Number)
  const diff=a.findIndex((n,i)=>n!==b[i])
  if(diff<0||a[diff]<b[diff])return null
  const name='TLDW-'+tag+(platform==='win32'?'-Setup-x64.exe':'-Linux-x64.tar.gz')
  const asset=release.assets.find(f=>f.name===name)
  const url='https://github.com/'+repo+'/releases/download/v'+tag+'/'+name
  if(!asset||asset.browser_download_url!==url||!/^sha256:[0-9a-f]{64}$/.test(asset.digest)||
     !Number.isSafeInteger(asset.size)||asset.size<1||asset.size>750*1024*1024)throw Error('Invalid release metadata')
  return {tag,name,url,digest:asset.digest,size:asset.size}
}

async function latest(){
  const response=await fetch(api,{headers,redirect:'error',signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error('GitHub '+response.status)
  return response.json()
}

async function download(asset, destination,report) {
  const url=new URL(asset.url)
  const signal=AbortSignal.timeout(15*60*1000)
  let res=await fetch(url,{redirect:'manual',signal})
  if(res.status===302){
    const to=new URL(res.headers.get('location'))
    if(to.protocol!=='https:'||!['release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(to.hostname))throw Error('Unexpected host')
    res=await fetch(to,{redirect:'error',signal})
  }
  if(!res.ok||!res.body)throw Error('Download unavailable')
  const dir=await fs.mkdtemp(path.join(destination,'TLDW-'))
  const temp=path.join(dir,'update.part'), final=path.join(dir,asset.name)
  const hash=createHash('sha256')
  let pos=0,last=-1
  try{
    const handle=await fs.open(temp,'wx')
    try{
      for await(const block of res.body) {
        pos+=block.length
        if(pos>asset.size)throw Error('Size mismatch')
        hash.update(block)
        await handle.writeFile(block)
        const pct=Math.floor(100*pos/asset.size)
        if(pct!==last){last=pct;report(pct)}
      }
    }finally{await handle.close()}
    if(pos!==asset.size||'sha256:'+hash.digest('hex')!==asset.digest)throw Error('Failed verification')
    await fs.rename(temp,final)
    return final
  }catch(e){
    await fs.unlink(temp).catch(()=>{})
    await fs.rmdir(dir).catch(()=>{})
    throw e
  }
}

function install(win) {
  const {app,ipcMain,shell}=require('electron')
  let available=null,downloading=false,checking=null
  function trusted(event){
    return event.sender===win.webContents && event.senderFrame===win.webContents.mainFrame &&
      event.senderFrame.url.startsWith('tldw://local/')
  }
  ipcMain.handle('release-check',async e=>{
    if(!trusted(e))throw Error('Wrong origin')
    if(!checking)checking=latest().then(raw=>select(raw,process.platform)).finally(()=>{checking=null})
    available=await checking
    return available?{version:available.tag,size:available.size}:null
  })
  ipcMain.handle('release-download',async e=>{
    if(!trusted(e)||!available||downloading)throw Error('No release')
    downloading=true
    try{
      const file=await download(available,app.getPath('downloads'),n=>{
        if(!win.isDestroyed())win.webContents.send('release-progress',n)
      })
      shell.showItemInFolder(file)
      return path.basename(file)
    }finally{downloading=false}
  })
}
module.exports={install,select,latest,download}
