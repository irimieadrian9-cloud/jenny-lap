/* Jenny-lap – kezdőképernyő-widget: óra, dátum, kínai holdnaptár és BaZi
   (a mai nap és a születési chart), Mai szerencse, mai teendők (csak olvasható).
   Ugyanez fut a PWA-ként és a Jenny App képernyőjén (iframe) is. */
(function () {
  'use strict';

  var L = window.Lunar;
  var D = window.LUNAR_DATA;
  var LS = 'jenny-lap.';

  var WEEKDAYS = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];
  var MONTHS_HU = ['január', 'február', 'március', 'április', 'május', 'június', 'július',
                   'augusztus', 'szeptember', 'október', 'november', 'december'];
  var MONTHS_SHORT = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.',
                      'szept.', 'okt.', 'nov.', 'dec.'];
  var PILLAR_COLS = [['year', '年柱', 'év'], ['month', '月柱', 'hónap'], ['day', '日柱', 'nap']];
  var NOBLE_TXT = '贵人 guìrén · pártfogó';
  var MARK_GOOD = '吉 jí · kedvező';
  var MARK_BAD = '忌 jì · kerülendő';
  var DINO_FALLBACK = '/html-mobile/assets/costumes/jennilla/jenny-idle.webp';

  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  }
  // egy hiba se fagyassza meg az órát: az üzenet a holdnaptár-kártya tetejére kerül
  function errText(e) {
    return (e && e.message) ? e.message : String(e);
  }

  function showError(e) {
    var card = $('lunar');
    if (!card) { return; }
    var box = card.querySelector('.err-box');
    if (!box) {
      box = el('div', 'err-box');
      card.insertBefore(box, card.firstChild);
    }
    box.textContent = 'Hiba: ' + errText(e);
  }

  window.onerror = function (msg, src, line) {
    showError(msg + (line ? ' (sor ' + line + ')' : ''));
  };

  function shortDate(d) { return MONTHS_SHORT[d.getMonth()] + ' ' + d.getDate() + '.'; }
  function shortTime(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function when(days) { return days === 0 ? 'ma' : days === 1 ? 'holnap' : days + ' nap múlva'; }
  function dayOnly(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function daysBetween(from, to) { return Math.round((dayOnly(to) - dayOnly(from)) / 86400000); }

  function store(key, value) {
    try {
      if (value === undefined) {
        var raw = localStorage.getItem(LS + key);
        return raw ? JSON.parse(raw) : null;
      }
      localStorage.setItem(LS + key, JSON.stringify(value));
      return true;
    } catch (e) {
      return value === undefined ? null : false;
    }
  }

  // ---- óra és dátum --------------------------------------------------------
  var lastDay = '';

  function renderDate(now) {
    $('date-line').textContent = now.getFullYear() + '. ' + MONTHS_HU[now.getMonth()] + ' ' + now.getDate() + '.';
    $('weekday').textContent = WEEKDAYS[now.getDay()];
  }

  function tick() {
    var now = new Date();
    try {
      $('hhmm').textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
      $('sec').textContent = pad(now.getSeconds());
      var key = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
      if (key !== lastDay) {
        lastDay = key;
        try { renderDate(now); } catch (e) { showError(e); }
        try { renderLunar(now); } catch (e) { showError(e); }
        try { todoState = loadTodos(now); renderTodos(); } catch (e) { showError(e); }
      }
    } catch (e) {
      showError(e);
    }
    setTimeout(tick, 1000 - now.getMilliseconds() + 8);
  }

  // ---- kínai holdnaptár és BaZi --------------------------------------------
  var selfResult = { ok: true, failed: [] };
  try {
    selfResult = L.selfTest();
  } catch (e) {
    selfResult = { ok: false, failed: ['az önteszt kivételt dobott: ' + errText(e)] };
  }

  function godText(g) { return g.zh + ' ' + g.py + ' · ' + g.hu; }

  function pillarHtml(label, p, extra, god) {
    return '<div class="pillar' + extra + '"><div class="p-lab">' + label + '</div>'
      + '<div class="p-zh">' + p.zh + '</div><div class="p-py">' + p.py + '</div>'
      + '<div class="p-god">' + (god ? godText(god) : '日主 rìzhǔ') + '</div></div>';
  }

  function hiddenHtml(bz) {
    var h = '<div class="eyebrow cg-title">藏干 cánggān · rejtett szárak a három ágban</div><div class="cg">';
    PILLAR_COLS.forEach(function (c) {
      var key = c[0];
      var br = D.branches[bz[key].branch];
      h += '<div class="cg-row"><div class="cg-head"><b>' + c[1] + ' ' + c[2] + '</b> · '
        + br.zh + ' ' + br.py + ' · ' + br.elem + '</div>';
      bz.hidden[key].forEach(function (s) {
        h += '<div class="cg-item"><span class="s">' + s.zh + ' ' + s.py + ' · ' + s.elem + '</span>'
          + '<span class="g">' + s.god.zh + ' ' + s.god.py + ' · ' + s.god.hu + '</span></div>';
      });
      h += '</div>';
    });
    return h + '</div>';
  }

  function elementsHtml(elements) {
    return '<div class="elems">' + elements.map(function (e) {
      return '<span class="elem"><span class="e-zh">' + e.zh + '</span> ' + e.hu
        + ' <b>' + e.n + '</b></span>';
    }).join('') + '</div>';
  }

  function nayinHtml(bz) {
    var items = [['年', bz.year, bz.nayin.year], ['月', bz.month, bz.nayin.month], ['日', bz.day, bz.nayin.day]];
    return '<div class="nayin">' + items.map(function (it) {
      return '<div class="nayin-row"><span class="n-lab">' + it[0] + ' ' + it[1].zh + '</span>'
        + '<span class="n-val">' + it[2].zh + ' ' + it[2].py + ' · ' + it[2].hu + '</span></div>';
    }).join('') + '</div>';
  }

  function chartFoot(bz) {
    if (bz.jie && bz.lichun) {
      return '<div class="foot">' + bz.month.zh + ' ' + bz.month.py + ' hónap: ' + bz.jie.meta.zh + ' '
        + bz.jie.meta.py + ' · ' + shortDate(bz.jie.date) + ' ' + shortTime(bz.jie.date) + ' óta · '
        + bz.year.zh + ' ' + bz.year.py + ' év: ' + bz.lichun.meta.zh + ' ' + bz.lichun.meta.py + ' · '
        + shortDate(bz.lichun.date) + ' óta.</div>'
        + '<div class="foot">A naptári nap három pillére: az év 立春 lìchūn-tól, a hónap a jieqi-határoktól, '
        + 'a nap éjféltől vált. A születési négy pillérhez dátum és óra kellene.</div>';
    }
    return '<div class="foot">A pillérek: az év 立春 lìchūn-tól (' + bz.yearStart + '), a hónap a '
      + 'jieqi-határtól (' + bz.monthStart + '), a nap éjféltől vált.</div>';
  }

  // ---- a chart kiegészítő rétegei: 神煞, 空亡, 天德/月德, mérce, 相刑/六害/六破, 胎元, 建除 ----
  function deHtml(d) {
    var who = d.at.length ? d.at.map(function (k) {
      return (d.kind === 'stem' ? D.pillarStemLabel[k] : D.pillarBranchLabel[k]);
    }).join(', ') : 'nincs a három pillérben';
    return '<div class="dm-line"><b>' + d.zh + ' ' + d.py + ' · ' + d.hu + '</b> '
      + d.value.zh + ' ' + d.value.py + ' — ' + who + '</div>';
  }

  function exNote(key) {
    return (D.explain && D.explain[key]) ? '<div class="dm-note">' + D.explain[key] + '</div>' : '';
  }

  function mercheHtml(bz, ex) {
    // a klasszikus ötfokú mérce: 旺 5 – 相 4 – 休 3 – 囚 2 – 死 1 (nem pontszám)
    var h = '<div class="sep"></div><div class="eyebrow">五行 旺相休囚死 · klasszikus ötfokú mérce (nem pontszám)</div>';
    h += '<div class="merche">' + ex.wangxiang.map(function (w) {
      return '<div class="m-item"><div class="m-elem">' + w.zh + ' ' + w.py + ' · ' + w.hu + '</div>'
        + '<div class="m-lvl"><span class="m-num">' + w.state.level + '</span> '
        + w.state.zh + ' ' + w.state.py + '</div>'
        + '<div class="m-hu">' + w.state.hu + '</div></div>';
    }).join('') + '</div>';
    h += exNote('wangxiang');
    h += '<div class="dm"><div class="dm-line"><b>十二长生 ' + "shí'èr chángshēng" + ' · mérce</b> a nap mestere ('
      + bz.dayMaster.zh + ' ' + bz.dayMaster.py + ') a havi ágon (' + bz.monthBranch.zh + ' '
      + bz.monthBranch.py + '): <span class="big">' + bz.changSheng.zh + ' ' + bz.changSheng.py
      + '</span> · ' + bz.changSheng.hu + '</div>' + exNote('changSheng') + '</div>';
    h += '<div class="foot">A mérce a klasszikus 旺 5 – 相 4 – 休 3 – 囚 2 – 死 1 fokozat (az évszak = a hónap ága '
      + 'szerint) – nem 0–100 pontszám; a 十二长生 a nap mesterének életerő-fokozata a havi ágon.</div>';
    return h;
  }

  function extraHtml(bz) {
    var ex = L.extras(bz);
    if (!ex) { return ''; }
    var h = '<div class="sep"></div><div class="eyebrow">神煞 shénshā · jelölő csillagok</div>';
    h += exNote('shensha');
    if (ex.shensha.length) {
      h += '<ul class="ss">' + ex.shensha.map(function (s) {
        var e = D.shenshaExp && D.shenshaExp[s.key];
        return '<li><span class="ss-name">' + s.zh + ' ' + s.py + ' · ' + s.hu
          + (e ? '<br><span class="dm-note">' + e + '</span>' : '') + '</span>'
          + '<span class="ss-at">' + s.at.map(function (k) { return D.pillarBranchLabel[k]; }).join(', ')
          + '</span></li>';
      }).join('') + '</ul>';
    } else {
      h += '<div class="line">Ebben a chartban a nyolc 神煞 közül egy sem áll.</div>';
    }
    h += '<div class="dm">';
    h += '<div class="dm-line"><b>空亡 kōngwáng · üres ágak</b> <span class="big">' + ex.kongwang.zh + ' '
      + ex.kongwang.py + '</span> · ' + ex.kongwang.xun + ' ' + ex.kongwang.xunPy + '</div>' + exNote('kongwang');
    h += deHtml(ex.tiande) + deHtml(ex.yuede) + exNote('tiande');
    if (ex.relations.length) {
      h += '<div class="dm-line"><b>相刑 · 六害 · 六破</b> ' + ex.relations.map(function (r) {
        return r.pair + ' ' + r.zh + ' ' + r.py + ': ' + r.rels.map(function (x) {
          return x.zh + ' ' + x.py + ' · ' + x.hu;
        }).join(', ');
      }).join(' | ') + '</div>';
    } else {
      h += '<div class="dm-line"><b>相刑 · 六害 · 六破</b> a három ág között nincs</div>';
    }
    h += exNote('relations');
    h += '<div class="dm-line"><b>胎元 tāi yuán</b> <span class="big">' + ex.taiyuan.zh + ' ' + ex.taiyuan.py
      + '</span> · ' + ex.taiyuan.meta.hu + '</div>' + exNote('taiyuan');
    h += '<div class="dm-line"><b>建除十二神 · a nap</b> <span class="big">' + ex.jianchu.zh + ' '
      + ex.jianchu.py + '</span> · ' + ex.jianchu.hu
      + ' — ' + (ex.jianchu.good ? 'kedvező nap' : 'semleges / óvatos nap') + '</div>' + exNote('jianchu');
    h += '</div>';
    h += mercheHtml(bz, ex);
    return h;
  }

  function dayunHtml() {
    var dy = D.birth && D.birth.dayun;
    if (!dy) { return ''; }
    var nowYr = new Date().getFullYear();
    var h = '<div class="sep"></div><div class="eyebrow">大运 dà yùn · 10 éves szerencse-szakaszok (a hónap pillérből, '
      + (dy.forward ? '顺 shùn · előre' : '逆 nì · hátrafelé') + ', 起运 kb. ' + dy.startAge + ' évesen, '
      + dy.startYear + '. ' + (dy.startMonth ? MONTHS_HU[dy.startMonth - 1] : '') + ')</div>';
    h += '<div class="dy">' + dy.list.map(function (p) {
      var cur = p.from <= nowYr && nowYr < p.to;
      return '<div class="dy-item' + (cur ? ' now' : '') + '"><div class="dy-z">' + p.zh + ' ' + p.py + '</div>'
        + '<div class="dy-g">' + p.god.zh + ' ' + p.god.py + ' · ' + p.god.hu + '</div>'
        + '<div class="dy-y">' + p.from + '–' + p.to + ' · ' + p.age + ' éves</div>'
        + (cur ? '<div class="dy-now">most</div>' : '') + '</div>';
    }).join('') + '</div>';
    h += exNote('dayun');
    h += '<div class="foot">大运 dà yùn: a hónap pillérből indul, 10 éves szakaszok. Irány: 阳男阴女 顺 (előre), '
      + '阴男阳女 逆 (hátrafelé) – Adrian férfi, 辛未 év (辛 jin) → 逆. A 起运 életkor: a születéstől az előző '
      + '节 jié (jieqi-pillanat) távolsága, 3 nap = 1 év; az óra nem ismert, ezért déli közelítés (kb. ±1 év).</div>';
    return h;
  }

  function liunianHtml(bz) {
    if (!D.xingTriples) { return ''; }
    var ln = L.liunian(bz, L.solarYearOf(new Date()), 4);
    var h = '<div class="sep"></div><div class="eyebrow">流年 liúnián · az évek pillérei a születési chartra '
      + '(a 立春 lìchūn-tól, a nap pillér ágához)</div>';
    h += '<div class="ln">' + ln.map(function (x, i) {
      var rels = x.rels.length
        ? x.rels.map(function (r) { return r.zh + ' ' + r.py + ' · ' + r.hu; }).join(', ')
        : 'nincs ütközés';
      return '<div class="ln-row' + (i === 0 ? ' now' : '') + '"><span class="ln-y">' + x.year + '</span>'
        + '<span class="ln-z">' + x.zh + ' ' + x.py + '</span>'
        + '<span class="ln-g">' + x.god.zh + ' ' + x.god.py + ' · ' + x.god.hu + '</span>'
        + '<span class="ln-r">' + rels + '</span></div>';
    }).join('') + '</div>';
    h += exNote('liunian');
    h += '<div class="foot">流年 liúnián: az év gan-zhi pillére a 立春-tól, a nap mesteréhez ('
      + bz.dayMaster.zh + ' ' + bz.dayMaster.py + ') mért 十神 shíshén-nel; a 六冲/六合/六害/六破/相刑 a nap '
      + 'pillér (' + bz.day.zh + ') ágához mérve.</div>';
    return h;
  }

  function tipHtml(bz, bc) {
    var ex = L.extras(bz);
    if (!ex || !D.jianchuYiji) { return ''; }
    var yiji = D.jianchuYiji[ex.jianchu.state];
    function items(lst) {
      return lst.map(function (x) { return x[0] + ' ' + x[1] + ' · ' + x[2]; }).join(', ');
    }
    var rels = bc ? L.branchRelations(bz.day.branch, bc.day.branch) : [];
    var relTxt = rels.length
      ? rels.map(function (r) { return r.zh + ' ' + r.py + ' · ' + r.hu; }).join(', ')
      : 'nincs 六冲, 六合, 六害, 六破, 相刑';
    var tone = { good: [], bad: [], neutral: [] };
    ex.shensha.forEach(function (s) {
      tone[D.shenshaTone[s.key]].push(s.zh + ' ' + s.py + ' · ' + s.hu + ' ('
        + s.at.map(function (k) { return D.pillarBranchLabel[k]; }).join(', ') + ')');
    });
    var h = '<div class="sep"></div><div class="eyebrow tip-title">A mai nap · mire jó / mire nem</div>';
    h += '<ul class="tip">';
    h += '<li><b>建除十二神 · ' + ex.jianchu.zh + ' ' + ex.jianchu.py + ' · ' + ex.jianchu.hu + '</b> — '
      + '<span class="ok">alkalmas (宜 yí):</span> ' + items(yiji.yi)
      + '<br><span class="no">nem alkalmas (忌 jì):</span> ' + items(yiji.ji) + '</li>';
    h += '<li><b>A nap ága (' + D.branches[bz.day.branch].zh + ' ' + D.branches[bz.day.branch].py + ')'
      + (bc ? ' a születési nap pillér (' + D.branches[bc.day.branch].zh + ' '
      + D.branches[bc.day.branch].py + ') ágán' : '') + ':</b> ' + relTxt + '</li>';
    h += '<li><b>神煞 shénshā:</b> <span class="ok">kedvező:</span> '
      + (tone.good.length ? tone.good.join('; ') : 'nincs')
      + ' · <span class="no">vigyázó:</span> ' + (tone.bad.length ? tone.bad.join('; ') : 'nincs')
      + (tone.neutral.length ? ' · semleges: ' + tone.neutral.join('; ') : '') + '</li>';
    h += '</ul>';
    h += exNote('jianchu');
    h += '<div class="foot">A 宜/忌 a hagyományos almanach (黄历) 建除-táblája – a régi változatok '
      + 'részleteikben eltérnek; a 神煞 jelek a három ágból (év, hónap, nap) számolva, az óra-pillér nélkül.</div>';
    return h;
  }

  function atText(at) {
    return at.length
      ? at.map(function (k) { return D.pillarBranchLabel[k]; }).join(', ')
      : 'nincs a chart három ágában';
  }

  function classicalHtml(bz) {
    var ex = L.extras(bz);
    if (!ex || !ex.lushen) { return ''; }
    var h = '<div class="sep"></div><div class="eyebrow">禄神 · 羊刃 · 红鸾 · 天喜</div><div class="dm">';
    h += '<div class="dm-line"><b>禄神 lùshén</b> <span class="big">' + ex.lushen.branch.zh + ' '
      + ex.lushen.branch.py + '</span> — ' + atText(ex.lushen.at) + '</div>' + exNote('lushen');
    h += '<div class="dm-line"><b>' + ex.yangren.zh + ' ' + ex.yangren.py + '</b> '
      + (ex.yangren.kind === 'yin' ? '(<span class="big">' : '<span class="big">')
      + ex.yangren.branch.zh + ' ' + ex.yangren.branch.py + '</span>'
      + (ex.yangren.kind === 'yin' ? ')' : '') + ' — ' + atText(ex.yangren.at) + '</div>'
      + '<div class="dm-note">' + ex.yangren.note + '</div>' + exNote('yangren');
    h += '<div class="dm-line"><b>红鸾 hóngluán</b> <span class="big">' + ex.hongluan.branch.zh + ' '
      + ex.hongluan.branch.py + '</span> — ' + atText(ex.hongluan.at) + '</div>' + exNote('hongluan');
    h += '<div class="dm-line"><b>天喜 tiānxǐ</b> <span class="big">' + ex.tianxi.branch.zh + ' '
      + ex.tianxi.branch.py + '</span> — ' + atText(ex.tianxi.at) + '</div>' + exNote('tianxi');
    h += '<div class="dm-note">Az év ága (' + bz.year.zh + ') adja a 红鸾-t, és annak 六冲 párja a 天喜.</div>';
    h += '</div>';

    h += '<div class="sep"></div><div class="eyebrow">特殊 nap-pillérek · a nap pilléren (' + bz.day.zh + ')</div><div class="dm">';
    ex.specialDays.days.forEach(function (d) {
      h += '<div class="dm-line"><b>' + d.zh + ' ' + d.py + '</b> — '
        + (d.hit ? '<b>találat</b>' : 'nem találat')
        + (d.key === 'tianshe' ? ' · az évszak a hónap ágából: ' + ex.specialDays.season + ' → '
          + ex.specialDays.tianshe.zh + ' ' + ex.specialDays.tianshe.py : '') + '</div>'
        + '<div class="dm-note">' + d.hu + '</div>';
    });
    h += '</div>';

    h += '<div class="sep"></div><div class="eyebrow">三奇 sānqí · a három nemes csillag</div><div class="dm">';
    h += '<div class="dm-line">a chart szárai (év–hónap–nap): <b>' + ex.sanqi.chartStems.zh + '</b> — '
      + (ex.sanqi.hit ? 'teljes 三奇' : 'nincs teljes 三奇') + '</div>';
    h += '<div class="dm-line">' + ex.sanqi.groups.map(function (g) {
      return (g.ok ? '✓ ' : '') + g.zh + ' ' + g.py + ' (' + g.stems + ')';
    }).join(' · ') + '</div>' + exNote('sanqi');
    h += '</div>';

    h += '<div class="sep"></div><div class="eyebrow">三合 · 三会 · 半合 · a három ágon</div><div class="dm">';
    if (ex.combos.length) {
      ex.combos.forEach(function (c) {
        h += '<div class="dm-line"><b>' + c.zh + ' ' + c.py + '</b> ' + c.group + ' ' + c.groupPy
          + ' · ' + c.hu + ' — ' + atText(c.at) + '</div>';
      });
    } else {
      h += '<div class="dm-line">a három ág (' + bz.year.zh + ' ' + bz.month.zh + ' ' + bz.day.zh
        + ') között nincs 三合, 三会 vagy 半合</div>';
    }
    h += exNote('combos') + '</div>';

    h += '<div class="sep"></div><div class="eyebrow">格局 géjü · a chart alaphangja</div><div class="dm">';
    h += '<div class="dm-line"><b>' + ex.geju.zh + ' ' + ex.geju.py + '</b> · ' + ex.geju.hu + '</div>';
    h += '<div class="dm-line">a hónap ága ' + ex.geju.monthBranch.zh + ' ' + ex.geju.monthBranch.py
      + ' → 本气 ' + ex.geju.qi.zh + ' ' + ex.geju.qi.py + ' → ' + ex.geju.god.zh + ' ' + ex.geju.god.py
      + ' (' + ex.geju.god.hu + ')</div>' + exNote('geju')
      + '<div class="dm-note">' + ex.geju.note + '</div>';
    h += '</div>';
    return h;
  }

  function liuyueHtml(bz) {
    if (!D.liuyueMeta || !D.sanhe || !L.liuyue) { return ''; }
    var now = new Date();
    var yr = L.solarYearOf(now);
    var mz = L.bazi(now).month.branch;
    var curM = ((mz + 11) % 12) || 12;
    var ly = L.liuyue(bz.day.stem, yr);
    var h = '<div class="sep"></div><div class="eyebrow">流月 liúyuè · ' + yr + ' év 12 hónapjának pillérei</div>';
    h += '<div class="ln">' + ly.map(function (x) {
      return '<div class="ln-row' + (x.month === curM ? ' now' : '') + '">'
        + '<span class="ln-y">' + (x.month === curM ? '▶ ' : '') + x.month + '.</span>'
        + '<span class="ln-z">' + x.zh + ' ' + x.py + '</span>'
        + '<span class="ln-g">' + x.god.zh + ' ' + x.god.py + ' · ' + x.god.hu + '</span>'
        + '<span class="ln-r">' + x.startTerm.zh + ' ' + x.startTerm.py + ' · ' + shortDate(x.start) + '</span>'
        + '</div>';
    }).join('') + '</div>';
    h += '<div class="dm-note">a hónapok a jieqi-határoktól váltanak (立春-tól 寅 hónap, 惊蛰-től 卯 …); a mostani hónap kiemelve.</div>';
    h += exNote('liuyue');
    return h;
  }

  function lunarBirthHtml() {
    var lb = D.birth && D.birth.lunar;
    if (!lb || !D.birth.lunarMeta) { return ''; }
    var m = D.birth.lunarMeta;
    var h = '<div class="sep"></div><div class="eyebrow">' + m.zh + ' ' + m.py + ' · a holdnaptári születésnap</div><div class="dm">';
    h += '<div class="dm-line"><b>' + lb.zh + ' ' + lb.py + '</b> · ' + lb.hu + ' · ' + lb.year + ' ('
      + lb.ganzhi.zh + ' ' + lb.ganzhi.py + ') ' + lb.ganzhi.animal.zh + ' ' + lb.ganzhi.animal.py
      + ' · ' + lb.ganzhi.animal.hu + '</div>';
    h += exNote('lunarBirth');
    h += '</div>';
    return h;
  }

  function chartHtml(bz, title, note, isBirth) {
    var dm = bz.dayMaster;
    var dmHu = (dm.pol === 'jin' ? 'jin' : 'jang') + ' ' + dm.elem + ' ('
      + (dm.pol === 'jin' ? 'yin' : 'yang') + ' ' + D.elemEn[dm.elem] + ')';
    var h = '<div class="sep"></div><div class="eyebrow chart-title">' + title + '</div>';
    h += '<div class="pillars">'
      + pillarHtml('年柱 niánzhù · év', bz.year, '', bz.stemGods.year)
      + pillarHtml('月柱 yuèzhù · hónap', bz.month, '', bz.stemGods.month)
      + pillarHtml('日柱 rìzhù · nap', bz.day, ' day') + '</div>';
    if (note) { h += '<div class="line hour-note">' + note + '</div>'; }
    h += hiddenHtml(bz) + exNote('hidden');
    h += '<div class="sep"></div><div class="eyebrow">五行 wǔxíng · elemszám (látható + rejtett szárak)</div>';
    h += elementsHtml(bz.elements) + exNote('wuxing');
    h += '<div class="dm">';
    h += '<div class="dm-line"><b>日主 rìzhǔ · nap mestere</b> <span class="big">' + dm.zh + ' ' + dm.py
      + '</span> · ' + dmHu + '</div>' + exNote('dayMaster');
    h += '<div class="dm-line"><b>月令 yuèlìng · hónap ága</b> ' + bz.monthBranch.zh + ' ' + bz.monthBranch.py
      + ' · ' + bz.monthBranch.elem + ' → <b>fő qi</b> ' + bz.monthQi.zh + ' ' + bz.monthQi.py
      + ' · ' + bz.monthQi.elem + '</div>' + exNote('monthQi');
    h += '<div class="dm-line"><b>十神 shíshén · tíz isten</b> <span class="big">' + bz.tenGod.zh + ' '
      + bz.tenGod.py + ' · ' + bz.tenGod.hu + '</span></div>';
    h += exNote('tenGod');
    h += '<div class="dm-note">' + bz.tenGod.note + '</div>';
    h += '<div class="dm-line"><b>十二长生 ' + "shí'èr chángshēng" + '</b> a nap mestere (' + dm.zh + ' '
      + dm.py + ') a havi ágon (' + bz.monthBranch.zh + ' ' + bz.monthBranch.py + '): <span class="big">'
      + bz.changSheng.zh + ' ' + bz.changSheng.py + '</span> · ' + bz.changSheng.hu + '</div>'
      + exNote('changSheng');
    h += '</div>';
    h += '<div class="sep"></div><div class="eyebrow">纳音 nàyīn · a pillérek elem-képe</div>';
    h += nayinHtml(bz) + exNote('nayin');
    h += extraHtml(bz);
    if (isBirth) {
      h += classicalHtml(bz);
      h += lunarBirthHtml();
      h += liuyueHtml(bz);
      h += dayunHtml();
      h += liunianHtml(bz);
    }
    h += chartFoot(bz);
    return h;
  }

  // ---- Mai szerencse: 喜用 elemek/színek/irányok, 六冲/六合, 十二时辰 ----
  function luckItemsHtml(items) {
    return items.map(function (it) {
      return '<span class="lk-item"><span class="lk-elem">' + it.elem.zh + ' ' + it.elem.py + ' · ' + it.elem.hu + '</span>'
        + '<span class="lk-col">' + it.color.zh + ' ' + it.color.py + ' · ' + it.color.hu + '</span>'
        + '<span class="lk-dir">' + it.dir.zh + ' ' + it.dir.py + ' · ' + it.dir.hu + '</span></span>';
    }).join('');
  }

  function luckHtml(bz, label) {
    var l = L.luckOf(bz);
    return '<div class="eyebrow cg-title">喜用 xǐyòng · kedvező elemek (' + label + ' · ' + l.strength + ' 日主 rìzhǔ)</div>'
      + '<div class="lk"><div class="lk-row"><span class="lk-lab ok">Kedvező</span><span class="lk-list">'
      + luckItemsHtml(l.lucky) + '</span></div>'
      + '<div class="lk-row"><span class="lk-lab no">Kerülendő</span><span class="lk-list">'
      + luckItemsHtml(l.avoid) + '</span></div></div>';
  }

  function hoursHtml(bz) {
    return '<div class="hours">' + L.luckyHours(bz).map(function (h) {
      return '<div class="hour' + (h.lucky ? ' ok' : ' no') + '"><div class="h-z">' + h.zh + ' ' + h.py
        + '<span class="h-mark">' + (h.lucky ? MARK_GOOD : MARK_BAD) + '</span></div>'
        + '<div class="h-h">' + h.hour.zh + ' ' + h.hour.py + '</div>'
        + '<div class="h-s">' + h.state.zh + ' ' + h.state.py + ' · ' + h.state.hu + '</div>'
        + (h.noble ? '<div class="h-n">' + NOBLE_TXT + '</div>' : '')
        + '<div class="h-t">' + h.span + '</div></div>';
    }).join('') + '</div>';
  }

  function luckBlock(bz, bc) {
    var h = '<div class="sep"></div><div class="eyebrow luck-title">Mai szerencse</div>';
    h += exNote('xiyong');
    h += luckHtml(bz, 'a mai nap');
    if (bc) {
      var rel = L.dayRelation(bz.day.branch, bc.day.branch);
      h += '<div class="line rel">' + rel.zh + ' ' + rel.py + ' · ' + rel.hu
        + ' <span class="when">(a mai nap ' + D.branches[bz.day.branch].zh + ' a születési nap pillér '
        + D.branches[bc.day.branch].zh + ' ágán)</span></div>';
      h += luckHtml(bc, 'a születési chart');
    }
    h += '<div class="eyebrow cg-title">十二时辰 ' + "shí'èr shíchén" + ' · a mai nap órái (吉 jí · kedvező, 忌 jì · kerülendő)</div>';
    h += hoursHtml(bz);
    h += '<div class="foot">A 喜用 xǐyòng egyszerű, dokumentált szabály: a 日主 rìzhǔ ereje (saját elemének '
      + 'darabja a mérlegben) és a hiányzó elemek. Az óra kedvező (吉 jí), ha a 建除 jiànchú-száma '
      + 'kedvező (建 除 满 定 执 成 开) és emellett 贵人 guìrén pártfogó óra vagy a 喜用 elem a száza/ága. '
      + 'Mindez a naptól számolva, óra nélkül.</div>';
    return h;
  }

  function renderLunar(now) {
    var card = $('lunar');
    try {
      renderLunarBody(now, card);
    } catch (e) {
      showError(e);
    }
  }

  function renderLunarBody(now, card) {
    var lun = L.solarToLunar(now.getFullYear(), now.getMonth() + 1, now.getDate());
    if (!lun) {
      card.innerHTML = '<div class="line">A holdnaptár 1900 és 2100 között érvényes.</div>';
      return;
    }
    var month = D.months[lun.month - 1];
    var gz = L.ganzhi(lun.year);
    var cur = L.currentTerm(now);
    var nxt = L.nextTerm(now);
    var fests = L.festivals(now, 3);
    var bz = L.bazi(now);
    var monthZh = (lun.leap ? '闰' : '') + month.zh;
    var monthPy = (lun.leap ? 'rùn' : '') + month.py;
    var monthHu = (lun.leap ? 'szökő ' : '') + month.hu;
    var h = '';

    h += '<div class="eyebrow">农历 nónglì · holdnaptár</div>';
    h += '<div class="lunar-main"><span class="lunar-month">' + monthZh + '</span>'
      + '<span class="lunar-day">' + lun.day + '</span></div>';
    h += '<div class="line">' + monthZh + ' ' + monthPy + ' · ' + monthHu + ' · ' + lun.day + '. nap</div>';
    h += '<div class="line strong">' + gz.zh + ' ' + gz.py + ' · ' + cap(gz.animal.hu) + ' éve '
      + '<span class="when">' + gz.animal.zh + ' ' + gz.animal.py + ' · ' + gz.animal.hu + '</span></div>';

    if (cur || nxt) {
      h += '<div class="sep"></div><div class="eyebrow">节气 jiéqì · napforduló-szakasz</div>';
      if (cur) {
        h += '<div class="line strong">' + cur.meta.zh + ' ' + cur.meta.py + ' · ' + cur.meta.hu
          + ' <span class="when">' + shortDate(cur.date) + ' ' + shortTime(cur.date) + '</span></div>';
      }
      if (nxt) {
        h += '<div class="line">→ ' + nxt.meta.zh + ' ' + nxt.meta.py + ' · ' + nxt.meta.hu
          + ' <span class="when">' + shortDate(nxt.date) + ' ' + shortTime(nxt.date) + ' · '
          + when(daysBetween(now, nxt.date)) + '</span></div>';
      }
    }

    if (bz) { h += tipHtml(bz, D.birth && D.birth.chart); }
    if (bz) { h += chartHtml(bz, '八字 bāzì · a mai nap három pillére', null, false); }
    if (D.birth && D.birth.chart) { h += chartHtml(D.birth.chart, D.birth.title, D.birth.hourNote, true); }
    if (bz) { h += luckBlock(bz, D.birth && D.birth.chart); }

    if (fests.length) {
      h += '<div class="sep"></div><div class="eyebrow">节日 jiérì · ünnepek</div><ul class="fest">';
      fests.forEach(function (f) {
        h += '<li><span class="name">' + f.zh + ' ' + f.py + ' · ' + f.hu + '</span>'
          + '<span class="when">' + shortDate(f.date) + ' · ' + when(f.days) + '</span></li>';
      });
      h += '</ul>';
    }

    if (!selfResult.ok) {
      h += '<div class="foot warn">A beépített holdnaptár-önteszt hibát jelzett: '
        + selfResult.failed.join(', ') + '</div>';
    }
    card.innerHTML = h;
  }

  // ---- mai teendők (csak olvasható: a lapon nem lehet új teendőt írni) ------
  var todoState = null;

  function todayKey(now) {
    return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  }

  function loadTodos(now) {
    var saved = store('todos');
    var key = todayKey(now);
    if (!saved || saved.date !== key) {
      var keep = (saved && Array.isArray(saved.items))
        ? saved.items.filter(function (it) { return !it.done; }) : [];
      saved = { date: key, items: keep };
      store('todos', saved);
    }
    return saved;
  }

  function renderTodos() {
    var list = $('todo-list');
    list.innerHTML = '';
    var items = (todoState && Array.isArray(todoState.items)) ? todoState.items : [];
    if (!items.length) {
      list.appendChild(el('li', 'empty', 'Még nincs teendő mára.'));
    }
    items.forEach(function (it) {
      var li = el('li', 'todo-item' + (it.done ? ' done' : ''));
      li.appendChild(el('span', 'todo-mark', it.done ? '✓' : '○'));
      li.appendChild(el('span', 'todo-text', it.text));
      list.appendChild(li);
    });
    var done = items.filter(function (i) { return i.done; }).length;
    $('todo-count').textContent = items.length ? done + '/' + items.length + ' kész' : '';
  }

  // ---- indítás -------------------------------------------------------------
  try { todoState = loadTodos(new Date()); renderTodos(); } catch (e) { showError(e); }
  tick();

  // a Jennilla képei: a PWA-ban helyi img/jennilla-*.webp, az iframe-ben a közös asset
  var topLevel = true;
  try { topLevel = window.self === window.top; } catch (e) { topLevel = false; }
  var DINO_DIR = topLevel ? 'img/jennilla-'
    : DINO_FALLBACK.replace(/jenny-idle\.webp$/, 'jenny-');
  function dinoFrame(name) { return DINO_DIR + name + '.webp'; }

  var dino = $('dino-img');
  if (dino) {
    // az iframe-ben (idegen origin, token az index.html URL-jében) a relatív kép nem
    // töltődik le: ott eleve a közös asset útvonalát állítjuk be, hibaüzenet nélkül
    if (!topLevel) { dino.setAttribute('src', dinoFrame('idle')); }
    var dinoFailed = function () {
      if (dino.getAttribute('src') !== DINO_FALLBACK) { dino.setAttribute('src', DINO_FALLBACK); return; }
      if (dino.parentNode) { dino.parentNode.style.display = 'none'; }
    };
    dino.addEventListener('error', dinoFailed);
    if (dino.complete && !dino.naturalWidth) { dinoFailed(); }
  }

  // ---- Jennilla színész: kb. 15–31 másodpercenként egy rövid jelenet -----------
  // A keret (.dino) és a kép mérete nem változik: csak az img src-je és a transform
  // mozog, így a lap nem ugrál. Reduced-motion esetén a kép állva marad.
  var reducedMotion = false;
  try { reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var SCENES = {
    // 4 kocka × 500 ms = 2,0 s: integetés (hello1, idle, hello1, hello1), helyben
    hello: { frames: ['hello1', 'idle', 'hello1', 'hello1'], step: 500, shift: 0 },
    // 6 kocka × 300 ms = 1,8 s: séta (walk1/walk2 váltakozva), közben 6 px-rel arébb
    // csúszik (transform az img-en), a jelenet végén visszacsúszik a helyére
    walk: { frames: ['walk1', 'walk2', 'walk1', 'walk2', 'walk1', 'walk2'], step: 300, shift: 6 }
  };

  function playScene(img, name) {
    var scene = SCENES[name], i = 0;
    img.style.transition = 'transform .25s ease';
    (function step() {
      if (i >= scene.frames.length) {
        img.style.transform = '';
        img.style.transition = '';
        img.setAttribute('src', dinoFrame('idle'));
        return;
      }
      if (scene.shift) {
        img.style.transform = 'translateX('
          + Math.round(scene.shift * (i + 1) / scene.frames.length) + 'px)';
      }
      img.setAttribute('src', dinoFrame(scene.frames[i]));
      i += 1;
      setTimeout(step, scene.step);
    })();
  }

  if (dino && !reducedMotion) {
    (function schedule() {
      setTimeout(function () {
        playScene(dino, Math.random() < 0.5 ? 'hello' : 'walk');
        schedule();
      }, 15000 + Math.floor(Math.random() * 16000));
    })();
  }

  // A service worker csak a saját (GitHub Pages) PWA-ban kell: a Jenny App iframe-jében
  // (opaque origin) nem lehet és nem is kell regisztrálni.
  if (topLevel && 'serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
    });
  }
})();
