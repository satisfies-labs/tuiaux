import { Schema } from "effect"

export const ProviderKind = Schema.Literals(["github", "gitlab"])
export type ProviderKind = typeof ProviderKind.Type

export const RunId = Schema.String.check(Schema.isMinLength(1)).pipe(
  Schema.brand("RunId"),
)
export type RunId = typeof RunId.Type

export const JobId = Schema.String.check(Schema.isMinLength(1)).pipe(
  Schema.brand("JobId"),
)
export type JobId = typeof JobId.Type

export const RepoKey = Schema.String.pipe(Schema.brand("RepoKey"))
export type RepoKey = typeof RepoKey.Type

export class RepoRef extends Schema.Class<
  RepoRef,
  { readonly brand: unique symbol }
>("RepoRef")({
  kind: ProviderKind,
  host: Schema.String.check(Schema.isMinLength(1)),
  path: Schema.String.check(Schema.isPattern(/^[^/\s]+(\/[^/\s]+)+$/)),
}) {
  get key(): RepoKey {
    return RepoKey.make(`${this.kind}:${this.host}/${this.path}`)
  }
}

export class RunRef extends Schema.Class<
  RunRef,
  { readonly brand: unique symbol }
>("RunRef")({
  repo: RepoRef,
  id: RunId,
}) {}

export class JobRef extends Schema.Class<
  JobRef,
  { readonly brand: unique symbol }
>("JobRef")({
  run: RunRef,
  id: JobId,
}) {}
