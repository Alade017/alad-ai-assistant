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

export interface AIStreamRequest {
  requestId?: string
  conversationId: string
  message: string
  history: ChatMessage[]
  attachments: AttachmentMetadata[]
}
