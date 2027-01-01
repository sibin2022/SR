import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import Brand from '../Brand'

const ICONS = {
  name: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm-9 10a9 9 0 0 1 18 0Z',
  email: 'M2 5h20v1.5l-10 7-10-7ZM2 9l10 7 10-7v10H2Z',
  phone: 'M7 2 10 8 7.500 10.500a13 13 0 0 0 6 6L16 14l6 3v3.500A1.500 1.500 0 0 1 20.500 22C10.300 22 2 13.700 2 3.500A1.500 1.500 0 0 1 3.500 2Z',
  password: 'M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10Zm2.5 0h5V7a2.5 2.5 0 0 0-5 0Z',
  reference: 'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0ZM18 7h2v3h3v2h-3v3h-2v-3h-3v-2h3Z',
  captcha: 'M15 2a7 7 0 1 1-3.6 13L9 17.500H7V20H4v2H1v-4l8.500-7.500A7 7 0 0 1 15 2Zm2 3.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
}

function Field({ label, icon, prefix, ...input }) {
  return (
    <div className="field">
      <label htmlFor={input.name}>{label}</label>
      <div className="icon-input">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} /></svg>
        {prefix && <span className="prefix" id={`${input.name}-prefix`}>{prefix}</span>}
        <input id={input.name} required aria-describedby={prefix && `${input.name}-prefix`} {...input} />
      </div>
    </div>
  )
}

export default function Register({ onLogin }) {
  const [params] = useSearchParams()
  const linkCode = params.get('ref')?.trim().toUpperCase() ?? ''
  const [reference, setReference] = useState(null) // null = checking the link, '' = type it in
  const [captcha, setCaptcha] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const newCaptcha = useCallback(async () => {
    setCaptcha(null)
    try {
      setCaptcha(await api('/auth/captcha'))
    } catch (err) {
      setError(err.message)
    }
  }, [])

  // A valid link fills in the reference code. Without one, the field starts blank.
  useEffect(() => {
    newCaptcha()
    if (!linkCode) {
      setReference('')
      return
    }
    setReference(null)
    api(`/auth/referral/${encodeURIComponent(linkCode)}`)
      .then(() => setReference(linkCode))
      .catch((err) => { setReference(''); setError(err.message) })
  }, [linkCode, newCaptcha])

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    setBusy(true)
    try {
      const values = Object.fromEntries(new FormData(form))
      const user = await api('/auth/register', { ...values, captcha_token: captcha.token })
      onLogin(user)
    } catch (err) {
      // Each captcha works once, so every failed try needs a new one.
      form.elements.captcha_code.value = ''
      await newCaptcha()
      setError(err.message)
      setBusy(false)
    }
  }

  function reset() {
    setError('')
    newCaptcha()
  }

  return (
    <main className="register">
      <Brand />
      <h1>Registration form</h1>
      {reference === null ? <p>Checking your referral link…</p> : (
        <form onSubmit={submit} onReset={reset}>
          <Field label="Name" icon="name" name="full_name" placeholder="Enter your name" autoComplete="name" minLength={2} maxLength={100} />
          <Field label="Email ID" icon="email" name="email" type="email" placeholder="Enter email ID" autoComplete="email" />
          <Field label="Phone number" icon="phone" prefix="+91" name="phone" type="tel" placeholder="Enter number" autoComplete="tel-national" maxLength={30} />
          <Field
            label="Reference code" icon="reference" name="reference_code" placeholder="Enter reference code"
            autoComplete="off" maxLength={20} defaultValue={reference} readOnly={reference !== ''}
          />
          <Field label="Password" icon="password" name="password" type="password" placeholder="At least 8 characters" autoComplete="new-password" minLength={8} />
          <div className="field">
            <span className="captcha-label">Captcha code</span>
            <div className="captcha">
              {captcha ? <img src={captcha.image} width="240" height="56" alt="Six digits to type below" /> : <span className="captcha-wait" />}
              <button type="button" className="quiet" onClick={newCaptcha}>New code</button>
            </div>
          </div>
          <Field label="Enter captcha code" icon="captcha" name="captcha_code" placeholder="Enter captcha code" inputMode="numeric" autoComplete="off" maxLength={6} />
          {error && <p className="error" role="alert">{error}</p>}
          <div className="form-buttons">
            <button type="reset" className="quiet" disabled={busy}>Reset</button>
            <button disabled={busy || !captcha}>Register</button>
          </div>
        </form>
      )}
      <p>Already have an account? <Link to="/login">Log in</Link></p>
    </main>
  )
}
