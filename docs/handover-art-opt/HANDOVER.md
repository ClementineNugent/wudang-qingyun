# 《武当青云 (wudang-qingyun)》Gemini 引导 3D 美术优化交接文档（本地机器续接版）

> **注意：** `docs/handover-art-opt/` 目录仅用于在 `feat/art-opt-gemini` 分支中跨机器交接目标图、基线图与本地脚本，**不会打入 `dist/` 生产构建包**。最终全部 4 个场景完成准备合入 `main` 前，请执行 `git rm -rf docs/handover-art-opt` 清理临时参考图与脚本（保留最终代码与 `public/` 资产）。

---

## 1. 本地机器 30 秒极速启动

```bash
git fetch origin
git checkout feat/art-opt-gemini
npm install
npm run typecheck && npm run test && npm run build

# 使用本地独立 GPU 补拍 Scene 1 R58 双视角（默认硬件 WebGL2，约 10-15 秒完成）
node docs/handover-art-opt/scripts/capture_shots.mjs \
  --out ./tmp/r58 \
  --shots '[{"name":"act1_r58_a","p":0.01,"waitMs":2500},{"name":"act1_r58_b","p":0.16,"waitMs":2000}]'
```

> 若在无独立 GPU 的纯 CPU 服务器上运行，在上面命令加上 `--software` 即可退回 SwiftShader + 桌面配置捕获模式。

---

## 2. 任务目标与硬性约束

- **目标仓库与分支：** `baijl9924/wudang-qingyun` → `feat/art-opt-gemini`（基于 `origin/main` `9bb035c`，严禁直接修改或覆盖 `main`）。
- **覆盖范围：** **仅优化场景 1–4（Act 1–4）**。
  - **严格禁止触碰序幕** `src/packages/prologue/`（当前 `git diff origin/main -- src/packages/prologue/` 为 0 行）。
- **单场景闭环流程：**
  1. 截取当前场景 **≥ 2 个高画质区分视角**；
  2. 以 `docs/handover-art-opt/targets/` 下对应的 Gemini 重绘目标图（「原作」）为美术标杆，优化实时 3D WebGL2 场景（Blender 建模 + `gltfpack -cc -km -kn` 压缩、PBR 贴图、GLSL 着色器、光照、水面、后处理、VFX 抠图景片）；
  3. 跑通 `npm run typecheck && npm run test && npm run build` 并重拍 ≥ 2 个全画质视角；
  4. 交由**全新独立的严格盲审 reviewer**（5 维 × 20 分 = 100 分，零引导）；
  5. 达标后独立 commit 该场景并进入下一场景（原定门槛为双图均达 90–95 分，具体可按用户最新要求执行）。
- **最终交付：** 全部场景完成后运行 `npm run check`（typecheck + eslint + prettier + depcruise + vitest + vite build）与 `npm run test:e2e`，推送 `feat/art-opt-gemini`，并输出优化前 / 原作 / 最终实机的对比报告。

---

## 3. 当前进度总览

| 场景 | 内容 | 截图点 (`p`) | 目标参考图（均在本仓库内） | 当前状态 | 最高独立盲审分 |
|---|---|---|---|---|---|
| 序幕 | 银杏太极序幕 | — | — | **严格排除（0 改动）** | — |
| **Scene 1** | 太子坡九曲黄河墙 & 回廊 | `0.01` / `0.16` | `targets/act1_target_a.jpg`、`targets/act1_target_b_v2.jpg` | **R58 代码/单测/构建已完成，Shot A 已拍；接手后立即补拍 R58 双图并盲审** | R57：**82 / 86**（均 84.0） |
| **Scene 2** | 紫霄皇家崇台 & 紫霄大殿 | `0.405` / `0.455` | `targets/act2_target_a.jpg`、`targets/act2_target_b.jpg` | 目标图已就绪，待开工 | 未开始 |
| **Scene 3** | 南岩绝壁龙头香 & 三天门 | `0.66` / `0.745` | `targets/act3_target_a.jpg`、`targets/act3_target_b.jpg` | 目标图已就绪，待开工 | 未开始 |
| **Scene 4** | 天柱金顶破晓 & 永乐金殿 / 玄武 | `0.855` / `0.935` | **待生成**（`baseline/act4_a.png` 已有；用 `wheelSteps` 补拍 `act4_b` 后用 Gemini 生成两张目标图） | 未开始 | 未开始 |

