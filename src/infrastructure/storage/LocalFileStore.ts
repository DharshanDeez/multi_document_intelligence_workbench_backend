import { access, mkdir, readdir, unlink } from 'node:fs/promises'
import { constants } from 'node:fs'
import path from 'node:path'
import { env } from '../../config/env.js'

/** Local disk store for uploaded files. Paths stay inside the upload folder. */
export class LocalFileStore {
  constructor(private readonly uploadDir: string = env.uploadDir) {}

  async ensure(): Promise<void> {
    await mkdir(this.uploadDir, { recursive: true })
  }

  async ping(): Promise<'ready' | 'error'> {
    try {
      await this.ensure()
      await access(this.uploadDir, constants.W_OK)
      return 'ready'
    } catch {
      return 'error'
    }
  }

  async delete(filePath: string): Promise<void> {
    if (!this.isInsideUploadDir(filePath)) {
      return
    }

    try {
      await unlink(filePath)
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error
      }
    }
  }

  async clear(): Promise<void> {
    await this.ensure()
    const entries = await readdir(this.uploadDir, { withFileTypes: true })

    await Promise.all(
      entries.map(async (entry) => {
        if (!entry.isFile() || entry.name === '.gitkeep') {
          return
        }
        await unlink(path.join(this.uploadDir, entry.name))
      }),
    )
  }

  private isInsideUploadDir(filePath: string): boolean {
    const resolved = path.resolve(filePath)
    const root = path.resolve(this.uploadDir)
    return resolved === root || resolved.startsWith(`${root}${path.sep}`)
  }
}

export const localFileStore = new LocalFileStore()

export async function ensureUploadDir(): Promise<void> {
  await localFileStore.ensure()
}

export async function pingLocalStorage(): Promise<'ready' | 'error'> {
  return localFileStore.ping()
}

export async function deleteStoredFile(filePath: string): Promise<void> {
  await localFileStore.delete(filePath)
}

export async function clearUploadDir(): Promise<void> {
  await localFileStore.clear()
}
