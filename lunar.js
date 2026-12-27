/* jenny-lap holdnaptár- és BaZi-motor. A táblákat (lunarInfo, a 24 jieqi
   pillanata, a nevek, a 十二长生 és 纳音 táblák, a születési chart) a
   lunar-data.js hozza – a Python lib/lunar.py generálja és teszteli. Minden
   számítás helyben történik, hálózat nélkül. */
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

  // ---- BaZi: a napi három pillér és a belőle számolt rétegek ------------------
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

  // 藏干: az ág rejtett szárai a nap mesteréhez mért tíz istennel
  function hiddenStems(branch, dayStem) {
    return D.branches[branch].hidden.map(function (s) {
      var g = D.tenGods[tenGodKey(dayStem, s)];
      return { zh: D.stems[s].zh, py: D.stems[s].py, elem: D.stems[s].elem,
               god: { zh: g.zh, py: g.py, hu: g.hu } };
    });
  }

  // 五行: a látható szárak (3) és a rejtett szárak elemei
  function elementCounts(pillars) {
    var n = {};
    D.elems.forEach(function (e) { n[e.key] = 0; });
    pillars.forEach(function (p) {
      n[D.stems[p.stem].elem] += 1;
      D.branches[p.branch].hidden.forEach(function (s) { n[D.stems[s].elem] += 1; });
    });
    return D.elems.map(function (e) {
      return { key: e.key, zh: e.zh, py: e.py, hu: e.hu, en: e.en, n: n[e.key] };
    });
  }

  // 十二长生: a szár életerő-szakasza az ágon
  function changSheng(stem, branch) {
    var dir = (stem % 2 === 0) ? 1 : -1;
    var j = (((branch - D.changSheng.start[stem]) * dir) % 12 + 12) % 12;
    return D.changSheng.states[j];
  }

  function jiaziIndex(stem, branch) {
    for (var i = 0; i < 60; i++) { if (i % 10 === stem && i % 12 === branch) { return i; } }
    return 0;
  }

  // 纳音: a pillér 60-as sorszámának párosa a 30 elemű táblából
  function nayinOf(p) { return D.nayin[Math.floor(jiaziIndex(p.stem, p.branch) / 2)]; }

  // ---- 喜用: kedvező elemek, színek, irányok (ugyanaz a szabály, mint a lunar.py-ban) ----
  var ELEM_CYCLE = ['fa', 'tűz', 'föld', 'fém', 'víz'];

  function luckOf(bz) {
    var counts = {};
    bz.elements.forEach(function (e) { counts[e.key] = e.n; });
    var i = ELEM_CYCLE.indexOf(bz.dayMaster.elem);
    var resource = ELEM_CYCLE[(i + 4) % 5], same = ELEM_CYCLE[i],
        child = ELEM_CYCLE[(i + 1) % 5], wealth = ELEM_CYCLE[(i + 2) % 5], officer = ELEM_CYCLE[(i + 3) % 5];
    var total = 0;
    Object.keys(counts).forEach(function (k) { total += counts[k]; });
    var strong = counts[same] * 2 >= total;
    var core = strong ? [child, wealth, officer] : [resource, same];
    var missing = D.elems.filter(function (e) { return !counts[e.key]; })
      .map(function (e) { return e.key; });
    var lucky = [];
    core.concat(missing).forEach(function (k) { if (lucky.indexOf(k) < 0) { lucky.push(k); } });
    var avoid = D.elems.filter(function (e) { return lucky.indexOf(e.key) < 0; })
      .map(function (e) { return e.key; });

    function items(keys) {
      return keys.map(function (k) {
        var e = D.elems.filter(function (x) { return x.key === k; })[0];
        return { key: k, elem: { zh: e.zh, py: e.py, hu: e.hu },
                 color: D.elemColors[k], dir: D.elemDirs[k] };
      });
    }
    return { strong: strong, strength: strong ? 'erős' : 'gyenge',
             luckyKeys: lucky, lucky: items(lucky), avoid: items(avoid) };
  }

  // ---- szerencse-órák (十二时辰): a naptól számolva, óra nélkül ----------------
  function luckyHours(bz) {
    var want = luckOf(bz).luckyKeys;
    var dayStem = bz.day.stem, dayBranch = bz.day.branch, out = [];
    for (var b = 0; b < 12; b++) {
      var stem = (2 * (dayStem % 5) + b) % 10;
      var st = D.stems[stem], br = D.branches[b];
      var qi = D.stems[br.hidden[0]].elem;
      var state = ((b - dayBranch) % 12 + 12) % 12;
      var jc = D.jianchu[state];
      var noble = D.noble[dayStem].indexOf(b) >= 0;
      var lucky = D.jianchuGood.indexOf(state) >= 0
        && (noble || want.indexOf(st.elem) >= 0 || want.indexOf(qi) >= 0);
      out.push({ zh: br.zh, py: br.py, span: D.hourSpan[b],
                 hour: { zh: st.zh + br.zh, py: st.py + br.py },
                 state: { zh: jc.zh, py: jc.py, hu: jc.hu },
                 noble: noble, lucky: lucky });
    }
    return out;
  }

  // ---- 六冲 / 六合: a nap ágának viszonya a másik nap ágához ---------------------
  var CHONG = { 0: 6, 6: 0, 1: 7, 7: 1, 2: 8, 8: 2, 3: 9, 9: 3, 4: 10, 10: 4, 5: 11, 11: 5 };
  var HE6 = { 0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6 };

  function dayRelation(a, b) {
    var low = Math.min(a, b), high = Math.max(a, b);
    var zh = D.branches[low].zh + D.branches[high].zh;
    var py = D.branches[low].py + D.branches[high].py;
    if (CHONG[a] === b) { return { kind: 'chong', zh: zh, py: py, hu: '六冲 liùchōng · ütközés' }; }
    if (HE6[a] === b) { return { kind: 'he', zh: zh, py: py, hu: '六合 liùhé · harmónia' }; }
    return { kind: null, zh: zh, py: py, hu: 'nincs ütközés, nincs 六合' };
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
    var pYear = pillar(yearStem, yearBranch), pMonth = pillar(monthStem, monthBranch),
        pDay = pillar(dayStem, dayBranch);
    return {
      solarYear: solarYear,
      year: pYear,
      month: pMonth,
      day: pDay,
      dayMaster: D.stems[dayStem],
      monthBranch: D.branches[monthBranch],
      monthQi: D.stems[qi],
      tenGod: D.tenGods[tenGodKey(dayStem, qi)],
      hidden: { year: hiddenStems(yearBranch, dayStem), month: hiddenStems(monthBranch, dayStem),
                day: hiddenStems(dayBranch, dayStem) },
      elements: elementCounts([pYear, pMonth, pDay]),
      changSheng: changSheng(dayStem, monthBranch),
      nayin: { year: nayinOf(pYear), month: nayinOf(pMonth), day: nayinOf(pDay) },
      stemGods: { year: D.tenGods[tenGodKey(dayStem, yearStem)],
                  month: D.tenGods[tenGodKey(dayStem, monthStem)] },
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
    if (bz) {
      var hd = bz.hidden.day.map(function (h) { return h.zh + h.god.zh; }).join(',');
      if (bz.hidden.year.map(function (h) { return h.zh; }).join(',') !== '丁,己' || hd !== '壬正印,甲劫财') {
        failed.push('藏干 2026-12-27');
      }
      var el = {};
      bz.elements.forEach(function (e) { el[e.key] = e.n; });
      if (el.fa !== 2 || el['tűz'] !== 2 || el['föld'] !== 1 || el['fém'] !== 1 || el['víz'] !== 2) {
        failed.push('五行 2026-12-27');
      }
      if (bz.changSheng.zh !== '病') { failed.push('十二长生 2026-12-27'); }
      if (bz.nayin.year.zh !== '天河水' || bz.nayin.month.zh !== '壁上土' || bz.nayin.day.zh !== '山头火') {
        failed.push('纳音 2026-12-27');
      }
      if (bz.stemGods.year.zh !== '伤官' || bz.stemGods.month.zh !== '正官') {
        failed.push('tíz isten a látható szárakon 2026-12-27');
      }
    }
    if (changSheng(0, 11).zh !== '长生' || changSheng(4, 2).zh !== '长生' || changSheng(6, 2).zh !== '绝') {
      failed.push('十二长生 tábla');
    }
    if (nayinOf({ stem: 0, branch: 0 }).zh !== '海中金' || nayinOf({ stem: 9, branch: 11 }).zh !== '大海水') {
      failed.push('纳音 tábla');
    }
    var bc = D.birth && D.birth.chart;
    if (!bc || bc.year.zh !== '辛未' || bc.month.zh !== '庚寅' || bc.day.zh !== '丁巳'
        || bc.changSheng.zh !== '死' || bc.nayin.year.zh !== '路旁土' || bc.nayin.day.zh !== '沙中土') {
      failed.push('születési chart 1991-02-16');
    }
    if (!bc || bc.elements.map(function (e) { return e.n; }).join(',') !== '2,4,3,3,0') {
      failed.push('születési chart 五行');
    }
    if (bz) {
      var lk = luckOf(bz);
      if (lk.luckyKeys.join(',') !== 'víz,fa' || lk.avoid.join(',') !== 'tűz,föld,fém') {
        failed.push('喜用 2026-12-27');
      }
      var hs = luckyHours(bz).filter(function (h) { return h.lucky; })
        .map(function (h) { return h.zh; }).join(',');
      if (hs !== '子,卯,未,酉,亥') { failed.push('szerencse-órák 2026-12-27'); }
      if (dayRelation(bz.day.branch, 5).zh !== '巳亥' || dayRelation(bz.day.branch, 5).kind !== 'chong') {
        failed.push('六冲 巳亥');
      }
    }
    if (bc) {
      var bl = luckOf(bc);
      if (bl.luckyKeys.join(',') !== 'fa,tűz,víz' || bl.avoid.join(',') !== 'föld,fém') {
        failed.push('喜用 1991-02-16');
      }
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
    changSheng: changSheng,
    nayinOf: nayinOf,
    elementCounts: elementCounts,
    luckOf: luckOf,
    luckyHours: luckyHours,
    dayRelation: dayRelation,
    selfTest: selfTest
  };
})(window);
