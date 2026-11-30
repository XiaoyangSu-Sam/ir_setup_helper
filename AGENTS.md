# iRacing Tools 开发指南

本文件供编程 Agent 和维护者使用。玩家的下载、安装和报名步骤见 [README.md](README.md)。公开首页以已验证的耐力赛车队预约为主，普通 Mazda 个人赛默认收起。更新用户文档时，采用界面实际显示的名称。

## 先找对应模块

| 工作 | 入口 |
| --- | --- |
| 报名网页、资格筛选和预约明细 | `registration/web/index.html`、`team.js`、`app.js`。默认展开车队报名，登录控制台后加载周历。 |
| 调度、报名、本人登记及退出 | `registration/server.mjs`、`registration/lib/`、`registration/native/NativeBridge.cs`。原生连接随 Windows 合装包重新编译。 |
| 调教工作台与参考圈 | `app.py` 提供赛前文件入口和单弯分析，`endurance/ui_garage.py` 挂载设定工作台，`endurance/ui_reference.py` 显示实测全圈和 Sebring 示例。原型位于 `outputs/992调教工作台/`。 |
| 调教与遥测 | `launch.py`、`app.py`、`endurance/`、`config/`。使用 Python、Streamlit、Polars、Parquet 和 DuckDB，界面为中文，调教参数保留游戏原名。 |
| 安装和升级 | `scripts/build_windows.ps1`、`scripts/stage_registration.py`、`packaging/windows.iss`、`.github/workflows/windows-installer.yml`。 |

源码调教入口为 `.venv\Scripts\python.exe launch.py --no-browser`，默认端口 19391，安装版为 19392。报名助手独立运行，由合装版的 `registration/NativeBridge.exe` 启动，控制台地址为 `127.0.0.1:19390`。`--open-console` 会在本机服务验证通过后打开控制台。调教助手不切换报名助手正在使用的 iRacing 页面。

## 调教工作台设计基准（2026-11-29）

- 「进入耐力调教」默认打开七步调教流程。流程的 iframe 保持车型草稿，Streamlit 接管真实的版本核对、资料保存、基准／遥测导入、参考圈分析、试跑与归档。「车辆工作台」按车轮和驾驶任务组织，完整游戏字段和 NOTES 在「iRacing 对照」，两边共用改动清单和草稿。侧栏保留赛事报名。
- 车辆工作台是视觉基准。Streamlit 使用 `.streamlit/config.toml`、`endurance/ui_assets/workbench.css` 和 `endurance/ui_theme.py`。报名控制台的独立样式在 `registration/web/style.css`。更新颜色时同时核对图表、周历和成功／待核实等状态的对比度。
- 工作台的档位来自 `config/vehicle_season.json`。安装的模拟器及车辆包版本都匹配时，`endurance/vehicle_season.py` 才把对应规则传给 `steps.js`。它统一控制弹窗、iRacing 对照和驾驶特性。历史遥测中的 `dcBrakeBias` 等车内读数只用于参考分析。
- `工作台资源/dashboard.js` 负责视图、编辑弹窗、赛道示例及 TXT 清单；`porsche.js` 和 `ferrari.js` 分别管理车型字段和驾驶特性。992 依据当前 Garage 截图和 NOTES；296 依据 `tests/fixtures/ferrari296_real_export.htm` 和车型手册。296 的 DAMPERS 数值待同版本截图或导出补齐。
- 车辆线稿按车型单独保留。材质和自然比例参考 `车辆线稿/911-GT3-R-992.webp`；新增车型时用该车的实车或模型图，缺少合适参考就向用户索取。帮助文字靠近对应字段，开发说明放在项目文档。
- 工作台中的草稿和资料登记保存在页面内存中。清单列出基准值与精确草稿值；截图识别、玩家核对和本场车检保留各自的来源。「弯道与参考圈」的全圈遥测排除标记为模拟的文件，并按车型、布局 ID 和路径提供参考记录；Sebring 对比示例独立标为模拟。
- 本地 `outputs/` 由 Git 忽略。正式包包含车型线稿、工作台代码和字体许可证，原始 Garage 截图留在本地设计文件夹。正式页的 NOTES 保留摘要和官方手册入口。更新时核对两个原型入口和应用首页。

## 哪些结果才可以确认

- 赛历按多伦多当地开赛日期分组，以官方赛季赛历和特殊赛事为主。天气、开窗时间缺少明确来源时保留待确认。Team Registration 筛选可辅助浏览。场次、实际车辆列表和是否开放以客户端为准，官方赛历简称需记录对应日期和客户端标题。
- 分别核对驾驶执照、赛车授权和赛道授权。多组别赛事核对所选车型。来源不足时保留待确认。
- 预约保存目标场次、队伍、赛车和名单快照。整队报名、本人登记、退出和启动模拟器分别处理。只有客户端提供相应结果时才标记确认，遇到提交后结果不明先只读核对，避免重复提交。进入模拟器由玩家点击 iRacing 的 Join。
- 点击响应、客户端回执及用户观察分别保存。窗口结束后，待确认任务以 `closed_unverified` 留在历史，退出执行队列。用户观察只补充历史，不能授权提交、本人登记或退赛。
- 调教建议区分实际遥测、主观感受和理论估计。具体参数数值需有对应版本的证据，Passed Tech 由游戏确认。保留失败圈和缺字段记录。

