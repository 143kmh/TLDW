import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import updates from '../../desktop/updates.cjs'
import {alignSpeech} from '../../apps/app/src/viewer/player/matchAudio.ts'
let seed=21
function noise(){seed=(seed*16807)%2147483647;return seed/2147483647}
const speech=new Float32Array(1200)
for(let i=0;i<speech.length;i+=6)speech.fill(noise()>.68?.85:0,i,i+6)
for(const lag of [71,-37,0]){
 const pcm=new Float32Array(1200*800)
 for(let i=0;i<pcm.length;i++)pcm[i]=(noise()-.5)*((speech[Math.floor(i/800)-lag]||0)+.003)
 assert.equal(alignSpeech(pcm,speech),lag/10)
}
assert.equal(alignSpeech(new Float32Array(800000),speech),null)
assert.equal(alignSpeech(Float32Array.from({length:800000},()=>noise()),speech),null)
console.log('Speech timing OK')
const data=Buffer.from('release asset fixture')
const digest='sha256:'+createHash('sha256').update(data).digest('hex')
const name='TLDW-0.2.1-Setup-x64.exe'
const meta={tag_name:'v0.2.1',assets:[{size:data.length,digest,name,browser_download_url:'https://github.com/143kmh/TLDW/releases/download/v0.2.1/'+name}]}
const asset=updates.select(meta,'win32','0.2.0')
assert.equal(asset.name,name)
assert.equal(updates.select(meta,'win32','0.2.1'),null)
assert.equal(updates.select(meta,'win32','0.10.0'),null)
assert.throws(()=>updates.select(meta,'linux','0.1.0'))
const dir=await mkdtemp(join(tmpdir(),'tldw-test-'))
const original=globalThis.fetch
try{
 globalThis.fetch=async()=>new Response(data)
 const saved=await updates.download(asset,dir,()=>{})
 assert.deepEqual(await readFile(saved),data)
 await assert.rejects(updates.download({...asset,digest:'sha256:'+'0'.repeat(64)},dir,()=>{}),/verification/)
 globalThis.fetch=async()=>Response.redirect('https://example.org',302)
 await assert.rejects(updates.download(asset,dir,()=>{}),/host/)
}finally{globalThis.fetch=original;await rm(dir,{recursive:true,force:true})}
console.log('Updater checks OK')
