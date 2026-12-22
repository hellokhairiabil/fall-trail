import {
  addFlow,
  addHit,
  addService,
  checkFlow,
  checkServices,
  moveHit,
  removeFlow,
  removeHit,
  removeService,
  renameFlow,
  updateHit,
  updateService,
  usedIn,
  type Project,
} from '../project'
import { HitRow } from './HitRow'
import { IconButton } from './IconButton'
import { ServiceRow } from './ServiceRow'

type Props = {
  project: Project
  onChange: (project: Project) => void
  /** The service that is switched off as a whole, if any. */
  downId: string | null
  onToggle: (serviceId: string) => void
  /** Working in a flow selects it, so the map shows the flow being typed. */
  onSelectFlow: (flowId: string) => void
}

/** The source of everything else on the page. */
export function ServiceList({ project, onChange, downId, onToggle, onSelectFlow }: Props) {
  const { services, flows } = project
  const notes = checkServices(services)

  return (
    <div className="px-4 pt-4 pb-10 desk:px-5">
      <section aria-labelledby="services-title">
        <h2 id="services-title" className="text-lg font-bold">
          Services
        </h2>
        <ul>
          {services.map((service) => (
            <ServiceRow
              key={service.id}
              service={service}
              down={service.id === downId}
              note={notes[service.id]}
              usedIn={usedIn(project, service.id)}
              onToggle={() => onToggle(service.id)}
              onChange={(patch) => onChange(updateService(project, service.id, patch))}
              onRemove={() => onChange(removeService(project, service.id))}
            />
          ))}
        </ul>
        <button type="button" className="button-quiet mt-3" onClick={() => onChange(addService(project))}>
          Add a service
        </button>
      </section>

      <h2 className="mt-10 text-lg font-bold">Flows</h2>
      {flows.map((flow) => {
        const check = checkFlow(flow, services)
        const name = flow.name.trim() || 'Unnamed flow'
        return (
          <section key={flow.id} aria-label={name} className="mt-3 border-b border-rule pb-4" onFocus={() => onSelectFlow(flow.id)}>
            <div className="flex gap-2">
              <input
                className="field min-w-0 flex-1 font-bold"
                aria-label="Flow name"
                placeholder="Flow name"
                value={flow.name}
                onChange={(event) => onChange(renameFlow(project, flow.id, event.target.value))}
              />
              <IconButton icon="remove" label={`Remove ${name}`} onClick={() => onChange(removeFlow(project, flow.id))} />
            </div>
            <ol>
              {flow.hits.map((hit, i) => (
                <HitRow
                  key={hit.id}
                  number={i + 1}
                  of={flow.hits.length}
                  hit={hit}
                  services={services}
                  problem={check.hits[hit.id]}
                  onChange={(patch) => onChange(updateHit(project, flow.id, hit.id, patch))}
                  onMove={(by) => onChange(moveHit(project, flow.id, hit.id, by))}
                  onRemove={() => onChange(removeHit(project, flow.id, hit.id))}
                />
              ))}
            </ol>
            {check.flow && (
              <p role="status" className="py-2 text-sm text-failing-ink">
                {check.flow}
              </p>
            )}
            <button type="button" className="button-quiet mt-2" onClick={() => onChange(addHit(project, flow.id))}>
              Add a hit
            </button>
          </section>
        )
      })}

      <button type="button" className="button-quiet mt-4" onClick={() => onChange(addFlow(project))}>
        Add a flow
      </button>
    </div>
  )
}
