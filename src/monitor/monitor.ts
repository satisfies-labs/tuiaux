import {
  Array as Arr,
  Clock,
  Context,
  Duration,
  Effect,
  Equal,
  FiberHandle,
  FiberMap,
  HashSet,
  Layer,
  Match,
  Option,
  PubSub,
  Ref,
  Stream,
  SubscriptionRef,
} from "effect"

import {
  type ProviderError,
  type RepoKey,
  type RepoRef,
  type Run,
  type RunRef,
  isActive,
} from "../domain"
import { AppConfig, CachedRuns, RepoHistory, RunCache } from "../platform"
import { Providers } from "../providers"
import { type Next, poll } from "./poll"
import { loadRepos } from "./repos"
import {
  type HostIssue,
  type MonitorState,
  type RunSettled,
  backoff,
  hostKey,
  settledRuns,
} from "./state"

const RUN_LIMIT = 20

const sameRuns = Arr.makeEquivalence(Equal.equals)

const now = Effect.map(Clock.currentTimeMillis, millis => new Date(millis))

const stop: Next = Option.none()

export class Monitor extends Context.Service<
  Monitor,
  {
    readonly state: SubscriptionRef.SubscriptionRef<MonitorState>
    readonly settled: Stream.Stream<RunSettled>
    readonly focusRepo: (repo: RepoRef | undefined) => Effect.Effect<void>
    readonly focusRun: (run: RunRef | undefined) => Effect.Effect<void>
    readonly refresh: Effect.Effect<void>
    readonly forget: (repo: RepoRef) => Effect.Effect<void>
  }
