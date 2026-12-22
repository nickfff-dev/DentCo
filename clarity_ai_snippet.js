/* Clarity AI Visibility collector. Runs in YOUR logged-in browser tab; nothing is stored or sent anywhere except the clipboard.
   1. Open https://clarity.microsoft.com/projects/view/<project>/aivisibility  2. DevTools (F12) > Console, paste this file, Enter.
   3. When it says so, click any date option on the page (e.g. "Last 7 days"). It then copies a compact JSON to your clipboard.
   4. Paste that JSON into the ClarityAI tab, column B, in a new row (column A = today's date).
   Uses the same dashboard queries the page itself sends (undocumented, so Clarity may change them). */
function summarizeAI(raw) {
  var cnt = (raw.count || {}).aiPageRequestsCount || {}, cov = (raw.coverage || {}).uniqueHtmlPathCoverageCount || {};
  var ops = ((raw.byOperator || {}).aiTrafficCrawlers || []).map(function (o) {
    return { name: o.label, count: o.count, agents: (o.items || []).map(function (n, i) { return { name: n, count: (o.itemCounts || [])[i], category: (o.botCategory || [])[i] }; }) };
  });
  return {
    requests: cnt.scopedRequests, allRequests: cnt.allTrafficRequests, uniquePages: cov.uniqueScopedHtmlPaths, uniqueAllPages: cov.uniqueAllTrafficHtmlPaths,
    robotsViolations: ((raw.violations || {}).aiRobotsViolations || {}).robotsViolationRequests,
    operators: ops, categories: ((raw.byCategory || {}).aiTrafficCrawlers || []).map(function (c) { return { name: c.label, count: c.count }; }),
    pages: ((raw.paths || {}).pathRequests || []).slice(0, 15).map(function (p) { return { path: p.path || p.url, count: p.count, pct: p.percent }; })
  };
}
if (typeof module !== 'undefined') { module.exports = { summarizeAI: summarizeAI }; }
(async function () {
  if (typeof window === 'undefined' || typeof module !== 'undefined' && !window.__test) return;
  var PROJECT = 'z03yj9gxxz', DAYS = 7, PROVIDER = 'WordPress';   // PROVIDER = '' removes the "Provider" filter
  var EP = 'https://clarity.microsoft.com/api/v2', H = {};
  var KEEP = /^(csrf-token|x-clarity-version|x-msedge-ig)$/i, grab = function (k, v) { if (KEEP.test(k)) H[k.toLowerCase()] = v; };
  var of = window.fetch, xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.setRequestHeader;
  window.fetch = function (u, o) {
    try { var url = String(u && u.url || u); if (url.indexOf('/api/v2') > -1) { var hs = new Headers((o && o.headers) || (u && u.headers) || {}); hs.forEach(function (v, k) { grab(k, v); }); } } catch (e) {}
    return of.apply(this, arguments);
  };
  XMLHttpRequest.prototype.open = function (m, u) { this._cl = String(u).indexOf('/api/v2') > -1; return xo.apply(this, arguments); };
  XMLHttpRequest.prototype.setRequestHeader = function (k, v) { if (this._cl) grab(k, v); return xs.apply(this, arguments); };
  console.log('NOW click any date option on the page (for example "Last 7 days") so the page sends one request. Waiting up to 60 seconds...');
  for (var i = 0; i < 120 && !H['csrf-token']; i++) await new Promise(function (r) { setTimeout(r, 500); });
  window.fetch = of; XMLHttpRequest.prototype.open = xo; XMLHttpRequest.prototype.setRequestHeader = xs;
  if (!H['csrf-token']) { console.error('No request captured. Click a date option on the page, then run the snippet again.'); return; }

  var frag = function (name, field, extra) { return 'query ' + name + '($projectId: String!, $filters: String!, $isAppProject: Boolean) {\n  projectFeatures(id: $projectId) {\n    id\n    dashboard(filters: $filters, isAppProject: $isAppProject) {\n      ' + field + ' {\n        ' + extra + '\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n'; };
  var Q = {
    count: frag('getAIPageRequestsCount', 'aiPageRequestsCount', 'scopedRequests\n        allTrafficRequests'),
    violations: frag('getAIRobotsViolations', 'aiRobotsViolations', 'robotsViolationRequests'),
    coverage: frag('getUniqueHtmlPathCoverageCount', 'uniqueHtmlPathCoverageCount', 'uniqueScopedHtmlPaths\n        uniqueAllTrafficHtmlPaths'),
    crawlers: 'query getAITrafficCrawlers($projectId: String!, $filters: String!, $labelColumn: String!, $itemColumn: String!, $isAppProject: Boolean, $isAscending: Boolean) {\n  projectFeatures(id: $projectId) {\n    id\n    dashboard(filters: $filters, isAppProject: $isAppProject) {\n      aiTrafficCrawlers(labelColumn: $labelColumn, itemColumn: $itemColumn, isSortAscending: $isAscending) {\n        label\n        count\n        items\n        itemCounts\n        operatorDomain\n        botCategory\n        botDescription\n        botDefinitionsLastUpdated\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n',
    paths: 'query getAIPathRequests($projectId: String!, $filters: String!, $skip: Int, $isAppProject: Boolean, $customFilter: String, $isAscending: Boolean, $groupByContentType: Boolean) {\n  projectFeatures(id: $projectId) {\n    id\n    dashboard(filters: $filters, isAppProject: $isAppProject) {\n      pathRequests(skip: $skip, customFilter: $customFilter, isAscending: $isAscending, groupByContentType: $groupByContentType) {\n        url\n        domain\n        path\n        count\n        contentType\n        pageTitle\n        percent\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n'
  };
  var filt = function (a, b) {
    return JSON.stringify({ operator: 'And', filters: [{ field: 'minEnqueuedTimestamp', dataType: 'Number', operator: 'Range', value: { min: a.toISOString(), max: b.toISOString() } },
      { field: 'BotType', operator: 'Equals', value: 'AIBots', dataType: 'String' }].concat(PROVIDER ? [{ dataType: 'String', operator: 'Equals', field: 'CdnProvider', value: PROVIDER }] : [], [{ field: 'pageDuration', dataType: 'Number', operator: 'Greater', value: 0 }]) });
  };
  var gql = async function (op, query, vars) {
    var r = await fetch(EP, { method: 'POST', credentials: 'include', headers: Object.assign({ accept: '*/*', 'content-type': 'application/json' }, H),
      body: JSON.stringify({ operationName: op, variables: Object.assign({ projectId: PROJECT, isAppProject: false }, vars), query: query }) });
    var j = await r.json(); if (j.errors) throw new Error(op + ': ' + JSON.stringify(j.errors).slice(0, 200)); return j.data.projectFeatures.dashboard;
  };
  var collect = async function (a, b, full) {
    var f = filt(a, b), raw = {};
    raw.count = await gql('getAIPageRequestsCount', Q.count, { filters: f });
    raw.coverage = await gql('getUniqueHtmlPathCoverageCount', Q.coverage, { filters: f });
    raw.byOperator = await gql('getAITrafficCrawlers', Q.crawlers, { filters: f, labelColumn: 'BotOperator', itemColumn: 'BotAgent', isAscending: false });
    if (full) {
      raw.violations = await gql('getAIRobotsViolations', Q.violations, { filters: f });
      raw.byCategory = await gql('getAITrafficCrawlers', Q.crawlers, { filters: f, labelColumn: 'BotCategory', itemColumn: 'BotOperator', isAscending: false });
      raw.paths = await gql('getAIPathRequests', Q.paths, { filters: f, isAscending: false, groupByContentType: false, includePageQualityIssuesSessions: false });
    }
    return summarizeAI(raw);
  };
  try {
    var end = new Date(), start = new Date(end.getTime() - DAYS * 864e5); start.setHours(0, 0, 0, 0);
    var pend = new Date(start.getTime() - 1), pstart = new Date(start.getTime() - DAYS * 864e5);
    var now = await collect(start, end, true), prev = await collect(pstart, pend, false);
    var out = JSON.stringify({ generated: new Date().toISOString(), project: PROJECT, days: DAYS, range: { min: start.toISOString(), max: end.toISOString() }, now: now, prev: { requests: prev.requests, allRequests: prev.allRequests, operators: prev.operators.map(function (o) { return { name: o.name, count: o.count }; }) } });
    try { copy(out); } catch (e) { try { await navigator.clipboard.writeText(out); } catch (e2) { console.log(out); } }
    console.log('Copied (' + out.length + ' characters). Paste into the ClarityAI tab, column B, new row.'); window.__clarityAI = out;
  } catch (e) { console.error('Failed: ' + e.message); }
})();
