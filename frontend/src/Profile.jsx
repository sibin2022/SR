import { useState } from 'react'

export const referralLink = (code) => `${window.location.origin}/register?ref=${code}`

export function CopyLink({ label, code }) {
  const [copied, setCopied] = useState('')
  const link = referralLink(code)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied('Link copied.')
    } catch {
      setCopied('Select the link and copy it.')
    }
  }

  return (
    <div className="copy-link">
      <label>
        {label}
        <input readOnly value={link} onFocus={(e) => e.target.select()} />
      </label>
      <button type="button" onClick={copy}>Copy link</button>
      <p role="status">{copied}</p>
    </div>
  )
}

export default function Profile({ user }) {
  return (
    <section>
      <h2>Your profile</h2>
      <dl className="profile">
        <div><dt>Registration code</dt><dd>{user.referral_code}</dd></div>
        <div><dt>Name</dt><dd>{user.full_name}</dd></div>
        <div><dt>Email</dt><dd>{user.email}</dd></div>
        <div><dt>Joined with reference code</dt><dd>{user.referred_by ?? 'Company'}</dd></div>
        <div><dt>People who joined with your link</dt><dd>{user.referrals}</dd></div>
      </dl>
      <CopyLink label="Your referral link" code={user.referral_code} />
      <p className="muted">New members need your link or registration code to join. Inviting people does not earn a commission.</p>
    </section>
  )
}
