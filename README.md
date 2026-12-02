# DSA Helper

AI-assisted DSA interview prep that runs free in **your own Google account**.

## 🎬 [Watch the 3-minute walkthrough demo](https://drive.google.com/file/d/1G42K8pL_zdR2jCon2qhluILsM0dBqf3N/view?usp=sharing)

New here? See the whole platform in action before you set it up: planner, revision, AI coach, mock interviews and Library Recall.

## 🚀 [Set up DSA Helper → jeetsavsani1173.github.io/DSA-helper](https://jeetsavsani1173.github.io/DSA-helper/)

A step-by-step setup page: personalise your settings, copy the two files, deploy. About 10 minutes.

## 📚 [Library Recall → C++ STL · Java · Python](https://jeetsavsani1173.github.io/DSA-helper/library-recall.html)

Revise every built-in data structure and algorithm before an interview. It covers methods, time & space complexity, verified code snippets and common gotchas.

---

## What DSA Helper does

- **Problem lists:** NeetCode 75 / 150 / 250, with progress shared across the three lists.
- **Smart planner:**
  - a balanced Easy / Medium / Hard mix each day;
  - can plan the whole list;
  - drag & drop week board.
- **2-minute recall cards** next to your own saved code.
- **Spaced revision**, plus a retry queue for problems you couldn't solve.
- **AI coach:**
  - hints, code review and mock interviews;
  - works with any free AI chat (copy & paste) or your own OpenAI key.

Your data stays in your own Google Sheet.

## Files

| Path | Purpose |
|---|---|
| `index.html` | Setup page (GitHub Pages home) |
| `library-recall.html` | Library Recall revision page |
| `src/Code.gs`, `src/Index.html` | The app — paste these into Apps Script |
| `dsa-problems.csv` | Problem list used by the one-click import |
| `tests/` | Offline tests (not deployed) |

## Updating your copy

1. Paste **both** new files from `src/` into the Apps Script editor.
2. **Deploy → Manage deployments → ✏️ Edit → New version → Deploy.**

## Development

```bash
node tests/run.js            # run the tests
python3 -m http.server 8800  # preview at http://localhost:8800/
```

Not affiliated with NeetCode or LeetCode. Built by Jeet Savsani ❤️