---

## 4. 场景 1 现状与已落地复用资产

### 4.1 已落地的通用高工艺资产（Scene 2–4 可直接复用）
- **Blender 3.4.1 新建 + `gltfpack -cc -km -kn` 压缩模型：**
  - `public/models/zixiao_gatehouse_crown.glb`（97 KB）：紫霄山门反宇歇山顶、60 道 3D 筒瓦、瓦当、44 根贴合曲面檐椽、垂脊走兽、龙形鸱吻、23 组 3 层多色斗拱、和玺彩画额枋（源码见 `docs/handover-art-opt/scripts/build_zixiao_gatehouse_crown.py`）
  - `public/models/taizipo_upper_hall.glb`（108 KB）：Shot A 右上角重檐歇山殿顶（源码见 `docs/handover-art-opt/scripts/build_taizipo_upper_hall.py`）
- **通用 PBR / 天空 / VFX 景片贴图：**
  - `public/pbr/baked/ming_plaster_{diff,nor,rough}.webp`（明代历史红墙灰泥）
  - `public/pbr/baked/bluestone_{diff,nor,rough}.webp`（武当青石条石）
  - `public/pbr/baked/glazed_{peacock_diff,emerald_diff,tile_nor,tile_rough}.webp`（明代孔雀蓝/翠绿琉璃瓦）
  - `public/pbr/baked/ming_balustrade_{diff,nor}.webp`（须弥座雕花石栏板 — **Scene 2 / 4 直接复用**）
  - `public/pbr/baked/ming_hexi_caihua.webp`（明代和玺彩画 — **Scene 2 / 3 直接复用**）
  - `public/real_v7/skies/wudang_morning_sky.webp`（2K 晨云天空）、`taiji_mist_portal.webp`（太极云涡）
  - `public/real_v7/zixiao_diorama/wudang_karst_peaks.webp`（1600×900 RGBA 远山，12 遍 interior RGB dilation 无白边）
  - `public/real_v7/zixiao_diorama/wudang_canyon_cliff.webp`（1600×900 RGBA 晨光喀斯特崖壁 — **Scene 3 直接复用**）

### 4.2 R58 刚刚完成的 7 项核心升级
1. `materials.ts` 收紧 `dirLight.shadow.camera` 至 `±26m`、`shadow.radius = 1.1`、`sTexel = 0.72`（红墙斜影已验证清晰锐利，见 `renders/act1_r58_a.png`）。
2. 为 `glazedTileMat` / `emeraldTileMat` / `crownTileMat` / `bgTileMat` 注入解析式晨空菲涅尔瓷釉高光与瓦沟加深（解决 Act 1 `environmentIntensity=0.22` 导致瓦面发哑，且 `postfx.ts` 有 `safeHdr` 钳制防 firefly）。
3. 收窄远山左侧孤峰 42% 为细峭岩峰并强化内部岩层微对比；Shot A 自动柔化高位尖峰，保留左右连绵远山。
4. 平衡回廊顶面暖灰反弹，柔化 `colBounce` 点光消除灯笼上方橙斑。
5. 恢复 Shot B 左侧石板斜射晨光条带（目标 `walk_l L=69`）。
6. 前景格扇窗改为做旧暗青铜（`0x6c542e`），暗玻璃亮度压回目标 `L≈68`。
7. 一柱十二梁升级暗铜木包浆高光、水面叠加 2D 扭曲微涟漪、增强 Shot A 体积晨光束与 Shot B 太极云涡珠光深度。

### 4.3 Scene 1 目标像素实测标定表（防止盲调震荡）

