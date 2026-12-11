# Urbify: instructions for Claude

## Online is the lab site's (since 2026-12-12)

The app is shown at the lab's address, https://urban.korea.ac.kr/urbify/ (the lab site's server passes it on from
GitHub Pages), and its sign-in, saved projects (five per app), assignments and submissions are the lab site's: the
server `/apps/api/` and the shared panel `/apps/client.js` are in the repository ohjooseok/lab-website (its CLAUDE.md,
"The lab's apps at the lab's address"), with the privacy policy `/apps/privacy/`. This app only calls them: see
src/js/ui.js (onlineLoad, onlineOpen, movedNote, taskLink). Do not bring back Firebase or another place to keep students' work, and do not change what is collected
from students without changing the lab site's server and privacy policy with it (ask the professor first).
