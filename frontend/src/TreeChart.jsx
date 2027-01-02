import { useEffect, useMemo, useRef, useState } from 'react'
import { date } from './api'
import { Icon } from './MemberLayout'

function Member({ name, code, title, count = 0, open, onToggle }) {
  const content = (
    <>
      <span className="round"><Icon name="profile" /></span>
      <strong>{name}</strong>
      <small>{code}</small>
      {count > 0 && <span className="toggle" aria-hidden="true">{open ? '−' : `+${count}`}</span>}
    </>
  )
  if (!count) return <div className="node" title={title}>{content}</div>
  return (
    <button type="button" className="node" title={title} aria-expanded={open} onClick={onToggle}>
      {content}<span className="sr-only">, {count} joined through them</span>
    </button>
  )
}

function Branch({ member, teams }) {
  const team = teams.get(member.id) ?? []
  const [open, setOpen] = useState(member.level < 2)
  return (
    <li>
      <Member
        name={member.full_name} code={member.referral_code} title={`Level ${member.level}, joined ${date(member.created_at)}`}
        count={team.length} open={open} onToggle={() => setOpen(!open)}
      />
      {open && team.length > 0 && <ul>{team.map((m) => <Branch key={m.id} member={m} teams={teams} />)}</ul>}
    </li>
  )
}

// Everyone in `members` hangs under the person whose id is their parent_id, starting at rootId.
export default function TreeChart({ rootId, name, code, members }) {
  const chart = useRef(null)
  const teams = useMemo(() => {
    const map = new Map()
    for (const m of members) {
      if (map.has(m.parent_id)) map.get(m.parent_id).push(m)
      else map.set(m.parent_id, [m])
    }
    return map
  }, [members])
  const direct = teams.get(rootId) ?? []

  // A wide tree scrolls sideways, so start with the top person in the middle.
  useEffect(() => {
    chart.current.scrollLeft = (chart.current.scrollWidth - chart.current.clientWidth) / 2
  }, [members])

  return (
    <div className="tree-chart" ref={chart} tabIndex={0} role="group" aria-label="Network tree">
      <ul>
        <li>
          <Member name={name} code={code} />
          {direct.length > 0 && <ul>{direct.map((m) => <Branch key={m.id} member={m} teams={teams} />)}</ul>}
        </li>
      </ul>
    </div>
  )
}
