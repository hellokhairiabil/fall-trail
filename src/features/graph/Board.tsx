import { ReactFlow, ReactFlowProvider, useReactFlow, ViewportPortal, type CoordinateExtent } from '@xyflow/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Service } from '../project'
import { HitLine, type HitEdge } from './HitLine'
import { layOut } from './layout'
import type { Link } from './links'
import { loudness, type LineLook, type PlateLook } from './looks'
import { PulseDot, type Pulse } from './PulseDot'
import { ServicePlate, type PlateNode } from './ServicePlate'
import { NARROW, WIDE } from './shapes'

const nodeTypes = { plate: ServicePlate }
const edgeTypes = { hit: HitLine }

/** Below this width hits run down instead of to the right. */
const ROOM_TO_RUN_RIGHT = 820
/** Smaller than this and names stop being readable, so the board scrolls sideways instead. */
const SMALLEST = 0.8
/** Below the map is some extra room for the React Flow credit. */
const PADDING = {
  narrow: { top: 12, right: 12, bottom: 26, left: 12 },
  wide: { top: 28, right: 28, bottom: 28, left: 28 },
}
const FIT = { minZoom: SMALLEST, maxZoom: 1.3 }

type Props = {
  services: Service[]
  links: Link[]
  plates: Record<string, PlateLook>
  lines: Record<string, LineLook>
  /** The board may take the height it wants, as on a phone. Otherwise it has to do with the height it gets. */
  grows: boolean
  /** Place of each service in the fall. Empty when everything changes at once. */
  order: Record<string, number>
  inspected: string | null
  onInspect: (serviceId: string | null) => void
  pulse: Pulse | null
  onPulseArrive: () => void
  /** Drawn on top of the board. */
  children?: ReactNode
}

function useSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

/** Brings the whole map back into view when the map or the space for it changes. */
function KeepInView({ when, padding }: { when: string; padding: typeof PADDING.wide }) {
  const { fitView } = useReactFlow()
  useEffect(() => {
    void fitView({ ...FIT, padding })
  }, [when, padding, fitView])
  return null
}

/** The map: every service as a plate, every pair of services that talk as a line. */
export function Board(props: Props) {
  const { services, links, plates, lines, grows, order, inspected, onInspect, pulse, onPulseArrive, children } = props
  const [frame, size] = useSize()
  const narrow = size.width < ROOM_TO_RUN_RIGHT
  const shape = narrow ? NARROW : WIDE
  const padding = narrow ? PADDING.narrow : PADDING.wide

  const ids = services.map((s) => s.id).join(' ')
  const layout = useMemo(() => layOut(ids ? ids.split(' ') : [], links, shape), [ids, links, shape])

  const nodes = useMemo<PlateNode[]>(
    () =>
      services.map((service) => ({
        id: service.id,
        type: 'plate',
        position: layout.nodes[service.id] ?? { x: 0, y: 0 },
        width: shape.nodeWidth,
        height: shape.nodeHeight,
        data: {
          service,
          look: plates[service.id] ?? { state: 'calm', words: '' },
          direction: shape.direction,
          order: order[service.id] ?? 0,
          inspected: inspected === service.id,
          onInspect,
        },
      })),
    [services, layout, shape, plates, order, inspected, onInspect],
  )

  const edges = useMemo<HitEdge[]>(
    () =>
      links
        .flatMap((link): HitEdge[] => {
          const line = layout.lines[link.id]
          const look = lines[link.id]
          if (!line || !look) return []
          // A line changes together with the service it arrives at: the error comes from there.
          const data = { line, look, breakRoom: shape.breakRoom, order: order[link.to] ?? 0 }
          return [{ id: link.id, type: 'hit', source: link.from, target: link.to, data }]
        })
        // Where lines share a stretch, the one with the most to say is drawn last, on top.
        .sort((a, b) => loudness(a.data?.look.state) - loudness(b.data?.look.state)),
    [links, layout, lines, shape, order],
  )

  // The whole map fits the board, unless names would get too small to read. Then the board scrolls.
  const across = padding.left + padding.right
  const widest = Math.min(1, (size.width - across) / (layout.width || 1))
  const scale = grows ? Math.max(SMALLEST, widest) : SMALLEST
  const height = layout.height * scale + padding.top + padding.bottom
  // On a phone nothing else limits the height, so the board is as tall as the map and the page scrolls.
  const box = { minWidth: layout.width * scale + across, ...(grows ? { height } : { minHeight: height }) }
  // Dragging stops at the edge of the map, so it cannot get lost.
  const reach = useMemo<CoordinateExtent>(
    () => [
      [-padding.left, -padding.top],
      [layout.width + padding.right, layout.height + padding.bottom],
    ],
    [layout, padding],
  )
  const pulseLine = pulse ? layout.lines[pulse.linkId] : undefined
  // Details open on the other side of the map from the service they are about.
  const inspectedNode = inspected ? layout.nodes[inspected] : undefined
  const panelSide = inspectedNode && inspectedNode.x + shape.nodeWidth / 2 > layout.width / 2 ? 'left' : 'right'

  return (
    <section
      aria-label="Map"
      className="board relative min-h-0 desk:min-h-64 desk:flex-1"
      data-direction={shape.direction}
      data-panel={panelSide}
    >
      <div ref={frame} className="overflow-x-auto overflow-y-hidden desk:absolute desk:inset-0 desk:overflow-y-auto">
        <div style={box} className="h-full w-full">
          {size.width > 0 && services.length > 0 && (
            <ReactFlowProvider key={shape.direction}>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                fitView
                fitViewOptions={{ ...FIT, padding }}
                minZoom={FIT.minZoom}
                maxZoom={1.6}
                translateExtent={reach}
                onPaneClick={() => onInspect(null)}
                forceColorMode="light"
                nodesDraggable={false}
                nodesConnectable={false}
                nodesFocusable={false}
                edgesFocusable={false}
                elementsSelectable={false}
                panOnDrag={!narrow}
                preventScrolling={false}
                zoomOnScroll={false}
                zoomOnDoubleClick={false}
                zoomOnPinch={!narrow}
              >
                <KeepInView when={`${size.width} ${size.height} ${layout.width} ${layout.height}`} padding={padding} />
                {pulse && pulseLine && (
                  <ViewportPortal>
                    <PulseDot
                      key={pulse.key}
                      points={pulseLine.points}
                      kind={pulse.kind}
                      breakRoom={shape.breakRoom}
                      onArrive={onPulseArrive}
                    />
                  </ViewportPortal>
                )}
              </ReactFlow>
            </ReactFlowProvider>
          )}
          {services.length === 0 && <p className="grid h-full place-items-center p-8 text-center text-soft">Add a service to start the map.</p>}
        </div>
      </div>
      {children}
    </section>
  )
}
