
/* Clarity AI Visibility + Referrals + Topic Reports collector v5 (paste method only).
   One pasted request gives three outputs: ClarityAI (column B), AIReferrals (column B) and TopicReports (rows, paste in column A).
   1. Let the AI Visibility page load fully, with the filters you want.
   2. F12 > Console: paste this file, press Enter. A panel appears ("undefined" in the console is normal).
   3. Network tab: right-click a "v2" request whose Payload shows operationName "getAI..." > Copy > Copy as fetch (or Node.js fetch).
   4. Paste it into the panel and click "Get data".
   The date range and filters are taken from that request, so the numbers match the dashboard. */
(function () {
  if (window.__clarityAIStop) window.__clarityAIStop();

  /* ---------- panel ---------- */
  function el(tag, css, text) { var e = document.createElement(tag); e.style.cssText = css || ''; if (text) e.textContent = text; return e; }
  var BTN = 'margin:8px 8px 0 0;padding:8px 14px;border:0;border-radius:6px;background:#0E0E0F;color:#fff;cursor:pointer';
  var BOX = 'box-sizing:border-box;width:100%;margin-top:8px;font:11px monospace;border:1px solid #ccc;border-radius:6px;padding:6px;background:#fff;color:#0E0E0F';
  var panel = el('div', 'position:fixed;right:16px;bottom:16px;width:380px;max-height:85vh;overflow:auto;z-index:2147483647;background:#F0F0F0;color:#0E0E0F;border:2px solid #0E0E0F;border-radius:12px;padding:14px;font:13px/1.4 sans-serif');
  var log = el('div', 'white-space:pre-wrap;word-break:break-word', 'Paste the copied request below, then click "Get data".');
  var paste = el('textarea', BOX + ';height:70px');
  var results = el('div');
  var bGo = el('button', BTN, 'Get data'), bClose = el('button', BTN, 'Close');
  panel.append(el('strong', '', 'Clarity AI collector v5'), log, paste, results, bGo, bClose);
  document.body.appendChild(panel);
  function say(m) { log.textContent += '\n' + m; panel.scrollTop = panel.scrollHeight; }
  window.__clarityAIStop = bClose.onclick = function () { panel.remove(); };

  /* ---------- read the pasted request ---------- */
  function readRequest(t) {
    var url = (t.match(/fetch\(\s*"([^"]+)"/) || [])[1];
    if (!url) throw new Error('That is not a "Copy as fetch" snippet.');
    var opts = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
    var vars = opts.body && JSON.parse(opts.body).variables;
    if (!vars || !vars.projectId) throw new Error('Copy a "v2" request with operationName "getAI...".');
    var headers = {};
    Object.keys(opts.headers || {}).forEach(function (k) { if (!/^(content-length|cookie|host|origin|referer|user-agent|sec-|:)/i.test(k)) headers[k.toLowerCase()] = opts.headers[k]; });
    if (!vars.filters) return { url: url, headers: headers, project: vars.projectId };
    var f = JSON.parse(vars.filters), list = f.filters || [];
    if (!list.some(function (x) { return x.field === 'BotType'; })) throw new Error('That request is not from AI Visibility bot activity. Copy a "getAI..." one.');
    var range = list.filter(function (x) { return x.value && x.value.min && x.value.max; })[0];
    if (!range) throw new Error('No date range found in that request.');
    return { url: url, headers: headers, project: vars.projectId, filters: vars.filters, parsed: f, range: range.value, field: range.field };
  }
  bGo.onclick = async function () {
    log.textContent = ''; results.textContent = '';
    var req;
    try { req = readRequest(paste.value.trim()); } catch (e) { say('Paste problem: ' + e.message); return; }
    bGo.disabled = true;
    if (req.filters) { await run(req); await runReferrals(req); }
    else say('No date filters in this request, so only topic reports will be fetched.');
    await runTopics(req);
    bGo.disabled = false;
  };

  /* ---------- queries ---------- */
  function frag(name, field, extra) { return 'query ' + name + '($projectId: String!, $filters: String!, $isAppProject: Boolean) {\n projectFeatures(id: $projectId) {\n id\n dashboard(filters: $filters, isAppProject: $isAppProject) {\n ' + field + ' {\n ' + extra + '\n __typename\n }\n __typename\n }\n __typename\n }\n}\n'; }
  var Q = {
    count: ['getAIPageRequestsCount', frag('getAIPageRequestsCount', 'aiPageRequestsCount', 'scopedRequests\n allTrafficRequests')],
    violations: ['getAIRobotsViolations', frag('getAIRobotsViolations', 'aiRobotsViolations', 'robotsViolationRequests')],
    coverage: ['getUniqueHtmlPathCoverageCount', frag('getUniqueHtmlPathCoverageCount', 'uniqueHtmlPathCoverageCount', 'uniqueScopedHtmlPaths\n uniqueAllTrafficHtmlPaths')],
    crawlers: ['getAITrafficCrawlers', 'query getAITrafficCrawlers($projectId: String!, $filters: String!, $labelColumn: String!, $itemColumn: String!, $isAppProject: Boolean, $isAscending: Boolean) {\n projectFeatures(id: $projectId) {\n id\n dashboard(filters: $filters, isAppProject: $isAppProject) {\n aiTrafficCrawlers(labelColumn: $labelColumn, itemColumn: $itemColumn, isSortAscending: $isAscending) {\n label\n count\n items\n itemCounts\n operatorDomain\n botCategory\n botDescription\n botDefinitionsLastUpdated\n __typename\n }\n __typename\n }\n __typename\n }\n}\n'],
    paths: ['getAIPathRequests', 'query getAIPathRequests($projectId: String!, $filters: String!, $skip: Int, $isAppProject: Boolean, $customFilter: String, $isAscending: Boolean, $groupByContentType: Boolean) {\n projectFeatures(id: $projectId) {\n id\n dashboard(filters: $filters, isAppProject: $isAppProject) {\n pathRequests(skip: $skip, customFilter: $customFilter, isAscending: $isAscending, groupByContentType: $groupByContentType) {\n url\n domain\n path\n count\n contentType\n pageTitle\n percent\n __typename\n }\n __typename\n }\n __typename\n }\n}\n']
  };

  function summarize(raw) {
    var cnt = (raw.count || {}).aiPageRequestsCount || {}, cov = (raw.coverage || {}).uniqueHtmlPathCoverageCount || {};
    return {
      requests: cnt.scopedRequests, allRequests: cnt.allTrafficRequests, uniquePages: cov.uniqueScopedHtmlPaths, uniqueAllPages: cov.uniqueAllTrafficHtmlPaths,
      robotsViolations: ((raw.violations || {}).aiRobotsViolations || {}).robotsViolationRequests,
      operators: ((raw.byOperator || {}).aiTrafficCrawlers || []).map(function (o) { return { name: o.label, count: o.count, agents: (o.items || []).map(function (n, i) { return { name: n, count: (o.itemCounts || [])[i], category: (o.botCategory || [])[i] }; }) }; }),
      categories: ((raw.byCategory || {}).aiTrafficCrawlers || []).map(function (c) { return { name: c.label, count: c.count }; }),
      pages: ((raw.paths || {}).pathRequests || []).slice(0, 15).map(function (p) { return { path: p.path || p.url, count: p.count, pct: p.percent }; })
    };
  }

  async function send(req, op, query, variables) {
    var r = await fetch(req.url, { method: 'POST', credentials: 'include', headers: req.headers,
      body: JSON.stringify({ operationName: op, variables: Object.assign({ projectId: req.project, isAppProject: false }, variables), query: query }) });
    var text = await r.text(), j;
    try { j = JSON.parse(text); } catch (e) { throw new Error('HTTP ' + r.status + ', not JSON'); }
    if (j.errors || !j.data) throw new Error('HTTP ' + r.status + ': ' + JSON.stringify(j.errors || j).slice(0, 200));
    return j.data.projectFeatures.dashboard;
  }
  function show(label, json, file) {
    var box = el('textarea', BOX + ';height:60px'); box.readOnly = true; box.value = json;
    var copyB = el('button', BTN, 'Copy ' + label), saveB = el('button', BTN, 'Download');
    copyB.onclick = function () { navigator.clipboard.writeText(json).then(function () { say(label + ' copied.'); }, function () { box.select(); document.execCommand('copy'); say(label + ' copied.'); }); };
    saveB.onclick = function () { var a = el('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = file + '-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); };
    results.appendChild(box); results.appendChild(copyB); results.appendChild(saveB);
  }

  async function run(req) {
    var failed = false;
    async function gql(key, filters, extra) {
      var op = Q[key][0];
      try { return await send(req, op, Q[key][1], Object.assign({ filters: filters }, extra)); }
      catch (e) { failed = true; say(op + ' failed: ' + e.message); return null; }
    }
    async function collect(filters, full) {
      var raw = {};
      raw.count = await gql('count', filters);
      raw.coverage = await gql('coverage', filters);
      raw.byOperator = await gql('crawlers', filters, { labelColumn: 'BotOperator', itemColumn: 'BotAgent', isAscending: false });
      if (full) {
        raw.violations = await gql('violations', filters);
        raw.byCategory = await gql('crawlers', filters, { labelColumn: 'BotCategory', itemColumn: 'BotOperator', isAscending: false });
        raw.paths = await gql('paths', filters, { isAscending: false, groupByContentType: false });
      }
      return summarize(raw);
    }
    try {
      var start = new Date(req.range.min), end = new Date(req.range.max), len = end - start;
      var days = Math.round(len / 864e5);
      say('Range from your request: ' + start.toLocaleString() + ' to ' + end.toLocaleString());
      var now = await collect(req.filters, true);
      var before = JSON.parse(req.filters);
      before.filters.forEach(function (x) { if (x.field === req.field) x.value = { min: new Date(start - len - 1).toISOString(), max: new Date(start - 1).toISOString() }; });
      var prev = await collect(JSON.stringify(before), false);
      if (failed) { say('\nNot exporting incomplete visibility data. Copy a fresh request and try again.'); return; }
      var result = { generated: new Date().toISOString(), project: req.project, days: days, range: { min: start.toISOString(), max: end.toISOString() },
        filters: req.parsed.filters.filter(function (x) { return x.field !== req.field; }).map(function (x) { return x.field + '=' + x.value; }),
        now: now, prev: { requests: prev.requests, allRequests: prev.allRequests, operators: prev.operators.map(function (o) { return { name: o.name, count: o.count }; }) } };
      var json = JSON.stringify(result); window.__clarityAI = json;
      show('Visibility JSON', json, 'clarity-ai');
      say('Visibility: ' + now.requests + ' AI requests over ' + days + ' days.');
    } catch (e) { say('Failed: ' + e.message); }
  }

  /* ---------- referrals ---------- */
  var RQ = {
    metrics: 'query getAIInfoBannerMetrics($projectId: String!, $filters: String!, $isAppProject: Boolean) {\n  projectFeatures(id: $projectId) {\n    id\n    dashboard(filters: $filters, isAppProject: $isAppProject) {\n      aiInfoMetrics {\n        queryVolume\n        citedInQueryCount\n        citationRate\n        pageCitationsCount\n        aiReferredTraffic {\n          sessions\n          percent\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n',
    topUsers: 'query getTopUsers($projectId: String!, $filters: String, $skip: Int, $limit: Int, $isAppProject: Boolean, $isAscending: Boolean, $includePageQualityIssuesSessions: Boolean) {\n  projectFeatures(id: $projectId) {\n    id\n    dashboard(filters: $filters, isAppProject: $isAppProject, includePageQualityIssuesSessions: $includePageQualityIssuesSessions) {\n      topUsers(skip: $skip, limit: $limit, isSortAscending: $isAscending) {\n        item\n        count\n        userCountry\n        userDevice\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n',
    sources: 'query getAggregatedTopMetrics($projectId: String!, $filters: String, $skip: Int, $isAppProject: Boolean, $limit: Int, $includePageQualityIssuesSessions: Boolean) {\n  projectFeatures(id: $projectId) {\n    id\n    dashboard(filters: $filters, isAppProject: $isAppProject, includePageQualityIssuesSessions: $includePageQualityIssuesSessions) {\n      aggregatedSources(skip: $skip, limit: $limit) {\n        item\n        count\n        isAggregated\n        sourceInfo {\n          item\n          count\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n'
  };

  function summarizeReferrals(raw) {
    var m = (raw.metrics || {}).aiInfoMetrics || {}, art = m.aiReferredTraffic || {};
    var users = (raw.topUsers || {}).topUsers || [], sources = (raw.sources || {}).aggregatedSources || [];
    var byDevice = {}, byCountry = {};
    users.forEach(function (u) {
      var d = u.userDevice || 'Unknown', c = u.userCountry || 'Unknown';
      byDevice[d] = (byDevice[d] || 0) + (u.count || 1);
      byCountry[c] = (byCountry[c] || 0) + (u.count || 1);
    });
    return {
      sessions: art.sessions, percent: art.percent, queryVolume: m.queryVolume, citedInQueryCount: m.citedInQueryCount,
      citationRate: m.citationRate, pageCitationsCount: m.pageCitationsCount, byDevice: byDevice, byCountry: byCountry,
      topUsers: users.slice(0, 20).map(function (u) { return { id: u.item, count: u.count, country: u.userCountry, device: u.userDevice }; }),
      sources: sources.map(function (s) { return { name: s.item, count: s.count, domains: (s.sourceInfo || []).map(function (d) { return { name: d.item, count: d.count }; }) }; })
    };
  }

  async function runReferrals(req) {
    function filt(min, max, aiChannel) {
      var filters = [
        { field: req.field, dataType: 'Number', operator: 'Range', value: { min: min.toISOString(), max: max.toISOString() } },
        { field: 'pageDuration', dataType: 'Number', operator: 'Greater', value: 0 }
      ];
      if (aiChannel) filters.push({ operator: 'Or', filters: ['PaidAIPlatform', 'AIPlatform'].map(function (v) { return { field: 'Channel', dataType: 'String', operator: 'Equals', value: v }; }) });
      return JSON.stringify({ operator: 'And', filters: filters });
    }
    async function collect(min, max, full) {
      var raw = {};
      raw.metrics = await send(req, 'getAIInfoBannerMetrics', RQ.metrics, { filters: filt(min, max, false) });
      if (full) {
        var ai = filt(min, max, true);
        raw.topUsers = await send(req, 'getTopUsers', RQ.topUsers, { filters: ai, skip: 0, limit: 50, isAscending: false, includePageQualityIssuesSessions: false });
        raw.sources = await send(req, 'getAggregatedTopMetrics', RQ.sources, { filters: ai, skip: 0, limit: 12, includePageQualityIssuesSessions: false });
      }
      return summarizeReferrals(raw);
    }
    try {
      say('Fetching referrals...');
      var start = new Date(req.range.min), end = new Date(req.range.max), len = end - start;
      var days = Math.round(len / 864e5);
      var now = await collect(start, end, true);
      var prev = await collect(new Date(start - len - 1), new Date(start - 1), false);
      var last30 = await collect(new Date(end - 30 * 864e5), end, true);
      var json = JSON.stringify({ type: 'ai_referrals', generated: new Date().toISOString(), project: req.project, days: days,
        range: { min: start.toISOString(), max: end.toISOString() }, now: now, prev: { sessions: prev.sessions, percent: prev.percent },
        last30: { sessions: last30.sessions, percent: last30.percent, byDevice: last30.byDevice, byCountry: last30.byCountry, sources: last30.sources } });
      window.__clarityAIReferrals = json;
      show('Referrals JSON', json, 'clarity-referrals');
      say('Referrals: ' + now.sessions + ' AI sessions over ' + days + ' days, ' + last30.sessions + ' over 30.');
    } catch (e) { say('Referrals failed: ' + e.message); }
  }

  /* ---------- topic reports ---------- */
  function tq(op, args, field, body, decl) {
    return 'query ' + op + '($projectId: String!' + (decl || '') + ') { projectFeatures(id: $projectId) { id dashboard { aiEconomy { ' + field + args + ' { ' + body + ' } } } } }';
  }
  var RUN_DECL = ', $topicId: String!, $runId: String', RUN_ARGS = '(topicId: $topicId, runId: $runId)';
  var CV_DECL = RUN_DECL + ', $competitorsVersion: Int', CV_ARGS = '(topicId: $topicId, runId: $runId, competitorsVersion: $competitorsVersion)';
  var TQ = {
    topics: ['getSimulationTopics', tq('getSimulationTopics', '', 'simulationTopics', 'topicId topicName userApproved questions { text } reports { runId topicVersion citationRate competitiveShare createdAt status completedTaskPercentage }')],
    metrics: ['getSimulationMetrics', tq('getSimulationMetrics', CV_ARGS, 'simulationMetrics', 'answerCount citationRate competitiveShare citationCount citedPageCount avgContentAttribution avgAnswerContribution totalCitationCount', CV_DECL)],
    domains: ['getSimulationDomainMetrics', tq('getSimulationDomainMetrics', CV_ARGS, 'simulationDomainMetrics', 'rank totalCitationsCount domains { citationDomain answerCount citationCount citedPageCount avgContentAttribution avgAnswerContribution ownedBy }', CV_DECL)],
    opportunities: ['getSimulationContentOpportunities', tq('getSimulationContentOpportunities', RUN_ARGS, 'simulationContentOpportunities', 'label insights coveredByDomains', RUN_DECL)],
    strengths: ['getSimulationContentStrengths', tq('getSimulationContentStrengths', RUN_ARGS, 'simulationContentStrengths', 'label rationale memberUrls', RUN_DECL)]
  };
  var COMPETITORS = 'query getCompetitors($projectId: String!) { competitorAnalysis(projectId: $projectId) { competitors { domains { domain } } } }';

  async function post(req, op, query, variables) {
    var r = await fetch(req.url, { method: 'POST', credentials: 'include', headers: req.headers,
      body: JSON.stringify({ operationName: op, variables: Object.assign({ projectId: req.project }, variables), query: query }) });
    var text = await r.text(), j;
    try { j = JSON.parse(text); } catch (e) { throw new Error('HTTP ' + r.status + ', not JSON'); }
    if (j.errors || !j.data) throw new Error('HTTP ' + r.status + ': ' + JSON.stringify(j.errors || j).slice(0, 200));
    return j.data;
  }
  function when(x) { return new Date(/^\d+$/.test(x) ? Number(x) : x).getTime() || 0; }

  async function runTopics(req) {
    async function get(key, vars, errors) {
      var op = TQ[key][0];
      try {
        var data = (await post(req, op, TQ[key][1], vars)).projectFeatures.dashboard.aiEconomy;
        return data[Object.keys(data).filter(function (k) { return k !== '__typename'; })[0]];
      } catch (e) { errors.push(op + ': ' + e.message); say(op + ' failed: ' + e.message); return null; }
    }
    try {
      say('Fetching topic reports...');
      var errs = [], topics = await get('topics', {}, errs);
      if (!topics) return;
      var competitors = [];
      try { competitors = ((await post(req, 'getCompetitors', COMPETITORS, {})).competitorAnalysis.competitors.domains || []).map(function (d) { return d.domain; }); }
      catch (e) { say('getCompetitors failed: ' + e.message); }
      var today = new Date().toLocaleDateString('en-CA'), records = [];
      for (var i = 0; i < topics.length; i++) {
        var t = topics[i];
        var all = (t.reports || []).slice().sort(function (a, b) { return when(b.createdAt) - when(a.createdAt); });
        var done = all.filter(function (x) { return Number(x.completedTaskPercentage) >= 100 || /complete|succe/i.test(x.status); });
        var latest = done[0] || all[0];
        if (!latest) { say(t.topicName + ': no report yet, skipped.'); continue; }
        var errors = [], vars = { topicId: t.topicId, runId: latest.runId }, cv = Object.assign({ competitorsVersion: 0 }, vars);
        var metrics = await get('metrics', cv, errors);
        var dom = (await get('domains', cv, errors)) || {};
        var opps = await get('opportunities', vars, errors);
        var strengths = await get('strengths', vars, errors);
        var prevRun = done[1];
        var prev = prevRun ? await get('metrics', { topicId: t.topicId, runId: prevRun.runId, competitorsVersion: 0 }, errors) : null;
        var domains = (dom.domains || []).slice().sort(function (a, b) { return b.citationCount - a.citationCount; });
        var categories = {};
        domains.forEach(function (d) { var k = d.ownedBy || 'Unknown'; categories[k] = (categories[k] || 0) + d.citationCount; });
        /* keep the top 25 plus every domain that is yours or a competitor's */
        var kept = domains.filter(function (d, n) { return n < 25 || !/other/i.test(d.ownedBy || 'other'); });
        records.push({
          type: 'ai_topic', captured: today, project: req.project, topicId: t.topicId, topic: t.topicName,
          runId: latest.runId, runDate: new Date(when(latest.createdAt)).toISOString(), status: latest.status,
          questions: (t.questions || []).map(function (q) { return q.text; }),
          metrics: metrics, previous: prev ? { runId: prevRun.runId, runDate: new Date(when(prevRun.createdAt)).toISOString(), metrics: prev } : null,
          history: done.slice(0, 12).map(function (x) { return { date: new Date(when(x.createdAt)).toISOString().slice(0, 10), citationRate: x.citationRate, competitiveShare: x.competitiveShare }; }),
          rank: dom.rank, totalCitations: dom.totalCitationsCount, domainCount: domains.length, categories: categories, domains: kept,
          competitors: competitors, opportunities: opps, strengths: strengths, errors: errors
        });
        say(t.topicName + ': report of ' + records[records.length - 1].runDate.slice(0, 10) + (errors.length ? ' (with errors)' : ' OK'));
      }
      if (!records.length) return;
      /* one row per topic: captured date, report date, topic, runId, JSON */
      var rows = records.map(function (r) {
        var j = JSON.stringify(r);
        if (j.length > 49000) say('WARNING: ' + r.topic + ' is ' + j.length + ' characters, over the Sheets cell limit.');
        return [r.captured, r.runDate.slice(0, 10), r.topic.replace(/\s+/g, ' '), r.runId, j].join('\t');
      }).join('\n');
      window.__clarityAITopics = records;
      show('Topic rows', rows, 'clarity-topics');
      say('Topics done: ' + records.length + ' report(s).');
    } catch (e) { say('Topics failed: ' + e.message); }
  }
})();
