/**
 * Offline ISO/IEC 18004 QR Code SVG generator (Versions 1-6, Byte mode, EC Level M/L).
 * Ported from S.K. Studios HostBoard pure-TS qrEncoder with zero external calls.
 */
(function (global) {
  'use strict';

  var VERSION_SPECS = [
    { version: 1, ecLevel: 'M', totalCodewords: 26, dataCodewords: 16, blockCount: 1, dataPerBlock: 16, ecPerBlock: 10, maxBytes: 14 },
    { version: 1, ecLevel: 'L', totalCodewords: 26, dataCodewords: 19, blockCount: 1, dataPerBlock: 19, ecPerBlock: 7, maxBytes: 17 },
    { version: 2, ecLevel: 'M', totalCodewords: 44, dataCodewords: 28, blockCount: 1, dataPerBlock: 28, ecPerBlock: 16, maxBytes: 26 },
    { version: 2, ecLevel: 'L', totalCodewords: 44, dataCodewords: 34, blockCount: 1, dataPerBlock: 34, ecPerBlock: 10, maxBytes: 32 },
    { version: 3, ecLevel: 'M', totalCodewords: 70, dataCodewords: 44, blockCount: 1, dataPerBlock: 44, ecPerBlock: 26, maxBytes: 42 },
    { version: 3, ecLevel: 'L', totalCodewords: 70, dataCodewords: 55, blockCount: 1, dataPerBlock: 55, ecPerBlock: 15, maxBytes: 53 },
    { version: 4, ecLevel: 'M', totalCodewords: 100, dataCodewords: 64, blockCount: 2, dataPerBlock: 32, ecPerBlock: 18, maxBytes: 62 },
    { version: 4, ecLevel: 'L', totalCodewords: 100, dataCodewords: 80, blockCount: 1, dataPerBlock: 80, ecPerBlock: 20, maxBytes: 78 },
    { version: 5, ecLevel: 'M', totalCodewords: 134, dataCodewords: 86, blockCount: 2, dataPerBlock: 43, ecPerBlock: 24, maxBytes: 84 },
    { version: 5, ecLevel: 'L', totalCodewords: 134, dataCodewords: 108, blockCount: 1, dataPerBlock: 108, ecPerBlock: 26, maxBytes: 106 },
    { version: 6, ecLevel: 'M', totalCodewords: 172, dataCodewords: 108, blockCount: 4, dataPerBlock: 27, ecPerBlock: 16, maxBytes: 106 },
    { version: 6, ecLevel: 'L', totalCodewords: 172, dataCodewords: 136, blockCount: 2, dataPerBlock: 68, ecPerBlock: 18, maxBytes: 134 }
  ];

  var GF_EXP = new Uint8Array(512);
  var GF_LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) {
        x ^= 0x11d;
      }
    }
    for (var j = 255; j < 512; j++) {
      GF_EXP[j] = GF_EXP[j - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function buildRsGenerator(ecCount) {
    var poly = new Uint8Array([1]);
    for (var i = 0; i < ecCount; i++) {
      var next = new Uint8Array(poly.length + 1);
      var factor = GF_EXP[i];
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function computeRsEcc(data, ecCount) {
    var gen = buildRsGenerator(ecCount);
    var rem = new Uint8Array(data.length + ecCount);
    rem.set(data, 0);
    for (var i = 0; i < data.length; i++) {
      var lead = rem[i];
      if (lead !== 0) {
        for (var j = 0; j < gen.length; j++) {
          rem[i + j] ^= gfMul(gen[j], lead);
        }
      }
    }
    return rem.slice(data.length);
  }

  function encodeUtf8Bytes(input) {
    var bytes = [];
    for (var i = 0; i < input.length; i++) {
      var code = input.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < input.length) {
        var low = input.charCodeAt(++i);
        var cp = ((code - 0xd800) << 10) + (low - 0xdc00) + 0x10000;
        bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }
    return new Uint8Array(bytes);
  }

  function selectVersionSpec(byteLength, preferredEcLevel) {
    var ordered = [];
    for (var i = 0; i < VERSION_SPECS.length; i++) {
      var s = VERSION_SPECS[i];
      if (preferredEcLevel === 'M') {
        if (s.ecLevel === 'M') ordered.push(s);
      } else if (s.ecLevel === 'L') {
        ordered.push(s);
      }
    }
    if (preferredEcLevel === 'M') {
      for (var j = 0; j < VERSION_SPECS.length; j++) {
        var sl = VERSION_SPECS[j];
        if (sl.ecLevel === 'L' && sl.maxBytes > 106) ordered.push(sl);
      }
    }
    for (var k = 0; k < ordered.length; k++) {
      if (byteLength <= ordered[k].maxBytes) return ordered[k];
    }
    throw new Error('QR payload exceeds Version 6 capacity (134 bytes).');
  }

  function encodeDataCodewords(bytes, spec) {
    var totalBits = spec.dataCodewords * 8;
    var bits = [];
    function pushBits(val, len) {
      for (var i = len - 1; i >= 0; i--) {
        bits.push((val >> i) & 1);
      }
    }
    pushBits(4, 4);
    pushBits(bytes.length, 8);
    for (var i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }
    var terminatorLen = Math.min(4, totalBits - bits.length);
    for (var t = 0; t < terminatorLen; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    var out = new Uint8Array(spec.dataCodewords);
    for (var b = 0; b < bits.length; b += 8) {
      var byteVal = 0;
      for (var bit = 0; bit < 8; bit++) {
        byteVal = (byteVal << 1) | bits[b + bit];
      }
      out[b / 8] = byteVal;
    }
    var padIdx = bits.length / 8;
    var toggle = true;
    while (padIdx < spec.dataCodewords) {
      out[padIdx++] = toggle ? 0xec : 0x11;
      toggle = !toggle;
    }
    return out;
  }

  function interleaveBlocks(dataCodewords, spec) {
    var dataBlocks = [];
    var ecBlocks = [];
    for (var b = 0; b < spec.blockCount; b++) {
      var start = b * spec.dataPerBlock;
      var block = dataCodewords.slice(start, start + spec.dataPerBlock);
      dataBlocks.push(block);
      ecBlocks.push(computeRsEcc(block, spec.ecPerBlock));
    }
    var finalCodewords = new Uint8Array(spec.totalCodewords);
    var cursor = 0;
    for (var i = 0; i < spec.dataPerBlock; i++) {
      for (var d = 0; d < spec.blockCount; d++) {
        finalCodewords[cursor++] = dataBlocks[d][i];
      }
    }
    for (var e = 0; e < spec.ecPerBlock; e++) {
      for (var c = 0; c < spec.blockCount; c++) {
        finalCodewords[cursor++] = ecBlocks[c][e];
      }
    }
    return finalCodewords;
  }

  function makeBoolGrid(size) {
    var g = [];
    for (var r = 0; r < size; r++) {
      var row = [];
      for (var c = 0; c < size; c++) row.push(false);
      g.push(row);
    }
    return g;
  }

  function createFunctionGrid(version) {
    var size = 17 + 4 * version;
    var base = makeBoolGrid(size);
    var reserved = makeBoolGrid(size);

    function setModule(r, c, dark) {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        base[r][c] = dark;
        reserved[r][c] = true;
      }
    }

    function placeFinder(top, left) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var r = top + dr;
          var c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          var inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          var onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          var inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setModule(r, c, inOuter && (onBorder || inCore));
        }
      }
    }

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    if (version >= 2) {
      var center = size - 7;
      for (var dr = -2; dr <= 2; dr++) {
        for (var dc = -2; dc <= 2; dc++) {
          var dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setModule(center + dr, center + dc, dark);
        }
      }
    }

    for (var i = 8; i < size - 8; i++) {
      var tDark = i % 2 === 0;
      if (!reserved[6][i]) setModule(6, i, tDark);
      if (!reserved[i][6]) setModule(i, 6, tDark);
    }

    setModule(4 * version + 9, 8, true);

    for (var f = 0; f <= 8; f++) {
      if (f !== 6) {
        reserved[8][f] = true;
        reserved[f][8] = true;
      }
    }
    for (var s = size - 8; s < size; s++) reserved[8][s] = true;
    for (var v = size - 7; v < size; v++) reserved[v][8] = true;

    return { size: size, base: base, reserved: reserved };
  }

  function placeDataBits(size, reserved, codewords) {
    var dataGrid = makeBoolGrid(size);
    var totalBits = codewords.length * 8;
    var bitIndex = 0;
    var goingUp = true;

    for (var rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
      if (rightCol === 6) rightCol = 5;
      for (var step = 0; step < size; step++) {
        var r = goingUp ? size - 1 - step : step;
        for (var offset = 0; offset < 2; offset++) {
          var c = rightCol - offset;
          if (!reserved[r][c] && bitIndex < totalBits) {
            var byteIdx = bitIndex >> 3;
            var shift = 7 - (bitIndex & 7);
            dataGrid[r][c] = ((codewords[byteIdx] >> shift) & 1) === 1;
            bitIndex++;
          }
        }
      }
      goingUp = !goingUp;
    }
    return dataGrid;
  }

  function maskCondition(maskId, r, c) {
    switch (maskId) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  }

  function computeFormatBits(ecLevel, maskId) {
    var ecCode = ecLevel === 'L' ? 1 : 0;
    var data = (ecCode << 3) | maskId;
    var rem = data << 10;
    var generator = 0x537;
    for (var bit = 14; bit >= 10; bit--) {
      if ((rem >> bit) & 1) rem ^= generator << (bit - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function writeFormatInfo(grid, size, formatBits) {
    function bitAt(pos) { return ((formatBits >> pos) & 1) === 1; }
    var topLeft = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (var i = 0; i < 15; i++) {
      grid[topLeft[i][0]][topLeft[i][1]] = bitAt(14 - i);
    }
    for (var b = 0; b < 7; b++) grid[size - 1 - b][8] = bitAt(14 - b);
    for (var t = 0; t < 8; t++) grid[8][size - 8 + t] = bitAt(7 - t);
  }

  function evaluatePenalty(grid, size) {
    var penalty = 0;
    for (var i = 0; i < size; i++) {
      var rowRun = 1;
      var colRun = 1;
      for (var j = 1; j < size; j++) {
        if (grid[i][j] === grid[i][j - 1]) rowRun++;
        else {
          if (rowRun >= 5) penalty += 3 + (rowRun - 5);
          rowRun = 1;
        }
        if (grid[j][i] === grid[j - 1][i]) colRun++;
        else {
          if (colRun >= 5) penalty += 3 + (colRun - 5);
          colRun = 1;
        }
      }
      if (rowRun >= 5) penalty += 3 + (rowRun - 5);
      if (colRun >= 5) penalty += 3 + (colRun - 5);
    }
    for (var r = 0; r < size - 1; r++) {
      for (var c = 0; c < size - 1; c++) {
        var v = grid[r][c];
        if (grid[r][c + 1] === v && grid[r + 1][c] === v && grid[r + 1][c + 1] === v) penalty += 3;
      }
    }
    var fwd = [true, false, true, true, true, false, true, false, false, false, false];
    var rev = [false, false, false, false, true, false, true, true, true, false, true];
    function matchPat(line, start, pat) {
      for (var k = 0; k < 11; k++) {
        if (line[start + k] !== pat[k]) return false;
      }
      return true;
    }
    for (var rr = 0; rr < size; rr++) {
      for (var cc = 0; cc <= size - 11; cc++) {
        if (matchPat(grid[rr], cc, fwd) || matchPat(grid[rr], cc, rev)) penalty += 40;
      }
    }
    for (var cc2 = 0; cc2 < size; cc2++) {
      var col = [];
      for (var r2 = 0; r2 < size; r2++) col.push(grid[r2][cc2]);
      for (var rr2 = 0; rr2 <= size - 11; rr2++) {
        if (matchPat(col, rr2, fwd) || matchPat(col, rr2, rev)) penalty += 40;
      }
    }
    var darkCount = 0;
    for (var rd = 0; rd < size; rd++) {
      for (var cd = 0; cd < size; cd++) {
        if (grid[rd][cd]) darkCount++;
      }
    }
    var darkPercent = (darkCount * 100) / (size * size);
    penalty += Math.floor(Math.abs(darkPercent - 50) / 5) * 10;
    return penalty;
  }

  function encodeMatrix(text, ecLevel) {
    var utf8 = encodeUtf8Bytes(text);
    var spec = selectVersionSpec(utf8.length, ecLevel || 'M');
    var dataCodewords = encodeDataCodewords(utf8, spec);
    var finalCodewords = interleaveBlocks(dataCodewords, spec);
    var fn = createFunctionGrid(spec.version);
    var dataGrid = placeDataBits(fn.size, fn.reserved, finalCodewords);

    var bestGrid = null;
    var bestPenalty = Infinity;
    for (var maskId = 0; maskId < 8; maskId++) {
      var candidate = makeBoolGrid(fn.size);
      for (var r = 0; r < fn.size; r++) {
        for (var c = 0; c < fn.size; c++) {
          if (fn.reserved[r][c]) {
            candidate[r][c] = fn.base[r][c];
          } else {
            var invert = maskCondition(maskId, r, c);
            candidate[r][c] = invert ? !dataGrid[r][c] : dataGrid[r][c];
          }
        }
      }
      writeFormatInfo(candidate, fn.size, computeFormatBits(spec.ecLevel, maskId));
      var penalty = evaluatePenalty(candidate, fn.size);
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestGrid = candidate;
      }
    }
    return { size: fn.size, modules: bestGrid };
  }

  function toSvg(text, pxSize) {
    var res = encodeMatrix(text, 'M');
    var size = pxSize || 220;
    var quiet = 3;
    var viewSize = res.size + quiet * 2;
    var paths = [];
    for (var r = 0; r < res.size; r++) {
      for (var c = 0; c < res.size; c++) {
        if (res.modules[r][c]) {
          paths.push('M' + (c + quiet) + ',' + (r + quiet) + 'h1v1h-1z');
        }
      }
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      viewSize + ' ' + viewSize +
      '" width="' + size + '" height="' + size +
      '" shape-rendering="crispEdges" role="img" aria-label="QR code for ' +
      String(text).replace(/"/g, '&quot;') +
      '"><rect width="' + viewSize + '" height="' + viewSize +
      '" fill="#ffffff"/><path d="' + paths.join('') + '" fill="#0B1220"/></svg>'
    );
  }

  global.SKQr = { encodeMatrix: encodeMatrix, toSvg: toSvg };
})(window);
