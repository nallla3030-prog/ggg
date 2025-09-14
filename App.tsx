import React, { useEffect, useMemo, useState } from 'react'
import { addDays, startOfMonth, endOfMonth } from './dateUtils'

type EventType = 'shift' | 'personal'
type Recurrence =
  | { kind: 'none' }
  | { kind: 'daily'; interval: number }
  | { kind: 'weekly'; weekdays: number[] }
  | { kind: 'cycle'; pattern: Array<{ label: string; durationDays: number; color?: string }> }

type BaseEvent = {
  id: string
  type: EventType
  title: string
  startISO: string
  endISO: string
  color?: string
  notifyMinutesBefore?: number
  recurrence?: Recurrence
}

const STORAGE_KEY = 'shift-events-web-v1'

const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
const toISO = (dateStr: string, timeStr: string) => new Date(`${dateStr}T${timeStr}:00`).toISOString()
const isSameDay = (a: Date, b: Date) => a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate()

function uuid(){ return Math.random().toString(36).slice(2)+Date.now().toString(36) }

function load(): BaseEvent[] {
  try { const raw = localStorage.getItem(STORAGE_KEY); return raw? JSON.parse(raw): [] } catch { return [] }
}
function save(list: BaseEvent[]) { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)) }

function expand(list: BaseEvent[], month: Date): BaseEvent[] {
  const start = new Date(month.getFullYear(), month.getMonth(), 1)
  const end = new Date(month.getFullYear(), month.getMonth()+1, 0)
  const out: BaseEvent[] = []
  for (const e of list){
    const baseStart = new Date(e.startISO); const baseEnd = new Date(e.endISO); const dur = +baseEnd - +baseStart
    if (!e.recurrence || e.recurrence.kind==='none'){
      if (+baseStart <= +end && +baseEnd >= +start) out.push(e)
      continue
    }
    if (e.recurrence.kind==='daily'){
      let c = new Date(baseStart)
      while (+c <= +end){
        if (+c >= +start){
          const s = new Date(c)
          out.push({ ...e, id: `${e.id}-${+s}`, startISO: s.toISOString(), endISO: new Date(+s+dur).toISOString() })
        }
        c = addDays(c, e.recurrence.interval)
      }
    }
    if (e.recurrence.kind==='weekly'){
      for (let d = new Date(start); +d <= +end; d = addDays(d, 1)){
        if (e.recurrence.weekdays.includes(d.getDay()) && +d >= +new Date(fmt(baseStart))){
          const s = new Date(d)
          s.setHours(baseStart.getHours(), baseStart.getMinutes(), 0, 0)
          out.push({ ...e, id: `${e.id}-${+s}`, startISO: s.toISOString(), endISO: new Date(+s+dur).toISOString() })
        }
      }
    }
    if (e.recurrence.kind==='cycle'){
      const pattern = e.recurrence.pattern
      const cycleLen = pattern.reduce((a,b)=>a+b.durationDays,0)
      let anchor = new Date(baseStart)
      while (+anchor > +start) anchor = addDays(anchor, -cycleLen)
      let dayPtr = new Date(anchor)
      while (+dayPtr <= +end){
        let off = 0
        for (const blk of pattern){
          for (let i=0;i<blk.durationDays;i++){
            const d = addDays(dayPtr, off)
            if (+d >= +start && +d <= +end){
              const s = new Date(d); s.setHours(baseStart.getHours(), baseStart.getMinutes(), 0, 0)
              out.push({ ...e, id: `${e.id}-${+s}`, title: blk.label||e.title, color: blk.color||e.color, startISO: s.toISOString(), endISO: new Date(+s+dur).toISOString() })
            }
            off++
          }
        }
        dayPtr = addDays(dayPtr, cycleLen)
      }
    }
  }
  return out
}

