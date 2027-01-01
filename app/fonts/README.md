# IBM Plex font assets

Unmodified WOFF2 files from IBM's official npm packages:

- `@ibm/plex-sans@1.1.0`: `fonts/complete/woff2/IBMPlexSans-{Regular,Medium}.woff2` and
  `fonts/split/woff2/IBMPlexSans-{Regular,Medium}-{Latin1,Pi}.woff2`.
- `@ibm/plex-mono@2.5.0`: `fonts/complete/woff2/IBMPlexMono-{Regular,Medium}.woff2` and
  `fonts/split/woff2/IBMPlexMono-{Regular,Medium}-{Latin1,Pi}.woff2`.
- Upstream: https://github.com/IBM/plex
- Preserve the accompanying package licences: `LICENSE-PlexSans.txt` and `LICENSE-PlexMono.txt` (OFL-1.1).

`app/layout.tsx` loads the same two families, normal styles and 400/500 weights
through `next/font/local`, preserving the existing CSS variable interface and
swap behaviour. This removes the build-time Google Fonts URL-processing path
that failed in Turbopack (https://github.com/vercel/next.js/issues/99114).
No font file is generated, subsetted or renamed internally.

The split files are IBM's own parts of the complete ones, each with the
`unicode-range` that IBM publishes beside it in `fonts/split/woff2/*.css`. Every
page is sent the four `Latin1` files with its first bytes (78 KB, where the four
complete ones are 224 KB and held back the first paint). `Pi` has the arrows and
signs, and is fetched by a page that writes one. The complete files keep the whole
character coverage: a page fetches one only for a character that it has and neither
part does, such as Central European letters, the won and rupee signs, Greek or
Cyrillic, or when a part does not load. Their `unicode-range` in `app/layout.tsx` is
the character map (`cmap`) of the files, the same in both weights. For a character
that no Plex file has, such as ⌘ or ●, the reader's system draws it and nothing is
fetched. The chat's
frame embeds complete files of its own (`components/assistant/frame/document.ts`).
`e2e/local-fonts.spec.ts` fails if a page is sent more than the `Latin1` files.

The npm archive SHA-512 digests were checked before extracting these files:

```text
@ibm/plex-sans@1.1.0
sha512-WPgvO6Yfj2w5YbhyAr1tv95RUz4LRJlqN+CmYvBglabXteufP1D1E9BABMde+ZIKdRbFJDoKF5eQzfhpnbgZcQ==
@ibm/plex-mono@2.5.0
sha512-STBJIPxPomOYPmBMO7z5TKPJUotAF9u3gAUumTqVgwgrAO+K4FRNh0MlhsoJjKhJKsMbBJR10/bk4inkj/wc1w==
```
