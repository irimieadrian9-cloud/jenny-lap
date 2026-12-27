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
    return { kind: null, zh: zh, py: py, hu: 'nincs ütközés, nincs 六合 liùhé · harmónia' };
  }

  // ---- 神煞, 空亡, 天德/月德, 五行 旺相休囚死 (mérce), 相刑/六害/六破, 胎元, 建除, 流年 ----
  var PILLARS3 = ['year', 'month', 'day'];

  function shensha(bz) {
    var br = {}, out = [];
    PILLARS3.forEach(function (p) { br[p] = bz[p].branch; });
    var dayStem = bz.day.stem;
    D.shenshaMeta.forEach(function (meta) {
      var t = D.shenshaTables[meta.key], at = [];
      if (meta.key === 'tianyi' || meta.key === 'wenchang') {
        // normalizálás: a tábla sora lehet lapos [1,7] vagy lista-of-lista [[5]] –
        // mindkettőből lapos számlista lesz, hogy az indexOf számon működjön
        var targets = [].concat.apply([], (t[dayStem] || []).map(function (x) {
          return Array.isArray(x) ? x : [x];
        }));
        PILLARS3.forEach(function (p) { if (targets.indexOf(br[p]) >= 0 && at.indexOf(p) < 0) { at.push(p); } });
      } else {
        ['year', 'day'].forEach(function (ref) {
          var target = t[br[ref]];
          PILLARS3.forEach(function (p) { if (br[p] === target && at.indexOf(p) < 0) { at.push(p); } });
        });
      }
      if (at.length) { out.push({ key: meta.key, zh: meta.zh, py: meta.py, hu: meta.hu, at: at }); }
    });
    return out;
  }

  function kongwang(bz) {
    var idx = jiaziIndex(bz.day.stem, bz.day.branch);
    var start = idx - idx % 10;
    var a = ((start % 12) + 10) % 12, b = ((start % 12) + 11) % 12;
    return { zh: D.branches[a].zh + D.branches[b].zh, py: D.branches[a].py + D.branches[b].py,
             xun: '甲' + D.branches[start % 12].zh + '旬',
             xunPy: 'jiǎ' + D.branches[start % 12].py + 'xún', branches: [a, b] };
  }

  function tianDeYueDe(bz) {
    var mb = bz.month.branch, out = {}, at = [], val, i;
    var td = D.tiandeTable[mb], kind = td[0], v = td[1];
    if (kind === 'stem') {
      PILLARS3.forEach(function (p) { if (bz[p].stem === v) { at.push(p); } });
      val = { zh: D.stems[v].zh, py: D.stems[v].py };
    } else {
      PILLARS3.forEach(function (p) { if (bz[p].branch === v) { at.push(p); } });
      val = { zh: D.branches[v].zh, py: D.branches[v].py };
    }
    out.tiande = { zh: D.tiandeMeta.zh, py: D.tiandeMeta.py, hu: D.tiandeMeta.hu, at: at, kind: kind, value: val };
    var yv = D.yuedeTable[mb], yat = [];
    PILLARS3.forEach(function (p) { if (bz[p].stem === yv) { yat.push(p); } });
    out.yuede = { zh: D.yuedeMeta.zh, py: D.yuedeMeta.py, hu: D.yuedeMeta.hu, at: yat, kind: 'stem',
                  value: { zh: D.stems[yv].zh, py: D.stems[yv].py } };
    return out;
  }

  function wangxiang(bz) {
    var season = D.seasonElem[bz.month.branch];
    return D.wangxiangOrder[season].map(function (k, i) {
      var e = D.elems.filter(function (x) { return x.key === k; })[0];
      return { key: k, zh: e.zh, py: e.py, hu: e.hu, state: D.wangxiangStates[i] };
    });
  }

  function branchRelations(a, b) {
    var low = Math.min(a, b), high = Math.max(a, b);
    var pair = { zh: D.branches[low].zh + D.branches[high].zh,
                 py: D.branches[low].py + D.branches[high].py };
    var out = [];
    function add(kind, zh, py, hu) { out.push({ kind: kind, zh: zh, py: py, hu: hu, pair: pair }); }
    if (CHONG[a] === b) { add('chong', '六冲', 'liùchōng', 'ütközés'); }
    if (HE6[a] === b) { add('he', '六合', 'liùhé', 'harmónia'); }
    if (D.hai6[a] === b) { add('hai', '六害', 'liùhài', 'ártás'); }
    if (D.po6[a] === b) { add('po', '六破', 'liùpò', 'törés'); }
    var triple = D.xingTriples.some(function (t) { return t.indexOf(a) >= 0 && t.indexOf(b) >= 0; });
    if (a === b && D.selfXing.indexOf(a) >= 0) {
      add('xing', '自刑', 'zìxíng', 'önmagát bántó feszültség');
    } else if (a !== b && triple) {
      add('xing', '三刑', 'sānxíng', 'hármas feszültség');
    } else if (a !== b && ((a === D.xingPair[0] && b === D.xingPair[1]) || (a === D.xingPair[1] && b === D.xingPair[0]))) {
      add('xing', '相刑', 'xiāngxíng', 'feszültség (无礼之刑)');
    }
    return out;
  }

  var REL_PAIRS = [['year', 'month', '年×月'], ['year', 'day', '年×日'], ['month', 'day', '月×日']];

  function chartRelations(bz) {
    var out = [];
    REL_PAIRS.forEach(function (r) {
      var rels = branchRelations(bz[r[0]].branch, bz[r[1]].branch);
      if (rels.length) { out.push({ pair: r[2], zh: rels[0].pair.zh, py: rels[0].pair.py, rels: rels }); }
    });
    return out;
  }

  function taiYuan(bz) {
    var p = pillar((bz.month.stem + 1) % 10, (bz.month.branch + 3) % 12);
    p.meta = D.taiyuanMeta;
    return p;
  }

  function dayJianchu(bz) {
    var state = ((bz.day.branch - bz.month.branch) % 12 + 12) % 12;
    var jc = D.jianchu[state];
    return { zh: jc.zh, py: jc.py, hu: jc.hu, state: state, good: D.jianchuGood.indexOf(state) >= 0 };
  }

  function extras(bz) {
    // a régi lunar-data.js (a bővítés előtt generált) nem tartalmazza a táblákat:
    // ilyenkor a kiegészítő rétegek kimaradnak, de a widget ettől nem áll meg
    if (!D.shenshaMeta || !D.tiandeTable || !D.wangxiangStates || !D.xingTriples) { return null; }
    var td = tianDeYueDe(bz), ls = lushenYangren(bz), hl = hongluanTianxi(bz);
    return { shensha: shensha(bz), kongwang: kongwang(bz), tiande: td.tiande, yuede: td.yuede,
             wangxiang: wangxiang(bz), relations: chartRelations(bz), taiyuan: taiYuan(bz),
             jianchu: dayJianchu(bz), lushen: ls.lushen, yangren: ls.yangren,
             hongluan: hl.hongluan, tianxi: hl.tianxi,
             specialDays: specialDays(bz), sanqi: sanqi(bz), combos: branchCombos(bz),
             geju: geju(bz) };
  }

  function atPillars(bz, idx) {
    return PILLARS3.filter(function (n) { return bz[n].branch === idx; });
  }

  function lushenYangren(bz) {
    var ds = bz.day.stem, yang = D.yangrenYang[ds] >= 0;
    var lu = D.lushen[ds], yr = yang ? D.yangrenYang[ds] : D.yangrenYin[ds];
    return {
      lushen: { zh: D.lushenMeta.zh, py: D.lushenMeta.py, hu: D.lushenMeta.hu,
                branch: { zh: D.branches[lu].zh, py: D.branches[lu].py }, at: atPillars(bz, lu) },
      yangren: { zh: D.yangrenMeta.zh, py: D.yangrenMeta.py, hu: D.yangrenMeta.hu,
                 branch: { zh: D.branches[yr].zh, py: D.branches[yr].py }, at: atPillars(bz, yr),
                 kind: yang ? 'yang' : 'yin', note: yang ? D.yangrenNote.yang : D.yangrenNote.yin }
    };
  }

  function hongluanTianxi(bz) {
    var yb = bz.year.branch, hl = D.hongluan[yb], tx = D.tianxi[yb];
    return {
      yearBranch: { zh: D.branches[yb].zh, py: D.branches[yb].py },
      hongluan: { zh: D.hongluanMeta.zh, py: D.hongluanMeta.py, hu: D.hongluanMeta.hu,
                  branch: { zh: D.branches[hl].zh, py: D.branches[hl].py }, at: atPillars(bz, hl) },
      tianxi: { zh: D.tianxiMeta.zh, py: D.tianxiMeta.py, hu: D.tianxiMeta.hu,
                branch: { zh: D.branches[tx].zh, py: D.branches[tx].py }, at: atPillars(bz, tx) }
    };
  }

  function hasPill(list, s, b) {
    return list.some(function (p) { return p[0] === s && p[1] === b; });
  }

  function specialDays(bz) {
    var ds = bz.day.stem, db = bz.day.branch;
    var season = D.seasonName[bz.month.branch], she = D.tianshe[season];
    var tables = { kuigang: D.kuigang, yinchayangcuo: D.yinchayangcuo,
                   tianshe: [she], shiedabai: D.shiedabai };
    return {
      days: D.specialDayMeta.map(function (m) {
        return { key: m.key, zh: m.zh, py: m.py, hu: m.hu, hit: hasPill(tables[m.key], ds, db) };
      }),
      season: season,
      tianshe: { zh: D.stems[she[0]].zh + D.branches[she[1]].zh,
                 py: D.stems[she[0]].py + D.branches[she[1]].py }
    };
  }

  function sanqi(bz) {
    var st = [bz.year.stem, bz.month.stem, bz.day.stem], hit = null;
    D.sanqi.forEach(function (g) {
      if (st.join(',') === g.stems.join(',')) { hit = g.key; }
    });
    return {
      hit: hit,
      chartStems: { zh: st.map(function (s) { return D.stems[s].zh; }).join(''),
                    py: st.map(function (s) { return D.stems[s].py; }).join(' ') },
      groups: D.sanqi.map(function (g) {
        return { key: g.key, zh: g.zh, py: g.py, hu: g.hu,
                 stems: g.stems.map(function (s) { return D.stems[s].zh; }).join(''),
                 ok: g.key === hit };
      })
    };
  }

  function branchCombos(bz) {
    var br = { year: bz.year.branch, month: bz.month.branch, day: bz.day.branch };
    var present = [br.year, br.month, br.day], out = [];
    function have(g) { return g.branches.filter(function (x) { return present.indexOf(x) >= 0; }); }
    function atOf(h) { return PILLARS3.filter(function (n) { return h.indexOf(br[n]) >= 0; }); }
    D.sanhe.forEach(function (g) {
      var h = have(g);
      if (h.length === 3) {
        out.push({ kind: 'sanhe', zh: '三合', py: 'sānhé', group: g.zh, groupPy: g.py, elem: g.elem,
                   hu: '三合 ' + g.elem + ' 局 – a ' + g.zh + ' hármasa teljes', at: atOf(h) });
      } else if (h.length === 2) {
        var mid = g.branches[1];
        out.push({ kind: 'banhe', zh: '半合', py: 'bànhé', group: g.zh, groupPy: g.py, elem: g.elem,
                   hu: '半合 ' + g.elem + ' 局 – ' + (h.indexOf(mid) >= 0
                     ? 'a középső (' + D.branches[mid].zh + ') ággal'
                     : 'a két szélső ág (拱 gǒng, gyengébb)'), at: atOf(h) });
      }
    });
    D.sanhui.forEach(function (g) {
      var h = have(g);
      if (h.length === 3) {
        out.push({ kind: 'sanhui', zh: '三会', py: 'sānhuì', group: g.zh, groupPy: g.py, elem: g.elem,
                   hu: '三会 ' + g.elem + ' – ' + g.dir + ' hármasa teljes', at: atOf(h) });
      }
    });
    return out;
  }

  function geju(bz) {
    var ds = bz.day.stem, mb = bz.month.branch, qi = D.branches[mb].hidden[0];
    var key = tenGodKey(ds, qi), g = D.tenGods[key];
    var name = mb === D.lushen[ds] ? D.jianluGeju : D.gejuByGod[key];
    return { zh: name.zh, py: name.py, hu: name.hu,
             god: { zh: g.zh, py: g.py, hu: g.hu },
             monthBranch: { zh: D.branches[mb].zh, py: D.branches[mb].py },
             qi: { zh: D.stems[qi].zh, py: D.stems[qi].py }, note: D.gejuNote };
  }

  function liuyue(dayStem, solarYear) {
    var yIdx = ((solarYear - 4) % 60 + 60) % 60, yearStem = yIdx % 10, out = [];
    for (var mIdx = 1; mIdx <= 12; mIdx++) {
      var branch = (mIdx + 1) % 12;
      var stem = (2 * (yearStem % 5) + 2 + mIdx - 1) % 10;
      var p = pillar(stem, branch), g = D.tenGods[tenGodKey(dayStem, stem)];
      var k = (2 * mIdx) % 24;
      var i = (solarYear - FIRST_YEAR + (mIdx === 12 ? 1 : 0)) * 24 + k;
      out.push({ month: mIdx, zh: p.zh, py: p.py, branch: branch,
                 god: { zh: g.zh, py: g.py, hu: g.hu, note: g.note },
                 startTerm: D.terms[k], start: new Date(D.termMoments[i] * 60000) });
    }
    return out;
  }

  function liunian(bz, solarYear, n) {
    var out = [];
    for (var i = 0; i < (n || 4); i++) {
      var yr = solarYear + i, j = ((yr - 4) % 60 + 60) % 60;
      var s = j % 10, b = j % 12, p = pillar(s, b), g = D.tenGods[tenGodKey(bz.day.stem, s)];
      out.push({ year: yr, zh: p.zh, py: p.py, god: { zh: g.zh, py: g.py, hu: g.hu },
                 rels: branchRelations(b, bz.day.branch) });
    }
    return out;
  }

  function solarYearOf(now) {
    var y = now.getFullYear();
    var lichunMin = D.termMoments[(y - FIRST_YEAR) * 24 + 2];
    return now.getTime() < lichunMin * 60000 ? y - 1 : y;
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
    if (bc) {
      var bl = luckOf(bc);
      if (bl.luckyKeys.join(',') !== 'fa,tűz,víz' || bl.avoid.join(',') !== 'föld,fém') {
        failed.push('喜用 1991-02-16');
      }
    }
    if (bc && bz && extras(bz)) {
      var ex = extras(bz);
      if (ex.shensha.map(function (s) { return s.key; }).join(',') !== 'tianyi,wenchang,taohua,jiangxing,jiesha,zaisha') {
        failed.push('神煞 2026-12-27');
      }
      if (ex.kongwang.zh !== '申酉' || ex.kongwang.xun !== '甲戌旬') { failed.push('空亡 2026-12-27'); }
      if (ex.taiyuan.zh !== '辛卯' || ex.jianchu.zh !== '闭') { failed.push('胎元/建除 2026-12-27'); }
      if (ex.wangxiang.map(function (w) { return w.state.level; }).join(',') !== '5,4,3,2,1'
          || ex.wangxiang[0].hu !== 'víz') { failed.push('旺相休囚死 2026-12-27'); }
      if (ex.relations.length !== 1 || ex.relations[0].zh !== '子午') { failed.push('相刑/六合 2026-12-27'); }
      // a JS extras egyezzen a Python által a születési chartra számolt extras-szal
      if (JSON.stringify(extras(bc)) !== JSON.stringify(bc.extras)) {
        failed.push('extras egyezés a születési chartra (JS ↔ Python)');
      }
      var ln = liunian(bc, 2026, 4).map(function (x) {
        return x.year + ':' + x.zh + ':' + x.god.zh + ':' + x.rels.map(function (r) { return r.kind; }).join('+');
      }).join('|');
      if (ln !== '2026:丙午:劫财:|2027:丁未:比肩:|2028:戊申:伤官:he+po+xing|2029:己酉:食神:') {
        failed.push('流年 2026–2029');
      }
      if (ex.tiande.at.join(',') !== '' || ex.yuede.at.join(',') !== '') { failed.push('天德/月德 2026-12-27'); }
      if (bc.extras.tiande.at.join(',') !== 'day' || bc.extras.tiande.value.zh !== '丁') {
        failed.push('天德 1991-02-16');
      }
      if (bc.extras.kongwang.zh !== '子丑' || bc.extras.taiyuan.zh !== '辛巳'
          || bc.extras.jianchu.zh !== '平' || bc.extras.wangxiang[0].hu !== 'fa') {
        failed.push('születési extras 1991-02-16');
      }
      if (bc.extras.shensha.map(function (s) { return s.key; }).join(',') !== 'yima,huagai,jiesha') {
        failed.push('神煞 1991-02-16');
      }
      var dy = D.birth.dayun;
      if (!dy || dy.forward !== false || dy.startYear !== 1995 || dy.list.length !== 8
          || dy.list[3].zh !== '丙戌' || dy.list[0].god.zh !== '食神' || dy.list[7].god.zh !== '正官') {
        failed.push('大运 1991-02-16');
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
    extras: extras,
    liuyue: liuyue,
    branchRelations: branchRelations,
    liunian: liunian,
    solarYearOf: solarYearOf,
    selfTest: selfTest
  };
})(window);
