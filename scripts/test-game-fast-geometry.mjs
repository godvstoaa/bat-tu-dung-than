// ============================================================================
//  KIỂM BIẾN ĐỔI ĐỈNH THEO KHỐI (src/game/fast-geometry.js) với hàm gốc của three: cùng GIÁ TRỊ từng phần tử
//  (so tuyệt đối, không sai số) cho mọi ma trận affine; trường hợp ngoài vùng an toàn trả về hàm gốc.
//    node scripts/test-game-fast-geometry.mjs
// ============================================================================
import assert from 'node:assert/strict';
import * as THREE from 'three';

// chụp hàm GỐC trước khi vá (nhập động để thân module này chạy trước)
const P = THREE.BufferAttribute.prototype;
const orig = { applyMatrix4: P.applyMatrix4, applyNormalMatrix: P.applyNormalMatrix, transformDirection: P.transformDirection };
const { installFastGeometry } = await import('../src/game/fast-geometry.js');
installFastGeometry();

let pass = 0;
const fails = [];
const check = (name, fn) => { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name}`); } };
let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const attr = (n = 5000, s = 3, Ctor = Float32Array) => { const a = new Ctor(n * s); for (let i = 0; i < a.length; i++) a[i] = (rnd() * 2 - 1) * 7; return new THREE.BufferAttribute(a, s); };
const mats = [
  new THREE.Matrix4().makeTranslation(3, -2, 0.5),
  new THREE.Matrix4().makeRotationY(0.7).multiply(new THREE.Matrix4().makeRotationZ(-1.1)),
  new THREE.Matrix4().makeScale(2, 0.5, 3).multiply(new THREE.Matrix4().makeTranslation(1, 2, 3)),
  new THREE.Matrix4().compose(new THREE.Vector3(5, -1, 2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 2, 3).normalize(), 2.3), new THREE.Vector3(1.5, 0.25, 4)),
  new THREE.Matrix4(), new THREE.Matrix4().makeShear ? new THREE.Matrix4().makeShear(0.3, 0.1, 0.2, 0.4, 0.05, 0.6) : new THREE.Matrix4(),
];
const exact = (name, A, B) => { assert.equal(A.length, B.length); for (let i = 0; i < A.length; i++) if (!Object.is(A[i], B[i]) && !(Number.isNaN(A[i]) && Number.isNaN(B[i]))) { assert.fail(`${name}: khác nhau tại ${i}: gốc ${A[i]} · nhanh ${B[i]}`); } };

check('applyMatrix4: khớp TỪNG GIÁ TRỊ hàm gốc với ma trận tịnh tiến / xoay / co giãn / xoay-quaternion / đơn vị / nghiêng', () => {
  for (const [mi, m] of mats.entries()) for (const s of [3, 4, 5]) {
    const x = attr(3000, s), y = x.clone();
    orig.applyMatrix4.call(x, m); P.applyMatrix4.call(y, m);
    exact(`ma trận ${mi} itemSize ${s}`, x.array, y.array);
  }
});
check('truyền thừa tham số thứ hai: hàm gốc chỉ áp ma trận ĐẦU — bản mới y hệt', () => {
  for (const [i, m] of mats.entries()) { const x = attr(2000), y = x.clone(), r = mats[(i + 2) % mats.length]; orig.applyMatrix4.call(x, m, r); P.applyMatrix4.call(y, m, r); exact(`cặp ${i}`, x.array, y.array); }
});
check('applyNormalMatrix: khớp hàm gốc (pháp tuyến qua ma trận nghịch đảo chuyển vị rồi chuẩn hoá)', () => {
  for (const [mi, m] of mats.entries()) { const nm = new THREE.Matrix3().getNormalMatrix(m); const x = attr(4000), y = x.clone(); orig.applyNormalMatrix.call(x, nm); P.applyNormalMatrix.call(y, nm); exact(`pháp tuyến ${mi}`, x.array, y.array); }
  const z = attr(10); z.array.fill(0); const z2 = z.clone(); const nm = new THREE.Matrix3(); orig.applyNormalMatrix.call(z, nm); P.applyNormalMatrix.call(z2, nm); exact('vector dài 0', z.array, z2.array);
});
check('transformDirection: khớp hàm gốc', () => {
  for (const [mi, m] of mats.entries()) { const x = attr(4000), y = x.clone(); orig.transformDirection.call(x, m); P.transformDirection.call(y, m); exact(`hướng ${mi}`, x.array, y.array); }
});
check('BufferGeometry.applyMatrix4 / translate / rotateX / scale / rotateY dùng chung đường mới — khớp geometry gốc', () => {
  const mk = () => { const g = new THREE.BoxGeometry(1, 2, 3, 4, 5, 6); g.rotateZ(0.3); return g; };
  const m = mats[3];
  const a = mk(), b = mk(); a.applyMatrix4(m); b.applyMatrix4(m); exact('position', a.attributes.position.array, b.attributes.position.array); exact('normal', a.attributes.normal.array, b.attributes.normal.array); exact('uv', a.attributes.uv.array, b.attributes.uv.array);
  const c = mk(), d = mk(); c.translate(1.5, -2, 0.25).rotateX(0.9).scale(2, 3, 0.5).rotateY(-0.4); d.translate(1.5, -2, 0.25).rotateX(0.9).scale(2, 3, 0.5).rotateY(-0.4);
  exact('position sau chuỗi', c.attributes.position.array, d.attributes.position.array); exact('normal sau chuỗi', c.attributes.normal.array, d.attributes.normal.array);
  const e = new THREE.CylinderGeometry(1, 1, 2, 12, 1, true).toNonIndexed(), f = e.clone(); e.computeVertexNormals(); f.computeVertexNormals(); e.applyMatrix4(m); f.applyMatrix4(m); exact('normal tính lại', e.attributes.normal.array, f.attributes.normal.array);
});
check('vùng an toàn: itemSize 2, mảng Uint8, ma trận phối cảnh → trả về hàm gốc (khớp hàm gốc)', () => {
  const two = attr(50, 2), two2 = two.clone(), m = mats[1]; orig.applyMatrix4.call(two, m); P.applyMatrix4.call(two2, m); exact('itemSize 2', two.array, two2.array);
  const u8 = attr(50, 3, Uint8Array), u82 = u8.clone(); orig.applyMatrix4.call(u8, mats[0]); P.applyMatrix4.call(u82, mats[0]); exact('Uint8', u8.array, u82.array);
  const pr = new THREE.Matrix4().makePerspective(-1, 1, 1, -1, 0.1, 100); const pA = attr(300), pB = pA.clone(); orig.applyMatrix4.call(pA, pr); P.applyMatrix4.call(pB, pr); exact('phối cảnh', pA.array, pB.array);
  const both = attr(300), both2 = both.clone(); orig.applyMatrix4.call(both, mats[0], pr); P.applyMatrix4.call(both2, mats[0], pr); exact('hai ma trận, một cái phối cảnh', both.array, both2.array);
});
check('attribute cắt từ buffer lớn (offset ≠ 0) — khớp hàm gốc, không đè phần lân cận', () => {
  const src = new Float32Array(4 + 900 + 7); for (let i = 0; i < src.length; i++) src[i] = rnd() * 6 - 3; // CÙNG dữ liệu gốc cho hai bên
  const A = src.slice(), B = src.slice(); const a = new THREE.BufferAttribute(A.subarray(4, 4 + 900), 3), b = new THREE.BufferAttribute(B.subarray(4, 4 + 900), 3);
  const keepA = A.slice(), keepB = B.slice();
  orig.applyMatrix4.call(a, mats[2]); P.applyMatrix4.call(b, mats[2]);
  exact('offset', a.array, b.array);
  for (let i = 0; i < 4; i++) assert.equal(A[i], keepA[i], 'đầu buffer A phải nguyên');
  for (let i = 904; i < A.length; i++) assert.equal(A[i], keepA[i], 'cuối buffer A phải nguyên');
  for (let i = 0; i < B.length; i++) if (i < 4 || i >= 904) assert.equal(B[i], keepB[i], 'phần lân cận B phải nguyên');
});
check('InterleavedBufferAttribute giữ hàm riêng của nó (không bị vá)', () => { assert.notEqual(THREE.InterleavedBufferAttribute.prototype.applyMatrix4, P.applyMatrix4); });
check('lắp hai lần không chồng chồng', () => { assert.equal(installFastGeometry(), installFastGeometry()); });

check('nhanh hơn hàm gốc thật sự (500.000 đỉnh, xoay + co giãn)', () => {
  const mk = () => new THREE.BufferAttribute(new Float32Array(500000 * 3).map(() => rnd()), 3);
  const time = (fn) => { const a = mk(); const t = performance.now(); fn(a); return performance.now() - t; };
  const o = time((a) => orig.applyMatrix4.call(a, mats[3])), f = time((a) => P.applyMatrix4.call(a, mats[3]));
  console.log(`    gốc ${o.toFixed(1)} ms → nhanh ${f.toFixed(1)} ms (gấp ${(o / f).toFixed(1)}×)`);
  assert.ok(f < o / 3, `phải nhanh hơn ít nhất 3× (${o.toFixed(1)} → ${f.toFixed(1)})`);
});

console.log(fails.length ? `❌ ${fails.length} kiểm tra trượt\n${fails.join('\n')}` : `✅ ${pass} kiểm tra biến đổi đỉnh theo khối đạt`);
process.exit(fails.length ? 1 : 0);
