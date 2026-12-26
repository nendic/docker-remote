# Build and development

## What to install

- Node.js 20 or newer and npm
- Rust stable and Cargo
- the system `ssh` client
- for a Linux build: WebKitGTK 4.1, GTK 3, and the related `-dev` packages

If you cannot install the system `-dev` packages, the script downloads them into `~/.local/tauri-sysroot`:

```bash
bash scripts/setup-linux-deps.sh
```

The `tauri:dev` and `tauri:build` scripts attach this sysroot themselves.

## Commands

| Command | Action |
| --- | --- |
| `npm install` | Installs UI dependencies |
| `npm run tauri:dev` | Starts the development window on port 1420 |
| `npm run tauri:build` | Builds the deb package |
| `npm run tauri:build:windows` | Builds the Windows NSIS installer |
| `npm run clean:cache` | Removes the Cargo cache and keeps finished packages |
| `npx tsc --noEmit` | Checks UI types |
| `npm test` | Runs UI pure-function tests |
| `npm run landing` | Opens the landing page on port 4173 |
| `cargo test --manifest-path src-tauri/Cargo.toml` | Runs Rust tests |

For Linux Cargo commands, use the sysroot environment:

```bash
bash scripts/tauri-env.sh cargo test --manifest-path src-tauri/Cargo.toml
```

## Repository layout

```text
src/                 React UI
src/components/      screens and widgets
src-tauri/src/       Tauri commands, SSH, Docker, secrets
scripts/             build environment
docs/                documentation
landing/             product page and SEO files
```

The UI is built with Vite. Tauri 2 opens the app window. Docker commands run over the system SSH client on the remote server.

## Check before publication

1. Make sure the commit does not include `node_modules`, `dist`, `src-tauri/target`, or files from `~/.config/docker-remote/`.
2. Run `npx tsc --noEmit`.
3. Run `npm test` and the Rust tests.
4. Build the package with `npm run tauri:build`.
5. Push the changes to `https://github.com/nendic/docker-remote`.
6. After the push, open the Actions tab and download the deb package and Windows installer artifacts from a successful run.
7. To publish packages for the landing page, create a `v*` tag after the version is agreed. The release workflow attaches `docker-remote-linux-amd64.deb` and `docker-remote-windows-x64.exe`.

The app version is set at the same time in `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and `src-tauri/Cargo.lock`.

The repository includes `Cargo.lock` and `package-lock.json`: this is an application, and lock files pin the build.

## Development port

`npm run tauri:dev` uses `127.0.0.1:1420`. If the port is already taken, close the previous development process.

## Build cache

The `src-tauri/target` directory is needed only during compilation. The `tauri:dev`, `tauri:build`, and `tauri:build:windows` scripts remove this cache after they finish and leave the finished deb and NSIS packages. Incremental compilation is disabled so the cache does not grow during development.

If disk space runs out during a manual Cargo command, run:

```bash
npm run clean:cache
```
