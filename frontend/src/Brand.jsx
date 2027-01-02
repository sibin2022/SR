import { Link } from 'react-router-dom'

// An A built from network points, with a price line as its crossbar.
// Keep this drawing in step with src/assets/icon.svg.
export function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 64 64" aria-hidden="true">
      <g fill="none" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round">
        <path d="M9 54 32 10 55 54" stroke="#f5b62e" />
        <path d="M15.3 42 26 33 34 41 45.6 36" stroke="#f7f5ee" strokeWidth="5.5" />
      </g>
      <g fill="#f5b62e"><circle cx="9" cy="54" r="7.5" /><circle cx="32" cy="10" r="7.5" /><circle cx="55" cy="54" r="7.5" /></g>
    </svg>
  )
}

export default function Brand({ to = '/' }) {
  return <Link to={to} className="brand"><LogoMark />AI RICH MAKER</Link>
}
