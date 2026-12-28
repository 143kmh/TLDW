import {computed, onUnmounted, ref, watch} from 'vue'
import type { VoiceData } from '@/viewer/domain/schema'
import {forgetTrack,trackStore} from './mp3Store'
import {voiceEnvelope} from './matchAudio'
import type {useReplay} from './useReplay'

export function useExternalTrack(p:{r:ReturnType<typeof useReplay>,id?:string,voice?:VoiceData|null,active?:boolean}){
  const r=p.r
  const a=new Audio()
  const name=ref(''),duration=ref(0),offset=ref(0),volume=ref(.85),start=ref(0),end=ref(0)
  const cursor=ref(0),preview=ref(false),message=ref(''),busy=ref(false),error=ref(''),muted=ref(false)
  const base=computed(()=>{
    const match=r.replay.value
    const first=match?.rounds.find(x=>x.frames.length)
    return ((first?.freezeStartTick??first?.startTick) || 0)/(match?.demoTickRate||64)
  })
  const elapsed=computed(()=>{
    const rd=r.round.value
    return ((rd?.freezeStartTick??rd?.startTick)||0)/(r.replay.value?.demoTickRate||64)-base.value+r.currentT.value
  })
  const target=computed(()=>elapsed.value+offset.value)
  let generation=0, worker:Worker|undefined, url='',ready=false, running=false
  function stopPreview(){preview.value=false;a.pause()}
  function play(){
    if(running||!a.paused)return
    running=true
    a.play().catch(e=>{if(e.name!=='AbortError'){error.value='Нажмите на воспроизведение для включения звука.';preview.value=false}}).finally(()=>{running=false})
  }
  function sync(){
    if(!ready)return
    a.volume=volume.value
    a.muted=muted.value
    if(preview.value&&!r.playing.value&&p.active!==false)return
    preview.value=false
    const t=target.value
    const valid=t>=start.value && t<end.value
    if(!valid||!r.playing.value||p.active===false||muted.value)a.pause()
    cursor.value=Math.max(start.value,Math.min(end.value,t))
    if(!valid)return
    if(Math.abs(a.currentTime-t)>.14&&!a.seeking)a.currentTime=t
    a.playbackRate=Math.max(.25,Math.min(8,r.speed.value))
    if(r.playing.value&&p.active!==false&&!muted.value)play()
  }
  watch([target,r.playing,r.speed,muted,()=>p.active],sync)
  watch(volume,v=>{a.volume=v})
  a.ontimeupdate=()=>{
    if(preview.value){
      cursor.value=a.currentTime
      if(a.currentTime>=end.value)stopPreview()
    }
  }
  a.onended=()=>{preview.value=false}
  function audition(){
    if(preview.value){stopPreview();return}
    r.pause()
    preview.value=true
    if(cursor.value>=end.value||cursor.value<start.value)cursor.value=start.value
    a.currentTime=cursor.value;a.muted=false;a.volume=volume.value;a.playbackRate=1;play()
  }
  function scrub(t:number){
    r.pause();stopPreview()
    cursor.value=t;a.currentTime=t
  }
  function anchor(){
    stopPreview();offset.value=Math.round((cursor.value-elapsed.value)*100)/100
    message.value='Точка синхронизации установлена';sync()
  }
  function save(){
    if(!ready||!p.id)return
    try{
      localStorage.setItem('tldw:mp3:'+p.id,JSON.stringify([name.value,start.value,end.value,offset.value,volume.value,muted.value,message.value]))
    }catch{error.value='Не удалось сохранить настройки дорожки.'}
  }
  watch([start,end,offset,volume,muted,message],save,{flush:'sync'})
  function clear(){
    ++generation;ready=false;worker?.terminate();worker=undefined;busy.value=false
    a.onloadedmetadata=null;a.onerror=null;stopPreview();a.removeAttribute('src');a.load()
    if(url)URL.revokeObjectURL(url)
    url='';name.value='';duration.value=0;cursor.value=0;message.value='';error.value=''
  }
  function detach(){clear();if(p.id)void forgetTrack(p.id).catch(()=>{error.value='Не удалось удалить копию из библиотеки.'})}
  async function align(blob:Blob,token:number){
    const v=p.voice,rounds=r.replay.value?.rounds,last=rounds?.at(-1)
    const fallback='Нет общего звука. Начало MP3 совмещено с началом матча. При необходимости привяжите вручную.'
    if(!v?.tracks?.length||!last){message.value=fallback;return}
    const env=voiceEnvelope(v,base.value,last.endTick/(r.replay.value?.demoTickRate||64)-base.value+4)
    if(!env.some(Boolean)){message.value=fallback;return}
    busy.value=true;message.value='Сопоставляем голоса с записью…'
    try{
      const ctx=new OfflineAudioContext(1,1,8000)
      const buf=await ctx.decodeAudioData(await blob.arrayBuffer())
      if(token!==generation)return
      const samples=buf.getChannelData(0).slice()
      const w=worker=new Worker(new URL('./matchAudio.worker.ts',import.meta.url),{type:'module'})
      const shift=await new Promise<number|null>((resolve,reject)=>{
        w.onmessage=e=>resolve(e.data);w.onerror=reject
        w.postMessage({samples,env},[samples.buffer,env.buffer])
      })
      if(token!==generation)return
      if(shift==null) message.value=fallback
      else {offset.value=shift;message.value='Автосинхронизация по голосам. Проверьте совпадение.'}
    }catch{if(token===generation)message.value=fallback}
    finally{if(token===generation){worker?.terminate();busy.value=false;sync()}}
  }
  function attach(blob:Blob,fileName:string,restore=false){
    clear()
    const token=generation, id=p.id
    busy.value=true
    a.onerror=()=>{clear();error.value='Не удалось прочитать MP3. Проверьте файл.'}
    a.onloadedmetadata=async()=>{
      if(token!==generation)return
      if(!Number.isFinite(a.duration)||!a.duration){clear();error.value='Неизвестная длина MP3.';return}
      let saved
      if(restore&&id)try{saved=JSON.parse(localStorage.getItem('tldw:mp3:'+id)||'null')}catch{}
      duration.value=a.duration
      name.value=saved?.[0]??fileName;start.value=saved?.[1]??0;end.value=saved?.[2]??a.duration
      offset.value=saved?.[3]??0;volume.value=saved?.[4]??.85;muted.value=saved?.[5]??false;message.value=saved?.[6]??''
      ready=true;busy.value=false;sync()
      if(!restore){
        if(id)void trackStore(id,blob).catch(()=>{if(token===generation)error.value='MP3 доступен только до закрытия матча.'})
        await align(blob,token)
        if(token===generation)save()
      }
    }
    url=URL.createObjectURL(blob);a.src=url;a.preload='auto';a.load()
  }
  watch(()=>p.id,async id=>{
    clear();const token=generation
    if(!id)return
    try{
      const blob=await trackStore(id)
      if(blob&&token===generation)attach(blob,'Команда.mp3',true)
    }catch{error.value='Не удалось открыть локальную дорожку.'}
  },{immediate:true})
  onUnmounted(clear)
  return {attach,detach,name,duration,offset,volume,start,end,cursor,preview,message,busy,error,muted,
    audition,scrub,anchor,elapsed,stopPreview,sync}
}
