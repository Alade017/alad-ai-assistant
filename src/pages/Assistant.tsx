import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Archive,
  ChevronDown,
  Copy,
  Mic,
  MoreHorizontal,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react'
import { aiService } from '../services/ai/aiService'
import type { ChatMessage, Conversation } from '../types/conversation'

const initialConversation: Conversation = {
  id: '1',
  title: 'New conversation',
  updatedAt: 'Just now',
  messages: [],
}

const conversationSeed: Conversation[] = [
  initialConversation,
  { id: '2', title: 'Quarterly planning', updatedAt: '18 min', messages: [] },
  { id: '3', title: 'Website launch notes', updatedAt: '2 hr', messages: [] },
  { id: '4', title: 'Travel itinerary', updatedAt: 'Yesterday', messages: [] },
]

function formatMessage(content: string) {
  const parts = content.split(/```(?:\w+)?\n?/) 
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return <pre key={index} data-technical="true" className="my-3 overflow-x-auto rounded-xl bg-slate-950 p-4 text-[12px] leading-5 text-slate-100"><code>{part.trim()}</code></pre>
    }
    return <span key={index} className="whitespace-pre-wrap">{part}</span>
  })
}

export function Assistant() {
  const [conversations, setConversations] = useState(conversationSeed)
  const [activeId, setActiveId] = useState(initialConversation.id)
  const [draft, setDraft] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [model, setModel] = useState('ALAD Intelligence')
  const [search, setSearch] = useState('')
  const [voiceListening, setVoiceListening] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const active = conversations.find((conversation) => conversation.id === activeId) ?? conversations[0]

  const updateActive = (messages: ChatMessage[]) => {
    setConversations((current) => current.map((conversation) => conversation.id === activeId ? { ...conversation, messages, updatedAt: 'Just now' } : conversation))
  }

  const sendMessage = async () => {
    const text = draft.trim()
    if (!text || streaming) return

    const userMessage: ChatMessage = { id: crypto.randomUUID(), conversationId: activeId, role: 'user', content: text, status: 'complete', timestamp: 'Now', attachments: [], tools: [], feedback: null }
    const assistantMessage: ChatMessage = { id: crypto.randomUUID(), conversationId: activeId, role: 'assistant', content: '', status: 'streaming', timestamp: 'Now', attachments: [], tools: [], feedback: null }
    const nextMessages = [...active.messages, userMessage, assistantMessage]
    updateActive(nextMessages)
    setDraft('')
    setStreaming(true)

    if (active.title === 'New conversation') {
      setConversations((current) => current.map((conversation) => conversation.id === activeId ? { ...conversation, title: text.slice(0, 32) } : conversation))
    }

    await aiService.streamMessage(text, active.messages, (chunk) => {
      setConversations((current) => current.map((conversation) => {
        if (conversation.id !== activeId) return conversation
        const messages = conversation.messages.map((message) => message.id === assistantMessage.id ? { ...message, content: message.content + chunk } : message)
        return { ...conversation, messages }
      }))
      window.requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }))
    })
    setStreaming(false)
  }

  const regenerate = async () => {
    const lastUser = [...active.messages].reverse().find((message) => message.role === 'user')
    if (!lastUser || streaming) return
    const withoutLastAssistant = active.messages.filter((message, index) => !(message.role === 'assistant' && index === active.messages.length - 1))
    const assistantMessage: ChatMessage = { id: crypto.randomUUID(), role: 'assistant', content: '', timestamp: 'Now' }
    updateActive([...withoutLastAssistant, assistantMessage])
    setStreaming(true)
    await aiService.streamMessage(lastUser.content, withoutLastAssistant, (chunk) => {
      setConversations((current) => current.map((conversation) => conversation.id === activeId ? {
        ...conversation,
        messages: conversation.messages.map((message) => message.id === assistantMessage.id ? { ...message, content: message.content + chunk } : message),
      } : conversation))
    })
    setStreaming(false)
  }

  const newConversation = () => {
    const conversation: Conversation = { id: crypto.randomUUID(), title: 'New conversation', updatedAt: 'Just now', messages: [] }
    setConversations((current) => [conversation, ...current])
    setActiveId(conversation.id)
  }

  const deleteConversation = (id: string) => {
    const remaining = conversations.filter((conversation) => conversation.id !== id)
    setConversations(remaining)
    if (activeId === id) setActiveId(remaining[0]?.id ?? '')
  }

  const filteredConversations = conversations.filter((conversation) => conversation.title.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden bg-white">
      <aside className="hidden w-[244px] shrink-0 border-r border-slate-200 bg-slate-50/60 md:flex md:flex-col">
        <div className="p-3">
          <button type="button" onClick={newConversation} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:ring-blue-200"><Plus size={16} /> New chat</button>
          <div className="mt-3 flex h-9 items-center gap-2 rounded-lg px-2 text-slate-400"><Search size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400" /></div>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          {filteredConversations.map((conversation) => (
            <div key={conversation.id} className={`group flex items-center rounded-xl ${activeId === conversation.id ? 'bg-white shadow-sm ring-1 ring-slate-200' : 'hover:bg-white/70'}`}>
              <button type="button" onClick={() => setActiveId(conversation.id)} className="min-w-0 flex-1 px-3 py-2.5 text-left">
                <span className="block truncate text-xs font-semibold text-slate-700">{conversation.title}</span>
                <span className="mt-0.5 block text-[10px] text-slate-400">{conversation.updatedAt}</span>
              </button>
              {conversations.length > 1 && <button type="button" onClick={() => deleteConversation(conversation.id)} className="mr-2 hidden h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-red-500 group-hover:grid" aria-label={`Delete ${conversation.title}`}><Trash2 size={13} /></button>}
            </div>
          ))}
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4 sm:px-6">
          <button type="button" onClick={() => setModel(model === 'ALAD Intelligence' ? 'ALAD Fast' : 'ALAD Intelligence')} className="flex items-center gap-2 text-sm font-semibold text-slate-800">{model}<ChevronDown size={14} className="text-slate-400" /></button>
          <div className="flex items-center gap-1"><button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-50" aria-label="Archive conversation"><Archive size={16} /></button><button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-50" aria-label="Conversation menu"><MoreHorizontal size={17} /></button></div>
        </header>

        {active.messages.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-5 pb-16">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-xl text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-lg shadow-blue-100"><Sparkles size={21} /></span>
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-blue-600">ALAD Intelligence</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">How can I help you today?</h2>
              <p className="mt-2 text-sm text-slate-500">Turn ideas into clear plans, decisions, and next steps.</p>
              <div className="mt-7 grid gap-2 text-left sm:grid-cols-2">
                {['Create a focused weekly plan', 'Review my project priorities', 'Draft a clear project brief', 'Explain a piece of code'].map((prompt) => (
                  <button key={prompt} type="button" onClick={() => setDraft(prompt)} className="rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium text-slate-600 transition hover:border-blue-200 hover:bg-blue-50/50">{prompt}</button>
                ))}
              </div>
            </motion.div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-3xl space-y-6">
              <AnimatePresence initial={false}>
                {active.messages.map((message) => (
                  <motion.div key={message.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`group max-w-[88%] ${message.role === 'user' ? '' : 'w-full'}`}>
                      {message.role === 'assistant' && <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold text-slate-500"><Sparkles size={13} className="text-blue-600" /> ALAD <span className="font-normal text-slate-400">· {message.timestamp}</span></p>}
                      <div className={`text-sm leading-6 ${message.role === 'user' ? 'rounded-2xl rounded-br-md bg-slate-900 px-4 py-3 text-white' : 'text-slate-700'}`}>
                        {formatMessage(message.content)}
                        {message.role === 'assistant' && streaming && message === active.messages[active.messages.length - 1] && <span className="ml-1 inline-block h-4 w-1 animate-pulse rounded-full bg-blue-600 align-middle" />}
                      </div>
                      {message.role === 'user' && <p className="mt-1.5 text-right text-[10px] text-slate-400">{message.timestamp}</p>}
                      {message.role === 'assistant' && message.content && (
                        <div className="mt-2 flex items-center gap-1 text-slate-400">
                          <button type="button" onClick={() => void navigator.clipboard?.writeText(message.content)} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-slate-100" aria-label="Copy response"><Copy size={13} /></button>
                          <button type="button" onClick={() => void regenerate()} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-slate-100" aria-label="Regenerate response"><RefreshCw size={13} /></button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              <div ref={bottomRef} />
            </div>
          </div>
        )}

        <div className="shrink-0 px-4 pb-4 sm:px-6">
          <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_8px_30px_rgba(15,23,42,0.07)] focus-within:border-blue-300">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage() }
              }}
              rows={2}
              placeholder="Message ALAD…"
              className="max-h-32 w-full resize-none border-0 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-slate-400"
            />
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1"><button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100" aria-label="Attach file"><Paperclip size={16} /></button><button type="button" onClick={() => setVoiceListening((current) => !current)} className={`grid h-8 w-8 place-items-center rounded-lg ${voiceListening ? 'bg-red-50 text-red-500' : 'text-slate-400 hover:bg-slate-100'}`} aria-label="Toggle voice input"><Mic size={16} /></button>{voiceListening && <span className="text-[10px] font-medium text-red-500">Listening…</span>}</div>
              <button type="button" onClick={() => void sendMessage()} disabled={!draft.trim() || streaming} className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-white disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400" aria-label="Send message">{streaming ? <Square size={13} fill="currentColor" /> : <Send size={15} />}</button>
            </div>
          </div>
          <p className="mt-2 text-center text-[10px] text-slate-400">Mock AI demonstration · responses are generated locally</p>
        </div>
      </section>
    </div>
  )
}
