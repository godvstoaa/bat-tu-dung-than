// ============================================================================
//  QUANG HỌC › TỈA MÃ SHADER trước khi giao cho trình duyệt: bỏ chú thích và các nhánh #if chắc chắn không dùng.
//
//  Shader chuẩn dài 123 nghìn ký tự, hai phần ba nằm trong nhánh #ifdef không bật. Vào game gửi dồn ~100 chương trình = 14 MB chữ, đầy bộ đệm truyền sang
//  tiến trình GPU nên luồng chính phải đứng chờ (đo 23/12: 1,45 s chỉ để giao chữ; bản cũ 0,11 s).
//  Bộ tiền xử lý tối giản: chỉ quyết những điều kiện tính được CHẮC CHẮN từ các #define đứng trước nó trong chính shader này; gặp thứ lạ (macro có tham số,
//  tên của trình điều khiển GL_…, __VERSION__) thì giữ nguyên cả khối cho trình biên dịch tự quyết. Thuần chuỗi, chạy được trong Node (có bài kiểm).
// ============================================================================
export const tiaStats = { n: 0, vao: 0, ra: 0, ms: 0, nguyen: 0 }; // đếm: số shader, triệu ký tự vào / ra, số lần trả nguyên bản
/** Gắn vào ngữ cảnh WebGL: mọi shader từ đây được tỉa trước khi giao. */
export function ganTia(gl) { const giao = gl.shaderSource.bind(gl); gl.shaderSource = (h, ma) => { const t = performance.now(), s = tia(ma); tiaStats.n++; tiaStats.vao += ma.length; tiaStats.ra += s.length; tiaStats.ms += performance.now() - t; if (s === ma) tiaStats.nguyen++; giao(h, s); }; }

const LA = /^(GL_|__|WEBGL)/; // hằng do trình biên dịch tự đặt: ta không biết giá trị

