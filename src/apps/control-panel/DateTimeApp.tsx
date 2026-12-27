import { useMemo, useState } from 'react'
import type { AppLaunchContext } from '../types'
import { hostClockDate } from '../../os/clock/host'
import { useClock } from '../../os/clock/store'
import { useWindows } from '../../os/window-manager/store'

type TabId = 'datetime' | 'zone' | 'internet'

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

export function DateTimeApp({ windowId }: AppLaunchContext) {
  const clock = useClock()
  const now = hostClockDate(clock.nowMs)
  const [tab, setTab] = useState<TabId>('datetime')
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())
  const day = now.getDate()
  const hours = now.getHours()
  const minutes = now.getMinutes()
  const cells = useMemo(() => {
    const first = new Date(year, month, 1).getDay()
    const total = daysInMonth(year, month)
    return [...Array(first).fill(0), ...Array.from({ length: total }, (_, index) => index + 1)]
  }, [month, year])
  const hourAngle = ((hours % 12) + minutes / 60) * 30
  const minuteAngle = minutes * 6
  const viewingHostMonth = year === now.getFullYear() && month === now.getMonth()

  const close = () => useWindows.getState().close(windowId)

  return (
    <div className="datetime-props">
      <div className="datetime-tabs">
        <button type="button" className={tab === 'datetime' ? 'active' : ''} onClick={() => setTab('datetime')}>
          Data e hora
        </button>
        <button type="button" className={tab === 'zone' ? 'active' : ''} onClick={() => setTab('zone')}>
          Fuso horário
        </button>
        <button type="button" className={tab === 'internet' ? 'active' : ''} onClick={() => setTab('internet')}>
          Horário na Internet
        </button>
      </div>
      {tab === 'datetime' && (
        <div className="datetime-body">
          <fieldset>
            <legend>Data</legend>
            <div className="datetime-nav">
              <select value={month} onChange={(event) => setMonth(Number(event.target.value))}>
                {MONTHS.map((label, index) => (
                  <option key={label} value={index}>
                    {label}
                  </option>
                ))}
              </select>
              <input type="number" min={1970} max={2100} value={year} onChange={(event) => setYear(Number(event.target.value))} />
            </div>
            <div className="datetime-cal">
              {WEEKDAYS.map((label, index) => (
                <strong key={`${label}-${index}`}>{label}</strong>
              ))}
              {cells.map((value, index) =>
                value ? (
                  <button key={`${value}-${index}`} type="button" className={viewingHostMonth && value === day ? 'active' : ''} onClick={() => undefined}>
                    {value}
                  </button>
                ) : (
                  <span key={`empty-${index}`} />
                ),
              )}
            </div>
          </fieldset>
          <fieldset>
            <legend>Hora</legend>
            <svg className="datetime-clock" viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="54" fill="#fff" stroke="#7f9db9" />
              {Array.from({ length: 12 }, (_, index) => {
                const angle = ((index + 1) * 30 * Math.PI) / 180
                return <circle key={index} cx={60 + Math.sin(angle) * 44} cy={60 - Math.cos(angle) * 44} r="2.2" fill="#3d7edb" />
              })}
              <line x1="60" y1="60" x2={60 + Math.sin((hourAngle * Math.PI) / 180) * 26} y2={60 - Math.cos((hourAngle * Math.PI) / 180) * 26} stroke="#1d4f91" strokeWidth="3" />
              <line x1="60" y1="60" x2={60 + Math.sin((minuteAngle * Math.PI) / 180) * 36} y2={60 - Math.cos((minuteAngle * Math.PI) / 180) * 36} stroke="#1d4f91" strokeWidth="2" />
              <circle cx="60" cy="60" r="3" fill="#1d4f91" />
            </svg>
            <div className="datetime-time">
              <input type="number" min={0} max={23} value={hours} readOnly />
              :
              <input type="number" min={0} max={59} value={minutes} readOnly />
            </div>
          </fieldset>
          <p className="datetime-zone">O relógio segue o horário deste computador.</p>
        </div>
      )}
      {tab === 'zone' && (
        <div className="datetime-body single">
          <label>
            Fuso horário
            <select defaultValue="brt">
              <option value="brt">(GMT-03:00) Brasília</option>
              <option value="utc">(GMT) UTC</option>
            </select>
          </label>
          <p>O relógio da barra de tarefas usa o fuso e a hora do computador de quem está usando o sistema.</p>
        </div>
      )}
      {tab === 'internet' && (
        <div className="datetime-body single">
          <p>O relógio fica sincronizado com o sistema deste computador.</p>
          <p>A data histórica da máquina do tempo continua no Painel de controle.</p>
        </div>
      )}
      <div className="datetime-actions">
        <button type="button" onClick={close}>
          OK
        </button>
        <button type="button" onClick={close}>
          Cancelar
        </button>
        <button type="button" onClick={close}>
          Aplicar
        </button>
      </div>
    </div>
  )
}
