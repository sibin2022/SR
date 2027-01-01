import { useState } from 'react'
import { api } from '../api'

export function ContactForm({ name, email }) {
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setStatus(null)
    try {
      await api('/contact', Object.fromEntries(new FormData(form)))
      form.reset()
      setStatus({ text: 'Message sent.' })
    } catch (err) {
      setStatus({ text: err.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="contact" onSubmit={submit}>
      <label>Name<input name="name" defaultValue={name} autoComplete="name" required minLength={2} maxLength={100} /></label>
      <label>Email<input name="email" type="email" defaultValue={email} autoComplete="email" required /></label>
      <label>Message<textarea name="message" rows={6} required minLength={10} maxLength={2000} /></label>
      <button disabled={busy}>Send message</button>
      {status && (
        <p className={status.error ? 'error' : 'success'} role={status.error ? 'alert' : 'status'}>{status.text}</p>
      )}
    </form>
  )
}

export default function Contact() {
  return (
    <div className="page">
      <header className="page-head">
        <h1>Contact</h1>
        <p>Ask a question about the demo or your data.</p>
      </header>
      <ContactForm />
    </div>
  )
}
