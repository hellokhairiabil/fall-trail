import { checkFlow, type Project } from '../project'

/** One line on the board. However many hits go from one service to another, they share a line. */
export type Link = {
  id: string
  from: string
  to: string
}

export const linkId = (from: string, to: string) => `${from}>${to}`

/** Lines for every hit that makes sense. Rows that are still being filled in draw nothing. */
export function linksOf(project: Project): Link[] {
  const links = new Map<string, Link>()
  for (const flow of project.flows) {
    const check = checkFlow(flow, project.services)
    for (const { id: hitId, from, to } of flow.hits) {
      if (check.hits[hitId]) continue
      const id = linkId(from, to)
      if (!links.has(id)) links.set(id, { id, from, to })
    }
  }
  return [...links.values()]
}
