# Docker Remote

Desktop app for Ubuntu and Windows. It manages Docker containers on remote servers over SSH and does not install an agent on the server.

Repository: [github.com/nendic/docker-remote](https://github.com/nendic/docker-remote)

Current version: **0.1.23**.

## Landing page

The product page lives in [`landing/`](landing/). It has Russian and English versions, a privacy page, and SEO files.

Local preview:

```bash
npm run landing
```

Open `http://127.0.0.1:4173/`. English version: `http://127.0.0.1:4173/en/`.

Public page: [nendic.github.io/docker-remote/landing](https://nendic.github.io/docker-remote/landing/).

On GitHub you can open the page sources, for example [`landing/index.html`](landing/index.html). A separate public site address has not been published yet. The landing page detects the visitor’s system and offers a package from the latest GitHub release. Details are in [docs/landing.md](docs/landing.md).

## Features

- Multiple servers: SSH key or password, groups, ProxyJump, copying a connection, and import from `~/.ssh/config`
- Container list, filters, search, pause, healthcheck, and bulk actions
- Auto-refresh every 5 seconds and a notification when a container stops
- CPU, memory, network, and disk load; used space on the server is shown separately, along with Docker usage for images, containers, volumes, and cache
- Statistics history for the current session, charts for 5 minutes, 15 minutes, and 1 hour, and a Load section
- Logs with ANSI styling, live stream, search, and save to file
- Commands inside a container, a container terminal, and an SSH terminal on the server
- Images, volumes, networks, and Compose
- Server summary, action journal, and export or import of the server list without passwords
- Saving a password for a chosen period and running Docker through sudo
- Light and dark theme, Russian and English language

Details:

- [User guide](docs/usage.md)
- [Build and development](docs/development.md)
- [Architecture](docs/architecture.md)
- [Security](docs/security.md)
- [Landing page and SEO](docs/landing.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## Requirements

On the computer that runs the app:

- Ubuntu 24.04 or newer, or Windows 10/11
- the system OpenSSH client (`ssh`)
- to run a ready-made deb package: `openssh-client`, `libwebkit2gtk-4.1-0`, `libgtk-3-0`

On the remote server:

- Docker
- SSH access
- the SSH user can run `docker` or `sudo docker` without a password

Add the local user to the `docker` group only if Docker is installed on the same computer where the app runs. For remote servers, the SSH user’s permissions on that server are what matter.

## Quick start

```bash
git clone https://github.com/nendic/docker-remote.git
cd docker-remote
bash scripts/setup-linux-deps.sh
npm install
npm run tauri:dev
```

If the WebKitGTK development packages are already installed on the system:

```bash
npm install
npm run tauri dev
```

The Docker Remote window opens. The browser tab `http://localhost:1420` without the Tauri shell does not connect to servers.

## Download

The landing page reads the browser’s system: it offers the Ubuntu package for Linux and the installer for Windows. You can choose another system on the page.

After a release is published from a `v*` tag, files are available at persistent latest-release links:

- Ubuntu: [docker-remote-linux-amd64.deb](https://github.com/nendic/docker-remote/releases/latest/download/docker-remote-linux-amd64.deb)
- Windows: [docker-remote-windows-x64.exe](https://github.com/nendic/docker-remote/releases/latest/download/docker-remote-windows-x64.exe)

Latest release page: [github.com/nendic/docker-remote/releases/latest](https://github.com/nendic/docker-remote/releases/latest)

Until a release exists, the landing page does not present a missing file as a ready package and points to the releases page and to [Actions](https://github.com/nendic/docker-remote/actions).

## Build

deb package for Ubuntu:

```bash
npm run tauri:build
```

The package appears in `src-tauri/target/release/bundle/deb/`. After the build, the Cargo cache is removed automatically and the finished package remains.

You can build the Windows installer on Ubuntu after preparing the cross environment:

```bash
bash scripts/setup-windows-cross.sh
npm run tauri:build:windows
```

GitHub Actions builds the project after a push to `main`, on a pull request, and on a manual run. Open the [Actions tab](https://github.com/nendic/docker-remote/actions), choose the run you need, and download the artifacts:

- `docker-remote-linux-deb` — deb package for Ubuntu
- `docker-remote-windows-nsis` — Windows installer

Artifacts stay available for as long as GitHub keeps that run.

A release is published separately: create a tag such as `v0.1.23` and push it to the repository. The release workflow builds the packages and attaches files with the persistent names `docker-remote-linux-amd64.deb` and `docker-remote-windows-x64.exe`. Agree on distribution terms before you share a build.

## Getting started

1. Click **Add** and enter the server address, user, and sign-in method.
2. Select the server in the list on the left.
3. Open a container to see the overview, logs, load charts, or to send a command.

The server list, journal, and saved passwords are stored in `~/.config/docker-remote/`. Passwords are encrypted and are not included in a settings export.

## Security

The app calls the system `ssh` client and validates container, image, and volume identifiers. Deleting, stopping Compose, and dangerous commands require confirmation. Details are in [docs/security.md](docs/security.md).

## Repository

Git includes the sources, documentation, landing page, and lock files. It does not include `node_modules`, `dist`, `src-tauri/target`, secrets, or local settings.

Before a commit, check `git status`: the list must not contain passwords, keys, `.env`, `hosts.json`, `audit.jsonl`, or the `~/.config/docker-remote/` directory.

## License

This is an internal project. A separate open-source license has not been published. Before making the project public, agree on distribution terms.
