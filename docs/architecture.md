# Architecture

Docker Remote is a Tauri 2 application. The UI is written in React and TypeScript. The system layer is written in Rust.

## Data flow

1. The user selects a server in the UI.
2. React calls a Tauri command through `src/api.ts`.
3. Rust loads the saved server and the secret for the current session.
4. The system `ssh` client runs the command on the remote host.
5. The Docker CLI returns JSON or text.
6. Rust parses the response and returns it to the UI.

The SSH password is passed through askpass of the same executable. The app does not start a separate SSH daemon.

## Source directories

| Path | Role |
| --- | --- |
| `src/App.tsx` | UI entry point |
| `src/preferences.ts` | Theme and UI language |
| `src/i18n.ts` | UI strings in Russian and English |
| `src/use-app-controller.ts` | Window state, connection, and data refresh |
| `src/components/` | Sidebar, tables, container card, charts |
| `src/stats-history.ts` | Current-session `docker stats` history |
| `src-tauri/src/commands.rs` | Commands available to the UI |
| `src-tauri/src/ssh.rs` | SSH launch and askpass |
| `src-tauri/src/terminal.rs` | Container terminal and interactive server shell |
| `src-tauri/src/docker.rs` | Docker commands and response parsing |
| `src-tauri/src/disk.rs` | Used space on the server disk and in Docker |
| `src-tauri/src/resources.rs` | Images, volumes, networks, and Compose |
| `src-tauri/src/secrets.rs` | Encryption of saved passwords |
| `src-tauri/src/store.rs` | Server list and settings export |
| `src-tauri/src/validate.rs` | Identifier and path validation |

## Statistics refresh

While a server is connected, the UI requests the container list and `docker stats --no-stream` every 5 seconds. The snapshot is added to a ring history of about the last hour. Network speed is calculated from the difference of each container’s cumulative counters.

The server core count is read with `docker info --format '{{.NCPU}}'`. The dashboard shows the sum of container CPU relative to `core_count * 100%`.

Used space is read less often, every 30 seconds: `df` for the server root and the Docker directory, plus `docker system df`. Volume sizes come from `docker system df -v`.

## Local files

Configuration directory: `~/.config/docker-remote/`.

| File | Contents |
| --- | --- |
| `hosts.json` | Server list without passwords |
| `secrets.json` | Encrypted passwords and retention periods |
| `secret.key` | Secret encryption key |
| `audit.jsonl` | Action journal |

The app creates these files itself. They do not belong in git.