export default function App(){
  const today = new Date()
  const [month, setMonth] = useState<Date>(startOfMonth(today))
  const [events, setEvents] = useState<BaseEvent[]>(() => load())

  // editor state (간단)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('주간근무')
  const [type, setType] = useState<EventType>('shift')
  const [date, setDate] = useState(fmt(today))
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('18:00')
  const [notify, setNotify] = useState('30')
  const [rec, setRec] = useState<Recurrence['kind']>('none')
  const [weekly, setWeekly] = useState<number[]>([1,2,3,4,5])
  const [dailyEvery, setDailyEvery] = useState('1')
  const [cycle, setCycle] = useState<Array<{label:string;durationDays:number;color?:string}>>([
    { label:'주간', durationDays:1, color:'#fde68a' },
    { label:'야간', durationDays:1, color:'#a7f3d0' },
    { label:'휴무', durationDays:2, color:'#e5e7eb' },
  ])

  const visible = useMemo(()=> expand(events, month), [events, month])

  // simple in-tab alert
  useEffect(()=>{
    const t = setInterval(()=>{
      const now = Date.now()
      for (const e of visible){
        if (!e.notifyMinutesBefore) continue
        const start = new Date(e.startISO).getTime()
        const when = start - e.notifyMinutesBefore*60*1000
        if (now >= when && now <= when + 1000*30){
          alert(`알림: ${e.title}`)
        }
      }
    }, 30000)
    return ()=>clearInterval(t)
  }, [visible])

  const days = useMemo(()=>{
    const s = startOfMonth(month); const e = endOfMonth(month)
    const first = new Date(s); first.setDate(1 - s.getDay())
    const arr: Date[] = []
    for (let i=0;i<42;i++) arr.push(addDays(first, i))
    return arr
  },[month])

  function addEvent(){
    const base: BaseEvent = {
      id: uuid(),
      type, title: title || (type==='shift'?'근무':'개인'),
      startISO: toISO(date, startTime),
      endISO: toISO(date, endTime),
      color: type==='shift' ? '#E0F2FE' : '#F1F5F9',
      notifyMinutesBefore: notify ? parseInt(notify) : undefined,
      recurrence: (()=>{
        if (rec==='daily') return { kind:'daily', interval: parseInt(dailyEvery||'1') } as Recurrence
        if (rec==='weekly') return { kind:'weekly', weekdays: weekly } as Recurrence
        if (rec==='cycle') return { kind:'cycle', pattern: cycle } as Recurrence
        return { kind:'none' } as Recurrence
      })(),
    }
    const next = [...events, base]
    setEvents(next); save(next); setOpen(false)
  }

  function removeBase(id:string){
    const next = events.filter(e=>e.id!==id)
    setEvents(next); save(next)
  }

  return (
    <div className="container">
      <div className="toolbar">
        <div style={{display:'flex', gap:8, alignItems:'center'}}>
          <button className="btn" onClick={()=>setMonth(new Date(month.getFullYear(), month.getMonth()-1, 1))}>◀</button>
          <strong>{month.getFullYear()}년 {month.getMonth()+1}월</strong>
          <button className="btn" onClick={()=>setMonth(new Date(month.getFullYear(), month.getMonth()+1, 1))}>▶</button>
        </div>
        <button className="btn primary" onClick={()=>setOpen(true)}>+ 새 일정</button>
      </div>

      <div className="grid" style={{marginTop:8}}>
        {['일','월','화','수','목','금','토'].map(d=>(<div key={d} className="weekday">{d}</div>))}
        {days.map((d,i)=>{
          const inMonth = d.getMonth()===month.getMonth()
          const isT = isSameDay(d, new Date())
          const list = visible.filter(e=> isSameDay(new Date(e.startISO), d) )
          return (
            <div key={i} className="cell" style={{opacity:inMonth?1:0.38}}>
              <span className={'day '+(isT?'today':'')}>{d.getDate()}</span>
              {list.slice(0,3).map(e=>(
                <div key={e.id} className="pill" title={e.title} style={{background:e.color || '#eef2ff'}}>{e.title}</div>
              ))}
            </div>
          )
        })}
      </div>

      <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginTop:12}}>
        <div className="side">
          <h3 style={{marginTop:0}}>빠른 추가</h3>
          <div className="field"><label>제목</label><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="예: 주간근무" /></div>
          <div className="two">
            <div className="field"><label>날짜</label><input type="date" value={date} onChange={e=>setDate(e.target.value)} /></div>
            <div className="field"><label>유형</label>
              <select value={type} onChange={e=>setType(e.target.value as EventType)} style="width:100%; padding:8px 10px; border:1px solid #e5e7eb; border-radius:10px;">
                <option value="shift">근무</option>
                <option value="personal">개인</option>
              </select>
            </div>
          </div>
          <div className="two">
            <div className="field"><label>시작</label><input type="time" value={startTime} onChange={e=>setStartTime(e.target.value)} /></div>
            <div className="field"><label>종료</label><input type="time" value={endTime} onChange={e=>setEndTime(e.target.value)} /></div>
          </div>
          <div className="field"><label>알림(분 전)</label><input value={notify} onChange={e=>setNotify(e.target.value)} placeholder="예: 30" /></div>

          <div className="field"><label>반복</label>
            <div className="row">
              {(['none','daily','weekly','cycle'] as Recurrence['kind'][]).map(k=>(
                <div key={k} className={'chip '+(rec===k?'active':'')} onClick={()=>setRec(k)}>{k}</div>
              ))}
            </div>
          </div>

          {rec==='daily' && (
            <div className="field"><label>매 n일</label><input value={dailyEvery} onChange={e=>setDailyEvery(e.target.value)} /></div>
          )}

          {rec==='weekly' && (
            <div className="field">
              <label>요일</label>
              <div className="row">
                {['일','월','화','수','목','금','토'].map((d,i)=>{
                  const on = weekly.includes(i)
                  return <div key={d} className={'chip '+(on?'active':'')} onClick={()=> setWeekly(prev=> on? prev.filter(x=>x!==i) : [...prev,i])}>{d}</div>
                })}
              </div>
            </div>
          )}

          {rec==='cycle' && (
            <div className="field">
              <label>교대 사이클 단계</label>
              {cycle.map((blk, idx)=>(
                <div key={idx} style={{border:'1px solid #e5e7eb', borderRadius:10, padding:8, margin:'6px 0', background:'#fff'}}>
                  <div className="two">
                    <div className="field"><label>라벨</label><input value={blk.label} onChange={e=> setCycle(p=> p.map((b,i)=> i===idx? {...b, label:e.target.value}: b))} /></div>
                    <div className="field"><label>일수</label><input value={String(blk.durationDays)} onChange={e=> setCycle(p=> p.map((b,i)=> i===idx? {...b, durationDays: Math.max(1, parseInt(e.target.value||'1'))}: b))} /></div>
                  </div>
                  <div className="field"><label>색상</label><input value={blk.color||''} onChange={e=> setCycle(p=> p.map((b,i)=> i===idx? {...b, color: e.target.value || undefined}: b))} placeholder="#E0F2FE" /></div>
                  <div className="row"><div className="chip" onClick={()=> setCycle(p=> p.filter((_,i)=>i!==idx))}>삭제</div></div>
                </div>
              ))}
              <div className="row"><div className="chip" onClick={()=> setCycle(p=> [...p, { label:'근무', durationDays:1, color:'#E0F2FE' }])}>단계 추가</div></div>
            </div>
          )}

          <div className="row">
            <div className="chip active" onClick={addEvent}>저장</div>
          </div>
          <p style={{color:'#64748b'}}>저장하면 달력에 표시됩니다. 알림은 브라우저 탭이 켜져 있을 때 팝업(alert)으로 동작합니다.</p>
        </div>

        <div className="side">
          <h3 style={{marginTop:0}}>내 일정(원본)</h3>
          {events.length===0 ? <p style={{color:'#64748b'}}>아직 일정이 없습니다.</p> : events.map(e=> (
            <div key={e.id} style={{border:'1px solid #e5e7eb', borderRadius:12, padding:10, marginBottom:8}}>
              <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                <strong>{e.title} <span style={{color:'#64748b'}}>({e.type==='shift'?'근무':'개인'})</span></strong>
                <button className="btn" onClick={()=>removeBase(e.id)}>삭제</button>
              </div>
              <div style={{color:'#334155', marginTop:4}}>{new Date(e.startISO).toLocaleString()} → {new Date(e.endISO).toLocaleString()}</div>
              <div style={{color:'#64748b', marginTop:4}}>반복: {e.recurrence?.kind ?? 'none'} {e.notifyMinutesBefore?`/ 알림 ${e.notifyMinutesBefore}분 전`:''}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
