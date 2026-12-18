// Theo dõi việc ghi bản lưu: trạng thái lỗi còn hiện cho tới khi một lần ghi thật thành công.
export function createSaveHealth({ write, onChange = () => {}, now = Date.now, cooldown = 30000 }) {
  let failed = false, lastNotice = -Infinity;
  function save() {
    let ok = false;
    try { ok = write() === true; } catch (e) { /* báo qua cùng một đường */ }
    const changed = failed === ok;
    failed = !ok;
    const notify = failed && now() - lastNotice >= cooldown;
    if (notify) lastNotice = now();
    if (changed || notify) onChange({ failed, notify });
    return ok;
  }
  return { save, get failed() { return failed; } };
}
