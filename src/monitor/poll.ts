import { type Duration, Effect, Option } from "effect"

import type { ProviderError } from "../domain"

export type Next = Option.Option<Duration.Duration>

export interface PollHandlers<A> {
  readonly onSuccess: (value: A) => Effect.Effect<Next>
  readonly onFailure: (
    error: ProviderError,
    failures: number,
  ) => Effect.Effect<Next>
}

export const poll = <A>(
  fetch: Effect.Effect<A, ProviderError>,
  handlers: PollHandlers<A>,
): Effect.Effect<void> => {
  const loop = (failures: number): Effect.Effect<void> =>
    fetch.pipe(
      Effect.matchEffect({
        onSuccess: value =>
          Effect.flatMap(handlers.onSuccess(value), next => after(next, 0)),
        onFailure: error =>
          Effect.flatMap(handlers.onFailure(error, failures + 1), next =>
            after(next, failures + 1),
          ),
      }),
    )

  const after = (next: Next, failures: number): Effect.Effect<void> =>
    Option.match(next, {
      onNone: () => Effect.void,
      onSome: delay => Effect.andThen(Effect.sleep(delay), loop(failures)),
    })

  return loop(0)
}