| 区域 | Target A 目标 | Target B v2 目标 | 调色要点 |
|---|---|---|---|
| `whole` | `L=115.7` | `L=106.4` | 全局曝光基准 |
| `sky_l / sky_r` | `L=232.7 / 190.5` | `L=217.7 / 193.4` | 左暖白晨云 / 右淡晴空蓝 |
| `wall_sun` | `RGB(192,112,76) L=131.6` (`G/R=0.58, B/R=0.40`) | `RGB(186,98,65) L=120.3` (`G/R=0.53, B/R=0.35`) | 晒旧粉感朱砂土红，忌高饱和番茄橙 |
| `wall_shd` | `L=59.0` | `L=53.4` | 影中暖灰回弹 |
| `plinth_r` | `L=46.4` | `L=38.5` | 影中青灰条石勒脚 + 底部 26cm 湿水线 |
| `col_ceil` | `L=57.4` | `L=80.1` | 深胡桃木梁椽 + 局部柔和灯晕 |
| `win_glass` | — | `RGB(80,67,52) L=68.9` | 暗青铜反光玻璃（忌 <25 死黑或 >110 乳白） |
| `gate_roof` | `L=97.0` (`B/R=1.23`) | `L=86.0` (`B/R=1.49`) | 偏蓝瓷釉，忌发青发哑 |
| `water_mid` | `L=150.7` | `L=89.4` | 全池中心需有水平风纹，忌死平镜面或 1D 扫描线 |
| `walk_l` | `L=75.0` | `L=69.2` | A 强金光条纹 / B 偏冷石板带轻光斑 |

---

## 5. Scene 2 / 3 / 4 直接开工清单

### Scene 2：紫霄皇家崇台 & 紫霄大殿（`p=0.405`, `p=0.455`）
- **参考图：** `docs/handover-art-opt/targets/act2_target_a.jpg`、`act2_target_b.jpg`
- **主改文件：** `scripts/blender_build_zixiao_hall.py`、`src/packages/sanctuary/lib/act2-zixiao/{zixiao-diorama,zixiao-craft}.ts`、`src/app/main.ts`
- **改造重点：**
  1. 用 Blender 重建 `public/models/zixiao_main_hall.glb`（再跑 `gltfpack -cc -km -kn`）：接入 `glazed_peacock_*`、`ming_plaster_*`、`ming_hexi_caihua.webp`，补 3D 筒瓦瓦当、贴合曲面檐椽、走兽鸱吻、3 层多色斗拱与浅灰台明；**严格保留 `|X| < 1.25` 穿行净空、`<= 30k` 三角面、9 个合并网格和 `Hall_*` 命名**。
  2. 将暗紫灰石台/栏板与刺眼铜条台阶升级为 `ming_balustrade_{diff,nor}.webp` 浅暖汉白玉/风化青石（`0xcfc8bc`）、莲花望柱、自然石阶与高浮雕受光云龙丹陛。
  3. 补强展旗峰无白边远山与左右苍松夹景、紫霄宝鼎青铜包浆与逆光袅袅香烟、`act2_target_b` 左上斜射晨光束、庭院暖宫灯与碧绿水面倒影。

### Scene 3：南岩绝壁龙头香 & 三天门（`p=0.66`, `p=0.745`）
- **参考图：** `docs/handover-art-opt/targets/act3_target_a.jpg`、`act3_target_b.jpg`
- **主改文件：** `src/packages/sanctuary/lib/acts34/{act3-nanyan,three-heaven-gates,shared-craft}.ts`、`src/app/main.ts`
- **改造重点：**
  1. 替换黑炭方块与橙色台阶条，升级一天门/二天门/三天门与龙头香神龛为青苔切石城砖、3D 斜面拱券石与锁石、孔雀蓝 3D 筒瓦飞檐、风化红墙、袅袅香烟，并复用 `wudang_canyon_cliff.webp`。
  2. `act3_b`（`p=0.745`）：将平坦死灰雾墙替换为**暖金奶油色晨雾 + 斜射进石阶的金色光束**，透过重重石拱清晰显露三天门双檐琉璃顶、和玺彩画与暖灯，精修朱红铜钉敞开木门与壁挂宫灯。
  3. 升级 `act3_a` 为深翡翠色波纹镜池。

### Scene 4：天柱金顶破晓 & 永乐金殿 / 玄武云象（`p=0.855`, `p=0.935`）
- **目标图准备：** `capture_shots.mjs` 已内置 `wheelSteps` 支持！在 `p=0.855` 后传 `"wheelSteps": 18, "wheelDeltaY": 320` 即可推进到 `p≈0.935` 拍出 `act4_b.png`（配合已有 `baseline/act4_a.png`），再用 Gemini 生成 `act4_target_a` 和 `act4_target_b`。
- **主改文件：** `src/packages/sanctuary/lib/acts34/{act4-jinding,summit-golden-hall,cloud-ip-apparitions}.ts`、`src/app/main.ts`
- **改造重点：** 驱散过浓白雾、拉满永乐金殿鎏金青铜 PBR 光泽（可按需 Blender 精修 `tianzhu_golden_hall.glb` + `gltfpack`）、汉白玉须弥座栏板、壮阔破晓金光云海与立体云层、清晰玄武云象与瑞鹤、澄澈天空之镜倒影。

