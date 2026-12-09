# Release note format

For each stable `vX.Y.Z` release, create `RELEASE_NOTES_vX.Y.Z.md` using the
same sections as `RELEASE_NOTES_v1.2.0.md`:

1. `## IslamicLib vX.Y.Z — Official Production Release (Web, Windows Desktop & Android)`
2. Introduction and separator.
3. `### Downloads & Installers` — platform, filename/link, architecture and requirements table.
4. `### Availability & Verification` — known limitations and update/signing guidance.
5. `### What's New in vX.Y.Z` — grouped by Android, Windows, Web, and build tooling as applicable.
6. `### Built By` — publisher credit.

Do not claim untested behavior or include a complete commit-level change list.
Both release paths run `node scripts/check-release-notes.cjs X.Y.Z`; the check
requires the sections in order but cannot verify the accuracy of their content.
