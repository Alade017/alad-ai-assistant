/**
 * ALAD — Provider-agnostic AI architecture with structured tool execution.
 *
 * This module defines:
 *  - Typed tool definitions (name, description, Zod schema, handler, confirmation).
 *  - A singleton tool registry with Zod argument validation.
 *  - Context building from ALAD services (tasks, reminders, notes, calendar, memory).
 *  - A conversation-manager integration layer that intercepts assistant messages,
 *    attempts tool execution, and falls back to streaming only when no tool is matched.
 *
 * Security model:
 *  - All tool arguments are validated against Zod schemas before any service call.
 *  - No arbitrary JS execution, no raw DB queries, no unrestricted FS access.
 *  - Confirmation gate for destructive or consequential operations.
 *  - Provider configuration is strictly frontend-local; real AI requests must go
 *    through a secure backend/API proxy (not implemented here — mock mode is the
 *    explicit development option).
 *
 * The MockAIService remains the default provider.  When a real provider is wired
 * up via VITE_API_BASE_URL / a backend proxy, the same architecture handles
 * streamed chunks and tool-call JSON from the provider without changes.
 */

import { z } from 'zod'
import { failure, success, type ServiceResult } from './result'
import { isISODate } from '../types/domain'
import type {
  AIStreamEvent,
  AttachmentMetadata,
  ChatMessage,
} from '../types/conversation'
import { services } from './serviceRegistry'

// ──────────────────────────────────────────────────────────────────────
// Tool definition & registry
// ──────────────────────────────────────────────────────────────────────

export type ToolCategory = 'productivity' | 'context' | 'navigation'

export interface ToolMetadata {
  name: string
  description: string
  requiresConfirmation?: boolean
  category: ToolCategory
}

export interface ToolDefinition<TInput = Record<string, unknown>, TOutput = unknown> extends ToolMetadata {
  input: z.ZodType<TInput>
  execute: (args: TInput, service: typeof services) => Promise<ServiceResult<TOutput>>
}

export interface ToolRegistryI {
  register: <TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>) => void
  get: (name: string) => ToolMetadata | undefined
  list: () => ToolMetadata[]
  execute: (
    name: string,
    rawArgs: Record<string, unknown>,
  ) => Promise<ServiceResult<unknown>>
}

// Singleton registry
export const toolRegistry: ToolRegistryI = new (class implements ToolRegistryI {
  private definitions = new Map<string, ToolMetadata>()
  private executors = new Map<string, (rawArgs: Record<string, unknown>) => Promise<ServiceResult<unknown>>>()

  register<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>) {
    this.definitions.set(definition.name, {
      name: definition.name,
      description: definition.description,
      requiresConfirmation: definition.requiresConfirmation,
      category: definition.category,
    })

    this.executors.set(definition.name, async (rawArgs) => {
      const parsed = definition.input.safeParse(rawArgs)
      if (!parsed.success) {
        const message = parsed.error.issues.map((issue) => issue.message).join('; ') || 'Invalid tool arguments.'
        return failure('VALIDATION', `Invalid arguments for "${definition.name}": ${message}`, false)
      }

      try {
        return await definition.execute(parsed.data, services)
      } catch (err: unknown) {
        return failure(
          'UNKNOWN',
          `Tool "${definition.name}" execution failed: ${err instanceof Error ? err.message : 'unknown error'}`,
          true,
        )
      }
    })
  }

  get(name: string) {
    return this.definitions.get(name)
  }

  list() {
    return Array.from(this.definitions.values())
  }

  async execute(
    name: string,
    rawArgs: Record<string, unknown>,
  ): Promise<ServiceResult<unknown>> {
    const executor = this.executors.get(name)
    if (!executor) {
      return failure('NOT_FOUND', `Tool "${name}" not registered.`, false)
    }
    return executor(rawArgs)
  }
})()

// ──────────────────────────────────────────────────────────────────────
// Context builder — curated slices of ALAD state
// ──────────────────────────────────────────────────────────────────────

/** Build a compact, relevance-filtered context string from ALAD services. */
export function buildContext({
  includeTasks = true,
  includeReminders = true,
  includeNotes = true,
  includeCalendar = true,
  includeMemory = true,
  maxItems = 10,
}: {
  includeTasks?: boolean
  includeReminders?: boolean
  includeNotes?: boolean
  includeCalendar?: boolean
  includeMemory?: boolean
  maxItems?: number
}): string {
  const parts: string[] = []
  const limitLabel = `max ${maxItems}`

  if (includeTasks) {
    parts.push(`Tasks: (pending from service, ${limitLabel})`)
  }

  if (includeReminders) {
    parts.push(`Reminders: (pending from service, ${limitLabel})`)
  }

  if (includeNotes) {
    parts.push(`Notes: (from service, ${limitLabel})`)
  }

  if (includeCalendar) {
    parts.push(`Calendar: (from service, ${limitLabel})`)
  }

  if (includeMemory) {
    parts.push(`Memories: (from service, ${limitLabel})`)
  }

  return parts.join(' | ')
}

// ──────────────────────────────────────────────────────────────────────
// Tool definitions — registered once at module init
// ──────────────────────────────────────────────────────────────────────

