# How to use Docker Remote

This guide describes the main ways to work with the app.

## Add a server

1. Click **Add**.
2. Enter the name, address, port, user, and sign-in method.
3. For a key, set the path, for example `~/.ssh/id_rsa`.
4. If needed, choose a group, ProxyJump, and running Docker through sudo.
5. Save the server.

The **Import** button reads hosts from `~/.ssh/config`. You can search the list by name or address. Server actions open from the **⋯** button: edit, copy, or delete the entry.

## Connect

Select a server in the list on the left. If you sign in with a password, the app asks for the password. You can save it for 1 to 90 days. **Forget password** in the server menu deletes the saved password.

After you connect, these sections are available:

| Section | Purpose |
| --- | --- |
| Containers | List, filters, load, and actions |
| Images | List, pull, and delete |
| Volumes | List and delete |
| Networks | Docker network list |
| Compose | Projects, logs, stop, down, restart, and up |
| Load | Charts, top containers, and resource notes |
| Terminal | Interactive SSH shell on the server itself |
| Summary | State of several servers |
| Journal | Local action history |
| Settings | Theme, language, export, and import of the server list |

## Manage containers

A container row offers stop, restart, logs, terminal, and delete. You can select several containers with checkboxes and run a bulk action.

Open a container to see:

- an overview of state, ports, IP, and volumes
- CPU, memory, and network speed charts
- logs with search and a stream filter
- a command form
- an interactive terminal

Deleting a container requires confirmation.

## Read logs

The **Logs** tab opens a wide panel. If the window is not wide enough, the container list is hidden and logs take the whole workspace. Time is shown separately from the text. On a narrow panel, lines wrap automatically; on a wide panel you can read them with horizontal scrolling. The **Wrap** button switches this mode. **Follow** starts the `docker logs -f` stream. If you scroll the log up, a **Jump to new lines** button appears. ANSI colors are shown as styling. You can save logs to a file. Close the panel to return to the container list.

## Watch load

While a server is connected, the app samples `docker stats` every 5 seconds and keeps the current session history.

On the dashboard:

- CPU — the containers’ share of all server cores, for example `12.4%`
- memory — used amount and the limit or host memory
- network — current receive and transmit speed
- disk — used and free space on the server, plus how much space images, containers, volumes, and the build cache use

In Docker, **100% CPU = one core**. A container at `250%` uses about two and a half cores. The **Load** section shows charts, top containers, disk space, and notes if memory is close to the limit or CPU jumped sharply. In the container card, the **Disk I/O** row shows read and write, not used space.

Chart history disappears after you close the app.

## Compose

The Compose section shows the server’s projects. **Stop** stops the services. **Down** removes the project containers and requires confirmation. A project uses paths from container labels, including a relative `docker-compose.yml`.

## Settings

Export saves the server list without passwords. Import can add entries or replace the current list after confirmation.

Theme and language are chosen in the same section and stored on this computer.

## If the server refuses the connection

Check SSH from the same computer:

```bash
ssh user@host
ssh user@host docker ps
```

If Docker is available only through sudo, turn that option on in the server card. A sudo error message should not ask for the SSH password again.
