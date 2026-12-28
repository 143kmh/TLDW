import type { VoiceData } from '@/viewer/domain/schema'

// Compare speech activity in 100 ms bins, not raw waveforms: the two captures
// often use different codecs, microphone levels and noise suppression.
export function voiceEnvelope(v:VoiceData, zero:number, duration:number) {
  const env=new Float32Array(Math.ceil(duration*10)+1)
  for (const tr of v.tracks) for(const p of tr.packets) {
    const i=Math.floor(10*(p.tick/(v.tickRate||64)-zero))
    if (i>=0 && i<env.length) env[i]=Math.max(env[i],p.level==null||p.level>=0?1:Math.max(0,Math.min(1,(p.level+58)/38)))
  }
  return env
}
export function alignSpeech(samples:Float32Array, env:Float32Array):number|null {
  const n=Math.floor(samples.length/800)
  if (n<120 || env.length<120) return null
  const energy=new Float32Array(n)
  for(let i=0;i<n;i++){
    let square=0
    for(let j=800*i;j<800*i+800;j++) square+=samples[j]*samples[j]
    energy[i]=10*Math.log10(1e-9+square/800)
  }
  const sorted=energy.slice().sort()
  const high=sorted[Math.floor(n*.97)], low=Math.max(sorted[Math.floor(n*.18)],high-35)
  if(high-low<6)return null
  for(let i=0;i<n;i++) energy[i]=Math.max(0,Math.min(1,(energy[i]-low)/(high-low)))
  // Search the entire recording in coarse steps, then refine around the best peak.
  const group=(a:Float32Array,k:number)=>{
    const out=new Float32Array(Math.floor(a.length/k))
    for(let i=0;i<out.length*k;i++)out[Math.floor(i/k)]+=a[i]/k
    return out
  }
  function score(a:Float32Array,b:Float32Array,offset:number) {
    const start=Math.max(0,-offset), end=Math.min(a.length,b.length-offset), count=end-start
    const total=Math.min(a.length,b.length)
    if(count<total*.45)return -1
    let x=0,y=0,xx=0,yy=0,xy=0
    for(let i=start;i<end;i++){
      const u=a[i],z=b[i+offset]
      x+=u;y+=z;xx+=u*u;yy+=z*z;xy+=u*z
    }
    if(xx-x*x/count<0.001*count || yy-y*y/count<0.001*count)return -1
    return (xy-x*y/count)/Math.sqrt((xx-x*x/count)*(yy-y*y/count))*Math.sqrt(count/total)
  }
  const k=Math.max(5,Math.ceil(Math.max(env.length,energy.length)/10000))
  const a=group(env,k), b=group(energy,k)
  let win=-1, peak=0
  const scores=[]
  for(let off=1-a.length;off<b.length;off++){
    const s=score(a,b,off)
    scores.push([s,off])
    if(s>win){win=s;peak=off}
  }
  if(win<.29 || scores.some(([s,o])=>Math.abs(o-peak)>3 && s>win-.07))return null
  let best=-1, shift=0
  for(let i=peak*k-k;i<=peak*k+k;i++){
    const s=score(env,energy,i)
    if(s>best){best=s;shift=i}
  }
  return best>.24 ? shift/10 : null
}
