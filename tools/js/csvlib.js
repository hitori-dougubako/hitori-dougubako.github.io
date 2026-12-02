/*
 * CSVの読み書きと、日付・金額の読み取り（ブラウザの中だけで動きます。外部には何も送りません）
 * ブラウザでは window.CsvLib、Node.js では require('./csvlib.js') で使えます。
 */
(function (root) {
  'use strict';

  /** 文字コードを判別して文字列にする。bytes は Uint8Array。force は 'auto' | 'utf-8' | 'shift_jis' */
  function decode(bytes, force) {
    var hasBom = bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF;
    if (force === 'utf-8') {
      return { text: new TextDecoder('utf-8').decode(hasBom ? bytes.subarray(3) : bytes), encoding: hasBom ? 'UTF-8（BOMあり）' : 'UTF-8' };
    }
    if (force === 'shift_jis') {
      return { text: new TextDecoder('shift_jis').decode(bytes), encoding: 'Shift_JIS' };
    }
    if (hasBom) return { text: new TextDecoder('utf-8').decode(bytes.subarray(3)), encoding: 'UTF-8（BOMあり）' };
    try {
      return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'UTF-8' };
    } catch (e) {
      return { text: new TextDecoder('shift_jis').decode(bytes), encoding: 'Shift_JIS' };
    }
  }

  /** CSVの文字列を、行×列の配列にする（"" で囲まれた中の , や改行にも対応） */
  function parse(text) {
    var rows = [], row = [], field = '', i = 0, inQuotes = false, c;
    while (i < text.length) {
      c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQuotes = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"') { inQuotes = true; i++; continue; }
      if (c === ',') { row.push(field); field = ''; i++; continue; }
      if (c === '\r') { i++; continue; }
      if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
      field += c; i++;
    }
    if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
    // 中身が全部空の行（最後の空行など）は除く
    return rows.filter(function (r) { return r.some(function (v) { return v !== ''; }); });
  }

  /** 行×列の配列を、Excelで開けるCSV文字列にする（先頭にBOMをつける場合は bom=true） */
  function stringify(rows, bom) {
    var body = rows.map(function (r) {
      return r.map(function (v) {
        var s = v === null || v === undefined ? '' : String(v);
        return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n') + '\r\n';
    return (bom ? '﻿' : '') + body;
  }

  /** 日付を読む。「2026/11/30」「2026-11-30 23:59」「2026年11月30日」などに対応。読めなければ null */
  function parseDate(s) {
    var t = String(s === undefined || s === null ? '' : s).trim();
    var m = t.match(/^(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})日?(?:[ T].*)?$/);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
    return { y: y, m: mo, d: d };
  }

  /** 金額を読む。「1,200」「¥1200」「1200円」「-300」に対応。空や数字でなければ null */
  function parseAmount(s) {
    var t = String(s === undefined || s === null ? '' : s).replace(/[,\s¥￥円]/g, '');
    if (t === '' || !/^-?\d+(\.\d+)?$/.test(t)) return null;
    return Number(t);
  }

  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

  /** 選んだ列（0始まりの番号の配列）だけを残す。足りない列は空欄にする */
  function selectColumns(rows, cols) {
    return rows.map(function (r) { return cols.map(function (c) { return c < r.length ? r[c] : ''; }); });
  }

  var CsvLib = { decode: decode, parse: parse, stringify: stringify, parseDate: parseDate, parseAmount: parseAmount,
    daysInMonth: daysInMonth, selectColumns: selectColumns };
  if (typeof module !== 'undefined' && module.exports) module.exports = CsvLib; else root.CsvLib = CsvLib;
})(this);