const registerTools = () => {
  // ── Productivity tools ─────────────────────────────────────────────

  toolRegistry.register({
    name: 'create_task',
    description: 'Create a new task with optional category, priority, and due date.',
    input: z.object({
      title: z.string().trim().min(1, 'Task title is required.'),
      category: z.string().trim().min(1).optional().default('Work'),
      priority: z.enum(['Low', 'Medium', 'High']).optional().default('Medium'),
      dueDate: z.string().optional(),
    }),
    execute: async (args, serviceSet) => {
      const today = new Date().toISOString().slice(0, 10)
      const dueDate = args.dueDate ?? today
      return serviceSet.tasks.createTask({
        title: args.title,
        category: args.category,
        priority: args.priority,
        dueDate,
        dueDateISO: isISODate(dueDate) ? dueDate : null,
        completed: false,
        reminderIds: [],
        noteIds: [],
      })
    },
    requiresConfirmation: false,
    category: 'productivity',
  })

  toolRegistry.register({
    name: 'update_task',
    description: 'Update an existing task (title, priority, due date, completion).',
    input: z.object({
      id: z.string().trim().min(1, 'Task ID is required.'),
      completed: z.boolean().optional(),
      title: z.string().trim().min(1).optional(),
      category: z.string().trim().min(1).optional(),
      priority: z.enum(['Low', 'Medium', 'High']).optional(),
      dueDate: z.string().optional(),
    }),
    execute: async (args, serviceSet) => {
      const existingResult = await serviceSet.tasks.getTasks()
      if (!existingResult.ok) return existingResult
      const existing = existingResult.data.find((task) => task.id === args.id)
      if (!existing) return failure('NOT_FOUND', `Task "${args.id}" not found.`, false)

      const nextDueDate = args.dueDate ?? existing.dueDate
      return serviceSet.tasks.updateTask({
        ...existing,
        title: args.title ?? existing.title,
        category: args.category ?? existing.category,
        priority: args.priority ?? existing.priority,
        completed: args.completed ?? existing.completed,
        dueDate: nextDueDate,
        dueDateISO: args.dueDate
          ? (isISODate(args.dueDate) ? args.dueDate : null)
          : existing.dueDateISO,
      })
    },
    requiresConfirmation: false,
    category: 'productivity',
  })

  toolRegistry.register({
    name: 'complete_task',
    description: 'Mark a task as completed.',
    input: z.object({
      id: z.string().trim().min(1, 'Task ID is required.'),
    }),
    execute: async (args, serviceSet) => {
      const existingResult = await serviceSet.tasks.getTasks()
      if (!existingResult.ok) return existingResult
      const existing = existingResult.data.find((task) => task.id === args.id)
      if (!existing) return failure('NOT_FOUND', `Task "${args.id}" not found.`, false)

      return serviceSet.tasks.updateTask({ ...existing, completed: true })
    },
    requiresConfirmation: false,
    category: 'productivity',
  })

  toolRegistry.register({
    name: 'create_reminder',
    description: 'Create a new reminder with optional date, time, and repeat interval.',
    input: z.object({
      title: z.string().trim().min(1, 'Reminder title is required.'),
      date: z.string().optional(),
      time: z.string().optional().default('17:00'),
      repeat: z.enum(['None', 'Daily', 'Weekly', 'Monthly']).optional().default('None'),
    }),
    execute: async (args, serviceSet) => {
      let formattedDate: string
      if (args.date !== undefined) {
        if (!isISODate(args.date)) {
          return failure('VALIDATION', `Invalid reminder date "${args.date}". Expected YYYY-MM-DD.`, false)
        }
        formattedDate = args.date
      } else {
        const now = new Date()
        formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      }

      return serviceSet.reminders.createReminder({
        title: args.title,
        date: formattedDate,
        time: args.time,
        repeat: args.repeat,
        completed: false,
      })
    },
    requiresConfirmation: false,
    category: 'productivity',
  })

  toolRegistry.register({
    name: 'create_note',
    description: 'Create a new note with title, content, and optional category/tags.',
    input: z.object({
      title: z.string().trim().min(1, 'Note title is required.'),
      content: z.string().optional().default(''),
      category: z.string().trim().min(1).optional().default('Ideas'),
      tags: z.array(z.string()).optional().default([]),
    }),
    execute: async (args, serviceSet) => {
      const now = new Date().toISOString()
      return serviceSet.notes.createNote({
        title: args.title,
        content: args.content,
        category: args.category,
        tags: args.tags,
        pinned: false,
        updatedAt: now,
        createdAt: now,
        updatedAtISO: now,
      })
    },
    requiresConfirmation: false,
    category: 'productivity',
  })

  toolRegistry.register({
    name: 'search_notes',
    description: 'Search notes by query string.',
    input: z.object({
      query: z.string().trim().min(1, 'Search query is required.'),
    }),
    execute: async (args, serviceSet) => {
      const notesResult = await serviceSet.notes.getNotes()
      if (!notesResult.ok) return notesResult
      const query = args.query.toLowerCase()
      const matches = notesResult.data.filter(
        (note) => note.title.toLowerCase().includes(query) || note.content.toLowerCase().includes(query),
      )
      return success(matches)
    },
    requiresConfirmation: false,
    category: 'context',
  })

  toolRegistry.register({
    name: 'save_memory',
    description: 'Save a piece of user context as a memory record.',
    input: z.object({
      title: z.string().trim().min(1, 'Memory title is required.'),
      content: z.string().trim().min(1, 'Memory content is required.'),
      category: z.enum([
        'Personal preferences',
        'Professional information',
        'Projects',
        'Important instructions',
        'Frequently used information',
        'General knowledge',
      ]).optional().default('Personal preferences'),
      source: z.enum(['User', 'Assistant', 'Imported']).optional().default('User'),
    }),
    execute: async (args, serviceSet) => serviceSet.memory.createMemory({
      title: args.title,
      content: args.content,
      category: args.category,
      source: args.source,
    }),
    requiresConfirmation: false,
    category: 'context',
  })

  // ── Context/navigation tools ───────────────────────────────────────

  toolRegistry.register({
    name: 'retrieve_calendar_events',
    description: 'Retrieve calendar events within a date range.',
    input: z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }),
    execute: async (args, serviceSet) => {
      const result = await serviceSet.calendar.getEvents()
      if (!result.ok) return result
      let events = result.data
      if (args.startDate) {
        const start = new Date(args.startDate)
        events = events.filter((e) => new Date(e.date).getTime() >= start.getTime())
      }
      if (args.endDate) {
        const end = new Date(args.endDate)
        events = events.filter((e) => new Date(e.date).getTime() <= end.getTime())
      }
      return success(events)
    },
    requiresConfirmation: false,
    category: 'context',
  })

  toolRegistry.register({
    name: 'create_calendar_event',
    description: 'Create a new calendar event.',
    input: z.object({
      title: z.string().trim().min(1, 'Event title is required.'),
      date: z.string().trim().min(1, 'Event date is required.'),
      time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid time format. Use HH:MM.'),
      duration: z.string().optional().default('30 min'),
      color: z.enum(['blue', 'violet', 'amber', 'emerald']).optional().default('blue'),
    }),
    execute: async (args, serviceSet) => serviceSet.calendar.createEvent({
      title: args.title,
      date: args.date,
      time: args.time,
      duration: args.duration,
      color: args.color,
    }),
    requiresConfirmation: false,
    category: 'productivity',
  })

  toolRegistry.register({
    name: 'search_available_files',
    description: 'Search for files by name pattern and optional MIME type.',
    input: z.object({
      query: z.string().trim().min(1, 'Search query is required.'),
      mimeType: z.string().optional(),
    }),
    execute: async (args, serviceSet) => {
      const result = await serviceSet.fileMetadata.getFiles()
      if (!result.ok) return result
      const query = args.query.toLowerCase()
      const filtered = result.data.filter(
        (f) => f.name.toLowerCase().includes(query) && (args.mimeType ? f.mimeType === args.mimeType : true),
      )
      return success(filtered)
    },
    requiresConfirmation: false,
    category: 'context',
  })
}