## 测试并构建

先检查 Git 状态和受影响的入口。用合成赛程、假队伍、空数据库回归测试。实机默认只读，真实报名、退出、购买或启用预约需要用户明确授权。

改动融合版时，从应用测试当季已复核参数的逐档变更（2026 S4 可用油门响应）、iRacing 对照、车型切换和 TXT 下载。另查版本不匹配、档位待复核（例如 2026 S4 的 ABS）、固定调教锁定、296 缺失项、Sebring 切换和窄屏布局。两个独立 HTML 原型按其演示档位复验。测试真实参考圈时只读本机数据。

```powershell
python -X utf8 -m pytest -q
node --test tests/registration/eligibility.test.mjs
```

`packaging/registration-release.json` 固定干净的基础报名运行包版本和 SHA-256。工作流的构建步骤有官方 Inno Setup 和基础包的下载及校验方式。暂存脚本验证基础包，只装入允许的运行文件，再覆盖 `PROJECT_OVERRIDES` 指定的本仓库文件。更新基础包时检查这些覆盖的接口和行为。Windows 合装构建自动用包内 Node 跑报名测试。单独运行 `calendar.test.mjs` 时，把 `IR_REGISTRATION_TEST_RUNTIME` 指向已暂存的报名目录。

```powershell
./scripts/build_windows.ps1
./scripts/build_windows.ps1 -ReuseSetupBundle -RegistrationPackage <已校验的基础运行包路径>
./scripts/smoke_windows.ps1 -Installer <单独调教版EXE>
./scripts/smoke_windows.ps1 -Installer <合装版EXE> -WithRegistration
```

合装包包括调教助手、报名助手、Node 和赛历 PDF 读取组件。冒烟测试使用临时安装和空库，占用本机 19390 与 19392。实机已有预约时，先核对当前任务和执行状态，再安排隔离测试。

## 安装与公开发布

- 安装和更新保留调教库及报名助手的 `data/`。升级前等待当前操作结束并退出报名助手，用原安装目录覆盖安装。合装包安装完成页、开始菜单和可选桌面快捷方式均使用报名入口，确认运行中的助手可以重新打开控制台。
- 发布前检查 Git 暂存内容和安装包文件列表。遥测、真实名单、预约库、诊断导出、密钥和本机日志只留本机。示例和测试使用合成值，发布说明仅包含公开功能和验证结果。
- 版本取自 `pyproject.toml`。标签 `v<版本>` 触发 GitHub Actions 构建并测试两款安装器。通过后同一个 Release 包含 `IRacingTools-<版本>-windows-x64-setup.exe`、`IRSetupHelper-<版本>-windows-x64-setup.exe` 及各自的 SHA-256 文件。验证下载页和资产后才报告发布完成。

## GT3 赛季资料维护

1. 从项目根目录用 `python -X utf8 -m scripts.scan_vehicle_season --season "2026 S4" --compare-published --output <本机审阅目录中的新 JSON 文件>` 采集官方公告、车型手册与校验值，对照当前发布包显示新增、改动或缺失的来源。赛季编号按维护目标替换。需要纳入本机 Garage NOTES 时，使用 `--garage-notes CAR_ID=PATH --garage-build YYYY.MM.DD.NN`。扫描结果保存在私有工作目录。
2. 复核整组 GT3、Ferrari 296 GT3 和 Porsche 911 GT3 R (992) 各自的条目。逐项区分数值档位、作用说明、灯号、默认基准和比赛规则。新版公告说过更改而没有给出当前精确档位时，将字段留在 `pending`，直到当前 Garage 相邻点击或官方文档能确认。实测记录包含车型、模拟器版本、车辆包版本、适用条件及来源。
3. 更新 `config/vehicle_season.json` 的复核日期、两个版本层级、公开链接与摘要、已复核档位和待核实项。仅在官方注明大幅变更，或同条件 Garage 核实档位或车检限值已变更时标 `major`。官方明确称幅度小才标 `limited`；范围或幅度没有公开时标 `unknown`。公告只说明总成改动时，说明高亮字段与总成的关系，保留单项待核实。仅凭游戏的颜色或图标不能判定车检结果。历史手册限值标注车型、年份和布局，保留原始链接。
4. 复核精确有序取值、单位、干湿胎、开放或固定调教条件。运行全量测试，从安装包核对「车辆资料」、车辆工作台高亮及 iRacing 对照的公告链接。玩家更新工具即获得新资料包。
5. 保留扫描草稿、PDF 原件、私人 Garage 资料和截图在本地。公开仓库放来源链接、包版本、必要的数值与复核摘要。玩家上传和自定义试算保存在现有本机数据目录，独立于赛季包。
