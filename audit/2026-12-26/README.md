# dentco.us technical audit: public-site crawl, 2026-12-26

Read-only crawl of the public site. Nothing on the live site was changed.

Method: shell access to dentco.us is blocked from the audit environment, so data came from
the cloud browser (robots.txt, sitemaps, WordPress REST API listings, a few final-URL checks)
and WebFetch (one fetch per sitemap URL for canonical, meta robots, title, H1, word count,
placeholders and body links). WebFetch does not expose HTTP status codes, and for about 35 URLs
it answered from a stored copy (date in each record's `notes`). A canonical of NONE can mean the
tag was lost in conversion, not that the page lacks it.

Files
- robots.txt: copy of https://dentco.us/robots.txt
- sitemap_urls.txt: all 162 URLs in sitemap_index.xml (149 pages, 13 posts)
- page_sitemap_paths.txt: page-sitemap.xml paths
- pages_rest_api.tsv / posts_rest_api.tsv / tags_rest_api.tsv: published content from /wp-json/wp/v2/
- crawl/result_0*.jsonl: one record per sitemap URL (WebFetch)
- link_target_checks.tsv: internal link targets that are not sitemap URLs, and where they resolve
- archive_checks.tsv: tag, category, author, date, search, attachment, feed, case-study, REST checks
- footer_and_header_links.txt: links in the global header and footer menus

The written diagnosis is in the "DentCo technical audit: days 1 to 3" Claude Doc.
