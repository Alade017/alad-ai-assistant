import type { FileMetadata } from '../types/domain'
import type { FileStorageService } from './interfaces'
import { success } from './result'

export const mockFileStorageService: FileStorageService = {
  async createPreview(file: globalThis.File) {
    const metadata: FileMetadata = {
      id: crypto.randomUUID(),
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      createdAt: new Date().toISOString(),
    }

    return success({ metadata, url: URL.createObjectURL(file) })
  },

  async deletePreview(url: string) {
    URL.revokeObjectURL(url)
    return success(null)
  },
}
