DentCo audit evidence pack (Dec 28, 2026)

This folder holds the evidence behind the days 1 to 3 audit report for dentco.us, in answer to Brian's Dec 28 request. Each section says what the file is, where the data came from and what it does and doesn't prove.

1. Retired URLs and where they go now (retired_urls.csv)
77 retired addresses with columns old_url, status, destination and notes.
Sources: the Redirection plugin export from Dec 27, the redirect fixes made on Dec 27, the 65 old addresses whose internal links were repointed on Dec 28, the pages moved to Draft on Dec 27, the nine lorem ipsum pages and the duplicate Laguna Niguel page.
Live checks on Dec 28: ten addresses were loaded to confirm where they land. Four of them, /bmw-body-repair/, /mission-viejo-body-shop/, /our-unique-service/complete-paint/ and /pdr-vs-traditional-repair/, return an error with no redirect. No internal link points at them any more, but each should get a 301 to the page listed in its notes. /ceramic-coating/ redirects to the old /our-unique-service/ceramic-coating/ page, which is still published, and /services/paintless-dent-repair/ redirects to the homepage.

2. Crawl data (crawl_before_2026-12-26.csv, link_target_checks.tsv)
No Screaming Frog crawl was run, before or after. The "before" crawl is our own crawl of all 162 sitemap URLs on Dec 26, done page by page with a web fetcher, recording canonical, robots meta, title, H1, word count, placeholder text and internal link count. The fetcher does not return HTTP status codes, so redirect status came from link_target_checks.tsv and the Redirection export.
A Screaming Frog "after" crawl needs to be run from a computer with Screaming Frog (the free version covers up to 500 URLs, enough for this site). Steps are in section 6.

3. Search Console evidence for the spam URLs and wasted crawl
gsc_not_indexed_steps.tsv: the not-indexed count was 123 on Oct 20, jumped to 47,389 on Oct 24 and reached 69,651 by Dec 19, while indexed pages stayed between 132 and 146.
gsc_page_indexing_reasons_2026-12-27.tsv: on Dec 27, "Page with redirect" held 34,844 URLs and "Alternate page with proper canonical tag" held 34,762, a total of 69,606. Both reasons list the spam query addresses (/?detail/, /?goods/, /?jp/).
gsc_crawl_requests_daily.tsv: 249,892 Googlebot crawl requests from Sep 28 to Dec 25 (89 days). The four burst windows (Nov 5 to 6, Nov 16 to 19, Nov 23 to 24, Dec 4 to 10) account for 213,659 of them. The other 74 days total 36,233, a median of 262 a day. The report rounded the burst total to "about 216,000"; 213,659 is the exact figure from this export.
Limit: Search Console's crawl stats do not split requests by URL, so the link between the bursts and the spam addresses rests on timing (each burst lines up with a jump in not-indexed URLs). The access logs in section 5 are what would prove it request by request.

4. Security check (read-only, Dec 28; nothing was changed)
What was checked: WordPress admin users, the site root, wp-content, mu-plugins (must-use plugins), the uploads folder for PHP files, and the installed plugin list.
Found:
- info.php in the site root is Adminer 6.2.0, a full database management tool, uploaded Oct 24, 2026 at 19:52 server time. Oct 24 is the same day Search Console's not-indexed count jumped from 123 to 47,389. If nobody on the team put it there, this is a strong sign the site was compromised, and the spam was not only coming from other sites as the report says.
- filemanager.php in the site root is Tiny File Manager 2.4.3, a standalone file manager from 2021 (dated Aug 19, 2021). It gives full file access through its own login and has known security flaws in that version. On the same date, a wp-file-manager-pro folder was created in uploads and 0-worker.php was added to mu-plugins.
- Three administrator accounts: admin (Brian's address), qendev (Nickson), and PlatteA, user ID 1, with an address at mygascent.com and no posts. It should be confirmed who PlatteA is.
- Uploads folder: no PHP files apart from one 5-byte index.php placeholder.
- mu-plugins: 0-worker.php (2021), block-user-api.php (Dec 26, blocks username lookups), dentco-spam-410.php (Dec 27, part of the spam fix), endurance-page-cache.php and sso.php (hosting tools).
- wp-config.php, advanced-cache.php and the endurance-page-cache folder were changed Oct 21, 2026, which fits the host's caching being switched on.
- 32 plugins installed (21 active, 11 inactive), 18 with updates waiting; 12 themes installed.
Not checked: core file checksums (Loginizer's checksum check is a paid feature), the database for injected content beyond earlier searches, and the server's own logs.
Recommended next steps (for the site owner to decide): confirm whether anyone on the team uploaded info.php or filemanager.php; if not, take both offline, change the database password and WordPress salts, reset admin passwords, confirm or remove the PlatteA account, and run the host's malware scan. Search Console's Security issues page should also be checked.

5. Googlebot access logs (still to come)
WordPress does not keep web access logs, so these come from the hosting control panel:
1. Log in to the Bluehost account and open cPanel (Advanced > cPanel on Bluehost).
2. Open Metrics > Raw Access.
3. Download the dentco.us archive for each month back to late September (each is a .gz file). If only the current day shows, turn on "Archive logs" in the same screen; older months are then only available if archiving was on before.
4. Upload the .gz files to this folder.
Once uploaded, the summary will show: requests per day from Googlebot, verified by reverse DNS (googlebot.com or google.com); the share that hit /?detail/, /?goods/ and /?jp/ addresses; the status codes those got before and after the Dec 27 fix (homepage 200, then 410); and the top real pages crawled.

6. Screaming Frog after-crawl steps
1. Open Screaming Frog SEO Spider in Spider mode, enter https://dentco.us and press Start.
2. When it reaches 100%, export Internal > All (CSV).
3. Export Response Codes > Redirection (3xx) and Response Codes > Client Error (4xx).
4. Use Bulk Export > Links > All Inlinks for internal link sources.
5. Upload the CSVs to this folder.
The redirect and 4xx exports should show no internal links to the old addresses listed in retired_urls.csv.

7. The four remaining issues
Brian's mail does not list them. The report's open items are: run a live test of the sitemap and resubmit it in Search Console and Bing; set the Uncategorized category archive to noindex; tidy robots.txt into one group; and apply the 30 waiting plugin and theme updates. These are assumed to be the four until Brian's AI report says otherwise. The security findings in section 4 come before all of them.
