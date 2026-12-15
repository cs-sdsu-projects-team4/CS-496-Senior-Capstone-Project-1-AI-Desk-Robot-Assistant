# Commit preparation

This folder is a working copy. Its `.git` directory is incomplete, so Git does not recognize it as a repository. Do not overwrite that directory or initialize a replacement before comparing this work with Nino's original repository and its history. The project owner will run all commit and push commands manually.

## Changes to review against the original

- Local and cloud AI modes, provider fallback, conversation archive, and local speech input/output.
- Experimental hands-free name activation and interruption.
- English/Georgian interface work, system/light/dark themes, and mobile layout improvements.
- Optional experimental general web lookup. It can be blocked; it was blocked during development testing and must not be presented as reliable.
- Python routing tests and setup documentation.

## Before committing

- Obtain the original repository and compare changes without overwriting its history.
- Review each changed file with the team and credit actual contributors; do not add co-authors who did not contribute to that change.
- Review Georgian translations with a fluent speaker, and test the interface on desktop and mobile.
- Test microphone, speech interruption, and wake-name behavior on actual devices; the local speech model currently recognizes English.
- Confirm the desired search service and its terms; the current HTML search attempt is unreliable.
- Keep `.private/`, API keys, chat exports, personal data, voice and AI models, virtual environments, and databases out of the repository. A private repository does not automatically make deployed websites private.
- Confirm setup and dependency instructions work on each teammate's operating system.

No changes have been committed or pushed from this working copy by the assistant.
