# DentCo page content: before and after

Change record for the page rewrites Brian asked for. Each page has a **before** file (what is live on dentco.us now) and, where it is moving to a template, a rectified **ACF values** file to load into that template.

Nothing here has been published. The live site is unchanged.

## Folder layout

```
content/
  before/<category>/<slug>.html       live HTML-widget markup, captured 2026-12-26
  before/<category>/<slug>.acf.json   live ACF values, for pages already on a template
  acf/<category>/<slug>.json          rectified ACF values for the template
```

Categories match the three ACF field groups: `city` (City Page Fields), `brand` (Brand Page Fields), `keyword` (Keyword Page Fields).

## Batch 1: Brian's seven priority pages

| # | Page | Category | Status before | Before | Rectified ACF |
|---|------|----------|---------------|--------|---------------|
| 1 | /cash-pay-body-shop-near-me/ (ID 3874) | keyword | Old HTML layout | [html](before/keyword/cash-pay-body-shop-near-me.html) | [json](acf/keyword/cash-pay-body-shop-near-me.json) |
| 2 | /express-auto-body-repair/ (ID 3933) | keyword | Old HTML layout | [html](before/keyword/express-auto-body-repair.html) | [json](acf/keyword/express-auto-body-repair.json) |
| 3 | /irvine-auto-body-shop/ (ID 4402) | city | Old HTML layout | [html](before/city/irvine-auto-body-shop.html) | [json](acf/city/irvine-auto-body-shop.json) |
| 4 | /tesla-body-repair-orange-county/ (ID 4198) | brand | Old HTML layout | [html](before/brand/tesla-body-repair-orange-county.html) | [json](acf/brand/tesla-body-repair-orange-county.json) |
| 5 | /laguna-hills-body-shop/ (ID 2953) | city | Already on city template (one of the 13) | [acf](before/city/laguna-hills-body-shop.acf.json) | not redone |
| 6 | /car-dent-repair-price/ (ID 3831) | keyword | Already on keyword template (one of the 13) | [acf](before/keyword/car-dent-repair-price.acf.json) | not redone |
| 7 | /bumper-repair-cost-near-me/ (ID 3793) | keyword | Already on keyword template (one of the 13) | [acf](before/keyword/bumper-repair-cost-near-me.acf.json) | not redone |

Pages 5 to 7 already use a template. Their before files are copies of the 23 Dec ACF exports in `cities/` and `keywords/`, which are newer than each page's last edit on the site. The plan's remaining items for them:

- **Laguna Hills:** add prices, a real repair and a review quote. The city field group has no price or repair-case fields yet, and `review_quote` is empty pending a real Laguna Hills review.
- **Car dent repair price:** add a small paintless dent repair example. The only case is a $1,974 Mazda CX-9 door repair. No small PDR job with a price and photos has been found yet.
- **Bumper repair cost near me:** check links, the estimate button and the meta description only.

## How the before HTML was captured

dentco.us blocks direct downloads from this environment, so the markup was read from the WordPress REST API (`/wp-json/wp/v2/pages/<id>`, `content.rendered`). Each file holds the page's Elementor HTML-widget markup with the Elementor wrapper divs removed and the inline `<style>` block left out (design CSS only, old navy/gold and dark/gold themes). All text, headings, links, image URLs and alt text are kept as they are live. A header comment in each file gives the page ID and last-modified date.

## Rectified ACF files

- **Field names:** keyword files use the 131-field shape of the live exports in `keywords/` (not the older 57-field group in the Claude project). The city file uses the 59-field shape of `cities/laguna-hills-acf.json`. The brand file uses all 87 fields of `acf-brand-page-fields.json`.
- **Rules applied:** the content rectification guidelines and Brian's review notes. No clean-CARFAX promise, no premium promises, approved price ranges with the "not a quote" line, "many repairs take 1–2 business days", color-matched paint instead of factory-perfect, lifetime workmanship warranty on repaired panels only, no "Big Lie" wording, and no unproven claims ("since 1991", "30+ years", "98% referral-driven", "5-star since", "faster than the dealership", star counts). The SR-1 reporting rule is on the cash pay page.
- **Repair cases:** only documented DentCo jobs already in the repo exports (Tesla Model Y $1,145, RAV4 $1,300, Lexus $395, BMW M2 $3,355), with their existing media IDs.
- **Images:** `img1_href`, `img2_href`, `hero_img_src` and `mid_img_src` are left empty for you to set. Alt text is filled. The old pages used Unsplash stock photos (cash pay, express), a freeway news photo (Irvine) and photos with a "SWAP WITH DENTCO" fallback (Tesla).
- **show_calculator:** `yes` on cash pay, empty on express.
- **Estimate comparison (`est_*`):** left empty on both keyword pages, since there is no real itemized comparison for them.