---

## 6. 仓库强制契约 & 必避技术坑

### 6.1 强制测试契约（每次改完必跑 `npm run typecheck && npm run test && npm run build`）
1. `tests/unit/dist-integrity.test.ts`：`public/models/` 下**所有 `.glb`** 必须带 `EXT_meshopt_compression`（`npx --yes gltfpack -i in.glb -o out.glb -cc -km -kn`）。
2. `src/packages/sanctuary/tests/sanctuary.test.ts`：
   - 所有 `GLTFLoader.load('/models/...')` 必须包在 `if (typeof window !== 'undefined')` 内；
   - 所有带 `.map` 的 Terrace 1–2 网格必须有非退化 `uv`；
   - **严禁改名** `zixiao-blender-assets.ts` 中的 4 个 `customProgramCacheKey()`：`wudang_cliff_golden_leaves_v73`、`wudang_cliff_island_v12`、`wudang_cliff_waterfall_v7`、`wudang_cliff_cloud_ribbon_v7`；
   - 保留预烘焙路径 `/pbr/baked/bluestone_{diff,nor,rough}.webp` 与 `glazed_{peacock_diff,emerald_diff,tile_nor,tile_rough}.webp`。
3. `tests/unit/static-guards.test.ts`：GLSL 严禁未保护 `pow(x, ...)`（用 `max(x, 0.0001)` 或 `x * x`）和反向 `smoothstep(hi, lo, x)`。

### 6.2 血泪避坑 6 条
1. **切勿对异步 `TextureLoader.load()` 贴图调用 `.clone()`**：异步 `onLoad` 不会同步到克隆贴图，会导致材质变空白纯灰。
2. **`Material.clone()` 不保留 `onBeforeCompile`**：需要自定义着色器逻辑时必须重新绑定。
3. **线性空间 vs sRGB**：远山空气雾线性值写 `0.28..0.56`（写 `0.92` 会变亮白纸片）；水底暗色 `0.014..0.022`。
4. **Act 1 `environmentIntensity=0.22`**：需要高反光的瓷釉/金属需调高 `envMapIntensity` 或解析菲涅尔高光，同时依赖 `postfx.ts` 的 `safeHdr` 防 firefly。
5. **忌在屋顶翘角近处摆 `PointLight`**：会打出难看的单角亮斑穿帮。
6. **远山防白边与防松树比例失真**：纯白底色 + 12 遍 interior RGB dilation，prompt 强约束 2km 远景微尺度树冠。

---

## 7. 给本地机器 AI Agent 的直接续接 Prompt

```markdown
请接手本仓库当前分支 `feat/art-opt-gemini` 的《武当青云》Gemini 美术优化任务，先完整阅读 `docs/handover-art-opt/HANDOVER.md`。

核心约束：
1. 严格禁止改动序幕 `src/packages/prologue/`，严禁改动或覆盖 `main`。
2. 仅优化场景 1–4，每个场景对照 `docs/handover-art-opt/targets/` 中的 Gemini 原作目标图（至少 2 个高画质视角），迭代后做独立盲审，达标后独立 commit 再进入下一场景。
3. 本机具备独立 GPU：直接使用 `node docs/handover-art-opt/scripts/capture_shots.mjs`（默认硬件 WebGL2 模式）高速截屏；严禁在 `src/` 生产代码里写任何硬件伪造。
4. 遵守所有仓库契约：`public/models/*.glb` 必须经过 `npx --yes gltfpack -i in.glb -o out.glb -cc -km -kn` 压缩；遵守 `sanctuary.test.ts` 与 `static-guards.test.ts`；全部完成后跑通 `npm run check` 与 `npm run test:e2e`，并在最终合入 `main` 前清理 `docs/handover-art-opt/`。

请立刻开始第一步：运行 `npm run build` 并用 `docs/handover-art-opt/scripts/capture_shots.mjs` 补拍 Scene 1 R58 的双视角（`p=0.01` & `p=0.16`），与 `docs/handover-art-opt/targets/act1_target_a.jpg` 和 `act1_target_b_v2.jpg` 做独立盲审，收口 Scene 1 后依次推进 Scene 2 → Scene 3 → Scene 4。
```
