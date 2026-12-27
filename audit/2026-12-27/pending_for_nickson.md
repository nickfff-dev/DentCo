# Steps left for Nickson (Dec 27)

The browser I work in refused to submit WordPress's Bulk Edit form (it sends a hidden page-password field in the URL), so the drafting step is yours. The Elementor editor for the footer would not load for me, and the related-links block is not stored in the database text I could search.

## 1. Move these to Draft (all already 301 to another page)
Pages (Pages > All Pages, tick, Bulk actions > Edit > Status: Draft > Update):
3722 auto-body-shop-laguna-hills · 3879 avoid-insurance-car-repair · 4206 bmw-body-repair-orange-county · 3864 body-shop-without-insurance · 5862 bumper-repaint-cost · 5847 bumper-repair-cost · 5904 carafx-insurance-impact · 3884 deductible-vs-repair-cost · 5886 full-paint-job-cost · 3798 how-much-does-dent-repair-cost · 3002 irvine-body-shop · 3900 is-it-better-to-pay-out-of-pocket-for-car-repair · 5895 lifetime-warranty-details-2 · 3694 mercedes-body-shop-near-me · 3826 minor-accident-repair-cost · 2181 our-unique-service/bmw-body-repair · 2170 our-unique-service/mercedes-body-repair · 2186 our-unique-service/tesla-body-repair · 5868 paintless-dent-repair-cost · 5879 repair-vs-replace-cost · 3846 should-i-go-through-insurance-for-a-dent · 3677 tesla-body-shop-near-me · 5834 tesla-repair-cost · 3851 will-a-claim-raise-my-insurance-premium
Posts (Posts > All Posts): 2836 how-much-does-it-cost-to-paint-a-car · 2747 use-auto-insurance-or-pay-out-of-pocket · 2869 when-should-i-use-insurance
Undo: same screen, Status: Published.

## 2. Footer (Elementor template "New Footer", id 5801) link swaps
- /tesla-repair-cost/ -> /orange-county/
- /minor-accident-repair-cost/ -> /is-it-worth-fixing-minor-car-damage/
- /will-a-claim-raise-my-insurance-premium/ -> /out-of-pocket-vs-insurance/
- /bmw-body-repair-orange-county/ -> /bmw-auto-body-repair/
- /our-unique-service/tesla-body-repair/ -> /before-after-tesla-repairs/
- /our-unique-service/bmw-body-repair/ -> /bmw-auto-body-repair/
- /our-unique-service/mercedes-body-repair/ -> /mercedes-body-repair-orange-county/
- /tesla-body-shop-near-me/ -> /orange-county/
- /mercedes-body-shop-near-me/ -> /mercedes-body-repair-orange-county/
- /auto-body-shop-laguna-hills/ -> /laguna-hills-body-shop/

## 3. Then clear caches
Rank Math sitemap cache (Sitemap Settings, save) and "Purge cache" in the admin bar; resubmit sitemap_index.xml in Search Console.

## 4. Shared related-links block (Dec 27, 14:45Z)
Not found in post content text. Find it in: Templates > Saved Templates / Theme Builder > Single; else WP File Manager search of the active theme for "bmw-body-repair"; else Better Search Replace dry run.
Links to change (pages carrying each, from the Dec 26 crawl of 162 pages):
- /mercedes-body-repair -> /mercedes-body-repair-orange-county/ (59)
- /bmw-body-repair -> /bmw-auto-body-repair/ (58)
- /complete-paint -> /our-unique-service/complete-paint/ (51)
- /san-juan-capistrano-auto-body-shop -> /san-juan-capistrano-body-shop/ (40)
- /when-should-i-use-insurance -> /out-of-pocket-vs-insurance/ (39)
- /irvine-body-shop -> /irvine-auto-body-shop/ (30)
- /laguna-hills-auto-body-shop -> /laguna-hills-body-shop/ (30)
- /porsche-auto-body-irvine -> /porsche-collision-repair/ (22)

## Spam query URLs
Done by Nickson Dec 27: .htaccess rule returns 410 for ?detail/ ?goods/ ?jp/ with ErrorDocument 410 "Gone".
