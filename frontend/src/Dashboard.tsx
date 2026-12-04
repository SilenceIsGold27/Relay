import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { CallCommand, CallEvent, connectDashboardSocket } from './dashboardSocket'

type Contact = { id: string; name: string; email: string }

type CallAction = 'microphone' | 'camera' | 'share' | 'people'
type PendingCall =
  | { phase: 'starting'; name: string }
  | { phase: 'ringing' | 'incoming'; id: string; name: string }
type DashboardCall = PendingCall | { phase: 'accepted'; id: string; name: string }

async function contactRequest(path = '', options: RequestInit = {}) {
  const response = await fetch(`/api/contacts${path}`, options)
  if (response.status === 401) {
    window.location.replace('/login')
    throw new Error('Please sign in again.')
  }
  if (response.status === 404 && !path && (!options.method || options.method === 'GET')) {
    throw new Error('Contact management is not available yet.')
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(typeof body?.error === 'string' ? body.error : 'Could not complete the contact request.')
  }
  return response
}

function CallIcon({ action }: { action: CallAction }) {
  if (action === 'microphone') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" /></svg>
  }
  if (action === 'camera') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3" /></svg>
  }
  if (action === 'share') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7" /></svg>
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1m2-9a3 3 0 1 0 0-6m1 9a5 5 0 0 1 3 5" /></svg>
}

function CallPreview({ firstName, contactName, onEnd }: { firstName: string; contactName: string; onEnd: () => void }) {
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const initials = firstName.slice(0, 2).toUpperCase()

  return (
    <main className="call-preview-page">
      <header className="call-preview-header">
        <a className="brand call-brand" href="/dashboard" aria-label="Return to Relay dashboard">
          <span className="brand-mark" aria-hidden="true"><span /><span /></span>
          <span>relay</span>
        </a>
        <div className="call-room-heading">
          <strong>Call preview with {contactName}</strong>
          <span><i /> Preview mode</span>
        </div>
        <button className="call-close" type="button" onClick={onEnd} aria-label="Leave call preview">×</button>
      </header>

      <section className="call-preview-main" aria-labelledby="call-title">
        <div className="call-preview-copy">
          <p className="call-kicker"><span /> YOUR ROOM IS READY</p>
          <h1 id="call-title">Make yourself<br /><span>at home.</span></h1>
          <p className="call-preview-description">
            You and {contactName} are in the call preview.
          </p>
        </div>

        <div className="call-stage">
          <div className="call-stage-glow" />
          <article className={`call-person-tile ${cameraOff ? 'camera-disabled' : ''}`}>
            <div className="call-person-art" aria-hidden="true">
              <span className="person-orbit orbit-a" />
              <span className="person-orbit orbit-b" />
              <span className="person-avatar">{cameraOff ? initials : <span className="person-silhouette" />}</span>
              <span className="person-spark spark-a">✳</span>
              <span className="person-spark spark-b">✳</span>
            </div>
            <div className="call-person-label">
              <span>{firstName} (you)</span>
              <span className="call-speaking-indicator" aria-hidden="true"><i /><i /><i /><i /></span>
            </div>
          </article>
          <article className="call-waiting-tile">
            <span className="waiting-people-icon"><CallIcon action="people" /></span>
            <strong>{contactName}</strong>
            <span>Joined the call preview</span>
          </article>
          <div className="call-stage-note"><span className="preview-lock">✳</span> Preview only</div>
        </div>
      </section>

      <footer className="call-toolbar-wrap">
        <div className="call-toolbar-label">CALL CONTROLS</div>
        <div className="call-toolbar">
          <button
            type="button"
            className={`call-tool ${muted ? 'is-off' : ''}`}
            aria-pressed={!muted}
            onClick={() => setMuted(value => !value)}
          >
            <CallIcon action="microphone" />
            <span>{muted ? 'Unmute' : 'Mute'}</span>
          </button>
          <button
            type="button"
            className={`call-tool ${cameraOff ? 'is-off' : ''}`}
            aria-pressed={!cameraOff}
            onClick={() => setCameraOff(value => !value)}
          >
            <CallIcon action="camera" />
            <span>{cameraOff ? 'Start video' : 'Stop video'}</span>
          </button>
          <button type="button" className="call-tool call-tool-disabled" disabled title="Available when calling is connected">
            <CallIcon action="share" />
            <span>Share</span>
          </button>
          <button type="button" className="call-end-button" onClick={onEnd}>
            <span aria-hidden="true">×</span> Leave room
          </button>
        </div>
        <p className="call-preview-footnote">Audio and video aren’t connected yet.</p>
      </footer>
    </main>
  )
}

