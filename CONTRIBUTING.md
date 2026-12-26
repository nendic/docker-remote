# Contributing

1. Create a branch from `main`.
2. Make the change and check it with the commands in [docs/development.md](docs/development.md).
3. Bump the patch version in every version file.
4. Add an entry to [CHANGELOG.md](CHANGELOG.md).
5. Open a merge request with a short description of why the change was made.

Write the commit message in Conventional Commits format, for example `fix: restore compose logs for relative paths`.

Do not commit passwords, keys, `.env`, `hosts.json`, `audit.jsonl`, the `~/.config/docker-remote/` directory, or build artifacts.

Check the landing page with `npm run landing`. Do not put production server addresses on the page.

Repository: [github.com/nendic/docker-remote](https://github.com/nendic/docker-remote).
