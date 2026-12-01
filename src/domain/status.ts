import { Array, Order, Schema } from "effect"

export const Status = Schema.Literals([
  "success",
  "failure",
  "running",
  "queued",
  "cancelled",
  "skipped",
  "idle",
])
export type Status = typeof Status.Type

export const ActiveStatus = Status.pick(["running", "queued"])
export type ActiveStatus = typeof ActiveStatus.Type

export const isActive: (status: Status) => status is ActiveStatus =
  Schema.is(ActiveStatus)

export const Tone = Schema.Literals(["success", "running", "failure", "idle"])
export type Tone = typeof Tone.Type

const TONE: Record<Status, Tone> = {
  success: "success",
  failure: "failure",
  running: "running",
  queued: "idle",
  cancelled: "idle",
  skipped: "idle",
  idle: "idle",
}
export const toneOf = (status: Status): Tone => TONE[status]

const URGENCY: Record<Status, number> = {
  failure: 0,
  running: 1,
  queued: 2,
  cancelled: 3,
  success: 4,
  skipped: 5,
  idle: 6,
}

export const byUrgency: Order.Order<Status> = Order.mapInput(
  Order.Number,
  (status: Status) => URGENCY[status],
)

export const aggregate = (statuses: ReadonlyArray<Status>): Status =>
  Array.match(statuses, {
    onEmpty: () => "idle",
    onNonEmpty: parts => Array.min(parts, byUrgency),
  })
