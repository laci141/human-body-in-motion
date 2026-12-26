# Human Body in Motion: project memory

- Chat in short Hungarian. Labels on the page are Hungarian; code, comments, commits and `CHANGELOG.md` are English.
- Every commit adds a line to `CHANGELOG.md` under today's date and ends with "🤖 Generated with Claude Code" only: no session link, no trailer.
- `git add` by file name. `.claude/` and `PROMPT.md` stay out of commits.
- No build step: `public/` is the source and what Cloudflare serves. Run `npm test` after every change.
- A pose is a pure function of the clock (`pose(body, t)` in `motions.js`); only camera, fades and panels keep state.
- `body.js` (labels, numbers) and `shaders.js` (`deform`) move a vertex by the same steps: change both together.
- `model.bin` and `model.json` are written together by `tools/export_web.py`; the layout is read in `model.js`.
- Check every sentence on the page against the numbers of the model (`tests/body.test.mjs` does it for the main ones).
- The model is CC BY-SA 4.0 (`LICENSE-MODEL.md`): the credits behind the "Forrás" button must stay.
- Keep the glass panels on phone and desktop.
- After changes look at pictures of several movements at 1440, 390 and 844 x 390: add `?fixed` to the address and call `app.still(t)` in the console for one exact moment, `&lite` for the phone mesh.
