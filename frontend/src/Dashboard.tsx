import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

type Contact = { id: string; name: string; email: string }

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

export default function Dashboard() {
  const [firstName, setFirstName] = useState('')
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
