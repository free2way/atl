import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export function readCourse() {
  const read = (file: string) => readFileSync(resolve('docs', file), 'utf8')
  return {
    roadmap: read('atlassian-edge-platform-roadmap.md'),
    labs: read('dual-environment-labs.md'),
    projects: read('project-practice.md'),
  }
}
