import { useEffect, useState } from 'react'
import { getWineGuest, listWineGuests, onWinePopups } from './engine'

export function WinePopups() {
  const [, setTick] = useState(0)
  useEffect(() => onWinePopups(() => setTick((value) => value + 1)), [])
  const popups = listWineGuests().filter((guest) => guest.kind !== 'toplevel')
  return (
    <div className="wine-popups">
      {popups.map((guest) => (
        <WinePopup key={guest.id} id={guest.id} />
      ))}
    </div>
  )
}

function WinePopup({ id }: { id: string }) {
  const guest = getWineGuest(id)
  const parent = guest?.parentId ? getWineGuest(guest.parentId) : null
  useEffect(() => {
    if (!guest) return
    const host = document.getElementById(`wine-popup-${id}`)
    if (!host) return
    guest.canvas.style.width = `${guest.width}px`
    guest.canvas.style.height = `${guest.height}px`
    host.replaceChildren(guest.canvas)
  }, [guest, id])
  if (!guest) return null
  const left = (parent?.x ?? 0) + guest.x
  const top = (parent?.y ?? 0) + guest.y
  return <div id={`wine-popup-${id}`} className="wine-popup" style={{ left, top, width: guest.width, height: guest.height }} />
}