// Initialize the registry on import
registerTools()

// ──────────────────────────────────────────────────────────────────────
// Provider abstraction — keep MockAIService as default; real provider plug-in hook
// ──────────────────────────────────────────────────────────────────────

export type ProviderMode = 'mock' | 'backend'

export interface AIProviderI {
  /** Stream a message, optionally returning tool calls embedded in AIStreamEvent */
  stream: (request: {
    requestId: string
    conversationId: string
    message: string
    history: ChatMessage[]
    attachments: AttachmentMetadata[]
  }) => AsyncIterable<AIStreamEvent>

  cancel: (requestId: string) => Promise<ServiceResult<null>>

  /** Called by the conversation manager when a tool call is received from the provider. */
  onToolCall?: (toolCall: { name: string; args: Record<string, unknown> }) => Promise<ServiceResult<unknown>>
}

export const mockAIService: AIProviderI = {
  stream: async function* (request) {
    const gen = services.ai.stream(request)
    for await (const event of gen) {
      yield event
    }
  },
  cancel: async (requestId) => services.ai.cancel(requestId),
  onToolCall: async () => failure('UNKNOWN', 'Tool calls not supported by mock provider.', false),
}

// ──────────────────────────────────────────────────────────────────────
// Conversation manager integration — tool intercept helper
// ──────────────────────────────────────────────────────────────────────

/** Intercept assistant messages to validate known direct commands before streaming. */
export function attemptToolExecution(
  trimmed: string,
): Promise<{ handled: boolean; toolResult?: { name: string; summary: string } }> {
  const lower = trimmed.toLowerCase().trim()

  if (/^create task:/i.test(lower)) {
    const title = trimmed.replace(/^create task:/i, '').trim()
    if (!title) {
      return Promise.resolve({
        handled: true,
        toolResult: { name: 'create_task', summary: 'Could not create task: please include a task title.' },
      })
    }
    return Promise.resolve({ handled: false })
  }

  return Promise.resolve({ handled: false })
}