>()("tuiaux/Monitor") {
  static readonly layer = (cwd: string) =>
    Layer.effect(
      Monitor,
      Effect.gen(function* () {
        const intervals = (yield* AppConfig).config.refresh
        const providers = yield* Providers
        const history = yield* RepoHistory
        const cache = yield* RunCache
        const { local, current, state: initial } = yield* loadRepos(cwd)

        const state = yield* SubscriptionRef.make(initial)
        const settled = yield* PubSub.unbounded<RunSettled>()
        const remembered = yield* Ref.make(HashSet.empty<RepoKey>())
        const pollers = yield* FiberMap.make<RepoKey>()
        const hostTimers = yield* FiberMap.make<string>()
        const jobsPoller = yield* FiberHandle.make()

        const update = (f: (state: MonitorState) => MonitorState) =>
          SubscriptionRef.update(state, f)

        const every = (active: boolean): Next =>
          Option.some(
            Duration.seconds(active ? intervals.active : intervals.idle),
          )

        const rememberOnce = Effect.fn("Monitor.rememberOnce")(function* (
          repo: RepoRef,
        ) {
          const isNew = yield* Ref.modify(remembered, keys => [
            !HashSet.has(keys, repo.key),
            HashSet.add(keys, repo.key),
          ])
          if (!isNew) return

          const checkout = Option.filter(local, () =>
            Option.exists(current, c => c.key === repo.key),
          )

          yield* history.remember({
            repo,
            localPath: Option.getOrUndefined(Option.map(checkout, c => c.root)),
            branch: Option.getOrUndefined(
              Option.flatMap(checkout, c => c.branch),
            ),
          })
        })

        const recordRuns = Effect.fn("Monitor.recordRuns")(function* (
          repo: RepoRef,
          runs: ReadonlyArray<Run>,
        ) {
          const at = yield* now
          const previous = (yield* SubscriptionRef.get(state)).entry(repo)

          if (previous !== undefined && !previous.stale)
            yield* PubSub.publishAll(settled, settledRuns(previous.runs, runs))

          if (previous === undefined || !sameRuns(previous.runs, runs))
            yield* cache.write(new CachedRuns({ repo, runs, fetchedAt: at }))

          if (runs.length > 0) yield* rememberOnce(repo)

          yield* update(s => s.fetched(repo, runs, at))
        }, Effect.uninterruptible)

        const markFailing = Effect.fn("Monitor.markFailing")(function* (
          repo: RepoRef,
          error: ProviderError,
          next: Next,
        ) {
          const at = yield* now
          const retryAt = Option.map(
            next,
            delay => new Date(at.getTime() + Duration.toMillis(delay)),
          )

          yield* update(s =>
            s.failing(repo, error, at, Option.getOrUndefined(retryAt)),
          )

          return next
        })

        const blockHost = Effect.fn("Monitor.blockHost")(function* (
          repo: RepoRef,
          issue: HostIssue,
        ) {
          const at = yield* now

          const resumeAt = Match.valueTags(issue, {
            RateLimited: limited => limited.resetAt,
            AuthMissing: () => undefined,
            Unauthorized: () => undefined,
          })

          yield* update(s => s.failing(repo, issue, at, resumeAt).block(issue))

          if (resumeAt !== undefined)
            yield* FiberMap.run(
              hostTimers,
              hostKey(issue),
              Effect.sleep(
                Duration.millis(resumeAt.getTime() - at.getTime()),
              ).pipe(Effect.andThen(update(s => s.unblock(issue)))),
            )

          return stop
        })

        const onRunsFailure =
          (repo: RepoRef) =>
          (error: ProviderError, failures: number): Effect.Effect<Next> =>
            Effect.logWarning(`monitor: runs of ${repo.key}`, error).pipe(
              Effect.andThen(
                Match.value(error).pipe(
                  Match.tag(
                    "AuthMissing",
                    "Unauthorized",
                    "RateLimited",
                    issue => blockHost(repo, issue),
                  ),
                  Match.when({ _tag: "NotFound", resource: "repo" }, missing =>
                    markFailing(repo, missing, stop),
                  ),
                  Match.tag("NotFound", "Network", "Unexpected", transient =>
                    markFailing(
                      repo,
                      transient,
                      Option.some(backoff(failures)),
                    ),
                  ),
                  Match.exhaustive,
                ),
              ),
            )

        const pollRepo = (repo: RepoRef) =>
          poll(
            providers
              .get(repo.kind)
              .listRuns(repo, { branch: undefined, limit: RUN_LIMIT }),
            {
              onSuccess: runs =>
                recordRuns(repo, runs).pipe(
                  Effect.as(every(runs.some(run => isActive(run.status)))),
                ),
              onFailure: onRunsFailure(repo),
            },
          )

        const pollJobs = (run: RunRef) =>
          poll(providers.get(run.repo.kind).listJobs(run), {
            onSuccess: jobs =>
              SubscriptionRef.updateAndGet(state, s =>
                s.withJobs(run, jobs),
              ).pipe(
                Effect.map(s =>
                  jobs.some(job => isActive(job.status)) || s.isRunActive(run)
                    ? every(true)
                    : stop,
                ),
              ),
            onFailure: (error, failures) =>
              Effect.logWarning(`monitor: jobs of run ${run.id}`, error).pipe(
                Effect.andThen(update(s => s.withJobsError(run, error))),
                Effect.as(Option.some(backoff(failures))),
              ),
          })

        const reconcile = Effect.gen(function* () {
          const hot = (yield* SubscriptionRef.get(state)).hotRepos
          const hotKeys = HashSet.fromIterable(hot.map(repo => repo.key))

          const cold = Array.from(pollers, ([key]) => key).filter(
            key => !HashSet.has(hotKeys, key),
          )

          yield* Effect.forEach(cold, key => FiberMap.remove(pollers, key), {
            discard: true,
          })
          yield* Effect.forEach(
            hot,
            repo =>
              FiberMap.run(pollers, repo.key, pollRepo(repo), {
                onlyIfMissing: true,
              }),
            { discard: true },
          )
        })

        yield* SubscriptionRef.changes(state).pipe(
          Stream.runForEach(() => reconcile),
          Effect.forkScoped,
        )

        const followJobs = (run: RunRef | undefined) =>
          run === undefined
            ? FiberHandle.clear(jobsPoller)
            : FiberHandle.run(jobsPoller, pollJobs(run)).pipe(Effect.asVoid)

        return {
          state,
          settled: Stream.fromPubSub(settled),

          focusRepo: Effect.fn("Monitor.focusRepo")(function* (repo) {
            yield* update(s => s.focusRepo(repo))
          }),

          focusRun: Effect.fn("Monitor.focusRun")(function* (run) {
            yield* update(s => s.focusRun(run))
            yield* followJobs(run)
          }),

          refresh: Effect.gen(function* () {
            yield* FiberMap.clear(hostTimers)
            yield* FiberMap.clear(pollers)

            const { focusedRun } = yield* SubscriptionRef.updateAndGet(
              state,
              s => s.refreshed(),
            )
            yield* followJobs(focusedRun?.run)
          }).pipe(Effect.withSpan("Monitor.refresh")),

          forget: Effect.fn("Monitor.forget")(function* (repo) {
            yield* history.forget(repo)
            yield* cache.remove(repo)
            yield* Ref.update(remembered, HashSet.remove(repo.key))
            yield* update(s => s.forget(repo))
          }),
        }
      }),
    )
}
