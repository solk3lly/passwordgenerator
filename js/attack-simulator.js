function setupAttackSimulator(passwordOutput, characterSets) {
    const form = document.getElementById('attack-form');
    const input = document.getElementById('attack-password-input');
    const importButton = document.getElementById('use-generated-btn');
    const calculateButton = document.getElementById('attack-start-btn');
    const playButton = document.getElementById('attack-play-btn');
    const stopButton = document.getElementById('attack-stop-btn');
    const status = document.getElementById('attack-status');
    const targetPositionOutput = document.getElementById('attack-target-position');
    const currentGuessOutput = document.getElementById('attack-current-guess');
    const currentPositionOutput = document.getElementById('attack-attempt-count');
    const elapsedTimeOutput = document.getElementById('attack-elapsed-time');
    const rateOutput = document.getElementById('attack-rate');
    const rateNote = document.getElementById('attack-rate-note');
    const log = document.getElementById('attack-log-output');
    const emptyLog = log.querySelector('.attack-log-placeholder');

    const alphabet = [...new Set(Object.values(characterSets).join(''))];
    const base = BigInt(alphabet.length);
    const characterIndexes = new Map(alphabet.map((character, index) => [character, BigInt(index)]));
    const maxLength = 64;
    const sampleLimit = 20n;
    const sampleIntervalMs = 120;
    const integers = new Intl.NumberFormat('en-US');
    const decimals = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const largeRates = new Intl.NumberFormat('en-US', { notation: 'scientific', maximumSignificantDigits: 3 });

    let target = null;
    let playback = null;

    document.getElementById('attack-symbols').textContent = characterSets.symbols;
    document.getElementById('attack-clear-log-btn').addEventListener('click', clearLog);
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!playback) calculateTarget();
    });
    input.addEventListener('input', () => setTarget(null, 'Ready to calculate.'));
    importButton.addEventListener('click', importPassword);
    playButton.addEventListener('click', play);
    stopButton.addEventListener('click', () => finishPlayback('Simulation stopped.'));
    updateControls();

    function importPassword() {
        if (!passwordOutput.value) {
            status.textContent = 'Generate a password before importing it.';
            return;
        }

        input.value = passwordOutput.value;
        setTarget(null, 'Password imported. Calculate its position.');
    }

    function setTarget(nextTarget, message) {
        if (playback) window.clearInterval(playback.timerId);
        playback = null;
        target = nextTarget;
        input.removeAttribute('aria-invalid');
        targetPositionOutput.textContent = target ? integers.format(target.position) : '-';
        showPlaybackMetrics(0n, 0);
        clearLog();
        updateControls();
        if (status.textContent !== message) status.textContent = message;
    }

    function calculateTarget() {
        const value = input.value;
        if (value.length === 0 || value.length > maxLength) {
            showInputError('Enter a test password with 1 to 64 characters.');
            return;
        }

        const position = positionOf(value);
        if (position === null) {
            showInputError('Use only A-Z, a-z, 0-9 or the symbols listed above.');
            return;
        }

        setTarget({ length: value.length, position }, 'Position calculated. Playback is available.');
    }

    function showInputError(message) {
        setTarget(null, message);
        input.setAttribute('aria-invalid', 'true');
        input.focus();
    }

    function positionOf(value) {
        let ordinal = 0n;
        for (const character of value) {
            const digit = characterIndexes.get(character);
            if (digit === undefined) return null;
            ordinal = ordinal * base + digit;
        }
        return ordinal + 1n;
    }

    function candidateAt(position, length) {
        let ordinal = position - 1n;
        let candidate = '';
        for (let index = 0; index < length; index += 1) {
            candidate = alphabet[Number(ordinal % base)] + candidate;
            ordinal /= base;
        }
        return candidate;
    }

    function play() {
        const moveFocus = document.activeElement === playButton;
        const sampleCount = target.position < sampleLimit ? target.position : sampleLimit;
        playback = { startedAt: performance.now(), sampleCount, sample: 0n, position: 0n };
        showPlaybackMetrics(0n, 0);
        clearLog();
        updateControls();
        if (moveFocus) stopButton.focus();
        status.textContent = 'Simulation playing.';
        playback.timerId = window.setInterval(showNextSample, sampleIntervalMs);
    }

    function showNextSample() {
        playback.sample += 1n;
        playback.position = target.position * playback.sample / playback.sampleCount;
        const candidate = showPlaybackMetrics(playback.position, performance.now() - playback.startedAt);
        const entry = document.createElement('p');
        entry.className = 'attack-log-entry';
        entry.textContent = `Position ${integers.format(playback.position)}: ${candidate}`;
        emptyLog.remove();
        log.prepend(entry);

        if (playback.sample === playback.sampleCount) finishPlayback('Simulation complete.');
    }

    function finishPlayback(message) {
        const moveFocus = document.activeElement === stopButton;
        window.clearInterval(playback.timerId);
        showPlaybackMetrics(playback.position, performance.now() - playback.startedAt);
        playback = null;
        updateControls();
        if (moveFocus) playButton.focus();
        status.textContent = message;
    }

    function showPlaybackMetrics(position, elapsedMs) {
        const candidate = position === 0n ? '-' : candidateAt(position, target.length);
        const perMs = elapsedMs > 0 ? Number(position) / elapsedMs : 0;
        currentGuessOutput.textContent = candidate;
        currentPositionOutput.textContent = integers.format(position);
        elapsedTimeOutput.textContent = `${(elapsedMs / 1000).toFixed(3)} s`;
        rateOutput.textContent = `${formatRate(perMs)} / ms`;
        rateNote.textContent = `${formatRate(perMs * 1000)} positions / second`;
        return candidate;
    }

    function formatRate(rate) {
        if (rate >= 1e9) return largeRates.format(rate);
        return rate >= 1000 ? integers.format(Math.round(rate)) : decimals.format(rate);
    }

    function clearLog() {
        log.replaceChildren(emptyLog);
    }

    function updateControls() {
        const playing = playback !== null;
        input.disabled = playing;
        importButton.disabled = playing;
        calculateButton.disabled = playing;
        playButton.disabled = playing || target === null;
        stopButton.disabled = !playing;
    }
}
