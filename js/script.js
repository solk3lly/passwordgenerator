document.addEventListener('DOMContentLoaded', () => {
    const lengthSlider = document.getElementById('length-slider');
    const lengthNumber = document.getElementById('length-number');
    const lengthValDisplay = document.getElementById('length-val');
    const lengthReadout = document.getElementById('length-readout');

    const includeUppercase = document.getElementById('include-uppercase');
    const includeLowercase = document.getElementById('include-lowercase');
    const includeNumbers = document.getElementById('include-numbers');
    const includeSymbols = document.getElementById('include-symbols');
    const excludeAmbiguous = document.getElementById('exclude-ambiguous');

    const modeAll = document.getElementById('mode-all');
    const modeEasy = document.getElementById('mode-easy');

    const generateBtn = document.getElementById('generate-btn');
    const passwordOutput = document.getElementById('password-output');
    const copyBtn = document.getElementById('copy-btn');

    const strengthBar = document.getElementById('strength-bar');
    const strengthText = document.getElementById('strength-text');

    const summaryLength = document.getElementById('summary-length');
    const summaryMode = document.getElementById('summary-mode');
    const summaryCharset = document.getElementById('summary-charset');

    const themeBtns = document.querySelectorAll('.theme-btn');

    const historyList = document.getElementById('history-list');
    const clearHistoryBtn = document.getElementById('clear-history');
    const exportCsvBtn = document.getElementById('export-csv');
    const exportTxtBtn = document.getElementById('export-txt');

    const attackPasswordInput = document.getElementById('attack-password-input');
    const useGeneratedBtn = document.getElementById('use-generated-btn');
    const attackStartBtn = document.getElementById('attack-start-btn');
    const attackStopBtn = document.getElementById('attack-stop-btn');
    const attackClearLogBtn = document.getElementById('attack-clear-log-btn');
    const attackStatus = document.getElementById('attack-status');
    const attackCurrentGuess = document.getElementById('attack-current-guess');
    const attackAttemptCount = document.getElementById('attack-attempt-count');
    const attackElapsedTime = document.getElementById('attack-elapsed-time');
    const attackRate = document.getElementById('attack-rate');
    const attackRateNote = document.getElementById('attack-rate-note');
    const attackLogOutput = document.getElementById('attack-log-output');

    const CHARS = {
        uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        lowercase: 'abcdefghijklmnopqrstuvwxyz',
        numbers: '0123456789',
        symbols: '!@#$%^&*()_+~`|}{[]:;?><,./-='
    };
    const ATTACK_KEYS = Array.from(new Set(`${CHARS.uppercase}${CHARS.lowercase}${CHARS.numbers}${CHARS.symbols}`.split('')));
    const ATTACK_KEY_SET = new Set(ATTACK_KEYS);
    const ATTACK_LOG_INTERVAL = 2000000n;
    const ATTACK_UI_UPDATE_INTERVAL_MS = 120;
    const ATTACK_MAX_LOG_ENTRIES = 120;
    const INTEGER_FORMATTER = new Intl.NumberFormat('en-US');
    const RATE_FORMATTER = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    const CONSONANTS = 'bcdfghjklmnpqrstvwxyz';
    const VOWELS = 'aeiou';
    const COPY_LABELS = {
        idle: 'Copy password',
        copied: 'Password copied',
        failed: 'Copy failed'
    };

    let history = loadHistory();
    let currentTheme = localStorage.getItem('passgen_theme') || 'pastel-blue';
    let copyResetTimer = null;
    const attackState = {
        running: false,
        attempts: 0n,
        guess: '',
        elapsedMs: 0,
        targetPassword: '',
        worker: null,
        stopMessage: ''
    };

    init();

    function init() {
        applyTheme(currentTheme);
        syncModeAvailability();
        updateLength(lengthSlider.value);
        setCopyState('idle');
        renderHistory();
        resetAttackLog();
        syncAttackMetrics();
        setAttackRunningUi(false);
        generatePassword();
        setupEventListeners();
    }

    function setupEventListeners() {
        lengthSlider.addEventListener('input', (event) => updateLength(event.target.value));
        lengthNumber.addEventListener('input', (event) => updateLength(event.target.value));

        themeBtns.forEach((btn) => {
            btn.addEventListener('click', () => applyTheme(btn.getAttribute('data-theme')));
        });

        [includeUppercase, includeLowercase, includeNumbers, includeSymbols, excludeAmbiguous].forEach((control) => {
            control.addEventListener('change', updateSummary);
        });

        [modeAll, modeEasy].forEach((control) => {
            control.addEventListener('change', () => {
                syncModeAvailability();
                updateSummary();
                generatePassword();
            });
        });

        generateBtn.addEventListener('click', generatePassword);
        copyBtn.addEventListener('click', copyPassword);

        clearHistoryBtn.addEventListener('click', () => {
            history = [];
            saveHistory();
            renderHistory();
        });

        exportCsvBtn.addEventListener('click', exportHistoryCSV);
        exportTxtBtn.addEventListener('click', exportHistoryTXT);

        useGeneratedBtn.addEventListener('click', importGeneratedPassword);
        attackStartBtn.addEventListener('click', startAttackSimulation);
        attackStopBtn.addEventListener('click', () => {
            stopAttackSimulation('Simulation stopped before a match was found.');
        });
        attackClearLogBtn.addEventListener('click', resetAttackLog);
        attackPasswordInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && !attackStartBtn.disabled) {
                startAttackSimulation();
            }
        });
    }

    function loadHistory() {
        try {
            const stored = JSON.parse(localStorage.getItem('passgen_history')) || [];
            return Array.isArray(stored) ? stored : [];
        } catch (error) {
            return [];
        }
    }

    function updateLength(value) {
        let nextValue = parseInt(value, 10);

        if (Number.isNaN(nextValue)) {
            nextValue = parseInt(lengthSlider.value, 10) || 16;
        }

        nextValue = Math.min(64, Math.max(4, nextValue));

        lengthSlider.value = nextValue;
        lengthNumber.value = nextValue;
        lengthValDisplay.textContent = nextValue;
        lengthReadout.textContent = `${nextValue} chars`;

        updateSummary();
    }

    function applyTheme(theme) {
        currentTheme = theme;
        localStorage.setItem('passgen_theme', theme);
        document.documentElement.setAttribute('data-theme', theme);

        themeBtns.forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-theme') === theme);
        });
    }

    function syncModeAvailability() {
        const isEasy = modeEasy.checked;

        includeNumbers.disabled = isEasy;
        includeSymbols.disabled = isEasy;

        if (isEasy) {
            includeNumbers.checked = false;
            includeSymbols.checked = false;
        }
    }

    function updateSummary() {
        summaryLength.textContent = lengthSlider.value;
        summaryMode.textContent = modeEasy.checked ? 'Easy to say' : 'All chars';
        summaryCharset.textContent = getCharsetSummary();
    }

    function getCharsetSummary() {
        if (modeEasy.checked) {
            const useUppercase = includeUppercase.checked;
            const useLowercase = includeLowercase.checked;

            if (!useUppercase && !useLowercase) {
                return 'Select uppercase or lowercase';
            }

            let summary = 'Pronounceable ';

            if (useUppercase && useLowercase) {
                summary += 'mixed case';
            } else if (useUppercase) {
                summary += 'uppercase';
            } else {
                summary += 'lowercase';
            }

            if (excludeAmbiguous.checked) {
                summary += ', no ambiguous';
            }

            return summary;
        }

        const parts = [];

        if (includeUppercase.checked) parts.push('uppercase');
        if (includeLowercase.checked) parts.push('lowercase');
        if (includeNumbers.checked) parts.push('numbers');
        if (includeSymbols.checked) parts.push('symbols');

        if (parts.length === 0) {
            return 'Select at least one character set';
        }

        let summary = parts.join(', ');

        if (excludeAmbiguous.checked) {
            summary += ', no ambiguous';
        }

        return summary;
    }

    function generatePassword() {
        const length = parseInt(lengthSlider.value, 10);
        const noAmbiguous = excludeAmbiguous.checked;
        const password = modeEasy.checked
            ? generateEasyPassword(length, noAmbiguous)
            : generateComplexPassword(length, noAmbiguous);

        passwordOutput.value = password;
        calculateStrength(password);

        if (!password) {
            passwordOutput.placeholder = 'Select options and generate again';
            return;
        }

        passwordOutput.placeholder = 'Generate a password';
        addToHistory(password);
    }

    function generateComplexPassword(length, noAmbiguous) {
        let chars = '';

        if (includeUppercase.checked) chars += CHARS.uppercase;
        if (includeLowercase.checked) chars += CHARS.lowercase;
        if (includeNumbers.checked) chars += CHARS.numbers;
        if (includeSymbols.checked) chars += CHARS.symbols;

        if (noAmbiguous) {
            chars = chars.replace(/[Il1O0]/g, '');
        }

        if (!chars) {
            return '';
        }

        let password = '';
        const randomValues = new Uint32Array(length);
        window.crypto.getRandomValues(randomValues);

        for (let index = 0; index < length; index += 1) {
            password += chars[randomValues[index] % chars.length];
        }

        return password;
    }

    function generateEasyPassword(length, noAmbiguous) {
        const useUppercase = includeUppercase.checked;
        const useLowercase = includeLowercase.checked;

        if (!useUppercase && !useLowercase) {
            return '';
        }

        let consonants = CONSONANTS;
        let vowels = VOWELS;

        if (noAmbiguous) {
            consonants = consonants.replace(/[l]/g, '');
            vowels = vowels.replace(/[o]/g, '');
        }

        if (!consonants || !vowels) {
            return '';
        }

        let password = '';
        const randomValues = new Uint32Array(length * 2);
        window.crypto.getRandomValues(randomValues);

        for (let index = 0; index < length; index += 1) {
            const set = index % 2 === 0 ? consonants : vowels;
            let char = set[randomValues[index] % set.length];

            if (useUppercase && useLowercase) {
                const shouldUppercase = randomValues[length + index] % 2 === 0;
                char = shouldUppercase ? char.toUpperCase() : char;
            } else if (useUppercase) {
                char = char.toUpperCase();
            }

            password += char;
        }

        return password;
    }

    function calculateStrength(password) {
        if (!password) {
            strengthText.textContent = '-';
            strengthBar.className = 'strength-bar-fill';
            strengthBar.style.width = '0%';
            return;
        }

        let strength = 0;

        if (password.length >= 8) strength += 1;
        if (password.length >= 12) strength += 1;
        if (password.length >= 16) strength += 1;
        if (/[A-Z]/.test(password)) strength += 1;
        if (/[0-9]/.test(password)) strength += 1;
        if (/[^A-Za-z0-9]/.test(password)) strength += 1;

        let score = 1;

        if (strength < 3) score = 1;
        else if (strength < 5) score = 2;
        else if (strength < 6) score = 3;
        else score = 4;

        strengthBar.className = 'strength-bar-fill';

        if (score === 1) {
            strengthText.textContent = 'Weak';
            strengthBar.classList.add('strength-weak');
            strengthBar.style.width = '25%';
        } else if (score === 2) {
            strengthText.textContent = 'Medium';
            strengthBar.classList.add('strength-medium');
            strengthBar.style.width = '50%';
        } else if (score === 3) {
            strengthText.textContent = 'Strong';
            strengthBar.classList.add('strength-strong');
            strengthBar.style.width = '75%';
        } else {
            strengthText.textContent = 'Very Strong';
            strengthBar.classList.add('strength-very-strong');
            strengthBar.style.width = '100%';
        }
    }

    function addToHistory(password) {
        if (!password) {
            return;
        }

        if (history.length > 0 && history[0].password === password) {
            return;
        }

        history.unshift({
            password,
            timestamp: new Date().toLocaleTimeString()
        });

        if (history.length > 10) {
            history = history.slice(0, 10);
        }

        saveHistory();
        renderHistory();
    }

    function saveHistory() {
        localStorage.setItem('passgen_history', JSON.stringify(history));
    }

    function renderHistory() {
        historyList.innerHTML = '';

        if (history.length === 0) {
            const emptyItem = document.createElement('li');
            emptyItem.className = 'history-empty';
            emptyItem.textContent = 'No saved passwords yet. Generate one to start the local history.';
            historyList.appendChild(emptyItem);
            return;
        }

        history.forEach((item) => {
            const li = document.createElement('li');
            li.className = 'history-item';
            const passwordSpan = document.createElement('span');
            passwordSpan.className = 'history-pass';
            passwordSpan.textContent = item.password;

            const timeSpan = document.createElement('span');
            timeSpan.className = 'history-time';
            timeSpan.textContent = item.timestamp;

            li.appendChild(passwordSpan);
            li.appendChild(timeSpan);

            li.addEventListener('click', () => {
                passwordOutput.value = item.password;
                calculateStrength(item.password);
                copyPassword();
            });

            historyList.appendChild(li);
        });
    }

    function copyPassword() {
        const password = passwordOutput.value;

        if (!password) {
            return;
        }

        navigator.clipboard.writeText(password).then(() => {
            setCopyState('copied');
        }).catch(() => {
            setCopyState('failed');
        });
    }

    function setCopyState(state) {
        if (copyResetTimer) {
            window.clearTimeout(copyResetTimer);
        }

        copyBtn.dataset.copyState = state;
        copyBtn.setAttribute('aria-label', COPY_LABELS[state]);
        copyBtn.setAttribute('title', COPY_LABELS[state]);

        if (state !== 'idle') {
            copyResetTimer = window.setTimeout(() => {
                copyBtn.dataset.copyState = 'idle';
                copyBtn.setAttribute('aria-label', COPY_LABELS.idle);
                copyBtn.setAttribute('title', COPY_LABELS.idle);
                copyResetTimer = null;
            }, 1200);
        }
    }

    function exportHistoryCSV() {
        if (history.length === 0) {
            return;
        }

        let csvContent = 'data:text/csv;charset=utf-8,Password,Timestamp\n';

        history.forEach((item) => {
            csvContent += `"${item.password}","${item.timestamp}"\n`;
        });

        downloadData(csvContent, 'password_history.csv');
    }

    function exportHistoryTXT() {
        if (history.length === 0) {
            return;
        }

        let txtContent = 'data:text/plain;charset=utf-8,Password History\n\n';

        history.forEach((item) => {
            txtContent += `[${item.timestamp}] ${item.password}\n`;
        });

        downloadData(txtContent, 'password_history.txt');
    }

    function downloadData(content, fileName) {
        const encodedUri = encodeURI(content);
        const link = document.createElement('a');

        link.setAttribute('href', encodedUri);
        link.setAttribute('download', fileName);

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    function formatNumber(value) {
        if (typeof value === 'bigint') {
            return INTEGER_FORMATTER.format(value);
        }

        if (typeof value === 'string' && /^-?\d+$/.test(value)) {
            return INTEGER_FORMATTER.format(BigInt(value));
        }

        return INTEGER_FORMATTER.format(value || 0);
    }

    function formatSeconds(milliseconds) {
        return `${(milliseconds / 1000).toFixed(3)} s`;
    }

    function importGeneratedPassword() {
        const generatedPassword = passwordOutput.value;

        if (!generatedPassword) {
            attackStatus.textContent = 'Generate a password first, then import it into the simulator.';
            return;
        }

        attackPasswordInput.value = generatedPassword;
        attackStatus.textContent = `Imported the current generated password (${generatedPassword.length} chars).`;
    }

    function syncAttackMetrics() {
        attackCurrentGuess.textContent = attackState.guess || '-';
        attackAttemptCount.textContent = formatNumber(attackState.attempts);
        attackElapsedTime.textContent = formatSeconds(attackState.elapsedMs);
        const rate = getAttackRateSnapshot(attackState.attempts, attackState.elapsedMs);
        attackRate.textContent = `${formatRate(rate.perMs)} / ms`;
        attackRateNote.textContent = `${formatRate(rate.perSecond)} / second`;
    }

    function getAttackRateSnapshot(attempts, elapsedMs) {
        if (!elapsedMs || elapsedMs <= 0) {
            return { perMs: 0, perSecond: 0 };
        }

        const attemptsNumber = Number(attempts);

        if (!Number.isFinite(attemptsNumber)) {
            return { perMs: 0, perSecond: 0 };
        }

        const perMs = attemptsNumber / elapsedMs;

        return {
            perMs,
            perSecond: perMs * 1000
        };
    }

    function formatRate(value) {
        if (!Number.isFinite(value) || value <= 0) {
            return '0.00';
        }

        if (value >= 1000) {
            return INTEGER_FORMATTER.format(Math.round(value));
        }

        return RATE_FORMATTER.format(value);
    }

    function setAttackRunningUi(running) {
        attackStartBtn.disabled = running;
        attackStopBtn.disabled = !running;
        attackPasswordInput.disabled = running;
        useGeneratedBtn.disabled = running;
    }

    function resetAttackLog() {
        attackLogOutput.innerHTML = '<p class="attack-log-placeholder">No attempts yet.</p>';
    }

    function appendAttackLog(message) {
        const placeholder = attackLogOutput.querySelector('.attack-log-placeholder');

        if (placeholder) {
            placeholder.remove();
        }

        const entry = document.createElement('p');
        entry.className = 'attack-log-entry';
        entry.textContent = message;
        attackLogOutput.prepend(entry);

        while (attackLogOutput.children.length > ATTACK_MAX_LOG_ENTRIES) {
            attackLogOutput.removeChild(attackLogOutput.lastElementChild);
        }
    }

    function appendAttackLogs(logs) {
        logs.forEach((entry) => {
            appendAttackLog(`Attempt ${formatNumber(entry.attempts)}: ${entry.currentGuess}`);
        });
    }

    function createAttackWorker() {
        try {
            return new Worker(new URL('js/attack-worker.js', window.location.href));
        } catch (error) {
            attackStatus.textContent = 'This browser could not start the attack worker.';
            return null;
        }
    }

    function cleanupAttackWorker() {
        if (!attackState.worker) {
            return;
        }

        attackState.worker.terminate();
        attackState.worker = null;
    }

    function applyAttackPayload(payload) {
        attackState.attempts = BigInt(payload.attempts);
        attackState.guess = payload.currentGuess || '';
        attackState.elapsedMs = payload.elapsedMs || 0;
        syncAttackMetrics();

        if (Array.isArray(payload.logs) && payload.logs.length > 0) {
            appendAttackLogs(payload.logs);
        }
    }

    function finalizeAttackSimulation(message) {
        cleanupAttackWorker();
        attackState.running = false;
        attackState.stopMessage = '';
        setAttackRunningUi(false);
        syncAttackMetrics();

        if (message) {
            attackStatus.textContent = message;
        }
    }

    function handleAttackWorkerMessage(event) {
        const { type, payload } = event.data || {};

        if (!type) {
            return;
        }

        if (payload) {
            applyAttackPayload(payload);
        }

        if (type === 'progress') {
            attackStatus.textContent = `Worker enumerating fixed-order candidates for a ${attackState.targetPassword.length}-character password.`;
            return;
        }

        if (type === 'complete') {
            appendAttackLog(`Password matched: ${payload.currentGuess}`);
            appendAttackLog(`Total attempts: ${formatNumber(payload.attempts)}`);
            appendAttackLog(`Time taken: ${formatSeconds(payload.elapsedMs)}`);
            finalizeAttackSimulation('Password matched. The deterministic brute-force simulation finished.');
            return;
        }

        if (type === 'stopped') {
            finalizeAttackSimulation(attackState.stopMessage || 'Simulation stopped before the target position was reached.');
            return;
        }

        if (type === 'error') {
            appendAttackLog(`Worker error: ${payload.message}`);
            finalizeAttackSimulation(payload.message || 'The attack worker stopped unexpectedly.');
        }
    }

    function resetAttackState() {
        cleanupAttackWorker();

        attackState.running = false;
        attackState.attempts = 0n;
        attackState.guess = '';
        attackState.elapsedMs = 0;
        attackState.targetPassword = '';
        attackState.stopMessage = '';
        syncAttackMetrics();
        setAttackRunningUi(false);
    }

    function stopAttackSimulation(message) {
        if (!attackState.running) {
            if (message) {
                attackStatus.textContent = message;
            }

            return;
        }

        attackState.stopMessage = message;
        attackStatus.textContent = 'Stopping simulation...';
        attackStopBtn.disabled = true;

        if (attackState.worker) {
            attackState.worker.postMessage({ type: 'stop' });
            return;
        }

        finalizeAttackSimulation(message);
    }

    function startAttackSimulation() {
        const password = attackPasswordInput.value;

        if (!password) {
            attackStatus.textContent = 'Enter a password before starting the simulation.';
            attackPasswordInput.focus();
            return;
        }

        const unsupportedChars = Array.from(new Set(password.split('').filter((char) => !ATTACK_KEY_SET.has(char))));

        if (unsupportedChars.length > 0) {
            attackStatus.textContent = `Unsupported characters: ${unsupportedChars.join(' ')}. Use letters, numbers, or generator symbols only.`;
            attackPasswordInput.focus();
            return;
        }

        const worker = createAttackWorker();

        if (!worker) {
            return;
        }

        resetAttackState();
        resetAttackLog();

        attackState.running = true;
        attackState.worker = worker;
        attackState.targetPassword = password;

        worker.addEventListener('message', handleAttackWorkerMessage);
        worker.addEventListener('error', () => {
            finalizeAttackSimulation('The attack worker failed to start.');
        });

        setAttackRunningUi(true);
        syncAttackMetrics();
        attackStatus.textContent = `Simulation started. Worker enumerating fixed-order candidates for a ${password.length}-character password.`;
        appendAttackLog(`Target accepted with ${password.length} character${password.length === 1 ? '' : 's'}.`);

        worker.postMessage({
            type: 'start',
            payload: {
                charset: ATTACK_KEYS,
                targetPassword: password,
                logInterval: ATTACK_LOG_INTERVAL.toString(),
                uiUpdateMs: ATTACK_UI_UPDATE_INTERVAL_MS
            }
        });
    }
});