## Rank Math titles and descriptions

| Page | Focus keyword | Title | Meta description |
|------|---------------|-------|------------------|
| /cash-pay-body-shop-near-me/ | cash pay body shop near me | Cash Pay Body Shop Near Me: 5 Honest, Proven Ways to Save | Looking for a cash pay body shop near me in Orange County? DentCo in Laguna Hills gives you a free written estimate before any work starts. |
| /express-auto-body-repair/ | express auto body repair | Express Auto Body Repair: 4 Proven, Hassle-Free Fixes | Express auto body repair in Laguna Hills for qualifying dents, scratches, bumpers and single panels. Free written estimate and a confirmed timeline. |
| /irvine-auto-body-shop/ | Irvine auto body shop | Irvine Auto Body Shop: 5 Proven Reasons Drivers Trust DentCo | Irvine auto body shop service from DentCo, about 15 minutes away in Laguna Hills. Dents, scratches, bumpers and panels, with a free written estimate. |
| /tesla-body-repair-orange-county/ | Tesla body repair Orange County | Tesla Body Repair Orange County: 6 Proven, Honest Fixes | Tesla body repair in Orange County at DentCo, Laguna Hills. Dents, bumpers, panels and aluminum repair on every model, with a free written estimate. |

## Open questions

1. **Brand price labels:** the brand template's four price cards are assumed to read PDR / door ding, bumper repair, panel repair and collision repair, as on the old Tesla page. `price2` and `price3` combine approved ranges ($200–$1,000 and $400–$1,200). Change them if the template labels differ.
2. **`schema_area_served`:** written as a JSON array of city names. Match it to the sample format if that differs.
3. **Irvine jobs:** the old Irvine page listed four Irvine jobs (Model Y at Irvine Spectrum, BMW 5 Series, Porsche Cayenne, Lexus RX) with no prices or photos. They were replaced with documented jobs from other pages until Brian confirms them.
4. **Irvine review:** the Michael B. Yelp quote is kept, without the "Irvine, CA" tag, since the review doesn't say where the customer lives.
5. **Tesla Model Y before photo:** the bumper cost page uses media 6531 and the Tesla bumper page uses 2202. These files use 6531. Check which is right.
6. **Duplicate URLs:** the old pages link to /irvine-body-shop/ (a separate live page, ID 3002) and /laguna-hills-auto-body-shop/. Worth checking for duplicates before the move.

## Batch 2: BMW auto body repair (27 Dec)

| Page | Category | Status before | Before | Rectified ACF |
|------|----------|---------------|--------|---------------|
| /bmw-auto-body-repair/ (ID 3782) | brand | Elementor v4 atomic page, keyword-style layout | [html](before/brand/bmw-auto-body-repair.html) | [json](acf/brand/bmw-auto-body-repair.json) |

- **Before copy:** this page is built from atomic elements, not an HTML widget, so the before file keeps every heading, paragraph, list item, link, image and alt text in order, without the Elementor wrappers and generated classes. The live Scratch & Paint card shows broken "â€”" characters.
- **Removed claims:** "factory color match guaranteed", "repairs are invisible", "won't appear in your CARFAX history", "equivalent or superior quality to a dealer", "most clients save hundreds", the dealer "one to two weeks" comparison, "The Big Lie" and the insurance rant. Old prices ($300–$700, $700–$1,500, $1,500–$2,500+) are replaced with the approved ranges.
- **Repair case:** the BMW M2 job already in the repo (trunk and bumper replacement, $3,355, 2 days, corporate quote $6,277 and 9 days) is used in `mid_img_caption`. Its before and after photos are media 6530 and 6532 if you want one of them for `mid_img_src` or `hero_img_src`.
- **Same assumptions as Tesla:** price card labels (PDR, bumper, panel, collision) and the `schema_area_served` format.
- **Rank Math:** focus keyword `BMW auto body repair`. Title: `BMW Auto Body Repair Orange County: 6 Proven, Honest Fixes`. Description: `BMW auto body repair in Orange County at DentCo, Laguna Hills. Dents, scratches, bumpers and collision repair on every BMW series, with a free written estimate.`
- **Overlap to check:** the page links to /bmw-body-repair, /bmw-body-shop-near-me/ and /bmw-bumper-repair/, which target close keywords.
