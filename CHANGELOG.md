# isotropic-backoff Changelog

## 0.2.0 - 2026-08-23

### Changed

- Recommends `node ^26.7.0` / `npm ^11.19.0`.
- `repository` now uses npm's preferred object form with explicit `type` and `url` properties rather than the `github:` shorthand. This is package metadata only.

No runtime behavior changed in this release.

## 0.1.0 - 2026-07-15

Initial release. Escalating retry delays described as a simple array of levels, with a defined point at which the strategy gives up.

### What it does

Tracks consecutive failures and reports how long to wait before the next attempt. You report outcomes explicitly with `failed()` and `succeeded()`, so the backoff never has to infer whether an operation worked.

### Features

- **Levels.** The whole strategy is an array of level objects, each with `count` (how many consecutive failures it covers, or `Infinity`), `delay`, `factor` (multiplier per additional failure within the level), `increment` (added after the factor), `jitter` (fraction of the delay that may be randomly subtracted), and `maximumDelay`. The default is two immediate retries, then eight retries doubling from one second, capped at one minute.
- **Gives up.** When failures exhaust the final level, the backoff publishes `giveUp` and stops retrying rather than looping forever. `attempt()` then rejects with an `ExhaustedError`.
- **Promise based.** `await backoff.attempt()` resolves after the current delay, with jitter applied, or resolves immediately when the effective delay is zero. `run()` manages the whole retry loop for you.
- **Cancelable.** `attempt()` accepts an `AbortSignal` and a `timeout`, and can be canceled directly. Rejections are named `AbortError`, `CanceledError`, `DisposedError`, `ExhaustedError`, or `TimeoutError`.
- **Observable.** Publishes preventable `delayChange` and `giveUp` events through `isotropic-pubsub`.
- **Jitter** to avoid thundering herds when many clients retry in lockstep.
- **Extensible.** Subclass and override a single method to implement an entirely custom delay strategy.
- **`using` support** via `Symbol.dispose`, settling any pending attempt.
- Invalid options throw an `isotropic-error` named `ArgumentError`.
- Ships as native ES modules. There is no CommonJS entry point.
- Recommends `node ^26.5.0` / `npm ^11.17.0`.

### Dependencies

`isotropic-error`, `isotropic-later`, `isotropic-make`, `isotropic-pubsub`, `isotropic-timeout-cancel`.
