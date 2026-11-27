# CLI reference (`h3`)

The `h3` command runs and manages H3 Code servers, background services, remote access, threads, workflows, and diagnostics. Run `h3 --help` or `h3 <command> --help` for full flags.

See [Install H3 Code](./install.md#run-from-source) to build it and [Command line](./install.md#command-line) for common tasks.

## Running and connecting

| Command                  | Description                                                                                                                      |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `h3 [path]` / `h3 start` | Start a foreground server and open the web app (optionally in a project directory).                                              |
| `h3 serve`               | Start the server without opening a browser (`--lan`, `--tailscale-serve`, `--host`, `--port`, `--base-dir`).                     |
| `h3 app [path]`          | Open a directory as a project/thread in the running desktop app.                                                                 |
| `h3 up`                  | Interactive setup for remote access (H3 Connect and/or LAN) plus background service (`--connect`, `--lan`, `--no-lan`, `--yes`). |
| `h3 connect`             | Manage H3 Connect (`h3 connect`, `status`, `login`, `logout`, `link`, `unlink`).                                                 |
| `h3 status`              | Show how other devices can reach this host (`--json`).                                                                           |
| `h3 pair`                | Generate a one-time pairing URL / QR code (`--tailscale`, `--scope <scope>`).                                                    |

## Background service and updates

| Command                       | Description                                                                                                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `h3 service`                  | Manage the background service (`install`, `status`, `restart`, `uninstall`, `protect [--undo]`). See [Background service](./background-service.md). |
| `h3 update [version]`         | Update `h3` and the service (`--channel nightly`, `--allow-downgrade`, `--yes`).                                                                    |
| `h3 install` / `h3 uninstall` | Install or remove the `h3` launcher and background service (keeps `~/.h3/userdata`).                                                                |

## Threads, projects, and workflows

| Command       | Description                                                                                                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `h3 thread`   | Script threads on the host (`start`, `send`, `show`, `list`; supports `--wait`, `--json`, `--worktree`, `--provider`, `--model`, `--option`). See [Host scripts](./outside-agents.md#host-scripts-h3-thread). |
| `h3 project`  | Manage projects on the host (e.g. `h3 project add <path> --track <folder>`).                                                                                                                                  |
| `h3 workflow` | Start and steer durable workflows (`start`, `list`, `show`, `resume`, `cancel`, `questions`, `signal`, `withdraw`, `hooks`, `store`). See [Workflows](./workflows.md).                                        |

## Environments, auth, themes, and policy

| Command          | Description                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `h3 environment` | Link or manage peer environments (`h3 environment link <addr> --pairing-code <code> --access <mode>`, `--from <file>`).                                |
| `h3 auth`        | Manage pairing codes, sessions, and H3 Connect device approvals (`pairing create`, `session list/revoke/issue`, `connect-device list/approve/revoke`). |
| `h3 theme`       | Manage server-published themes (`set <id>`, `clear`, `show`). See [Appearance](./appearance.md#environment-themes).                                    |
| `h3 policy`      | Validate, inspect, and generate MDM/GPO templates for [managed policies](./managed-policy.md) (`check`, `show`, `settings`, `templates`).              |

## Diagnostics and maintenance

| Command            | Description                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `h3 doctor`        | Inspect database size and reclaim disk space (`--dry-run`, `--fix`).                                     |
| `h3 browser setup` | One-time Linux host setup (AppArmor sandbox profile, libraries, fonts) for the headless preview browser. |
| `h3 trace summary` | Summarize local server trace latency and errors (`--since 30m`, `--limit 50`).                           |
| `h3 triage`        | Launch Claude Code, Codex, or Antigravity in your terminal with the H3 triage playbook.                  |
