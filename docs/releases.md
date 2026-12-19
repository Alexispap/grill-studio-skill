# Release checks

## Verify a download

For releases starting with 2.1.1 use a current GitHub CLI. Download the ZIP files and SHA256SUMS from the same release. Run the following in their directory, replacing the version or filename as needed.

```sh
gh release verify v2.2.0 --repo Alexispap/grill-studio-skill
gh release verify-asset v2.2.0 Grill-Studio-Short.zip --repo Alexispap/grill-studio-skill
gh release verify-asset v2.2.0 SHA256SUMS --repo Alexispap/grill-studio-skill
shasum -a 256 -c SHA256SUMS
```

The last command checks all four ZIPs. GitHub signs the [release attestation](https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/immutable-releases) tying the assets to a tag and commit. Live branch installations can change. To verify a fixed version use the named release assets.

## Maintainer checklist

1. Review the upstream changes and their licenses, including Matt Pocock’s reference files. Preserve the license and source revision. Check the distribution rights for new code, fonts, screenshots and illustrations. Review the dependency inventory and any changes in data processing. Use fictional examples.
2. Run `npm ci --ignore-scripts`, `node scripts/check-licenses.mjs`, `npm audit`, `npm run build`, `npm run typecheck`, `npx --no-install vitest run --maxWorkers=1` and `node demo/check.mjs`. Inspect the generated changes. Do not release on an unresolved failure.
3. Validate the Claude manifests. Install both editions in separate test profiles. Check the first destination, saved project, blocked backup folder, repeat export, offline HTML and local path exclusion. Check the short package separately. Record the results in release notes.
4. Review the complete staged inventory, including generated files, for private information. Run `python3 scripts/release.py ../release-assets` from the reviewed checkout. Inspect the archives and verify SHA256SUMS. Keep the notes, drafts and private test data out of the archives.
5. Publish only after explicit approval. Keep main, the short package branch and Pages aligned. Create a draft release with all four ZIPs and SHA256SUMS, verify each asset digest and tag before publishing. Verify the signed release, downloads, clean installations and public pages. Correct mistakes in a new version.
