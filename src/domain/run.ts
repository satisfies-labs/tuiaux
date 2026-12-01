import { Duration, Match, Option, Schema } from "effect"

import { JobRef, RunRef } from "./refs"
import { Status, isActive } from "./status"

const Timestamps = {
  startedAt: Schema.UndefinedOr(Schema.Date),
  finishedAt: Schema.UndefinedOr(Schema.Date),
}

export class Step extends Schema.Class<Step, { readonly brand: unique symbol }>(
  "Step",
)({
  name: Schema.String,
  status: Status,
  ...Timestamps,
}) {}
export class Job extends Schema.Class<Job, { readonly brand: unique symbol }>(
  "Job",
)({
  ref: JobRef,
  name: Schema.String,
  stage: Schema.UndefinedOr(Schema.String),
  status: Status,
  ...Timestamps,
  progress: Schema.UndefinedOr(
    Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 1 })),
  ),
  steps: Schema.Array(Step),
  url: Schema.UndefinedOr(Schema.String),
}) {}

export class Run extends Schema.Class<Run, { readonly brand: unique symbol }>(
  "Run",
)({
  ref: RunRef,
  workflow: Schema.String,
  number: Schema.Int,
  status: Status,
  branch: Schema.String,
  commitSha: Schema.String,
  commitMessage: Schema.UndefinedOr(Schema.String),
  event: Schema.String,
  actor: Schema.UndefinedOr(Schema.String),
  createdAt: Schema.Date,
  ...Timestamps,
  url: Schema.String,
}) {}

interface Timed {
  readonly status: Status
  readonly startedAt: Date | undefined
  readonly finishedAt: Date | undefined
}

const span = (start: Date, end: Date): Duration.Duration =>
  Duration.max(Duration.millis(end.getTime() - start.getTime()), Duration.zero)

const between = (
  start: Date | undefined,
  end: Date | undefined,
): Option.Option<Duration.Duration> =>
  Option.zipWith(
    Option.fromUndefinedOr(start),
    Option.fromUndefinedOr(end),
    span,
  )

export const duration = (item: Timed): Option.Option<Duration.Duration> =>
  between(item.startedAt, item.finishedAt)

export const elapsed = (
  item: Timed,
  now: Date,
): Option.Option<Duration.Duration> =>
  between(item.startedAt, isActive(item.status) ? now : item.finishedAt)

export const hasSettled = (previous: Run | undefined, current: Run): boolean =>
  previous !== undefined &&
  isActive(previous.status) &&
  !isActive(current.status)

export const completion = (job: Job): number =>
  Match.value(job.status).pipe(
    Match.when("running", () => job.progress ?? 0),
    Match.when("queued", () => 0),
    Match.orElse(() => 1),
  )
