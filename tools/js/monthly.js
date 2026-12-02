/*
 * 注文CSVの月別集計（ブラウザの中だけで動きます。外部には何も送りません）
 * ブラウザでは window.Monthly、Node.js では require('./monthly.js') で使えます（csvlib.js が必要）。
 */
(function (root) {
  'use strict';
  var CsvLib = (typeof module !== 'undefined' && module.exports) ? require('./csvlib.js') : root.CsvLib;

  /**
   * @param {Array<Array<string>>} rows 1行目が見出しのCSV
   * @param {Object} o { dateCol, amountCol, idCol, statusCol（使わないときは -1）, cancelWords: ['キャンセル'] }
   *   列は0始まりの番号
   * @return {{ months: [{month, total, orders, lines}], cancelled, skipped: [{line, reason}] }}
   */
  function summarize(rows, o) {
    var words = (o.cancelWords || []).map(function (w) { return String(w).trim(); }).filter(Boolean);
    var months = {}, skipped = [], cancelled = 0, seen = {}, orderDate = {}, cancelledIds = {};
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i], line = i + 1;  // CSVの行番号（1行目は見出し）
      var cell = function (c) { return c >= 0 && c < r.length ? String(r[c]).trim() : ''; };
      var id = cell(o.idCol);
      // キャンセル：状態の列に指定の言葉があれば、その注文（同じ注文番号の他の行も）を除く
      if (o.statusCol >= 0 && words.length) {
        var st = cell(o.statusCol);
        if (words.some(function (w) { return st.indexOf(w) !== -1; })) { if (id) cancelledIds[id] = true; cancelled++; continue; }
      }
      if (id && cancelledIds[id]) { cancelled++; continue; }
      if (!id) { skipped.push({ line: line, reason: '注文番号が空欄です' }); continue; }
      var d = CsvLib.parseDate(cell(o.dateCol));
      // 2行目以降の日付が空欄の注文（Shopifyなど）は、同じ注文番号の前の行の日付を使う
      if (!d && cell(o.dateCol) === '' && orderDate[id]) d = orderDate[id];
      if (!d) { skipped.push({ line: line, reason: '日付が読めません（' + (cell(o.dateCol) || '空欄') + '）' }); continue; }
      if (!orderDate[id]) orderDate[id] = d;
      var amount = CsvLib.parseAmount(cell(o.amountCol));
      if (amount === null) { skipped.push({ line: line, reason: '金額が数字ではありません（' + (cell(o.amountCol) || '空欄') + '）' }); continue; }
      var month = d.y + '-' + ('0' + d.m).slice(-2);
      var mo = months[month] || (months[month] = { month: month, total: 0, orders: 0, lines: 0 });
      mo.total += amount;
      mo.lines++;
      if (!seen[month + '|' + id]) { seen[month + '|' + id] = true; mo.orders++; }
    }
    var list = Object.keys(months).sort().map(function (k) {
      var x = months[k]; x.total = Math.round(x.total * 100) / 100; return x;
    });
    return { months: list, cancelled: cancelled, skipped: skipped };
  }

  /** 結果をCSV用の行にする */
  function toRows(result) {
    var out = [['月', '売上合計', '注文数', '行数']];
    var t = 0, n = 0, l = 0;
    result.months.forEach(function (m) { out.push([m.month, m.total, m.orders, m.lines]); t += m.total; n += m.orders; l += m.lines; });
    out.push(['合計', Math.round(t * 100) / 100, n, l]);
    return out;
  }

  var Monthly = { summarize: summarize, toRows: toRows };
  if (typeof module !== 'undefined' && module.exports) module.exports = Monthly; else root.Monthly = Monthly;
})(this);
