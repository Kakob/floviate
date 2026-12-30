// Classic worker: MediaPipe loads its same-origin WASM factory via importScripts.
// Keep the SDK and detector configuration identical to the direct fallback.
'use strict'
let tracker
self.onmessage = async ({data}) => {
  const {frame, time, solo} = data
  try {
    if (!frame) {
      const canvas = new OffscreenCanvas(1, 1)
      if (!canvas.getContext('webgl2')) throw Error('No worker WebGL')
      const {createTracker} = await import('./hands.js?v=1')
      tracker = await createTracker(new AbortController().signal, solo, canvas)
      self.postMessage({ready:true})
      return
    }
    const {landmarks} = tracker.detectForVideo(frame, time)
    self.postMessage({landmarks})
  } catch {
    self.postMessage({failed:true})
  } finally {
    frame?.close()
  }
}
