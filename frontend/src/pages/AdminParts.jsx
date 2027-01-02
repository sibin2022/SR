import { Link } from 'react-router-dom'
import { Icon } from '../MemberLayout'

export function Panel({ icon, title, note, link, action, children }) {
  return (
    <section className="panel">
      <header>
        {icon && <Icon name={icon} />}
        <h2>{title}{note && <small>{note}</small>}</h2>
        {action}
        {link && <Link to={link}>View All →</Link>}
      </header>
      {children}
    </section>
  )
}

const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()
export const Avatar = ({ name }) => <span className="initials" aria-hidden="true">{initials(name)}</span>

export const Person = ({ row }) => (
  <span className="person">
    <Avatar name={row.full_name} />
    <span>{row.full_name}<small>{row.referral_code}</small></span>
  </span>
)

export function PackageStatus({ user }) {
  if (user.package) return <span className="pill approved">Active</span>
  if (user.requested_package) return <span className="pill">To approve</span>
  return <span className="pill none">No package</span>
}
