<!-- // @case-police-ignore MacOS -->

<!-- title -->

# itson

<!-- /title -->

<!-- badges -->

[![NPM Package itson](https://img.shields.io/npm/v/itson.svg)](https://www.npmjs.com/package/itson)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/license/mit)
[![CI](https://github.com/kitschpatrol/itson/actions/workflows/ci.yml/badge.svg)](https://github.com/kitschpatrol/itson/actions/workflows/ci.yml)
[![Homebrew](https://img.shields.io/badge/Homebrew-kitschpatrol%2Ftap%2Fitson-FBB040?logo=homebrew&logoColor=white)](https://github.com/kitschpatrol/homebrew-tap/blob/HEAD/Formula/itson.rb)

<!-- /badges -->

<!-- short-description -->

**CLI tool for configuration-driven management of long-running interactive applications.**

<!-- /short-description -->

> [!WARNING]
>
> Itson is under development. It should not be considered suitable for general use until a 1.0 release.

## Overview

Itson helps you install, update, and run your bespoke privately-distributed applications in the context of long-running interactive installations, kiosks, or exhibits.

Itson does the following each time it runs:

1. **Read** a configuration file and idempotently **register** any new configuration settings with the operating system. \
   _For now, this amounts to scheduling itson's own launch on future startups and registering any scheduled tasks specified in the configuration._

2. **Check** for available updates to exhibit applications, prompting for credentials if necessary. \
   _For now, this is limited to checking for new releases on GitHub, and follows [semver](https://semver.org/) rules. The latest release is selected by default, or a semver-compatible version constraint or range may be specified in the application's configuration. GitHub credentials are requested interactively as needed and securely stored for subsequent use._

3. **Download** and **install** updates if available. \
   _For now, this means standalone pre-built `.exe` binaries or `.app` bundles provided as assets attached to GitHub releases, or `uv tool`-installable Python application packages hosted in GitHub repositories._

4. **Upload** log files. \
   _For now, this means syncing a folder of log files to an S3-compatible object storage bucket for each application. S3 credentials are requested interactively as needed and then securely stored in the system keychain for subsequent use._

5. **Start** exhibit application(s) using the system-level services framework, and keep them running if they're closed or crash. \
   _For now, this leverages `launchd` on macOS._

## Getting started

<!-- dependencies -->

### Dependencies

- [Node.js](https://nodejs.org/) 24.16.0 or newer (specifically `^24.16.0 || >=26.3.0`)

<!-- /dependencies -->

Itson is architected with future cross-platform support in mind, but currently only provides implementations for macOS.

Installing Python application packages requires [uv](https://docs.astral.sh/uv/).

<!-- install -->

### Installation

Run it once without installing:

```sh
npx itson
```

Or install it globally with Homebrew:

```sh
brew install kitschpatrol/tap/itson
```

Or install it globally with npm:

```sh
npm install --global itson
```

<!-- /install -->

### Updating

```sh
brew upgrade itson
```

_or_

```sh
npm update --global itson
```

## Usage

Create a configuration file as described below, and then invoke `itson` to update the system to reflect your configuration, check for and install any application updates, and then immediately launch any specified applications.

This command runs automatically at system startup when `runOnStartup: true` in your configuration.

### Configuration

Create an `itson.config.js`, `itson.config.ts`, or `itson.config.json` file in your home directory.

Or run `itson config`, which opens your configuration file in the default editor, creating a commented starter `~/itson.config.ts` if you don't have one yet.

`~/itson.config.js`:

```js
export default {
  applications: [
    {
      command: '/Applications/AllWork.app/Contents/MacOS/AllWork',
      name: 'AllWork',
      update: {
        artifactPattern: /^AllWork.+\.zip$/,
        destination: '/Applications/AllWork.app',
        owner: 'kitschpatrol',
        repo: 'allwork',
        type: 'github',
      },
    },
    {
      command: 'interpose',
      name: 'Interpose',
    },
  ],
  tasks: [
    {
      arguments: ['Itson is on task!'],
      command: 'say',
      name: 'Say',
      schedule: '0 * * * *',
    },
  ],
  runOnStartup: true,
}
```

Paths in `command`, `arguments`, `update.destination`, and `logUpload.localPath` may start with `~`, which is expanded to your home directory when the config is loaded. This also works for arguments like `--config=~/settings.json`.

An optional `update` strategy may be specified.

Currently, only updates from GitHub releases containing Python application packages or attached binary artifacts are supported.

Private GitHub repositories are supported via personal access tokens bearing at least the `contents:read` and `metadata:read` permissions.

Itson works offline, but certain operations (log uploading, application updates) will be skipped after a (generous) timeout. (Or, use the `--offline` flag to skip these operations immediately.)

"Applications" start whenever `itson` is run, and then run forever and restart automatically if they are closed or crash.

"Tasks" run once at the specified time and then exit.

#### Type checking and validation

Itson validates the configuration each time it runs, and exits with a description of any problems.

Itson also writes type definitions for the config file to `~/.itson` each time it runs. Annotate your config file to get type checking and autocomplete in your editor.

`~/itson.config.ts`:

```ts
export default {
  applications: [],
  tasks: [],
} satisfies import('./.itson/itson.js').ItsonConfig
```

In a plain JavaScript config, use the equivalent JSDoc annotation instead (the `// @ts-check` directive makes your editor report errors, not just autocomplete).

`~/itson.config.js`:

```js
// @ts-check

/** @satisfies {import('./.itson/itson.js').ItsonConfig} */
const config = {
  applications: [],
  tasks: [],
}

export default config
```

JSON configs can reference the schema instead. (A `~/itson.config.jsonc` file also works, if you'd like comments alongside the schema.)

`~/itson.config.json`:

```json
{
  "$schema": "https://raw.githubusercontent.com/kitschpatrol/itson/main/schema.json",
  "applications": [],
  "tasks": []
}
```

In JSON, regular expression values like `artifactPattern` are written as a pattern source string (`"^AllWork.+\\.zip$"`), or as an object when flags are needed (`{ "source": "^allwork.+\\.zip$", "flags": "i" }`).

### Commands

<!-- cli-help ({depth: 1, heading: false, headingLevel: 3}) -->

#### Command: `itson`

Run an itson command.

If no command is provided, `itson launch` is run by default.

Usage:

```txt
itson [command]
```

| Command       | Description                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `launch`      | Update, register, and start all managed applications. Applications will auto-restart if they crash. _(Default command.)_  |
| `start`       | Start all managed applications. Applications will auto-restart if they crash.                                             |
| `stop`        | Stop all managed applications.                                                                                            |
| `update`      | Update all managed applications and tasks to the latest available versions.                                               |
| `upload-logs` | Upload all application and task logs to the configured S3 bucket.                                                         |
| `register`    | Register itson with the system according to the config file. Optionally run this after changing state in the config file. |
| `config`      | Open the itson config file in the default editor, creating a starter config file if none exists.                          |
| `reset`       | Clear any credentials stored in the system keychain, and remove any registered services.                                  |

| Option              | Description                                                              | Type      |
| ------------------- | ------------------------------------------------------------------------ | --------- |
| `--verbose`         | Run with verbose logging. Overrides the config file.                     | `boolean` |
| `--offline`         | Skip operations that require internet access. Overrides the config file. | `boolean` |
| `--help`<br>`-h`    | Show help                                                                | `boolean` |
| `--version`<br>`-v` | Show version number                                                      | `boolean` |

<!-- /cli-help -->

## Background

### Alternatives

#### Monitoring / scheduling

- [AMPM](https://github.com/stimulant/ampm)
- [PM2](https://pm2.keymetrics.io/)

#### Updates / deployment

Update functionality is often baked into applications (e.g. [Squirrel](https://github.com/Squirrel), [Sparkle](https://sparkle-project.org/), [Electron autoUpdater](https://www.electronjs.org/docs/latest/api/auto-updater), etc.), but these are geared toward end-user applications and generally display their prompts interactively — unworkable for an "always on" interactive exhibit application.

[Homebrew](https://brew.sh) or [Scoop](https://scoop.sh/) implement robust and readily-scriptable package management solutions, but none are (practically) cross-platform. Securing and managing private registries for one-off applications is a bit of a pain.

[Docker](https://www.docker.com/) and other containerization strategies can be appealing on the back-end. For highly interactive real-time graphical applications, containerization creates extra hoops to jump through to access specialized low-level hardware, GPUs, and audio devices.

### Scope

Itson is responsible for the following:

- Updating exhibit application software non-interactively
- Securely storing credentials required for updates
- Ensuring that exhibit application software restarts automatically in the event of a crash
- Uploading log files to S3
- Scheduling short-running tasks using cron syntax

Itson is currently **not** concerned with the following:

- Automatic rollback (Though manual rollback can be accomplished by pinning a specific version in the `itson.config.js` file.)
- Crash reporting (I'm handling this via log uploads and remote analysis.)

### Development notes

Itson itself is not a long-running process. It runs once at startup, and then hands over responsibility for application monitoring to the operating system's native service-management facilities.

Though the tool is written in TypeScript, the actual functionality is provided by platform-native implementations wherever possible. (E.g. `launchd` for process management, the system keychain for credential storage.)

#### System configuration

- [ofxWindowsSetup](https://github.com/morphogencc/ofxWindowsSetup)

#### Binary management

- [mise](https://mise.jdx.dev/)
- [ubi](https://github.com/houseabsolute/ubi)

#### Launchd

- [svcinstall](https://github.com/bryanmacfarlane/svcinstall) (cross-platform)
- [npm-launchctl-helper](https://github.com/alex-kostirin/npm-launchctl-helper)
- [launchd.info](https://launchd.info/)
- [node-launchd.plist](https://evanlucas.com/node-launchd.plist/)
- Agents: `~/Library/LaunchAgents/`
- Logs: `/tmp/`
- Interesting precedent: [node-mac](https://github.com/coreybutler/node-mac), [node-windows](https://github.com/coreybutler/node-windows), [node-linux](https://github.com/coreybutler/node-linux).

#### Cron

- [cronstrue](https://www.npmjs.com/package/cronstrue)
- [cron to launchd python program](https://github.com/randomn4me/crontab-to-launchd)

#### Keychain

- [@napi-rs/keyring](https://github.com/Brooooooklyn/keyring-node)
- [@github/keytar](https://github.com/github/node-keytar)
- [keytar-forked](https://github.com/shiftkey/node-keytar)
- [node-keytar](https://github.com/makeproaudio/node-keytar)

## Maintainers

[kitschpatrol](https://github.com/kitschpatrol)

## Acknowledgments

Thanks to [Philipp Kühn](https://orcid.org/0000-0002-1739-876X) for demonstrating an approach to mapping cron syntax to the constraints of launchd's task scheduling system in his [crontab-to-launchd](https://github.com/randomn4me/crontab-to-launchd) project.

<!-- contributing -->

## Contributing

[Issues](https://github.com/kitschpatrol/itson/issues) are welcome and appreciated.

Please open an issue to discuss changes before submitting a pull request. Unsolicited PRs are unlikely to be merged.

This repository uses [ksc](https://github.com/kitschpatrol/shared-config) to handle linting and formatting with the usual tools, plus [mdat](https://github.com/kitschpatrol/mdat) for readme placeholder expansion, [chagent](https://github.com/kitschpatrol/chagent) to maintain the [changelog](changelog.md), and [brewpub](https://github.com/kitschpatrol/brewpub) to publish the Homebrew formula.

<!-- /contributing -->

<!-- license -->

## License

[MIT](license.txt) © [Eric Mika](https://ericmika.com)

<!-- /license -->
