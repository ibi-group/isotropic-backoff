import _Backoff from '../lib/backoff.js';
import _chai from 'isotropic-dev-dependencies/lib/chai.js';
import _Error from 'isotropic-error';
import _later from 'isotropic-later';
import _make from 'isotropic-make';
import _test from 'node:test';

const _captureThrow = callbackFunction => {
        try {
            callbackFunction();
        } catch (error) {
            return error;
        }

        return null;
    },
    _rejection = promise => promise.then(() => {
        throw _Error({
            message: 'Expected the promise to reject',
            name: 'AssertionError'
        });
    }, error => error);

_test.describe('backoff', () => {
    _test.it('should construct backoff instances', () => {
        _chai.expect(_Backoff).to.be.a('function');
        _chai.expect(_Backoff).to.have.property('name').that.equals('Backoff');

        const backoff = new _Backoff();

        _chai.expect(backoff).to.be.a('Backoff');
        _chai.expect(backoff).to.be.an.instanceOf(_Backoff);
        _chai.expect(backoff).to.have.property('delay', 0);
        _chai.expect(backoff).to.have.property('exhausted', false);
        _chai.expect(backoff).to.have.property('failureCount', 0);
        _chai.expect(backoff).to.have.property('level', 0);
        _chai.expect(backoff).to.have.property('levelFailureCount', 0);
        _chai.expect(backoff).to.have.property('levels').that.is.an('array');
        _chai.expect(backoff.attempt).to.be.a('function');
        _chai.expect(backoff.cancel).to.be.a('function');
        _chai.expect(backoff.failed).to.be.a('function');
        _chai.expect(backoff.hasRef).to.be.a('function');
        _chai.expect(backoff.ref).to.be.a('function');
        _chai.expect(backoff.reset).to.be.a('function');
        _chai.expect(backoff.run).to.be.a('function');
        _chai.expect(backoff.succeeded).to.be.a('function');
        _chai.expect(backoff.unref).to.be.a('function');
        _chai.expect(backoff[Symbol.dispose]).to.be.a('function');
    });

    _test.it('should be a backoff object factory', () => {
        const backoff = _Backoff();

        _chai.expect(backoff).to.be.an.instanceOf(_Backoff);
        _chai.expect(backoff).to.have.property('delay', 0);
        _chai.expect(backoff).to.have.property('exhausted', false);
        _chai.expect(backoff).to.have.property('failureCount', 0);
        _chai.expect(backoff).to.have.property('level', 0);
        _chai.expect(backoff).to.have.property('levelFailureCount', 0);
        _chai.expect(backoff).to.have.property('levels').that.is.an('array');
        _chai.expect(backoff.attempt).to.be.a('function');
        _chai.expect(backoff.cancel).to.be.a('function');
        _chai.expect(backoff.failed).to.be.a('function');
        _chai.expect(backoff.hasRef).to.be.a('function');
        _chai.expect(backoff.ref).to.be.a('function');
        _chai.expect(backoff.reset).to.be.a('function');
        _chai.expect(backoff.run).to.be.a('function');
        _chai.expect(backoff.succeeded).to.be.a('function');
        _chai.expect(backoff.unref).to.be.a('function');
        _chai.expect(backoff[Symbol.dispose]).to.be.a('function');
    });

    _test.it('should be a pubsub', () => {
        const backoff = _Backoff();

        _chai.expect(backoff.after).to.be.a('function');
        _chai.expect(backoff.before).to.be.a('function');
        _chai.expect(backoff.on).to.be.a('function');
        _chai.expect(backoff.publish).to.be.a('function');
    });

    _test.it('should default to one immediate retry and then exponential escalation', () => {
        _chai.expect(_Backoff().levels).to.deep.equal([{
            count: 1,
            delay: void null,
            factor: 1,
            increment: 0,
            jitter: 0,
            maximumDelay: Infinity
        }, {
            count: 8,
            delay: 987,
            factor: (1 + Math.sqrt(5)) / 2,
            increment: 0,
            jitter: 0,
            maximumDelay: Infinity
        }]);
    });

    _test.it('should normalize configured levels', () => {
        const backoff = _Backoff({
            levels: [{
                count: 3,
                delay: 89,
                factor: 3,
                increment: 21,
                jitter: .5,
                maximumDelay: 987
            }, {
                count: Infinity
            }]
        });

        _chai.expect(backoff.levels).to.deep.equal([{
            count: 3,
            delay: 89,
            factor: 3,
            increment: 21,
            jitter: .5,
            maximumDelay: 987
        }, {
            count: Infinity,
            delay: void null,
            factor: 1,
            increment: 0,
            jitter: 0,
            maximumDelay: Infinity
        }]);

        _chai.expect(Object.isFrozen(backoff.levels)).to.be.true;
        _chai.expect(Object.isFrozen(backoff.levels[0])).to.be.true;
    });

    _test.it('should reject construction when levels is not a non-empty array', () => {
        [
            _captureThrow(() => _Backoff({
                levels: []
            })),
            _captureThrow(() => _Backoff({
                levels: 'pizza'
            })),
            _captureThrow(() => _Backoff({
                levels: {}
            }))
        ].forEach(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'ArgumentError');
        });
    });

    _test.it('should reject construction when a level is not an object', () => {
        [
            _captureThrow(() => _Backoff({
                levels: [
                    null
                ]
            })),
            _captureThrow(() => _Backoff({
                levels: [
                    'pizza'
                ]
            })),
            _captureThrow(() => _Backoff({
                levels: [
                    377
                ]
            }))
        ].forEach(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'ArgumentError');
        });
    });

    _test.it('should reject construction when count is not a positive integer or Infinity', () => {
        [
            _captureThrow(() => _Backoff({
                levels: [{
                    count: 0
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    count: 1.5
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    count: 'pizza'
                }]
            }))
        ].forEach(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'ArgumentError');
        });
    });

    _test.it('should reject construction when delay is not a finite non-negative number', () => {
        [
            _captureThrow(() => _Backoff({
                levels: [{
                    delay: -100
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    delay: Infinity
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    delay: 'fifty'
                }]
            }))
        ].forEach(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'ArgumentError');
        });
    });

    _test.it('should reject construction when factor is not a finite non-negative number', () => {
        [
            _captureThrow(() => _Backoff({
                levels: [{
                    factor: -1
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    factor: Infinity
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    factor: 'pizza'
                }]
            }))
        ].forEach(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'ArgumentError');
        });
    });

    _test.it('should reject construction when increment is not a finite number', () => {
        [
            _captureThrow(() => _Backoff({
                levels: [{
                    increment: Infinity
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    increment: NaN
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    increment: 'pizza'
                }]
            }))
        ].forEach(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'ArgumentError');
        });
    });

    _test.it('should reject construction when jitter is not a number between 0 and 1', () => {
        [
            _captureThrow(() => _Backoff({
                levels: [{
                    jitter: -.1
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    jitter: 1.1
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    jitter: 'pizza'
                }]
            }))
        ].forEach(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'ArgumentError');
        });
    });

    _test.it('should reject construction when maximumDelay is not a non-negative number', () => {
        [
            _captureThrow(() => _Backoff({
                levels: [{
                    maximumDelay: -1
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    maximumDelay: NaN
                }]
            })),
            _captureThrow(() => _Backoff({
                levels: [{
                    maximumDelay: 'pizza'
                }]
            }))
        ].forEach(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'ArgumentError');
        });
    });

    _test.it('should follow the default escalation schedule', () => {
        const backoff = _Backoff(),
            expectedDelays = [
                0,
                987,
                1597,
                2584,
                4181,
                6765,
                10946,
                17711,
                28657,
                28657
            ];

        for (let index = 0; index < 10; index += 1) {
            backoff.failed();
            _chai.expect(backoff.delay).to.be.closeTo(expectedDelays[index], 0.5);
        }

        _chai.expect(backoff.exhausted).to.be.true;
        _chai.expect(backoff.failureCount).to.equal(10);
    });

    _test.it('should apply a multiplicative factor within a level', () => {
        const backoff = _Backoff({
                levels: [{
                    count: 4,
                    delay: 100,
                    factor: 3
                }]
            }),
            delays = [];

        for (let index = 0; index < 4; index += 1) {
            backoff.failed();
            delays.push(backoff.delay);
        }

        _chai.expect(delays).to.deep.equal([
            100,
            300,
            900,
            2700
        ]);
    });

    _test.it('should apply an additive increment within a level', () => {
        const backoff = _Backoff({
                levels: [{
                    count: 4,
                    delay: 100,
                    increment: 50
                }]
            }),
            delays = [];

        for (let index = 0; index < 4; index += 1) {
            backoff.failed();
            delays.push(backoff.delay);
        }

        _chai.expect(delays).to.deep.equal([
            100,
            150,
            200,
            250
        ]);
    });

    _test.it('should not allow a negative increment to produce a negative delay', () => {
        const backoff = _Backoff({
                levels: [{
                    count: 3,
                    delay: 50,
                    increment: -40
                }]
            }),
            delays = [];

        for (let index = 0; index < 3; index += 1) {
            backoff.failed();
            delays.push(backoff.delay);
        }

        _chai.expect(delays).to.deep.equal([
            50,
            10,
            0
        ]);
    });

    _test.it('should cap the delay at each level\'s maximumDelay', () => {
        const backoff = _Backoff({
                levels: [{
                    count: 4,
                    delay: 100,
                    factor: 10,
                    maximumDelay: 2000
                }]
            }),
            delays = [];

        for (let index = 0; index < 4; index += 1) {
            backoff.failed();
            delays.push(backoff.delay);
        }

        _chai.expect(delays).to.deep.equal([
            100,
            1000,
            2000,
            2000
        ]);
    });

    _test.it('should carry the current delay into a level without a defined delay', () => {
        const backoff = _Backoff({
                levels: [{
                    count: 2,
                    delay: 100,
                    factor: 2
                }, {
                    count: 2,
                    increment: 13
                }]
            }),
            delays = [];

        for (let index = 0; index < 4; index += 1) {
            backoff.failed();
            delays.push(backoff.delay);
        }

        _chai.expect(delays).to.deep.equal([
            100,
            200,
            200,
            213
        ]);
    });

    _test.it('should allow a final level with an infinite count to retry forever', () => {
        const backoff = _Backoff({
            levels: [{
                count: Infinity,
                delay: 100,
                factor: 2,
                maximumDelay: 500
            }]
        });

        for (let index = 0; index < 987; index += 1) {
            backoff.failed();
        }

        _chai.expect(backoff.exhausted).to.be.false;
        _chai.expect(backoff.delay).to.equal(500);
        _chai.expect(backoff.failureCount).to.equal(987);
    });

    _test.it('should publish a delayChange event when the delay changes', () => {
        const backoff = _Backoff({
                levels: [{
                    count: 2
                }, {
                    count: 2,
                    delay: 100,
                    factor: 2
                }]
            }),
            events = [];

        backoff.on('delayChange', ({
            data
        }) => {
            events.push(data);
        });

        for (let index = 0; index < 4; index += 1) {
            backoff.failed();
        }

        _chai.expect(events).to.deep.equal([{
            delay: 100,
            failureCount: 3,
            level: 1,
            levelFailureCount: 1,
            newValue: 100,
            oldValue: 0
        }, {
            delay: 200,
            failureCount: 4,
            level: 1,
            levelFailureCount: 2,
            newValue: 200,
            oldValue: 100
        }]);
    });

    _test.it('should publish a giveUp event when the backoff becomes exhausted', () => {
        const backoff = _Backoff({
                levels: [{
                    count: 2,
                    delay: 100
                }]
            }),
            events = [];

        backoff.on('giveUp', ({
            data
        }) => {
            events.push(data);
        });

        for (let index = 0; index < 3; index += 1) {
            backoff.failed();
        }

        _chai.expect(events).to.deep.equal([{
            failureCount: 3
        }]);

        _chai.expect(backoff.exhausted).to.be.true;
        _chai.expect(backoff.failureCount).to.equal(3);
    });

    _test.it('should ignore failure reports once exhausted', () => {
        const backoff = _Backoff({
            levels: [{
                count: 1
            }]
        });

        backoff.failed().failed().failed();

        _chai.expect(backoff.exhausted).to.be.true;
        _chai.expect(backoff.failureCount).to.equal(2);
    });

    _test.it('should allow a subscriber to prevent a delay change', () => {
        const backoff = _Backoff({
            levels: [{
                count: 2,
                delay: 100
            }]
        });

        backoff.before('delayChange', event => {
            event.prevent();
        });

        backoff.failed();

        _chai.expect(backoff.delay).to.equal(0);
        _chai.expect(backoff.failureCount).to.equal(0);
    });

    _test.it('should allow a subscriber to prevent giving up', () => {
        const backoff = _Backoff({
            levels: [{
                count: 1
            }]
        });

        backoff.before('giveUp', event => {
            event.prevent();
        });

        backoff.failed().failed();

        _chai.expect(backoff.exhausted).to.be.false;
        _chai.expect(backoff.failureCount).to.equal(1);
    });

    _test.it('should reset the delay and failure count upon success', () => {
        const backoff = _Backoff({
                levels: [{
                    count: 3,
                    delay: 100,
                    factor: 2
                }]
            }),
            events = [];

        backoff.failed().failed();

        backoff.on('delayChange', ({
            data
        }) => {
            events.push(data);
        });

        _chai.expect(backoff.succeeded()).to.equal(backoff);

        _chai.expect(backoff.delay).to.equal(0);
        _chai.expect(backoff.failureCount).to.equal(0);
        _chai.expect(backoff.level).to.equal(0);
        _chai.expect(backoff.levelFailureCount).to.equal(0);

        _chai.expect(events).to.deep.equal([{
            delay: 0,
            failureCount: 0,
            level: 0,
            levelFailureCount: 0,
            newValue: 0,
            oldValue: 200
        }]);
    });

    _test.it('should reset silently when the delay is already zero', () => {
        const backoff = _Backoff(),
            events = [];

        backoff.failed();

        backoff.on('delayChange', ({
            data
        }) => {
            events.push(data);
        });

        _chai.expect(backoff.succeeded()).to.equal(backoff);

        _chai.expect(backoff.delay).to.equal(0);
        _chai.expect(backoff.failureCount).to.equal(0);
        _chai.expect(events).to.deep.equal([]);
    });

    _test.it('should clear the exhausted state upon reset or success', () => {
        const backoff = _Backoff({
            levels: [{
                count: 1,
                delay: 100
            }]
        });

        backoff.failed().failed();

        _chai.expect(backoff.exhausted).to.be.true;

        backoff.reset();

        _chai.expect(backoff.exhausted).to.be.false;
        _chai.expect(backoff.delay).to.equal(0);

        backoff.failed().failed();

        _chai.expect(backoff.exhausted).to.be.true;

        backoff.succeeded();

        _chai.expect(backoff.exhausted).to.be.false;
        _chai.expect(backoff.delay).to.equal(0);
    });

    _test.it('should resolve an attempt immediately when the delay is zero', async () => {
        const backoff = _Backoff();

        _chai.expect(await backoff.attempt()).to.equal(backoff);
    });

    _test.it('should wait out the current delay before resolving an attempt', {
        timeout: 987
    }, async () => {
        const backoff = _Backoff({
                levels: [{
                    count: 1,
                    delay: 55
                }]
            }),
            timeBefore = performance.now();

        backoff.failed();

        _chai.expect(await backoff.attempt()).to.equal(backoff);
        _chai.expect(performance.now() - timeBefore).to.be.greaterThanOrEqual(55);
    });

    _test.it('should resolve multiple pending attempts', {
        timeout: 987
    }, async () => {
        const backoff = _Backoff({
            levels: [{
                count: 1,
                delay: 34
            }]
        });

        backoff.failed();

        _chai.expect(await Promise.all([
            backoff.attempt(),
            backoff.attempt()
        ])).to.deep.equal([
            backoff,
            backoff
        ]);
    });

    _test.it('should reject an attempt when the backoff is exhausted', async () => {
        const backoff = _Backoff({
            levels: [{
                count: 1
            }]
        });

        backoff.failed().failed();

        await _rejection(backoff.attempt()).then(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'ExhaustedError');
            _chai.expect(error).to.have.nested.property('details.failureCount', 2);
        });
    });

    _test.it('should reject an attempt when the signal is already aborted', async () => {
        const abortController = new AbortController();

        abortController.abort();

        await _rejection(_Backoff().attempt({
            signal: abortController.signal
        })).then(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'AbortError');
        });
    });

    _test.it('should reject an attempt when the attempt event is prevented', async () => {
        const backoff = _Backoff();

        backoff.onceBefore('attempt', event => {
            event.prevent();
        });

        await _rejection(backoff.attempt()).then(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'PreventedError');
        });
    });

    _test.it('should reject a pending attempt when the signal aborts', {
        timeout: 987
    }, async () => {
        const abortController = new AbortController(),
            backoff = _Backoff({
                levels: [{
                    count: 1,
                    delay: 233
                }]
            });

        backoff.failed();

        {
            const promise = backoff.attempt({
                signal: abortController.signal
            });

            _later(21, () => {
                abortController.abort();
            });

            await _rejection(promise).then(error => {
                _chai.expect(error).to.be.an.instanceof(_Error);
                _chai.expect(error).to.have.property('name', 'AbortError');
            });
        }
    });

    _test.it('should reject a pending attempt when the timeout elapses first', {
        timeout: 987
    }, async () => {
        const backoff = _Backoff({
            levels: [{
                count: 1,
                delay: 233
            }]
        });

        backoff.failed();

        await _rejection(backoff.attempt({
            timeout: 21
        })).then(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'TimeoutError');
            _chai.expect(error).to.have.nested.property('details.duration', 21);
        });
    });

    _test.it('should resolve an attempt when the delay elapses before the timeout', {
        timeout: 987
    }, async () => {
        const backoff = _Backoff({
            levels: [{
                count: 1,
                delay: 21
            }]
        });

        backoff.failed();

        _chai.expect(await backoff.attempt({
            timeout: 233
        })).to.equal(backoff);
    });

    _test.it('should reject a pending attempt upon cancel', {
        timeout: 987
    }, async () => {
        const backoff = _Backoff({
            levels: [{
                count: 1,
                delay: 233
            }]
        });

        backoff.failed();

        {
            const promise = backoff.attempt();

            _chai.expect(backoff.cancel()).to.equal(backoff);

            await _rejection(promise).then(error => {
                _chai.expect(error).to.be.an.instanceof(_Error);
                _chai.expect(error).to.have.property('name', 'CanceledError');
            });
        }
    });

    _test.it('should reject a pending attempt upon cancel with a custom reason', {
        timeout: 987
    }, async () => {
        const backoff = _Backoff({
            levels: [{
                count: 1,
                delay: 233
            }]
        });

        backoff.failed();

        {
            const promise = backoff.attempt();

            backoff.cancel({
                reason: _Error({
                    message: 'Custom reason',
                    name: 'CustomError'
                })
            });

            await _rejection(promise).then(error => {
                _chai.expect(error).to.be.an.instanceof(_Error);
                _chai.expect(error).to.have.property('name', 'CustomError');
            });
        }
    });

    _test.it('should cancel pending attempts when a signal given to cancel aborts', {
        timeout: 987
    }, async () => {
        const abortController = new AbortController(),
            backoff = _Backoff({
                levels: [{
                    count: 1,
                    delay: 233
                }]
            });

        backoff.failed();

        {
            const promise = backoff.attempt();

            backoff.cancel({
                signal: abortController.signal
            });

            _later(21, () => {
                abortController.abort();
            });

            await _rejection(promise).then(error => {
                _chai.expect(error).to.be.an.instanceof(_Error);
                _chai.expect(error).to.have.property('name', 'AbortError');
            });
        }
    });

    _test.it('should reject pending attempts when the backoff is disposed', {
        timeout: 987
    }, async () => {
        const backoff = _Backoff({
            levels: [{
                count: 1,
                delay: 233
            }]
        });

        backoff.failed();

        {
            const promise = backoff.attempt();

            backoff.destroy();

            await _rejection(promise).then(error => {
                _chai.expect(error).to.be.an.instanceof(_Error);
                _chai.expect(error).to.have.property('name', 'DisposedError');
            });
        }
    });

    _test.it('should dispose without pending attempts', () => {
        {
            using backoff = _Backoff();

            backoff.failed();
        }
    });

    _test.it('should reference and unreference pending timers', {
        timeout: 987
    }, async () => {
        const backoff = _Backoff({
            levels: [{
                count: 2,
                delay: 55
            }]
        });

        _chai.expect(backoff.hasRef()).to.be.true;
        _chai.expect(backoff.unref()).to.equal(backoff);
        _chai.expect(backoff.hasRef()).to.be.false;

        backoff.failed();

        {
            const promise = backoff.attempt({
                timeout: 233
            });

            _chai.expect(backoff.ref()).to.equal(backoff);
            _chai.expect(backoff.hasRef()).to.be.true;
            _chai.expect(backoff.unref()).to.equal(backoff);
            _chai.expect(backoff.hasRef()).to.be.false;

            _chai.expect(await promise).to.equal(backoff);
        }
    });

    _test.it('should not apply jitter by default', () => {
        const backoff = _Backoff({
            levels: [{
                count: 1,
                delay: 100
            }]
        });

        backoff.failed();

        _chai.expect(backoff._getWaitDelay()).to.equal(100);
    });

    _test.it('should randomize the wait delay within the configured jitter', () => {
        const backoff = _Backoff({
            levels: [{
                count: 1,
                delay: 100,
                jitter: .5
            }]
        });

        backoff.failed();

        for (let index = 0; index < 89; index += 1) {
            const waitDelay = backoff._getWaitDelay();

            _chai.expect(waitDelay).to.be.greaterThanOrEqual(50);
            _chai.expect(waitDelay).to.be.lessThanOrEqual(100);
        }
    });

    _test.it('should resolve a jittered attempt', {
        timeout: 987
    }, async () => {
        const backoff = _Backoff({
            levels: [{
                count: 1,
                delay: 34,
                jitter: 1
            }]
        });

        backoff.failed();

        _chai.expect(await backoff.attempt()).to.equal(backoff);
    });

    _test.it('should run a callback function until it succeeds', {
        timeout: 987
    }, async () => {
        const attemptNumbers = [],
            backoff = _Backoff({
                levels: [{
                    count: 5,
                    delay: 8
                }]
            });

        _chai.expect(await backoff.run(({
            attemptNumber
        }) => {
            attemptNumbers.push(attemptNumber);

            if (attemptNumber < 3) {
                throw _Error({
                    message: 'Failing on purpose'
                });
            }

            return 'pizza';
        })).to.equal('pizza');

        _chai.expect(attemptNumbers).to.deep.equal([
            1,
            2,
            3
        ]);

        _chai.expect(backoff.delay).to.equal(0);
        _chai.expect(backoff.failureCount).to.equal(0);
    });

    _test.it('should reject a run once the backoff gives up', {
        timeout: 987
    }, async () => {
        const backoff = _Backoff({
                levels: [{
                    count: 2,
                    delay: 8
                }]
            }),
            error = await _rejection(backoff.run(() => {
                throw _Error({
                    message: 'Failing on purpose',
                    name: 'PurposefulError'
                });
            }));

        _chai.expect(error).to.be.an.instanceof(_Error);
        _chai.expect(error).to.have.property('name', 'ExhaustedError');
        _chai.expect(error).to.have.nested.property('error.name', 'PurposefulError');
        _chai.expect(backoff.exhausted).to.be.true;
    });

    _test.it('should forward the signal to the run callback function', {
        timeout: 987
    }, async () => {
        const abortController = new AbortController(),
            signals = [];

        _chai.expect(await _Backoff().run({
            signal: abortController.signal
        }, ({
            signal
        }) => {
            signals.push(signal);

            return 'pizza';
        })).to.equal('pizza');

        _chai.expect(signals).to.deep.equal([
            abortController.signal
        ]);
    });

    _test.it('should reject a run when a pending delay is aborted', {
        timeout: 987
    }, async () => {
        const abortController = new AbortController(),
            promise = _Backoff({
                levels: [{
                    count: 2,
                    delay: 233
                }]
            }).run({
                signal: abortController.signal
            }, () => {
                throw _Error({
                    message: 'Failing on purpose'
                });
            });

        _later(21, () => {
            abortController.abort();
        });

        await _rejection(promise).then(error => {
            _chai.expect(error).to.be.an.instanceof(_Error);
            _chai.expect(error).to.have.property('name', 'AbortError');
        });
    });

    _test.it('should support a custom delay strategy in a subclass', () => {
        const backoff = _make(_Backoff, {
                _getNextConfig () {
                    const failureCount = this._failureCount + 1;

                    if (failureCount > 3) {
                        return null;
                    }

                    return {
                        delay: failureCount * 144,
                        failureCount,
                        level: 0,
                        levelFailureCount: failureCount
                    };
                }
            })(),
            delays = [];

        for (let index = 0; index < 4; index += 1) {
            backoff.failed();
            delays.push(backoff.delay);
        }

        _chai.expect(delays).to.deep.equal([
            144,
            288,
            432,
            432
        ]);

        _chai.expect(backoff.exhausted).to.be.true;
    });
});
