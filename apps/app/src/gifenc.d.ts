declare module 'gifenc' {
 export function GIFEncoder():{writeFrame(p:Uint8Array,w:number,h:number,o:object):void;finish():void;bytes():Uint8Array}
 export function quantize(data:Uint8ClampedArray,n:number):number[][]
 export function applyPalette(data:Uint8ClampedArray,p:number[][]):Uint8Array
}
