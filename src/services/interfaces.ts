import type {
  ApplicationSettings,
  AuthSession,
  CalendarEvent,
  FileMetadata,
  Memory,
  MemoryCategory,
  NewMemory,
  Note,
  Reminder,
  Task,
  UserProfile,
} from '../types/domain'
import type { AIStreamEvent, AIStreamRequest, ChatMessage, Conversation } from '../types/conversation'
import type { ServiceResult } from './result'

export interface AuthService {
  getSession(): Promise<ServiceResult<AuthSession>>
  signOut(): Promise<ServiceResult<null>>
}

export interface ProfileService {
  getProfile(): Promise<ServiceResult<UserProfile | null>>
  updateProfile(profile: UserProfile): Promise<ServiceResult<UserProfile>>
}

export interface ConversationService {
  getConversations(): Promise<ServiceResult<Conversation[]>>
  getConversation(id: string): Promise<ServiceResult<Conversation | null>>
  createConversation(title: string): Promise<ServiceResult<Conversation>>
  updateConversation(conversation: Conversation): Promise<ServiceResult<Conversation>>
  deleteConversation(id: string): Promise<ServiceResult<string>>
}

export interface MessageService {
  getMessages(conversationId: string): Promise<ServiceResult<ChatMessage[]>>
  saveMessage(message: ChatMessage): Promise<ServiceResult<ChatMessage>>
  updateMessage(message: ChatMessage): Promise<ServiceResult<ChatMessage>>
  deleteMessage(id: string): Promise<ServiceResult<string>>
}

export interface AICommunicationService {
  stream(request: AIStreamRequest, signal?: AbortSignal): AsyncIterable<AIStreamEvent>
  cancel(requestId: string): Promise<ServiceResult<null>>
}

export interface TaskService {
  getTasks(): Promise<ServiceResult<Task[]>>
  createTask(task: Omit<Task, 'id'>): Promise<ServiceResult<Task>>
  updateTask(task: Task): Promise<ServiceResult<Task>>
  deleteTask(id: string): Promise<ServiceResult<string>>
  subscribe(listener: (tasks: Task[]) => void): () => void
}

export interface ReminderService {
  getReminders(): Promise<ServiceResult<Reminder[]>>
  createReminder(reminder: Omit<Reminder, 'id'>): Promise<ServiceResult<Reminder>>
  updateReminder(reminder: Reminder): Promise<ServiceResult<Reminder>>
  deleteReminder(id: string): Promise<ServiceResult<string>>
}

export interface NotesService {
  getNotes(): Promise<ServiceResult<Note[]>>
  createNote(note: Omit<Note, 'id'>): Promise<ServiceResult<Note>>
  updateNote(note: Note): Promise<ServiceResult<Note>>
  deleteNote(id: string): Promise<ServiceResult<string>>
}

export interface MemoryService {
  getMemories(): Promise<ServiceResult<Memory[]>>
  getMemory(id: string): Promise<ServiceResult<Memory | null>>
  createMemory(memory: NewMemory): Promise<ServiceResult<Memory>>
  updateMemory(memory: Memory): Promise<ServiceResult<Memory>>
  deleteMemory(id: string): Promise<ServiceResult<string>>
  searchMemories(query: string): Promise<ServiceResult<Memory[]>>
  getMemoriesByCategory(category: MemoryCategory): Promise<ServiceResult<Memory[]>>
}

export interface CalendarService {
  getEvents(): Promise<ServiceResult<CalendarEvent[]>>
  createEvent(event: Omit<CalendarEvent, 'id'>): Promise<ServiceResult<CalendarEvent>>
  updateEvent(event: CalendarEvent): Promise<ServiceResult<CalendarEvent>>
  deleteEvent(id: string): Promise<ServiceResult<string>>
}

export interface FileMetadataService {
  getFiles(): Promise<ServiceResult<FileMetadata[]>>
  createFileMetadata(metadata: Omit<FileMetadata, 'id'>): Promise<ServiceResult<FileMetadata>>
  updateFileMetadata(metadata: FileMetadata): Promise<ServiceResult<FileMetadata>>
  deleteFileMetadata(id: string): Promise<ServiceResult<string>>
}

export interface FileStorageService {
  createPreview(file: globalThis.File): Promise<ServiceResult<{ metadata: FileMetadata; url: string }>>
  deletePreview(url: string): Promise<ServiceResult<null>>
}

export interface SettingsService {
  getSettings(): Promise<ServiceResult<ApplicationSettings>>
  updateSettings(settings: ApplicationSettings): Promise<ServiceResult<ApplicationSettings>>
}
