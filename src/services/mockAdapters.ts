import type {
  ApplicationSettings,
  AuthSession,
  CalendarEvent,
  FileMetadata,
  UserProfile,
} from '../types/domain'
import type { ChatMessage, Conversation } from '../types/conversation'
import type {
  AuthService,
  CalendarService,
  ConversationService,
  FileMetadataService,
  MessageService,
  ProfileService,
  SettingsService,
} from './interfaces'
import { LocalStorageRepository } from './localStorageRepository'
import { failure, success } from './result'

const STORAGE_VERSION = 1

const conversationRepository = new LocalStorageRepository<Conversation[]>('alad.user.records.conversations')
const messageRepository = new LocalStorageRepository<ChatMessage[]>('alad.user.records.messages')
const calendarRepository = new LocalStorageRepository<CalendarEvent[]>('alad.user.records.calendar')
const fileRepository = new LocalStorageRepository<FileMetadata[]>('alad.user.records.files')
const profileRepository = new LocalStorageRepository<UserProfile | null>('alad.user.profile')
const settingsRepository = new LocalStorageRepository<ApplicationSettings>('alad.app.config.settings')

const seedSettings: ApplicationSettings = {
  theme: 'Light',
  compactLayout: false,
  simulatedNotifications: true,
}

function readProfileWithLegacy(): UserProfile | null {
  const profile = profileRepository.read({
    fallback: null,
    expectedVersion: STORAGE_VERSION,
  })

  if (profile !== null) return profile

  try {
    const legacyRaw = window.localStorage.getItem('alad.profile')
    if (legacyRaw === null) return null

    const legacy = JSON.parse(legacyRaw) as Partial<UserProfile> & { name?: string }
    if (typeof legacy !== 'object' || legacy === null) return null

    const migrated: UserProfile = {
      id: legacy.id || 'local-user',
      displayName: legacy.displayName || legacy.name || 'Guest',
      avatarUrl: legacy.avatarUrl,
      timezone: legacy.timezone || 'UTC',
      locale: legacy.locale || 'en',
    }

    profileRepository.write(migrated, STORAGE_VERSION)
    return migrated
  } catch {
    return null
  }
}

export const mockAuthService: AuthService = {
  async getSession() {
    const profile = readProfileWithLegacy()

    return success<AuthSession>({
      status: profile ? 'authenticated' : 'anonymous',
      user: profile ? { id: profile.id || 'local-user', profile } : null,
    })
  },
  async signOut() {
    return success(null)
  },
}

export const mockProfileService: ProfileService = {
  async getProfile() {
    return success(readProfileWithLegacy())
  },
  async updateProfile(profile) {
    return profileRepository.write(profile, STORAGE_VERSION)
      ? success(profile)
      : storageWriteFailure<UserProfile>()
  },
}

export const mockConversationService: ConversationService = {
  async getConversations() { return success(conversationRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION })) },
  async getConversation(id) { const conversations = conversationRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); return success(conversations.find((conversation) => conversation.id === id) ?? null) },
  async createConversation(title) {
    const conversations = conversationRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION })
    const conversation: Conversation = { id: crypto.randomUUID(), title, updatedAt: new Date().toISOString(), messages: [] }
    return conversationRepository.write([conversation, ...conversations], STORAGE_VERSION) ? success(conversation) : storageWriteFailure<Conversation>()
  },
  async updateConversation(conversation) {
    const conversations = conversationRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION })
    return conversationRepository.write(conversations.map((item) => item.id === conversation.id ? conversation : item), STORAGE_VERSION) ? success(conversation) : storageWriteFailure<Conversation>()
  },
  async deleteConversation(id) {
    const conversations = conversationRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION })
    return conversationRepository.write(conversations.filter((item) => item.id !== id), STORAGE_VERSION) ? success(id) : storageWriteFailure<string>()
  },
}

export const mockMessageService: MessageService = {
  async getMessages(conversationId) { const messages = messageRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); return success(messages.filter((message) => message.conversationId === conversationId)) },
  async saveMessage(message) { const messages = messageRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); return messageRepository.write([message, ...messages.filter((item) => item.id !== message.id)], STORAGE_VERSION) ? success(message) : storageWriteFailure<ChatMessage>() },
  async updateMessage(message) { const messages = messageRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); return messageRepository.write(messages.map((item) => item.id === message.id ? message : item), STORAGE_VERSION) ? success(message) : storageWriteFailure<ChatMessage>() },
  async deleteMessage(id) { const messages = messageRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); return messageRepository.write(messages.filter((item) => item.id !== id), STORAGE_VERSION) ? success(id) : storageWriteFailure<string>() },
}

export const mockCalendarService: CalendarService = {
  async getEvents() { return success(calendarRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION })) },
  async createEvent(event) { const events = calendarRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); const created: CalendarEvent = { ...event, id: crypto.randomUUID() }; return calendarRepository.write([created, ...events], STORAGE_VERSION) ? success(created) : storageWriteFailure<CalendarEvent>() },
  async updateEvent(event) { const events = calendarRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); return calendarRepository.write(events.map((item) => item.id === event.id ? event : item), STORAGE_VERSION) ? success(event) : storageWriteFailure<CalendarEvent>() },
  async deleteEvent(id) { const events = calendarRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); return calendarRepository.write(events.filter((item) => item.id !== id), STORAGE_VERSION) ? success(id) : storageWriteFailure<string>() },
}

export const mockFileMetadataService: FileMetadataService = {
  async getFiles() { return success(fileRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION })) },
  async createFileMetadata(metadata) { const files = fileRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); const created: FileMetadata = { ...metadata, id: crypto.randomUUID() }; return fileRepository.write([created, ...files], STORAGE_VERSION) ? success(created) : storageWriteFailure<FileMetadata>() },
  async updateFileMetadata(metadata) { const files = fileRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); return fileRepository.write(files.map((item) => item.id === metadata.id ? metadata : item), STORAGE_VERSION) ? success(metadata) : storageWriteFailure<FileMetadata>() },
  async deleteFileMetadata(id) { const files = fileRepository.read({ fallback: [], expectedVersion: STORAGE_VERSION }); return fileRepository.write(files.filter((item) => item.id !== id), STORAGE_VERSION) ? success(id) : storageWriteFailure<string>() },
}

export const mockSettingsService: SettingsService = {
  async getSettings() { return success(settingsRepository.read({ fallback: seedSettings, expectedVersion: STORAGE_VERSION })) },
  async updateSettings(settings) { return settingsRepository.write(settings, STORAGE_VERSION) ? success(settings) : storageWriteFailure<ApplicationSettings>() },
}

function storageWriteFailure<T>() {
  return failure<T>('STORAGE_UNAVAILABLE', 'Browser storage could not persist this change.', false)
}
