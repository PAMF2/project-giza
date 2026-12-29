# Giza research map

The [homepage](https://giza.ac/) is a public view of the [research register](../../research/progress.json). The notebook and experiment records hold the full assumptions and results. The site does not contact GitHub to calculate a score.

## Review a change

1. Read the [charter](../../RESEARCH_CHARTER.md) and check the diff against the register. A changed input can make a result less certain. A negative trial can remove a configuration while its family remains open.
2. Stage new research files. Add or correct the affected records, link the underlying study and preserve earlier IDs, contrary results and credits. New entries in [hypotheses.json](../../research/hypotheses.json) need at least one linked proposal. The tournament is only one part of the register.
3. Build from the repository root with Python 3.12. The public HTML is generated. Edit [the template](index.html), [generator](../homepage.py), [styles](../../web/home/site.css) or [interactions](../../web/home/site.js) when presentation changes.
4. Check the actual result and include one homepage decision in the PR as described in [CONTRIBUTING.md](../../CONTRIBUTING.md#review-the-giza-homepage).

```sh
python3 scripts/homepage.py
python3 scripts/sitemap.py
python3 research/catalog.py
python3 scripts/homepage.py --check --base origin/main
python3 scripts/sitemap.py --check
python3 research/catalog.py --check --base origin/main
python3 -m unittest scripts.test_homepage research.test_catalog
python3 -m http.server 8752 --bind 127.0.0.1 --directory web
```

Open http://127.0.0.1:8752/ at desktop and phone widths. Switch to the cutaway, open the King’s Chamber, check the related questions, filter the proposals and search for the new record. Test a direct link after reloading. The study links go to main and become available there on merge. Include desktop and mobile images when the visual result changes.

## Counting rules

- **areas** are construction steps. Use one stable ID, title, headline, source ID from [the catalog](../../research/sources.json), tracked study path, optional issue number and a lab filename or null. Each cell has a level and an explanation. A cell can also link a more specific study.
- **proposals** are named mechanisms, variants or sequences with an individual test. Variations in model parameters, versions and separate AI drafts are not new proposals. A contributor’s original idea keeps its credit. Use `project` only for a specific proposal documented as developed here, `contributor` for submitted concepts, `existing` for prior proposals and `undetermined` when origin is unresolved. Neither project nor contributor credit establishes priority in the literature.
- Each current `next` question counts once, including questions about how steps work together. Use **questions** for additional tests. When a question closes, keep its ID, set `next` to null and give a `resolution` with a study link. Keep a follow-up question separate. These totals describe the cataloged work, never every gap in Egyptology.
- Use `untested` for a proposal awaiting its first direct test, `open` for an unresolved one and `challenged` for a specific negative result or substantive objection. The last two can coexist scientifically. Use the more informative label. Reserve `falsified` or `validated` for a scoped decision. Include the precise `scope`, the `reviewer` and a separate signed Markdown `review` with its independent reproduction, sources and limitations. CI checks the record structure. Maintainers must check independence, scope and substance.
- Add a **finding** for a PR that changes public understanding. Use its number, one related record ID, a title and a bounded result. Include the study path when it differs from the record. Keep newest first. The page shows the first four, and the full history stays in the register. A routine PR does not need a finding.
- Source counts, reviewed configurations, the two parameter sweeps and the usable schedule count come from tracked inputs. The heatmap uses editorial judgments about each stated task. No count is a likelihood.

| Column | 2 · Supported | 1 · Partial | 0 · Missing |
|---|---|---|---|
| Historical record | Direct documentation or surviving observation for that fact | Indirect evidence or analogy | No relevant record here |
| Calculation | Reproducible calculation with named inputs | Estimate or incomplete accounting | No calculation |
| Simulation | Reproducible run for the stated scope | Part of the process only | No run |
| Cross-check | Independent implementation or reproduction of the stated result | Internal sensitivity study or partial check | No check recorded |

A strong cross-check for one lane does not validate a route at Khufu. Select a square to read exactly which result it describes. Publish new estimates only with their assumptions and evidence. The proposal and evidence lists remain readable without JavaScript.

## Reproduce the illustration

The two plates use the same [geometry inputs](../../twin/model.js), [shaft paths](../../twin/shafts.js) and chamber levels as the model. The cutaway projects above-ground passages onto one plane. Widths are emphasized, blocks are illustrative and the summit uses the workshop’s fourteen estimated rises above the 203 provisional survey heights. The height marker measures the reconstructed envelope. Neither image is a measurement of lost cladding. Rerender with Node and Blender 5 from the root when the inputs change, then verify the dimension lines and targets in the template.

```sh
blender -b --factory-startup --threads 5 --python-exit-code 1 --python scripts/home/render.py -- exterior 2200 22
blender -b --factory-startup --threads 5 --python-exit-code 1 --python scripts/home/render.py -- section 2200 22
```

The experiment thumbnails show the actual small-pyramid, buried-post and carrier views. The Giza logo comes from the document center. The globe and wordmark belong to [Tokens4Humanity](https://tokens4humanity.com/) and are used for attribution.

## Maintainer release

Run `wrangler dev --local` for Cloudflare routing. The [configuration](../../wrangler.jsonc) publishes only the [web directory](../../web) using the apex custom domain. The root rewrite retains public HTML filenames. Deploy a clean, reviewed main checkout with `wrangler deploy` after CI passes. Never put credentials or unpublished material in the asset directory. Verify the homepage, sitemap, source search and lab links on the live domain. A merge alone does not publish to Cloudflare.
