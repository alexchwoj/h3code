# Running H3 Code in the background

Run H3 Code as a background user service on Linux, macOS, or Windows so your host stays reachable without keeping a terminal open.

## Manage the service

Install the `h3` CLI first ([Command line](./install.md#command-line)), then run these commands on the host machine:

| Task                                    | Command                                                   |
| --------------------------------------- | --------------------------------------------------------- |
| Set up access from other devices        | `h3 up`                                                   |
| Check how other devices reach it        | `h3 status`                                               |
| Install and start (or repair)           | `h3 service install`                                      |
| Check status and log path               | `h3 service status`                                       |
| Update to a newer release               | `h3 update`                                               |
| Restart                                 | `h3 service restart`                                      |
| Stop and remove from startup            | `h3 service uninstall`                                    |
| Remove service, launcher, and downloads | `h3 uninstall` (keeps `~/.h3/userdata` and `service.env`) |

- Pairing codes are never written to logs; run `h3 pair` or `h3 up` on the host to connect a device.
- `h3 update` asks before restarting (pass `--yes` in scripts). Pin a version with `h3 update 0.0.42`, switch tracks with `--channel nightly`, or downgrade with `--allow-downgrade`.

## Local network access

New services bind to localhost only. Run `h3 up --lan` (sets `H3CODE_LAN=true` in `service.env`) to listen on LAN and Tailscale addresses for direct desktop/mobile connections, or `h3 up --no-lan` to disable it. Anyone on that network can reach the port (gated by pairing). `H3CODE_HOST` overrides `H3CODE_LAN`. Hosted `app.h3.hyaxe.com` always uses H3 Connect.

## Configure the service environment

Add `KEY=VALUE` entries to `service.env` in your H3 home directory (`~/.h3/service.env` by default). Values are literal (quote spaces or `#`; no shell expansion) and survive installs and updates.

```dotenv
H3CODE_PORT=3773
H3CODE_HOST=127.0.0.1
```

- `PATH`, `H3CODE_HOME`, `H3_BOOT_SERVICE_UNIT`, and `H3_SERVICE_LAUNCHER_CONTEXT` cannot be overridden here.
- Run `h3 service restart` after editing (and `chmod 600 ~/.h3/service.env` if it holds secrets).

## Platform support

- **Linux**: Requires systemd user services with lingering enabled so H3 Code starts at boot and survives logout.
- **macOS**: Starts at login, stops at logout. Keep the Mac logged in and awake for unattended access. If agents can't read Desktop/Documents/Downloads, grant Full Disk Access to the `h3` path in `~/Library/LaunchAgents/com.hyaxe.h3code.service.plist`.
- **Windows**: Runs windowless via Task Scheduler (`h3code-<domain>-<user>`) while signed in and auto-restarts on exit. Lock the screen instead of signing out for unattended access.

> Note: Signing out of H3 Connect does not stop or uninstall the background service.

## Keep the server responsive under memory pressure (Linux)

On Linux, agents run at lower priority than the server, but heavy memory use can still trigger the OOM killer. Run as your normal user:

```sh
h3 service protect
```

It previews system changes, asks for confirmation and `sudo`, and optionally protects Tailscale and SSH too. Run `h3 service restart` for OOM-killer protection to take effect, or `h3 service protect --undo` to remove it.

## Troubleshooting

Run `h3 service status` on the host to see the log path and health checks:

| Status                                 | Fix                                                                                                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `linger-disabled`                      | Run `sudo loginctl enable-linger "$(id -un)"` (or `ssh -t your-server '...'`), then retry setup as your normal user. Never run H3 Code as root. |
| `linger-unavailable`                   | Check `loginctl show-user "$(id -un)" --property=Linger` and verify `systemd-logind`.                                                           |
| `user-manager-unavailable`             | Run `systemctl --user status` in a login session to verify systemd user support.                                                                |
| `service-disabled` / `service-stopped` | Check the log and `systemctl --user status h3code.service`, then run `h3 service install`.                                                      |
| `restart-pending`                      | Run `h3 service restart` to switch to the newly installed version.                                                                              |

For H3 Connect issues, see [H3 Connect troubleshooting](./h3-connect-troubleshooting.md).

## Reclaim database space

H3 Code automatically prunes old internal history while keeping conversations. Older databases that still hold freed space show a **Reclaim** button in **Settings → Maintenance** when at least 1 GiB is reclaimable (pauses the server/agents during repair).

For manually started servers (or CLI use), stop any hand-started server or desktop app and run:

```sh
h3 doctor          # Interactive repair (auto-stops/restarts a background service)
h3 doctor --dry-run
h3 doctor --fix    # Non-interactive recommended repairs
```

- Needs free disk space of ~2× active data size (in `TMPDIR`/`/var/tmp` and beside the database). Large databases can take over an hour.
- `h3 doctor` optionally offers to remove the legacy pre-0.1.0 `state.sqlite` backup only when all active projects and threads exist in the current database (`--fix` never deletes it automatically).
