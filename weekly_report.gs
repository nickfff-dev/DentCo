/**
 * DentCo weekly AI visibility report. Free: Google Apps Script bound to a Google Sheet. No external APIs.
 *
 * ClarityAI tab:   paste the output of clarity_ai_snippet.js into B1. It is flattened into dated rows below and B1 clears.
 * AIReferrals tab: paste the output of clarity_ai_referrals_snippet.js into B1. Same behavior.
 * Both tabs share one tidy layout (row 3 = headers, data from row 4):
 *   week | period | section | name | parent | value | detail
 * DASHBOARD reads these tabs with formulas; the script never writes to it.
 * PathCategories tab: path -> Content Category. New crawled pages are added with a blank category.
 * AI_Check tab: manual answer checks. The report emails every Wednesday 11am. Menu: "DentCo report".
 */
var TO_DEFAULT = 'brianjjump@gmail.com';

var PASTE_LABEL = 'PASTE JSON \u2192';
var DATA_ROW0 = 4;
var DATA_COLS = 7;
var DATA_HEAD = ['week', 'period', 'section', 'name', 'parent', 'value', 'detail'];

/* ---------------- pure helpers ---------------- */
function esc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function pct_(a, b) { return b ? Math.round(100 * a / b) + '%' : 'n/a'; }
function num_(v) { return v == null ? 'n/a' : String(v); }
function delta_(a, b, digits) { if (a == null || b == null || isNaN(a) || isNaN(b)) return ''; var d = a - b; return ' (' + (d > 0 ? '+' : '') + d.toFixed(digits || 0) + ' vs last week)'; }
function isNum_(c) { return typeof c === 'number' || /^[-+]?[\d,]*\.?\d+%?$/.test(String(c == null ? '' : c).trim()); }
function table_(head, rows) {
  var num = head.map(function (h, i) {
    return rows.length > 0 && rows.every(function (r) { var c = r[i]; return c === '' || c == null || c === 'n/a' || isNum_(c); });
  });
  var th = head.map(function (h, i) {
    return '<th style="text-align:' + (num[i] ? 'right' : 'left') + ';padding:7px 10px;background:#1f3a8a;color:#ffffff;font-weight:600;font-size:13px">' + esc_(h) + '</th>';
  }).join('');
  var tr = rows.map(function (r, ri) {
    return '<tr style="background:' + (ri % 2 ? '#f5f7fb' : '#ffffff') + '">' + r.map(function (c, i) {
      return '<td style="text-align:' + (num[i] ? 'right' : 'left') + ';padding:6px 10px;border-bottom:1px solid #e3e8f2;font-size:13px;color:#222222">' + esc_(c) + '</td>';
    }).join('') + '</tr>';
  }).join('');
  return '<table style="border-collapse:collapse;width:100%;margin:6px 0 14px;border:1px solid #d9e2f5"><tr>' + th + '</tr>' + tr + '</table>';
}
function kpiStrip_(items) {
  return '<table role="presentation" style="border-collapse:separate;border-spacing:8px 0;width:100%;margin:8px 0 12px"><tr>' +
    items.map(function (k) {
      return '<td style="width:25%;vertical-align:top;background:#f3f6fd;border:1px solid #d9e2f5;padding:10px 12px">' +
        '<div style="font-size:11px;color:#555555;text-transform:uppercase;letter-spacing:0.4px">' + esc_(k[0]) + '</div>' +
        '<div style="font-size:24px;font-weight:bold;color:#1f3a8a;line-height:1.3">' + esc_(k[1]) + '</div>' +
        '<div style="font-size:12px;color:#666666">' + esc_(k[2] || '') + '</div></td>';
    }).join('') + '</tr></table>';
}
function dateKey_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return v.getFullYear() + '-' + p(v.getMonth() + 1) + '-' + p(v.getDate());
  }
  return String(v == null ? '' : v).trim().slice(0, 10);
}

/* ---------------- JSON -> rows (flatten) ---------------- */
function rowAdder_(week) {
  var rows = [];
  return {
    rows: rows,
    add: function (period, section, name, parent, value, detail) {
      rows.push([week, period, section, String(name == null ? '' : name), parent == null ? '' : String(parent),
                 value == null ? '' : value, detail == null ? '' : detail]);
    }
  };
}
function metaRows_(j, add) {
  add('meta', 'meta', 'project', '', '', j.project);
  add('meta', 'meta', 'days', '', '', j.days);
  add('meta', 'meta', 'generated', '', '', j.generated);
  add('meta', 'meta', 'range_min', '', '', j.range && j.range.min);
  add('meta', 'meta', 'range_max', '', '', j.range && j.range.max);
}

