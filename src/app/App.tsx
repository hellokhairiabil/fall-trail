import { useCallback, useMemo, useState } from 'react'
import { version } from '../../package.json'
import { Board, cascade, lineLooks, linkId, linksOf, TYPE_WORD, type PlateLook, type Pulse } from '../features/graph'
import { captionOf, endingOf, progressAfter, Transport, useReplay, type FlowOption } from '../features/playback'
import { exampleProject, exampleTargetId, type Project } from '../features/project'
import { ServiceDetail } from '../features/service-detail'
import { ServiceList } from '../features/service-list'
import { simulate, type Target } from '../features/simulation'
import { flowWords, nameOfTarget, readOut, ReadOut, SERVICE_WORD, serviceWords } from '../features/summary'
import { Sheet } from './Sheet'
import { useMedia } from './use-media'

const REPOSITORY = 'https://github.com/hellokhairiabil/fall-trail'
const AT_ONCE = {}

export function App() {
  const [project, setProject] = useState<Project>(exampleProject)
  const [target, setTarget] = useState<Target | null>(null)
  const [flowId, setFlowId] = useState(exampleProject.flows[0]?.id)
  const [inspectedId, setInspectedId] = useState<string | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const wide = useMedia('(min-width: 60rem)')
  const still = useMedia('(prefers-reduced-motion: reduce)')

  // Everything below is worked out from the list and what is down. Nothing of it is stored.
  const outcome = useMemo(() => simulate(project, target), [project, target])
  const links = useMemo(() => linksOf(project), [project])
  const order = useMemo(() => cascade(project, outcome), [project, outcome])
  const flow = project.flows.find((f) => f.id === flowId) ?? project.flows[0]
  const impact = flow && outcome.flows[flow.id]
  const inspected = project.services.find((s) => s.id === inspectedId)
  const replay = useReplay(impact, still)

  const progress = useMemo(
    () => (flow && impact ? progressAfter(flow, impact, replay.done) : null),
    [flow, impact, replay.done],
  )
  const running = replay.at !== null

  const plates = useMemo(() => {
    const looks: Record<string, PlateLook> = {}
    for (const { id, type } of project.services) {
      const total = outcome.services[id]
      if (running && progress) {
        const state = progress.services[id]
        looks[id] =
          state === undefined
            ? { state: 'aside', words: 'Not in this flow' }
            : { state, words: state === 'waiting' ? 'Waiting' : SERVICE_WORD[state] }
      } else if (target && total) looks[id] = { state: total.status, ...serviceWords(total) }
      else looks[id] = { state: 'calm', words: TYPE_WORD[type] }
    }
    return looks
  }, [project.services, outcome, running, progress, target])

  const lines = useMemo(
    () => lineLooks(links, flow, progress?.hits ?? flow?.hits.map(() => 'waiting' as const) ?? []),
    [links, flow, progress],
  )

  const step = replay.at && impact ? impact.trace[replay.at.step] : undefined
  const pulse = useMemo<Pulse | null>(() => {
    const hit = step && flow?.hits[step.hit - 1]
    if (!hit || !step || step.kind === 'pile-up' || replay.at?.landed || still) return null
    return { key: `${replay.at?.step}`, linkId: linkId(hit.from, hit.to), kind: step.kind }
  }, [step, flow, replay.at, still])

  const caption = (() => {
    if (!flow || !impact) return ''
    if (step) return captionOf(step, flow, project.services)
    return replay.ended ? endingOf(impact, flow, project.services) : ''
  })()

  /** Takes something down, or brings it back with null, and shows a flow that is hit by it. */
  const change = useCallback(
    (next: Target | null) => {
      setTarget(next)
      const after = simulate(project, next)
      const hit = (id: string | undefined) => id !== undefined && (after.flows[id]?.status ?? 'ok') !== 'ok'
      if (next && !hit(flow?.id)) setFlowId((current) => project.flows.find((f) => hit(f.id))?.id ?? current)
    },
    [project, flow?.id],
  )

  const edit = (next: Project) => {
    setProject(next)
    if (target && !next.services.some((s) => s.id === target.serviceId)) setTarget(null)
  }

  const inspect = useCallback((id: string | null) => setInspectedId((current) => (current === id ? null : id)), [])

  const options: FlowOption[] = project.flows.map((f) => {
    const result = outcome.flows[f.id]
    return result ? { flow: f, status: result.status, words: flowWords(result) } : { flow: f, status: 'incomplete', words: 'Incomplete' }
  })

  const suggestion = project.services.find((s) => s.id === exampleTargetId) ?? project.services.find((s) => s.type === 'be')
  const list = (
    <ServiceList
      project={project}
      onChange={edit}
      downId={target && target.endpoint === undefined ? target.serviceId : null}
      onToggle={(id) => change(target?.serviceId === id && target.endpoint === undefined ? null : { serviceId: id })}
      onSelectFlow={setFlowId}
    />
  )

  return (
    <div className="desk:grid desk:h-dvh desk:grid-cols-[23.5rem_1fr] desk:grid-rows-[auto_1fr]">
      <header className="flex h-14 items-center gap-2.5 border-b border-rule px-4 desk:col-span-2 desk:px-5">
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="M1 17h6M7 17L16 7M18 17h5" />
        </svg>
        <span className="text-lg font-bold">falltrail</span>
        <span className="text-sm text-soft">v{version}</span>
        <a className="ml-auto text-sm underline underline-offset-4" href={REPOSITORY}>
          Source on GitHub
        </a>
      </header>

      {wide && (
        <aside aria-label="List" className="overflow-y-auto border-r border-rule">
          {list}
        </aside>
      )}

      <main className="flex min-w-0 flex-col desk:min-h-0">
        <ReadOut
          outcome={readOut(project, target, outcome)}
          invitation="Take one service down and see which flows fall with it, and which keep running."
          action={
            target ? (
              <button type="button" className="button w-full desk:w-auto" onClick={() => change(null)}>
                Bring {nameOfTarget(project, target)} back
              </button>
            ) : (
              suggestion && (
                <button type="button" className="button-danger w-full desk:w-auto" onClick={() => change({ serviceId: suggestion.id })}>
                  Take {suggestion.name.trim() || 'the first backend'} down
                </button>
              )
            )
          }
        />
        <Board
          services={project.services}
          links={links}
          plates={plates}
          lines={lines}
          grows={!wide}
          order={running ? AT_ONCE : order}
          inspected={inspected?.id ?? null}
          onInspect={inspect}
          pulse={pulse}
          onPulseArrive={replay.land}
        >
          {inspected && (
            <ServiceDetail
              key={inspected.id}
              project={project}
              service={inspected}
              status={target && outcome.services[inspected.id] ? serviceWords(outcome.services[inspected.id]!).words : null}
              target={target}
              onTarget={(next) => {
                change(next)
                // The answer is on the map and above it, so get out of the way.
                setInspectedId(null)
              }}
              onClose={() => setInspectedId(null)}
            />
          )}
        </Board>
        <Transport
          options={options}
          selected={flow?.id}
          onSelect={setFlowId}
          showWords={target !== null}
          running={running}
          onPlay={replay.play}
          onStop={replay.stop}
          caption={caption}
        >
          {!wide && (
            <button type="button" className="button-quiet flex-1" onClick={() => setListOpen(true)}>
              Edit the list
            </button>
          )}
        </Transport>
      </main>

      {!wide && (
        <Sheet title="Services and flows" open={listOpen} onClose={() => setListOpen(false)}>
          {list}
        </Sheet>
      )}
    </div>
  )
}
