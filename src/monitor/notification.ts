import { Match, Option } from "effect"

import type { NotifyOn } from "../platform"
import type { RunSettled } from "./state"

export interface Notification {
  readonly title: string
  readonly body: string
}

const kindOf = ({ run, previous }: RunSettled): Option.Option<NotifyOn> =>
  Match.value(run.status).pipe(
    Match.withReturnType<Option.Option<NotifyOn>>(),
    Match.when("failure", () => Option.some("failure")),
    Match.when("success", () =>
      Option.some(previous?.status === "failure" ? "recovered" : "success"),
    ),
    Match.orElse(() => Option.none()),
  )

const VERB: Record<NotifyOn, string> = {
  failure: "failed",
  success: "passed",
  recovered: "is green again",
}

export const notificationFor = (
  settled: RunSettled,
  on: ReadonlyArray<NotifyOn>,
): Option.Option<Notification> =>
  kindOf(settled).pipe(
    Option.filter(
      kind =>
        on.includes(kind) || (kind === "recovered" && on.includes("success")),
    ),
    Option.map(kind => ({
      title: settled.run.ref.repo.path,
      body: `${settled.run.workflow} #${settled.run.number} ${VERB[kind]} on ${settled.run.branch}`,
    })),
  )