/** Bot traffic JSON (clarity_ai_snippet.js) -> rows. */
function flattenCrawl_(j, week) {
  var o = rowAdder_(week), add = o.add;
  metaRows_(j, add);
  ['now', 'prev'].forEach(function (p) {
    var s = j[p];
    if (!s) return;
    ['requests', 'allRequests', 'uniquePages', 'uniqueAllPages', 'robotsViolations'].forEach(function (k) {
      if (s[k] != null) add(p, 'summary', k, '', s[k], '');
    });
    (s.operators || []).forEach(function (op) {
      add(p, 'operator', op.name, '', op.count, '');
      (op.agents || []).forEach(function (a) { add(p, 'agent', a.name, op.name, a.count, a.category); });
    });
    (s.categories || []).forEach(function (c) { add(p, 'category', c.name, '', c.count, ''); });
    (s.pages || []).forEach(function (x) { add(p, 'page', x.path, '', x.count, x.pct); });
  });
  return o.rows;
}

/** AI referrals JSON (clarity_ai_referrals_snippet.js) -> rows. */
function flattenRefs_(j, week) {
  var o = rowAdder_(week), add = o.add;
  metaRows_(j, add);
  ['now', 'prev', 'last30'].forEach(function (p) {
    var s = j[p];
    if (!s) return;
    ['sessions', 'percent', 'queryVolume', 'citedInQueryCount', 'citationRate', 'pageCitationsCount'].forEach(function (k) {
      if (k in s) add(p, 'summary', k, '', s[k], '');
    });
    Object.keys(s.byDevice || {}).forEach(function (k) { add(p, 'device', k, '', s.byDevice[k], ''); });
    Object.keys(s.byCountry || {}).forEach(function (k) { add(p, 'country', k, '', s.byCountry[k], ''); });
    (s.topUsers || []).forEach(function (u) { add(p, 'user', u.id, u.country, u.count, u.device); });
    (s.sources || []).forEach(function (src) {
      add(p, 'source', src.name, '', src.count, '');
      (src.domains || []).forEach(function (d) { add(p, 'domain', d.name, src.name, d.count, ''); });
    });
  });
  return o.rows;
}

/* ---------------- rows -> JSON-like objects (rebuild) ---------------- */
function v_(x) { return (x === '' || x == null) ? null : (isNaN(Number(x)) ? x : Number(x)); }

/** Group sheet rows by week. Skips the paste row, instructions and header automatically. */
function rowsByWeek_(values) {
  var m = {};
  values.forEach(function (r) {
    var k = dateKey_(r[0]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !String(r[2] == null ? '' : r[2]).trim()) return;
    (m[k] = m[k] || []).push(r);
  });
  return m;
}
function metaVal_(rows, name) {
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][1]) === 'meta' && String(rows[i][3]) === name) return String(rows[i][6] == null ? '' : rows[i][6]);
  }
  return '';
}

function snapCrawl_(rows, period) {
  var s = { operators: [], categories: [], pages: [] }, ops = {}, any = false;
  rows.forEach(function (r) {
    if (String(r[1]) !== period) return;
    var sec = String(r[2]), name = String(r[3]), val = v_(r[5]);
    if (sec === 'summary') { s[name] = val; any = true; }
    else if (sec === 'operator') { var o = { name: name, count: val, agents: [] }; ops[name] = o; s.operators.push(o); any = true; }
    else if (sec === 'category') { s.categories.push({ name: name, count: val }); any = true; }
    else if (sec === 'page') { s.pages.push({ path: name, count: val, pct: v_(r[6]) }); any = true; }
  });
  rows.forEach(function (r) {
    if (String(r[1]) !== period || String(r[2]) !== 'agent') return;
    var o = ops[String(r[4])];
    if (o) o.agents.push({ name: String(r[3]), count: v_(r[5]), category: String(r[6] == null ? '' : r[6]) });
  });
  return any ? s : null;
}

