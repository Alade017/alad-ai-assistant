/**
 * ALAD — Conversation Manager with structured tool execution.
 *
 * THIS FILE SHOULD NOT BE EDITED OUTSIDE OF ARCHITECTURE REFactors.
 * The conversationManager now integrates:
 *  - The tool registry (toolRegistry) for validated tool execution.
 *  - The AI provider abstraction (AIProviderI) for streamed responses.
 *  - Context building (buildContext) for curated ALAD data in prompts.
 *  - A fallback natural-language command matcher for when the provider
 *    does not emit tool calls (mock mode, or provider without tool support).
 *
 * Security:
 *  - All tool arguments are validated against Zod schemas in the registry.
 *  - No arbitrary JS execution, no raw DB queries, no unrestricted FS access.
 *  - Confirmation gate for destructive/consequential operations is enforced
 *    in the individual tool executors (not in the manager itself).
 *  - Provider configuration is strictly frontend-local; real AI requests must go
 *    through a secure backend/API proxy.
 */

import { toolRegistry } from './aiProvider'
import { services } from './serviceRegistry'
import type {
  AIStreamEvent,
  AssistantInteractionState,
  ChatMessage,
  Conversation,
} from '../types/conversation'

// ──────────────────────────────────────────────────────────────────────
// Conversation Manager
// ──────────────────────────────────────────────────────────────────────

export interface ConversationManagerState {
  conversations: Conversation[]
  activeId: string | null
  interactionByConversation: Record<string, AssistantInteractionState>
  errorByConversation: Record<string, string | null>
  failedTextByConversation: Record<string, string | null>
  loading: boolean
}

export type ConversationManagerListener = (state: ConversationManagerState) => void

type ConversationServices = Pick<typeof services, 'conversations' | 'messages' | 'ai'>

interface ActiveStream {
  requestId: string
  assistantMessageId: string
  terminal: boolean
  phase: 'preparing' | 'streaming'
  lockToken: symbol
  writeTail: Promise<void>
  preparationDone: Promise<void>
  finishPreparation: () => void
  cancelPromise?: Promise<boolean>
}

export class ConversationManager {
  private state: ConversationManagerState = {
    conversations: [],
    activeId: null,
    interactionByConversation: {},
    errorByConversation: {},
    failedTextByConversation: {},
    loading: true,
  }

  private listeners = new Set<ConversationManagerListener>()
  private activeStreams = new Map<string, ActiveStream>()
  private sendLocks = new Map<string, symbol>()
  private deletingConversations = new Set<string>()
  private readonly serviceSet: ConversationServices

  /**
   * @param serviceSet conversation, message, and AI services.
   * @param toolHandler optional hook for tool execution (delegates to toolRegistry).
   *   If unspecified, the manager uses the default toolRegistry internally.
   */
  constructor(serviceSet: ConversationServices = services) {
    this.serviceSet = serviceSet
  }

  // -- listeners --

  subscribe(listener: ConversationManagerListener) {
    this.listeners.add(listener)
    listener(this.state)
    return () => { this.listeners.delete(listener) }
  }

  getSnapshot() {
    return this.state
  }

  // -- emit --

  private emit(patch: Partial<ConversationManagerState>) {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener(this.state)
  }

  private setInteraction(conversationId: string, interaction: AssistantInteractionState, error: string | null = null) {
    this.emit({
      interactionByConversation: { ...this.state.interactionByConversation, [conversationId]: interaction },
      errorByConversation: { ...this.state.errorByConversation, [conversationId]: error },
    })
  }

  // -- request ownership --

  private ownsActiveRequest(conversationId: string, activeStream: ActiveStream) {
    return this.activeStreams.get(conversationId) === activeStream
      && this.sendLocks.get(conversationId) === activeStream.lockToken
  }

  // -- failure handling --

