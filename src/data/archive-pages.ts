// Standalone pages (not Markdown posts) that should still be listed in the archive.
export interface ArchivePage {
  title: string
  published: Date
  url: string
  tags: string[]
  category?: string
}

export const archivePages: ArchivePage[] = [
  {
    title: 'Test–Production Creation Order over Two Decades of Apache Commons',
    published: new Date('2026-12-05'),
    url: '/comp0104-cw2/',
    tags: ['Research'],
  },
]
