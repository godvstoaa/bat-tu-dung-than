// ============================================================================
//  worker/admin-ui.js — Bát Tự Executive Command Center (Obsidian Imperial Gold)
//  - 5 Tabs: Overview · Visitors & Live 3s · AI & Neo & Feedback & Errors ·
//            Huyền Quán & Economy Ops · System & Security & Audit
//  - 100% XSS-safe DOM (document.createElement + textContent; ZERO innerHTML
//    with user/KV data), 100% CSP-compliant (zero external CDNs/scripts/fonts),
//    ZERO backdrop-filter, Ctrl+K Command Palette, Toast notifications.
// ============================================================================

export function renderAdminDashboard(ap) {
  const safeAp = String(ap || 'admin').replace(/[^a-zA-Z0-9_-]/g, '') || 'admin';
  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bát Tự · Executive Admin Command Center</title>
<style>
:root{
  --bg:#090810;--bg2:#100e18;--surface:#151320;--surface2:#1c192a;--surface3:#242036;
  --border:rgba(224,186,98,.15);--border2:rgba(224,186,98,.34);
  --text:#f2e7cc;--text2:#cfc2a2;--muted:#96896c;
  --gold:#e0b85c;--gold2:#f7df9d;--gold-deep:#9a7424;
  --green:#52c98a;--red:#e56555;--blue:#68b4ff;--purple:#bc86e6;--amber:#f0b24a;
  --r:12px;--rs:8px;
}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:13.5px;line-height:1.5;-webkit-font-smoothing:antialiased}
button,input,select,textarea{font:inherit;color:inherit}
a{color:var(--gold2);text-decoration:none}
a:hover{text-decoration:underline}

