import {alignSpeech} from './matchAudio'
self.onmessage=({data})=>self.postMessage(alignSpeech(data.samples,data.env))
