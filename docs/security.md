# Security

## SSH

The app calls the system `ssh` client. It supports a key, a password, and ProxyJump. You can save a password or passphrase for a chosen period. Saved secrets are encrypted with AES-GCM and stored in `~/.config/docker-remote/secrets.json`. The encryption key is stored next to them in `secret.key`. On Unix, settings files get `0600` permissions.

A settings export contains only the server list. Passwords are not written to the export file.

## Docker commands

Container, image, volume, and network identifiers are validated before a command runs. Names and paths are escaped for the remote shell. Compose commands take the project directory and configuration files from container labels.

Dangerous actions require confirmation:

- deleting a container, image, or volume
- `docker compose down`
- commands with potentially destructive words

## Journal

User actions are written to `~/.config/docker-remote/audit.jsonl`. The journal keeps the last 500 entries.

## What not to put in git

Do not add these to the repository:

- `~/.config/docker-remote/`
- `secrets.json`, `secret.key`, or `hosts.json` from production machines
- private SSH keys
- `.env` files with passwords
- built packages and the `node_modules`, `dist`, and `src-tauri/target` directories

## Limitations

The app manages Docker as the SSH user. It does not replace network isolation of the server and does not inspect the content of commands that the user types in the container terminal or the server terminal. Before you delete data on a production server, read the confirmation text.
