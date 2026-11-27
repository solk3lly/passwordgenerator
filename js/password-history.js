function createPasswordHistory(onChange) {
    const storeName = 'history';
    const recordKey = 'recent';
    const legacyKey = 'passgen_history';
    const database = openDatabase().catch(() => null);
    const channel = openChannel();
    let sessionEntries = [];

    function openChannel() {
        try {
            const connection = new BroadcastChannel('passgen_history_changed');
            connection.addEventListener('message', onChange);
            return connection;
        } catch {
            return null;
        }
    }

    function openDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('password-generator', 1);

            request.onupgradeneeded = () => {
                request.result.createObjectStore(storeName);
            };
            request.onsuccess = () => {
                const db = request.result;
                db.onversionchange = () => db.close();
                resolve(db);
            };
            request.onerror = () => reject(request.error);
        });
    }

    function readLegacyHistory() {
        let stored;

        try {
            stored = JSON.parse(localStorage.getItem(legacyKey));
        } catch {
            return [];
        }

        if (!Array.isArray(stored)) return [];

        return stored.filter((entry) => typeof entry?.password === 'string'
            && typeof entry.timestamp === 'string').slice(0, 10);
    }

    function removeLegacyHistory() {
        try {
            localStorage.removeItem(legacyKey);
        } catch {
            // IndexedDB is authoritative after its first committed write.
        }
    }

    function transact(db, update) {
        return new Promise((resolve, reject) => {
            const transaction = update
                ? db.transaction(storeName, 'readwrite', { durability: 'strict' })
                : db.transaction(storeName);
            const store = transaction.objectStore(storeName);
            const request = store.get(recordKey);
            let entries;

            request.onsuccess = () => {
                entries = request.result ?? readLegacyHistory();

                if (update) {
                    entries = update(entries);
                    store.put(entries, recordKey);
                }
            };
            transaction.oncomplete = () => resolve(entries);
            transaction.onabort = () => reject(transaction.error);
        });
    }

    async function access(update) {
        const db = await database;

        if (!db) {
            if (update) sessionEntries = update(sessionEntries);
            return { entries: sessionEntries, persistent: false };
        }

        const entries = await transact(db, update);

        if (update) {
            removeLegacyHistory();
            channel?.postMessage('changed');
        }

        return { entries, persistent: true };
    }

    return { read: () => access(), update: access };
}
