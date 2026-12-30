export type MessageRole = 'user' | 'assistant' | 'tool'
export type MessageStatus = 'pending' | 'streaming' | 'complete' | 'cancelled' | 'error'
export type MessageFeedback = 'positive' | 'negative' | null

export interface AttachmentMetadata {
  id: string
  name: string
  mimeType: string
  sizeBytes: number
}

export interface ToolExecutionState {
  id: string
  name: string
  status: 'pending' | 'running' | 'complete' | 'error'
  detail?: string
}

export interface ChatMessage {
  id: string
  conversationId?: string
  role: MessageRole
  content: string
  status?: MessageStatus
  timestamp: string
  createdAt?: string
  attachments?: AttachmentMetadata[]
  tools?: ToolExecutionState[]
  feedback?: MessageFeedback
  error?: string
}

export interface Conversation {
  id: string
  title: string
  updatedAt: string
  messages: ChatMessage[]
}

export type AIStreamEvent =
  | { type: 'started'; messageId: string }
  | { type: 'chunk'; messageId: string; content: string }
  | { type: 'tool'; messageId: string; tool: ToolExecutionState }
  | { type: 'complete'; messageId: string }
  | { type: 'cancelled'; messageId: string }
  | { type: 'error'; messageId: string; error: string }

export type AssistantInteractionState =
  | 'idle'
  | 'preparing'
  | 'streaming'
  | 'completed'
  | 'cancelled'
  | 'failed'

export interface ActiveStreamRequest {
  requestId: string
  conversationId: string
  assistantMessageId: string
}

export interface AIStreamRequest {
  requestId?: string
  conversationId: string
  message: string
  history: ChatMessage[]
  attachments: AttachmentMetadata[]
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const validMessageRoles: MessageRole[] = ['user', 'assistant', 'tool']
const validMessageStatuses: MessageStatus[] = ['pending', 'streaming', 'complete', 'cancelled', 'error']
const isValidTimestamp = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && Number.isFinite(Date.parse(value))

export function isChatMessage(value: unknown, allowLegacyMissingConversationId = false): value is ChatMessage {
  if (!isRecord(value)) return false
  if (typeof value.id !== 'string' || !value.id.trim()) return false
  if (typeof value.conversationId !== 'string' || !value.conversationId.trim()) {
    if (!allowLegacyMissingConversationId || value.conversationId !== undefined) return false
  }
  if (!validMessageRoles.includes(value.role as MessageRole)) return false
  if (typeof value.content !== 'string' || !isValidTimestamp(value.timestamp)) return false
  if (value.status !== undefined && !validMessageStatuses.includes(value.status as MessageStatus)) return false
  if (value.createdAt !== undefined && !isValidTimestamp(value.createdAt)) return false
  if (value.attachments !== undefined && !Array.isArray(value.attachments)) return false
  if (value.tools !== undefined && !Array.isArray(value.tools)) return false
  if (value.feedback !== undefined && value.feedback !== null && value.feedback !== 'positive' && value.feedback !== 'negative') return false
  if (value.error !== undefined && typeof value.error !== 'string') return false
  return true
}

export function isChatMessageArray(value: unknown): value is ChatMessage[] {
  return Array.isArray(value) && value.every((item) => isChatMessage(item))
}

export function isConversation(value: unknown, allowLegacyEmbeddedMessages = false): value is Conversation {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id.trim()) return false
  if (typeof value.title !== 'string' || typeof value.updatedAt !== 'string') return false
  if (!Array.isArray(value.messages)) return false
  return value.messages.every((message) => isChatMessage(message, allowLegacyEmbeddedMessages))
}

export function isConversationArray(value: unknown, allowLegacyEmbeddedMessages = false): value is Conversation[] {
  return Array.isArray(value) && value.every((conversation) => isConversation(conversation, allowLegacyEmbeddedMessages))
}
