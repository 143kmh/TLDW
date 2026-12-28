<script setup lang="ts">
import {ref,computed,watch,nextTick,onUnmounted} from 'vue'
import {useExternalTrack} from './useExternalTrack'
import type {useReplay} from './useReplay'
import type {VoiceData} from '../domain/schema'
const p=defineProps<{r:ReturnType<typeof useReplay>,id?:string,voice?:VoiceData|null,active?:boolean,three:boolean,hidden:boolean,canvas:()=>HTMLCanvasElement|null}>()
const emit=defineEmits<{range:[v?:number[]],busy:[v:boolean]}>()
const r=p.r
const track=useExternalTrack(p)
const {name,duration,offset,volume,start,end,cursor,preview,message,busy,error,muted}=track
const panel=ref(''), picker=ref<HTMLInputElement>()
const from=ref(0),to=ref(0),fps=ref(12),width=ref(800),progress=ref(-1),failure=ref(''),output=ref(''),size=ref('')
const total=computed(()=>r.timeline.value.duration)
const exporting=computed(()=>progress.value>=0)
function fmt(t:number){
  const d=Math.round(t*10)
  return Math.floor(d/600)+':'+String(Math.floor(d/10)%60).padStart(2,'0')+'.'+d%10
}
function choose(e:Event) {
  const el=e.target as HTMLInputElement,file=el.files?.[0]
  if(!file)return
  el.value=''
  if(!/\.mp3$/i.test(file.name)){error.value='Выберите файл MP3.';return}
  r.pause();track.attach(file,file.name)
}
function discard(){
  if(output.value)URL.revokeObjectURL(output.value)
  output.value='';size.value='';failure.value=''
}
function init(){
  discard()
  from.value=Math.max(0,Math.min(total.value-1,Math.floor(r.currentT.value*10)/10))
  to.value=Math.min(total.value,from.value+6)
}
function toggle(tab:string){
  if(exporting.value)return
  panel.value=panel.value===tab?'':tab
  track.stopPreview()
  if(panel.value){r.pause();if(tab==='gif'&&!to.value)init()}
}
watch([from,to,width,fps],discard)
watch([panel,from,to],()=>emit('range',panel.value==='gif'?[from.value,to.value]:undefined))
watch(r.roundIndex,init)
watch([()=>p.hidden,()=>p.active,()=>p.three],()=>{
 if(p.hidden||p.active===false||p.three&&panel.value==='gif'){cancel();panel.value='';track.stopPreview()}
})
function pin(edge:'from'|'to',value:number){
  if(edge==='from'){
    from.value=Math.max(0,Math.min(total.value-.1,value))
    if(to.value<from.value+.1)to.value=Math.min(total.value,from.value+6)
  }else{
    to.value=Math.min(total.value,Math.max(.1,value))
    if(from.value>to.value-.1)from.value=Math.max(0,to.value-6)
  }
  r.pause();r.seekTime(edge==='from'?from.value:to.value)
}
function trim(edge:'start'|'end',value:number){
  if(edge==='start')start.value=Math.max(0,Math.min(end.value-.05,value))
  else end.value=Math.min(duration.value,Math.max(start.value+.05,value))
  track.scrub(edge==='start'?start.value:end.value)
}
let abort: (()=>void)|undefined
function cancel(){abort?.()}
onUnmounted(()=>{cancel();discard()})
async function render(){
  const source=p.canvas()
  if(!source||!source.width||exporting.value)return
  const old=r.currentT.value, wasPlaying=r.playing.value
  const before=r.roundIndex.value
  const frames=Math.ceil((to.value-from.value)*fps.value)
  if(!frames||frames<0)return
  discard();r.pause();emit('busy',true);progress.value=0
  const frame=document.createElement('canvas')
  const w=frame.width=width.value,h=frame.height=Math.round(w*source.height/source.width)
  const ctx=frame.getContext('2d',{willReadFrequently:true})!
  let worker:Worker|undefined,aborted=false
  try{
    worker=new Worker(new URL('./gif.worker.ts',import.meta.url),{type:'module'})
    for(let i=0;i<frames;i++){
      r.seekTime(from.value+i/fps.value)
      await nextTick()
      if(aborted||r.roundIndex.value!==before||!source.isConnected)break
      ctx.fillStyle='#0b0911';ctx.fillRect(0,0,w,h)
      ctx.drawImage(source,0,0,w,h)
      const pixels=ctx.getImageData(0,0,w,h).data
      const delay=10*(Math.round((i+1)*100/fps.value)-Math.round(i*100/fps.value))
      const result=await new Promise<Blob|null>((resolve,reject)=>{
        abort=()=>{aborted=true;resolve(null)}
        worker!.onmessage=e=>resolve(e.data)
        worker!.onerror=reject
        worker!.postMessage({pixels,w,h,delay,last:i===frames-1},[pixels.buffer])
      })
      if(aborted)break
      progress.value=Math.round((i+1)*100/frames)
      if(result){
        output.value=URL.createObjectURL(result)
        size.value=(result.size/1048576).toFixed(1)+' МБ'
      }
    }
  }catch{failure.value='Ошибка экспорта. Попробуйте уменьшить размер или длительность.'}
  finally{
    abort=undefined;worker?.terminate()
    if(before===r.roundIndex.value){r.seekTime(old);if(wasPlaying&&p.active!==false)r.play()}
    progress.value=-1;emit('busy',false)
  }
}
function saveGif(){
  if(!output.value)return
  const a=document.createElement('a');a.href=output.value
  a.download='TLDW-'+r.replay.value?.map+'-R'+r.currentRoundLabel.value+'-'+from.value.toFixed(1)+'s.gif'
  a.click()
}
</script>
<template>
<div v-show="!hidden" class="tools pointer-events-auto absolute right-4 top-[62px] z-30" @keydown.stop @contextmenu.stop @keydown.esc="exporting?cancel():toggle('')">
  <div class="switches">
    <button :class="{sel:panel==='audio'}" @click="toggle('audio')">{{name?(muted?'○ ':'● '):'+ '}}MP3</button>
    <button :class="{sel:panel==='gif'}" :disabled="three" :title="three?'Для GIF переключитесь на 2D':'Фрагмент раунда'" @click="toggle('gif')">GIF</button>
  </div>
  <section v-if="panel" class="card">
    <div class="row"><strong>{{panel==='audio'?'Звук команды':'GIF из раунда '+r.currentRoundLabel.value}}</strong>
    <button aria-label="Закрыть" :disabled="exporting" @click="toggle('')">✕</button></div>
    <template v-if="panel==='audio'">
      <input ref="picker" aria-label="Файл MP3" class="hidden" type="file" accept=".mp3,audio/mpeg" @change="choose"/>
      <button v-if="!name" class="primary" @click="picker?.click()">Выбрать MP3</button>
      <p v-if="!name">Запись останется на компьютере. При совпадении голосов TLDW автоматически совместит звук с матчем.</p>
      <template v-else>
        <div class="row"><span class="truncate" :title="name">{{name}}</span><button @click="muted=!muted;track.stopPreview();track.sync()">{{muted?'Включить':'Заглушить'}}</button></div>
        <div class="row"><label>Громкость</label><input aria-label="Громкость MP3" type="range" min="0" max="1" step=".01" v-model.number="volume"/><span>{{Math.round(volume*100)}}%</span></div>
        <p>{{message}}</p>
        <fieldset :disabled="busy">
          <div class="row"><button @click="track.audition">{{preview?'Стоп':'▶ Слушать'}}</button><code>{{fmt(cursor)}} / {{fmt(duration)}}</code></div>
          <input aria-label="Момент MP3" type="range" min="0" :max="duration" step=".05" :value="cursor" @input="track.scrub(Number(($event.target as HTMLInputElement).value))"/>
          <button class="primary" @click="track.anchor">Совместить с кадром {{fmt(r.currentT.value)}}</button>
          <div class="row"><label>Сдвиг, сек.</label><button @click="offset=+(offset-.1).toFixed(2)">−0.1</button><input type="number" aria-label="Сдвиг MP3" step=".1" :value="offset" @change="offset=Number(($event.target as HTMLInputElement).value)"/><button @click="offset=+(offset+.1).toFixed(2)">+0.1</button></div>
          <div class="row"><strong>Обрезка</strong><button @click="start=0;end=duration">Сбросить</button></div>
          <div class="row"><button @click="trim('start',cursor)">Начало</button><input aria-label="Начало MP3" type="range" min="0" :max="duration" step=".05" :value="start" @input="trim('start',Number(($event.target as HTMLInputElement).value))"/><code>{{fmt(start)}}</code></div>
          <div class="row"><button @click="trim('end',cursor)">Конец</button><input aria-label="Конец MP3" type="range" min="0" :max="duration" step=".05" :value="end" @input="trim('end',Number(($event.target as HTMLInputElement).value))"/><code>{{fmt(end)}}</code></div>
        </fieldset>
        <p>Обрезка ограничивает воспроизведение. Исходный MP3 не изменится.</p>
        <div class="row"><button @click="picker?.click()">Заменить MP3</button><button @click="track.detach">Отвязать</button></div>
      </template>
      <p v-if="error" class="error">{{error}}</p>
    </template>
    <template v-else>
      <fieldset :disabled="exporting">
        <p>Передвиньте ползунки или выберите кадр на шкале раунда и нажмите «Начало» или «Конец».</p>
        <div class="row"><button @click="pin('from',r.currentT.value)">Начало</button><code>{{fmt(from)}}</code></div>
        <input aria-label="Начало GIF" type="range" min="0" :max="total" :value="from" step=".1" @input="pin('from',Number(($event.target as HTMLInputElement).value))"/>
        <div class="row"><button @click="pin('to',r.currentT.value)">Конец</button><code>{{fmt(to)}}</code></div>
        <input aria-label="Конец GIF" type="range" min="0" :max="total" :value="to" step=".1" @input="pin('to',Number(($event.target as HTMLInputElement).value))"/>
        <div class="row"><select v-model.number="width" aria-label="Ширина GIF"><option v-for="n in [480,800,1080]" :key="n" :value="n">{{n}} px</option></select><select aria-label="Частота GIF" v-model.number="fps"><option v-for="n in [8,12,20]" :key="n" :value="n">{{n}} FPS</option></select><code>{{(to-from).toFixed(1)}} с</code></div>
        <p>В GIF попадёт 2D-карта без панелей и звука.</p>
      </fieldset>
      <button v-if="!exporting&&!output" class="primary" @click="render">Создать GIF</button>
      <template v-if="output"><img class="w-full rounded-md" :src="output" alt="Предпросмотр GIF"/><button class="primary" @click="saveGif">Сохранить GIF · {{size}}</button></template>
      <p v-if="failure" class="error">{{failure}}</p>
    </template>
  </section>
  <teleport to="body"><div v-if="exporting" class="gif-mask tools"><section class="card"><strong>Создаём GIF · {{progress}}%</strong><progress :value="progress" max="100"></progress><button @click="cancel">Отменить</button></section></div></teleport>
