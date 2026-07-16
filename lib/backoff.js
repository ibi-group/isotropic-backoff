import _Error from 'isotropic-error';
import _later from 'isotropic-later';
import _make from 'isotropic-make';
import _Pubsub from 'isotropic-pubsub';
import _TimeoutCancel from 'isotropic-timeout-cancel';

export default _make('Backoff', _Pubsub, {
    attempt ({
        signal,
        timeout
    } = {}) {
        if (this._exhausted) {
            return Promise.reject(_Error({
                details: {
                    failureCount: this._failureCount
                },
                message: `Backoff gave up after ${this._failureCount} failures`,
                name: 'ExhaustedError'
            }));
        }

        if (signal?.aborted) {
            return Promise.reject(_Error({
                error: signal.reason,
                message: 'Backoff attempt aborted',
                name: 'AbortError'
            }));
        }

        const attempt = {
            promise: void null,
            signal,
            timeout,
            waitDelay: this._getWaitDelay()
        };

        this._publish('attempt', attempt);

        return attempt.promise ?? Promise.reject(_Error({
            message: 'Backoff attempt prevented',
            name: 'PreventedError'
        }));
    },
    cancel ({
        reason,
        signal
    } = {}) {
        return this._publish('cancel', {
            reason,
            signal
        });
    },
    get delay () {
        return this._delay;
    },
    get exhausted () {
        return this._exhausted;
    },
    failed () {
        if (this._exhausted) {
            return this;
        }

        return this._publish('failed');
    },
    get failureCount () {
        return this._failureCount;
    },
    hasRef () {
        return this._ref;
    },
    get level () {
        return this._levelIndex;
    },
    get levelFailureCount () {
        return this._levelFailureCount;
    },
    get levels () {
        return this._levels;
    },
    ref () {
        this._ref = true;

        for (const timer of this._pendingTimerSet) {
            timer.ref();
        }

        return this;
    },
    reset () {
        return this._publish('reset');
    },
    async run (config, callbackFunction) {
        if (typeof config === 'function') {
            callbackFunction = config;
            config = {};
        }

        const {
            signal,
            timeout
        } = config;

        while (true) {
            await this.attempt({
                signal,
                timeout
            });

            try {
                const result = await callbackFunction({
                    attemptNumber: this._failureCount + 1,
                    signal
                });

                this.succeeded();

                return result;
            } catch (error) {
                this.failed();

                if (this._exhausted) {
                    throw _Error({
                        details: {
                            failureCount: this._failureCount
                        },
                        error,
                        message: `Backoff gave up after ${this._failureCount} failures`,
                        name: 'ExhaustedError'
                    });
                }
            }
        }
    },
    succeeded () {
        return this._publish('succeeded');
    },
    unref () {
        this._ref = false;

        for (const timer of this._pendingTimerSet) {
            timer.unref();
        }

        return this;
    },
    _destroy (...args) {
        for (const timer of this._pendingTimerSet) {
            timer.cancel({
                reason: _Error({
                    message: 'Backoff disposed',
                    name: 'DisposedError'
                })
            });
        }

        this._pendingTimerSet.clear();

        return Reflect.apply(_Pubsub.prototype._destroy, this, args);
    },
    _eventAttempt ({
        data: attempt
    }) {
        attempt.promise = attempt.waitDelay <= 0 ?
            Promise.resolve(this) :
            this._startWait(attempt);
    },
    _eventCancel ({
        data: {
            reason,
            signal
        }
    }) {
        for (const timer of this._pendingTimerSet) {
            timer.cancel({
                reason,
                signal
            });
        }
    },
    _eventDelayChange ({
        data: {
            delay,
            failureCount,
            level,
            levelFailureCount
        }
    }) {
        this._delay = delay;
        this._failureCount = failureCount;
        this._levelFailureCount = levelFailureCount;
        this._levelIndex = level;
    },
    _eventFailed () {
        const nextConfig = this._getNextConfig();

        if (nextConfig) {
            if (nextConfig.delay === this._delay) {
                this._failureCount = nextConfig.failureCount;
                this._levelFailureCount = nextConfig.levelFailureCount;
                this._levelIndex = nextConfig.level;
            } else {
                this._publish('delayChange', {
                    delay: nextConfig.delay,
                    failureCount: nextConfig.failureCount,
                    level: nextConfig.level,
                    levelFailureCount: nextConfig.levelFailureCount,
                    newValue: nextConfig.delay,
                    oldValue: this._delay
                });
            }
        } else {
            this._publish('giveUp', {
                failureCount: this._failureCount + 1
            });
        }
    },
    _eventGiveUp ({
        data: {
            failureCount
        }
    }) {
        this._exhausted = true;
        this._failureCount = failureCount;
    },
    _eventReset () {
        this._exhausted = false;

        if (this._delay === 0) {
            this._failureCount = 0;
            this._levelFailureCount = 0;
            this._levelIndex = 0;
        } else {
            this._publish('delayChange', {
                delay: 0,
                failureCount: 0,
                level: 0,
                levelFailureCount: 0,
                newValue: 0,
                oldValue: this._delay
            });
        }
    },
    _eventSucceeded () {
        this.reset();
    },
    _getNextConfig () {
        let level = this._levels[this._levelIndex],
            levelFailureCount = this._levelFailureCount,
            levelIndex = this._levelIndex;

        if (levelFailureCount >= level.count) {
            levelIndex += 1;

            if (levelIndex >= this._levels.length) {
                return null;
            }

            level = this._levels[levelIndex];
            levelFailureCount = 0;
        }

        return {
            delay: Math.min(Math.max(levelFailureCount ?
                this._delay * level.factor + level.increment :
                level.delay ?? this._delay, 0), level.maximumDelay),
            failureCount: this._failureCount + 1,
            level: levelIndex,
            levelFailureCount: levelFailureCount + 1
        };
    },
    _getWaitDelay () {
        const level = this._levels[this._levelIndex];

        return level.jitter ?
            this._delay - this._delay * level.jitter * Math.random() :
            this._delay;
    },
    _init (...args) {
        Reflect.apply(_Pubsub.prototype._init, this, args);

        const [{
            levels = this.constructor._defaultLevels
        } = {}] = args;

        if (!Array.isArray(levels) || !levels.length) {
            throw _Error({
                details: {
                    levels
                },
                message: 'levels must be a non-empty array',
                name: 'ArgumentError'
            });
        }

        this._levels = Object.freeze(levels.map((level, levelIndex) => {
            if (!level || typeof level !== 'object') {
                throw _Error({
                    details: {
                        level,
                        levelIndex
                    },
                    message: 'Each level must be an object',
                    name: 'ArgumentError'
                });
            }

            const {
                count = 1,
                delay,
                factor = 1,
                increment = 0,
                jitter = 0,
                maximumDelay = Infinity
            } = level;

            if (count !== Infinity && (!Number.isInteger(count) || count < 1)) {
                throw _Error({
                    details: {
                        count,
                        levelIndex
                    },
                    message: 'count must be a positive integer or Infinity',
                    name: 'ArgumentError'
                });
            }

            if (typeof delay !== 'undefined' && (!Number.isFinite(delay) || delay < 0)) {
                throw _Error({
                    details: {
                        delay,
                        levelIndex
                    },
                    message: 'delay must be a finite non-negative number',
                    name: 'ArgumentError'
                });
            }

            if (!Number.isFinite(factor) || factor < 0) {
                throw _Error({
                    details: {
                        factor,
                        levelIndex
                    },
                    message: 'factor must be a finite non-negative number',
                    name: 'ArgumentError'
                });
            }

            if (!Number.isFinite(increment)) {
                throw _Error({
                    details: {
                        increment,
                        levelIndex
                    },
                    message: 'increment must be a finite number',
                    name: 'ArgumentError'
                });
            }

            if (!Number.isFinite(jitter) || jitter < 0 || jitter > 1) {
                throw _Error({
                    details: {
                        jitter,
                        levelIndex
                    },
                    message: 'jitter must be a number between 0 and 1',
                    name: 'ArgumentError'
                });
            }

            if (maximumDelay !== Infinity && (!Number.isFinite(maximumDelay) || maximumDelay < 0)) {
                throw _Error({
                    details: {
                        levelIndex,
                        maximumDelay
                    },
                    message: 'maximumDelay must be a non-negative number',
                    name: 'ArgumentError'
                });
            }

            return Object.freeze({
                count,
                delay,
                factor,
                increment,
                jitter,
                maximumDelay
            });
        }));

        this._delay = 0;
        this._exhausted = false;
        this._failureCount = 0;
        this._levelFailureCount = 0;
        this._levelIndex = 0;
        this._pendingTimerSet = new Set();
        this._ref = true;

        return this;
    },
    _startWait ({
        signal,
        timeout,
        waitDelay
    }) {
        const timer = _later(waitDelay),

            cancel = _TimeoutCancel({
                onCancel: ({
                    error,
                    silent
                }) => {
                    timer.cancel({
                        reason: error,
                        silent
                    });
                },
                subject: 'Backoff attempt',
                timeout
            });

        this._pendingTimerSet.add(timer);

        if (!this._ref) {
            timer.unref();
            cancel.unref();
        }

        if (signal) {
            cancel.cancel({
                signal
            });
        }

        return timer.then(() => {
            this._pendingTimerSet.delete(timer);
            cancel.complete();

            return this;
        }, error => {
            this._pendingTimerSet.delete(timer);
            cancel.complete();

            throw error;
        });
    }
}, {
    _defaultLevels: [{
        count: 1
    }, {
        count: 8,
        delay: 987,
        factor: (1 + Math.sqrt(5)) / 2
    }],
    _pubsub: {
        attempt: {
            completeFunction: '_eventAttempt'
        },
        cancel: {
            completeFunction: '_eventCancel'
        },
        delayChange: {
            completeFunction: '_eventDelayChange'
        },
        failed: {
            completeFunction: '_eventFailed'
        },
        giveUp: {
            completeFunction: '_eventGiveUp'
        },
        reset: {
            completeFunction: '_eventReset'
        },
        succeeded: {
            completeFunction: '_eventSucceeded'
        }
    }
});