function snapRefs_(rows, period) {
  var s = { byDevice: {}, byCountry: {}, topUsers: [], sources: [] }, src = {}, any = false;
  rows.forEach(function (r) {
    if (String(r[1]) !== period) return;
    var sec = String(r[2]), name = String(r[3]), val = v_(r[5]);
    if (sec === 'summary') { s[name] = val; any = true; }
    else if (sec === 'device') { s.byDevice[name] = val; any = true; }
    else if (sec === 'country') { s.byCountry[name] = val; any = true; }
    else if (sec === 'user') { s.topUsers.push({ id: name, country: String(r[4]), count: val, device: String(r[6] == null ? '' : r[6]) }); any = true; }
    else if (sec === 'source') { var o = { name: name, count: val, domains: [] }; src[name] = o; s.sources.push(o); any = true; }
  });
  rows.forEach(function (r) {
    if (String(r[1]) !== period || String(r[2]) !== 'domain') return;
    var o = src[String(r[4])];
    if (o) o.domains.push({ name: String(r[3]), count: v_(r[5]) });
  });
  return any ? s : null;
}

/**
 * Latest week of bot traffic from the ClarityAI tab.
 * Returns { date, crawl, prevCrawl, bad }. prevCrawl = the previous chronological week, for WoW deltas.
 */
function pickLatestCrawl_(values) {
  var m = rowsByWeek_(values);
  var keys = Object.keys(m).filter(function (k) {
    return m[k].some(function (r) { return String(r[1]) === 'now' && String(r[2]) === 'operator'; });
  }).sort();
  if (!keys.length) return { date: null, crawl: null, prevCrawl: null, bad: 0 };
  var k = keys[keys.length - 1], pk = keys.length > 1 ? keys[keys.length - 2] : null;
  return {
    date: k,
    crawl: { range: { max: metaVal_(m[k], 'range_max') }, now: snapCrawl_(m[k], 'now'), prev: snapCrawl_(m[k], 'prev') },
    prevCrawl: pk ? { now: snapCrawl_(m[pk], 'now') } : null,
    bad: 0
  };
}

/** Referrals for preferDate (the crawl week) if present, otherwise the latest week. */
function pickLatestRefs_(values, preferDate) {
  var m = rowsByWeek_(values);
  var keys = Object.keys(m).filter(function (k) {
    return m[k].some(function (r) { return String(r[1]) === 'now' && String(r[2]) === 'summary'; });
  }).sort();
  if (!keys.length) return { refs: null, bad: 0 };
  var k = (preferDate && keys.indexOf(preferDate) >= 0) ? preferDate : keys[keys.length - 1];
  return {
    refs: {
      range: { max: metaVal_(m[k], 'range_max') },
      now: snapRefs_(m[k], 'now'), prev: snapRefs_(m[k], 'prev'), last30: snapRefs_(m[k], 'last30')
    },
    bad: 0
  };
}

