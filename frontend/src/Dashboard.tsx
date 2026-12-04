import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

type Contact = { id: string; name: string; email: string }

type CallAction = 'microphone' | 'camera' | 'share' | 'people'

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

function CallPreview({ firstName, onEnd }: { firstName: string; onEnd: () => void }) {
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
          <strong>Your call room</strong>
          <span><i /> Preview mode</span>
        </div>
        <button className="call-close" type="button" onClick={onEnd} aria-label="Leave call preview">×</button>
      </header>

      <section className="call-preview-main" aria-labelledby="call-title">
        <div className="call-preview-copy">
          <p className="call-kicker"><span /> YOUR ROOM IS READY</p>
          <h1 id="call-title">Make yourself<br /><span>at home.</span></h1>
          <p className="call-preview-description">
            This is your call space. Invite someone in when you’re ready to talk.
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
            <strong>Your people will show up here</strong>
            <span>It’s better when we’re together.</span>
          </article>
          <div className="call-stage-note"><span className="preview-lock">✳</span> Just you for now · Preview only</div>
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
        <p className="call-preview-footnote">Visual preview only. Audio, video, and inviting participants aren’t connected yet.</p>
      </footer>
    </main>
  )
}

export default function Dashboard() {
  const [firstName, setFirstName] = useState('')
  const [callPreviewOpen, setCallPreviewOpen] = useState(false)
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
    let disconnect: (() => void) | undefined
    void import('./dashboardSocket').then(({ connectDashboardSocket }) => {
      if (!disposed) disconnect = connectDashboardSocket()
    }).catch((error) => {
      if (!disposed) console.error('Could not start the dashboard WebSocket.', error)
    })

    return () => {
      disposed = true
      disconnect?.()
    }
  }, [firstName])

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
  if (callPreviewOpen) {
    return <CallPreview firstName={firstName} onEnd={() => setCallPreviewOpen(false)} />
  }

  return (
    <div className="dashboard-page">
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
          <section className="call-launch-card" aria-labelledby="call-launch-title">
            <div className="call-launch-art" aria-hidden="true">
              <span className="launch-orbit launch-orbit-one" />
              <span className="launch-orbit launch-orbit-two" />
              <span className="launch-orbit launch-orbit-three" />
              <span className="launch-spark">✳</span>
            </div>
            <div className="call-launch-copy">
              <span className="call-launch-eyebrow">YOUR SPACE TOGETHER</span>
              <h2 id="call-launch-title">A good conversation starts with hello.</h2>
              <p>Open a room and get ready to catch up with your people.</p>
              <button className="button button-primary call-launch-button" type="button" onClick={() => setCallPreviewOpen(true)}>
                <span className="launch-button-icon" aria-hidden="true">↗</span>
                Start a call
              </button>
              <span className="call-launch-caption">Call preview · no one will be notified</span>
            </div>
            <div className="call-launch-sticker" aria-hidden="true"><span>MAKE</span><span>TIME</span><span>TOGETHER</span></div>
          </section>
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
