import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import './GoogleSearchConsole.css'

type SearchConsoleProperty = {
  siteUrl: string
  permissionLevel: string
}

type PropertiesResponse = {
  success?: boolean
  connected?: boolean
  properties?: SearchConsoleProperty[]
  error?: string
}

const callbackMessages: Record<string, string> = {
  connected: 'Google Search Console is connected. Your accessible properties are listed below.',
  cancelled: 'Google authorization was cancelled.',
  invalid_state: 'This connection request expired or was already used. Please try again.',
  not_configured: 'Google connection is not configured yet. Please try again later.',
  token_exchange_failed: 'Google could not complete authorization. Please try again.',
  scope_not_granted: 'Read-only Search Console permission was not granted.',
  refresh_token_missing: 'Google did not provide offline access. Please try connecting again.',
  property_fetch_failed: 'Google connected, but ProfitPilot could not retrieve your Search Console properties.',
  secure_storage_failed: 'Google connected, but secure token storage failed. Please contact support.',
  connection_failed: 'The Google connection could not be completed. Please try again.',
}

export default function GoogleSearchConsole() {
  const [connected, setConnected] = useState(false)
  const [properties, setProperties] = useState<SearchConsoleProperty[]>([])
  const [loading, setLoading] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
  const [message] = useState(() => {
    const callbackStatus = new URLSearchParams(window.location.search).get('gsc')
    return callbackStatus
      ? callbackMessages[callbackStatus] || 'Google connection returned to ProfitPilot.'
      : ''
  })

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.has('gsc')) {
      params.delete('gsc')
      const remaining = params.toString()
      window.history.replaceState(
        {},
        document.title,
        window.location.pathname + (remaining ? `?${remaining}` : '') + window.location.hash,
      )
    }

    let active = true
    const loadProperties = async () => {
      const { data, error: invokeError } = await supabase.functions.invoke<PropertiesResponse>(
        'google-search-console-properties',
        { body: {} },
      )

      if (!active) return

      if (invokeError || !data?.success) {
        setError(invokeError?.message || data?.error || 'Unable to check Google Search Console connection.')
      } else {
        setConnected(Boolean(data.connected))
        setProperties(Array.isArray(data.properties) ? data.properties : [])
      }
      setLoading(false)
    }

    void loadProperties()
    return () => { active = false }
  }, [])

  const connect = async () => {
    setConnecting(true)
    setError('')
    const { data, error: invokeError } = await supabase.functions.invoke<{
      success?: boolean
      authorization_url?: string
      error?: string
    }>('google-search-console-start', { body: {} })

    if (invokeError || !data?.success || !data.authorization_url) {
      setError(invokeError?.message || data?.error || 'Unable to start Google authorization.')
      setConnecting(false)
      return
    }

    window.location.assign(data.authorization_url)
  }

  return (
    <section className="gsc-panel">
      <div className="gsc-heading">
        <div>
          <span className="gsc-eyebrow">WEBSITE SEO DATA</span>
          <h2>Google Search Console</h2>
          <p>Connect your own website to review its Google organic search performance.</p>
        </div>
        <span className={connected ? 'gsc-status is-connected' : 'gsc-status'}>
          {loading ? 'Checking connection' : connected ? 'Connected' : 'Not connected'}
        </span>
      </div>

      {message && <p className="gsc-message" role="status">{message}</p>}
      {error && <p className="gsc-error" role="alert">{error}</p>}

      {!connected && (
        <div className="gsc-connect">
          <p>ProfitPilot requests read-only access. Your Google password is never shared with ProfitPilot, and OAuth tokens stay on the server in encrypted storage.</p>
          <button type="button" onClick={() => void connect()} disabled={connecting || loading}>
            {connecting ? 'Opening Google…' : 'Connect Google Search Console'}
          </button>
        </div>
      )}

      {connected && (
        <div className="gsc-properties">
          <h3>Your accessible Search Console properties</h3>
          {properties.length === 0 ? (
            <p>No Search Console properties were returned for this Google account.</p>
          ) : (
            <ul>
              {properties.map(property => (
                <li key={property.siteUrl}>
                  <span>{property.siteUrl}</span>
                  <small>{property.permissionLevel.replaceAll('_', ' ')}</small>
                </li>
              ))}
            </ul>
          )}
          <p className="gsc-note">Property discovery is ready. Search performance reports and disconnect controls are the next implementation stage.</p>
        </div>
      )}

      <p className="gsc-disclaimer">
        Search Console reports describe your own verified website performance. Impressions are not total market search volume, and average position is not a guaranteed fixed ranking.
      </p>
    </section>
  )
}
