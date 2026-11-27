# Mobile forked dependencies

These tarballs are prebuilt forks. Change one through a fork of the library, never with a pnpm patch: `.pnpmfile.cjs` fails the install when `patchedDependencies` names one, since the next tarball would drop the patch without a trace. Native clients need rebuilding whenever either dependency changes. Each archive's `h3-fork.json` records its version, source commit, and upstream base.

## `react-native-screens`

A fork of [software-mansion/react-native-screens](https://github.com/software-mansion/react-native-screens), version `5.0.0-h3.N`, with compiled JS, declarations, and native source. The same iOS binary supports iPhone, iPad, and Duo; Duo support requires a binary built with the iOS 27.1 SDK (an OTA cannot add native APIs).

## `react-native-enriched-markdown`

A fork of [software-mansion/enriched-markdown](https://github.com/software-mansion/enriched-markdown). It carries only changes with an open upstream pull request: clipboard link metadata, development-host autolinks, hash-route link fragments, `md4cFlags.preserveWindowsPaths`, GitHub's strikethrough rules for `~`, `\(…\)` and `\[…\]` math delimiters, line breaks in copied table cells written as `<br>`, Android text measuring in draw order, tiled drawing for very large iOS code blocks, and the iOS blockquote long-press background.

## Replacing an archive

Name the archive after its version and the first eight characters of the source commit, update the path in `apps/mobile/package.json` and `pnpm-workspace.yaml`'s `allowBuilds`, and run `vp i`.