/** Biểu thức #if → số, hoặc null khi không chắc. D: Map tên → chuỗi giá trị | null (macro có tham số, không tính được); MO: tên được định nghĩa trong một khối giữ nguyên (có hay không đều không chắc) */
function tinh(bt, D, MO) {
  let s = bt.replace(/\/\/.*$/, '').replace(/\/\*[\s\S]*?\*\//g, ' ').trim(), la = false;
  s = s.replace(/defined\s*(?:\(\s*(\w+)\s*\)|(\w+))/g, (_, a, b) => { const k = a || b; if (LA.test(k) || MO.has(k)) la = true; return D.has(k) ? ' 1 ' : ' 0 '; });
  for (let i = 0; i < 6 && /[A-Za-z_]/.test(s); i++) s = s.replace(/[A-Za-z_]\w*/g, (k) => { if (LA.test(k) || MO.has(k)) { la = true; return '0'; } if (!D.has(k)) return '0'; const v = D.get(k); if (v === null) { la = true; return '0'; } return ` (${v || 0}) `; });
  if (la || !/^[\d\s()!&|<>=+\-*/%]*$/.test(s) || !s) return null; // còn lại chỉ là số và toán tử
  try { const v = doc(s); return Number.isFinite(v) ? v : null; } catch (e) { return null; }
}
/** Bộ tính biểu thức nguyên nhỏ (không dùng eval: chính sách bảo mật của trang cấm) */
function doc(s) {
  const T = s.match(/\d+|\|\||&&|==|!=|<=|>=|[()!<>+\-*/%]/g) || []; let i = 0;
  const BAC = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
  const LAM = { '||': (a, b) => +(!!a || !!b), '&&': (a, b) => +(!!a && !!b), '==': (a, b) => +(a === b), '!=': (a, b) => +(a !== b), '<': (a, b) => +(a < b), '>': (a, b) => +(a > b), '<=': (a, b) => +(a <= b), '>=': (a, b) => +(a >= b), '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => Math.trunc(a / b), '%': (a, b) => a % b };
  const don = () => { const t = T[i++]; if (t === '!') return +!don(); if (t === '-') return -don(); if (t === '+') return don(); if (t === '(') { const v = cap(0); if (T[i++] !== ')') throw 0; return v; } if (!/^\d+$/.test(t || '')) throw 0; return parseInt(t, 10); };
  const cap = (k) => { if (k === BAC.length) return don(); let a = cap(k + 1); while (BAC[k].includes(T[i])) { const o = T[i++]; a = LAM[o](a, cap(k + 1)); } return a; };
  const v = cap(0); if (i !== T.length) throw 0; return v;
}

/** Trả mã đã tỉa; ngữ nghĩa giữ nguyên. */
export function tia(ma) {
  const D = new Map(), MO = new Set(), ra = [], N = []; // N: chồng khối #if — { giu: giữ nguyên cả khối, song: nhánh này có hiệu lực, da: đã có nhánh đúng, cha: khối ngoài còn hiệu lực }
  let song = true, chua = 0, trong = false; // chua > 0: đang trong khối giữ nguyên → #define ở đó không chắc
  const L = ma.split('\n');
  for (let i = 0; i < L.length; i++) {
    let l = L[i];
    if (trong) { const j = l.indexOf('*/'); if (j < 0) continue; l = l.slice(j + 2); trong = false; } // chú thích nhiều dòng
    if (l.indexOf('/') >= 0) {
      l = l.replace(/\/\*.*?\*\//g, ' '); const j = l.indexOf('/*'), k = l.indexOf('//');
      if (k >= 0 && (j < 0 || k < j)) l = l.slice(0, k); else if (j >= 0) { l = l.slice(0, j); trong = true; }
    }
    let p = 0; while (p < l.length && (l.charCodeAt(p) === 32 || l.charCodeAt(p) === 9 || l.charCodeAt(p) === 13)) p++;
    if (p === l.length) continue;
    if (l.charCodeAt(p) !== 35) { if (song) ra.push(l); continue; } // dòng thường
    while (l.endsWith('\\') && i + 1 < L.length) l = l.slice(0, -1) + ' ' + L[++i]; // macro nối dòng
    const m = /^\s*#\s*(\w+)\s*(.*?)\s*$/.exec(l); if (!m) { if (song) ra.push(l); continue; }
    const [, lenh, con] = m;
    if (lenh === 'if' || lenh === 'ifdef' || lenh === 'ifndef') {
      if (!song) { N.push({ giu: false, da: true, cha: false }); continue; }
      const ten = con.split(/\W/)[0], v = lenh === 'if' ? tinh(con, D, MO) : LA.test(ten) || MO.has(ten) ? null : +(D.has(ten) === (lenh === 'ifdef'));
      if (v === null || chua) { N.push({ giu: true, cha: true }); chua++; ra.push(l); } else { N.push({ giu: false, da: !!v, cha: true }); song = !!v; }
    } else if (lenh === 'elif' || lenh === 'else') {
      const n = N[N.length - 1]; if (!n) return ma; if (n.giu) { ra.push(l); continue; } if (!n.cha) continue;
      if (n.da) { song = false; continue; } if (lenh === 'else') { song = n.da = true; continue; }
      const v = tinh(con, D, MO); if (v === null) return ma; // #elif không tính được sau một nhánh đã bỏ: khó viết lại cho đúng → trả nguyên bản
      song = n.da = !!v;
    } else if (lenh === 'endif') { const n = N.pop(); if (!n) return ma; if (n.giu) { chua--; ra.push(l); } else if (n.cha) song = true; }
    else if (!song) continue;
    else {
      if (lenh === 'define') { const d = /^(\w+)(\()?\s*(.*)$/.exec(con); if (d) { D.set(d[1], d[2] ? null : d[3].trim()); if (chua) MO.add(d[1]); else MO.delete(d[1]); } }
      else if (lenh === 'undef') { const t = con.split(/\W/)[0]; if (chua) MO.add(t); else { D.delete(t); MO.delete(t); } }
      ra.push(l);
    }
  }
  return N.length || trong ? ma : ra.join('\n');
}
