import { GIFEncoder, quantize, applyPalette } from 'gifenc'
const gif=GIFEncoder()
self.onmessage=({data})=>{
  const {pixels,w,h,delay,last}=data
  const palette=quantize(pixels,256)
  gif.writeFrame(applyPalette(pixels,palette),w,h,{palette,delay,repeat:0})
  if(last) {
    gif.finish()
    self.postMessage(new Blob([new Uint8Array(gif.bytes())],{type:'image/gif'}))
  } else self.postMessage(null)
}
