/* Clarity AI Referrals + Citations + Sources collector.
   Runs in YOUR logged-in browser tab; nothing is stored or sent anywhere except the clipboard.

   1. Open the Clarity project dashboard (or AI Visibility) for project z03yj9gxxz.
      Suggested URL with AI channel filter already applied:
      https://clarity.microsoft.com/projects/view/z03yj9gxxz/dashboard?date=Last+7+days&Channel=PaidAIPlatform%2CAIPlatform
   2. DevTools (F12) > Console, paste this entire file, Enter.
   3. When it says so, click any date option on the page (e.g. "Last 7 days") so the page
      fires one request and we can capture the CSRF token. Waiting up to 60 seconds.
   4. It copies a compact JSON to your clipboard.
   5. Paste that JSON into the AIReferrals tab, column B, new row (column A = today's date).

   Uses the same dashboard GraphQL queries the page itself sends (undocumented; Clarity may change them).
*/
function summarizeReferrals(raw) {
  var m = (raw.metrics || {}).aiInfoMetrics || {};
  var art = m.aiReferredTraffic || {};
  var users = (raw.topUsers || {}).topUsers || [];
  var sources = (raw.sources || {}).aggregatedSources || [];
  var byDevice = {}, byCountry = {};
  users.forEach(function (u) {
    var d = u.userDevice || 'Unknown';
    var c = u.userCountry || 'Unknown';
    byDevice[d] = (byDevice[d] || 0) + (u.count || 1);
    byCountry[c] = (byCountry[c] || 0) + (u.count || 1);
  });
  return {
    sessions: art.sessions,
    percent: art.percent,
    queryVolume: m.queryVolume,
    citedInQueryCount: m.citedInQueryCount,
    citationRate: m.citationRate,
    pageCitationsCount: m.pageCitationsCount,
    byDevice: byDevice,
    byCountry: byCountry,
    topUsers: users.slice(0, 20).map(function (u) {
      return { id: u.item, count: u.count, country: u.userCountry, device: u.userDevice };
    }),
    sources: sources.map(function (s) {
      return {
        name: s.item,
        count: s.count,
        domains: (s.sourceInfo || []).map(function (d) {
          return { name: d.item, count: d.count };
        })
      };
    })
  };
}
if (typeof module !== 'undefined') { module.exports = { summarizeReferrals: summarizeReferrals }; }
(async function () {
  if (typeof window === 'undefined' || (typeof module !== 'undefined' && !window.__test)) return;

  var PROJECT = 'z03yj9gxxz';
  var DAYS = 7;
  var DAYS30 = 30;
  var EP = 'https://clarity.microsoft.com/api/v2';
  var H = {};
  var KEEP = /^(csrf-token|x-clarity-version|x-msedge-ig)$/i;
  var grab = function (k, v) { if (KEEP.test(k)) H[k.toLowerCase()] = v; };

  // Capture auth headers from the next dashboard API call
  var of = window.fetch;
  var xo = XMLHttpRequest.prototype.open;
  var xs = XMLHttpRequest.prototype.setRequestHeader;
  window.fetch = function (u, o) {
    try {
      var url = String((u && u.url) || u);
      if (url.indexOf('/api/v2') > -1) {
        var hs = new Headers((o && o.headers) || (u && u.headers) || {});
        hs.forEach(function (v, k) { grab(k, v); });
      }
    } catch (e) {}
    return of.apply(this, arguments);
  };
  XMLHttpRequest.prototype.open = function (m, u) {
    this._cl = String(u).indexOf('/api/v2') > -1;
    return xo.apply(this, arguments);
  };
  XMLHttpRequest.prototype.setRequestHeader = function (k, v) {
    if (this._cl) grab(k, v);
    return xs.apply(this, arguments);
  };

  console.log('NOW click any date option on the page (e.g. "Last 7 days") so the page sends one request. Waiting up to 60 seconds...');
  for (var i = 0; i < 120 && !H['csrf-token']; i++) {
    await new Promise(function (r) { setTimeout(r, 500); });
  }
  window.fetch = of;
  XMLHttpRequest.prototype.open = xo;
  XMLHttpRequest.prototype.setRequestHeader = xs;

  if (!H['csrf-token']) {
    console.error('No request captured. Click a date option on the page, then run the snippet again.');
    return;
  }

  // Filters: date range + (optionally) AI channel. pageDuration > 0 mirrors the real UI.
  function filt(minIso, maxIso, withAiChannel) {
    var filters = [
      {
        field: 'minEnqueuedTimestamp',
        dataType: 'Number',
        operator: 'Range',
        value: { min: minIso, max: maxIso }
      },
      {
        field: 'pageDuration',
        dataType: 'Number',
        operator: 'Greater',
        value: 0
      }
    ];
    if (withAiChannel) {
      filters.push({
        operator: 'Or',
        filters: [
          { field: 'Channel', dataType: 'String', operator: 'Equals', value: 'PaidAIPlatform' },
          { field: 'Channel', dataType: 'String', operator: 'Equals', value: 'AIPlatform' }
        ]
      });
    }
    return JSON.stringify({ operator: 'And', filters: filters });
  }

  var Q = {
    metrics: 'query getAIInfoBannerMetrics($projectId: String!, $filters: String!, $isAppProject: Boolean) {\n  projectFeatures(id: $projectId) {\n    id\n    dashboard(filters: $filters, isAppProject: $isAppProject) {\n      aiInfoMetrics {\n        queryVolume\n        citedInQueryCount\n        citationRate\n        pageCitationsCount\n        aiReferredTraffic {\n          sessions\n          percent\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n',
    topUsers: 'query getTopUsers($projectId: String!, $filters: String, $skip: Int, $limit: Int, $isAppProject: Boolean, $isAscending: Boolean, $includePageQualityIssuesSessions: Boolean) {\n  projectFeatures(id: $projectId) {\n    id\n    dashboard(filters: $filters, isAppProject: $isAppProject, includePageQualityIssuesSessions: $includePageQualityIssuesSessions) {\n      topUsers(skip: $skip, limit: $limit, isSortAscending: $isAscending) {\n        item\n        count\n        userCountry\n        userDevice\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n',
    sources: 'query getAggregatedTopMetrics($projectId: String!, $filters: String, $skip: Int, $isAppProject: Boolean, $limit: Int, $includePageQualityIssuesSessions: Boolean) {\n  projectFeatures(id: $projectId) {\n    id\n    dashboard(filters: $filters, isAppProject: $isAppProject, includePageQualityIssuesSessions: $includePageQualityIssuesSessions) {\n      aggregatedSources(skip: $skip, limit: $limit) {\n        item\n        count\n        isAggregated\n        sourceInfo {\n          item\n          count\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n'
  };

  async function gql(op, query, vars) {
    var r = await fetch(EP, {
      method: 'POST',
      credentials: 'include',
      headers: Object.assign({ accept: '*/*', 'content-type': 'application/json' }, H),
      body: JSON.stringify({
        operationName: op,
        variables: Object.assign({ projectId: PROJECT, isAppProject: false }, vars),
        query: query
      })
    });
    var j = await r.json();
    if (j.errors) throw new Error(op + ': ' + JSON.stringify(j.errors).slice(0, 300));
    return j.data.projectFeatures.dashboard;
  }

  async function collect(start, end, full) {
    var fNoChannel = filt(start.toISOString(), end.toISOString(), false);
    var fAi = filt(start.toISOString(), end.toISOString(), true);
    var raw = {};
    // Metrics (citations + AI-referred sessions)
    raw.metrics = await gql('getAIInfoBannerMetrics', Q.metrics, { filters: fNoChannel });
    if (full) {
      // Top users under AI Platform / Paid AI Platform channels
      raw.topUsers = await gql('getTopUsers', Q.topUsers, {
        filters: fAi,
        skip: 0,
        limit: 50,
        isAscending: false,
        includePageQualityIssuesSessions: false
      });
      // Aggregated referral sources (ChatGPT, Perplexity, etc.)
      raw.sources = await gql('getAggregatedTopMetrics', Q.sources, {
        filters: fAi,
        skip: 0,
        limit: 12,
        includePageQualityIssuesSessions: false
      });
    }
    return summarizeReferrals(raw);
  }

  try {
    var end = new Date();
    var start = new Date(end.getTime() - DAYS * 864e5);
    start.setHours(0, 0, 0, 0);

    var pend = new Date(start.getTime() - 1);
    var pstart = new Date(start.getTime() - DAYS * 864e5);

    var end30 = end;
    var start30 = new Date(end.getTime() - DAYS30 * 864e5);
    start30.setHours(0, 0, 0, 0);

    var now = await collect(start, end, true);
    var prev = await collect(pstart, pend, false);
    var last30 = await collect(start30, end30, true);

    var out = JSON.stringify({
      type: 'ai_referrals',
      generated: new Date().toISOString(),
      project: PROJECT,
      days: DAYS,
      range: { min: start.toISOString(), max: end.toISOString() },
      now: now,
      prev: { sessions: prev.sessions, percent: prev.percent },
      last30: {
        sessions: last30.sessions,
        percent: last30.percent,
        byDevice: last30.byDevice,
        byCountry: last30.byCountry,
        sources: last30.sources
      }
    });

    try { copy(out); } catch (e) {
      try { await navigator.clipboard.writeText(out); } catch (e2) { console.log(out); }
    }
    console.log('Copied (' + out.length + ' characters). Paste into the AIReferrals tab, column B, new row (column A = date).');
    window.__clarityAIReferrals = out;
  } catch (e) {
    console.error('Failed: ' + e.message);
  }
})();