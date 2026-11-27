The Words tarball is a fork of [pierrecomputer/pierre](https://github.com/pierrecomputer/pierre). Its `h3-fork.json` records the source commit and the upstream base. The fork adds opt-in options, all off by default so default output stays byte-identical to upstream:

- `singleTilde: false`: only `~~` strikes.
- `windowsPaths`: backslashes in Windows drive paths stay.
- `codeMeta`: code fence info after the language becomes `data-meta`.
- `sourcePositions`: `data-sourcepos` byte ranges on list items, links, images, code blocks, math and directives.
- `directives`: the named remark-directive text and leaf directives.
- `escapeHtml`: raw HTML renders as escaped text.
- `leadingWhitespace`: spaces typed at the start of paragraph lines show, in `data-leading-whitespace` spans.
- `texDelimiters`: with `math`, `\(…\)` and `\[…\]` are math.
- `autolinkBoundaries`: end ASCII bare URLs before CJK/Arabic punctuation and keep trailing `_`/`~` when not closing emphasis.

To replace it, build `packages/words` from the fork, bump `h3-fork.json`'s `source`, name the archive after its version and the first eight characters of the source commit, update the path in `apps/web/package.json`, and run `vp i`.

Change it through the fork, never with a pnpm patch: the next tarball would drop the patch without a trace.
