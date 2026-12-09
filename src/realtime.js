// A small WebSocket client with the socket.io calls the components used: emit,
// on, off and disconnect. It reconnects after a dropped connection (API Gateway
// closes idle ones after 10 minutes) and fires 'connect' on every (re)connect.
// Messages emitted while disconnected are sent once it reconnects.

const MAX_RETRY_MS = 10_000

export function connectRealtime(url) {
  const handlers = new Map()
  const pending = []
  let socket
  let retryMs = 500
  let closedByClient = false

  const fire = (event, payload) => handlers.get(event)?.forEach(handler => handler(payload))

  function open() {
    socket = new WebSocket(url)
    socket.onopen = () => {
      retryMs = 500
      pending.splice(0).forEach(message => socket.send(message))
      fire('connect')
    }
    socket.onmessage = ({ data }) => {
      const { event, payload } = JSON.parse(data)
      fire(event, payload)
    }
    socket.onclose = () => {
      if (!closedByClient) {
        setTimeout(open, retryMs)
        retryMs = Math.min(retryMs * 2, MAX_RETRY_MS)
      }
    }
  }

  open()

  return {
    emit(action, payload) {
      const message = JSON.stringify({ action, payload })
      if (socket.readyState === WebSocket.OPEN) socket.send(message)
      else pending.push(message)
    },
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, new Set())
      handlers.get(event).add(handler)
    },
    off(event, handler) {
      handlers.get(event)?.delete(handler)
    },
    disconnect() {
      closedByClient = true
      socket.close()
    }
  }
}

export const realtimeUrl = () =>
  `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`