/** rows: [[week, query, platform, mentioned, cited, competitors, notes], ...] */
function summarizeAI_(rows) {
  var weeks = rows.map(function (r) { return String(r[0]); }).filter(String).sort();
  if (!weeks.length) return null;
  var week = weeks[weeks.length - 1], plat = {}, comp = {};
  rows.filter(function (r) { return String(r[0]) === week; }).forEach(function (r) {
    var yn = String(r[3]).trim().toUpperCase().charAt(0);
    if (yn !== 'Y' && yn !== 'N') return;
    var p = String(r[2]);
    plat[p] = plat[p] || { answered: 0, mentioned: 0, cited: 0 };
    plat[p].answered++;
    if (yn === 'Y') plat[p].mentioned++;
    if (String(r[4]).trim().toUpperCase().charAt(0) === 'Y') plat[p].cited++;
    String(r[5] || '').split(/[,;]/).forEach(function (c) {
      c = c.trim();
      if (c) { var k = c.toLowerCase(); comp[k] = comp[k] || { name: c, n: 0 }; comp[k].n++; }
    });
  });
  return {
    week: week,
    platforms: Object.keys(plat).map(function (p) {
      return { name: p, answered: plat[p].answered, mentioned: plat[p].mentioned, cited: plat[p].cited };
    }),
    competitors: Object.keys(comp).map(function (k) { return comp[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8)
  };
}

/* ---------------- report rendering ---------------- */
function renderCrawl_(c, prevCrawl) {
  if (!c || !c.now) return '<p>Not pasted this week. Run clarity_ai_snippet.js on the Clarity AI Visibility page and paste the result in cell B1 of the ClarityAI tab.</p>';
  var n = c.now;
  var p = (prevCrawl && prevCrawl.now) ? prevCrawl.now : null;
  var prevOp = {};
  if (p && p.operators) p.operators.forEach(function (o) { prevOp[o.name] = o.count; });
  var comparable = p && p.requests != null && p.requests > 0;

  var h = '<p>Week ending ' + esc_(String(c.range && c.range.max || '').slice(0, 10)) +
          '. AI bot requests <b>' + n.requests + '</b>' +
          (comparable ? delta_(n.requests, p.requests) : '') +
          ', ' + pct_(n.requests, n.allRequests) + ' of all ' + n.allRequests + ' requests. ' +
          'Distinct pages AI bots visited <b>' + n.uniquePages + '</b> of ' + n.uniqueAllPages +
          '. robots.txt violations <b>' + num_(n.robotsViolations) + '</b>.</p>';

  h += table_(
    comparable ? ['AI operator', 'Requests', 'vs last week', 'Bots (requests)'] : ['AI operator', 'Requests', 'Bots (requests)'],
    (n.operators || []).slice(0, 12).map(function (o) {
      var bots = (o.agents || []).map(function (a) { return a.name + ' (' + a.count + ')'; }).join(', ');
      if (!comparable) return [o.name, o.count, bots];
      var prev = prevOp[o.name];
      var d = prev == null ? 'new' : ((o.count - prev > 0 ? '+' : '') + (o.count - prev));
      return [o.name, o.count, d, bots];
    })
  );

  h += '<p><b>By purpose:</b> ' + (n.categories || []).map(function (x) { return esc_(x.name) + ' ' + x.count; }).join(' &middot; ') +
       '. <i>AI Search and AI Assistant bots fetch pages to answer people; AI Crawler is mostly model training.</i></p>';
  h += table_(['Pages AI bots requested most', 'Requests', 'Share'],
    (n.pages || []).slice(0, 10).map(function (x) {
      return [x.path, x.count, x.pct == null ? '' : (typeof x.pct === 'number' ? x.pct.toFixed(2) + '%' : x.pct + '%')];
    }));
  return h;
}

function renderRefs_(r) {
  if (!r || !r.now) return '<p>Not pasted this week. Run clarity_ai_referrals_snippet.js on the Clarity dashboard (filter to AI Platform / Paid AI Platform), then paste the JSON into cell B1 of the AIReferrals tab.</p>';
  var n = r.now, p = r.prev || {}, l = r.last30 || {};
  var d = (n.sessions != null && p.sessions != null) ? n.sessions - p.sessions : null;
  var sub1 = (d == null ? '' : (d > 0 ? '+' : '') + d + ' vs previous 7 days') +
             (n.percent != null ? (d == null ? '' : ' / ') + Number(n.percent).toFixed(2) + '% of all sessions' : '');
  var h = '<p style="margin:0 0 4px;color:#555555;font-size:13px">Week ending ' + esc_(String(r.range && r.range.max || '').slice(0, 10)) +
          '. A session counts here when the visitor arrived from an AI tool such as ChatGPT, Perplexity, Gemini or Copilot.</p>';
  h += kpiStrip_([
    ['AI sessions, last 7 days', num_(n.sessions), sub1],
    ['AI sessions, last 30 days', num_(l.sessions), l.percent != null ? Number(l.percent).toFixed(2) + '% of all sessions' : ''],
    ['Citation rate', n.citationRate == null ? 'n/a' : Number(n.citationRate).toFixed(1) + '%', 'Queries citing the site: ' + num_(n.citedInQueryCount) + ' of ' + num_(n.queryVolume)],
    ['Pages cited', num_(n.pageCitationsCount), 'Clarity citation count']
  ]);

  var s7 = {}, s30 = {}, names = [];
  (n.sources || []).forEach(function (s) { s7[s.name] = s; if (names.indexOf(s.name) < 0) names.push(s.name); });
  (l.sources || []).forEach(function (s) { s30[s.name] = s; if (names.indexOf(s.name) < 0) names.push(s.name); });
  var H4 = '<h4 style="margin:14px 0 2px;color:#1f3a8a;font-size:14px">';
  h += H4 + 'AI referral sources</h4>';
  if (names.length) {
    h += table_(['Source', 'Sessions, 7 days', 'Sessions, 30 days', 'Domains (7 days)'], names.map(function (nm) {
      var src = s7[nm] || s30[nm];
      var domains = (src.domains || []).map(function (x) { return x.name + ' (' + x.count + ')'; }).join(', ') || '\u2014';
      return [nm, s7[nm] ? s7[nm].count : 0, s30[nm] ? s30[nm].count : 0, domains];
    }));
  } else {
    h += '<p style="font-size:13px">No AI referral sessions recorded.</p>';
  }

  var who = [];
  var addWho = function (type, a, b) {
    var keys = Object.keys(a || {});
    Object.keys(b || {}).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    keys.forEach(function (k) { who.push([type, k, (a || {})[k] || 0, (b || {})[k] || 0]); });
  };
  addWho('Device', n.byDevice, l.byDevice);
  addWho('Country', n.byCountry, l.byCountry);
  h += H4 + 'Who the visitors are</h4>';
  h += who.length ? table_(['Type', 'Name', 'Last 7 days', 'Last 30 days'], who) : '<p style="font-size:13px">No visitor detail recorded.</p>';
  return h;
}

function renderHtml_(d) {
  var H3 = '<h3 style="color:#1f3a8a;border-bottom:2px solid #1f3a8a;padding-bottom:4px;margin:26px 0 8px">';
  var h = '<div style="font-family:Arial,sans-serif;max-width:760px"><h2>DentCo weekly AI visibility report' +
          (d.date ? ': ' + esc_(d.date) : '') + '</h2>';
  if (d.bad) h += '<p style="color:#b00">' + d.bad + ' row(s) with invalid JSON were skipped.</p>';
  h += H3 + '1. Which AI bots read the site (Clarity AI Visibility)</h3>' + renderCrawl_(d.crawl, d.prevCrawl);
  h += H3 + '2. Visitors from AI tools and citations (Clarity)</h3>' + renderRefs_(d.refs);
  h += H3 + '3. AI answer check (same queries every week, done by hand)</h3>';
  if (!d.ai) h += '<p>No checks recorded yet.</p>';
  else {
    h += '<p>Week of ' + esc_(d.ai.week) + '. "Mentioned" = DentCo named in the answer. "Cited" = dentco.us shown as a source.</p>' +
         table_(['Platform', 'Queries checked', 'DentCo mentioned', 'dentco.us cited'],
           d.ai.platforms.map(function (p) {
             return [p.name, p.answered, p.mentioned + ' (' + pct_(p.mentioned, p.answered) + ')', p.cited + ' (' + pct_(p.cited, p.answered) + ')'];
           }));
    h += '<p><b>Competitors that appeared most:</b></p>' +
         (d.ai.competitors.length
           ? table_(['Business', 'Times shown'], d.ai.competitors.map(function (c) { return [c.name, c.n]; }))
           : '<p>None recorded.</p>');
  }
  h += '<p style="color:#666;font-size:12px">AI bot requests measure who reads the site, not who visits it. AI answers vary by session and location, so watch the trend over weeks.</p></div>';
  return h;
}

/* ---------------- Apps Script wiring ---------------- */
function msg_(t) {
  try { SpreadsheetApp.getUi().alert(t); }
  catch (e) { try { SpreadsheetApp.getActive().toast(t, 'DentCo report', 10); } catch (e2) { Logger.log(t); } }
}
function sheet_(name) {
  var ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}
function cfg_() {
  var v = sheet_('Config').getDataRange().getValues(), o = {};
  v.forEach(function (r) { if (r[0]) o[String(r[0])] = String(r[1] == null ? '' : r[1]); });
  return o;
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('DentCo report')
    .addItem('First-time setup', 'setup')
    .addItem('Send TEST email to me', 'sendTestReport')
    .addToUi();
}

/* ---------------- Clarity tabs: paste JSON -> rows ---------------- */

/** Creates a Clarity data tab in the paste-cell + tidy-rows layout. Safe to run repeatedly; never clears a tab that has data. */
function buildDataTab_(name) {
  var s = sheet_(name);
  if (String(s.getRange('A1').getValue()) === PASTE_LABEL) return s;
  if (s.getLastRow() > 0) throw new Error('The ' + name + ' tab is not in the paste-JSON layout (cell A1 must read "' + PASTE_LABEL + '").');
  s.getRange('A:E').setNumberFormat('@');
  s.getRange('G:G').setNumberFormat('@');
  s.getRange('A1').setValue(PASTE_LABEL).setFontWeight('bold');
  s.getRange('B1').setBackground('#fff2cc').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
  s.getRange('A2').setValue('Paste the snippet output into B1. It becomes dated rows below and B1 clears. Pasting the same date again replaces that week.')
    .setFontColor('#666666').setFontStyle('italic');
  s.getRange(3, 1, 1, DATA_COLS).setValues([DATA_HEAD])
    .setFontWeight('bold').setFontColor('#ffffff').setBackground('#1f3a8a');
  s.setFrozenRows(3);
  [90, 70, 90, 230, 170, 80, 200].forEach(function (w, i) { s.setColumnWidth(i + 1, w); });
  return s;
}

function parseJson_(text) {
  var a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('No JSON found in the pasted text.');
  var j = JSON.parse(text.slice(a, b + 1));
  var kind = null;
  if (j.type === 'ai_referrals' || (j.now && j.now.sessions != null)) kind = 'refs';
  else if (j.now && j.now.operators) kind = 'crawl';
  if (!kind) throw new Error('This JSON is not a Clarity bot-traffic or AI-referrals snippet output.');
  var week = dateKey_(j.generated || (j.range && j.range.max) || new Date());
  return { j: j, kind: kind, week: week };
}

/** Replaces any existing rows for `week`, appends the new rows, keeps weeks in date order. */
function writeWeek_(s, week, rows) {
  var last = s.getLastRow(), keep = [];
  if (last >= DATA_ROW0) {
    var rng = s.getRange(DATA_ROW0, 1, last - DATA_ROW0 + 1, DATA_COLS);
    rng.getValues().forEach(function (r) {
      if (String(r[2]) !== '' && dateKey_(r[0]) !== week) keep.push(r);
    });
    rng.clearContent();
  }
  var all = keep.concat(rows).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  s.getRange(DATA_ROW0, 1, all.length, 5).setNumberFormat('@');
  s.getRange(DATA_ROW0, 7, all.length, 1).setNumberFormat('@');
  s.getRange(DATA_ROW0, 1, all.length, DATA_COLS).setValues(all);
}

/** Writes one parsed JSON into its tab (replacing that week). Crawl imports also register new page paths. */
function commit_(s, p) {
  var rows = p.kind === 'refs' ? flattenRefs_(p.j, p.week) : flattenCrawl_(p.j, p.week);
  writeWeek_(s, p.week, rows);
  if (p.kind === 'crawl') syncPaths_((p.j.now && p.j.now.pages) || []);
  return rows.length;
}

/** Imports pasted JSON text into the correct tab (auto-detects traffic vs referrals). Returns a status message. */
function importJson_(text) {
  var p = parseJson_(text);
  var name = p.kind === 'refs' ? 'AIReferrals' : 'ClarityAI';
  var s = buildDataTab_(name);
  var n = commit_(s, p);
  return name + ': week ' + p.week + ' saved (' + n + ' rows).';
}

/** Reads the paste row (B1 onward), imports it, then clears it. */
function takePaste_(s) {
  var w = Math.max(2, s.getLastColumn());
  var text = s.getRange(1, 2, 1, w - 1).getValues()[0].join(' ').trim();
  if (text.indexOf('{') < 0) return null;
  var res = importJson_(text);
  s.getRange(1, 2, 1, s.getMaxColumns() - 1).clearContent();
  return res;
}

/** Simple trigger: runs when you paste into B1 of ClarityAI or AIReferrals. Nothing else in the workbook triggers it. */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    var s = e.range.getSheet(), n = s.getName();
    if ((n !== 'ClarityAI' && n !== 'AIReferrals') || e.range.getRow() !== 1 || e.range.getColumn() < 2) return;
    if (String(s.getRange('A1').getValue()) !== PASTE_LABEL) return;
    var r = takePaste_(s);
    if (r) SpreadsheetApp.getActive().toast(r, 'DentCo report', 8);
  } catch (err) {
    try { SpreadsheetApp.getActive().toast('Import failed: ' + err.message, 'DentCo report', 15); } catch (e2) {}
  }
}