</div>
</template>
<style scoped>
.tools{font-size:12px;color:#f5efff;line-height:1.4}
.switches,.row{display:flex;align-items:center;gap:7px;justify-content:space-between}
.switches{justify-content:end}
.tools button,.tools select,.tools input[type=number]{background:#241d36;color:#ecdfff;border:1px solid #493762;border-radius:8px;cursor:pointer;padding:6px 10px;font-weight:550;white-space:nowrap}
.tools button:hover,.tools button.sel{background:#49287e;border-color:#a577ef}
.tools button:disabled,.tools fieldset:disabled{opacity:.5}
.tools button.primary{background:#8441dc;border-color:#a16af1;color:white;width:100%;padding:9px}
.tools button.primary:hover{background:#995cf4}
.card,fieldset{display:flex;flex-direction:column;gap:10px;min-width:0}
.card{width:308px;max-height:calc(100vh - 185px);overflow:auto;background:#14101fee;padding:15px;border:1px solid #453660;border-radius:14px;margin-top:7px;box-shadow:0 14px 40px #03020588;backdrop-filter:blur(16px)}
.tools strong{font-size:14px}
.tools p{color:#bbb1cf}
.tools p.error{color:#ff94ae}
.tools input[type=range],progress{accent-color:#ba8aff;width:100%;min-width:48px;cursor:pointer}
.tools input[type=number]{width:78px;cursor:text}
.tools code{font-size:12px;color:#d4bcff}
.gif-mask{position:fixed;inset:0;z-index:9999;background:#08051299;display:grid;place-items:center}
</style>
