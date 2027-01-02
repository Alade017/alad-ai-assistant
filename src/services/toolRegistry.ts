import type { z } from 'zod'
import type { ServiceResult } from './result'

export interface ToolDefinition<TInput = Record<string, unknown>, TOutput = unknown> {
  name: string
  description: string
  inputSchema: z.ZodType<TInput>
  execute: (args: TInput) => Promise<ServiceResult<TOutput>>
  requiresConfirmation?: boolean
  category: 'productivity' | 'context' | 'navigation'
}

export interface ToolRegistry {
  register: <TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>) => void
  get: (name: string) => ToolDefinition<unknown, unknown> | undefined
  list: () => ToolDefinition<unknown, unknown>[]
}

// ──────────────

export const toolRegistry = new (class implements ToolRegistry {
  private definitions = new Map<string, ToolDefinition<unknown, unknown>>()

  register<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>) {
    this.definitions.set(definition.name, {
      name: definition.name,
      description: definition.description,
      inputSchema: definition.inputSchema as z.ZodType<unknown>,
      execute: (args: unknown) => definition.execute(args as TInput),
      requiresConfirmation: definition.requiresConfirmation,
      category: definition.category,
    })
  }

  get(name: string) {
    return this.definitions.get(name)
  }

  list() {
    return Array.from(this.definitions.values())
  }
})()