function setup() {
  var c = sheet_('Config');
  if (c.getLastRow() === 0) {
    c.getRange(1, 1, 3, 2).setValues([['key', 'value'], ['to', TO_DEFAULT], ['cc', '']]);
  }
  var a = sheet_('AI_Check');
  if (a.getLastRow() === 0) {
    a.appendRow(['week_start', 'query', 'platform', 'dentco_mentioned (Y/N)', 'site_cited (Y/N)', 'competitors_seen (comma list)', 'notes']);
    a.getRange('A:B').setNumberFormat('@');
  }
  buildDataTab_('ClarityAI');
  buildDataTab_('AIReferrals');
  pathSheet_();
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendWeeklyReport').timeBased().onWeekDay(ScriptApp.WeekDay.WEDNESDAY).atHour(11).create();
  msg_('Setup done. The report emails every Wednesday 11am. Use "Send TEST email to me" to check it.');
}

function buildData_() {
  var crawlPick = pickLatestCrawl_(sheet_('ClarityAI').getDataRange().getValues());
  var refsPick = pickLatestRefs_(sheet_('AIReferrals').getDataRange().getValues(), crawlPick.date);
  return {
    date: crawlPick.date,
    bad: (crawlPick.bad || 0) + (refsPick.bad || 0),
    crawl: crawlPick.crawl,
    prevCrawl: crawlPick.prevCrawl,
    refs: refsPick.refs,
    ai: summarizeAI_(sheet_('AI_Check').getDataRange().getValues().slice(1))
  };
}

