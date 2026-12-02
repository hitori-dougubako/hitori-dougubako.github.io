/*
 * 支払期限の計算（ブラウザの中だけで動きます。外部には何も送りません）
 * ブラウザでは window.PayDue、Node.js では require('./paydue.js') で使えます。
 */
(function (root) {
  'use strict';

  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function key(d) { return d.y + '-' + ('0' + d.m).slice(-2) + '-' + ('0' + d.d).slice(-2); }
  function weekday(d) { return new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay(); }  // 0=日 … 6=土
  function addMonths(y, m, n) { var t = (y * 12 + (m - 1)) + n; return { y: Math.floor(t / 12), m: (t % 12) + 1 }; }
  function addDays(d, n) {
    var t = new Date(Date.UTC(d.y, d.m - 1, d.d + n));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }
  function cmp(a, b) { return key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0; }

  /** 祝日CSV（date,name）の文字列から、{ 'YYYY-MM-DD': 名前 } を作る */
  function parseHolidays(csvText) {
    var map = {}, years = {};
    csvText.split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2}),(.*)$/);
      if (m) { map[key({ y: +m[1], m: +m[2], d: +m[3] })] = m[4].trim(); years[+m[1]] = true; }
    });
    return { map: map, years: Object.keys(years).map(Number).sort() };
  }

  /**
   * 休みの日かどうか。理由（'土曜日' '日曜日' 祝日名 '年末年始'）か、休みでなければ ''
   */
  function holidayReason(d, holidays, yearEnd) {
    var w = weekday(d);
    if (w === 6) return '土曜日';
    if (w === 0) return '日曜日';
    if (holidays && holidays.map[key(d)]) return holidays.map[key(d)];
    if (yearEnd && ((d.m === 12 && d.d === 31) || (d.m === 1 && d.d <= 3))) return '年末年始';
    return '';
  }

  /**
   * 支払期限を計算する。
   * @param {Object} o
   *   base: {y,m,d} 請求日（または納品日）
   *   closing: 1〜31 の数字 または 'end'（月末締め）
   *   monthOffset: 0=当月 1=翌月 2=翌々月 3=3か月後
   *   payDay: 1〜31 の数字 または 'end'（月末払い）
   *   adjust: 'before'（前の営業日）| 'after'（次の営業日）| 'none'（そのまま）
   *   holidays: parseHolidays() の結果（無くてもよい）
   *   yearEnd: true なら 12/31〜1/3 も休みとして扱う
   * @return {{closingDate, rawDue, due, moved: Array, warnings: Array}}
   */
  function compute(o) {
    var b = o.base;
    // 1. 締め日：請求日がその月の締め日より後なら、次の月の締めになる
    var cy = b.y, cm = b.m;
    if (o.closing !== 'end') {
      var cdThis = Math.min(o.closing, daysInMonth(b.y, b.m));
      if (b.d > cdThis) { var nx = addMonths(b.y, b.m, 1); cy = nx.y; cm = nx.m; }
    }
    var closingDate = { y: cy, m: cm, d: o.closing === 'end' ? daysInMonth(cy, cm) : Math.min(o.closing, daysInMonth(cy, cm)) };

    // 2. 支払日：締めの月から何か月後か、何日か（その月に無い日なら月末）
    var pm = addMonths(cy, cm, o.monthOffset);
    var last = daysInMonth(pm.y, pm.m);
    var rawDue = { y: pm.y, m: pm.m, d: o.payDay === 'end' ? last : Math.min(o.payDay, last) };

    var warnings = [];
    if (cmp(rawDue, closingDate) < 0) warnings.push('支払日が締め日より前になります。条件（締め日・支払月）を確かめてください。');
    if (o.payDay !== 'end' && o.payDay > last) warnings.push(pm.m + '月には' + o.payDay + '日が無いため、月末（' + last + '日）にしました。');

    // 3. 土日・祝日（・年末年始）なら動かす
    var due = rawDue, moved = [];
    if (o.adjust !== 'none') {
      var step = o.adjust === 'before' ? -1 : 1, reason;
      for (var guard = 0; guard < 20 && (reason = holidayReason(due, o.holidays, o.yearEnd)); guard++) {
        moved.push({ date: due, reason: reason });
        due = addDays(due, step);
      }
    } else {
      var r = holidayReason(due, o.holidays, o.yearEnd);
      if (r) warnings.push('支払日は休みの日（' + r + '）です。');
    }
    if (o.holidays && o.holidays.years.length) {
      var minY = o.holidays.years[0], maxY = o.holidays.years[o.holidays.years.length - 1];
      if (due.y < minY || due.y > maxY || rawDue.y < minY || rawDue.y > maxY) {
        warnings.push('祝日のデータは' + minY + '〜' + maxY + '年分です。この範囲の外の祝日は考えていません。');
      }
    }
    return { closingDate: closingDate, rawDue: rawDue, due: due, moved: moved, warnings: warnings };
  }

  var PayDue = { compute: compute, parseHolidays: parseHolidays, holidayReason: holidayReason, key: key, weekday: weekday };
  if (typeof module !== 'undefined' && module.exports) module.exports = PayDue; else root.PayDue = PayDue;
})(this);
