# Password Generator

This is a browser-based password generator with a built-in attack simulator. The generator helps you make strong passwords quickly, and the simulator lets you see how a fixed-order brute-force search behaves against a password of the same length.

Everything runs on the client side. Your generated passwords, history, theme choice, and simulator inputs stay in your browser.

## What changed

The site is no longer just a simple password box.

It now includes:

- A polished password generator with adjustable length, character-set toggles, ambiguous-character filtering, and an easy-to-say mode.
- A live strength meter and summary cards so you can see what kind of password you are creating.
- Local password history with CSV and TXT export.
- A theme accent switcher for quick visual changes without changing the overall layout.
- A built-in attack simulator that can test a typed password or import the password you just generated.
- A deterministic brute-force worker that keeps the page responsive while showing attempts, elapsed time, current guess, speed, and sampled log entries.

## Generator features

The generator section is made for quick daily use:

- Set the password length from 4 to 64 characters.
- Turn uppercase, lowercase, numbers, and symbols on or off.
- Remove ambiguous characters like `O`, `0`, `l`, and `1`.
- Switch to `Easy to say` mode for pronounceable passwords.
- Copy the generated password with one button.
- Revisit recent passwords from local history.
- Export history as CSV or TXT.

## Attack simulator features

The attack simulator is an educational tool. It does not connect to any external service and it does not attack anything outside the page.

It can:

- Take a manual password input.
- Pull in the current generated password with `Use generated password`.
- Run the search inside a Web Worker so the UI stays responsive.
- Show the current guess, total attempts, elapsed time, and live speed.
- Sample the attempt log every 2,000,000 attempts instead of flooding the page.
- Keep only the latest log samples so long runs do not bloat the DOM.

The simulator uses deterministic brute-force enumeration for the exact password length. That means it walks through candidates in a fixed order instead of making random guesses.

## How to use it

### Generate a password

1. Open the page.
2. Adjust the length and character mix.
3. Pick `All chars` or `Easy to say`.
4. Click `Generate Password`.
5. Copy it or save it in local history.

### Test the simulator

1. Type a password into the simulator, or click `Use generated password`.
2. Click `Start simulation`.
3. Watch the attempts, elapsed time, current guess, and speed cards update.
4. Stop the run any time with `Stop`.

## Running it offline

You can use the site offline on your own computer. The safest way is to run it from a small local server instead of opening `index.html` directly, because the attack simulator uses a Web Worker and some browsers restrict that on `file://` pages.

### Option 1: Python

If Python is installed:

```bash
python -m http.server 4174
```

Then open:

```text
http://127.0.0.1:4174
```

### Option 2: VS Code Live Server

If you use VS Code, you can open the folder and run it with a simple local server extension such as Live Server.

### Option 3: Any static file server

Any lightweight local static server works. The site does not need a database or a backend just to run.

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
|   `-- script.js
|-- index.html
`-- LICENSE
```

## Notes

- Password history is stored locally in your browser.
- Theme choice is stored locally in your browser.
- The attack simulator is for demonstration and learning, not practical password cracking.
