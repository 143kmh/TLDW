const { app, BrowserWindow, Menu, protocol, session, shell, dialog } = require('electron')
const path = require('node:path')
const fs = require('node:fs/promises')
const root = path.join(__dirname, 'www')
// Only an existing local library UUID may be selected on launch.
const replayId=process.argv.find(arg=>/^--replay-id=[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(arg))
const home='tldw://local/app/'+(replayId ? replayId.slice('--replay-id='.length) : 'upload')
const title = 'TLDW — teamo loh demo viewer'
app.setName('TLDW')
app.setAppUserModelId('TLDW.DemoViewer')
app.enableSandbox()
protocol.registerSchemesAsPrivileged([{ scheme:'tldw', privileges:{
  standard:true, secure:true, supportFetchAPI:true, corsEnabled:true, stream:true
} }])
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml',
  '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'}
const csp = "default-src 'self'; connect-src 'self' blob: https://replays.cs2d.app; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://replays.cs2d.app; media-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'"
async function serve(request) {
  try {
    const url = new URL(request.url)
    if(url.host !== 'local' || request.method !== 'GET') return new Response(null,{status:403})
    let name = decodeURIComponent(url.pathname).slice(1)
    if(!name || /^(app|library|project|privacy|tournaments)(\/|$)/.test(name)) name='index.html'
    if(!/^[a-zA-Z0-9_./@+-]+$/.test(name) || name.split('/').some(s=>s==='..'||!s)) return new Response(null,{status:400})
    const data = await fs.readFile(path.join(root,name))
    return new Response(data,{headers:{'Content-Type':types[path.extname(name)]||'application/octet-stream',
      'Content-Security-Policy':csp, 'X-Content-Type-Options':'nosniff'}})
  } catch { return new Response(null,{status:404}) }
}
let win
function launch() {
  protocol.handle('tldw',serve)
  Menu.setApplicationMenu(null)
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((_contents, permission,cb)=>cb(permission==='fullscreen'||permission==='clipboard-sanitized-write'))
  ses.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(req,done)=>{
    const url = new URL(req.url)
    done({cancel: url.origin!=='https://replays.cs2d.app' || !['GET','OPTIONS'].includes(req.method)})
  })
  win = new BrowserWindow({title, width:1440,height:960,minWidth:960,minHeight:650,
    backgroundColor:'#07080c', show:false, icon:path.join(__dirname,'icon.png'),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false}})
  require('./updates.cjs').install(win)
  win.on('page-title-updated',e=>e.preventDefault())
  win.once('ready-to-show',()=>win.show())
  win.webContents.setWindowOpenHandler(({url})=>{
    if(/^https:\/\/(github\.com|zenojunior\.com|crates\.io|www\.npmjs\.com)\//.test(url)) void shell.openExternal(url)
    return {action:'deny'}
  })
  win.webContents.on('will-navigate',(e,url)=>{if(!url.startsWith('tldw://local/'))e.preventDefault()})
  win.webContents.on('before-input-event',(e,input)=>{
    if(input.type!=='keyDown'||input.isAutoRepeat)return
    if(input.key==='F11'){e.preventDefault(); win.setFullScreen(!win.isFullScreen())}
    if(input.key==='Escape'&&win.isFullScreen())win.setFullScreen(false)
  })
  win.loadURL(home).catch(e=>{dialog.showErrorBox('TLDW',e.message);app.quit()})
}
if(!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}})
  app.on('window-all-closed',()=>app.quit())
  app.whenReady().then(launch)
}
