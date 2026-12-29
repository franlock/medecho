// ME01 • Only synthetic exercises. Never infer a dose from free text.
(() => {
  'use strict';
  const labels = new Map();
  const frequency = ['', 'once', 'twice', 'three times'];
  for (let amount = 1; amount <= 3; amount++) {
    for (let times = 1; times <= 3; times++) {
      const zh = '每次' + amount + '片，每日' + times + '次';
      const en = 'Take ' + amount + (amount === 1 ? ' tablet ' : ' tablets ') + frequency[times] + ' daily';
      for (const label of [zh, zh + '。', en, en + '.']) labels.set(label, {amount, times});
    }
  }
  function pause(reason) {
    return {status:'pause', reason, amount:null, times:null};
  }
  function check(text, groups) {
    if (!labels.has(text)) return pause('label');
    const {amount, times} = labels.get(text);
    if (!Array.isArray(groups) || groups.length < 1 || groups.length > 3) return pause('groups');
    let wrongAmount = false;
    for (let i = 0; i < groups.length; i++) {
      if (!Object.hasOwn(groups, i)) return pause('groups');
      const n = groups[i];
      if (!Number.isInteger(n) || n < 1 || n > 3) return pause('groups');
      if (n !== amount) wrongAmount = true;
    }
    const wrongTimes = groups.length !== times;
    const reason = wrongAmount ? (wrongTimes ? 'both' : 'amount') : (wrongTimes ? 'times' : 'ok');
    return {status:reason === 'ok' ? 'match' : 'mismatch', reason, amount, times};
  }
  globalThis.ME = Object.freeze({check});
})();
