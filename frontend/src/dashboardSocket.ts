export type CallCommand =
  | { type: 'call.start'; contactId: string }
  | { type: 'call.accept' | 'call.end'; callId: string }

export type CallEvent =
  | { type: 'call.ringing' | 'call.incoming'; callId: string; name: string }
  | { type: 'call.accepted'; callId: string }
  | { type: 'call.ended'; callId: string; message: string }
  | { type: 'call.error'; message: string }

export function connectDashboardSocket(onEvent: (event: CallEvent) => void, onConnection: (connected: boolean) => void) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const socket = new WebSocket(`${protocol}//${window.location.host}/api/ws`)

  function handleMessage(event: MessageEvent<string>) {
    if (event.data === 'ping from backend') {
      console.log('Dashboard WebSocket:', event.data)
      return
    }
    onEvent(JSON.parse(event.data) as CallEvent)
  }

  const onOpen = () => onConnection(true)
  const onClose = () => onConnection(false)
  socket.addEventListener('message', handleMessage)
  socket.addEventListener('open', onOpen)
  socket.addEventListener('close', onClose)

  return {
    send(command: CallCommand) {
      if (socket.readyState !== WebSocket.OPEN) return false
      socket.send(JSON.stringify(command))
      return true
    },
    close() {
      socket.removeEventListener('message', handleMessage)
      socket.removeEventListener('open', onOpen)
      socket.removeEventListener('close', onClose)
      socket.close()
    },
  }
}
