# Hợp đồng tích hợp Chân Nghề — 18/11/2026

Phạm vi được duyệt: Q01–Q08 chơi được + đồ họa tương ứng. Local narrative, không xu/vật phẩm giao dịch. Worktree riêng, không sửa original. Phiên chính giữ mọi file ngoài `src/game/career/` và tích hợp controller. Mỗi agent chỉ ghi file được giao. Không rAF riêng, không server/AI/money.

## Quyền sở hữu

- Core builder: `src/game/career/content.js`, `core.js` và `docs/designs/CAREER-QUEST-EXECUTION.md`.
- Store/profile builder: `src/game/career/store.js`, `profile.js`.
- UI builder: `src/game/career/ui.js`, `career.css`.
- Scene builder: `src/game/career/scene.js`, `props.js`.
- Main: `src/game/career/controller.js`, `locations.js`, mọi hook main/render/rooms/world/obstacles; tài liệu nghiệm thu.
- Art builder: `scripts/blender/career-quests/`, `assets-career-quests/`, `public/models/cq_*.glb`.
- Test writer: `scripts/test-career-*.mjs` (chỉ tests).

## Content/core contract

Exports `CONTENT_VERSION=1`, `QUESTS` array, `questById(id)`, `routeSteps(questId,routeId)` from content.js. Quest {id:'q01'..'q08',title,summary,npc,place,family:'kitchen'|'joinery'|'delivery'|'scribe'|'stage'|'ledger',budget,kit,unlocks:[methodId],routes:[{id:'a'|'b'|'c',title,description,method,steps:[...]}]}.

Step {id,title,hint,evidence,object:'supplies'|'pot'|'tray'|'vent'|'chair'|'cargo'|'document'|'light'|'receipt'|'customer'|'bench', kind:'select'|'sequence'|'place'|'inspect'|'deliver',cost, options:[{id,label,detail}],solution:[optionId,...], success, effect}. Mọi step có options (kể cả inspect có >=1), `solution` theo thứ tự; select/place/deliver thường1, sequence>=2. Evidence hiển thị rõ để suy ra; không giấu đáp án. effect là tag ngắn cho scene. Main/UI gọi lựa chọn option, core quyết định khi sequence đủ.

Core exports:
- `newCareerState()` → {v:1,revision:0,completed:{},methods:[],artifacts:[],active:null,last:null}.
- `validateCareerState(raw)` → {ok:true,state} hoặc {ok:false,err:'corrupt'|'future_version'|'content_version'}; strict bounds+allowlist no raw birth fields.
- `startQuest(state, questId, routeId)` → result; không mutate input. Run {id,questId,routeId,contentVersion:1,stepIndex:0,beats:0, mistakes:0, selection:[],history:[],assisted:false}; không dùng Date.now trong reducer, run id do revision tạo deterministic được.
- `chooseAction(state, optionId)` → result; selection tuần tự, commit step khi đủ đúng; wrong trả hint có nghĩa, không softlock; chi phí chỉ bước đã chốt; không random/real clock. Sai có thể sửa trước commit, một retry reserve; support khi hết budgets.
- `assistQuest(state)` → hỗ trợ khâu hiện tại, advance có assisted marker, không fake mastered.
- `cancelQuest(state)` → active null; giữ complete/method/artifact.
- `currentStep(state)` → step|null.
- Result thống nhất {ok,state,message?,event?:{type:'start'|'select'|'wrong'|'step'|'complete'|'assist'|'cancel',object?,effect?,questId?,stepId?}}; invalid returns {ok:false,state:input,err,message}; no throwing ordinary invalid.
- Complete writes one record per qid, dedup methods/artifacts, clears active, last {questId,routeId,assisted,beats}. Replay allowed no duplicate unlocks. History bounded per run.

## Store/profile contract

