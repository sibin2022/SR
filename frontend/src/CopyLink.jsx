import { useState } from 'react'

export default function CopyLink({ label, code }) {
  const [copied, setCopied] = useState('')
  const link = `${window.location.origin}/register?ref=${code}`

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
