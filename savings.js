// 예금·적금 이자 계산 — 확인일 2026-12-06
// 세율: 소득세법 제129조 이자소득 원천징수 14% + 지방소득세(소득세의 10%) 1.4% = 15.4%
// 상호금융 예탁금(조특법 제89조의3) 비과세 시 농어촌특별세 1.4%만, 2025 세법개정으로 총급여 7천만원 초과 가입자는 2027 가입분부터 9% 분리과세
// 끝수: 국고금 관리법 제47조 — 세금은 10원 미만 버림. 이자는 원 미만 버림(가정: 은행마다 다를 수 있음)
var TAX = { normal: 0.154, free: 0, coop: 0.014 };
function tenWon(x) { return Math.floor(x / 10 + 1e-9) * 10; }

// kind: 'deposit'(예금, amount=원금) | 'saving'(정기적금, amount=월 납입액)
// comp: 'simple'(단리) | 'monthly'(월복리). rate: 연이율(%), months: 기간(개월)
function calcInterest(kind, amount, rate, months, comp) {
  var i = rate / 100 / 12, gross;
  if (kind === 'deposit') {
    gross = comp === 'monthly' ? amount * (Math.pow(1 + i, months) - 1) : amount * i * months;
  } else if (comp === 'monthly') {
    gross = 0; // k번째 납입분은 (months-k+1)개월 동안 복리
    for (var m = 1; m <= months; m++) gross += amount * (Math.pow(1 + i, m) - 1);
  } else {
    gross = amount * i * months * (months + 1) / 2; // 납입 개월 수 합 n(n+1)/2
  }
  gross = Math.floor(gross + 1e-6);
  var principal = kind === 'deposit' ? amount : amount * months;
  return { principal: principal, gross: gross };
}

// taxType: 'normal' | 'free' | 'coop' | 숫자(직접 입력 %)
function calcTax(gross, taxType) {
  if (taxType === 'normal') { var it = tenWon(gross * 0.14); return it + tenWon(it * 0.1); }
  if (taxType === 'free') return 0;
  if (taxType === 'coop') return tenWon(gross * 0.014);
  return tenWon(gross * (+taxType || 0) / 100);
}

function calcSavings(kind, amount, rate, months, comp, taxType) {
  var r = calcInterest(kind, amount, rate, months, comp), tax = calcTax(r.gross, taxType);
  return { principal: r.principal, gross: r.gross, tax: tax, net: r.gross - tax, total: r.principal + r.gross - tax };
}

if (typeof module !== 'undefined') module.exports = { calcSavings: calcSavings };

// 검증: node savings.js
if (typeof require !== 'undefined' && require.main === module) {
  var a = require('assert');
  // 적금 월 10만원·12개월·연 3% 단리: 100,000×78×0.0025 = 19,500, 소득세 2,730 + 지방 270 = 3,000
  var r = calcSavings('saving', 100000, 3, 12, 'simple', 'normal');
  a.deepStrictEqual(r, { principal: 1200000, gross: 19500, tax: 3000, net: 16500, total: 1216500 });
  // 적금 월 30만원·36개월·연 3% 단리: 300,000×666×0.0025 = 499,500 (공식 n(n+1)/2)
  a.strictEqual(calcSavings('saving', 300000, 3, 36, 'simple', 'normal').gross, 499500);
  // 예금 1,000만원·12개월·연 3% 단리: 300,000, 세금 42,000+4,200 = 46,200, 세후 253,800
  r = calcSavings('deposit', 10000000, 3, 12, 'simple', 'normal');
  a.strictEqual(r.gross, 300000); a.strictEqual(r.tax, 46200); a.strictEqual(r.total, 10253800);
  // 예금 월복리: 10,000,000×(1.0025^12−1) = 304,159.56… → 304,159
  a.strictEqual(calcSavings('deposit', 10000000, 3, 12, 'monthly', 'free').gross, 304159);
  // 적금 월복리 ≥ 단리, 1개월이면 같다
  a.ok(calcSavings('saving', 100000, 3, 12, 'monthly', 'free').gross > 19500);
  a.strictEqual(calcSavings('saving', 100000, 3, 1, 'monthly', 'free').gross, calcSavings('saving', 100000, 3, 1, 'simple', 'free').gross);
  // 상호금융 1.4%: 300,000 → 4,200 / 비과세 0 / 직접 9.9% → 29,700
  a.strictEqual(calcTax(300000, 'coop'), 4200); a.strictEqual(calcTax(300000, 'free'), 0); a.strictEqual(calcTax(300000, '9.9'), 29700);
  // 10원 미만 버림: 이자 12,345 → 소득세 1,728.3→1,720, 지방 172→170
  a.strictEqual(calcTax(12345, 'normal'), 1890);
  console.log('ok 예적금 검증 통과');
}
