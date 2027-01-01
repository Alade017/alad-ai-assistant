import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react'

type Props = { value: string; onChange: (value: string) => void; required?: boolean; disabled?: boolean }
function useDismiss(ref: RefObject<HTMLDivElement | null>, close: () => void, open: boolean) {
  useEffect(() => {
    if (!open) return
    const pointer = (event: PointerEvent) => { if (event.target instanceof Node && !ref.current?.contains(event.target)) close() }
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    document.addEventListener('pointerdown', pointer)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', pointer); document.removeEventListener('keydown', key) }
  }, [close, open, ref])
}
const dateKey = (d: Date) => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
const parseDate = (v: string) => { const [y,m,d] = v.split('-').map(Number); return y && m && d ? new Date(y,m-1,d,12) : new Date() }

export function DateField({value,onChange,required,disabled}: Props) {
  const [open,setOpen] = useState(false)
  const [month,setMonth] = useState(() => { const d=parseDate(value); return new Date(d.getFullYear(),d.getMonth(),1) })
  const ref=useRef<HTMLDivElement>(null), id=useId(), selected=parseDate(value)
  useDismiss(ref,()=>setOpen(false),open)
  const first=new Date(month.getFullYear(),month.getMonth(),1)
  const start=new Date(first.getFullYear(),first.getMonth(),1-((first.getDay()+6)%7))
  const days=Array.from({length:42},(_,i)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+i))
  const label=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric'}).format(selected)
  return <div ref={ref} className="alad-picker-field">
    <button id={id} type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-label="Choose date" onClick={()=>{setMonth(new Date(selected.getFullYear(),selected.getMonth(),1));setOpen(v=>!v)}} className="alad-picker-trigger"><span>{value?label:'Select date'}</span><CalendarDays size={17}/></button>
    {required && <input aria-hidden="true" tabIndex={-1} className="alad-picker-required" value={value} onChange={()=>undefined} required/>}
    {open && <div className="alad-picker-popover alad-date-popover" role="dialog" aria-label="Choose a date">
      <div className="alad-picker-popover-head"><button type="button" aria-label="Previous month" onClick={()=>setMonth(d=>new Date(d.getFullYear(),d.getMonth()-1,1))}><ChevronLeft size={17}/></button><strong>{new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric'}).format(month)}</strong><button type="button" aria-label="Next month" onClick={()=>setMonth(d=>new Date(d.getFullYear(),d.getMonth()+1,1))}><ChevronRight size={17}/></button></div>
      <div className="alad-date-grid alad-date-weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=><span key={x}>{x}</span>)}</div>
      <div className="alad-date-grid">{days.map(day=>{const key=dateKey(day),active=key===value,inMonth=day.getMonth()===month.getMonth(),today=key===dateKey(new Date());return <button key={key} type="button" aria-pressed={active} className={'alad-date-day'+(active?' is-selected':'')+(!inMonth?' is-muted':'')+(today?' is-today':'')} onClick={()=>{onChange(key);setOpen(false)}}>{day.getDate()}</button>})}</div>
      <div className="alad-picker-popover-foot"><button type="button" onClick={()=>{onChange(dateKey(new Date()));setOpen(false)}}>Today</button><button type="button" onClick={()=>setOpen(false)}>Done</button></div>
    </div>}
  </div>
}

export function TimeField({value,onChange,disabled}: Props) {
  const [open,setOpen]=useState(false), ref=useRef<HTMLDivElement>(null), id=useId()
  const [hour,minute]=(value||'09:00').split(':').map(Number)
  useDismiss(ref,()=>setOpen(false),open)
  const update=(h:number,m:number)=>onChange(String(h).padStart(2,'0')+':'+String(m).padStart(2,'0'))
  return <div ref={ref} className="alad-picker-field">
    <button id={id} type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-label="Choose time" onClick={()=>setOpen(v=>!v)} className="alad-picker-trigger"><span>{String(hour).padStart(2,'0')}:{String(minute).padStart(2,'0')}</span><Clock3 size={17}/></button>
    {open && <div className="alad-picker-popover alad-time-popover" role="dialog" aria-label="Choose a time">
      <div className="alad-time-columns"><div><span className="alad-time-column-label">Hour</span><div className="alad-time-options">{Array.from({length:24},(_,n)=><button type="button" key={n} aria-pressed={hour===n} className={hour===n?'is-selected':''} onClick={()=>update(n,minute)}>{String(n).padStart(2,'0')}</button>)}</div></div><div><span className="alad-time-column-label">Minute</span><div className="alad-time-options">{Array.from({length:12},(_,n)=>n*5).map(n=><button type="button" key={n} aria-pressed={minute===n} className={minute===n?'is-selected':''} onClick={()=>update(hour,n)}>{String(n).padStart(2,'0')}</button>)}</div></div></div>
      <div className="alad-picker-popover-foot"><span>24-hour time</span><button type="button" onClick={()=>setOpen(false)}><Check size={14}/> Done</button></div>
    </div>}
  </div>
}

type Option={value:string;label:string}
export function SelectField({value,onChange,options,ariaLabel,disabled}:{value:string;onChange:(v:string)=>void;options:Option[];ariaLabel:string;disabled?:boolean}) {
  const [open,setOpen]=useState(false),ref=useRef<HTMLDivElement>(null)
  const selected=options.find(o=>o.value===value)
  useDismiss(ref,()=>setOpen(false),open)
  return <div ref={ref} className="alad-picker-field">
    <button type="button" disabled={disabled} aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} onClick={()=>setOpen(v=>!v)} className="alad-picker-trigger"><span>{selected?.label??'Select an option'}</span><ChevronDown size={16}/></button>
    {open && <div className="alad-picker-popover alad-select-popover" role="listbox" aria-label={ariaLabel}>{options.map(o=><button type="button" role="option" aria-selected={value===o.value} key={o.value} className={value===o.value?'is-selected':''} onClick={()=>{onChange(o.value);setOpen(false)}}><span>{o.label}</span>{value===o.value&&<Check size={15}/>}</button>)}</div>}
  </div>
}