/* Layout Shell */
.shell{display:grid;grid-template-columns:244px minmax(0,1fr);min-height:100vh}
.sidebar{background:linear-gradient(180deg,#12101c,#0b0a12);border-right:1px solid var(--border);display:flex;flex-direction:column;position:sticky;top:0;height:100vh;z-index:30}
.sb-head{padding:16px 16px 14px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:11px}
.sb-crest{width:36px;height:36px;border-radius:9px;display:grid;place-items:center;background:linear-gradient(145deg,#b83b32,#6e1b16);border:1px solid rgba(247,223,157,.5);color:#fff6e5;font-weight:800;font-size:17px;flex-shrink:0}
.sb-title{font-weight:800;font-size:14px;color:var(--gold2);letter-spacing:.3px}
.sb-sub{font-size:10.5px;color:var(--muted);letter-spacing:.7px;text-transform:uppercase}
.sb-nav{padding:12px 10px;display:flex;flex-direction:column;gap:4px;flex:1;overflow-y:auto}
.nav-item{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--text2);font-size:13px;font-weight:600;cursor:pointer;text-align:left;transition:background .14s,border-color .14s,color .14s}
.nav-item:hover{background:var(--surface2);color:var(--gold2)}
.nav-item.active{background:linear-gradient(135deg,rgba(224,184,92,.18),rgba(224,184,92,.06));border-color:var(--border2);color:var(--gold2)}
.nav-ico{width:20px;text-align:center;font-size:15px}
.nav-lbl{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nav-badge{font-size:10.5px;font-weight:700;padding:1px 7px;border-radius:999px;background:rgba(224,184,92,.16);color:var(--gold2);font-variant-numeric:tabular-nums}
.nav-badge.danger{background:rgba(229,101,85,.22);color:#ff9e92}
.sb-foot{padding:12px 14px;border-top:1px solid var(--border);font-size:11px;color:var(--muted);display:flex;flex-direction:column;gap:6px}
.sb-status-row{display:flex;align-items:center;justify-content:space-between;gap:6px}
.dot-live{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 8px var(--green);margin-right:5px}
.dot-live.paused{background:var(--amber);box-shadow:none}

/* Main Column + Sticky Top Command Bar */
.main-col{display:flex;flex-direction:column;min-width:0}
.topbar{position:sticky;top:0;z-index:25;background:rgba(12,10,19,.95);border-bottom:1px solid var(--border);padding:10px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px}
.tb-left{display:flex;align-items:center;gap:10px;min-width:0}
.tb-menu-btn{display:none;padding:6px 10px;border-radius:7px;border:1px solid var(--border2);background:var(--surface2);color:var(--gold2);cursor:pointer}
.tb-heading{font-size:15.5px;font-weight:800;color:var(--gold2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tb-updated{font-size:11.5px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.tb-right{display:flex;align-items:center;gap:7px;flex-wrap:wrap;justify-content:flex-end}

.btn{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:8px;border:1px solid var(--border2);background:var(--surface2);color:var(--text);font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:background .14s,border-color .14s,transform .12s}
.btn:hover{background:var(--surface3);border-color:var(--gold);transform:translateY(-1px)}
.btn:disabled{opacity:.5;cursor:not-allowed;transform:none}
.btn-gold{background:linear-gradient(135deg,var(--gold),var(--gold-deep));color:#171005;border-color:var(--gold2);font-weight:700}
.btn-gold:hover{filter:brightness(1.06);background:linear-gradient(135deg,var(--gold),var(--gold-deep))}
.btn-green{background:rgba(82,201,138,.15);border-color:rgba(82,201,138,.45);color:#9df0c2}
.btn-red{background:rgba(229,101,85,.16);border-color:rgba(229,101,85,.45);color:#ffa498}
.btn-sm{padding:4px 9px;font-size:11.5px;border-radius:6px}
.kbd{font-size:10px;padding:1px 5px;border-radius:4px;background:var(--bg);border:1px solid var(--border2);color:var(--muted)}

.content{padding:18px 22px 44px;max-width:1440px;width:100%;margin:0 auto}
.tab{display:none}
.tab.active{display:block}

/* Cards & Grids */
.kpi-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:14px}
.kpi{position:relative;background:linear-gradient(165deg,var(--surface2),var(--surface));border:1px solid var(--border);border-radius:var(--r);padding:14px 15px;overflow:hidden}
.kpi::before{content:'';position:absolute;top:0;left:0;right:0;height:2px;background:var(--kpi-acc,var(--gold))}
.kpi-lbl{font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--muted);display:flex;align-items:center;justify-content:space-between;gap:6px}
.kpi-val{font-size:26px;font-weight:800;color:var(--gold2);margin-top:5px;line-height:1.15;font-variant-numeric:tabular-nums}
.kpi-sub{font-size:11.5px;color:var(--text2);margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-bottom:14px}
.grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:14px}
.grid-12{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:14px;margin-bottom:14px}

.card{background:linear-gradient(168deg,var(--surface2),var(--surface));border:1px solid var(--border);border-radius:var(--r);padding:16px;margin-bottom:14px;min-width:0}
.grid-2 .card,.grid-3 .card,.grid-12 .card{margin-bottom:0}
.card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.card-title{font-size:14px;font-weight:700;color:var(--gold2);margin:0;display:flex;align-items:center;gap:8px}
.tiny{font-size:11.5px;color:var(--muted)}
.mono{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px}

/* Status Bar & Pills */
.health-strip{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
.pill{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;font-size:11.5px;font-weight:600;border:1px solid var(--border);background:var(--surface);color:var(--text2)}
.pill.ok{background:rgba(82,201,138,.12);border-color:rgba(82,201,138,.36);color:#98ecc0}
.pill.warn{background:rgba(240,178,74,.14);border-color:rgba(240,178,74,.4);color:#f7cf84}
.pill.bad{background:rgba(229,101,85,.14);border-color:rgba(229,101,85,.4);color:#ff9e92}
.pill.info{background:rgba(104,180,255,.12);border-color:rgba(104,180,255,.36);color:#a4d2ff}

.seg-pills{display:flex;flex-wrap:wrap;gap:5px}
.seg-pill{padding:5px 10px;border-radius:999px;border:1px solid var(--border);background:var(--bg2);color:var(--text2);font-size:11.5px;font-weight:600;cursor:pointer}
.seg-pill.active{background:rgba(224,184,92,.2);border-color:var(--gold);color:var(--gold2)}

/* Tables */
.tbl-wrap{overflow-x:auto;border:1px solid var(--border);border-radius:var(--rs);background:var(--bg2)}
table{width:100%;border-collapse:collapse;font-size:12.5px}
th,td{padding:8px 10px;border-bottom:1px solid rgba(224,184,98,.09);text-align:left;vertical-align:top}
th{background:rgba(224,184,92,.06);color:var(--gold2);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;white-space:nowrap}
tr:last-child td{border-bottom:0}
tbody tr:hover{background:rgba(224,184,92,.05)}
.click-row{cursor:pointer}
.ip-btn{border:0;background:rgba(104,180,255,.12);color:#9ed0ff;padding:2px 7px;border-radius:5px;font-family:ui-monospace,Consolas,monospace;font-size:11.5px;cursor:pointer}
.ip-btn:hover{background:rgba(104,180,255,.24)}
.type-tag{display:inline-block;padding:2px 7px;border-radius:5px;font-size:11px;font-weight:700;white-space:nowrap}
.t-visit{background:rgba(104,180,255,.14);color:#9ad0ff}
.t-chart{background:rgba(224,184,92,.18);color:var(--gold2)}
.t-ai_question{background:rgba(188,134,230,.18);color:#dcb7f8}
.t-ai_chat{background:rgba(82,201,138,.16);color:#98ecc0}
.t-error{background:rgba(229,101,85,.2);color:#ffa498}
.t-click{background:rgba(255,255,255,.07);color:var(--text2)}

/* Inputs */
.inp,.sel,.txt{background:var(--bg);border:1px solid var(--border2);border-radius:7px;padding:7px 10px;color:var(--text);font-size:12.5px;outline:none}
.inp:focus,.sel:focus,.txt:focus{border-color:var(--gold2)}
.txt{width:100%;min-height:66px;resize:vertical}
.form-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.field-col{display:flex;flex-direction:column;gap:4px;flex:1;min-width:160px}
.field-col label{font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.4px}

/* Charts (SVG + Tooltips) */
.chart-box{position:relative;width:100%;min-height:210px}
.chart-svg{width:100%;height:auto;display:block}
.chart-tip{position:absolute;pointer-events:none;background:#12101d;border:1px solid var(--gold);border-radius:7px;padding:6px 10px;font-size:11.5px;color:var(--text);box-shadow:0 8px 20px rgba(0,0,0,.65);display:none;z-index:5;white-space:nowrap}
.bar-row{display:grid;grid-template-columns:130px minmax(0,1fr) 48px;align-items:center;gap:8px;margin:6px 0;font-size:12px}
.bar-track{height:8px;border-radius:999px;background:var(--bg);overflow:hidden;border:1px solid rgba(224,184,98,.1)}
.bar-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,var(--gold-deep),var(--gold2))}
.bar-fill.green{background:linear-gradient(90deg,#2a8056,#52c98a)}
.bar-fill.red{background:linear-gradient(90deg,#8c2a21,#e56555)}
.bar-fill.blue{background:linear-gradient(90deg,#2d6cb5,#68b4ff)}
.bar-val{text-align:right;font-variant-numeric:tabular-nums;color:var(--gold2);font-weight:700}

/* Funnel */
.funnel-step{display:grid;grid-template-columns:140px minmax(0,1fr) 90px;align-items:center;gap:10px;margin:9px 0}
.funnel-bar-wrap{height:24px;background:var(--bg);border-radius:6px;overflow:hidden;border:1px solid var(--border)}
.funnel-bar{height:100%;display:flex;align-items:center;padding-left:8px;font-size:11px;font-weight:700;color:#140e06;border-radius:5px}

/* Modals & Slide-Over Drawer (ZERO backdrop-filter!) */
.modal-mask{display:none;position:fixed;inset:0;background:rgba(5,4,10,.82);z-index:100;align-items:center;justify-content:center;padding:16px}
.modal-mask.open{display:flex}
.modal-mask.drawer{justify-content:flex-end;padding:0}
.modal-box{background:var(--surface);border:1px solid var(--border2);border-radius:14px;max-width:780px;width:100%;max-height:88vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.78)}
.modal-mask.drawer .modal-box{max-width:640px;height:100vh;max-height:100vh;border-radius:14px 0 0 14px;border-right:0}
.modal-hd{padding:14px 18px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--surface2)}
.modal-title{font-size:15px;font-weight:800;color:var(--gold2);margin:0}
.modal-bd{padding:16px 18px;overflow-y:auto;flex:1}
.chat-bubble{padding:11px 13px;border-radius:9px;margin:8px 0;white-space:pre-wrap;word-break:break-word;line-height:1.6}
.chat-q{background:rgba(104,180,255,.1);border:1px solid rgba(104,180,255,.28)}
.chat-a{background:var(--bg2);border:1px solid var(--border2)}

/* Command Palette (Ctrl+K) */
.cmd-box{max-width:520px;border-radius:12px}
.cmd-inp{width:100%;padding:13px 16px;border:0;border-bottom:1px solid var(--border);background:var(--surface2);color:var(--text);font-size:14px;outline:none}
.cmd-list{padding:8px;max-height:340px;overflow-y:auto}
.cmd-item{display:flex;align-items:center;justify-content:space-between;width:100%;padding:9px 12px;border-radius:8px;border:0;background:transparent;color:var(--text);cursor:pointer;text-align:left}
.cmd-item:hover,.cmd-item.sel{background:rgba(224,184,92,.16);color:var(--gold2)}

/* Toast Stack */
.toast-stack{position:fixed;right:18px;bottom:18px;z-index:200;display:flex;flex-direction:column;gap:8px;max-width:360px}
.toast{padding:10px 14px;border-radius:9px;background:var(--surface2);border:1px solid var(--border2);color:var(--text);font-size:12.5px;box-shadow:0 12px 30px rgba(0,0,0,.65);display:flex;align-items:center;gap:8px}
.toast.ok{border-color:rgba(82,201,138,.55);color:#aef5cd}
.toast.err{border-color:rgba(229,101,85,.6);color:#ffaba0}

.tag-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11px;background:rgba(224,184,92,.14);border:1px solid var(--border2);color:var(--gold2);margin:2px}
.empty-box{padding:22px 14px;text-align:center;color:var(--muted);font-size:12.5px}

@media (max-width:1100px){
  .kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .grid-2,.grid-3,.grid-12{grid-template-columns:1fr}
}
@media (max-width:860px){
  .shell{grid-template-columns:1fr}
  .sidebar{position:fixed;left:0;top:0;bottom:0;width:250px;transform:translateX(-100%);transition:transform .2s ease}
  .sidebar.open{transform:translateX(0)}
  .tb-menu-btn{display:inline-flex}
  .topbar{padding:8px 12px;flex-wrap:wrap;gap:8px}
  .tb-left{flex:1 1 100%}
  .tb-right{width:100%;justify-content:flex-start;gap:6px}
  .tb-right .btn{padding:6px 9px;font-size:11.5px}
  .tb-right .kbd{display:none}
  .content{padding:12px 12px 36px}
  .kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
  .kpi-val{font-size:21px}
}
@media (max-width:460px){
  .kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .kpi{padding:11px 12px}
  .kpi-val{font-size:19px}
  .tb-updated{display:none}
}
</style>
</head>
<body>
<div class="shell">
  <aside class="sidebar" id="sidebar" aria-label="Điều hướng quản trị">
    <div class="sb-head">
      <div class="sb-crest">命</div>
      <div>
        <div class="sb-title">Bát Tự Command</div>
        <div class="sb-sub">Executive Admin</div>
      </div>
    </div>
    <nav class="sb-nav" id="sb-nav">
      <button type="button" class="nav-item active" data-tab="overview"><span class="nav-ico">📊</span><span class="nav-lbl">Tổng Quan</span><span class="nav-badge" id="bdg-online">0</span></button>
      <button type="button" class="nav-item" data-tab="visitors"><span class="nav-ico">👥</span><span class="nav-lbl">Khách &amp; Live 3s</span><span class="nav-badge" id="bdg-visitors">0</span></button>
      <button type="button" class="nav-item" data-tab="ai"><span class="nav-ico">✨</span><span class="nav-lbl">AI · Neo · Phản hồi</span><span class="nav-badge" id="bdg-ai">0</span></button>
      <button type="button" class="nav-item" data-tab="ops"><span class="nav-ico">🏛</span><span class="nav-lbl">Huyền Quán &amp; Kinh Tế</span><span class="nav-badge" id="bdg-ops">0</span></button>
      <button type="button" class="nav-item" data-tab="system"><span class="nav-ico">⚙️</span><span class="nav-lbl">Hệ Thống &amp; Bảo Mật</span><span class="nav-badge" id="bdg-err">0</span></button>
    </nav>
    <div class="sb-foot">
      <div class="sb-status-row">
        <span><span class="dot-live" id="live-dot"></span><span id="live-lbl">LIVE · 3s</span></span>
        <button type="button" class="btn btn-sm" id="btn-pause">Tạm dừng</button>
      </div>
      <div class="sb-status-row">
        <span>Phím tắt</span>
        <span class="kbd">Ctrl + K</span>
      </div>
    </div>
  </aside>

  <div class="main-col">
    <header class="topbar">
      <div class="tb-left">
        <button type="button" class="tb-menu-btn" id="btn-menu" aria-label="Mở menu">☰</button>
        <div class="tb-heading" id="tb-heading">Tổng Quan &amp; Tăng Trưởng</div>
        <span class="tb-updated" id="tb-updated">Đang đồng bộ…</span>
      </div>
      <div class="tb-right">
        <button type="button" class="btn" id="btn-cmd">⌘ Lệnh nhanh <span class="kbd">Ctrl+K</span></button>
        <button type="button" class="btn" id="btn-sound" title="Bật/tắt âm báo sự kiện mới">🔇 Âm báo</button>
        <button type="button" class="btn" id="btn-refresh">↻ Làm mới</button>
        <a class="btn btn-gold" id="btn-export" href="/__AP__/api/export">⬇ Xuất CSV</a>
      </div>
    </header>

    <main class="content">
      <!-- TAB 1: OVERVIEW -->
      <section class="tab active" id="tab-overview">
        <div class="kpi-grid" id="kpi-grid"></div>
        <div class="health-strip" id="health-strip"></div>

        <div class="grid-12">
          <div class="card">
            <div class="card-head">
              <h2 class="card-title">📈 Xu Hướng 30 Ngày (dayagg)</h2>
              <div class="seg-pills" id="trend-pills"></div>
            </div>
            <div class="chart-box" id="trend-chart"></div>
          </div>
          <div class="card">
            <div class="card-head">
              <h2 class="card-title">🎯 Phễu Chuyển Đổi</h2>
              <span class="tiny">Visitor → Lá số → Hỏi AI</span>
            </div>
            <div id="funnel-box"></div>
            <div style="margin-top:14px;border-top:1px solid var(--border);padding-top:12px">
              <div class="card-title" style="font-size:13px;margin-bottom:8px">🕒 Hoạt Động 24 Giờ (VN · GMT+7)</div>
              <div class="chart-box" id="hourly-chart" style="min-height:130px"></div>
            </div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-head"><h2 class="card-title">☯️ Thống Kê Mệnh Cục Tập Thể</h2><span class="tiny" id="destiny-meta"></span></div>
            <div id="destiny-box"></div>
          </div>
          <div class="card">
            <div class="card-head"><h2 class="card-title">📅 Chi Tiết 7 Ngày Gần Nhất</h2></div>
            <div class="tbl-wrap"><table id="tbl-daily"><thead><tr><th>Ngày</th><th>Truy cập</th><th>Lá số</th><th>Hỏi AI</th></tr></thead><tbody></tbody></table></div>
          </div>
        </div>

        <div class="grid-3">
          <div class="card"><div class="card-head"><h2 class="card-title">🌍 Quốc Gia &amp; Thiết Bị</h2></div><div id="geo-dev-box"></div></div>
          <div class="card"><div class="card-head"><h2 class="card-title">🔗 Nguồn Truy Cập &amp; Chuyển Đổi</h2></div><div id="ref-box"></div></div>
          <div class="card"><div class="card-head"><h2 class="card-title">❓ Top Câu Hỏi &amp; Tương Tác</h2></div><div id="top-q-box"></div></div>
        </div>

        <div class="card">
          <div class="card-head"><h2 class="card-title">🧬 Nhận Diện Thiết Bị Đa IP (Device Fingerprints)</h2><span class="tiny">Gom theo SID — phát hiện người dùng đổi mạng/4G</span></div>
          <div class="tbl-wrap"><table id="tbl-devices"><thead><tr><th>SID</th><th>Số IP</th><th>Danh sách IP</th><th>Sự kiện</th><th>Thiết bị</th><th>Khu vực</th><th>Gần nhất</th></tr></thead><tbody></tbody></table></div>
        </div>
      </section>

      <!-- TAB 2: VISITORS & LIVE STREAM -->
      <section class="tab" id="tab-visitors">
        <div class="card">
          <div class="card-head">
            <h2 class="card-title">⚡ Luồng Sự Kiện Trực Tiếp (3s)</h2>
            <div class="form-row">
              <div class="seg-pills" id="ev-type-pills"></div>
              <input type="search" class="inp" id="ev-search" placeholder="Lọc IP, câu hỏi, lá số…" style="width:210px">
            </div>
          </div>
          <div class="tiny" style="margin-bottom:8px">Nhấp vào <b>IP</b> để mở Hồ sơ Khách (Ghi chú, Nhãn, Nhắn trực tiếp vào chat) · Nhấp dòng <b>ai_chat</b> để xem toàn văn cuộc đối thoại.</div>
          <div class="tbl-wrap"><table id="tbl-events"><thead><tr><th>Thời gian</th><th>Loại</th><th>IP</th><th>Vị trí</th><th>Chi tiết</th></tr></thead><tbody></tbody></table></div>
        </div>

        <div class="card">
          <div class="card-head">
            <h2 class="card-title">🔎 Bộ Tìm Kiếm Khách Hàng (Visitor Finder)</h2>
            <div class="form-row">
              <input type="search" class="inp" id="vf-search" placeholder="Tìm tên, ngày sinh, IP, ghi chú, nhãn…" style="width:240px">
              <div class="seg-pills" id="vf-pills"></div>
            </div>
          </div>
          <div id="vf-tags" style="margin-bottom:10px"></div>
          <div class="tbl-wrap"><table id="tbl-visitors"><thead><tr><th>Khách / IP</th><th>Lá số &amp; Tên</th><th>Ghi chú &amp; Nhãn</th><th>Thống kê</th><th>Thiết bị</th><th>Gần nhất</th><th>Tác vụ</th></tr></thead><tbody></tbody></table></div>
        </div>

        <div class="card">
          <div class="card-head"><h2 class="card-title">🗂 Danh Bạ Hồ Sơ Đã Ghi Tên (90 Ngày)</h2><span class="tiny">Bền vững qua đổi IP &amp; cuộn log</span></div>
          <div class="tbl-wrap"><table id="tbl-profiles"><thead><tr><th>Tên</th><th>Ngày sinh</th><th>Giới</th><th>Điểm / Hạng</th><th>Dụng Thần</th><th>IP gần nhất</th><th>Cập nhật</th></tr></thead><tbody></tbody></table></div>
        </div>
      </section>

      <!-- TAB 3: AI, NEO ACCURACY, FEEDBACK & ERROR LOG -->
      <section class="tab" id="tab-ai">
        <div class="kpi-grid" id="ai-kpi-grid"></div>

        <div class="grid-2">
          <div class="card">
            <div class="card-head">
              <h2 class="card-title">⚙️ Cấu Hình AI &amp; Điều Phối Model</h2>
              <div class="form-row">
                <button type="button" class="btn btn-sm" id="btn-test-free">🧪 Test Free Model</button>
                <span class="tiny" id="free-test-res"></span>
              </div>
            </div>
            <div class="form-row" style="margin-bottom:10px">
              <div class="field-col"><label for="ai-mode">Chế độ AI</label><select class="sel" id="ai-mode"><option value="free">Free Pool + Z.ai (mặc định)</option><option value="custom">Custom Endpoint / Key riêng</option><option value="off">Tắt AI (chỉ cục bộ)</option></select></div>
              <div class="field-col"><label for="ai-model">Model</label><input class="inp" id="ai-model" placeholder="vd: glm-5.2 / gpt-4o-mini"></div>
            </div>
            <div class="form-row" style="margin-bottom:10px">
              <div class="field-col"><label for="ai-ep">Endpoint</label><input class="inp" id="ai-ep" placeholder="https://api.../v1/chat/completions"></div>
              <div class="field-col"><label for="ai-key">API Key (để trống = giữ cũ)</label><input class="inp" type="password" id="ai-key" placeholder="sk-..."></div>
              <div class="field-col"><label for="ai-zkey">Z.ai Backup Key</label><input class="inp" type="password" id="ai-zkey" placeholder="zai key..."></div>
            </div>
            <div class="form-row" style="justify-content:space-between">
              <span class="tiny" id="ai-cfg-status">Đang tải cấu hình…</span>
              <button type="button" class="btn btn-gold" id="btn-save-ai">💾 Lưu cấu hình AI</button>
            </div>
            <div style="margin-top:14px;border-top:1px solid var(--border);padding-top:12px">
              <div class="card-head" style="margin-bottom:8px">
                <h3 class="card-title" style="font-size:13px">🔀 Free Backend Pool</h3>
                <div class="form-row">
                  <button type="button" class="btn btn-sm" id="btn-add-pool">+ Thêm backend</button>
                  <button type="button" class="btn btn-sm btn-gold" id="btn-save-pool">Lưu Pool</button>
                </div>
              </div>
              <div id="pool-list"></div>
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <h2 class="card-title">🎯 Độ Chuẩn Cổ Pháp (Neo Accuracy)</h2>
              <button type="button" class="btn btn-sm" id="btn-reload-neo">↻ Tải lại</button>
            </div>
            <div id="neo-box"></div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-head">
              <h2 class="card-title">👍 Phản Hồi Người Dùng (Feedback Flywheel)</h2>
              <span class="tiny" id="fb-summary"></span>
            </div>
            <div id="fb-box"></div>
          </div>

          <div class="card">
            <div class="card-head">
              <h2 class="card-title">🚨 Nhật Ký Lỗi Tự Ghi (AI &amp; Client Error Log)</h2>
              <button type="button" class="btn btn-sm" id="btn-reload-err">↻ Tải lại</button>
            </div>
            <div id="err-log-box"></div>
          </div>
        </div>
      </section>

      <!-- TAB 4: HUYEN QUAN & ECONOMY OPS -->
      <section class="tab" id="tab-ops">
        <div class="grid-2">
          <div class="card">
            <div class="card-head">
              <h2 class="card-title">🛡 Hàng Đợi Báo Cáo Vi Phạm Huyền Quán (MMO)</h2>
              <div class="form-row">
                <div class="seg-pills" id="mmo-filter-pills"></div>
                <button type="button" class="btn btn-sm" id="btn-reload-mmo">↻ Tải lại</button>
              </div>
            </div>
            <div id="mmo-box"></div>
          </div>

          <div class="card">
            <div class="card-head">
              <h2 class="card-title">🪙 Kinh Tế Huyền Quán &amp; Duyệt Thầy Luận</h2>
              <button type="button" class="btn btn-sm" id="btn-reload-econ">↻ Tải lại</button>
            </div>
            <div id="econ-box"></div>
          </div>
        </div>
      </section>

      <!-- TAB 5: SYSTEM, SECURITY & AUDIT -->
      <section class="tab" id="tab-system">
        <div class="grid-2">
          <div class="card">
            <div class="card-head"><h2 class="card-title">🎛 Công Tắc Điều Hành Toàn Cục</h2></div>
            <div style="display:flex;flex-direction:column;gap:10px">
              <div class="form-row" style="justify-content:space-between;padding:10px 12px;border-radius:9px;background:var(--bg2);border:1px solid var(--border)">
                <div><b>AI Giải Mệnh Toàn Cục</b><div class="tiny">Kill-switch khẩn cấp toàn bộ tính năng AI</div></div>
                <button type="button" class="btn" id="btn-toggle-ai">…</button>
              </div>
              <div class="form-row" style="justify-content:space-between;padding:10px 12px;border-radius:9px;background:var(--bg2);border:1px solid var(--border)">
                <div><b>Free AI Pool (Miễn phí cho khách)</b><div class="tiny">Bật/tắt riêng pool miễn phí mà không tắt custom key</div></div>
                <button type="button" class="btn" id="btn-toggle-free">…</button>
              </div>
              <div style="padding:10px 12px;border-radius:9px;background:var(--bg2);border:1px solid var(--border)">
                <b>🔑 Đổi Admin Token (KV)</b>
                <div class="form-row" style="margin-top:8px">
                  <input class="inp" type="password" id="new-token" placeholder="Token mới (≥ 8 ký tự)" style="flex:1">
                  <button type="button" class="btn btn-gold" id="btn-change-token">Đổi Token</button>
                </div>
              </div>
              <div style="padding:10px 12px;border-radius:9px;background:rgba(229,101,85,.08);border:1px solid rgba(229,101,85,.32)">
                <b style="color:#ffa498">⚠️ Vùng Nguy Hiểm (Danger Zone)</b>
                <div class="tiny" style="margin:4px 0 8px">Xóa toàn bộ events, counters, dayagg, ghi chú &amp; danh bạ hồ sơ trong KV.</div>
                <button type="button" class="btn btn-red" id="btn-clear-all">🗑 Xóa toàn bộ dữ liệu thống kê</button>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-head"><h2 class="card-title">🚫 Quản Lý Chặn IP &amp; Cảnh Báo Telegram</h2></div>
            <div style="margin-bottom:14px">
              <div class="tiny" style="margin-bottom:6px">Chặn nhanh 1 địa chỉ IP (trả 403 trên API sự kiện/AI):</div>
              <div class="form-row">
                <input class="inp" id="block-ip-inp" placeholder="Nhập IP cần chặn…" style="flex:1">
                <button type="button" class="btn btn-red" id="btn-block-ip">Chặn IP</button>
              </div>
              <div id="blocked-list" style="margin-top:10px"></div>
            </div>
            <div style="border-top:1px solid var(--border);padding-top:12px">
              <div class="card-title" style="font-size:13px;margin-bottom:8px">📱 Thông Báo Telegram Realtime</div>
              <div class="form-row" style="margin-bottom:8px">
                <input class="inp" type="password" id="tg-token" placeholder="Bot Token" style="flex:1">
                <input class="inp" id="tg-chat" placeholder="Chat ID" style="width:150px">
              </div>
              <div class="form-row">
                <button type="button" class="btn btn-gold btn-sm" id="btn-save-tg">Lưu Telegram</button>
                <button type="button" class="btn btn-sm" id="btn-off-tg">Tắt thông báo</button>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <h2 class="card-title">📜 Nhật Ký Hành Động Quản Trị (Audit Log)</h2>
            <button type="button" class="btn btn-sm" id="btn-reload-audit">↻ Tải lại</button>
          </div>
          <div id="audit-box"></div>
        </div>
      </section>
    </main>
  </div>
</div>

<!-- Modals & Slide-Over Drawer (ZERO backdrop-filter) -->
<div class="modal-mask" id="chat-modal" role="dialog" aria-modal="true"><div class="modal-box"><div class="modal-hd"><h3 class="modal-title" id="chat-modal-title">Chi tiết cuộc đối thoại AI</h3><button type="button" class="btn btn-sm" data-close="chat-modal">✕ Đóng</button></div><div class="modal-bd" id="chat-modal-body"></div></div></div>
<div class="modal-mask drawer" id="visitor-modal" role="dialog" aria-modal="true"><div class="modal-box"><div class="modal-hd"><h3 class="modal-title" id="visitor-modal-title">Hồ sơ khách</h3><button type="button" class="btn btn-sm" data-close="visitor-modal">✕ Đóng</button></div><div class="modal-bd" id="visitor-modal-body"></div></div></div>
<div class="modal-mask" id="confirm-modal" role="dialog" aria-modal="true"><div class="modal-box" style="max-width:440px"><div class="modal-hd"><h3 class="modal-title" id="confirm-title">Xác nhận thao tác</h3><button type="button" class="btn btn-sm" data-close="confirm-modal">✕</button></div><div class="modal-bd"><p id="confirm-msg" style="margin:0 0 14px"></p><div class="form-row" style="justify-content:flex-end"><button type="button" class="btn" data-close="confirm-modal">Hủy</button><button type="button" class="btn btn-red" id="confirm-ok">Xác nhận</button></div></div></div></div>
<div class="modal-mask" id="cmd-modal" role="dialog" aria-modal="true"><div class="modal-box cmd-box"><input type="text" class="cmd-inp" id="cmd-inp" placeholder="Gõ lệnh hoặc tên mục cần chuyển tới…" autocomplete="off"><div class="cmd-list" id="cmd-list"></div></div></div>

<div class="toast-stack" id="toast-stack" aria-live="polite"></div>

<script>
(function(){
  var BASE = '/__AP__';
  var qs = new URLSearchParams(location.search);
  var TOK = qs.get('token') || '';
  var S = {
    stats: null, recent: [], trendMetric: 'all', evType: 'all', evQuery: '',
    vfQuery: '', vfFilter: 'all', vfTag: '', mmoFilter: 'open',
    paused: false, sound: false, lastTopTs: 0, poolRows: [], activeTab: 'overview'
  };

  var TAB_TITLES = {
    overview: 'Tổng Quan & Tăng Trưởng',
    visitors: 'Khách Hàng & Sự Kiện Live (3s)',
    ai: 'AI Ops · Neo Accuracy · Phản Hồi & Lỗi',
    ops: 'Huyền Quán MMO & Kinh Tế',
    system: 'Hệ Thống · Bảo Mật & Audit Log'
  };

  // XSS-safe DOM helper
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = String(text);
    return e;
  }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function fmtNum(n) { return (Number(n) || 0).toLocaleString('vi-VN'); }
  function fmtTime(ts) { return ts ? new Date(ts).toLocaleString('vi-VN') : '—'; }
  function fmtAgo(ts) {
    if (!ts) return '—';
    var s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (s < 60) return s + 's trước';
    if (s < 3600) return Math.floor(s / 60) + 'p trước';
    if (s < 86400) return Math.floor(s / 3600) + 'g trước';
    return Math.floor(s / 86400) + 'ng trước';
  }
  function toast(msg, kind) {
    var st = document.getElementById('toast-stack');
    var t = h('div', 'toast ' + (kind || ''), (kind === 'ok' ? '✓ ' : kind === 'err' ? '⚠ ' : 'ℹ ') + msg);
    st.appendChild(t);
    setTimeout(function(){ if (t.parentNode) t.parentNode.removeChild(t); }, 3600);
  }
  function beep() {
    if (!S.sound) return;
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      var o = ctx.createOscillator(); var g = ctx.createGain();
      o.frequency.value = 660; g.gain.value = 0.05;
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.12);
    } catch (_) {}
  }

  async function api(path, opts) {
    opts = opts || {};
    var headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    if (TOK) headers['X-Admin-Token'] = TOK;
    var res = await fetch(BASE + path, Object.assign({}, opts, { headers: headers, credentials: 'same-origin' }));
    if (res.status === 401) { toast('Phiên đăng nhập hết hạn hoặc token sai (401)', 'err'); throw new Error('401'); }
    var text = await res.text();
    try { return JSON.parse(text); } catch (_) { return { ok: res.ok, raw: text, status: res.status }; }
  }

  // Modal helpers
  function openModal(id) { var m = document.getElementById(id); if (m) m.classList.add('open'); }
  function closeModal(id) { var m = document.getElementById(id); if (m) m.classList.remove('open'); }
  function closeAllModals() { document.querySelectorAll('.modal-mask.open').forEach(function(m){ m.classList.remove('open'); }); }
  document.querySelectorAll('.modal-mask').forEach(function(m){
    m.addEventListener('click', function(e){ if (e.target === m) m.classList.remove('open'); });
  });
  document.querySelectorAll('[data-close]').forEach(function(b){
    b.addEventListener('click', function(){ closeModal(b.getAttribute('data-close')); });
  });

  var _confirmCb = null;
  function askConfirm(title, msg, cb) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-msg').textContent = msg;
    _confirmCb = cb;
    openModal('confirm-modal');
  }
  document.getElementById('confirm-ok').addEventListener('click', function(){
    closeModal('confirm-modal');
    if (typeof _confirmCb === 'function') _confirmCb();
  });

  // Tab switcher + Hash routing
  function switchTab(name) {
    S.activeTab = name;
    document.querySelectorAll('.nav-item').forEach(function(b){ b.classList.toggle('active', b.dataset.tab === name); });
    document.querySelectorAll('.tab').forEach(function(t){ t.classList.toggle('active', t.id === 'tab-' + name); });
    document.getElementById('tb-heading').textContent = TAB_TITLES[name] || 'Quản trị';
    document.getElementById('sidebar').classList.remove('open');
    if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#' + name);
    if (name === 'ai') { loadAiConfig(); loadNeo(); loadErrorLog(); }
    if (name === 'ops') { loadMmoReports(); loadEcon(); }
    if (name === 'system') { loadBlocked(); loadAudit(); }
  }
  document.querySelectorAll('.nav-item').forEach(function(b){
    b.addEventListener('click', function(){ switchTab(b.dataset.tab); });
  });
  document.getElementById('btn-menu').addEventListener('click', function(){
    document.getElementById('sidebar').classList.toggle('open');
  });

  // ==================== RENDER OVERVIEW ====================
  function renderOverview(d) {
    var t = d.totals || {}, eng = d.engagement || {}, fb = d.feedback || {}, lat = d.aiLatency;
    var kg = document.getElementById('kpi-grid'); clear(kg);
    var kpis = [
      { lbl: 'Đang Online (5p)', val: fmtNum(d.activeNow), sub: 'IP thật: ' + fmtNum(d.realUniqueIps) + ' · Bot: ' + fmtNum(d.bots), acc: '#52c98a' },
      { lbl: 'Tổng Truy Cập', val: fmtNum(t.visit), sub: 'Phiên: ' + fmtNum(eng.sessions) + ' · TB ' + (eng.avgSessionMin || 0) + ' phút', acc: '#68b4ff' },
      { lbl: 'Lá Số Đã Lập', val: fmtNum(t.chart), sub: 'TB ' + (eng.avgCharts || '0') + ' lá số / khách', acc: '#e0b85c' },
      { lbl: 'Giải Mệnh AI', val: fmtNum(t.ai_chat_ok) + ' / ' + fmtNum(t.ai_question), sub: 'Tỉ lệ hoàn tất: ' + (eng.aiSuccessRate != null ? eng.aiSuccessRate + '%' : '—'), pill: 'lỗi: ' + fmtNum(eng.aiErrors || 0), pillCls: (eng.aiErrors || 0) > 0 ? 'warn' : 'info', acc: '#bc86e6' }, // [FIX r4] hoàn tất đã lọc lỗi (ai_chat_ok) + pill lỗi: N (aiErrors) — t.ai_chat thô chỉ còn ở badge tab
      { lbl: 'Khách Độc Nhất', val: fmtNum(d.uniqueIps), sub: 'Quay lại nhiều ngày: ' + fmtNum(eng.returningVisitors), acc: '#f0b24a' },
      { lbl: 'Phản Hồi Hài Lòng', val: fb.rate != null ? fb.rate + '%' : '—', sub: '👍 ' + fmtNum(fb.good) + ' · 👎 ' + fmtNum(fb.bad) + ' (Tổng ' + fmtNum(fb.total) + ')', acc: '#52c98a' },
      { lbl: 'Độ Trễ AI (Avg)', val: lat ? (lat.avgMs / 1000).toFixed(1) + 's' : '—', sub: lat ? ('P95: ' + (lat.p95Ms / 1000).toFixed(1) + 's · Bail: ' + fmtNum(lat.bailCount)) : 'Chưa có mẫu latency', acc: '#68b4ff' },
      { lbl: 'Lỗi Ghi Nhận', val: fmtNum(t.error), sub: 'Free AI lỗi: ' + fmtNum(d.freeUsage && d.freeUsage.err), acc: t.error > 0 ? '#e56555' : '#52c98a' }
    ];
    kpis.forEach(function(k){
      var box = h('div', 'kpi'); box.style.setProperty('--kpi-acc', k.acc);
      box.appendChild(h('div', 'kpi-lbl', k.lbl));
      box.appendChild(h('div', 'kpi-val', k.val));
      if (k.pill) box.appendChild(h('span', 'pill ' + (k.pillCls || 'info'), k.pill)); // [FIX r4] pill nhỏ tái dùng .pill có sẵn — không màu mới
      box.appendChild(h('div', 'kpi-sub', k.sub));
      kg.appendChild(box);
    });

    // Sidebar badges
    document.getElementById('bdg-online').textContent = fmtNum(d.activeNow);
    document.getElementById('bdg-visitors').textContent = fmtNum((d.byIp || []).length);
    document.getElementById('bdg-ai').textContent = fmtNum(t.ai_chat);
    var errBdg = document.getElementById('bdg-err');
    errBdg.textContent = fmtNum(t.error);
    errBdg.classList.toggle('danger', (t.error || 0) > 0);

    // Health strip
    var hs = document.getElementById('health-strip'); clear(hs);
    var pills = [
      { txt: d.aiEnabled ? '● AI Toàn Cục: ĐANG BẬT' : '● AI Toàn Cục: ĐÃ TẮT', cls: d.aiEnabled ? 'ok' : 'bad' },
      { txt: (d.freeUsage && d.freeUsage.enabled) ? '● Free Pool: ĐANG MỞ (' + fmtNum(d.freeUsage.today) + ' hôm nay)' : '● Free Pool: TẠM TẮT', cls: (d.freeUsage && d.freeUsage.enabled) ? 'ok' : 'warn' },
      { txt: 'Bounce Rate: ' + (eng.bounceRate || 0) + '%', cls: (eng.bounceRate || 0) > 65 ? 'warn' : 'info' },
      { txt: 'Load trang TB: ' + fmtNum(eng.avgLoadMs) + 'ms', cls: (eng.avgLoadMs || 0) > 2500 ? 'warn' : 'ok' },
      { txt: 'TB sự kiện/khách: ' + (eng.avgEvents || '0'), cls: 'info' }
    ];
    pills.forEach(function(p){ hs.appendChild(h('span', 'pill ' + p.cls, p.txt)); });

    renderTrendChart(d.trend || []);
    renderFunnel(d.funnel || {});
    renderHourlyChart(d.hourly || []);
    renderDestiny(d.destiny);
    renderDailyTable(d.daily || []);
    renderGeoDevices(d.topCountries || [], d.devices || {});
    renderReferrers(d.topReferrers || [], d.referrerConversion || []);
    renderTopQuestionsClicks(d.topQuestions || [], d.topClicks || []);
    renderDeviceGroups(d.deviceGroups || []);
    renderFeedbackCard(d.feedback, d.feedbackRecent || []);
    syncSystemButtons(d);
  }

  function renderTrendChart(trend) {
    var metrics = [
      { id: 'all', lbl: 'Tổng', col: '#e0b85c' },
      { id: 'visit', lbl: 'Truy cập', col: '#68b4ff' },
      { id: 'chart', lbl: 'Lá số', col: '#f7df9d' },
      { id: 'ai_question', lbl: 'Hỏi AI', col: '#bc86e6' },
      { id: 'free_calls', lbl: 'Free AI', col: '#52c98a' },
      { id: 'error', lbl: 'Lỗi', col: '#e56555' }
    ];
    var mp = document.getElementById('trend-pills'); clear(mp);
    metrics.forEach(function(m){
      var b = h('button', 'seg-pill' + (S.trendMetric === m.id ? ' active' : ''), m.lbl);
      b.type = 'button';
      b.addEventListener('click', function(){ S.trendMetric = m.id; renderTrendChart(trend); });
      mp.appendChild(b);
    });

    var wrap = document.getElementById('trend-chart'); clear(wrap);
    if (!trend.length) { wrap.appendChild(h('div', 'empty-box', 'Chưa có dữ liệu 30 ngày')); return; }
    var active = metrics.find(function(x){ return x.id === S.trendMetric; }) || metrics[0];
    var vals = trend.map(function(x){ return Number(x[active.id]) || 0; });
    var maxV = Math.max(1, Math.max.apply(null, vals));
    var W = 640, H = 200, padL = 36, padR = 14, padT = 16, padB = 26;
    var cw = W - padL - padR, ch = H - padT - padB;
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('class', 'chart-svg');

    // Grid lines
    for (var g = 0; g <= 4; g++) {
      var gy = padT + (ch * g / 4);
      var line = document.createElementNS(NS, 'line');
      line.setAttribute('x1', padL); line.setAttribute('x2', W - padR);
      line.setAttribute('y1', gy); line.setAttribute('y2', gy);
      line.setAttribute('stroke', 'rgba(224,184,92,0.12)');
      svg.appendChild(line);
      var lbl = document.createElementNS(NS, 'text');
      lbl.setAttribute('x', padL - 6); lbl.setAttribute('y', gy + 4);
      lbl.setAttribute('text-anchor', 'end'); lbl.setAttribute('fill', '#96896c'); lbl.setAttribute('font-size', '10');
      lbl.textContent = String(Math.round(maxV * (1 - g / 4)));
      svg.appendChild(lbl);
    }

    var pts = vals.map(function(v, i){
      var x = padL + (trend.length > 1 ? (i * cw / (trend.length - 1)) : cw / 2);
      var y = padT + ch - (v / maxV) * ch;
      return { x: x, y: y, v: v, d: trend[i] };
    });
    var dLine = pts.map(function(p, i){ return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
    var dArea = dLine + ' L' + pts[pts.length - 1].x.toFixed(1) + ',' + (padT + ch) + ' L' + pts[0].x.toFixed(1) + ',' + (padT + ch) + ' Z';

    var area = document.createElementNS(NS, 'path');
    area.setAttribute('d', dArea); area.setAttribute('fill', active.col); area.setAttribute('fill-opacity', '0.16');
    svg.appendChild(area);
    var path = document.createElementNS(NS, 'path');
    path.setAttribute('d', dLine); path.setAttribute('fill', 'none'); path.setAttribute('stroke', active.col); path.setAttribute('stroke-width', '2.4');
    svg.appendChild(path);

    var tip = h('div', 'chart-tip');
    pts.forEach(function(p, i){
      if (i === 0 || i === Math.floor(pts.length / 2) || i === pts.length - 1) {
        var tx = document.createElementNS(NS, 'text');
        tx.setAttribute('x', p.x); tx.setAttribute('y', H - 6);
        tx.setAttribute('text-anchor', i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle');
        tx.setAttribute('fill', '#96896c'); tx.setAttribute('font-size', '10');
        tx.textContent = (p.d.date || '').slice(5);
        svg.appendChild(tx);
      }
      var dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); dot.setAttribute('r', '4');
      dot.setAttribute('fill', active.col); dot.setAttribute('fill-opacity', '0.01');
      dot.style.cursor = 'pointer';
      dot.addEventListener('mouseenter', function(){
        dot.setAttribute('fill-opacity', '1');
        tip.textContent = p.d.date + ' · ' + active.lbl + ': ' + fmtNum(p.v) + ' (Lá số: ' + fmtNum(p.d.chart) + ', AI: ' + fmtNum(p.d.ai_question) + ')';
        tip.style.display = 'block';
        tip.style.left = Math.min(wrap.clientWidth - 220, Math.max(8, (p.x / W) * wrap.clientWidth - 80)) + 'px';
        tip.style.top = '8px';
      });
      dot.addEventListener('mouseleave', function(){ dot.setAttribute('fill-opacity', '0.01'); tip.style.display = 'none'; });
      svg.appendChild(dot);
    });
    wrap.appendChild(svg);
    wrap.appendChild(tip);
  }

  function renderFunnel(f) {
    var box = document.getElementById('funnel-box'); clear(box);
    var v = f.visitors || 0, c = f.chartUsers || 0, a = f.aiUsers || 0;
    var rows = [
      { lbl: 'Khách ghé thăm', n: v, pct: 100, col: 'linear-gradient(90deg,#3d7cc9,#68b4ff)' },
      { lbl: 'Đã lập lá số', n: c, pct: v ? Math.round(c * 100 / v) : 0, col: 'linear-gradient(90deg,#9a7424,#e0b85c)' },
      { lbl: 'Đã hỏi AI', n: a, pct: v ? Math.round(a * 100 / v) : 0, col: 'linear-gradient(90deg,#2e8c5b,#52c98a)' }
    ];
    rows.forEach(function(r){
      var row = h('div', 'funnel-step');
      row.appendChild(h('div', null, r.lbl));
      var track = h('div', 'funnel-bar-wrap');
      var fill = h('div', 'funnel-bar', r.pct + '%');
      fill.style.width = Math.max(8, r.pct) + '%'; fill.style.background = r.col;
      track.appendChild(fill); row.appendChild(track);
      row.appendChild(h('div', 'bar-val', fmtNum(r.n) + ' IP'));
      box.appendChild(row);
    });
  }

  function renderHourlyChart(hourly) {
    var wrap = document.getElementById('hourly-chart'); clear(wrap);
    if (!hourly.length) { wrap.appendChild(h('div', 'empty-box', 'Chưa có dữ liệu giờ')); return; }
    var maxV = Math.max(1, Math.max.apply(null, hourly));
    var peakH = hourly.indexOf(maxV);
    var W = 480, H = 120, padB = 22, padT = 12;
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'chart-svg');
    var tip = h('div', 'chart-tip');
    var bw = W / 24;
    hourly.forEach(function(v, hr){
      var bh = ((H - padB - padT) * v) / maxV;
      var rect = document.createElementNS(NS, 'rect');
      rect.setAttribute('x', (hr * bw + 2).toFixed(1));
      rect.setAttribute('y', (H - padB - bh).toFixed(1));
      rect.setAttribute('width', Math.max(4, bw - 4).toFixed(1));
      rect.setAttribute('height', Math.max(2, bh).toFixed(1));
      rect.setAttribute('rx', '3');
      rect.setAttribute('fill', hr === peakH ? '#f7df9d' : '#68b4ff');
      rect.setAttribute('fill-opacity', hr === peakH ? '0.95' : '0.62');
      rect.style.cursor = 'pointer';
      rect.addEventListener('mouseenter', function(){
        tip.textContent = (hr < 10 ? '0' : '') + hr + ':00 VN · ' + fmtNum(v) + ' sự kiện' + (hr === peakH ? ' ★ Đỉnh' : '');
        tip.style.display = 'block'; tip.style.left = '8px'; tip.style.top = '2px';
      });
      rect.addEventListener('mouseleave', function(){ tip.style.display = 'none'; });
      svg.appendChild(rect);
      if (hr % 4 === 0) {
        var tx = document.createElementNS(NS, 'text');
        tx.setAttribute('x', hr * bw + bw / 2); tx.setAttribute('y', H - 5);
        tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('fill', '#96896c'); tx.setAttribute('font-size', '9.5');
        tx.textContent = hr + 'h';
        svg.appendChild(tx);
      }
    });
    wrap.appendChild(svg); wrap.appendChild(tip);
  }

  function renderDestiny(ds) {
    var box = document.getElementById('destiny-box'); clear(box);
    var meta = document.getElementById('destiny-meta');
    if (!ds) { meta.textContent = ''; box.appendChild(h('div', 'empty-box', 'Chưa có lá số có điểm tổng hợp')); return; }
    meta.textContent = fmtNum(ds.count) + ' lá số · TB ' + ds.avg + 'đ (min ' + ds.min + ' · max ' + ds.max + ')';
    var topRow = h('div', 'health-strip');
    topRow.appendChild(h('span', 'pill ok', 'Điểm TB: ' + ds.avg + '/100'));
    topRow.appendChild(h('span', 'pill info', 'Trung vị: ' + ds.median + ' (P25–P75: ' + ds.p25 + '–' + ds.p75 + ')'));
    topRow.appendChild(h('span', 'pill warn', 'Thân Vượng: ' + ds.strongRate + '%'));
    box.appendChild(topRow);

    // Histogram
    var maxH = Math.max(1, Math.max.apply(null, (ds.histogram || []).map(function(x){ return x.count; })));
    (ds.histogram || []).forEach(function(b){
      var row = h('div', 'bar-row');
      row.appendChild(h('div', null, 'Điểm ' + b.bucket));
      var tr = h('div', 'bar-track'); var fl = h('div', 'bar-fill'); fl.style.width = Math.round(b.count * 100 / maxH) + '%';
      tr.appendChild(fl); row.appendChild(tr);
      row.appendChild(h('div', 'bar-val', fmtNum(b.count)));
      box.appendChild(row);
    });

    if ((ds.yongs || []).length) {
      var yr = h('div', 'form-row'); yr.style.marginTop = '10px';
      yr.appendChild(h('span', 'tiny', 'Dụng Thần phổ biến:'));
      ds.yongs.forEach(function(y){ yr.appendChild(h('span', 'tag-chip', y.y + ': ' + y.count)); });
      box.appendChild(yr);
    }
    if ((ds.grades || []).length) {
      var gr = h('div', 'form-row'); gr.style.marginTop = '6px';
      gr.appendChild(h('span', 'tiny', 'Xếp hạng:'));
      ds.grades.slice(0, 6).forEach(function(g){ gr.appendChild(h('span', 'tag-chip', g.grade + ' (' + g.count + ')')); });
      box.appendChild(gr);
    }
  }

  function renderDailyTable(daily) {
    var tb = document.querySelector('#tbl-daily tbody'); clear(tb);
    if (!daily.length) { var r = h('tr'); var td = h('td', 'empty-box', 'Chưa có dữ liệu 7 ngày'); td.colSpan = 4; r.appendChild(td); tb.appendChild(r); return; }
    daily.slice().reverse().forEach(function(d){
      var tr = h('tr');
      tr.appendChild(h('td', 'mono', d.date));
      tr.appendChild(h('td', null, fmtNum(d.visit)));
      tr.appendChild(h('td', null, fmtNum(d.chart)));
      tr.appendChild(h('td', null, fmtNum(d.ai_question)));
      tb.appendChild(tr);
    });
  }

  function renderBars(container, items, cls) {
    if (!items.length) { container.appendChild(h('div', 'tiny', '(chưa có dữ liệu)')); return; }
    var maxV = Math.max(1, Math.max.apply(null, items.map(function(x){ return x.val; })));
    items.slice(0, 8).forEach(function(it){
      var row = h('div', 'bar-row');
      var lbl = h('div', null, it.lbl); lbl.style.overflow = 'hidden'; lbl.style.textOverflow = 'ellipsis'; lbl.style.whiteSpace = 'nowrap';
      lbl.title = it.lbl;
      var tr = h('div', 'bar-track'); var fl = h('div', 'bar-fill ' + (cls || '')); fl.style.width = Math.round(it.val * 100 / maxV) + '%';
      tr.appendChild(fl);
      row.appendChild(lbl); row.appendChild(tr); row.appendChild(h('div', 'bar-val', fmtNum(it.val)));
      container.appendChild(row);
    });
  }

  function renderGeoDevices(countries, devices) {
    var box = document.getElementById('geo-dev-box'); clear(box);
    renderBars(box, countries.map(function(c){ return { lbl: c.country || '?', val: c.count }; }), 'blue');
    var devEntries = Object.entries(devices || {}).map(function(kv){ return { lbl: kv[0], val: kv[1] }; }).sort(function(a, b){ return b.val - a.val; });
    if (devEntries.length) {
      var sp = h('div', 'tiny', 'Thiết bị:'); sp.style.margin = '10px 0 4px'; box.appendChild(sp);
      renderBars(box, devEntries, 'green');
    }
  }

  function renderReferrers(refs, conv) {
    var box = document.getElementById('ref-box'); clear(box);
    if (conv && conv.length) {
      conv.slice(0, 8).forEach(function(r){
        var row = h('div', 'bar-row');
        row.appendChild(h('div', null, r.ref || 'direct'));
        var tr = h('div', 'bar-track'); var fl = h('div', 'bar-fill green'); fl.style.width = Math.min(100, r.chartRate || 0) + '%';
        tr.appendChild(fl); row.appendChild(tr);
        row.appendChild(h('div', 'bar-val', (r.chartRate || 0) + '%'));
        box.appendChild(row);
      });
    } else {
      renderBars(box, refs.map(function(r){ return { lbl: r.ref || 'direct', val: r.count }; }), '');
    }
  }

  function renderTopQuestionsClicks(qsList, clicks) {
    var box = document.getElementById('top-q-box'); clear(box);
    renderBars(box, qsList.map(function(q){ return { lbl: q.q || '?', val: q.count }; }), '');
    if (clicks.length) {
      var sp = h('div', 'tiny', 'Mục bấm nhiều:'); sp.style.margin = '10px 0 4px'; box.appendChild(sp);
      renderBars(box, clicks.map(function(c){ return { lbl: c.id || '?', val: c.count }; }), 'blue');
    }
  }

  function renderDeviceGroups(groups) {
    var tb = document.querySelector('#tbl-devices tbody'); clear(tb);
    if (!groups.length) { var r = h('tr'); var td = h('td', 'empty-box', 'Chưa có thiết bị SID'); td.colSpan = 7; r.appendChild(td); tb.appendChild(r); return; }
    groups.slice(0, 25).forEach(function(g){
      var tr = h('tr');
      tr.appendChild(h('td', 'mono', g.sid));
      tr.appendChild(h('td', null, g.ipCount > 1 ? ('⚠ ' + g.ipCount + ' IP') : '1 IP'));
      var ipTd = h('td');
      (g.ips || []).slice(0, 4).forEach(function(x){
        var b = h('button', 'ip-btn', x.ip + ' (' + x.count + ')'); b.type = 'button'; b.style.margin = '1px 3px 1px 0';
        b.addEventListener('click', function(){ openVisitorModal(x.ip); });
        ipTd.appendChild(b);
      });
      tr.appendChild(ipTd);
      tr.appendChild(h('td', null, fmtNum(g.count)));
      tr.appendChild(h('td', 'tiny', g.device || '—'));
      tr.appendChild(h('td', 'tiny', [g.city, g.country].filter(Boolean).join(', ') || '—'));
      tr.appendChild(h('td', 'tiny', fmtAgo(g.lastTs)));
      tb.appendChild(tr);
    });
  }

  // ==================== RENDER VISITORS & LIVE STREAM ====================
  function renderEventStream() {
    var types = ['all', 'visit', 'chart', 'ai_question', 'ai_chat', 'click', 'error'];
    var ep = document.getElementById('ev-type-pills'); clear(ep);
    types.forEach(function(t){
      var b = h('button', 'seg-pill' + (S.evType === t ? ' active' : ''), t === 'all' ? 'Tất cả' : t);
      b.type = 'button';
      b.addEventListener('click', function(){ S.evType = t; renderEventStream(); });
      ep.appendChild(b);
    });

    var tb = document.querySelector('#tbl-events tbody'); clear(tb);
    var q = (S.evQuery || '').toLowerCase().trim();
    var list = (S.recent || []).filter(function(e){
      if (S.evType !== 'all' && e.type !== S.evType) return false;
      if (!q) return true;
      return ((e.ip || '') + ' ' + (e.type || '') + ' ' + (e.city || '') + ' ' + JSON.stringify(e.data || {})).toLowerCase().indexOf(q) >= 0;
    });
    if (!list.length) { var r = h('tr'); var td = h('td', 'empty-box', 'Không có sự kiện khớp bộ lọc'); td.colSpan = 5; r.appendChild(td); tb.appendChild(r); return; }

    list.slice(0, 80).forEach(function(e){
      var tr = h('tr', e.type === 'ai_chat' ? 'click-row' : '');
      tr.appendChild(h('td', 'tiny', fmtTime(e.ts)));
      var tTd = h('td'); tTd.appendChild(h('span', 'type-tag t-' + (e.type || 'click'), e.type || '?')); tr.appendChild(tTd);
      var ipTd = h('td');
      var ipBtn = h('button', 'ip-btn', e.ip || '?'); ipBtn.type = 'button';
      ipBtn.addEventListener('click', function(ev){ ev.stopPropagation(); openVisitorModal(e.ip); });
      ipTd.appendChild(ipBtn); tr.appendChild(ipTd);
      tr.appendChild(h('td', 'tiny', [e.city, e.country].filter(Boolean).join(', ') || '—'));

      var d = e.data || {};
      var desc = '';
      if (e.type === 'chart') desc = (d.name ? d.name + ' · ' : '') + (d.dob || '?') + ' ' + (d.time || '') + ' (' + (d.gender || '?') + ')' + (d.score != null ? ' · ' + d.score + 'đ ' + (d.grade || '') : '') + (d.yong ? ' · Dụng ' + d.yong : '');
      else if (e.type === 'ai_question') desc = '💬 ' + (d.q || '');
      else if (e.type === 'ai_chat') desc = '✨ Q: ' + String(d.q || '').slice(0, 90) + ' → ' + String(d.response || '').slice(0, 90) + (d.durationMs ? ' (' + (d.durationMs / 1000).toFixed(1) + 's)' : '');
      else if (e.type === 'error') desc = '⚠ ' + (d.msg || d.err || JSON.stringify(d).slice(0, 120));
      else if (e.type === 'click') desc = 'Click #' + (d.id || '?');
      else desc = (d.ref ? 'Ref: ' + d.ref + ' ' : '') + (d.loadMs ? 'Load ' + d.loadMs + 'ms' : 'Truy cập trang');
      tr.appendChild(h('td', null, desc));
      if (e.type === 'ai_chat') tr.addEventListener('click', function(){ openChatModal(e); });
      tb.appendChild(tr);
    });
  }

  function renderVisitorFinder(d) {
    var filters = [
      { id: 'all', lbl: 'Tất cả' }, { id: 'named', lbl: 'Có tên' }, { id: 'chart', lbl: 'Đã lập lá số' },
      { id: 'ai', lbl: 'Đã hỏi AI' }, { id: 'ret', lbl: 'Quay lại' }, { id: 'note', lbl: 'Có ghi chú' }
    ];
    var fp = document.getElementById('vf-pills'); clear(fp);
    filters.forEach(function(f){
      var b = h('button', 'seg-pill' + (S.vfFilter === f.id ? ' active' : ''), f.lbl); b.type = 'button';
      b.addEventListener('click', function(){ S.vfFilter = f.id; renderVisitorFinder(d); });
      fp.appendChild(b);
    });

    var tc = document.getElementById('vf-tags'); clear(tc);
    (d.tagCloud || []).slice(0, 15).forEach(function(tg){
      var b = h('button', 'seg-pill' + (S.vfTag === tg.tag ? ' active' : ''), '#' + tg.tag + ' (' + tg.count + ')');
      b.type = 'button'; b.style.margin = '0 4px 4px 0';
      b.addEventListener('click', function(){ S.vfTag = (S.vfTag === tg.tag ? '' : tg.tag); renderVisitorFinder(d); });
      tc.appendChild(b);
    });

    var q = (S.vfQuery || '').toLowerCase().trim();
    var list = (d.byIp || []).filter(function(v){
      if (S.vfFilter === 'named' && !v.name) return false;
      if (S.vfFilter === 'chart' && !(v.charts && v.charts.length)) return false;
      if (S.vfFilter === 'ai' && !(v.questions && v.questions.length)) return false;
      if (S.vfFilter === 'ret' && !v.returning) return false;
      if (S.vfFilter === 'note' && !v.note && !(v.tags && v.tags.length)) return false;
      if (S.vfTag && (!v.tags || v.tags.indexOf(S.vfTag) < 0)) return false;
      if (!q) return true;
      var hay = [v.ip, v.name, v.note, (v.tags || []).join(' '), v.city, v.country, JSON.stringify(v.charts || [])].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });

    var tb = document.querySelector('#tbl-visitors tbody'); clear(tb);
    if (!list.length) { var r = h('tr'); var td = h('td', 'empty-box', 'Không tìm thấy khách hàng nào'); td.colSpan = 7; r.appendChild(td); tb.appendChild(r); }
    list.slice(0, 80).forEach(function(v){
      var tr = h('tr');
      var c1 = h('td');
      var ipb = h('button', 'ip-btn', v.ip); ipb.type = 'button';
      ipb.addEventListener('click', function(){ openVisitorModal(v.ip); });
      c1.appendChild(ipb);
      c1.appendChild(h('div', 'tiny', [v.city, v.country].filter(Boolean).join(', ') || '—'));
      tr.appendChild(c1);

      var ch = (v.charts || [])[0];
      var c2 = h('td');
      if (v.name) c2.appendChild(h('div', null, '👤 ' + v.name));
      c2.appendChild(h('div', 'tiny', ch ? ((ch.dob || '?') + ' ' + (ch.time || '') + ' · ' + (ch.gender || '') + (ch.score != null ? ' · ' + ch.score + 'đ' : '')) : '(chưa lập lá số)'));
      tr.appendChild(c2);

      var c3 = h('td');
      if (v.note) c3.appendChild(h('div', null, v.note));
      (v.tags || []).forEach(function(tg){ c3.appendChild(h('span', 'tag-chip', '#' + tg)); });
      if (!v.note && !(v.tags || []).length) c3.appendChild(h('span', 'tiny', '—'));
      tr.appendChild(c3);

      tr.appendChild(h('td', 'tiny', v.count + ' sk · ' + (v.charts || []).length + ' lá số · ' + (v.chats || []).length + ' AI'));
      tr.appendChild(h('td', 'tiny', v.device || '—'));
      tr.appendChild(h('td', 'tiny', fmtAgo(v.lastTs)));

      var c7 = h('td');
      var openBtn = h('button', 'btn btn-sm', 'Hồ sơ'); openBtn.type = 'button';
      openBtn.addEventListener('click', function(){ openVisitorModal(v.ip); });
      c7.appendChild(openBtn);
      tr.appendChild(c7);
      tb.appendChild(tr);
    });

    // Profiles table
    var ptb = document.querySelector('#tbl-profiles tbody'); clear(ptb);
    var profs = (d.profiles || []).slice().sort(function(a, b){ return (b.lastTs || 0) - (a.lastTs || 0); });
    if (!profs.length) { var pr = h('tr'); var ptd = h('td', 'empty-box', 'Chưa có hồ sơ ghi tên'); ptd.colSpan = 7; pr.appendChild(ptd); ptb.appendChild(pr); return; }
    profs.slice(0, 60).forEach(function(p){
      var tr = h('tr');
      tr.appendChild(h('td', null, p.name || '—'));
      tr.appendChild(h('td', 'mono', (p.dob || '') + ' ' + (p.time || '')));
      tr.appendChild(h('td', null, p.gender || '—'));
      tr.appendChild(h('td', null, (p.score != null ? p.score + 'đ ' : '') + (p.grade || '')));
      tr.appendChild(h('td', null, p.yong || '—'));
      var ipt = h('td'); var ipb = h('button', 'ip-btn', p.ip || '?'); ipb.type = 'button';
      ipb.addEventListener('click', function(){ openVisitorModal(p.ip); });
      ipt.appendChild(ipb); tr.appendChild(ipt);
      tr.appendChild(h('td', 'tiny', fmtAgo(p.lastTs)));
      ptb.appendChild(tr);
    });
  }

  // ==================== MODALS: CHAT DETAIL & VISITOR DOSSIER ====================
  function openChatModal(e) {
    var d = e.data || {};
    document.getElementById('chat-modal-title').textContent = 'Đối thoại AI · ' + (e.ip || '?') + ' · ' + fmtTime(e.ts);
    var bd = document.getElementById('chat-modal-body'); clear(bd);
    var meta = h('div', 'health-strip');
    meta.appendChild(h('span', 'pill info', 'Nguồn: ' + (d.source || '?')));
    if (d.durationMs) meta.appendChild(h('span', 'pill ok', 'Thời gian: ' + (d.durationMs / 1000).toFixed(1) + 's'));
    if (d.rounds) meta.appendChild(h('span', 'pill warn', 'Vòng lặp: ' + d.rounds));
    if (d.neoScore != null) meta.appendChild(h('span', 'pill ' + (d.neoScore >= 90 ? 'ok' : d.neoScore >= 70 ? 'warn' : 'bad'), 'Neo Score: ' + d.neoScore));
    if (d.bailed) meta.appendChild(h('span', 'pill bad', 'Bailed: ' + d.bailed));
    bd.appendChild(meta);

    bd.appendChild(h('div', 'tiny', 'CÂU HỎI CỦA KHÁCH:'));
    bd.appendChild(h('div', 'chat-bubble chat-q', d.q || '(trống)'));
    bd.appendChild(h('div', 'tiny', 'LUẬN GIẢI TRẢ LỜI:'));
    bd.appendChild(h('div', 'chat-bubble chat-a', d.response || '(không lưu nội dung)'));

    var cpBtn = h('button', 'btn btn-sm', '📋 Sao chép toàn văn'); cpBtn.type = 'button';
    cpBtn.addEventListener('click', function(){
      if (navigator.clipboard) navigator.clipboard.writeText('Q: ' + (d.q || '') + '\\n\\nA: ' + (d.response || '')).then(function(){ toast('Đã sao chép cuộc đối thoại', 'ok'); });
    });
    bd.appendChild(cpBtn);
    openModal('chat-modal');
  }

  async function openVisitorModal(ip) {
    if (!ip) return;
    document.getElementById('visitor-modal-title').textContent = 'Hồ sơ khách · ' + ip;
    var bd = document.getElementById('visitor-modal-body'); clear(bd);
    bd.appendChild(h('div', 'empty-box', 'Đang tải dữ liệu khách…'));
    openModal('visitor-modal');
    try {
      var v = await api('/api/visitor?ip=' + encodeURIComponent(ip));
      clear(bd);
      if (!v || !v.ok) { bd.appendChild(h('div', 'empty-box', v && v.err ? v.err : 'Không tìm thấy dữ liệu IP này')); return; }

      var meta = h('div', 'health-strip');
      meta.appendChild(h('span', 'pill info', [v.city, v.country].filter(Boolean).join(', ') || 'Chưa rõ vị trí'));
      meta.appendChild(h('span', 'pill ok', (v.device && v.device.label) || 'Thiết bị ?'));
      meta.appendChild(h('span', 'pill warn', fmtNum(v.count) + ' sự kiện · ' + fmtNum(v.visits) + ' truy cập'));
      if (v.sid) meta.appendChild(h('span', 'pill info', 'SID: ' + v.sid.slice(0, 14)));
      bd.appendChild(meta);

      // Quick actions: Open Chart, Block IP, Delete Events
      var actRow = h('div', 'form-row'); actRow.style.marginBottom = '12px';
      var firstChart = (v.charts || [])[0];
      if (firstChart && firstChart.dob) {
        var link = h('a', 'btn btn-sm btn-gold', '🔮 Mở lá số này');
        link.href = '/?dob=' + encodeURIComponent(firstChart.dob) + '&time=' + encodeURIComponent(firstChart.time || '12:00') + '&g=' + encodeURIComponent(firstChart.gender || 'nam');
        link.target = '_blank'; link.rel = 'noopener';
        actRow.appendChild(link);
      }
      var blkBtn = h('button', 'btn btn-sm btn-red', '🚫 Chặn IP'); blkBtn.type = 'button';
      blkBtn.addEventListener('click', function(){
        askConfirm('Chặn IP ' + ip + '?', 'IP này sẽ bị chặn truy cập các API sự kiện & AI.', async function(){
          var r = await api('/api/block', { method: 'POST', body: JSON.stringify({ ip: ip, block: true }) });
          toast(r.msg || 'Đã chặn IP', r.ok ? 'ok' : 'err');
        });
      });
      var delBtn = h('button', 'btn btn-sm', '🗑 Xóa events IP'); delBtn.type = 'button';
      delBtn.addEventListener('click', function(){
        askConfirm('Xóa toàn bộ events của ' + ip + '?', 'Hành động này xóa các log sự kiện và ghi chú của IP này.', async function(){
          var r = await api('/api/events-delete', { method: 'POST', body: JSON.stringify({ ip: ip }) });
          toast(r.msg || 'Đã xóa', r.ok ? 'ok' : 'err');
          closeModal('visitor-modal'); loadStats(true);
        });
      });
      actRow.appendChild(blkBtn); actRow.appendChild(delBtn);
      bd.appendChild(actRow);

      // Inline Note & Tags editor
      var curNote = (S.stats && S.stats.notes && S.stats.notes[ip]) || { note: '', tags: [] };
      var noteCard = h('div', 'card'); noteCard.style.padding = '12px';
      noteCard.appendChild(h('div', 'card-title', '📝 Ghi chú & Nhãn (lưu 90 ngày)'));
      var nInp = h('textarea', 'txt'); nInp.value = curNote.note || ''; nInp.placeholder = 'Ghi chú khách hàng (ai, nhu cầu, VIP…)'; nInp.style.marginTop = '8px';
      var tInp = h('input', 'inp'); tInp.value = (curNote.tags || []).join(', '); tInp.placeholder = 'Nhãn cách nhau dấu phẩy (vd: vip, da-tu-van)'; tInp.style.width = '100%'; tInp.style.marginTop = '6px';
      var saveN = h('button', 'btn btn-sm btn-gold', '💾 Lưu ghi chú'); saveN.type = 'button'; saveN.style.marginTop = '8px';
      saveN.addEventListener('click', async function(){
        var tags = tInp.value.split(',').map(function(x){ return x.trim(); }).filter(Boolean);
        var r = await api('/api/note', { method: 'POST', body: JSON.stringify({ ip: ip, note: nInp.value.trim(), tags: tags }) });
        toast(r.ok ? 'Đã lưu ghi chú & nhãn' : (r.err || 'Lỗi lưu'), r.ok ? 'ok' : 'err');
        loadStats(true);
      });
      noteCard.appendChild(nInp); noteCard.appendChild(tInp); noteCard.appendChild(saveN);
      bd.appendChild(noteCard);

      // Realtime Message Injector (if SID available)
      if (v.sid) {
        var injCard = h('div', 'card'); injCard.style.padding = '12px';
        injCard.appendChild(h('div', 'card-title', '📨 Nhắn trực tiếp vào khung chat khách (poll 8s)'));
        var mInp = h('textarea', 'txt'); mInp.placeholder = 'Nhập lời tư vấn trực tiếp gửi tới khung Giải Mệnh AI của khách…'; mInp.style.marginTop = '8px';
        var sendM = h('button', 'btn btn-sm btn-green', '🚀 Gửi tin nhắn'); sendM.type = 'button'; sendM.style.marginTop = '8px';
        sendM.addEventListener('click', async function(){
          if (!mInp.value.trim()) return;
          var r = await api('/api/inject', { method: 'POST', body: JSON.stringify({ sid: v.sid, text: mInp.value.trim() }) });
          toast(r.msg || (r.ok ? 'Đã gửi' : 'Lỗi gửi'), r.ok ? 'ok' : 'err');
          if (r.ok) mInp.value = '';
        });
        injCard.appendChild(mInp); injCard.appendChild(sendM);
        bd.appendChild(injCard);
      }

      // Charts & Chats
      if ((v.chats || []).length) {
        bd.appendChild(h('div', 'card-title', '💬 Lịch sử đối thoại AI (' + v.chats.length + ')'));
        v.chats.slice(-15).reverse().forEach(function(c){
          var det = document.createElement('details'); det.style.margin = '6px 0';
          var sum = document.createElement('summary'); sum.style.cursor = 'pointer'; sum.style.color = '#f7df9d';
          sum.textContent = fmtTime(c.ts) + ' · ' + String(c.q || '').slice(0, 75);
          det.appendChild(sum);
          det.appendChild(h('div', 'chat-bubble chat-q', c.q || ''));
          det.appendChild(h('div', 'chat-bubble chat-a', c.response || ''));
          bd.appendChild(det);
        });
      }

      bd.appendChild(h('div', 'card-title', '🕒 Dòng thời gian (' + (v.timeline || []).length + ' sự kiện)'));
      var tlWrap = h('div', 'tbl-wrap'); tlWrap.style.marginTop = '8px';
      var tbl = h('table'); var tb = h('tbody');
      (v.timeline || []).slice(-30).reverse().forEach(function(ev){
        var tr = h('tr');
        tr.appendChild(h('td', 'tiny', fmtTime(ev.ts)));
        tr.appendChild(h('td', 'tiny', ev.type));
        tr.appendChild(h('td', 'tiny', JSON.stringify(ev.data || {}).slice(0, 120)));
        tb.appendChild(tr);
      });
      tbl.appendChild(tb); tlWrap.appendChild(tbl); bd.appendChild(tlWrap);
    } catch (err) {
      clear(bd); bd.appendChild(h('div', 'empty-box', 'Lỗi tải hồ sơ khách: ' + err.message));
    }
  }

  // ==================== TAB 3: AI OPS, NEO, FEEDBACK, ERROR LOG ====================
  function renderAiKpis(d) {
    var kg = document.getElementById('ai-kpi-grid'); clear(kg);
    var fu = d.freeUsage || {}, lat = d.aiLatency, fb = d.feedback || {};
    var items = [
      { lbl: 'Free AI Calls', val: fmtNum(fu.calls), sub: 'OK: ' + fmtNum(fu.ok) + ' · Lỗi: ' + fmtNum(fu.err) + ' · Hôm nay: ' + fmtNum(fu.today), acc: '#52c98a' },
      { lbl: 'Độ Trễ TB / P95', val: lat ? ((lat.avgMs / 1000).toFixed(1) + 's') : '—', sub: lat ? ('P95: ' + (lat.p95Ms / 1000).toFixed(1) + 's · Max: ' + (lat.maxMs / 1000).toFixed(1) + 's') : 'Chưa có dữ liệu', acc: '#68b4ff' },
      { lbl: 'AI Bail / Fallback', val: lat ? fmtNum(lat.bailCount) : '0', sub: 'Trên ' + fmtNum(lat ? lat.count : 0) + ' lượt đo latency', acc: '#f0b24a' },
      { lbl: 'Hài Lòng Phản Hồi', val: fb.rate != null ? fb.rate + '%' : '—', sub: '👍 ' + fmtNum(fb.good) + ' · 👎 ' + fmtNum(fb.bad), acc: '#bc86e6' }
    ];
    items.forEach(function(k){
      var b = h('div', 'kpi'); b.style.setProperty('--kpi-acc', k.acc);
      b.appendChild(h('div', 'kpi-lbl', k.lbl)); b.appendChild(h('div', 'kpi-val', k.val)); b.appendChild(h('div', 'kpi-sub', k.sub));
      kg.appendChild(b);
    });
  }

  function renderPoolEditor() {
    var list = document.getElementById('pool-list'); clear(list);
    if (!S.poolRows.length) { list.appendChild(h('div', 'tiny', '(Chưa có backend nào trong Free Pool — bấm "+ Thêm backend")')); return; }
    S.poolRows.forEach(function(row, idx){
      var r = h('div', 'form-row'); r.style.marginBottom = '6px';
      var n = h('input', 'inp'); n.placeholder = 'Tên (NVIDIA/Groq)'; n.value = row.name || ''; n.style.width = '120px';
      n.addEventListener('input', function(){ row.name = n.value; });
      var ep = h('input', 'inp'); ep.placeholder = 'Endpoint URL'; ep.value = row.endpoint || ''; ep.style.flex = '1';
      ep.addEventListener('input', function(){ row.endpoint = ep.value; });
      var md = h('input', 'inp'); md.placeholder = 'Model'; md.value = row.model || ''; md.style.width = '150px';
      md.addEventListener('input', function(){ row.model = md.value; });
      var ky = h('input', 'inp'); ky.type = 'password'; ky.placeholder = row.maskedKey ? ('Giữ cũ ' + row.maskedKey) : 'API Key'; ky.value = row.apiKey || ''; ky.style.width = '130px';
      ky.addEventListener('input', function(){ row.apiKey = ky.value; });
      var rm = h('button', 'btn btn-sm btn-red', '✕'); rm.type = 'button';
      rm.addEventListener('click', function(){ S.poolRows.splice(idx, 1); renderPoolEditor(); });
      r.appendChild(n); r.appendChild(ep); r.appendChild(md); r.appendChild(ky); r.appendChild(rm);
      list.appendChild(r);
    });
  }

  async function loadAiConfig() {
    try {
      var r = await api('/api/ai-config');
      var c = (r && r.config) || {};
      document.getElementById('ai-mode').value = c.mode || 'free';
      document.getElementById('ai-model').value = c.model || '';
      document.getElementById('ai-ep').value = c.endpoint || '';
      document.getElementById('ai-cfg-status').textContent = 'Key hiện tại: ' + (c.apiKey || '(chưa đặt)') + ' · Z.ai: ' + (c.zaiKey || '(chưa đặt)');
      S.poolRows = (c.freePool || []).map(function(p){ return { name: p.name || '', endpoint: p.endpoint || '', model: p.model || '', apiKey: '', maskedKey: p.apiKey || '' }; });
      renderPoolEditor();
    } catch (_) {}
  }

  async function loadNeo() {
    var box = document.getElementById('neo-box'); clear(box);
    box.appendChild(h('div', 'tiny', 'Đang tải Neo Accuracy…'));
    try {
      var n = await api('/api/neo-stats'); clear(box);
      if (!n || !n.totalScored) { box.appendChild(h('div', 'empty-box', 'Chưa có lượt chat nào được chấm Neo Accuracy')); return; }
      var st = h('div', 'health-strip');
      st.appendChild(h('span', 'pill ' + (n.avgScore >= 90 ? 'ok' : n.avgScore >= 75 ? 'warn' : 'bad'), 'Neo TB: ' + n.avgScore + '/100'));
      st.appendChild(h('span', 'pill info', fmtNum(n.totalScored) + ' lượt chấm'));
      st.appendChild(h('span', 'pill ' + (n.redFlagCount > 0 ? 'bad' : 'ok'), 'Red Flags: ' + fmtNum(n.redFlagCount)));
      if (n.baseline && n.baseline.avg != null) st.appendChild(h('span', 'pill info', 'Baseline: ' + n.baseline.avg + ' (Δ ' + (n.avgScore - n.baseline.avg) + ')'));
      box.appendChild(st);

      var dist = n.distribution || {};
      renderBars(box, [
        { lbl: 'Xuất sắc (≥90)', val: dist.ge90 || 0 },
        { lbl: 'Khá (70–89)', val: dist['70_89'] || 0 },
        { lbl: 'Cần kiểm (<70)', val: dist.lt70 || 0 }
      ], 'green');

      var cts = Object.entries(n.conflictTypes || {});
      if (cts.length) {
        var row = h('div', 'form-row'); row.style.margin = '10px 0';
        row.appendChild(h('span', 'tiny', 'Loại mâu thuẫn:'));
        cts.forEach(function(kv){ row.appendChild(h('span', 'tag-chip', kv[0] + ': ' + kv[1])); });
        box.appendChild(row);
      }

      if ((n.recentConflicts || []).length) {
        var tw = h('div', 'tbl-wrap'); tw.style.marginTop = '8px';
        var tbl = h('table'); var tb = h('tbody');
        n.recentConflicts.slice(0, 8).forEach(function(c){
          var tr = h('tr');
          tr.appendChild(h('td', 'tiny', fmtAgo(c.ts)));
          tr.appendChild(h('td', null, String(c.score) + 'đ'));
          tr.appendChild(h('td', 'tiny', c.q || '—'));
          tb.appendChild(tr);
        });
        tbl.appendChild(tb); tw.appendChild(tbl); box.appendChild(tw);
      }
    } catch (err) { clear(box); box.appendChild(h('div', 'empty-box', 'Lỗi tải Neo stats')); }
  }

  function renderFeedbackCard(fb, list) {
    var box = document.getElementById('fb-box'); clear(box);
    var sum = document.getElementById('fb-summary');
    fb = fb || { total: 0, good: 0, bad: 0, rate: null };
    sum.textContent = fb.total ? ('👍 ' + fb.good + ' · 👎 ' + fb.bad + ' (' + fb.rate + '% hài lòng)') : 'Chưa có phản hồi';
    if (!list.length) { box.appendChild(h('div', 'empty-box', 'Chưa có phản hồi người dùng (feedback:log trống)')); return; }
    var tw = h('div', 'tbl-wrap');
    var tbl = h('table');
    var th = h('thead'); var hr = h('tr');
    ['Đánh giá', 'Câu hỏi / Nhận xét', 'IP', 'Thời gian'].forEach(function(t){ hr.appendChild(h('th', null, t)); });
    th.appendChild(hr); tbl.appendChild(th);
    var tb = h('tbody');
    list.slice(0, 20).forEach(function(f){
      var tr = h('tr');
      var good = f.rating === 'good' || f.rating === 'up' || f.good === true || f.ok === true;
      tr.appendChild(h('td', null, good ? '👍 Hài lòng' : '👎 Chưa ổn'));
      tr.appendChild(h('td', 'tiny', (f.q ? ('Q: ' + String(f.q).slice(0, 70) + ' ') : '') + (f.comment || f.reason || '')));
      tr.appendChild(h('td', 'mono', f.ip || '—'));
      tr.appendChild(h('td', 'tiny', fmtAgo(f.ts)));
      tb.appendChild(tr);
    });
    tbl.appendChild(tb); tw.appendChild(tbl); box.appendChild(tw);
  }

  async function loadErrorLog() {
    var box = document.getElementById('err-log-box'); clear(box);
    box.appendChild(h('div', 'tiny', 'Đang tải Error Log…'));
    try {
      var r = await api('/api/error-log'); clear(box);
      var errs = (r && r.errors) || [];
      if (!errs.length) { box.appendChild(h('div', 'empty-box', '✓ Không có lỗi tự ghi nào trong KV')); return; }
      var tw = h('div', 'tbl-wrap');
      var tbl = h('table');
      var th = h('thead'); var hr = h('tr');
      ['Thời điểm', 'Loại / Câu hỏi', 'Chi tiết lỗi'].forEach(function(t){ hr.appendChild(h('th', null, t)); });
      th.appendChild(hr); tbl.appendChild(th);
      var tb = h('tbody');
      errs.slice(0, 25).forEach(function(e){
        var tr = h('tr');
        tr.appendChild(h('td', 'tiny', e.ts ? String(e.ts).slice(0, 19).replace('T', ' ') : '—'));
        tr.appendChild(h('td', null, e.type || e.q || 'error'));
        tr.appendChild(h('td', 'tiny', e.err || e.msg || e.detail || JSON.stringify(e).slice(0, 140)));
        tb.appendChild(tr);
      });
      tbl.appendChild(tb); tw.appendChild(tbl); box.appendChild(tw);
    } catch (_) { clear(box); box.appendChild(h('div', 'empty-box', 'Không tải được Error Log')); }
  }

  // ==================== TAB 4: HUYEN QUAN MMO & ECONOMY OPS ====================
  async function loadMmoReports() {
    var fp = document.getElementById('mmo-filter-pills'); clear(fp);
    [{ id: 'open', lbl: 'Chưa xử lý' }, { id: 'all', lbl: 'Tất cả' }].forEach(function(f){
      var b = h('button', 'seg-pill' + (S.mmoFilter === f.id ? ' active' : ''), f.lbl); b.type = 'button';
      b.addEventListener('click', function(){ S.mmoFilter = f.id; loadMmoReports(); });
      fp.appendChild(b);
    });
    var box = document.getElementById('mmo-box'); clear(box);
    box.appendChild(h('div', 'tiny', 'Đang tải báo cáo vi phạm…'));
    try {
      var r = await api('/api/mmo-reports'); clear(box);
      var all = (r && r.reports) || [];
      var openCnt = Number(r && r.open) || all.filter(function(x){ return !x.done; }).length;
      var ob = document.getElementById('bdg-ops'); ob.textContent = fmtNum(openCnt); ob.classList.toggle('danger', openCnt > 0);
      var list = S.mmoFilter === 'open' ? all.filter(function(x){ return !x.done; }) : all;
      if (!list.length) { box.appendChild(h('div', 'empty-box', '✓ Hàng đợi sạch — không có báo cáo vi phạm nào')); return; }
      list.slice(0, 40).forEach(function(it){
        var card = h('div', 'card'); card.style.padding = '12px'; card.style.marginBottom = '8px';
        var top = h('div', 'form-row'); top.style.justifyContent = 'space-between';
        top.appendChild(h('span', 'pill ' + (it.done ? 'ok' : 'bad'), it.done ? '✓ Đã xử lý' : '⚠ Chờ duyệt · #' + (it.id || '?')));
        top.appendChild(h('span', 'tiny', fmtTime(it.ts)));
        card.appendChild(top);
        var det = h('div', null, 'Bị báo cáo: ' + (it.target || '?') + ' · Lý do: ' + (it.reason || '?') + (it.by ? (' · Người báo: ' + it.by) : ''));
        det.style.marginTop = '6px'; card.appendChild(det);
        if (it.msg) card.appendChild(h('div', 'chat-bubble chat-a', it.msg));
        if (!it.done) {
          var act = h('div', 'form-row'); act.style.marginTop = '8px';
          var note = h('input', 'inp'); note.placeholder = 'Ghi chú xử lý (tùy chọn)…'; note.style.flex = '1';
          var btn = h('button', 'btn btn-sm btn-green', '✓ Đánh dấu đã xử lý'); btn.type = 'button';
          btn.addEventListener('click', async function(){
            var res = await api('/api/mmo-reports', { method: 'POST', body: JSON.stringify({ id: it.id, note: note.value.trim() }) });
            toast(res.ok ? 'Đã xử lý báo cáo #' + it.id : (res.err || 'Lỗi'), res.ok ? 'ok' : 'err');
            loadMmoReports();
          });
          act.appendChild(note); act.appendChild(btn); card.appendChild(act);
        } else if (it.note) {
          card.appendChild(h('div', 'tiny', 'Ghi chú xử lý: ' + it.note));
        }
        box.appendChild(card);
      });
    } catch (_) { clear(box); box.appendChild(h('div', 'empty-box', 'Không tải được hàng đợi MMO')); }
  }

  async function loadEcon() {
    var box = document.getElementById('econ-box'); clear(box);
    box.appendChild(h('div', 'tiny', 'Đang tải Kinh Tế Huyền Quán…'));
    try {
      var r = await api('/api/econ'); clear(box);
      if (!r || !r.ok) {
        box.appendChild(h('div', 'empty-box', 'Kinh tế DO chưa gắn hoặc tạm ngoại tuyến (' + ((r && r.err) || 'offline') + ')'));
        return;
      }
      var st = r.stats || {};
      var strip = h('div', 'health-strip');
      Object.entries(st).slice(0, 8).forEach(function(kv){
        if (typeof kv[1] === 'number' || typeof kv[1] === 'string') {
          strip.appendChild(h('span', 'pill info', kv[0] + ': ' + (typeof kv[1] === 'number' ? fmtNum(kv[1]) : kv[1])));
        }
      });
      box.appendChild(strip);

      var q = r.queue || [];
      box.appendChild(h('div', 'card-title', '📋 Hàng đợi duyệt lời luận thầy mệnh lý (' + q.length + ')'));
      if (!q.length) { box.appendChild(h('div', 'empty-box', '✓ Không có bài luận chờ duyệt')); return; }
      q.slice(0, 20).forEach(function(item){
        var c = h('div', 'card'); c.style.padding = '11px'; c.style.marginTop = '8px';
        c.appendChild(h('div', 'mono', 'ID: ' + (item.id || '?') + ' · Thầy: ' + (item.master || item.author || '?')));
        if (item.text || item.summary) c.appendChild(h('div', 'chat-bubble chat-a', item.text || item.summary));
        var row = h('div', 'form-row'); row.style.marginTop = '6px';
        var okB = h('button', 'btn btn-sm btn-green', '✓ Duyệt hợp lệ'); okB.type = 'button';
        okB.addEventListener('click', async function(){
          var res = await api('/api/econ', { method: 'POST', body: JSON.stringify({ id: item.id, fraud: false }) });
          toast(res.ok ? 'Đã duyệt hợp lệ' : (res.err || 'Lỗi'), res.ok ? 'ok' : 'err'); loadEcon();
        });
        var frB = h('button', 'btn btn-sm btn-red', '⚠ Đánh dấu gian lận'); frB.type = 'button';
        frB.addEventListener('click', async function(){
          var res = await api('/api/econ', { method: 'POST', body: JSON.stringify({ id: item.id, fraud: true }) });
          toast(res.ok ? 'Đã đánh dấu gian lận' : (res.err || 'Lỗi'), res.ok ? 'ok' : 'err'); loadEcon();
        });
        row.appendChild(okB); row.appendChild(frB); c.appendChild(row);
        box.appendChild(c);
      });
    } catch (_) { clear(box); box.appendChild(h('div', 'empty-box', 'Kinh tế DO không khả dụng trong môi trường này')); }
  }

  // ==================== TAB 5: SYSTEM, BLOCKED IPS, AUDIT ====================
  function syncSystemButtons(d) {
    var bAi = document.getElementById('btn-toggle-ai');
    bAi.textContent = d.aiEnabled ? '● Đang BẬT — Nhấn để TẮT' : '○ Đang TẮT — Nhấn để BẬT';
    bAi.className = 'btn ' + (d.aiEnabled ? 'btn-green' : 'btn-red');

    var fe = d.freeUsage ? d.freeUsage.enabled : true;
    var bFr = document.getElementById('btn-toggle-free');
    bFr.textContent = fe ? '● Free Pool MỞ — Nhấn để TẮT' : '○ Free Pool TẮT — Nhấn để MỞ';
    bFr.className = 'btn ' + (fe ? 'btn-green' : 'btn-red');
  }

  async function loadBlocked() {
    var box = document.getElementById('blocked-list'); clear(box);
    try {
      var r = await api('/api/block', { method: 'POST', body: JSON.stringify({ list: true }) });
      var ips = (r && r.blocked) || [];
      if (!ips.length) { box.appendChild(h('div', 'tiny', '✓ Chưa có IP nào bị chặn')); return; }
      ips.forEach(function(ip){
        var row = h('div', 'form-row'); row.style.justifyContent = 'space-between'; row.style.padding = '5px 0';
        row.appendChild(h('span', 'mono', ip));
        var ub = h('button', 'btn btn-sm', 'Bỏ chặn'); ub.type = 'button';
        ub.addEventListener('click', async function(){
          var res = await api('/api/block', { method: 'POST', body: JSON.stringify({ ip: ip, block: false }) });
          toast(res.msg || 'Đã bỏ chặn', res.ok ? 'ok' : 'err'); loadBlocked();
        });
        row.appendChild(ub); box.appendChild(row);
      });
    } catch (_) {}
  }

  async function loadAudit() {
    var box = document.getElementById('audit-box'); clear(box);
    try {
      var r = await api('/api/audit');
      var rows = (r && r.audit) || [];
      if (!rows.length) { box.appendChild(h('div', 'empty-box', '(Chưa có nhật ký hành động quản trị)')); return; }
      var tw = h('div', 'tbl-wrap');
      var tbl = h('table');
      var th = h('thead'); var hr = h('tr');
      ['Thời gian', 'Hành động', 'IP', 'Chi tiết'].forEach(function(t){ hr.appendChild(h('th', null, t)); });
      th.appendChild(hr); tbl.appendChild(th);
      var tb = h('tbody');
      rows.slice(0, 50).forEach(function(a){
        var tr = h('tr');
        tr.appendChild(h('td', 'tiny', fmtTime(a.ts)));
        tr.appendChild(h('td', null, a.action || '—'));
        tr.appendChild(h('td', 'mono', a.ip || '?'));
        tr.appendChild(h('td', 'tiny', a.detail ? JSON.stringify(a.detail) : '—'));
        tb.appendChild(tr);
      });
      tbl.appendChild(tb); tw.appendChild(tbl); box.appendChild(tw);
    } catch (_) { box.appendChild(h('div', 'empty-box', 'Không tải được Audit Log')); }
  }

  // ==================== COMMAND PALETTE (Ctrl+K) ====================
  var COMMANDS = [
    { lbl: '📊 Chuyển tới Tổng Quan & Tăng Trưởng', run: function(){ switchTab('overview'); } },
    { lbl: '👥 Chuyển tới Khách Hàng & Live Stream 3s', run: function(){ switchTab('visitors'); } },
    { lbl: '✨ Chuyển tới AI · Neo Accuracy · Phản Hồi & Lỗi', run: function(){ switchTab('ai'); } },
    { lbl: '🏛 Chuyển tới Huyền Quán MMO & Kinh Tế', run: function(){ switchTab('ops'); } },
    { lbl: '⚙️ Chuyển tới Hệ Thống · Bảo Mật & Audit', run: function(){ switchTab('system'); } },
    { lbl: '↻ Làm mới toàn bộ số liệu ngay (bỏ cache)', run: function(){ loadStats(true); toast('Đã làm mới toàn bộ số liệu', 'ok'); } },
    { lbl: '🧪 Kiểm tra kết nối Free AI Model', run: function(){ switchTab('ai'); document.getElementById('btn-test-free').click(); } },
    { lbl: '⬇ Xuất toàn bộ sự kiện ra CSV', run: function(){ location.href = BASE + '/api/export' + (TOK ? ('?token=' + encodeURIComponent(TOK)) : ''); } }
  ];
  function renderCmdList(q) {
    var list = document.getElementById('cmd-list'); clear(list);
    var ql = (q || '').toLowerCase().trim();
    var hits = COMMANDS.filter(function(c){ return !ql || c.lbl.toLowerCase().indexOf(ql) >= 0; });
    hits.forEach(function(c, i){
      var b = h('button', 'cmd-item' + (i === 0 ? ' sel' : ''), c.lbl); b.type = 'button';
      b.addEventListener('click', function(){ closeModal('cmd-modal'); c.run(); });
      list.appendChild(b);
    });
  }
  function openCmd() {
    var inp = document.getElementById('cmd-inp'); inp.value = '';
    renderCmdList(''); openModal('cmd-modal'); setTimeout(function(){ inp.focus(); }, 20);
  }
  document.getElementById('btn-cmd').addEventListener('click', openCmd);
  document.getElementById('cmd-inp').addEventListener('input', function(e){ renderCmdList(e.target.value); });
  document.getElementById('cmd-inp').addEventListener('keydown', function(e){
    if (e.key === 'Enter') { var first = document.querySelector('#cmd-list .cmd-item'); if (first) first.click(); }
  });
  document.addEventListener('keydown', function(e){
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); }
    if (e.key === 'Escape') closeAllModals();
  });

  // ==================== EVENT HANDLERS ====================
  document.getElementById('ev-search').addEventListener('input', function(e){ S.evQuery = e.target.value; renderEventStream(); });
  document.getElementById('vf-search').addEventListener('input', function(e){ S.vfQuery = e.target.value; if (S.stats) renderVisitorFinder(S.stats); });
  document.getElementById('btn-refresh').addEventListener('click', function(){ loadStats(true); loadRecent(); toast('Đã đồng bộ số liệu mới nhất', 'ok'); });
  document.getElementById('btn-sound').addEventListener('click', function(e){ S.sound = !S.sound; e.target.textContent = S.sound ? '🔊 Âm báo: BẬT' : '🔇 Âm báo'; });
  document.getElementById('btn-pause').addEventListener('click', function(e){
    S.paused = !S.paused;
    e.target.textContent = S.paused ? 'Tiếp tục' : 'Tạm dừng';
    document.getElementById('live-dot').classList.toggle('paused', S.paused);
    document.getElementById('live-lbl').textContent = S.paused ? 'ĐÃ TẠM DỪNG' : 'LIVE · 3s';
  });

  document.getElementById('btn-add-pool').addEventListener('click', function(){
    S.poolRows.push({ name: '', endpoint: '', model: '', apiKey: '' }); renderPoolEditor();
  });
  document.getElementById('btn-save-pool').addEventListener('click', async function(){
    var r = await api('/api/free-pool', { method: 'POST', body: JSON.stringify({ pool: S.poolRows }) });
    toast(r.ok ? 'Đã lưu Free Pool (' + (r.pool || []).length + ' backend)' : (r.err || 'Lỗi lưu'), r.ok ? 'ok' : 'err');
    loadAiConfig();
  });
  document.getElementById('btn-save-ai').addEventListener('click', async function(){
    var body = {
      mode: document.getElementById('ai-mode').value,
      model: document.getElementById('ai-model').value.trim(),
      endpoint: document.getElementById('ai-ep').value.trim(),
      apiKey: document.getElementById('ai-key').value.trim(),
      zaiKey: document.getElementById('ai-zkey').value.trim()
    };
    var r = await api('/api/ai-config', { method: 'POST', body: JSON.stringify(body) });
    toast(r.ok ? 'Đã lưu cấu hình AI' : (r.err || 'Lỗi lưu'), r.ok ? 'ok' : 'err');
    document.getElementById('ai-key').value = ''; document.getElementById('ai-zkey').value = '';
    loadAiConfig(); loadStats(true);
  });
  document.getElementById('btn-test-free').addEventListener('click', async function(){
    var el = document.getElementById('free-test-res'); el.textContent = 'Đang kiểm tra…';
    var r = await api('/api/free-test', { method: 'POST', body: '{}' });
    el.textContent = r.ok ? ('✓ OK ' + r.durationMs + 'ms · ' + (r.preview || '')) : ('✗ ' + (r.err || 'HTTP ' + r.status));
    toast(r.ok ? 'Free Model hoạt động (' + r.durationMs + 'ms)' : (r.err || 'Test thất bại'), r.ok ? 'ok' : 'err');
  });
  document.getElementById('btn-reload-neo').addEventListener('click', loadNeo);
  document.getElementById('btn-reload-err').addEventListener('click', loadErrorLog);
  document.getElementById('btn-reload-mmo').addEventListener('click', loadMmoReports);
  document.getElementById('btn-reload-econ').addEventListener('click', loadEcon);
  document.getElementById('btn-reload-audit').addEventListener('click', loadAudit);

  document.getElementById('btn-toggle-ai').addEventListener('click', async function(){
    if (!S.stats) return;
    var next = !S.stats.aiEnabled;
    var r = await api('/api/ai', { method: 'POST', body: JSON.stringify({ enabled: next }) });
    toast(next ? 'Đã BẬT AI toàn cục' : 'Đã TẮT AI toàn cục', r.ok ? 'ok' : 'err');
    loadStats(true);
  });
  document.getElementById('btn-toggle-free').addEventListener('click', async function(){
    if (!S.stats) return;
    var next = !(S.stats.freeUsage && S.stats.freeUsage.enabled);
    var r = await api('/api/ai-free', { method: 'POST', body: JSON.stringify({ enabled: next }) });
    toast(next ? 'Đã MỞ Free AI Pool' : 'Đã TẮT Free AI Pool', r.ok ? 'ok' : 'err');
    loadStats(true);
  });
  document.getElementById('btn-change-token').addEventListener('click', async function(){
    var inp = document.getElementById('new-token');
    var v = inp.value.trim();
    if (v.length < 8) { toast('Token cần tối thiểu 8 ký tự', 'err'); return; }
    var r = await api('/api/token', { method: 'POST', body: JSON.stringify({ new: v }) });
    toast(r.msg || (r.ok ? 'Đã đổi token' : r.err), r.ok ? 'ok' : 'err');
    if (r.ok) inp.value = '';
  });
  document.getElementById('btn-clear-all').addEventListener('click', function(){
    askConfirm('Xóa TOÀN BỘ dữ liệu thống kê?', 'Tất cả events, counters, dayagg, ghi chú khách sẽ bị xóa vĩnh viễn.', async function(){
      var r = await api('/api/clear', { method: 'POST', body: '{}' });
      toast(r.msg || 'Đã dọn sạch KV', r.ok ? 'ok' : 'err');
      loadStats(true); loadRecent();
    });
  });
  document.getElementById('btn-block-ip').addEventListener('click', async function(){
    var inp = document.getElementById('block-ip-inp');
    var ip = inp.value.trim(); if (!ip) return;
    var r = await api('/api/block', { method: 'POST', body: JSON.stringify({ ip: ip, block: true }) });
    toast(r.msg || 'Đã chặn', r.ok ? 'ok' : 'err');
    if (r.ok) { inp.value = ''; loadBlocked(); }
  });
  document.getElementById('btn-save-tg').addEventListener('click', async function(){
    var r = await api('/api/notify', { method: 'POST', body: JSON.stringify({ tg_token: document.getElementById('tg-token').value.trim(), tg_chat: document.getElementById('tg-chat').value.trim() }) });
    toast(r.ok ? 'Đã lưu Telegram Alert' : 'Lỗi cấu hình Telegram', r.ok ? 'ok' : 'err');
  });
  document.getElementById('btn-off-tg').addEventListener('click', async function(){
    var r = await api('/api/notify', { method: 'POST', body: JSON.stringify({ disable: true }) });
    toast(r.ok ? 'Đã tắt Telegram Alert' : 'Lỗi', r.ok ? 'ok' : 'err');
  });

  // ==================== DATA LOADING & REALTIME POLLING ====================
  async function loadStats(nocache) {
    try {
      var d = await api('/api/stats' + (nocache ? '?nocache=1' : ''));
      if (!d || d.error) return;
      S.stats = d;
      if (!S.recent.length && Array.isArray(d.events)) S.recent = d.events;
      renderOverview(d);
      renderAiKpis(d);
      renderVisitorFinder(d);
      renderEventStream();
      document.getElementById('tb-updated').textContent = 'Cập nhật ' + new Date().toLocaleTimeString('vi-VN');
    } catch (_) {}
  }

  async function loadRecent() {
    if (S.paused) return;
    try {
      var r = await api('/api/events/recent?limit=100');
      if (r && r.ok && Array.isArray(r.events)) {
        var topTs = r.events[0] ? r.events[0].ts : 0;
        if (S.lastTopTs && topTs > S.lastTopTs) beep();
        S.lastTopTs = topTs;
        S.recent = r.events;
        renderEventStream();
      }
    } catch (_) {}
  }

  // URL hygiene: strip ?token= sau khi cookie HttpOnly đã được set
  if (location.search && location.search.indexOf('token=') >= 0) {
    var u = new URL(location.href); u.searchParams.delete('token');
    history.replaceState(null, '', u.pathname + (u.search || '') + (u.hash || ''));
  }

  // Hash deep-link
  var initHash = location.hash.replace('#', '');
  if (initHash && TAB_TITLES[initHash]) switchTab(initHash);

  // Initial load + lightweight 3s realtime polling
  loadStats(false);
  loadRecent();
  setInterval(loadRecent, 3000);
  setInterval(function(){ if (!S.paused) loadStats(false); }, 30000);
})();
</script>
</body>
</html>`.replace(/__AP__/g, safeAp);

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    },
  });
}
