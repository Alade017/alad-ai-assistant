import { services } from './serviceRegistry'

export interface AssistantActionResult {
  handled: boolean
  ok: boolean
  summary: string
  toolName?: 'create_task' | 'create_reminder' | 'create_note' | 'create_memory'
  targetRoute?: '/tasks' | '/reminders' | '/notes' | '/memory'
}

export type AssistantActionHandler = (input: string) => Promise<AssistantActionResult>

function formatDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getDateKeyOffset(daysOffset = 0) {
  const date = new Date()
  date.setDate(date.getDate() + daysOffset)
  return formatDateKey(date)
}

function cleanText(value: string) {
  return value.trim().replace(/[.]+$/, '').trim()
}

export async function tryExecuteAssistantAction(input: string): Promise<AssistantActionResult> {
  const trimmed = input.trim()
  if (!trimmed) {
    return { handled: false, ok: true, summary: '' }
  }

  // Handle empty/incomplete command prefixes cleanly without falling back to generic chat
  if (/^(?:create|add|new)\s+(?:a\s+)?task\s*:?\s*$/i.test(trimmed)) {
    return {
      handled: true,
      ok: false,
      toolName: 'create_task',
      summary: 'Could not create task: please include a task title after "Create task:".',
    }
  }
  if (/^(?:remind\s+me(?:\s+to)?|(?:create|add|new)\s+(?:a\s+)?reminder(?:\s+to|\s+for)?)\s*:?\s*$/i.test(trimmed)) {
    return {
      handled: true,
      ok: false,
      toolName: 'create_reminder',
      summary: 'Could not create reminder: please include what to be reminded about.',
    }
  }
  if (/^(?:create|add|save|new)\s+(?:a\s+)?note(?:\s+about|\s+titled)?\s*:?\s*$/i.test(trimmed)) {
    return {
      handled: true,
      ok: false,
      toolName: 'create_note',
      summary: 'Could not create note: please include note text after "Save note:".',
    }
  }
  if (/^remember(?:\s+that)?\s*:?\s*$/i.test(trimmed)) {
    return {
      handled: true,
      ok: false,
      toolName: 'create_memory',
      summary: 'Could not save memory: please include what you want ALAD to remember.',
    }
  }

  const taskMatch = trimmed.match(/^(?:create|add|new)\s+(?:a\s+)?task(?:\s+to)?\s*:?\s+(.+)$/i)
  if (taskMatch) {
    const title = cleanText(taskMatch[1])
    if (!title) {
      return {
        handled: true,
        ok: false,
        toolName: 'create_task',
        summary: 'Could not create task: please provide a valid task title.',
      }
    }
    const today = getDateKeyOffset(0)
    try {
      const result = await services.tasks.createTask({
        title,
        category: 'Work',
        priority: 'Medium',
        dueDate: today,
        dueDateISO: today,
        completed: false,
        reminderIds: [],
        noteIds: [],
      })
      return result.ok
        ? {
            handled: true,
            ok: true,
            toolName: 'create_task',
            summary: `Task created: "${result.data.title}" (Due ${result.data.dueDate}).`,
            targetRoute: '/tasks',
          }
        : {
            handled: true,
            ok: false,
            toolName: 'create_task',
            summary: `Could not create task: ${result.error.message}`,
          }
    } catch (error) {
      return {
        handled: true,
        ok: false,
        toolName: 'create_task',
        summary: `Could not create task: ${error instanceof Error ? error.message : 'Unexpected error.'}`,
      }
    }
  }

  const reminderMatch = trimmed.match(/^(?:remind\s+me\s+(?:to\s+)?|(?:create|add|new)\s+(?:a\s+)?reminder(?:\s+to|\s+for)?\s*:?\s+)(.+)$/i)
  if (reminderMatch) {
    const rawReminder = cleanText(reminderMatch[1])
    if (!rawReminder) {
      return {
        handled: true,
        ok: false,
        toolName: 'create_reminder',
        summary: 'Could not create reminder: please provide a valid reminder title.',
      }
    }

    const isTomorrow = /\btomorrow\b/i.test(rawReminder)
    const isToday = /\btoday\b/i.test(rawReminder)
    const reminderDate = isTomorrow ? getDateKeyOffset(1) : getDateKeyOffset(0)
    const title = isTomorrow || isToday
      ? cleanText(rawReminder.replace(/\s*\b(?:tomorrow|today)\b/gi, '')) || rawReminder
      : rawReminder

    try {
      const result = await services.reminders.createReminder({
        title,
        date: reminderDate,
        time: '17:00',
        repeat: 'None',
        completed: false,
      })
      return result.ok
        ? {
            handled: true,
            ok: true,
            toolName: 'create_reminder',
            summary: `Reminder created: "${result.data.title}" for ${result.data.date} at ${result.data.time}.`,
            targetRoute: '/reminders',
          }
        : {
            handled: true,
            ok: false,
            toolName: 'create_reminder',
            summary: `Could not create reminder: ${result.error.message}`,
          }
    } catch (error) {
      return {
        handled: true,
        ok: false,
        toolName: 'create_reminder',
        summary: `Could not create reminder: ${error instanceof Error ? error.message : 'Unexpected error.'}`,
      }
    }
  }

  const noteMatch = trimmed.match(/^(?:create|add|save|new)\s+(?:a\s+)?note(?:\s+about|\s+titled)?\s*:?\s+(.+)$/i)
  if (noteMatch) {
    const body = cleanText(noteMatch[1])
    if (!body) {
      return {
        handled: true,
        ok: false,
        toolName: 'create_note',
        summary: 'Could not create note: please provide valid note content.',
      }
    }
    const now = new Date().toISOString()
    try {
      const result = await services.notes.createNote({
        title: body.slice(0, 60),
        content: body,
        category: 'Ideas',
        tags: [],
        pinned: false,
        updatedAt: now,
        createdAt: now,
        updatedAtISO: now,
      })
      return result.ok
        ? {
            handled: true,
            ok: true,
            toolName: 'create_note',
            summary: `Note saved: "${result.data.title}".`,
            targetRoute: '/notes',
          }
        : {
            handled: true,
            ok: false,
            toolName: 'create_note',
            summary: `Could not create note: ${result.error.message}`,
          }
    } catch (error) {
      return {
        handled: true,
        ok: false,
        toolName: 'create_note',
        summary: `Could not create note: ${error instanceof Error ? error.message : 'Unexpected error.'}`,
      }
    }
  }

  const memoryMatch = trimmed.match(/^remember\s+(?:that\s+)?(.+)$/i)
  if (memoryMatch) {
    const content = cleanText(memoryMatch[1])
    if (!content) {
      return {
        handled: true,
        ok: false,
        toolName: 'create_memory',
        summary: 'Could not save memory: please provide valid memory content.',
      }
    }
    try {
      const result = await services.memory.createMemory({
        title: content.slice(0, 60),
        content,
        category: 'Personal preferences',
        source: 'Assistant',
      })
      return result.ok
        ? {
            handled: true,
            ok: true,
            toolName: 'create_memory',
            summary: `Saved to memory: "${result.data.content}".`,
            targetRoute: '/memory',
          }
        : {
            handled: true,
            ok: false,
            toolName: 'create_memory',
            summary: `Could not save memory: ${result.error.message}`,
          }
    } catch (error) {
      return {
        handled: true,
        ok: false,
        toolName: 'create_memory',
        summary: `Could not save memory: ${error instanceof Error ? error.message : 'Unexpected error.'}`,
      }
    }
  }

  return { handled: false, ok: true, summary: '' }
}
