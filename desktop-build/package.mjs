import { readFileSync,writeFileSync,cpSync,mkdirSync } from 'node:fs'
import { resolve,join } from 'node:path'
import {fileURLToPath} from 'node:url'
import * as RE from 'resedit'
import {createPackage, listPackage} from '@electron/asar'
import {NtExecutable,NtExecutableResource} from 'pe-library'
if(!process.argv[2])throw Error('Pass path to extracted Electron for Windows x64')
const base=resolve(process.argv[2])
if(readFileSync(join(base,'version'),'utf8').trim()!=='45.8.2')throw Error('Unexpected Electron version')
const dir=fileURLToPath(new URL('.',import.meta.url))
const out=join(dir,'win-x64')
const app=join(dir,'../desktop')
mkdirSync(out,{recursive:true})
cpSync(base,out,{recursive:true,filter:s=>!/[\\/](electron\.exe|default_app\.asar)$/i.test(s)})
const bin=NtExecutable.from(readFileSync(join(base,'electron.exe')),{ignoreCert:true})
const resources=NtExecutableResource.from(bin)
const icons=RE.Data.IconFile.from(readFileSync(join(app,'TLDW.ico'))).icons.map(i=>i.data)
const groups=RE.Resource.IconGroupEntry.fromEntries(resources.entries)
console.log('icons',groups.map(g=>[g.id,g.lang]))
const first=groups.find(g=>g.id===1)||groups[0]
RE.Resource.IconGroupEntry.replaceIconsForResource(resources.entries,first.id,first.lang,icons)
for(const v of RE.Resource.VersionInfo.fromEntries(resources.entries)){
  v.setFileVersion(0,1,0,0,1033)
  v.setProductVersion(0,1,0,0,1033)
  for(const lang of v.getAllLanguagesForStringValues()){
    v.setStringValues(lang,{ProductName:'TLDW',FileDescription:'TLDW — teamo loh demo viewer',CompanyName:'TLDW',InternalName:'TLDW',OriginalFilename:'TLDW.exe'})
  }
  v.outputToResourceEntries(resources.entries)
}
resources.outputResource(bin)
const exe=join(out,'TLDW.exe')
writeFileSync(exe,new Uint8Array(bin.generate()))
const version=RE.Resource.VersionInfo.fromEntries(NtExecutableResource.from(NtExecutable.from(readFileSync(exe))).entries)[0]
console.log(version.getStringValues(version.getAllLanguagesForStringValues()[0]))
const asar=join(out,'resources','app.asar')
await createPackage(app,asar)
const files=listPackage(asar)
if(!files.some(f=>f.includes('demo_parser_bg-')&&f.endsWith('.wasm'))) throw Error('Missing WASM')
console.log('App files:',files.length)
cpSync(join(dir,'README-RU.txt'),join(out,'README-RU.txt'))
cpSync(join(dir,'NOTICE.txt'),join(out,'NOTICE.txt'))

import {readdirSync} from 'node:fs'
const uninstall = readdirSync(out,{recursive:true,withFileTypes:true}).filter(d=>d.isFile()).map(d=>{
 const name=join(d.parentPath,d.name).slice(out.length+1).replaceAll('/','\\')
 return 'Delete "$INSTDIR\\'+name+'"'
})
writeFileSync(join(dir,'remove-files.nsh'),uninstall.join('\n')+'\n')
