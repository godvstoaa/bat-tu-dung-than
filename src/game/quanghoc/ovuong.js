// QUANG HỌC › trung bình ô 2 × 2 điểm ảnh bằng đạo hàm (Penner 2011, «Pixel Quad Message Passing», GPU Pro 2), cho mây (mayle.js).
//
// Bốn điểm ảnh của một ô được GPU tính cùng lúc nên điểm này đọc được giá trị điểm kia qua dFdx / dFdy, không tốn lần đọc ảnh nào.
// Cách viết quen thuộc (v += dFdx(v) · o.x; v += dFdy(v) · o.y) chỉ đúng khi đạo hàm «mịn» và khung hình có số dòng chẵn. D3D11 (ANGLE) mặc định đạo hàm «thô»:
// cả ô dùng chung hiệu của hàng gốc, cột gốc, nên điểm thứ tư nhận A + D − (B + C) / 2, có thể âm (chấm đen) hoặc vượt trần (chấm trắng) — thấy rõ trên mặt hồ, 23/12.
// Ở đây mỗi điểm tự hỏi: hiệu mình vừa đọc có phải của hàng mình, cột mình không? Rồi chỉ cộng những giá trị THẬT của điểm bên cạnh → luôn nằm trong khoảng min … max của ô.
// Đạo hàm thô thì điểm thứ tư không biết gì về ba điểm kia nên giữ nguyên giá trị của mình: chỉ dùng khi bốn điểm vốn gần bằng nhau (mây: điểm chéo đã dò gấp đôi số bước).
// ĐÃ THỬ – BỎ cho phản chiếu mặt nước: bốn tia soi bốn nơi khác hẳn nhau → điểm thứ tư lộ thành vân lưới đều.
export const O_VUONG = /* glsl */`
vec4 qhO4( vec4 v ) {
  vec2 p = mod( floor( gl_FragCoord.xy ), 2.0 ), q = vec2( dFdx( p.x ), dFdy( p.y ) ), u = vec2( ( p.x > 0.5 ) == ( q.x > 0.0 ) ? 1.0 : 0.0, ( p.y > 0.5 ) == ( q.y > 0.0 ) ? 1.0 : 0.0 ); // u: 1 = điểm phía sau của ô (khung lẻ thì ô lệch một điểm, vẫn đúng)
  float g = u.x * u.y; bool hang = abs( dFdx( g ) - u.y ) < 0.5, cot = abs( dFdy( g ) - u.x ) < 0.5; // hiệu ngang có phải của hàng mình, hiệu dọc có phải của cột mình
  vec4 a = dFdx( v ) * ( 1.0 - 2.0 * u.x ), b = dFdy( v ) * ( 1.0 - 2.0 * u.y );
  return hang && cot ? v + ( a + b ) / 3.0 : hang ? v + ( a * 2.0 + b ) / 3.0 : cot ? v + ( b * 2.0 + a ) / 3.0 : v;
}
`;
