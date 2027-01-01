export type StorageReadStatus = 'missing' | 'valid' | 'migrated' | 'migration-required' | 'corrupt' | 'unavailable'

export interface StorageReadResult<T> {
  status: StorageReadStatus
  value: T
  corruptBackupKey?: string
}

export interface StorageEnvelope<T> {
  schemaVersion: number
  updatedAt: string
  value: T
}

export interface StorageReadOptions<T> {
  fallback: T
  expectedVersion: number
  migrate?: (value: unknown, fromVersion: number) => T | null
  validate?: (value: unknown) => boolean
  validateLegacy?: (value: unknown) => boolean
  isLegacy?: (value: unknown) => boolean
  deferMigrationWrite?: boolean
}

export interface Repository<T> {
  read(options: StorageReadOptions<T>): T
  readDetailed(options: StorageReadOptions<T>): StorageReadResult<T>
  write(value: T, schemaVersion: number): boolean
  remove(): void
}

export class LocalStorageRepository<T> implements Repository<T> {
  private readonly key: string

  constructor(key: string) {
    this.key = key
  }

  read(options: StorageReadOptions<T>): T {
    return this.readDetailed(options).value
  }

  readDetailed(options: StorageReadOptions<T>): StorageReadResult<T> {
    let raw: string | null

    try {
      raw = window.localStorage.getItem(this.key)
    } catch {
      return { status: 'unavailable', value: options.fallback }
    }

    if (raw === null) {
      return { status: 'missing', value: options.fallback }
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      const corruptBackupKey = this.preserveCorruptRecord(raw)
      return { status: 'corrupt', value: options.fallback, corruptBackupKey }
    }

    // Early return for non-object parsed values - do not attempt migration or write
    if (typeof parsed !== 'object' || parsed === null) {
      const corruptBackupKey = this.preserveCorruptRecord(raw)
      return { status: 'corrupt', value: options.fallback, corruptBackupKey }
    }

    if (Array.isArray(parsed)) {
      const validateLegacy = options.validateLegacy ?? options.validate
      if (!options.migrate || (validateLegacy && !validateLegacy(parsed))) {
        const corruptBackupKey = this.preserveCorruptRecord(raw)
        return { status: 'corrupt', value: options.fallback, corruptBackupKey }
      }

      const migrated = options.migrate(parsed, 0)
      if (migrated === null || (options.validate && !options.validate(migrated))) {
        const corruptBackupKey = this.preserveCorruptRecord(raw)
        return { status: 'corrupt', value: options.fallback, corruptBackupKey }
      }

      if (options.deferMigrationWrite) {
        return { status: 'migration-required', value: migrated }
      }

      if (!this.write(migrated, options.expectedVersion)) {
        return { status: 'unavailable', value: options.fallback }
      }
      return { status: 'migrated', value: migrated }
    }

    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      options.isLegacy?.(parsed) === true
    ) {
      if (!options.migrate) {
        const corruptBackupKey = this.preserveCorruptRecord(raw)
        return { status: 'corrupt', value: options.fallback, corruptBackupKey }
      }

      const migrated = options.migrate(parsed, 0)
      if (migrated === null || (options.validate && !options.validate(migrated))) {
        const corruptBackupKey = this.preserveCorruptRecord(raw)
        return { status: 'corrupt', value: options.fallback, corruptBackupKey }
      }

      if (options.deferMigrationWrite) {
        return { status: 'migration-required', value: migrated }
      }

      if (!this.write(migrated, options.expectedVersion)) {
        return { status: 'unavailable', value: options.fallback }
      }
      return { status: 'migrated', value: migrated }
    }

    const envelope = parsed as Partial<StorageEnvelope<T>>
    if (typeof envelope.schemaVersion !== 'number' || !('value' in envelope)) {
      const corruptBackupKey = this.preserveCorruptRecord(raw)
      return { status: 'corrupt', value: options.fallback, corruptBackupKey }
    }

    const storedVersion = envelope.schemaVersion
    if (storedVersion === options.expectedVersion) {
      if (options.validate && !options.validate(envelope.value)) {
        const corruptBackupKey = this.preserveCorruptRecord(raw)
        return { status: 'corrupt', value: options.fallback, corruptBackupKey }
      }
      return { status: 'valid', value: envelope.value as T }
    }

    const validateLegacy = options.validateLegacy ?? options.validate
    if (validateLegacy && !validateLegacy(envelope.value)) {
      const corruptBackupKey = this.preserveCorruptRecord(raw)
      return { status: 'corrupt', value: options.fallback, corruptBackupKey }
    }

    if (!options.migrate) {
      const corruptBackupKey = this.preserveCorruptRecord(raw)
      return { status: 'corrupt', value: options.fallback, corruptBackupKey }
    }

    const migrated = options.migrate(envelope.value, storedVersion)
    if (migrated === null || (options.validate && !options.validate(migrated))) {
      const corruptBackupKey = this.preserveCorruptRecord(raw)
      return { status: 'corrupt', value: options.fallback, corruptBackupKey }
    }

    if (options.deferMigrationWrite) {
      return { status: 'migration-required', value: migrated }
    }

    if (!this.write(migrated, options.expectedVersion)) {
      return { status: 'unavailable', value: options.fallback }
    }

    return { status: 'migrated', value: migrated }
  }

  write(value: T, schemaVersion: number): boolean {
    const envelope: StorageEnvelope<T> = {
      schemaVersion,
      updatedAt: new Date().toISOString(),
      value,
    }

    try {
      window.localStorage.setItem(this.key, JSON.stringify(envelope))
      return true
    } catch {
      return false
    }
  }

  remove(): void {
    try {
      window.localStorage.removeItem(this.key)
    } catch {
      // Storage removal is not guaranteed when browser storage is unavailable.
    }
  }

  private preserveCorruptRecord(raw: string): string {
    const prefix = this.key + '.corrupt.'
    try {
      for (let index = 0; index < window.localStorage.length; index += 1) {
        const existingKey = window.localStorage.key(index)
        if (existingKey?.startsWith(prefix) && window.localStorage.getItem(existingKey) === raw) {
          return existingKey
        }
      }

      const baseKey = prefix + Date.now() + '.' + crypto.randomUUID()
      let backupKey = baseKey
      let suffix = 1
      while (window.localStorage.getItem(backupKey) !== null) {
        backupKey = baseKey + '.' + suffix
        suffix += 1
      }
      window.localStorage.setItem(backupKey, raw)
      return backupKey
    } catch {
      return prefix + Date.now() + '.memory-only'
    }
  }
}

export function readLocal<T>(key: string, fallback: T, expectedVersion = 1): T {
  return new LocalStorageRepository<T>(key).read({ fallback, expectedVersion })
}

export function writeLocal<T>(key: string, value: T, schemaVersion = 1): boolean {
  return new LocalStorageRepository<T>(key).write(value, schemaVersion)
}