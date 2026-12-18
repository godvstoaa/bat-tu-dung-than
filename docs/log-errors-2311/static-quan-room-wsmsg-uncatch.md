# static-suspect: quan-room-wsmsg-uncatch

## Lỗi
`TownShard.webSocketMessage` (worker/quan-room.js:108-255) **không có try/catch bao ngoài**. Các nhánh con gọi qua DO khác (estate :267-286, guild :289-311, econ :314-321) đã tự bọc try/catch → an toàn. Nhưng các await storage CỦA CHÍNH TownShard không bọc: `razedList()` (:140), `incList()` (:141, :194), storage put/get trong case 'inc' (:199), case 'report' (:222-227, gồm `pruneReports` :224 gọi `storage.list`), case 'raze' (:241). Lỗi storage thoảng trong DO → exception chưa bắt trong webSocketMessage (Hibernation API) → hiện trong tail làm exception `TownShard.webSocketMessage`; gói tin của người chơi bị rơi.

Tác dụng phụ cụ thể khi nổ tại case 'inc': `a.incAt` đã được serialize (:197) TRƯỚC khi `storage.put('inc', …)` (:199) thành công → nếu put throw, người chơi bị trừ "tuần nhang" (mất quyền thắp ~3 phút) mà hương không xuất hiện, không có thông báo.

## Code (file:line)
worker/quan-room.js:108-113 — đầu handler, không khối try:
```js
async webSocketMessage(ws, data) {
  let gate = this.gates.get(ws);
  ...
  const m = P.parseClient(typeof data === 'string' ? data : '');
```
worker/quan-room.js:140-141 (hello → welcome):
```js
razed: await this.razedList(),
inc: (await this.incList()).map((e) => [e.k, Date.now() - e.at]),
```
worker/quan-room.js:194-199 (case 'inc'):
```js
const list = await this.incList(now);
...
await this.ctx.storage.put('inc', list.slice(-200));
```
worker/quan-room.js:222-227 (case 'report'):
```js
if (await this.ctx.storage.get(key)) break;
const n = (await this.ctx.storage.get('report:count')) || 0;
if (n >= MAX_REPORTS && (await this.pruneReports()) >= MAX_REPORTS) { ... }
await this.ctx.storage.put(key, { ... });
```
Đối chiếu — các đường đã bọc đúng: quan-room.js:271-279 (estate), :294-309 (guild), :317-319 (econ), :128 (consumeWsToken), :69-76 (ownedOf).

## Race phụ kèm theo (đã đọc, không phải suspect chính)
- **Hello vượt ROOM_CAP** (:121-134): giữa kiểm `occupied(ws) >= ROOM_CAP` (:121) và `a.ready = true` (:134) có 3 await phi-storage (`consumeWsToken` RPC :128, `ownedOf` RPC :131, `stableId` crypto :134) → input gate mở → hello thứ hai của socket khác được xử lý xen kẽ khi phòng còn đúng 1 chỗ → cả hai cùng qua kiểm, phòng vượt cap nhẹ. Không sinh log, chỉ gameplay.
- **left() chạy 2 lần**: webSocketError (:324) và webSocketClose (:323) cùng gọi `left(ws)` khi socket lỗi rồi đóng → leave/count/seats broadcast 2 lần.

## Kịch bản kích hoạt
1. Người chơi nối WS /ws/quan, chơi, thắp hương / báo cáo / hello vào phòng.
2. DO storage SQLite lỗi thoảng (hoặc DO đang restart giữa chừng) → await tại :140/:141/:199/:222-227 throw → exception trong tail; gói đó mất; với 'inc' kèm mất tuần nhang.

## Đối chiếu tail
Exception có stack `TownShard.webSocketMessage worker/quan-room.js:140|:141|:199|:224|:225|:226|:227|:241`.

## Điểm tin cậy: 3/5
Mọi gói WS của người chơi đi qua handler này (surface lớn nhất về lưu lượng), nhưng lỗi storage trong DO ổn định hiếm gặp; không có console log sẵn để khẳng định đã nổ.
