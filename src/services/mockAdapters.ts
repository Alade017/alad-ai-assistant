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
import { isChatMessage, isConversation } from '../types/conversation'

const STORAGE_VERSION = 1

const conversationRepository = new LocalStorageRepository<Conversation[]>('alad.user.records.conversations')
const messageRepository = new LocalStorageRepository<ChatMessage[]>('alad.user.records.messages')
const calendarRepository = new LocalStorageRepository<CalendarEvent[]>('alad.user.records.calendar')
const fileRepository = new LocalStorageRepository<FileMetadata[]>('alad.user.records.files')
const profileRepository = new LocalStorageRepository<UserProfile | null>('alad.user.profile')
const settingsRepository = new LocalStorageRepository<ApplicationSettings>('alad.app.config.settings')
const conversationDeletionJournal = new LocalStorageRepository<ConversationDeletionJournal | null>('alad.user.session.conversation-deletion')

interface ConversationDeletionJournal {
  status: 'pending' | 'committed'
  conversations: Conversation[]
  messages: ChatMessage[]
}

const isDeletionJournal = (value: unknown): value is ConversationDeletionJournal | null => {
  if (value === null) return true
  if (typeof value !== 'object') return false
  const journal = value as Partial<ConversationDeletionJournal>
  return (journal.status === 'pending' || journal.status === 'committed')
    && isConversationArray(journal.conversations)
    && isChatMessageArray(journal.messages)
}

const seedConversations: Conversation[] = [
  { id: 'conversation-1', title: 'New conversation', updatedAt: new Date().toISOString(), messages: [] },
  { id: 'conversation-2', title: 'Quarterly planning', updatedAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(), messages: [] },
  { id: 'conversation-3', title: 'Website launch notes', updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), messages: [] },
  { id: 'conversation-4', title: 'Travel itinerary', updatedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), messages: [] },
]

const isChatMessageArray = (value: unknown): value is ChatMessage[] =>
  Array.isArray(value) && value.every((item) => isChatMessage(item))

const isConversationArray = (value: unknown): value is Conversation[] =>
  Array.isArray(value) && value.every((item) => isConversation(item, true))

function recoverConversationDeletion() {
  const journalRead = conversationDeletionJournal.readDetailed({
    fallback: null,
    expectedVersion: STORAGE_VERSION,
    validate: isDeletionJournal,
  })
  if (journalRead.status === 'unavailable' || journalRead.status === 'corrupt') return false
  if (journalRead.status === 'missing' || journalRead.value === null) return true

  const journal = journalRead.value
  if (journal.status === 'committed') {
    conversationDeletionJournal.remove()
    return true
  }

  const conversationsRestored = conversationRepository.write(journal.conversations, STORAGE_VERSION)
  const messagesRestored = messageRepository.write(journal.messages, STORAGE_VERSION)
  if (conversationsRestored && messagesRestored) conversationDeletionJournal.remove()
  return conversationsRestored && messagesRestored
}

function persistMigratedConversationHistory(conversations: Conversation[], forceCompact = false) {
  const messageRead = messageRepository.readDetailed({
    fallback: [],
    expectedVersion: STORAGE_VERSION,
    validate: isChatMessageArray,
  })
  if (messageRead.status === 'unavailable' || messageRead.status === 'corrupt') return false

  const existingMessages = messageRead.value
  const byId = new Map(existingMessages.map((message) => [message.id, message]))
  for (const conversation of conversations) {
    for (const message of conversation.messages) {
      const migrated = {
        ...message,
        conversationId: message.conversationId ?? conversation.id,
        createdAt: message.createdAt ?? message.timestamp,
      }
      if (!isChatMessage(migrated)) return false
      if (!byId.has(migrated.id)) byId.set(migrated.id, migrated)
    }
  }

  const combinedMessages = [...byId.values()]
  const hasEmbeddedMessages = conversations.some((conversation) => conversation.messages.length > 0)
  if (!hasEmbeddedMessages && !forceCompact) return true

  if (hasEmbeddedMessages && !messageRepository.write(combinedMessages, STORAGE_VERSION)) return false

  const compactConversations = conversations.map((conversation) => ({ ...conversation, messages: [] }))
  const conversationsWritten = conversationRepository.write(compactConversations, STORAGE_VERSION)
  if (!conversationsWritten && hasEmbeddedMessages) {
    messageRepository.write(existingMessages, STORAGE_VERSION)
  }

  return conversationsWritten
}

