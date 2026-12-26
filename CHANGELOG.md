# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versions follow [Semantic Versioning](https://semver.org/).

## [0.1.23] - 2026-12-26

### Changed

- GitHub Actions uses Node.js 24 action runtimes: checkout, setup-node, upload-artifact, download-artifact, and release publishing

## [0.1.22] - 2026-12-26

### Changed

- The repository is named `docker-remote`
- The landing page opens on GitHub Pages at `https://nendic.github.io/docker-remote/landing/`
- Links inside the pages are relative and no longer point to a nonexistent domain

## [0.1.21] - 2026-12-26

### Added

- The landing page detects the visitor’s system and offers the Ubuntu package or the Windows installer
- You can change the system on the page; links point to files from the latest GitHub release
- The release workflow for a `v*` tag publishes the deb package and installer with persistent names

### Changed

- If no release exists yet, the landing page opens the releases page and does not present a missing file as a ready package
- Privacy pages describe the landing page request to GitHub for the version number

## [0.1.20] - 2026-12-26

### Added

- GitHub Actions checks types, runs tests, and builds the deb package and Windows installer
- Finished packages can be downloaded from the run artifacts on the Actions tab

## [0.1.19] - 2026-12-26

### Changed

- README is prepared for GitHub publication: a short English description, links to the documentation, and the landing page
- The documentation explains how to open the landing page locally and that a public site address is not available yet

## [0.1.18] - 2026-12-26

### Fixed

- On the product page, the call-to-action bar is centered again, like the other blocks
- The long privacy page heading no longer overflows on a narrow screen
- The Russian and English home pages describe the theme, interface language, and server summary
- The sudo text clarifies that Docker through sudo must work without a password
- The download section states honestly that there is no public download button
- The JSON-LD markup lists the current program version

## [0.1.17] - 2026-12-26

### Fixed

- The terminal no longer crashes when the window is resized abruptly
- After SSH sign-in, the interface opens the workspace immediately and does not wait for the container list

## [0.1.16] - 2026-12-26

### Added

- A connected server now has an interactive SSH terminal

## [0.1.15] - 2026-12-26

### Added

- Product page of the app in Russian and English
- SEO set: metadata, Open Graph, JSON-LD, sitemap, robots, and a manifest

## [0.1.14] - 2026-12-26

### Fixed

- Container uptime in the table is shown in the selected language

## [0.1.13] - 2026-12-26

### Added

- Settings let you choose a light or dark theme
- The interface switches between Russian and English

## [0.1.12] - 2026-12-26

### Added

- The dashboard and the Load section show used disk space on the server
- Docker shows how much space images, containers, volumes, and the build cache use
- Volumes now have a size

## [0.1.11] - 2026-12-26

### Fixed

- Memory in the container table is no longer clipped when a card is open
- In the container card, status, state, health, and created date are shown in Russian
- In the server list, the address is no longer lost behind a long login

## [0.1.10] - 2026-12-26

### Fixed

- On a connected server, the container table no longer squeezes the name, CPU, and memory when a card is open
- In logs and the terminal, the list on the left keeps a readable container name
- CPU on the dashboard is shown as a share of all server cores, without wrapping a long line

## [0.1.9] - 2026-12-26

### Changed

- The interface is calmer: fewer buttons on a server row, search in the list, and actions in a menu
- The empty screen leads to adding a server, and settings and the journal open from the top without empty spacing
- On a narrow window, the section menu is no longer clipped at the edge

### Fixed

- React Doctor no longer finds issues in the interface

## [0.1.8] - 2026-12-26

### Added

- Tests for pure functions of logs, ANSI, statistics, and Russian plural forms

### Fixed

- Action journal rows no longer depend on the index in the list

## [0.1.7] - 2026-12-24

### Changed

- The layout adapts to the window width: table, cards, logs, Compose, and settings
- On a narrow window, the list and the container panel no longer shrink side by side
- Action buttons stay available even if some columns are hidden

## [0.1.6] - 2026-12-24

### Fixed

- The container table again fits all action buttons, including delete

## [0.1.5] - 2026-12-24

### Fixed

- On a narrow window, logs no longer share space with a squeezed container list
- On a narrow logs panel, lines wrap so the text is not clipped

## [0.1.4] - 2026-12-24

### Changed

- The logs tab opens a wide panel
- Time, stream, and line text are shown separately
- Long lines are read with horizontal scrolling; wrapping is enabled separately

## [0.1.3] - 2026-12-24

### Added

- Automatic Cargo cache cleanup after `tauri:dev`, the Linux build, and the Windows build
- The `npm run clean:cache` command

### Changed

- The debug build no longer keeps full dependency symbols and the incremental cache

## [0.1.2] - 2026-12-24

### Added

- Documentation for publication: README, user guide, build, architecture, and security

## [0.1.1] - 2026-12-24

### Added

- Current-session `docker stats` history, charts, and the Load section
- CPU is shown as the sum across containers relative to all server cores

### Fixed

- The CPU summary no longer averages container percentages
- Server network speed is calculated from containers, without a false spike when a new container starts

## [0.1.0] - 2026-12-23

### Added

- First version: SSH connection, containers, logs, terminal, images, volumes, networks, Compose, summary, journal, and settings