function CallDialog({ call, onAccept, onEnd }: { call: PendingCall; onAccept: () => void; onEnd: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  const incoming = call.phase === 'incoming'
  return (
    <dialog ref={dialog} className="call-dialog" aria-labelledby="call-dialog-title" onCancel={event => {
      event.preventDefault()
      if (call.phase !== 'starting') onEnd()
    }}>
      <h2 id="call-dialog-title">{incoming ? 'Incoming call' : `Calling ${call.name}…`}</h2>
      {incoming && <p>{call.name} is calling you.</p>}
      <div className="contact-actions">
        <button className="contact-secondary" type="button" disabled={call.phase === 'starting'} onClick={onEnd}>
          {incoming ? 'Decline' : 'Cancel call'}
        </button>
        {incoming && <button className="button button-primary" type="button" onClick={onAccept}>Accept call</button>}
      </div>
    </dialog>
  )
}

export default function Dashboard() {
  const [firstName, setFirstName] = useState('')
  const [call, setCall] = useState<DashboardCall | null>(null)
  const [callConnection, setCallConnection] = useState<'connecting' | 'connected' | 'disconnected'>('connecting')
  const callSocket = useRef<ReturnType<typeof connectDashboardSocket> | null>(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [contacts, setContacts] = useState<Contact[]>([])
  const [contactsLoading, setContactsLoading] = useState(true)
  const [contactsError, setContactsError] = useState('')
  const [formError, setFormError] = useState('')
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Contact | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    async function checkSession() {
      try {
        const response = await fetch('/api/session', { signal: controller.signal })
        if (response.status === 401) {
          window.location.replace('/login')
          return
        }
        if (!response.ok) throw new Error('Session check failed')
        const account = await response.json()
        setFirstName(account.firstName)
      } catch {
        if (!controller.signal.aborted) setNotice('Could not check your session.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void checkSession()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!firstName) return

    let disposed = false
    function handleEvent(event: CallEvent) {
      switch (event.type) {
        case 'call.ringing':
        case 'call.incoming':
          setNotice('')
          setCall({ phase: event.type === 'call.incoming' ? 'incoming' : 'ringing', id: event.callId, name: event.name })
          break
        case 'call.accepted':
          setCall(current => current && current.phase !== 'starting' && current.id === event.callId
            ? { ...current, phase: 'accepted' }
            : current)
          break
        case 'call.ended':
          setCall(current => current && current.phase !== 'starting' && current.id === event.callId ? null : current)
          setNotice(event.message)
          break
        case 'call.error':
          setCall(current => current?.phase === 'starting' ? null : current)
          setNotice(event.message)
      }
    }
    void import('./dashboardSocket').then(({ connectDashboardSocket }) => {
      if (disposed) return
      callSocket.current = connectDashboardSocket(handleEvent, connected => {
        setCallConnection(connected ? 'connected' : 'disconnected')
        if (!connected) setCall(null)
      })
    }).catch(() => {
      if (!disposed) setCallConnection('disconnected')
    })

    return () => {
      disposed = true
      callSocket.current?.close()
      callSocket.current = null
    }
  }, [firstName])

  function sendCallCommand(command: CallCommand) {
    if (callSocket.current?.send(command)) return true
    setCall(null)
    setCallConnection('disconnected')
    return false
  }

  function startCall(contact: Contact) {
    setNotice('')
    if (sendCallCommand({ type: 'call.start', contactId: contact.id })) {
      setCall({ phase: 'starting', name: contact.name })
    }
  }

  function endCall() {
    if (call && call.phase !== 'starting') sendCallCommand({ type: 'call.end', callId: call.id })
  }

  useEffect(() => {
    if (!firstName) return
    const controller = new AbortController()
    async function loadContacts() {
      try {
        const response = await contactRequest('', { signal: controller.signal })
        const data = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid contacts response.')
        setContacts(data)
      } catch (error) {
        if (!controller.signal.aborted) setContactsError(error instanceof Error ? error.message : 'Could not load contacts.')
      } finally {
        if (!controller.signal.aborted) setContactsLoading(false)
      }
    }
    void loadContacts()
    return () => controller.abort()
  }, [firstName])

  async function handleSignOut() {
    setSubmitting(true)
    setNotice('')
    try {
      const response = await fetch('/api/session', { method: 'DELETE' })
      if (!response.ok) throw new Error('Sign-out failed')
      window.location.replace('/login')
    } catch {
      setNotice('Could not sign out. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function openForm(contact: Contact | null = null) {
    setEditing(contact)
    setName(contact?.name ?? '')
    setEmail(contact?.email ?? '')
    setFormError('')
    setFormOpen(true)
  }

  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    if (!name.trim() || !email.trim()) {
      setFormError('Enter a name and email address.')
      return
    }
    setSaving(true)
    try {
      const response = await contactRequest(editing ? `/${encodeURIComponent(editing.id)}` : '', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim() }),
      })
      const contact: Contact = await response.json()
      setContacts(previous => editing ? previous.map(item => item.id === editing.id ? contact : item) : [...previous, contact])
      setFormOpen(false)
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not save contact.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteContact(contact: Contact) {
    if (!window.confirm(`Delete ${contact.name} from your contacts?`)) return
    setSaving(true)
    setNotice('')
    try {
      await contactRequest(`/${encodeURIComponent(contact.id)}`, { method: 'DELETE' })
      setContacts(previous => previous.filter(item => item.id !== contact.id))
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not delete contact.')
    } finally {
      setSaving(false)
    }
  }

  const query = search.trim().toLowerCase()
  const filtered = contacts.filter(contact => `${contact.name} ${contact.email}`.toLowerCase().includes(query))

  if (loading) return <main>Checking your session...</main>
  if (!firstName) return <main><p>{notice}</p><a href="/login">Back to sign in</a></main>
  if (call?.phase === 'accepted') {
    return <CallPreview firstName={firstName} contactName={call.name} onEnd={endCall} />
  }

  return (
    <div className="dashboard-page">
      {call && <CallDialog call={call} onEnd={endCall} onAccept={() => {
        if (call.phase === 'incoming') sendCallCommand({ type: 'call.accept', callId: call.id })
      }} />}
      <header className="dashboard-header">
        <a className="brand" href="/" aria-label="Relay home">
          <span className="brand-mark" aria-hidden="true"><span /><span /></span>
          <span>relay</span>
        </a>
        <button className="button button-primary" type="button" disabled={submitting} onClick={handleSignOut}>
          {submitting ? 'Signing out...' : 'Sign out'}
        </button>
      </header>
      <main className="dashboard-layout">
        <aside className="dashboard-sidebar">
          <nav><a href="/dashboard">Dashboard</a><a href="#contacts">Contacts</a></nav>
        </aside>
        <section className="dashboard-content">
          <p className="eyebrow">WELCOME TO RELAY</p>
          <h1>Hello, {firstName}.</h1>
          <p>Stay connected with the people who matter.</p>
          {notice && <p role="alert">{notice}</p>}
          {callConnection === 'disconnected' && <p role="status">Call connection lost. Refresh the dashboard to reconnect.</p>}
          <section id="contacts" className="dashboard-contacts">
            <div className="contacts-heading">
              <h2>Your contacts</h2>
              <button className="button button-primary" type="button" onClick={() => openForm()} disabled={saving}>+ Add contact</button>
            </div>
            <label className="contact-field">Search contacts
              <input type="search" placeholder="Search by name or email" value={search} onChange={event => setSearch(event.target.value)} />
            </label>
            {formOpen && (
              <form className="contact-form" onSubmit={saveContact}>
                <h3>{editing ? 'Edit contact' : 'Add contact'}</h3>
                <label className="contact-field">Name<input required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label>
                <label className="contact-field">Email address<input required type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></label>
                <p>Use the email address registered with Relay.</p>
                {formError && <p role="alert">{formError}</p>}
                <div className="contact-actions">
                  <button type="button" className="contact-secondary" disabled={saving} onClick={() => setFormOpen(false)}>Cancel</button>
                  <button type="submit" className="button button-primary" disabled={saving || contactsLoading || !!contactsError}>{saving ? 'Saving...' : 'Save contact'}</button>
                </div>
                {contactsError && <p>Saving will be available when the contacts service is connected.</p>}
              </form>
            )}
            {contactsLoading ? <p>Loading contacts...</p> : contactsError ? <p role="status">{contactsError}</p> : filtered.length === 0 ? (
              <div className="contact-empty"><h3>{query ? 'No matching contacts' : 'No contacts yet'}</h3><p>{query ? 'Try another search.' : 'Add someone to get started.'}</p></div>
            ) : (
              <ul className="contact-list">
                {filtered.map(contact => (
                  <li key={contact.id}>
                    <span className="contact-avatar" aria-hidden="true">{contact.name.slice(0, 2).toUpperCase()}</span>
                    <div className="contact-details"><strong>{contact.name}</strong><p>{contact.email}</p></div>
                    <div className="contact-actions">
                      <button className="button button-primary button-small" type="button" aria-label={`Call ${contact.name}`} disabled={callConnection !== 'connected' || !!call} onClick={() => startCall(contact)}>Call</button>
                      <button className="contact-secondary" type="button" disabled={saving} onClick={() => openForm(contact)}>Edit</button>
                      <button className="contact-secondary contact-delete" type="button" disabled={saving} onClick={() => void deleteContact(contact)}>Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      </main>
    </div>
  )
}
