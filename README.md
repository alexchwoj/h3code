<p align="center">
  <img src="./assets/brand/h3-icon.svg" width="80" height="80" alt="H3 Code logo" />
</p>

<h1 align="center">H3 Code</h1>

<p align="center">A control plane for coding agents, running locally.</p>

H3 Code runs the coding agents on your machine and gives them one fast interface. It works with
Claude Code, Codex, Cursor, OpenCode, Grok Build, Antigravity, Kiro, Pi, Muse Code, fx, and any
[ACP](./docs/user/providers-acp.md) agent.

## What differs from upstream

- **Local only.** The hosted web app, the Connect relay, and cloud sign-in are not deployed. Connect
  from other devices over your local network, Tailscale, or SSH.
- **No telemetry.** Nothing reports usage data.
- **No published builds yet.** There are no installers, npm package, or mobile store listings, so run
  it from source.

## Run from source

Install [Vite+](https://viteplus.dev/guide/), then from the repository root:

```sh
vp i
vp run dev          # server and web
vp run dev:desktop  # Electron
```

Open the pairing URL that the dev runner prints. The
[development runbook](./docs/operations/00_development.md) has the details.

You need one agent installed and signed in, for example Claude Code (`claude auth login`) or Codex
CLI (`codex login`). [Provider setup](./docs/user/install.md#providers) covers each one.

## Documentation

- [Remote access from a phone or another machine](./docs/user/remote-access.md)
- [Permission modes](./docs/user/permission-modes.md)
- [Source control](./docs/user/source-control.md)
- [Connect outside agents over MCP](./docs/user/outside-agents.md)
- [All docs](./docs/README.md)

## License

[MIT](./LICENSE).
