import { Schema } from "effect"

import { ProviderKind, RepoRef } from "./refs"

const HostFields = { kind: ProviderKind, host: Schema.String }

export class AuthMissing extends Schema.TaggedError<
  AuthMissing,
  { readonly brand: unique symbol }
>()("AuthMissing", {
  ...HostFields,
  reason: Schema.Literals(["cli-not-installed", "not-logged-in"]),
  hint: Schema.String,
}) {}

export class Unauthorized extends Schema.TaggedError<
  Unauthorized,
  { readonly brand: unique symbol }
>()("Unauthorized", {
  ...HostFields,
  hint: Schema.String,
}) {}

export class RateLimited extends Schema.TaggedError<
  RateLimited,
  { readonly brand: unique symbol }
>()("RateLimited", {
  ...HostFields,
  resetAt: Schema.Date,
}) {}

export class NotFound extends Schema.TaggedError<
  NotFound,
  { readonly brand: unique symbol }
>()("NotFound", {
  repo: RepoRef,
  resource: Schema.Literals(["repo", "run", "job"]),
}) {}

export class Network extends Schema.TaggedError<
  Network,
  { readonly brand: unique symbol }
>()("Network", {
  ...HostFields,
  cause: Schema.Defect(),
}) {}

export class Unexpected extends Schema.TaggedError<
  Unexpected,
  { readonly brand: unique symbol }
>()("Unexpected", {
  ...HostFields,
  status: Schema.UndefinedOr(Schema.Int),
  cause: Schema.Defect(),
}) {}

export const ProviderError = Schema.Union([
  AuthMissing,
  Unauthorized,
  RateLimited,
  NotFound,
  Network,
  Unexpected,
])
export type ProviderError = typeof ProviderError.Type
