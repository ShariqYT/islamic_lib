# Git commit rules

These rules are set by the repository owner and apply to **every** commit,
whoever (or whatever) creates it — human or AI agent:

- Do **not** add any `Co-authored-by` trailers to commit messages.
- Do **not** add `arena-agent` or any AI agent as a co-author.
- Keep the repository owner as the **sole commit author**.
- Use the owner's configured Git identity for commits:
  `Mohammad Shariq <shariqmohd737@gmail.com>` — the verified address of the
  `ShariqYT` GitHub account, and the same value as
  `git config user.name` / `git config user.email` in this repository.
  Commits must be authored **and** committed with it, with no second identity
  (no tool defaults, no other accounts) taking part.
- Keep commit messages clean and conventional
  (e.g. `feat: …`, `fix: …`, `docs: …`, `chore: …`).
- Never modify the Git author identity or commit email without the owner's
  permission.

Older commits in this repository were authored through the GitHub web editor,
which uses the `111305981+ShariqYT@users.noreply.github.com` no-reply alias.
That is the same person, so those commits stay as they are; new work — including
any amend, rebase or cherry-pick — uses the identity above.

A correct commit therefore looks like:

```text
feat(mobile): add Capacitor Android shell with offline playback

<optional body explaining what changed and why>
```

…authored solely by the owner, with no `Co-authored-by` trailer.
