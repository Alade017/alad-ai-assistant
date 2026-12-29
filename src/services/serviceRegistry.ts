import { aiCommunicationAdapter } from './adapters/aiCommunicationAdapter'
import {
  mockAuthService,
  mockCalendarService,
  mockConversationService,
  mockFileMetadataService,
  mockMessageService,
  mockProfileService,
  mockSettingsService,
} from './mockAdapters'
import { mockFileStorageService } from './mockFileStorage'
import {
  mockMemoryService,
  mockNotesService,
  mockReminderService,
  mockTaskService,
} from './mockServices'

export const services = {
  auth: mockAuthService,
  profile: mockProfileService,
  conversations: mockConversationService,
  messages: mockMessageService,
  ai: aiCommunicationAdapter,
  memory: mockMemoryService,
  tasks: mockTaskService,
  notes: mockNotesService,
  reminders: mockReminderService,
  calendar: mockCalendarService,
  fileMetadata: mockFileMetadataService,
  fileStorage: mockFileStorageService,
  settings: mockSettingsService,
}
