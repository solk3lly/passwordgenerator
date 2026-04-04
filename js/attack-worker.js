const DEFAULT_UI_UPDATE_INTERVAL_MS = 120

let runner = null

self.addEventListener('message', (event) => {
    const { type, payload } = event.data || {}

    if (type === 'start') {
        startRunner(payload)
        return
    }

    if (type === 'stop') {
        stopRunner(true)
    }
})

function startRunner(payload) {
    stopRunner(false)

    try {
        const charset = Array.isArray(payload.charset) ? payload.charset.slice() : []
        const targetPassword = String(payload.targetPassword || '')
        const uiUpdateMs = Number(payload.uiUpdateMs) > 0 ? Number(payload.uiUpdateMs) : DEFAULT_UI_UPDATE_INTERVAL_MS
        const logInterval = toBigInt(payload.logInterval, 2000000n)

        if (charset.length === 0) {
            throw new Error('No attack charset was provided.')
        }

        if (!targetPassword) {
            throw new Error('No target password was provided.')
        }

        const base = BigInt(charset.length)
        const charIndex = new Map(charset.map((char, index) => [char, BigInt(index)]))
        const targetDigits = Array.from(targetPassword, (char) => {
            if (!charIndex.has(char)) {
                throw new Error(`Unsupported target character: ${char}`)
            }

            return charIndex.get(char)
        })

        runner = {
            attempts: 0n,
            base,
            charset,
            chunkSize: logInterval,
            elapsedMs: 0,
            lastEmitAt: 0,
            logInterval,
            nextLogAttempt: logInterval,
            pendingLogs: [],
            startedAt: performance.now(),
            targetAttempt: digitsToOrdinal(targetDigits, base) + 1n,
            targetDigits,
            uiUpdateMs
        }

        queueNextChunk()
    } catch (error) {
        postMessage({
            type: 'error',
            payload: {
                attempts: '0',
                currentGuess: '',
                elapsedMs: 0,
                logs: [],
                message: error.message
            }
        })
    }
}

function stopRunner(emitStopped) {
    if (!runner) {
        return
    }

    if (runner.timerId) {
        clearTimeout(runner.timerId)
    }

    const payload = buildPayload(runner)
    runner = null

    if (emitStopped) {
        postMessage({
            type: 'stopped',
            payload
        })
    }
}

function queueNextChunk() {
    if (!runner) {
        return
    }

    runner.timerId = setTimeout(processChunk, 0)
}

function processChunk() {
    if (!runner) {
        return
    }

    const remaining = runner.targetAttempt - runner.attempts
    const step = remaining < runner.chunkSize ? remaining : runner.chunkSize
    runner.attempts += step

    while (runner.nextLogAttempt <= runner.attempts) {
        runner.pendingLogs.push({
            attempts: runner.nextLogAttempt.toString(),
            currentGuess: guessFromAttempt(runner.nextLogAttempt, runner.charset, runner.base, runner.targetDigits.length)
        })

        runner.nextLogAttempt += runner.logInterval
    }

    runner.elapsedMs = performance.now() - runner.startedAt

    if (runner.attempts >= runner.targetAttempt) {
        postMessage({
            type: 'complete',
            payload: buildPayload(runner)
        })

        stopRunner(false)
        return
    }

    if (runner.lastEmitAt === 0 || runner.elapsedMs - runner.lastEmitAt >= runner.uiUpdateMs) {
        runner.lastEmitAt = runner.elapsedMs
        postMessage({
            type: 'progress',
            payload: buildPayload(runner)
        })
    }

    queueNextChunk()
}

function buildPayload(state) {
    const payload = {
        attempts: state.attempts.toString(),
        currentGuess: state.attempts > 0n
            ? guessFromAttempt(state.attempts, state.charset, state.base, state.targetDigits.length)
            : '',
        elapsedMs: state.elapsedMs,
        logs: state.pendingLogs
    }

    state.pendingLogs = []

    return payload
}

function digitsToOrdinal(digits, base) {
    let ordinal = 0n

    digits.forEach((digit) => {
        ordinal = (ordinal * base) + digit
    })

    return ordinal
}

function guessFromAttempt(attempt, charset, base, length) {
    if (attempt <= 0n) {
        return ''
    }

    let ordinal = attempt - 1n
    const digits = new Array(length)

    for (let index = length - 1; index >= 0; index -= 1) {
        digits[index] = Number(ordinal % base)
        ordinal /= base
    }

    let guess = ''

    for (let index = 0; index < length; index += 1) {
        guess += charset[digits[index]]
    }

    return guess
}

function toBigInt(value, fallback) {
    try {
        return BigInt(value)
    } catch (error) {
        return fallback
    }
}