const readPersistedConversations = () => {
  if (!recoverConversationDeletion()) return seedConversations
  const conversationRead = conversationRepository.readDetailed({
    fallback: seedConversations,
    expectedVersion: STORAGE_VERSION,
    validate: isConversationArray,
    migrate: (value, fromVersion) => fromVersion <= 0 && isConversationArray(value) ? value : null,
    deferMigrationWrite: true,
  })

  let conversations = conversationRead.value
  const shouldCompact = conversationRead.status === 'migration-required' || conversationRead.status === 'migrated'

  if (shouldCompact || conversations.some((conversation) => conversation.messages.length > 0)) {
    if (persistMigratedConversationHistory(conversations, shouldCompact)) {
      conversations = conversations.map((conversation) => ({ ...conversation, messages: [] }))
    }
  }

  const messages = messageRepository.readDetailed({
    fallback: [],
    expectedVersion: STORAGE_VERSION,
    validate: isChatMessageArray,
  }).value

  return conversations
    .map((conversation) => {
      const byId = new Map<string, ChatMessage>()
      for (const message of conversation.messages) {
        const migrated = { ...message, conversationId: message.conversationId ?? conversation.id }
        if (isChatMessage(migrated)) byId.set(migrated.id, migrated)
      }
      for (const message of messages.filter((item) => item.conversationId === conversation.id)) {
        byId.set(message.id, message)
      }
      return {
        ...conversation,
        messages: [...byId.values()].sort((a, b) => (a.createdAt ?? a.timestamp).localeCompare(b.createdAt ?? b.timestamp)),
      }
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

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
  async getConversations() { return success(readPersistedConversations()) },
  async getConversation(id) { const conversations = readPersistedConversations(); return success(conversations.find((conversation) => conversation.id === id) ?? null) },
  async createConversation(title) {
    const conversations = readPersistedConversations()
    const conversation: Conversation = { id: crypto.randomUUID(), title, updatedAt: new Date().toISOString(), messages: [] }
    const persisted = [conversation, ...conversations]
    return conversationRepository.write(persisted, STORAGE_VERSION)
      ? success(conversation)
      : storageWriteFailure<Conversation>()
  },
  async updateConversation(conversation) {
    const conversations = readPersistedConversations()
    const updated = { ...conversation, updatedAt: new Date().toISOString(), messages: [] }
    const persisted = conversations.map((item) => item.id === conversation.id ? updated : item)
    return conversationRepository.write(persisted, STORAGE_VERSION)
      ? success({ ...updated, messages: conversation.messages })
      : storageWriteFailure<Conversation>()
  },
  async deleteConversation(id) {
    if (!recoverConversationDeletion()) return storageWriteFailure<string>()
    const conversations = readPersistedConversations()
    const originalConversations = conversationRepository.readDetailed({ fallback: seedConversations, expectedVersion: STORAGE_VERSION, validate: isConversationArray })
    if (originalConversations.status === 'unavailable' || originalConversations.status === 'corrupt') return storageWriteFailure<string>()
    const remaining = conversations.filter((item) => item.id !== id)
    const originalMessages = messageRepository.readDetailed({ fallback: [], expectedVersion: STORAGE_VERSION, validate: isChatMessageArray })
    if (originalMessages.status === 'unavailable' || originalMessages.status === 'corrupt') return storageWriteFailure<string>()
    const remainingMessages = originalMessages.value.filter((message) => message.conversationId !== id)
    const journal: ConversationDeletionJournal = {
      status: 'pending',
      conversations: originalConversations.value,
      messages: originalMessages.value,
    }

    if (!conversationDeletionJournal.write(journal, STORAGE_VERSION)) return storageWriteFailure<string>()
    if (!conversationRepository.write(remaining, STORAGE_VERSION)) {
      conversationDeletionJournal.remove()
      return storageWriteFailure<string>()
    }
    if (!messageRepository.write(remainingMessages, STORAGE_VERSION)) {
      const restored = conversationRepository.write(originalConversations.value, STORAGE_VERSION)
      if (restored) conversationDeletionJournal.remove()
      return failure<string>('STORAGE_UNAVAILABLE', restored
        ? 'Message cleanup failed; the original conversation was restored.'
        : 'Deletion was interrupted. Original records are retained in the recovery journal.', true)
    }

    if (!conversationDeletionJournal.write({ ...journal, status: 'committed' }, STORAGE_VERSION)) {
      const conversationsRestored = conversationRepository.write(originalConversations.value, STORAGE_VERSION)
      const messagesRestored = messageRepository.write(originalMessages.value, STORAGE_VERSION)
      if (conversationsRestored && messagesRestored) conversationDeletionJournal.remove()
      return failure<string>('STORAGE_UNAVAILABLE', conversationsRestored && messagesRestored
        ? 'Deletion could not be committed; the original records were restored.'
        : 'Deletion commit failed. Original records remain in the recovery journal.', true)
    }

    conversationDeletionJournal.remove()
    return success(id)
  },
}

export const mockMessageService: MessageService = {
  async getMessages(conversationId) {
    const conversations = readPersistedConversations()
    if (!conversations.some((conversation) => conversation.id === conversationId)) return success([])
    const messages = messageRepository.readDetailed({ fallback: [], expectedVersion: STORAGE_VERSION, validate: isChatMessageArray }).value
    return success(messages.filter((message) => message.conversationId === conversationId).sort((a, b) => (a.createdAt ?? a.timestamp).localeCompare(b.createdAt ?? b.timestamp)))
  },
  async saveMessage(message) {
    if (!isChatMessage(message)) return failure<ChatMessage>('VALIDATION', 'Message data is invalid.', false)
    const conversations = readPersistedConversations()
    if (message.conversationId && !conversations.some((conversation) => conversation.id === message.conversationId)) {
      return failure<ChatMessage>('NOT_FOUND', 'The conversation for this message does not exist.', false)
    }
    const messagesRead = messageRepository.readDetailed({ fallback: [], expectedVersion: STORAGE_VERSION, validate: isChatMessageArray })
    if (messagesRead.status === 'unavailable' || messagesRead.status === 'corrupt') return storageWriteFailure<ChatMessage>()
    const messages = messagesRead.value
    const nextMessage = { ...message, createdAt: message.createdAt ?? new Date().toISOString() }
    const messagesWritten = messageRepository.write([nextMessage, ...messages.filter((item) => item.id !== message.id)], STORAGE_VERSION)

    if (!messagesWritten) return storageWriteFailure<ChatMessage>()

    if (message.conversationId) {
      const updated = conversations.map((conversation) => conversation.id === message.conversationId
        ? { ...conversation, updatedAt: nextMessage.createdAt!, messages: [] }
        : conversation)
      if (!conversationRepository.write(updated, STORAGE_VERSION)) {
        const rollbackSucceeded = messageRepository.write(messages, STORAGE_VERSION)
        return failure<ChatMessage>('STORAGE_UNAVAILABLE', rollbackSucceeded
          ? 'Conversation activity could not be saved; the message was rolled back.'
          : 'Message persistence partially failed. The original message list remains available for recovery.', true)
      }
    }

    return success(nextMessage)
  },
  async updateMessage(message) {
    if (!isChatMessage(message)) return failure<ChatMessage>('VALIDATION', 'Message data is invalid.', false)
    const messagesRead = messageRepository.readDetailed({ fallback: [], expectedVersion: STORAGE_VERSION, validate: isChatMessageArray })
    if (messagesRead.status === 'unavailable' || messagesRead.status === 'corrupt') return storageWriteFailure<ChatMessage>()
    const messages = messagesRead.value
    return messageRepository.write(messages.map((item) => item.id === message.id ? message : item), STORAGE_VERSION)
      ? success(message)
      : storageWriteFailure<ChatMessage>()
  },
  async deleteMessage(id) {
    const messagesRead = messageRepository.readDetailed({ fallback: [], expectedVersion: STORAGE_VERSION, validate: isChatMessageArray })
    if (messagesRead.status === 'unavailable' || messagesRead.status === 'corrupt') return storageWriteFailure<string>()
    return messageRepository.write(messagesRead.value.filter((item) => item.id !== id), STORAGE_VERSION)
      ? success(id)
      : storageWriteFailure<string>()
  },
}

const isCalendarEventArray = (value: unknown): value is CalendarEvent[] => Array.isArray(value) && value.every((item) => {
  if (typeof item !== 'object' || item === null) return false
  const event = item as CalendarEvent
  return typeof event.id === 'string' && event.id.trim().length > 0
    && typeof event.title === 'string' && event.title.trim().length > 0
    && typeof event.date === 'string'
    && typeof event.time === 'string'
    && typeof event.duration === 'string'
    && (event.color === 'blue' || event.color === 'violet' || event.color === 'amber' || event.color === 'emerald')
})

function readCalendarData() {
  const result = calendarRepository.readDetailed({
    fallback: [],
    expectedVersion: STORAGE_VERSION,
    validate: isCalendarEventArray,
  })
  if (result.status === 'unavailable') {
    return failure<CalendarEvent[]>('STORAGE_UNAVAILABLE', 'Browser storage is unavailable.', true)
  }
  if (result.status === 'corrupt') {
    return failure<CalendarEvent[]>('CORRUPT_STORAGE', 'Calendar data could not be read safely. The original data was preserved for recovery.', false)
  }
  return success(result.value)
}

export const mockCalendarService: CalendarService = {
  async getEvents() { return readCalendarData() },
  async createEvent(event) {
    const result = readCalendarData()
    if (!result.ok) return result
    const created: CalendarEvent = { ...event, id: crypto.randomUUID() }
    return calendarRepository.write([created, ...result.data], STORAGE_VERSION)
      ? success(created)
      : storageWriteFailure<CalendarEvent>()
  },
  async updateEvent(event) {
    const result = readCalendarData()
    if (!result.ok) return result
    return calendarRepository.write(result.data.map((item) => item.id === event.id ? event : item), STORAGE_VERSION)
      ? success(event)
      : storageWriteFailure<CalendarEvent>()
  },
  async deleteEvent(id) {
    const result = readCalendarData()
    if (!result.ok) return result
    return calendarRepository.write(result.data.filter((item) => item.id !== id), STORAGE_VERSION)
      ? success(id)
      : storageWriteFailure<string>()
  },
}

const isFileMetadataArray = (value: unknown): value is FileMetadata[] =>
  Array.isArray(value) && value.every((item) => {
    if (typeof item !== 'object' || item === null) return false
    const file = item as FileMetadata
    return typeof file.id === 'string' && file.id.trim().length > 0
      && typeof file.name === 'string' && file.name.trim().length > 0
      && typeof file.mimeType === 'string'
      && typeof file.sizeBytes === 'number' && Number.isFinite(file.sizeBytes) && file.sizeBytes >= 0
      && typeof file.createdAt === 'string'
  })

function readFileMetadataData() {
  const result = fileRepository.readDetailed({
    fallback: [],
    expectedVersion: STORAGE_VERSION,
    validate: isFileMetadataArray,
  })
  if (result.status === 'unavailable') {
    return failure<FileMetadata[]>('STORAGE_UNAVAILABLE', 'Browser storage is unavailable.', true)
  }
  if (result.status === 'corrupt') {
    return failure<FileMetadata[]>('CORRUPT_STORAGE', 'File metadata could not be read safely. The original data was preserved for recovery.', false)
  }
  return success(result.value)
}

export const mockFileMetadataService: FileMetadataService = {
  async getFiles() { return readFileMetadataData() },
  async createFileMetadata(metadata) {
    const result = readFileMetadataData()
    if (!result.ok) return result
    const created: FileMetadata = { ...metadata, id: crypto.randomUUID() }
    return fileRepository.write([created, ...result.data], STORAGE_VERSION)
      ? success(created)
      : storageWriteFailure<FileMetadata>()
  },
  async updateFileMetadata(metadata) {
    const result = readFileMetadataData()
    if (!result.ok) return result
    return fileRepository.write(result.data.map((item) => item.id === metadata.id ? metadata : item), STORAGE_VERSION)
      ? success(metadata)
      : storageWriteFailure<FileMetadata>()
  },
  async deleteFileMetadata(id) {
    const result = readFileMetadataData()
    if (!result.ok) return result
    return fileRepository.write(result.data.filter((item) => item.id !== id), STORAGE_VERSION)
      ? success(id)
      : storageWriteFailure<string>()
  },
}

const isApplicationSettings = (value: unknown): value is ApplicationSettings => {
  if (typeof value !== 'object' || value === null) return false
  const s = value as ApplicationSettings
  return (s.theme === 'Light' || s.theme === 'Dark' || s.theme === 'System')
    && typeof s.compactLayout === 'boolean'
    && typeof s.simulatedNotifications === 'boolean'
}

export const mockSettingsService: SettingsService = {
  async getSettings() {
    const result = settingsRepository.readDetailed({
      fallback: seedSettings,
      expectedVersion: STORAGE_VERSION,
      validate: isApplicationSettings,
    })
    if (result.status === 'unavailable') {
      return failure<ApplicationSettings>('STORAGE_UNAVAILABLE', 'Browser storage is unavailable.', true)
    }
    if (result.status === 'corrupt') {
      return failure<ApplicationSettings>('CORRUPT_STORAGE', 'Settings could not be read safely. Defaults were kept without overwriting your saved data.', false)
    }
    return success(result.value)
  },
  async updateSettings(settings) {
    if (!isApplicationSettings(settings)) {
      return failure<ApplicationSettings>('VALIDATION', 'Invalid application settings.', false)
    }
    return settingsRepository.write(settings, STORAGE_VERSION)
      ? success(settings)
      : storageWriteFailure<ApplicationSettings>()
  },
}

function storageWriteFailure<T>() {
  return failure<T>('STORAGE_UNAVAILABLE', 'Browser storage could not persist this change.', false)
}