function send_(to, cc, test) {
  var d = buildData_();
  var opt = {
    to: to,
    subject: (test ? '[TEST] ' : '') + 'DentCo weekly AI visibility report' + (d.date ? ': ' + d.date : ''),
    htmlBody: renderHtml_(d),
    name: 'DentCo reports'
  };
  if (cc) opt.cc = cc;
  MailApp.sendEmail(opt);
}

function sendWeeklyReport() {
  var c = cfg_();
  send_(c.to || TO_DEFAULT, c.cc, false);
}

function sendTestReport() {
  send_(Session.getEffectiveUser().getEmail(), '', true);
  msg_('Test email sent to ' + Session.getEffectiveUser().getEmail());
}

/* ---------------- PathCategories (new crawled pages get a blank category row) ---------------- */
var PATHS_SHEET = 'PathCategories';

/** Lower-case path without protocol/domain/query/trailing slash. */
function normPath_(u) {
  var s = String(u == null ? '' : u).trim().toLowerCase().replace(/^https?:\/\/[^\/]+/, '').split('?')[0].split('#')[0];
  if (s.charAt(0) !== '/') s = s.replace(/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(?=\/|$)/, '');
  if (!s) return '/';
  if (s.charAt(0) !== '/') s = '/' + s;
  return s.length > 1 ? s.replace(/\/+$/, '') : s;
}
function isTechPath_(p) {
  var s = String(p).toLowerCase();
  return s === '/' || /\.(xml|txt|json|ico|css|js|png|jpe?g|svg|webp|php)(\?|$)/.test(s) || /^\/(wp-|a\/|feed|cdn-cgi|xmlrpc)/.test(s);
}
function pathSheet_() {
  var s = sheet_(PATHS_SHEET);
  if (s.getLastRow() === 0) {
    s.getRange('A:B').setNumberFormat('@');
    s.getRange(1, 1, 1, 2).setValues([['path', 'category']]).setFontWeight('bold').setFontColor('#ffffff').setBackground('#1f3a8a');
    s.setFrozenRows(1);
    s.setColumnWidth(1, 330); s.setColumnWidth(2, 200);
  }
  return s;
}
function syncPaths_(pages) {
  var s = pathSheet_(), have = {}, add = [], last = s.getLastRow();
  if (last >= 2) s.getRange(2, 1, last - 1, 1).getValues().forEach(function (r) { have[normPath_(r[0])] = true; });
  pages.forEach(function (p) {
    var path = String(p.path == null ? '' : p.path);
    if (!path || isTechPath_(path)) return;
    var k = normPath_(path);
    if (have[k]) return;
    have[k] = true; add.push([path, '']);
  });
  if (add.length) s.getRange(s.getLastRow() + 1, 1, add.length, 2).setValues(add);
}
