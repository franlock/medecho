function compareOCR(a, b) {
  function codePoints(s) {
    var out = [];
    var i = 0;
    var n = s.length;
    while (i < n) {
      var cu = s.charCodeAt(i);
      if (cu >= 0xD800 && cu <= 0xDBFF && i + 1 < n) {
        var cu2 = s.charCodeAt(i + 1);
        if (cu2 >= 0xDC00 && cu2 <= 0xDFFF) {
          out.push(s.charAt(i) + s.charAt(i + 1));
          i += 2;
          continue;
        }
      }
      out.push(s.charAt(i));
      i += 1;
    }
    return out;
  }

  function pushFrag(arr, ch, changed) {
    var last = arr.length === 0 ? null : arr[arr.length - 1];
    if (last !== null && last.changed === changed) last.text += ch;
    else arr.push({ text: ch, changed: changed });
  }

  if (a === b) {
    return {
      equal: true,
      left: a === "" ? [] : [{ text: a, changed: false }],
      right: b === "" ? [] : [{ text: b, changed: false }]
    };
  }

  var A = codePoints(a);
  var B = codePoints(b);
  if (A.length > 256 || B.length > 256) {
    return {
      equal: false,
      left: A.length === 0 ? [] : [{ text: a, changed: true }],
      right: B.length === 0 ? [] : [{ text: b, changed: true }]
    };
  }

  // Treat a short suffix and a much longer noisy token as a whole change.
  // Do not split a preserved prefix/suffix, infer the unit, or rewrite a value.
  function noisyToken(short, long) {
    const re = /[0-9０-９]\s*([a-zA-Zµμ]{1,3})(?![a-zA-Zµμ])/gu;
    for (const match of short.matchAll(re)) {
      const word = match[1], start = match.index + match[0].length - word.length;
      const head = short.slice(0, start), tail = short.slice(start + word.length);
      if (!long.startsWith(head) || !long.endsWith(tail)) continue;
      const other = long.slice(start, long.length - tail.length);
      if (!/^[a-zA-Zµμ]{5,}$/u.test(other) || other.length < word.length + 3 ||
          other.startsWith(word) || other.endsWith(word)) continue;
      function chunks(token) {
        const parts = [{text: head, changed: false}, {text: token, changed: true}];
        if (tail) parts.push({text: tail, changed: false});
        return parts;
      }
      return [chunks(word), chunks(other)];
    }
  }
  if (Math.abs(a.length - b.length) >= 3) {
    const swap = a.length > b.length;
    const pair = swap ? noisyToken(b, a) : noisyToken(a, b);
    if (pair) return {equal:false, left:pair[swap ? 1 : 0], right:pair[swap ? 0 : 1]};
  }

  var n = A.length;
  var m = B.length;
  var dp = [];
  var i, j;
  for (i = 0; i <= n; i++) {
    var row = [];
    for (j = 0; j <= m; j++) row.push(0);
    dp.push(row);
  }
  for (i = n - 1; i >= 0; i--) {
    for (j = m - 1; j >= 0; j--) {
      if (A[i] === B[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else if (dp[i + 1][j] >= dp[i][j + 1]) dp[i][j] = dp[i + 1][j];
      else dp[i][j] = dp[i][j + 1];
    }
  }

  var left = [];
  var right = [];
  i = 0;
  j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) {
      pushFrag(left, A[i], false);
      pushFrag(right, B[j], false);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      pushFrag(left, A[i], true);
      i += 1;
    } else {
      pushFrag(right, B[j], true);
      j += 1;
    }
  }
  while (i < n) {
    pushFrag(left, A[i], true);
    i += 1;
  }
  while (j < m) {
    pushFrag(right, B[j], true);
    j += 1;
  }

  return { equal: false, left: left, right: right };
}

if (typeof module !== 'undefined' && module.exports) module.exports = compareOCR;

function priorityReason(line) {
  if (line.conflict === true) return 'conflict';
  const t = line.text ?? '';
  if (/[禁不忌警勿]|避免|\b(?:no|not|cannot|never|avoid|warning|stop|unless|only|without)\b/i.test(t.replace(/\b(?:batch|lot|serial|item)\s+no\.?\b/gi,''))) return 'warning';
  if (/\p{Nd}|(?:^|[^a-zA-Zµμ])(?:mcg|mg|ml|µg|μg|g)(?![a-zA-Zµμ])|毫克|微克|毫升/iu.test(t)) return 'number';
  if (line.uncertain === true) return 'uncertain';
  return '';
}
if(typeof module!=='undefined'&&module.exports)module.exports.priorityReason=priorityReason;

// Textual disagreement only. Do not equate symbols, convert units or choose an answer.
function differingValues(rows){
 const byUnit=new Map(),out=new Set();
 rows.forEach(({text},i)=>{
  const re=/(?:^|[^0-9０-９.,．])([0-9０-９]+(?:[.,．][0-9０-９]+)?)\s*(mg|mcg|µg|μg|g|mL|毫克|微克|毫升|克)(?![a-zA-Z])/gu;
  for(const [,value,unit] of text.matchAll(re)){
   if(!byUnit.has(unit))byUnit.set(unit,new Map());
   const group=byUnit.get(unit);
   if(!group.has(value))group.set(value,new Set());
   group.get(value).add(i);
  }
 });
 for(const group of byUnit.values())if(group.size>1)for(const ids of group.values())for(const i of ids)out.add(i);
 return out;
}
if(typeof module!=='undefined'&&module.exports)module.exports.differingValues=differingValues;

function referenceKeys(rows) {
  const found = new Map();
  const add = (kind, value, line) => {
    const key = kind + "\0" + value;
    let item = found.get(key);
    if (!item) found.set(key, (item = { kind, value, lines: [] }));
    if (item.lines[item.lines.length - 1] !== line) item.lines.push(line);
  };
  const re = /(?<![A-Za-z0-9])NDC(?![A-Za-z0-9])[:：#\s.]*(\d{4}-\d{4}-\d{2}|\d{5}-\d{3}-\d{2}|\d{5}-\d{4}-\d)(?![A-Za-z0-9-])|国[ \t]*药[ \t]*准[ \t]*字[ \t]*([HSZJ]\d{8})(?![A-Za-z0-9-])/g;
  for (let i = 0; i < rows.length; i++) {
    const text = String((rows[i] && rows[i].text) || "");
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) add(m[1] ? "ndc" : "cn", m[1] || m[2], i);
  }
  return [...found.values()];
}
function alignEvidence(box, rows) {
  const rect = (r) => r && [r.x0, r.y0, r.x1, r.y1].every(Number.isFinite) && r.x0 >= 0 && r.y0 >= 0 && r.x1 > r.x0 && r.y1 > r.y0;
  if (!rect(box) || !Array.isArray(rows)) return -1;
  const axis = (a0, a1, b0, b1) => {
    const i = Math.min(a1, b1) - Math.max(a0, b0);
    return i > 0 ? Math.min(i / (a1 - a0), i / (b1 - b0)) : 0;
  };
  let best = -1, top = 0, next = 0;
  for (let i = 0; i < rows.length; i++) {
    const b = rows[i] && rows[i].bbox;
    if (!rect(b)) continue;
    const s = Math.min(axis(box.y0, box.y1, b.y0, b.y1), axis(box.x0, box.x1, b.x0, b.x1));
    if (s > top) { next = top; top = s; best = i; }
    else if (s > next) next = s;
  }
  return top >= 0.85 && next < 0.85 && top - next >= 0.08 ? best : -1;
}
if(typeof module!=='undefined'&&module.exports)Object.assign(module.exports,{referenceKeys,alignEvidence});
