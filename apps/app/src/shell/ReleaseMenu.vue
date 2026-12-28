<script setup lang="ts">
import {onMounted,onUnmounted,ref,watch} from 'vue'
import {onClickOutside} from '@vueuse/core'
import {useLocalStorage} from '@vueuse/core'
type Release={version:string,size:number}
declare global {
  interface Window {
    tldwUpdates?:{
      check:()=>Promise<Release|null>
      download:()=>Promise<string>
      progress:(cb:(n:number)=>void)=>()=>void
    }
  }
}
const api=window.tldwUpdates
const root=ref<HTMLElement>()
const opened=ref(false),checking=ref(false),progress=ref(-1),result=ref(''),file=ref('')
const update=ref<Release|null>(null)
const automatic=useLocalStorage('tldw:update-check',true)
const last=useLocalStorage('tldw:last-check',0)
onClickOutside(root,()=>opened.value=false)
let unsubscribe:(()=>void)|undefined
async function check(){
  if(!api||checking.value||progress.value>=0)return
  checking.value=true;result.value=''
  try{
    update.value=await api.check()
    result.value=update.value?'':'Установлена актуальная версия.'
    last.value=Date.now()
  }catch{result.value='GitHub недоступен. Попробуйте позже.'}
  finally{checking.value=false}
}
async function download(){
  if(!api||progress.value>=0)return
  result.value='';progress.value=0
  try{
    file.value=await api.download()
    result.value=file.value.endsWith('.exe')?'Файл проверен. Закройте TLDW и запустите установщик из открытой папки.':'Файл проверен. Распакуйте архив в новую папку и запустите TLDW.'
  }catch{result.value='Не удалось скачать или проверить обновление.'}
  finally{progress.value=-1}
}
onMounted(()=>{
  unsubscribe=api?.progress(n=>progress.value=n)
  if(navigator.onLine&&automatic.value&&Date.now()-last.value>=86400000)void check()
})
watch(automatic,on=>{if(on)void check()})
onUnmounted(()=>unsubscribe?.())
</script>
<template>
<div ref="root" v-if="api" class="relative text-xs" @keydown.esc="opened=false">
  <button class="cursor-pointer rounded-lg border border-surge-500/30 bg-surge-500/10 px-3 py-2 font-medium text-surge-300 hover:bg-surge-500/20" @click="opened=!opened">
    {{progress>=0?'Загрузка '+progress+'%':update?'Доступна '+update.version:'Обновления'}} ↓
  </button>
  <div v-if="opened" class="absolute right-0 top-full mt-2 flex w-72 flex-col gap-3 rounded-xl border border-ink-700 bg-ink-850 p-4 shadow-xl">
    <strong class="text-sm">TLDW · 0.2.0</strong>
    <label class="flex cursor-pointer items-center gap-2 text-ink-200"><input type="checkbox" class="accent-violet-500" v-model="automatic"/> Проверять GitHub раз в сутки</label>
    <p v-if="result" class="leading-relaxed text-ink-200">{{result}}</p>
    <button v-if="update&&!file" :disabled="progress>=0" class="cursor-pointer rounded-lg bg-surge-700 py-2 font-medium text-white" @click="download">
      {{progress>=0?'Загрузка '+progress+'%':'Скачать '+update.version+' · '+Math.ceil(update.size/1048576)+' МБ'}}
    </button>
    <button v-if="!file" :disabled="checking||progress>=0" class="cursor-pointer rounded-lg bg-ink-700 py-2 hover:bg-ink-600" @click="check">{{checking?'Проверяем…':'Проверить сейчас'}}</button>
    <a href="https://github.com/143kmh/TLDW/releases" target="_blank" rel="noreferrer" class="text-surge-300">Релизы на GitHub ↗</a>
  </div>
</div>
</template>
