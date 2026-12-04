import { StrictMode, useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import Dashboard from './Dashboard'

type Route = 'home' | 'login' | 'signup' | 'dashboard'
type ConnectionState = 'checking' | 'online' | 'offline'

interface Connection {
  label: string
  state: ConnectionState
}

function routeFromPath(pathname: string): Route {
  const path = pathname.replace(/\/+$/, '')
  if (path === '/login') return 'login'
  if (path === '/signup') return 'signup'
  if (path === '/dashboard') return 'dashboard'
  return 'home'
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M4.5 10h11m-4.5-4.5L15.5 10 11 14.5" />
    </svg>
  )
}

function Brand({ className = '' }: { className?: string }) {
  return (
    <a className={`brand ${className}`} href="/" aria-label="Relay home">
      <span className="brand-mark" aria-hidden="true"><span /><span /></span>
      <span>relay</span>
    </a>
  )
}

function HomePage() {
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(null)
  const [connection, setConnection] = useState<Connection>({
    label: 'Checking Relay services',
    state: 'checking',
  })

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/session', { signal: controller.signal })
      .then((response) => setIsSignedIn(response.ok))
      .catch(() => {
        if (!controller.signal.aborted) setIsSignedIn(false)
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/health', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Health check failed')
        return response.json()
      })
      .then((health: unknown) => {
        const isHealthy = typeof health === 'object'
          && health !== null
          && 'status' in health
          && health.status === 'Healthy'
        setConnection(
          isHealthy
            ? { label: 'Relay services are connected', state: 'online' }
            : { label: 'Relay services need attention', state: 'offline' },
        )
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setConnection({ label: 'Relay services are unavailable', state: 'offline' })
        }
      })
    return () => controller.abort()
  }, [])

  return (
    <div className="site-shell" id="top">
      <header className="site-header">
        <Brand />
        <nav className="main-nav" aria-label="Main navigation">
          <a href="#why-relay">Why Relay</a>
          <a href="#our-approach">Our approach</a>
        </nav>
        <div className="account-actions">
          {isSignedIn === true && (
            <a className="button button-primary button-small" href="/dashboard">My account</a>
          )}
          {isSignedIn === false && (
            <>
              <a className="header-login" href="/login">Sign in</a>
              <a className="button button-primary button-small" href="/signup">Sign up</a>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-mark" /> A little closer, wherever you are</p>
            <h1 id="hero-title">Make room for <span>good conversations.</span></h1>
            <p className="hero-description">
              Relay is a fresh take on getting together online—thoughtful, welcoming, and made to
              keep people at the heart of every call.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#why-relay">
                Discover Relay <ArrowIcon />
              </a>
              <a className="text-link" href="/signup">Create an account</a>
            </div>
            <div className="connection-status" role="status" aria-live="polite">
              <span className={`status-dot ${connection.state}`} />
              {connection.label}
            </div>
          </div>

          <div className="visual-wrap" aria-hidden="true">
            <div className="visual-halo halo-one" />
            <div className="visual-halo halo-two" />
            <div className="floating-note note-top">
              <span className="note-spark">✳</span>
              <span>Good to see you</span>
            </div>

            <div className="call-card">
              <div className="call-card-header">
                <span className="room-label"><span /> RELAY ROOM</span>
                <span className="call-time">12:48</span>
              </div>
              <div className="video-preview">
                <div className="portrait portrait-main"><span>JM</span></div>
                <div className="video-caption">
                  <strong>Jordan Miles</strong>
                  <span>Here for the conversation</span>
                </div>
                <span className="audio-indicator"><i /><i /><i /><i /></span>
              </div>
              <div className="people-row">
                <div className="portrait portrait-small portrait-coral"><span>AL</span></div>
                <div className="portrait portrait-small portrait-lilac"><span>SK</span></div>
                <div className="portrait portrait-small portrait-gold"><span>MC</span></div>
                <span className="more-people">+2</span>
                <span className="people-label">together in Relay</span>
              </div>
              <div className="call-controls">
                <span className="control-icon"><i className="mic-icon" /></span>
                <span className="control-icon"><i className="camera-icon" /></span>
                <span className="control-icon"><i className="share-icon" /></span>
                <span className="control-icon control-end"><i /></span>
              </div>
            </div>

            <div className="floating-note note-bottom">
              <span className="sound-wave"><i /><i /><i /><i /><i /></span>
              <span>Every voice has a place.</span>
            </div>
          </div>
        </section>

        <section className="why-section" id="why-relay" aria-labelledby="why-title">
          <div className="section-intro">
            <p className="eyebrow"><span className="eyebrow-mark" /> A more human kind of online</p>
            <h2 id="why-title">The best technology <span>brings us closer.</span></h2>
            <p>
              A good call isn’t about the screen. It’s about the people on the other side of it.
              Relay starts with that simple idea.
            </p>
          </div>

          <div className="principles-grid">
            <article className="principle-card">
              <span className="principle-number">01</span>
              <div className="principle-icon icon-sun" aria-hidden="true">✳</div>
              <h3>People, not pixels</h3>
              <p>Every detail should help the conversation feel natural, present, and personal.</p>
            </article>
            <article className="principle-card">
              <span className="principle-number">02</span>
              <div className="principle-icon icon-circle" aria-hidden="true"><span /></div>
              <h3>Room to be yourself</h3>
              <p>Make space for the small moments, shared ideas, and everything in between.</p>
            </article>
            <article className="principle-card">
              <span className="principle-number">03</span>
              <div className="principle-icon icon-lines" aria-hidden="true"><i /><i /><i /></div>
              <h3>Simple by design</h3>
              <p>Keep the experience calm and clear, so being together can take the lead.</p>
            </article>
          </div>
        </section>

        <section className="approach-section" id="our-approach" aria-labelledby="approach-title">
          <div className="approach-orbit" aria-hidden="true"><span /><span /><span /></div>
          <div className="approach-copy">
            <p className="eyebrow"><span className="eyebrow-mark" /> This is Relay</p>
            <h2 id="approach-title">More presence.<br /><span>Less distance.</span></h2>
            <p>
              We’re building Relay around the feeling of being there. A place for the conversations
              that make distance feel a little smaller.
            </p>
            <a className="button button-light" href="/signup">
              Get started <ArrowIcon />
            </a>
          </div>
          <div className="approach-stamp" aria-hidden="true">
            <span>MAKE</span><span>SPACE</span><span>TOGETHER</span>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <Brand className="footer-brand" />
        <span className="footer-note">Made for being there.</span>
        <span className="footer-status">
          <span className={`status-dot ${connection.state}`} />
          {connection.label}
        </span>
      </footer>
    </div>
  )
}

function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup'
  const [notice, setNotice] = useState(() =>
    !isSignup && new URLSearchParams(window.location.search).get('created') === '1'
      ? 'Your account was created. Sign in to continue.'
      : '',
  )
  const [submitting, setSubmitting] = useState(false)
  const [checkingSession, setCheckingSession] = useState(!isSignup)
  const [firstName, setFirstName] = useState<string | null>(null)

  useEffect(() => {
    if (isSignup) return
    const controller = new AbortController()

    async function checkSession() {
      try {
        const response = await fetch('/api/session', { signal: controller.signal })
        if (response.ok) {
          const account: { firstName: string } = await response.json()
          setFirstName(account.firstName)
          setNotice('')
          if (!controller.signal.aborted) window.location.replace('/dashboard')
        } else if (response.status !== 401) {
          setNotice('Could not check your session. Try signing in again.')
        }
      } catch {
        if (!controller.signal.aborted) {
          setNotice('Could not check your session. Try signing in again.')
        }
      } finally {
        if (!controller.signal.aborted) setCheckingSession(false)
      }
    }

    void checkSession()
    return () => controller.abort()
  }, [isSignup])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const fields = new FormData(event.currentTarget)
    setSubmitting(true)
    setNotice('')
    const fallback = isSignup
      ? 'Could not create your account. Try again.'
      : 'Could not sign in. Try again.'

    try {
      const response = await fetch(isSignup ? '/api/signup' : '/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(fields)),
      })
      if (isSignup && response.status === 201) {
        window.location.assign('/login?created=1')
        return
      }
      if (!isSignup && response.status === 204) {
        window.location.replace('/dashboard')
        return
      }
      const result = await response.json()
      setNotice(typeof result?.error === 'string' ? result.error : fallback)
    } catch {
      setNotice(fallback)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSignOut() {
    setSubmitting(true)
    setNotice('')
    try {
      const response = await fetch('/api/session', { method: 'DELETE' })
      if (!response.ok) throw new Error('Sign-out failed')
      setFirstName(null)
      setNotice('You signed out.')
    } catch {
      setNotice('Could not sign out. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-header">
        <Brand />
        <a className="back-link" href="/">Back to Relay</a>
      </header>

      <main className="auth-layout">
        <section className="auth-intro">
          <p className="eyebrow"><span className="eyebrow-mark" /> {isSignup ? 'Make room for good conversations' : 'Welcome back to Relay'}</p>
          <h1>{isSignup ? <>Your next conversation<br /><span>starts here.</span></> : <>Good to have<br /><span>you back.</span></>}</h1>
          <p>
            {isSignup
              ? 'Create your Relay account and get ready to bring your people a little closer.'
              : 'Sign in to continue to Relay and make time for the people who matter.'}
          </p>
          <div className="auth-decoration" aria-hidden="true">
            <span className="auth-decoration-ring ring-one" />
            <span className="auth-decoration-ring ring-two" />
            <span className="auth-decoration-dot" />
            <span className="auth-decoration-note">Better together</span>
          </div>
        </section>

        <section className="auth-card" aria-labelledby="auth-title">
          {checkingSession ? (
            <h2 id="auth-title">Checking your session…</h2>
          ) : firstName !== null ? (
            <>
              <div className="auth-card-heading">
                <h2 id="auth-title">Welcome, {firstName}</h2>
                <p>You are signed in to Relay.</p>
              </div>
              <button className="button button-primary" type="button" disabled={submitting} onClick={handleSignOut}>
                {submitting ? 'Signing out…' : 'Sign out'}
              </button>
            </>
          ) : (
            <>
              <div className="auth-card-heading">
                <h2 id="auth-title">{isSignup ? 'Create your account' : 'Sign in'}</h2>
                <p>{isSignup ? 'A few details and you’re on your way.' : 'Enter your details to continue.'}</p>
              </div>

              <form className="auth-form" onSubmit={handleSubmit}>
                {isSignup && (
                  <>
                    <label>
                      First name
                      <input name="firstName" autoComplete="given-name" maxLength={100} required />
                    </label>
                    <label>
                      Last name
                      <input name="lastName" autoComplete="family-name" maxLength={100} required />
                    </label>
                  </>
                )}
                <label>
                  Email address
                  <input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={isSignup ? 100 : undefined} required />
                </label>
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    placeholder={isSignup ? "At least 8 characters" : undefined}
                    minLength={isSignup ? 8 : undefined}
                    required
                  />
                </label>
                <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
                  {isSignup ? (submitting ? 'Creating account…' : 'Create account') : (submitting ? 'Signing in…' : 'Sign in')} <ArrowIcon />
                </button>
              </form>

              <p className="auth-switch">
                {isSignup ? 'Already have an account?' : 'New to Relay?'}{' '}
                <a href={isSignup ? '/login' : '/signup'}>
                  {isSignup ? 'Sign in' : 'Create an account'}
                </a>
              </p>
            </>
          )}
          {notice && <p className="auth-notice" role="status">{notice}</p>}
        </section>
      </main>

      <footer className="auth-footer">Relay · Made for being there.</footer>
    </div>
  )
}

function App() {
  const route = routeFromPath(window.location.pathname)
  if (route === 'dashboard') return <Dashboard />
  return route === 'home' ? <HomePage /> : <AuthPage mode={route} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><App /></StrictMode>,
)
