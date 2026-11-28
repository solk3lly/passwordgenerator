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
    const copyStatus = document.getElementById('copy-status');

    const strengthBar = document.getElementById('strength-bar');
    const strengthText = document.getElementById('strength-text');

    const summaryLength = document.getElementById('summary-length');
    const summaryMode = document.getElementById('summary-mode');
    const summaryCharset = document.getElementById('summary-charset');

    const themeBtns = document.querySelectorAll('.theme-btn');

    const historyList = document.getElementById('history-list');
    const historyStatus = document.getElementById('history-status');
    const clearHistoryBtn = document.getElementById('clear-history');
    const exportCsvBtn = document.getElementById('export-csv');
    const exportTxtBtn = document.getElementById('export-txt');

    const CHARS = {
        uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        lowercase: 'abcdefghijklmnopqrstuvwxyz',
        numbers: '0123456789',
        symbols: '!@#$%^&*()_+~`|}{[]:;?><,./-='
    };
    const CONSONANTS = 'bcdfghjklmnpqrstvwxyz';
    const VOWELS = 'aeiou';
    const COPY_MESSAGES = {
        idle: '',
        copied: 'Password copied.',
        failed: 'Automatic copy unavailable. The password is selected for manual copy.'
    };

    let history = [];
    const passwordHistory = createPasswordHistory(refreshHistory);
    let copyResetTimer = null;

    init();

    function init() {
        applyTheme(readTheme());
        syncModeAvailability();
        updateLength(lengthSlider.value);
        renderHistory();
        setupEventListeners();
        setupAttackSimulator(passwordOutput, CHARS);
        generatePassword();
    }

    function setupEventListeners() {
        lengthSlider.addEventListener('input', (event) => updateLength(event.target.value));
        lengthNumber.addEventListener('input', () => {
            if (lengthNumber.validity.valid && lengthNumber.value !== '') {
                syncLength(lengthNumber.valueAsNumber);
            }
        });
        lengthNumber.addEventListener('blur', () => updateLength(lengthNumber.valueAsNumber));

        themeBtns.forEach((btn) => {
            btn.addEventListener('click', () => selectTheme(btn.dataset.theme));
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

        clearHistoryBtn.addEventListener('click', () => updateHistory(() => []));
        window.addEventListener('focus', refreshHistory);

        exportCsvBtn.addEventListener('click', exportHistoryCSV);
        exportTxtBtn.addEventListener('click', exportHistoryTXT);
    }

    function readTheme() {
        try {
            return localStorage.getItem('passgen_theme') || 'pastel-blue';
        } catch {
            return 'pastel-blue';
        }
    }

    function updateLength(value) {
        const length = Number.isFinite(Number(value)) ? Math.trunc(value) : Number(lengthSlider.value);
        const boundedLength = Math.min(Number(lengthSlider.max), Math.max(Number(lengthSlider.min), length));
        lengthNumber.value = boundedLength;
        syncLength(boundedLength);
    }

    function syncLength(nextValue) {
        lengthSlider.value = nextValue;
        lengthValDisplay.textContent = nextValue;
        lengthReadout.textContent = `${nextValue} chars`;

        updateSummary();
    }

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);

        themeBtns.forEach((btn) => {
            const selected = btn.dataset.theme === theme;
            btn.classList.toggle('active', selected);
            btn.setAttribute('aria-pressed', String(selected));
        });
    }

    function selectTheme(theme) {
        applyTheme(theme);

        try {
            localStorage.setItem('passgen_theme', theme);
        } catch {
            // The selected theme still applies to this page.
        }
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
        const ambiguityNote = excludeAmbiguous.checked ? ', no ambiguous' : '';

        if (modeEasy.checked) {
            const useUppercase = includeUppercase.checked;
            const useLowercase = includeLowercase.checked;

            if (!useUppercase && !useLowercase) {
                return 'Select uppercase or lowercase';
            }

            let casing = 'lowercase';
            if (useUppercase) {
                casing = useLowercase ? 'mixed case' : 'uppercase';
            }

            return `Pronounceable ${casing}${ambiguityNote}`;
        }

        const parts = [];

        if (includeUppercase.checked) parts.push('uppercase');
        if (includeLowercase.checked) parts.push('lowercase');
        if (includeNumbers.checked) parts.push('numbers');
        if (includeSymbols.checked) parts.push('symbols');

        if (parts.length === 0) {
            return 'Select at least one character set';
        }

        return parts.join(', ') + ambiguityNote;
    }

    function generatePassword() {
        const length = Number(lengthSlider.value);
        const noAmbiguous = excludeAmbiguous.checked;
        const result = modeEasy.checked
            ? generateEasyPassword(length, noAmbiguous)
            : generateComplexPassword(length, noAmbiguous);

        passwordOutput.value = result?.password ?? '';
        showStrength(result);
        setCopyState('idle');

        if (!result) {
            passwordOutput.placeholder = 'Select options and generate again';
            return;
        }

        passwordOutput.placeholder = 'Generate a password';
        addToHistory(result);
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
            return null;
        }

        let password = '';
        const randomValues = new Uint32Array(length);
        window.crypto.getRandomValues(randomValues);

        for (let index = 0; index < length; index += 1) {
            password += chars[randomValues[index] % chars.length];
        }

        return { password, strengthBits: length * bitsPerDraw(chars.length) };
    }

    function generateEasyPassword(length, noAmbiguous) {
        const useUppercase = includeUppercase.checked;
        const useLowercase = includeLowercase.checked;

        if (!useUppercase && !useLowercase) {
            return null;
        }

        let consonants = CONSONANTS;
        let vowels = VOWELS;

        if (noAmbiguous) {
            consonants = consonants.replace(/[l]/g, '');
            vowels = vowels.replace(/[o]/g, '');
        }

        if (!consonants || !vowels) {
            return null;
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

        const consonantCount = Math.ceil(length / 2);
        const vowelCount = Math.floor(length / 2);
        const caseBits = useUppercase && useLowercase ? length : 0;
        const strengthBits = consonantCount * bitsPerDraw(consonants.length)
            + vowelCount * bitsPerDraw(vowels.length) + caseBits;

        return { password, strengthBits };
    }

    function bitsPerDraw(alphabetSize) {
        const outcomes = 2 ** 32;
        const mostLikelyCharacterCount = Math.ceil(outcomes / alphabetSize);
        return Math.log2(outcomes / mostLikelyCharacterCount);
    }

    function showStrength(result) {
        strengthBar.className = 'strength-bar-fill';
        strengthBar.style.width = '0%';

        const bits = result?.strengthBits;

        if (!Number.isFinite(bits)) {
            strengthText.textContent = result ? 'Unknown' : '-';
        } else if (bits < 40) {
            strengthText.textContent = 'Weak';
            strengthBar.classList.add('strength-weak');
            strengthBar.style.width = '25%';
        } else if (bits < 64) {
            strengthText.textContent = 'Medium';
            strengthBar.classList.add('strength-medium');
            strengthBar.style.width = '50%';
        } else if (bits < 96) {
            strengthText.textContent = 'Strong';
            strengthBar.classList.add('strength-strong');
            strengthBar.style.width = '75%';
        } else {
            strengthText.textContent = 'Very Strong';
            strengthBar.classList.add('strength-very-strong');
            strengthBar.style.width = '100%';
        }
    }

    function addToHistory(result) {
        const entry = {
            ...result,
            timestamp: new Date().toLocaleTimeString()
        };

        updateHistory((entries) => {
            if (entries[0]?.password === entry.password && entries[0].strengthBits === entry.strengthBits) {
                return entries;
            }
            return [entry, ...entries.slice(0, 9)];
        });
    }

    async function updateHistory(update) {
        try {
            displayHistory(await passwordHistory.update(update));
        } catch {
            historyStatus.textContent = 'Could not update saved history.';
        }
    }

    async function refreshHistory() {
        try {
            const records = await passwordHistory.read();
            displayHistory(records);
            return records.entries;
        } catch {
            historyStatus.textContent = 'Could not read saved history.';
            return [];
        }
    }

    function displayHistory({ entries, persistent }) {
        const message = persistent ? '' : 'Browser storage is unavailable. History lasts until this page is closed or reloaded.';
        if (historyStatus.textContent !== message) historyStatus.textContent = message;

        if (JSON.stringify(history) !== JSON.stringify(entries)) {
            history = entries;
            renderHistory();
        }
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

        history.forEach((item, index) => {
            const li = document.createElement('li');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'history-item';
            button.setAttribute('aria-label', `Reuse and copy password ${index + 1}, saved at ${item.timestamp}`);
            const passwordSpan = document.createElement('span');
            passwordSpan.className = 'history-pass';
            passwordSpan.textContent = item.password;

            const timeSpan = document.createElement('span');
            timeSpan.className = 'history-time';
            timeSpan.textContent = item.timestamp;

            button.append(passwordSpan, timeSpan);

            button.addEventListener('click', () => {
                passwordOutput.value = item.password;
                showStrength(item);
                copyPassword();
            });

            li.appendChild(button);
            historyList.appendChild(li);
        });
    }

    async function copyPassword() {
        const password = passwordOutput.value;

        if (!password) {
            return;
        }

        let copied = false;

        try {
            const clipboard = navigator.clipboard;
            if (clipboard?.writeText) {
                await clipboard.writeText(password);
                copied = true;
            }
        } catch {
            // A denied clipboard write uses the same fallback as a missing API.
        }

        if (passwordOutput.value !== password) return;

        if (!copied) {
            passwordOutput.focus();
            passwordOutput.select();
        }

        setCopyState(copied ? 'copied' : 'failed');
    }

    function setCopyState(state) {
        if (copyResetTimer) {
            window.clearTimeout(copyResetTimer);
            copyResetTimer = null;
        }

        copyBtn.dataset.copyState = state;
        copyStatus.textContent = COPY_MESSAGES[state];

        if (state === 'copied') {
            copyResetTimer = window.setTimeout(() => setCopyState('idle'), 1200);
        }
    }

    async function exportHistoryCSV() {
        const entries = await refreshHistory();
        if (entries.length === 0) return;

        const rows = entries.map(({ password, timestamp }) => [password, timestamp]
            .map((field) => `"${field.replace(/"/g, '""')}"`).join(','));
        const content = ['Password,Timestamp', ...rows, ''].join('\r\n');
        downloadData(content, 'text/csv;charset=utf-8', 'password_history.csv');
    }

    async function exportHistoryTXT() {
        const entries = await refreshHistory();
        if (entries.length === 0) return;

        const rows = entries.map(({ password, timestamp }) => `[${timestamp}] ${password}`);
        const content = ['Password History', '', ...rows, ''].join('\n');
        downloadData(content, 'text/plain;charset=utf-8', 'password_history.txt');
    }

    function downloadData(content, type, fileName) {
        const url = URL.createObjectURL(new Blob([content], { type }));
        const link = document.createElement('a');

        link.href = url;
        link.download = fileName;

        document.body.appendChild(link);
        try {
            link.click();
        } finally {
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
    }
});
