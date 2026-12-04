export function connectDashboardSocket() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const socket = new WebSocket(`${protocol}//${window.location.host}/api/ws`)

  function logMessage(event: MessageEvent) {
    console.log('Dashboard WebSocket:', event.data)
  }

  socket.addEventListener('message', logMessage)

  return () => {
    socket.removeEventListener('message', logMessage)
    socket.close()
  }
}
