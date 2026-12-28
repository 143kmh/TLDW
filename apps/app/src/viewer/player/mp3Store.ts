// Keep recordings outside the shared .cs2dv archive.
export function trackStore(key:string, value?:Blob|null):Promise<Blob|undefined> {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('tldw-audio',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('mp3')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      const db=req.result
      const tx=db.transaction('mp3',value===undefined?'readonly':'readwrite')
      const store=tx.objectStore('mp3')
      const op=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key)
      tx.oncomplete=()=>{db.close();resolve(op.result as Blob|undefined)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}
export function forgetTrack(id:string) {
  localStorage.removeItem('tldw:mp3:'+id)
  return trackStore(id,null)
}
