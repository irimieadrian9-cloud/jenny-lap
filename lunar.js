/* jenny-lap holdnaptár- és BaZi-motor. A táblákat (lunarInfo, a 24 jieqi
   pillanata, a nevek) a lunar-data.js hozza – a Python lib/lunar.py generálja
   és teszteli. Minden számítás helyben történik, hálózat nélkül. */
(function (global) {
  'use strict';

  var D = global.LUNAR_DATA;
  if (!D) { throw new Error('hiányzik a lunar-data.js'); }

  var FIRST_YEAR = 1900;
  var LAST_YEAR = 2100;

  // ---- holdnaptár: a klasszikus lunarInfo tábla ---------------------------
  function leapMonth(y) { return D.info[y - FIRST_YEAR] & 0xf; }
  function leapDays(y) { return leapMonth(y) ? ((D.info[y - FIRST_YEAR] & 0x10000) ? 30 : 29) : 0; }
  function monthDays(y, m) { return (D.info[y - FIRST_YEAR] & (0x10000 >> m)) ? 30 : 29; }
  function yearDays(y) {
    var sum = 348;
    for (var bit = 0x8000; bit > 0x8; bit >>= 1) {
      if (D.info[y - FIRST_YEAR] & bit) { sum += 1; }
    }
    return sum + leapDays(y);
  }

  function solarToLunar(y, m, d) {
    if (y < 1900 || y > LAST_YEAR) { return null; }
    var offset = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 31)) / 86400000);
    if (offset < 0) { return null; }
    var i = FIRST_YEAR, temp = 0;
    while (i < LAST_YEAR + 1 && offset > 0) { temp = yearDays(i); offset -= temp; i += 1; }
    if (offset < 0) { offset += temp; i -= 1; }
    var year = i, leap = leapMonth(year), isLeap = false;
    i = 1;
    while (i < 13 && offset > 0) {
      if (leap > 0 && i === leap + 1 && !isLeap) { i -= 1; isLeap = true; temp = leapDays(year); }
      else { temp = monthDays(year, i); }
      if (isLeap && i === leap + 1) { isLeap = false; }
      offset -= temp;
      i += 1;
    }
    if (offset === 0 && leap > 0 && i === leap + 1) {
      if (isLeap) { isLeap = false; } else { isLeap = true; i -= 1; }
    }
    if (offset < 0) { offset += temp; i -= 1; }
    return { year: year, month: i, day: offset + 1, leap: isLeap };
  }

  function ganzhi(year) {
    var i = ((year - 4) % 60 + 60) % 60;
    var stem = D.stems[i % 10], branch = D.branches[i % 12];
    return { zh: stem.zh + branch.zh, py: stem.py + branch.py, animal: branch.animal };
  }

  // ---- 24 napforduló-szakasz (jieqi) -------------------------------------
  var termCache = null;
  function terms() {
    if (termCache) { return termCache; }
    termCache = [];
    for (var i = 0; i < D.termMoments.length; i++) {
      var min = D.termMoments[i];
      termCache.push({ min: min, date: new Date(min * 60000), y: FIRST_YEAR + Math.floor(i / 24),
                       k: i % 24, meta: D.terms[i % 24] });
    }
    return termCache;
  }

  function currentTerm(now) {
    var t = terms(), ms = now.getTime(), hit = null;
    for (var i = 0; i < t.length; i++) {
      if (t[i].min * 60000 <= ms) { hit = t[i]; } else { break; }
    }
    return hit;
  }

  function nextTerm(now) {
    var t = terms(), ms = now.getTime();
    for (var i = 0; i < t.length; i++) {
      if (t[i].min * 60000 > ms) { return t[i]; }
    }
    return null;
  }

  // ---- ünnepek --------------------------------------------------------------
  function festivalOn(d, l, termK) {
    var list = D.festivals || [];
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (f.lunar) {
        if (l.leap || l.month !== f.lunar[0]) { continue; }
        var want = f.lunar[1];
        if (want === -1 ? l.day === monthDays(l.year, 12) : l.day === want) { return f; }
      } else if (f.term !== undefined) {
        if (termK === f.term) { return f; }
      } else if (f.solar) {
        if (d.getMonth() + 1 === f.solar[0] && d.getDate() === f.solar[1]) { return f; }
      }
    }
    return null;
  }

  function festivals(now, n) {
    var base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var all = terms(), termDay = {}, out = [], i, t, dt;
    for (t = 0; t < all.length; t++) {
      dt = all[t].date;
      termDay[dt.getFullYear() + '-' + (dt.getMonth() + 1) + '-' + dt.getDate()] = all[t].k;
    }
    for (i = 0; i < 400 && out.length < n; i++) {
      var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      var key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      var l = solarToLunar(d.getFullYear(), d.getMonth() + 1, d.getDate());
      if (!l) { continue; }
      var hit = festivalOn(d, l, termDay[key]);
      if (hit) { out.push({ date: d, days: i, zh: hit.zh, py: hit.py, hu: hit.hu }); }
    }
    return out;
  }

  // ---- BaZi: a napi három pillér ---------------------------------------------
  function tenGodKey(dm, other) {
    var a = Math.floor(dm / 2), b = Math.floor(other / 2);
    var same = (dm % 2) === (other % 2);
    if (a === b) { return same ? 'bijian' : 'jiecai'; }
    if ((a + 1) % 5 === b) { return same ? 'shishen' : 'shangguan'; }
    if ((a + 2) % 5 === b) { return same ? 'piancai' : 'zhengcai'; }
    if ((a + 3) % 5 === b) { return same ? 'qisha' : 'zhengguan'; }
    return same ? 'pianyin' : 'zhengyin';
  }

  function pillar(s, b) {
    var st = D.stems[s], br = D.branches[b];
    return { stem: s, branch: b, zh: st.zh + br.zh, py: st.py + br.py };
  }

  function bazi(now) {
    var ms = now.getTime();
    var y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
    var all = terms(), jie = null, lichun = null, i;
    for (i = all.length - 1; i >= 0; i--) {
      if (all[i].min * 60000 > ms) { continue; }
      if (!jie && all[i].k % 2 === 0) { jie = all[i]; }
      if (all[i].k === 2) { lichun = all[i]; }
      if (jie && lichun) { break; }
    }
    if (!jie || !lichun) { return null; }
    var solarYear = lichun.y;
    var yIdx = ((solarYear - 4) % 60 + 60) % 60;
    var yearStem = yIdx % 10, yearBranch = yIdx % 12;
    var mIdx = ((jie.k + 1) >> 1) || 12;
    var monthBranch = (mIdx + 1) % 12;
    var monthStem = (2 * (yearStem % 5) + 2 + mIdx - 1) % 10;
    var jdn = Math.round(Date.UTC(y, m - 1, d) / 86400000) + 2440588;
    var dayIdx = ((jdn + 49) % 60 + 60) % 60;
    var dayStem = dayIdx % 10, dayBranch = dayIdx % 12;
    var qi = D.branches[monthBranch].hidden[0];
    return {
      solarYear: solarYear,
      year: pillar(yearStem, yearBranch),
      month: pillar(monthStem, monthBranch),
      day: pillar(dayStem, dayBranch),
      dayMaster: D.stems[dayStem],
      monthBranch: D.branches[monthBranch],
      monthQi: D.stems[qi],
      tenGod: D.tenGods[tenGodKey(dayStem, qi)],
      jie: jie,
      lichun: lichun
    };
  }

  // ---- önteszt (ugyanazok az ismert dátumok, mint a Python teszten) ---------
  var SELF_CHECKS = [
    [2024, 2, 10, 2024, 1, 1, false],
    [2025, 1, 29, 2025, 1, 1, false],
    [2025, 7, 25, 2025, 6, 1, true],
    [2026, 2, 16, 2025, 12, 29, false],
    [2026, 2, 17, 2026, 1, 1, false],
    [2026, 6, 19, 2026, 5, 5, false],
    [2026, 9, 25, 2026, 8, 15, false],
    [2026, 12, 27, 2026, 11, 19, false],
    [2027, 2, 6, 2027, 1, 1, false],
    [2029, 2, 13, 2029, 1, 1, false]
  ];

  function selfTest() {
    var failed = [];
    SELF_CHECKS.forEach(function (c) {
      var r = solarToLunar(c[0], c[1], c[2]);
      if (!r || r.year !== c[3] || r.month !== c[4] || r.day !== c[5] || r.leap !== c[6]) {
        failed.push('holdnaptár ' + c[0] + '-' + c[1] + '-' + c[2]);
      }
    });
    var g = ganzhi(2026);
    if (g.zh !== '丙午' || g.py !== 'bǐngwǔ' || g.animal.hu !== 'ló') { failed.push('ganzhi 2026'); }
    var bz = bazi(new Date(2026, 11, 27, 12, 0));
    if (!bz || bz.year.zh !== '丙午' || bz.month.zh !== '庚子' || bz.day.zh !== '乙亥' || bz.tenGod.zh !== '偏印') {
      failed.push('bazi 2026-12-27');
    }
    var t = currentTerm(new Date(2026, 11, 27, 12, 0));
    if (!t || t.meta.zh !== '冬至') { failed.push('jieqi 2026-12-27'); }
    return { ok: failed.length === 0, failed: failed };
  }

  global.Lunar = {
    terms: terms,
    solarToLunar: solarToLunar,
    ganzhi: ganzhi,
    currentTerm: currentTerm,
    nextTerm: nextTerm,
    festivals: festivals,
    bazi: bazi,
    selfTest: selfTest
  };
})(window);
