// Standalone pages (not Markdown posts) that should still be listed in the archive.
export interface ArchivePage {
  title: string
  published: Date
  url: string
  tags: string[]
  category?: string
}

export const archivePages: ArchivePage[] = []
