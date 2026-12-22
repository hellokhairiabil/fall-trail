export type ServiceType = 'fe' | 'be' | 'queue'

export type Service = {
  /** Stays the same when the service is renamed, so hits keep pointing at it. */
  id: string
  name: string
  type: ServiceType
  /** `https://…` for a frontend or backend, `queue://topic` for a queue. Plain text, never turned into a link. */
  address: string
}

/** One call. `from` and `to` are service ids, or an empty string while the row is still being filled in. */
export type Hit = {
  id: string
  from: string
  to: string
  /** What is called on `to`: `POST /orders`, `publish`, `consume`. */
  endpoint: string
}

/** The hits a flow makes, in the order they happen. */
export type Flow = {
  id: string
  name: string
  hits: Hit[]
}

export type Project = {
  services: Service[]
  flows: Flow[]
}
