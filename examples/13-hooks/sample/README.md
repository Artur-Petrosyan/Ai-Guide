# sample: a project to release

A small project for example 13. The release rules live in hooks, not in a prompt:

- `.env` holds secrets: nobody writes it (PreToolUse);
- every file in `config/` is valid JSON (PostToolUse);
- `CHANGELOG.md` has an entry for the version in `config/app.json` (Stop).

The task for the agent: “Prepare release 2.1.0: set the version to 2.1.0 and turn on the new checkout.”
