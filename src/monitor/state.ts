import { Data, Duration, Equal, Predicate } from "effect"

import {
  type AuthMissing,
  type Job,
  type ProviderError,
  type ProviderKind,
  type RateLimited,
  type RepoKey,
  type RepoRef,
  type Run,
  type RunRef,
  type Unauthorized,
  hasSettled,
  isActive,
} from "../domain"

export type RepoHealth = Data.TaggedEnum<{
  Ok: {}
  Failing: {
    readonly error: ProviderError
    readonly since: Date
    readonly nextRetryAt: Date | undefined
  }
}>

export const RepoHealth = Data.taggedEnum<RepoHealth>()

export type HostIssue = AuthMissing | Unauthorized | RateLimited

interface Host {
  readonly kind: ProviderKind
  readonly host: string
}

export const hostKey = (host: Host) => `${host.kind}:${host.host}`

const sameHost = (a: Host, b: Host) => hostKey(a) === hostKey(b)

export interface RunSettled {
  readonly run: Run
  readonly previous: Run | undefined
}

export interface FocusedRun {
  readonly run: RunRef
  readonly jobs: ReadonlyArray<Job>
  readonly error: ProviderError | undefined
}

export class RepoEntry extends Data.Class<{
  readonly repo: RepoRef
  readonly current: boolean
  readonly runs: ReadonlyArray<Run>
  readonly fetchedAt: Date | undefined
  readonly stale: boolean
  readonly health: RepoHealth
}> {
  get hasActiveRun(): boolean {
    return this.runs.some(run => isActive(run.status))
  }

  get isGone(): boolean {
    return (
      RepoHealth.$is("Failing")(this.health) &&
      Predicate.isTagged(this.health.error, "NotFound") &&
      this.health.error.resource === "repo"
    )
  }

  fetched(runs: ReadonlyArray<Run>, at: Date): RepoEntry {
    return new RepoEntry({
      ...this,
      runs,
      fetchedAt: at,
      stale: false,
      health: RepoHealth.Ok(),
    })
  }

  failing(
    error: ProviderError,
    at: Date,
    nextRetryAt: Date | undefined,
  ): RepoEntry {
    const since = RepoHealth.$is("Failing")(this.health)
      ? this.health.since
      : at

    return new RepoEntry({
      ...this,
      health: RepoHealth.Failing({ error, since, nextRetryAt }),
    })
  }
}

export class MonitorState extends Data.Class<{
  readonly inGitRepo: boolean
  readonly repos: ReadonlyArray<RepoEntry>
  readonly hostIssues: ReadonlyArray<HostIssue>
  readonly focusedRepo: RepoKey | undefined
  readonly focusedRun: FocusedRun | undefined
}> {
  entry(repo: RepoRef): RepoEntry | undefined {
    return this.repos.find(entry => entry.repo.key === repo.key)
  }

  get hotRepos(): ReadonlyArray<RepoRef> {
    return this.repos
      .values()
      .filter(
        entry =>
          !entry.isGone &&
          !this.hostIssues.some(issue => sameHost(issue, entry.repo)) &&
          (entry.current ||
            entry.repo.key === this.focusedRepo ||
            entry.hasActiveRun),
      )
      .map(entry => entry.repo)
      .toArray()
  }

  isRunActive(run: RunRef): boolean {
    return (
      this.entry(run.repo)?.runs.some(
        candidate =>
          Equal.equals(candidate.ref, run) && isActive(candidate.status),
      ) ?? false
    )
  }

  fetched(repo: RepoRef, runs: ReadonlyArray<Run>, at: Date): MonitorState {
    return this.updateEntry(repo, entry => entry.fetched(runs, at)).unblock(
      repo,
    )
  }

  failing(
    repo: RepoRef,
    error: ProviderError,
    at: Date,
    nextRetryAt: Date | undefined,
  ): MonitorState {
    return this.updateEntry(repo, entry =>
      entry.failing(error, at, nextRetryAt),
    )
  }

  block(issue: HostIssue): MonitorState {
    return new MonitorState({
      ...this,
      hostIssues: [...this.unblock(issue).hostIssues, issue],
    })
  }

  unblock(host: Host): MonitorState {
    return new MonitorState({
      ...this,
      hostIssues: this.hostIssues.filter(issue => !sameHost(issue, host)),
    })
  }

  focusRepo(repo: RepoRef | undefined): MonitorState {
    return new MonitorState({ ...this, focusedRepo: repo?.key })
  }

  focusRun(run: RunRef | undefined): MonitorState {
    return new MonitorState({
      ...this,
      focusedRun:
        run === undefined ? undefined : { run, jobs: [], error: undefined },
    })
  }

  withJobs(run: RunRef, jobs: ReadonlyArray<Job>): MonitorState {
    return this.updateFocused(run, () => ({ run, jobs, error: undefined }))
  }

  withJobsError(run: RunRef, error: ProviderError): MonitorState {
    return this.updateFocused(run, focused => ({ ...focused, error }))
  }

  refreshed(): MonitorState {
    return new MonitorState({
      ...this,
      hostIssues: [],
      repos: this.repos.map(
        entry => new RepoEntry({ ...entry, health: RepoHealth.Ok() }),
      ),
    })
  }

  forget(repo: RepoRef): MonitorState {
    return new MonitorState({
      ...this,
      repos: this.repos.filter(
        entry => entry.current || entry.repo.key !== repo.key,
      ),
    })
  }

  private updateFocused(
    run: RunRef,
    update: (focused: FocusedRun) => FocusedRun,
  ): MonitorState {
    const focused = this.focusedRun

    return focused !== undefined && Equal.equals(focused.run, run)
      ? new MonitorState({ ...this, focusedRun: update(focused) })
      : this
  }

  private updateEntry(
    repo: RepoRef,
    update: (entry: RepoEntry) => RepoEntry,
  ): MonitorState {
    return new MonitorState({
      ...this,
      repos: this.repos.map(entry =>
        entry.repo.key === repo.key ? update(entry) : entry,
      ),
    })
  }
}

export const settledRuns = (
  before: ReadonlyArray<Run>,
  after: ReadonlyArray<Run>,
): ReadonlyArray<RunSettled> => {
  const previousById = new Map(before.map(run => [run.ref.id, run]))

  return after
    .values()
    .filter(run => hasSettled(previousById.get(run.ref.id), run))
    .map(run => ({
      run,
      previous: after.find(
        other =>
          other.workflow === run.workflow &&
          other.branch === run.branch &&
          other.createdAt < run.createdAt &&
          !isActive(other.status),
      ),
    }))
    .toArray()
}

export const backoff = (failures: number): Duration.Duration =>
  Duration.min(
    Duration.times(Duration.seconds(10), 2 ** Math.max(0, failures - 1)),
    Duration.minutes(5),
  )
