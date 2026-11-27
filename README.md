# Password Generator

This project is a browser-based password generator with a built-in attack simulator. The new version feels more like a small password lab than a single-button utility: you can generate passwords, review their strength, keep a short local history, switch accents, and run a deterministic brute-force demo from the same page.

Generation and simulation run in the browser. The page uses local assets and installed fonts. Password data stays in the browser unless you copy or export it.

## What changed on the site

The older version was much simpler. This one adds a full control panel and a second feature area so the site is useful both as a generator and as a learning tool.

Here is what is different now:

- A redesigned generator layout with a proper settings panel instead of a basic input flow.
- Length controls from 4 to 64 characters.
- Toggle switches for uppercase, lowercase, numbers, and symbols.
- An `Exclude Ambiguous` option that removes confusing characters such as `O`, `0`, `l`, and `1`.
- An `Easy to say` mode for pronounceable passwords.
- A live strength meter and quick summary cards for length, mode, and character set.
- Local password history with one-click reuse.
- CSV and TXT export for that local history.
- Accent theme buttons for quick visual changes.
- A built-in attack simulator that can use a typed password or pull in the password you just generated.
- A Web Worker that advances the simulation in batches to keep the page responsive.

## Main features

### Password generator

The generator is built for quick everyday use:

- Pick a password length with the slider or number field.
- Turn character groups on or off depending on what you need.
- Filter out ambiguous characters if readability matters.
- Switch between `All chars` and `Easy to say`.
- Copy the latest password with one button.
- Reopen recent passwords from the local history list.

The strength meter estimates randomness from the selected alphabets and generation mode. Ratings are Weak below 40 bits, Medium from 40 bits, Strong from 64 bits, and Very Strong from 96 bits. Older history entries without generation information show Unknown. Tabs on the same site share recent history. If history storage is unavailable when the page opens, new history lasts until that page closes or reloads.

### Attack simulator

The simulator is there for demonstration and learning. It does not target anything outside the page.

It can:

- Accept a manual password input.
- Import the currently generated password with `Use generated password`.
- Calculate the target's position in the fixed order for candidates of the same length, then advance the position counter in batches.
- Show the current candidate, simulated position, elapsed time, and simulated positions advanced per second. The rate describes the simulation.
- Log a sample every 2,000,000 simulated positions.
- Stop the run at any time.

## How to use it

### Generate a password

1. Open the page.
2. Set the length you want.
3. Choose the character mix.
4. Decide whether you want `All chars` or `Easy to say`.
5. Click `Generate Password`.
6. Copy the result or leave it in local history for later.

### Run the simulator

1. Type a password into the simulator field, or click `Use generated password`.
2. Click `Start simulation`.
3. Watch the live metrics and sampled log entries update.
4. Click `Stop` whenever you want to end the run.

## Using it offline

You can run the site offline on your own computer, but do not open `index.html` straight from `file://` if you want the simulator to work reliably. The attack simulator uses a Web Worker, and many browsers place extra limits on workers when a page is opened directly from the filesystem.

The easy fix is to serve the folder locally:

### Option 1: Python

If Python 3 is installed, run this in the project folder:

```bash
python3 -m http.server --bind 127.0.0.1 4174
```

Then open [http://127.0.0.1:4174](http://127.0.0.1:4174).

### Option 2: VS Code Live Server

If you use VS Code, bind your static server extension to loopback before starting it.

### Option 3: Any other static server

Serve the page on loopback for local use. If you serve it to other machines, use HTTPS and a document root containing only `index.html`, `css/`, `icon/`, and `js/`.

One-click copy requires Clipboard API access, typically on HTTPS or loopback. If automatic copy is unavailable, the button selects the password for manual copying.

## Project structure

```text
.
|-- css/
|   `-- style.css
|-- icon/
|   |-- copy-password.svg
|   `-- one.svg
|-- js/
|   |-- attack-worker.js
|   |-- password-history.js
|   `-- script.js
|-- index.html
`-- LICENSE
```

## Notes

- Password history is stored locally in the browser.
- Theme preference is stored locally in the browser.
- The simulator is meant to explain search behavior, not to act as a real-world cracking tool.
