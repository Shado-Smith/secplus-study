# Security+ Coach

A daily study coach for CompTIA Security+ **SY0-701**. You press one button and it picks what you study.

- **Today button:** a 60-second lesson for each new topic, then review of old mistakes, then new questions.
- **Spaced repetition:** a missed question comes back after 1 day, then 3, 7, 14, 30 and 60 days.
- **Weekly fresh check:** 10 questions you have never seen. Only these make your **practice score**, weighted like the real exam (12 / 22 / 18 / 28 / 20).
- **Streak:** a 3-question "Just 2 minutes" check-in keeps your streak. One missed day per week is covered by a freeze.
- **Pace bar:** 150 hours from 7 Dec 2026 to the exam on 30 Apr 2027 (about 7.3 h a week). You can log Google cert, video and lab time.
- **Sync:** your Mac and your Windows PC share progress through the private `secplus-progress` repo.
- **Lessons:** each topic has a 60-second lesson, plus **Read more** (deeper points and exam tips). Open any lesson again from **Progress** (click the topic name).
- **Extra: new in SY0-801:** 9 extra topics from the new exam (launched 17 Nov 2026), such as AI threats and agentic automation. They come after the 28 SY0-701 topics, have practice questions only, and never count in the practice score.
- Works offline, and installs as an app. **Cost: $0.** No paid services, no build step, no external scripts.

## Use it

1. Open the GitHub Pages link: `https://shado-smith.github.io/secplus-study/`
2. Install it. In Chrome or Edge, click the install icon at the right end of the address bar. After this it opens from the Dock (Mac) or the Start menu (Windows).
3. On each computer, go to **Settings > Sync between your computers** and follow the 5 steps there. You need one fine-grained token with access to `secplus-progress` only, and only **Contents: Read and write**.

## Privacy and security

- The token is never in this code. You paste it on your own computer, and it stays in that browser's storage. **Settings > Remove token** deletes it.
- The page's Content-Security-Policy lets it connect only to itself and `api.github.com`. It loads no third-party scripts, fonts or CDNs.
- Each computer writes only its own file, `devices/<id>.json`, in the progress repo. Each computer reads all the files and merges them by event id, so a sync can never delete study history.
- **Settings > Backup** saves and loads a JSON file. This always works, even without sync.

## Questions

Question files are in `data/questions/bank-*.json`:

- `bank-1` to `bank-8`: all 28 SY0-701 objectives. Each has 8 vault questions (for the weekly fresh check) and 12 practice questions, and one lesson card with `deep` and `tips` ("Read more"). Total: 560 questions (336 practice + 224 vault).
- `bank-9` to `bank-11`: 9 extra topics new in SY0-801 (`1.5`, `2.6`, `2.7`, `2.8`, `3.5`, `4.10`, `4.11`, `4.12`, `5.7`). Practice questions only. 16 per topic, 144 in total.
- The extra topic ids are listed in `extra.ids` in `js/config.js`. The study order follows the Google certificate: Domain 2 and 4 first, then 1, 3 and 5. The format and quality rules are in `tools/QUESTION_SPEC.md`. Each question has a trusted source link.

To add a batch:
1. Add `data/questions/bank-N.json`.
2. Add it to `banks` in `js/config.js` and to `SHELL` in `sw.js`.
3. Change `VERSION` in `sw.js`.
4. Run the tests.

Found a wrong question? Use **Report this question** in the app. **Settings > Copy all reports** copies them for a fix.

## Files

| Path | What it is |
|---|---|
| `index.html`, `css/app.css` | Page shell and style |
| `js/config.js` | Exam date, domain weights, objective names, study order, Google cert courses |
| `js/core.js` | Event log, spaced repetition, streak, pace, score, session builder (no DOM code) |
| `js/sync.js` | GitHub sync (per-device files, merge by id, retry on 409) |
| `js/app.js` | Screens: Today, session, Progress, Settings |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline support and install |
| `tools/` | Question spec, validator and tests |

## Tests

```
node tools/test-core.mjs      # spaced repetition, streak, levels, score, pace, sessions, merge
node tools/test-sync.mjs      # sync against a fake GitHub API (conflicts, bad token, offline)
python3 -I tools/validate.py data/questions/*.json
```

To try it locally: `python3 -m http.server 8000`, then open http://localhost:8000.
