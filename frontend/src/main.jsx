import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M4.5 10h11m-4.5-4.5L15.5 10 11 14.5" />
    </svg>
  )
}

function App() {
  const [connection, setConnection] = useState({
    label: 'Checking Relay services',
    state: 'checking',
  })

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/health', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Health check failed')
        return response.json()
      })
      .then((health) => {
        setConnection(
          health.status === 'Healthy'
            ? { label: 'Relay services are connected', state: 'online' }
            : { label: 'Relay services need attention', state: 'offline' },
        )
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setConnection({ label: 'Relay services are unavailable', state: 'offline' })
        }
      })
    return () => controller.abort()
  }, [])

  return (
    <div className="site-shell" id="top">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Relay home">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
          </span>
          <span>relay</span>
        </a>

        <nav className="main-nav" aria-label="Main navigation">
          <a href="#why-relay">Why Relay</a>
          <a href="#our-approach">Our approach</a>
        </nav>

        <a className="header-link" href="#why-relay">
          Meet Relay <ArrowIcon />
        </a>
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
              <a className="text-link" href="#our-approach">Our approach</a>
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
            <a className="button button-light" href="#top">
              Back to the beginning <ArrowIcon />
            </a>
          </div>
          <div className="approach-stamp" aria-hidden="true">
            <span>MAKE</span><span>SPACE</span><span>TOGETHER</span>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#top" aria-label="Relay home">
          <span className="brand-mark" aria-hidden="true"><span /><span /></span>
          <span>relay</span>
        </a>
        <span className="footer-note">Made for being there.</span>
        <span className="footer-status"><span className={`status-dot ${connection.state}`} />{connection.label}</span>
      </footer>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode><App /></StrictMode>,
)