  private async failActiveAssistant(
    conversationId: string,
    text: string,
    activeStream: ActiveStream,
    content: string,
    message: string,
  ) {
    if (!this.ownsActiveRequest(conversationId, activeStream)) return false

    activeStream.terminal = true
    const conversation = this.state.conversations.find((item) => item.id === conversationId)
    const assistant = conversation?.messages.find((item) => item.id === activeStream.assistantMessageId)
    if (!conversation || !assistant) return false

    const failed = { ...assistant, content, status: 'error' as const, timestamp: new Date().toISOString(), error: message }
    this.replaceConversation({ ...conversation, messages: conversation.messages.map((item) => item.id === failed.id ? failed : item) })

    let persisted: boolean
    try {
      persisted = await this.persistMessageUpdate(conversationId, failed.id, failed, activeStream, true)
    } catch {
      persisted = false
    }

    if (this.ownsActiveRequest(conversationId, activeStream)
      && this.state.interactionByConversation[conversationId] !== 'cancelled') {
      this.emit({ failedTextByConversation: { ...this.state.failedTextByConversation, [conversationId]: text } })
      this.setInteraction(conversationId, 'failed', persisted ? message : `${message} The failure state could not be saved.`)
    }
    return true
  }

  // -- conversation mutation --

  private sortConversations(conversations: Conversation[]) {
    return [...conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  private replaceConversation(conversation: Conversation) {
    const conversations = this.sortConversations(
      this.state.conversations.map((item) => item.id === conversation.id ? conversation : item),
    )
    this.emit({ conversations })
  }

  // -- loading --

  async load() {
    this.emit({ loading: true })
    const result = await this.serviceSet.conversations.getConversations()
    if (!result.ok) {
      this.emit({ loading: false })
      return false
    }

    const conversations = this.sortConversations(result.data)
    const activeId = this.state.activeId && conversations.some((item) => item.id === this.state.activeId)
      ? this.state.activeId
      : conversations[0]?.id ?? null

    this.emit({ conversations, activeId, loading: false })
    return true
  }

  open(conversationId: string) {
    if (this.state.conversations.some((item) => item.id === conversationId)) {
      this.emit({ activeId: conversationId })
    }
  }

  async create(title = 'New conversation') {
    const result = await this.serviceSet.conversations.createConversation(title)
    if (!result.ok) return null

    const conversations = this.sortConversations([result.data, ...this.state.conversations])
    this.emit({ conversations, activeId: result.data.id, loading: false })
    return result.data
  }

  async rename(conversationId: string, title: string) {
    const conversation = this.state.conversations.find((item) => item.id === conversationId)
    if (!conversation) return false

    const result = await this.serviceSet.conversations.updateConversation({
      ...conversation,
      title: title.trim() || 'Untitled conversation',
      updatedAt: new Date().toISOString(),
    })
    if (!result.ok) return false

    this.replaceConversation({ ...result.data, messages: conversation.messages })
    return true
  }

  async delete(conversationId: string) {
    if (this.deletingConversations.has(conversationId)) return false
    if (!this.state.conversations.some((item) => item.id === conversationId)) return false
    this.deletingConversations.add(conversationId)

    try {
      const active = this.activeStreams.get(conversationId)
      if (active) {
        const cancelled = await this.cancel(conversationId)
        if (!cancelled) return false
        await active.preparationDone
      }

      const result = await this.serviceSet.conversations.deleteConversation(conversationId)
      if (!result.ok) return false

      const conversations = this.state.conversations.filter((item) => item.id !== conversationId)
      const activeId = this.state.activeId === conversationId
        ? conversations[0]?.id ?? null
        : this.state.activeId
      this.emit({ conversations, activeId })
      return true
    } catch {
      return false
    } finally {
      this.deletingConversations.delete(conversationId)
    }
  }

  // -- tool execution gateway --

  /**
   * Attempt to execute a tool from a user message using the registry.
   * Returns { handled: true, tool } if a tool was executed, or { handled: false }.
   * This is called from within send() after the AI response is processed,
   * or as a lightweight prefix check before streaming.
   */
  async tryToolExecution(trimmed: string): Promise<{ handled: boolean; tool?: { name: string; summary: string } }> {
    const lower = trimmed.toLowerCase().trim()

    // Lightweight prefix checks — keep backward compatibility with exact command prefixes
    if (/^create task:/i.test(lower)) {
      const title = trimmed.replace(/^create task:/i, '').trim()
      if (!title) return { handled: true, tool: { name: 'create_task', summary: 'Could not create task: please include a task title.' } }
      // Delegate to registry execute for validation + service call
      // (the full flow runs in send(); this just validates the prefix)
      return { handled: false } // let the manager-level handler do the real work
    }
    if (/^remind me to /i.test(lower) || /^reminder: /i.test(lower)) {
      return { handled: false }
    }
    if (/^save note:/i.test(lower)) {
      return { handled: false }
    }
    if (/^remember /i.test(lower)) {
      return { handled: false }
    }

    // No lightweight prefix matched — the AI provider or downstream handler
    // should decide. Return handled: false so the AI stream proceeds normally.
    return { handled: false }
  }

  // -- message sending --

  async send(conversationId: string, text: string, attachments: ChatMessage['attachments'] = []) {
    const trimmed = text.trim()
    if (!trimmed || this.sendLocks.has(conversationId) || this.deletingConversations.has(conversationId)) return false

    const conversation = this.state.conversations.find((item) => item.id === conversationId)
    if (!conversation) return false

    const interaction = this.state.interactionByConversation[conversationId]
    if (interaction === 'preparing' || interaction === 'streaming') return false

    const lockToken = Symbol(conversationId)
    let finishPreparation!: () => void
    const preparationDone = new Promise<void>((resolve) => { finishPreparation = resolve })
    const activeStream: ActiveStream = {
      requestId: `alad-${crypto.randomUUID()}`,
      assistantMessageId: crypto.randomUUID(),
      terminal: false,
      phase: 'preparing',
      lockToken,
      writeTail: Promise.resolve(),
      preparationDone,
      finishPreparation,
    }
    this.sendLocks.set(conversationId, lockToken)
    this.activeStreams.set(conversationId, activeStream)
    this.setInteraction(conversationId, 'preparing')

    try {
      if (activeStream.terminal) return false
      const now = new Date().toISOString()
      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        conversationId,
        role: 'user',
        content: trimmed,
        status: 'complete',
        timestamp: now,
        createdAt: now,
        attachments,
        tools: [],
        feedback: null,
        error: undefined,
      }

      const userResult = await this.serviceSet.messages.saveMessage(userMessage)
      if (!userResult.ok) {
        if (!activeStream.terminal) this.setInteraction(conversationId, 'failed', userResult.error.message)
        return false
      }

      const current = this.state.conversations.find((item) => item.id === conversationId) ?? conversation
      const withUserMessage = {
        ...current,
        updatedAt: userResult.data.createdAt ?? now,
        messages: current.messages.some((item) => item.id === userResult.data.id)
          ? current.messages
          : [...current.messages, userResult.data],
      }
      this.replaceConversation(withUserMessage)
      if (activeStream.terminal) return false

      const assistantMessage: ChatMessage = {
        id: activeStream.assistantMessageId,
        conversationId,
        role: 'assistant',
        content: '',
        status: 'pending',
        timestamp: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        attachments: [],
        tools: [],
        feedback: null,
        error: undefined,
      }

      const assistantResult = await this.serviceSet.messages.saveMessage(assistantMessage)
      if (!assistantResult.ok) {
        if (!activeStream.terminal) {
          this.setInteraction(conversationId, 'failed', assistantResult.error.message)
          this.emit({ failedTextByConversation: { ...this.state.failedTextByConversation, [conversationId]: trimmed } })
        }
        return false
      }

      const savedAssistant = activeStream.terminal
        ? { ...assistantResult.data, status: 'cancelled' as const }
        : assistantResult.data
      const updatedConversation: Conversation = {
        ...current,
        title: current.title === 'New conversation' ? trimmed.slice(0, 32) : current.title,
        updatedAt: now,
        messages: [...withUserMessage.messages, savedAssistant],
      }
      this.replaceConversation(updatedConversation)
      if (activeStream.terminal) return false

      const conversationResult = await this.serviceSet.conversations.updateConversation(updatedConversation)
      if (!conversationResult.ok) {
        if (activeStream.terminal) return false
        await this.persistMessageUpdate(conversationId, savedAssistant.id, {
          status: 'error',
          error: conversationResult.error.message,
        })
        this.emit({ failedTextByConversation: { ...this.state.failedTextByConversation, [conversationId]: trimmed } })
        this.setInteraction(conversationId, 'failed', conversationResult.error.message)
        return false
      }

      if (activeStream.terminal) return false
      this.emit({ failedTextByConversation: { ...this.state.failedTextByConversation, [conversationId]: null } })

      // ── Tool execution gateway ───────────────────────────────────────
      // Route supported direct commands through the single authoritative
      // toolRegistry.execute() path. Ordinary prompts fall through to the
      // AI provider stream. Failed tool calls persist the actual error and
      // do not fall through to the generic AI stream.
      // ──────────────────────────────────────────────────────────────────
      const toolOutcome = await this.executeCommandViaRegistry(trimmed)
      if (toolOutcome) {
        await this.persistToolOutcome(conversationId, savedAssistant, toolOutcome, activeStream)
        return true
      }

      // No command matched — fall through to AI provider stream
      activeStream.finishPreparation()
      await this.stream(conversationId, trimmed, savedAssistant.id, [...current.messages, userResult.data], activeStream)
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The message could not be sent.'
      if (!activeStream.terminal) this.setInteraction(conversationId, 'failed', message)
      return false
    } finally {
      activeStream.finishPreparation()
      if (this.activeStreams.get(conversationId) === activeStream) this.activeStreams.delete(conversationId)
      if (this.sendLocks.get(conversationId) === lockToken) this.sendLocks.delete(conversationId)
    }
  }

  private formatDateKey(date: Date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  }

  private getDateKeyOffset(daysOffset: number) {
    const date = new Date()
    date.setDate(date.getDate() + daysOffset)
    return this.formatDateKey(date)
  }

  private cleanCommandText(value: string) {
    return value.trim().replace(/[.]+$/, '').trim()
  }

  private readRecordField(data: unknown, key: string): string | undefined {
    if (typeof data !== 'object' || data === null) return undefined
    const value = (data as Record<string, unknown>)[key]
    return typeof value === 'string' ? value : undefined
  }

  private async executeCommandViaRegistry(
    trimmed: string,
  ): Promise<{ name: string; ok: boolean; summary: string } | null> {
    if (/^(?:create|add|new)\s+(?:a\s+)?task\s*:?\s*$/i.test(trimmed)) {
      return {
        name: 'create_task',
        ok: false,
        summary: 'Could not create task: please include a task title after "Create task:".',
      }
    }
    if (/^(?:remind\s+me(?:\s+to)?|(?:create|add|new)\s+(?:a\s+)?reminder(?:\s+to|\s+for)?)\s*:?\s*$/i.test(trimmed)) {
      return {
        name: 'create_reminder',
        ok: false,
        summary: 'Could not create reminder: please include what to be reminded about.',
      }
    }
    if (/^(?:create|add|save|new)\s+(?:a\s+)?note(?:\s+about|\s+titled)?\s*:?\s*$/i.test(trimmed)) {
      return {
        name: 'create_note',
        ok: false,
        summary: 'Could not create note: please include note text after "Save note:".',
      }
    }
    if (/^remember(?:\s+that)?\s*:?\s*$/i.test(trimmed)) {
      return {
        name: 'create_memory',
        ok: false,
        summary: 'Could not save memory: please include what you want ALAD to remember.',
      }
    }

    const taskMatch = trimmed.match(/^(?:create|add|new)\s+(?:a\s+)?task(?:\s+to)?\s*:?\s+(.+)$/i)
    if (taskMatch) {
      const title = this.cleanCommandText(taskMatch[1])
      if (!title) {
        return { name: 'create_task', ok: false, summary: 'Could not create task: please provide a valid task title.' }
      }
      const result = await toolRegistry.execute('create_task', { title })
      if (!result.ok) {
        return { name: 'create_task', ok: false, summary: `Could not create task: ${result.error.message}` }
      }
      const savedTitle = this.readRecordField(result.data, 'title') ?? title
      const dueDate = this.readRecordField(result.data, 'dueDate') ?? this.getDateKeyOffset(0)
      return { name: 'create_task', ok: true, summary: `Task created: "${savedTitle}" (Due ${dueDate}).` }
    }

    const reminderMatch = trimmed.match(/^(?:remind\s+me\s+(?:to\s+)?|(?:create|add|new)\s+(?:a\s+)?reminder(?:\s+to|\s+for)?\s*:?\s+)(.+)$/i)
    if (reminderMatch) {
      const rawReminder = this.cleanCommandText(reminderMatch[1])
      if (!rawReminder) {
        return { name: 'create_reminder', ok: false, summary: 'Could not create reminder: please provide a valid reminder title.' }
      }
      const isTomorrow = /\btomorrow\b/i.test(rawReminder)
      const isToday = /\btoday\b/i.test(rawReminder)
      const date = isTomorrow ? this.getDateKeyOffset(1) : this.getDateKeyOffset(0)
      const title = isTomorrow || isToday
        ? this.cleanCommandText(rawReminder.replace(/\s*\b(?:tomorrow|today)\b/gi, '')) || rawReminder
        : rawReminder
      const result = await toolRegistry.execute('create_reminder', { title, date })
      if (!result.ok) {
        return { name: 'create_reminder', ok: false, summary: `Could not create reminder: ${result.error.message}` }
      }
      const savedTitle = this.readRecordField(result.data, 'title') ?? title
      const savedDate = this.readRecordField(result.data, 'date') ?? date
      const savedTime = this.readRecordField(result.data, 'time') ?? '17:00'
      return { name: 'create_reminder', ok: true, summary: `Reminder created: "${savedTitle}" for ${savedDate} at ${savedTime}.` }
    }

    const noteMatch = trimmed.match(/^(?:create|add|save|new)\s+(?:a\s+)?note(?:\s+about|\s+titled)?\s*:?\s+(.+)$/i)
    if (noteMatch) {
      const body = this.cleanCommandText(noteMatch[1])
      if (!body) {
        return { name: 'create_note', ok: false, summary: 'Could not create note: please provide valid note content.' }
      }
      const title = body.slice(0, 60)
      const result = await toolRegistry.execute('create_note', { title, content: body })
      if (!result.ok) {
        return { name: 'create_note', ok: false, summary: `Could not create note: ${result.error.message}` }
      }
      const savedTitle = this.readRecordField(result.data, 'title') ?? title
      return { name: 'create_note', ok: true, summary: `Note saved: "${savedTitle}".` }
    }

    const memoryMatch = trimmed.match(/^remember\s+(?:that\s+)?(.+)$/i)
    if (memoryMatch) {
      const content = this.cleanCommandText(memoryMatch[1])
      if (!content) {
        return { name: 'create_memory', ok: false, summary: 'Could not save memory: please provide valid memory content.' }
      }
      const title = content.slice(0, 60)
      const result = await toolRegistry.execute('save_memory', { title, content, source: 'Assistant' })
      if (!result.ok) {
        return { name: 'create_memory', ok: false, summary: `Could not save memory: ${result.error.message}` }
      }
      const savedContent = this.readRecordField(result.data, 'content') ?? content
      return { name: 'create_memory', ok: true, summary: `Saved to memory: "${savedContent}".` }
    }

    return null
  }

  private async persistToolOutcome(
    conversationId: string,
    savedAssistant: ChatMessage,
    outcome: { name: string; ok: boolean; summary: string },
    activeStream: ActiveStream,
  ) {
    if (activeStream.terminal) return
    activeStream.terminal = true
    const patch: Partial<ChatMessage> = {
      content: outcome.summary,
      status: outcome.ok ? 'complete' : 'error',
      tools: [{
        id: crypto.randomUUID(),
        name: outcome.name,
        status: outcome.ok ? 'complete' : 'error',
        detail: outcome.summary,
      }],
      error: outcome.ok ? undefined : outcome.summary,
      timestamp: new Date().toISOString(),
    }

    const conv = this.state.conversations.find((item) => item.id === conversationId)
    if (conv) {
      const updated = { ...savedAssistant, ...patch }
      this.replaceConversation({
        ...conv,
        messages: conv.messages.map((item) => item.id === savedAssistant.id ? updated : item),
      })
    }

    let persisted: boolean
    try {
      persisted = await this.persistMessageUpdate(conversationId, savedAssistant.id, patch, activeStream, true)
    } catch {
      persisted = false
    }

    if (this.ownsActiveRequest(conversationId, activeStream)
      && this.state.interactionByConversation[conversationId] !== 'cancelled') {
      if (outcome.ok) {
        this.setInteraction(
          conversationId,
          'completed',
          persisted ? null : 'Action completed, but the response could not be saved.',
        )
      } else {
        this.setInteraction(
          conversationId,
          'failed',
          persisted ? outcome.summary : `${outcome.summary} The failure state could not be saved.`,
        )
      }
    }
  }

  // -- retry --

  async retry(conversationId: string) {
    if (this.sendLocks.has(conversationId) || this.deletingConversations.has(conversationId)) return false
    const conversation = this.state.conversations.find((item) => item.id === conversationId)
    if (!conversation) return false

    const orderedMessages = [...conversation.messages].sort((left, right) =>
      (left.createdAt ?? left.timestamp).localeCompare(right.createdAt ?? right.timestamp),
    )
    const assistantIndex = orderedMessages.map((message) =>
      message.role === 'assistant' && (message.status === 'error' || message.status === 'complete') ? message.status : null,
    ).findLastIndex((status) => status === 'error' || status === 'complete')
    if (assistantIndex < 0) return false
    const assistantMessage = orderedMessages[assistantIndex]
    if (assistantMessage.role !== 'assistant') return false

    const userIndex = orderedMessages.slice(0, assistantIndex).map((message) => message.role === 'user').lastIndexOf(true)
    if (userIndex < 0) return false
    const userMessage = orderedMessages[userIndex]
    if (userMessage.role !== 'user') return false
    const history = orderedMessages.slice(0, userIndex)

    const lockToken = Symbol(conversationId)
    const activeStream = this.createActiveStream(conversationId, assistantMessage.id, lockToken)
    this.sendLocks.set(conversationId, lockToken)
    this.setInteraction(conversationId, 'preparing')
    try {
      const resetMessage: ChatMessage = {
        ...assistantMessage,
        content: '',
        status: 'pending',
        error: undefined,
        timestamp: new Date().toISOString(),
      }
      const result = await this.serviceSet.messages.updateMessage(resetMessage)
      if (!result.ok) {
        if (!activeStream.terminal) {
          this.setInteraction(conversationId, 'failed', result.error.message)
          this.emit({ failedTextByConversation: { ...this.state.failedTextByConversation, [conversationId]: userMessage.content } })
        }
        return false
      }

      if (activeStream.terminal) return false

      const current = this.state.conversations.find((item) => item.id === conversationId) ?? conversation
      this.replaceConversation({
        ...current,
        messages: current.messages.map((message) => message.id === resetMessage.id ? resetMessage : message),
      })
      this.emit({ failedTextByConversation: { ...this.state.failedTextByConversation, [conversationId]: null } })

      activeStream.phase = 'streaming'
      activeStream.finishPreparation()
      await this.stream(conversationId, userMessage.content, resetMessage.id, history, activeStream)
      return this.state.interactionByConversation[conversationId] === 'completed'
    } catch (error) {
      if (!activeStream.terminal) {
        const message = error instanceof Error ? error.message : 'The response could not be retried.'
        this.setInteraction(conversationId, 'failed', message)
        this.emit({ failedTextByConversation: { ...this.state.failedTextByConversation, [conversationId]: userMessage.content } })
      }
      return false
    } finally {
      activeStream.finishPreparation()
      if (activeStream.cancelPromise) await activeStream.cancelPromise
      if (this.activeStreams.get(conversationId)?.lockToken === lockToken) this.activeStreams.delete(conversationId)
      if (this.sendLocks.get(conversationId) === lockToken) this.sendLocks.delete(conversationId)
    }
  }

  // -- active stream creation --

  private createActiveStream(conversationId: string, assistantMessageId: string, lockToken: symbol): ActiveStream {
    let finishPreparation!: () => void
    const preparationDone = new Promise<void>((resolve) => { finishPreparation = resolve })
    const activeStream: ActiveStream = {
      requestId: `alad-${crypto.randomUUID()}`,
      assistantMessageId,
      terminal: false,
      phase: 'preparing',
      lockToken,
      writeTail: Promise.resolve(),
      preparationDone,
      finishPreparation,
    }
    this.activeStreams.set(conversationId, activeStream)
    return activeStream
  }

  // -- streaming --

  private async stream(conversationId: string, text: string, assistantMessageId: string, history: ChatMessage[], activeStream: ActiveStream) {
    if (activeStream.terminal || this.activeStreams.get(conversationId) !== activeStream) return
    let content = ''
    let iterator: AsyncIterator<AIStreamEvent> | undefined

    try {
      const stream = this.serviceSet.ai.stream({
        requestId: activeStream.requestId,
        conversationId,
        message: text,
        history,
        attachments: [],
      })
      iterator = stream[Symbol.asyncIterator]()
      let nextEvent: Promise<IteratorResult<AIStreamEvent>> = iterator.next()
      activeStream.phase = 'streaming'
      this.setInteraction(conversationId, 'streaming')

      while (true) {
        const next = await nextEvent
        if (next.done) {
          if (!activeStream.terminal && this.ownsActiveRequest(conversationId, activeStream)) {
            await this.failActiveAssistant(
              conversationId,
              text,
              activeStream,
              content,
              'The response stream ended before it completed. Please retry.',
            )
          }
          break
        }
        const event = next.value
        if (!this.ownsActiveRequest(conversationId, activeStream) || activeStream.terminal) break

        if (event.type === 'chunk') {
          content += event.content
          const saved = await this.persistMessageUpdate(conversationId, assistantMessageId, {
            content,
            status: 'streaming',
            timestamp: new Date().toISOString(),
          }, activeStream)
          if (!saved && !activeStream.terminal && this.ownsActiveRequest(conversationId, activeStream)) {
            await this.failActiveAssistant(conversationId, text, activeStream, content, 'The streamed response could not be saved. Please retry.')
          }
        } else if (event.type === 'cancelled') {
          await this.finalizeCancelled(conversationId, activeStream, content)
          break
        } else if (event.type === 'complete') {
          const saved = await this.persistMessageUpdate(conversationId, assistantMessageId, {
            content,
            status: 'complete',
            timestamp: new Date().toISOString(),
          }, activeStream)
          if (!activeStream.terminal && this.ownsActiveRequest(conversationId, activeStream)) {
            if (saved) {
              activeStream.terminal = true
              this.setInteraction(conversationId, 'completed')
            } else {
              await this.failActiveAssistant(conversationId, text, activeStream, content, 'The completed response could not be saved. Please retry.')
            }
          }
          break
        } else if (event.type === 'error') {
          await this.failActiveAssistant(conversationId, text, activeStream, content, event.error)
          break
        }
        if (activeStream.terminal || !this.ownsActiveRequest(conversationId, activeStream)) break
        nextEvent = iterator.next()
      }
    } catch (error) {
      if (this.ownsActiveRequest(conversationId, activeStream) && !activeStream.terminal) {
        const message = error instanceof Error ? error.message : 'The AI response failed.'
        await this.failActiveAssistant(conversationId, text, activeStream, content, message)
      }
    } finally {
      try {
        if (iterator?.return) await iterator.return()
      } finally {
        if (this.activeStreams.get(conversationId) === activeStream) this.activeStreams.delete(conversationId)
      }
    }
  }

  // -- persist message update --

  private async persistMessageUpdate(
    conversationId: string,
    messageId: string,
    patch: Partial<ChatMessage>,
    activeStream?: ActiveStream,
    allowTerminal = false,
  ) {
    const persist = async () => {
      const conversation = this.state.conversations.find((item) => item.id === conversationId)
      const message = conversation?.messages.find((item) => item.id === messageId)
      if (!conversation || !message || (activeStream?.terminal && !allowTerminal)) return false

      const updated = { ...message, ...patch }
      const result = await this.serviceSet.messages.updateMessage(updated)
      if (!result.ok || (activeStream?.terminal && !allowTerminal)) return false

      const current = this.state.conversations.find((item) => item.id === conversationId)
      if (!current) return false
      this.replaceConversation({
        ...current,
        updatedAt: new Date().toISOString(),
        messages: current.messages.map((item) => item.id === messageId ? result.data : item),
      })
      return true
    }

    if (!activeStream) return persist()
    const previousWrite = activeStream.writeTail
    let releaseWrite!: () => void
    activeStream.writeTail = new Promise<void>((resolve) => { releaseWrite = resolve })
    await previousWrite
    try {
      return await persist()
    } finally {
      releaseWrite()
    }
  }

  // -- finalize cancelled --

  private async finalizeCancelled(conversationId: string, activeStream: ActiveStream, content: string) {
    if (this.activeStreams.get(conversationId) !== activeStream || activeStream.terminal) return
    activeStream.terminal = true
    const current = this.state.conversations.find((item) => item.id === conversationId)
    const message = current?.messages.find((item) => item.id === activeStream.assistantMessageId)
    if (!current || !message) return

    const cancelled = { ...message, content, status: 'cancelled' as const, timestamp: new Date().toISOString() }
    this.replaceConversation({ ...current, messages: current.messages.map((item) => item.id === cancelled.id ? cancelled : item) })
    let saved = false
    try {
      saved = await this.persistMessageUpdate(conversationId, cancelled.id, cancelled, activeStream, true)
    } catch {
      this.setInteraction(conversationId, 'cancelled', 'Cancellation is visible locally, but could not be persisted.')
    }
    this.setInteraction(conversationId, 'cancelled', saved ? null : 'Cancellation is visible locally, but could not be persisted.')
  }

  // -- cancel --

  async cancel(conversationId: string) {
    const active = this.activeStreams.get(conversationId)
    if (!active) return false
    if (active.cancelPromise) return active.cancelPromise
    if (active.terminal) return false

    active.terminal = true
    const conversation = this.state.conversations.find((item) => item.id === conversationId)
    const message = conversation?.messages.find((item) => item.id === active.assistantMessageId)
    if (conversation && message) {
      const cancelled = { ...message, status: 'cancelled' as const, timestamp: new Date().toISOString() }
      this.replaceConversation({ ...conversation, messages: conversation.messages.map((item) => item.id === cancelled.id ? cancelled : item) })
    }
    this.setInteraction(conversationId, 'cancelled')

    let providerCancellation: Promise<boolean> = Promise.resolve(true)
    if (active.phase === 'streaming') {
      try {
        providerCancellation = this.serviceSet.ai.cancel(active.requestId).then((result) => result.ok, () => false)
      } catch {
        providerCancellation = Promise.resolve(false)
      }
    }

    active.cancelPromise = (async () => {
      await active.preparationDone
      let persisted = true
      const latest = this.state.conversations.find((item) => item.id === conversationId)
      if (latest?.messages.some((item) => item.id === active.assistantMessageId)) {
        try {
          persisted = await this.persistMessageUpdate(conversationId, active.assistantMessageId, {
            status: 'cancelled',
            timestamp: new Date().toISOString(),
          }, active, true)
        } catch {
          persisted = false
        }
      }

      const providerCancelled = await providerCancellation
      if (!persisted) this.setInteraction(conversationId, 'cancelled', 'Cancellation is visible locally, but could not be persisted.')
      else if (!providerCancelled) this.setInteraction(conversationId, 'cancelled', 'The AI request could not be stopped cleanly.')
      if (this.activeStreams.get(conversationId) === active) this.activeStreams.delete(conversationId)
      if (this.sendLocks.get(conversationId) === active.lockToken) this.sendLocks.delete(conversationId)
      return persisted && providerCancelled
    })()
    return active.cancelPromise
  }
}

// ──────────────────────────────────────────────────────────────────────
// Singleton export — wired with the default services
// ──────────────────────────────────────────────────────────────────────

export const conversationManager = new ConversationManager()
