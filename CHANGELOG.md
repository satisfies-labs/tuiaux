# Changelog

## 1.0.0 (2026-11-29)


### Features

* **app:** add entry point and app shell ([67857a6](https://github.com/satisfies-labs/tuiaux/commit/67857a650957ed0b768df9729eae91770b438fcd))
* **dashboard:** add repo filter and empty states ([7081249](https://github.com/satisfies-labs/tuiaux/commit/7081249b9115ea929f80e909efb28704e97e254e))
* **dashboard:** add repos, runs and jobs panels ([2ac7156](https://github.com/satisfies-labs/tuiaux/commit/2ac7156a4104b69c70f08f7018d57ecb8e58949f))
* **dashboard:** explain why a repo has no runs ([ae4b625](https://github.com/satisfies-labs/tuiaux/commit/ae4b6254cfd3616b0373c86ca8a70988848a3645))
* **domain:** add Effect Schema domain model ([584d620](https://github.com/satisfies-labs/tuiaux/commit/584d6202dcf0453ed716a30ecd3bb33e5b9c07e9))
* **monitor:** add monitor with hot and cold polling ([e6e3f5a](https://github.com/satisfies-labs/tuiaux/commit/e6e3f5ad141c340a2ac6d65c3060eb01c0471202))
* **monitor:** log provider failures ([a0fc3c5](https://github.com/satisfies-labs/tuiaux/commit/a0fc3c5a316183c02352336439d94e9b65eb1de5))
* **notifications:** ring the bell and send OSC 9 when runs settle ([78860b8](https://github.com/satisfies-labs/tuiaux/commit/78860b8ea773dbfb9d7c683a155f3436e570d276))
* **platform:** add config, paths, logger, git, repo history and run cache ([8437268](https://github.com/satisfies-labs/tuiaux/commit/8437268eed7042f925cfa175da4e42c0667e08d0))
* **platform:** add http client with etag cache ([0a5c496](https://github.com/satisfies-labs/tuiaux/commit/0a5c496464bd82221d6424a424bca2651674afc1))
* **providers:** add github and gitlab providers ([f48777c](https://github.com/satisfies-labs/tuiaux/commit/f48777c111d112e69aeb1631e2ed3096e4a9a599))
* rebuild tuiaux v1 on Effect ([f5de144](https://github.com/satisfies-labs/tuiaux/commit/f5de1446b6ba31268be10bc66d419d788361c2c7))
* **run-detail:** add run detail view ([ff7ce04](https://github.com/satisfies-labs/tuiaux/commit/ff7ce04063583e044152f9112729c5da739140d9))
* **themes:** add theme file format and themes script ([b018cb7](https://github.com/satisfies-labs/tuiaux/commit/b018cb7adb2e0b67a16c20aaf344fb4a85429535))
* **themes:** bundle the tuiaux-themes catalog ([d91df9a](https://github.com/satisfies-labs/tuiaux/commit/d91df9a43503900515299183096a921ef2bbc2f6))
* **themes:** community themes catalog and theme picker ([ae3ea43](https://github.com/satisfies-labs/tuiaux/commit/ae3ea43c5452b40f83be1b7d0a7252d8d8bf242e))
* **themes:** load user themes from the config directory ([2fd00ad](https://github.com/satisfies-labs/tuiaux/commit/2fd00ad22b37d1e1a8aab3169555eb9c14a82d75))
* **themes:** remember the chosen theme in preferences ([c7eed49](https://github.com/satisfies-labs/tuiaux/commit/c7eed490b5fedf029982cc122fc236759875f0ee))
* **themes:** switch theme live from the command palette ([0e7030e](https://github.com/satisfies-labs/tuiaux/commit/0e7030e9aa4b42977eb44712c838b7b6941a425e))
* **ui:** add command palette ([1e2f212](https://github.com/satisfies-labs/tuiaux/commit/1e2f212cdd432737d8cd492ad1a4f02182d704cd))
* **ui:** add responsive table and rework dashboard layout ([acb7d93](https://github.com/satisfies-labs/tuiaux/commit/acb7d93ca585f5d92294fc94c5a4ae45840e50e7))
* **ui:** add tabs and back navigation ([dc7efe0](https://github.com/satisfies-labs/tuiaux/commit/dc7efe0e1b1a8a64c531cb2dbbd1595fd8919482))
* **ui:** rework the ui with a command palette, tabs and responsive tables ([d1c62dc](https://github.com/satisfies-labs/tuiaux/commit/d1c62dca2aca01c1b82b67edb67d01f7bb20d7ce))
* **watch:** add watch view ([9043a9d](https://github.com/satisfies-labs/tuiaux/commit/9043a9df1cb2576efd9b9e8f518f7a6e3456b650))


### Bug Fixes

* **domain:** count elapsed time only while active ([7af6445](https://github.com/satisfies-labs/tuiaux/commit/7af644537ca7609a33abfdd6e64a15a2d8a9b773))
* **platform:** satisfy effect lint rules ([74d9656](https://github.com/satisfies-labs/tuiaux/commit/74d96567c1d7246db99031f69e950bf8c91c262b))
* **providers:** take real durations from github timing and gitlab graphql ([da89fa7](https://github.com/satisfies-labs/tuiaux/commit/da89fa73bac6bccc97454ccfccc6f0e25ac21acb))
* real run durations, GitLab via GraphQL and rate limits ([cbdbbfd](https://github.com/satisfies-labs/tuiaux/commit/cbdbbfd64530234f4f4e4540ed5f3cf9fbe6c751))
* **test:** read test.only lazily so CI can load the effect helpers ([b6a4c5c](https://github.com/satisfies-labs/tuiaux/commit/b6a4c5cbe01c036bac35bcc05c6cd67af5807b9e))
* **themes:** clean up the clone on failure and sort theme ids ([bd86fb7](https://github.com/satisfies-labs/tuiaux/commit/bd86fb7ffd12567705d6da2c49951774aa2f5abd))
* **themes:** fit the picker rows in narrow terminals ([10232e1](https://github.com/satisfies-labs/tuiaux/commit/10232e1275685b47038a464e15643231a84bf534))
* **themes:** keep the original theme when the filter changes ([1549dff](https://github.com/satisfies-labs/tuiaux/commit/1549dffaba600b08c0130073dce27d88badc2dac))
* **themes:** report an unknown theme.name even when a pick applies ([3514588](https://github.com/satisfies-labs/tuiaux/commit/3514588fdf5ea96bed427de5b787cee7f67b3a2f))
* **themes:** sort user themes by id ([4d1fc2b](https://github.com/satisfies-labs/tuiaux/commit/4d1fc2bf7111da7758f958a72a31ddbbb12cbab2))
* **ui:** measure text with the renderer ([bf02a24](https://github.com/satisfies-labs/tuiaux/commit/bf02a24aefbbd7e2398060e3355126788ee3a385))

## Changelog

All notable changes are documented here. This file is maintained by [release-please](https://github.com/googleapis/release-please) from [Conventional Commits](https://www.conventionalcommits.org/).
