# Giza contributor instructions

## Every pull request

Read the [research charter](../RESEARCH_CHARTER.md) and [homepage review guide](../CONTRIBUTING.md#review-the-giza-homepage). Before you open or revise a PR, compare the diff to the public [research register](../research/progress.json) and the [rendered page](../web/index.html). Check proposals, evidence, coverage, findings, open tests and sources. Verify the claim against the underlying report.

- Update the register for a changed result, new proposal, corrected measurement, new limitation, failed variant, replication or new/resolved question. Preserve earlier records and credit. Rebuild and inspect the page. A changed source count can update the page even when conclusions stay the same.
- If the public research picture is unchanged, leave it alone. Explain what you checked. No filler findings or confidence percentages.
- Include one plain-text line in the PR body as described in CONTRIBUTING.md. Revise it if the results change. An agent should do the review itself.
- Stage new files before rebuilding. Run the tests in [the homepage guide](../scripts/home/README.md) and the checks for your research. Include actual desktop and mobile screenshots for visual changes.
- Use only material cleared for public release. Keep private data, unlicensed scans and credentials out of the public tree. Only maintainers publish the site.