`createCareerStore({storage,profileId,onChange=()=>{}})` → {load(), read(), commit(next), exportText(), retry(), dispose(), get status(), get key()}. status {blocked,reason,failed}. load/read returns validated state (or new state if truly absent), blocked errors never overwrite source. commit boolean, serialize/validate then single setItem; only set in-memory after success; stale revision guard against disk (read rev equals own current rev), never return success on exceptions. Export retains malformed source when blocked. retry reruns load/returns boolean. Partition key `huyenquan:career-local:v1:${encodeURIComponent(profileId)}`; profileId max bounded sanitized ID no raw birth. Separate external partition, never state/cloud/econ.

`careerProfile(state)` → {profileId,suggestedMethods:[],reason,hourStatus:'known'|'unknown'|'unprovided'}. Use `chartSource/chartOf` existing helper or safe engine imports. No writes/network, never return/save full R/birth. ProfileId from existing stable profile ID or player PID, not date/hash of birth. Missing time no fabricated certainty. Mapper method IDs align core list e.g dinh-muc,thu-mau,dong-nghe,hieu-nguoi-dung,so-tay,day-chuyen,du-phong,doi-chieu.

## UI contract

`createCareerUI({root,onChooseQuest,onChooseRoute,onOption,onGo,onClose,onAssist,onCancel,onRetry,onExport,onReplay})` → {showBoard({state,profile,quests}), showRun({state,quest,step,near,selectedObject,message}), showResult({state,quest}), showRecovery({status}), updateHud({state,quest,step,visible}), close(), destroy(), get isOpen()}.

Quest click calls onChooseQuest(id), route click onChooseRoute(id). onOption(optionId). onGo() main navigates. UI imports career.css, no main/persistence/currency. Panel names Vietnamese, semantic buttons min44, Escape close via supplied handler, no innerHTML unescaped input. Board desktop and narrow; run panel compact bottom/right leaving 3D visible. Include evidence, selected object status, options/actions; when !near disables gameplay options and shows Dẫn đường; no autoplay. Options get data-career-option; elements used QA named roles. HUD button opens via onChooseQuest(active quest) or main go. Result own progression only.

## Scene contract

`createCareerScene({scene,quality,groundY,registerPickables,unregisterPickables})` → {mount(location,family), sync(state,quest,step), selectObject(id), effect(event), update(dt,t), unmount(), dispose(), get group(), get targets(), get ready()}.

Location {id,x,y,z,ry,roomKey?,standing:{x,z},label}; position world meters. Only ONE active workbench cluster + optional tiny persistent artifacts mounted near player. Controller determines location. targets = [{id,object,position:{x,y,z},label}], mutable mesh.userData.careerObject=id. Pick bridge returns {careerObject,point}; controller selects target, UI displays its step options. Workbench must have actual differentiated 3D objects (kitchen pots/trays/vent; joinery split chair; cargo3; documents; stage light sockets+stools; ledger receipts/stamp). Add GLB display from asset kit when ready with generation guard; own procedural interaction props always play-capable as deliberate art not cubes. Sources cq filenames from manifest; shared cached meshes not disposed. All own geometry/material/textures tracked; lights limited; no leaks. Scene visual state derives completed steps and last outcome. Moving lid/steam/ladle/chair assembly/cart/load/pages/lights/stamp animated via update, no timeout/rAF. Scene register call owner string ('career-scene'), root; unregister owner on unmount. No collision registration by builder; expose targets/location+footprint plan to main. No player rig mutation by scene; main handles.

## Main bridge

Own controller coordinates board/core/store/UI/scene; owns only accepted save effects. Dispatch spot career before generic shops, adds registry owned spots. New renderer API pickable owner registration + focusWorkbench/restoreWorkbench + player action pose. Input lock only when at selected physical workbench; UI can close without losing checkpoint. Every animation after successful commit. main.pause calls controller.pause (restores focus, unsubscribes hooks), resume reuses persistent store; no duplicate scene.

No root edits until safe merge, no commits/deploy. Every claim of verified behavior needs real run evidence.
