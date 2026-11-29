# iRacing Tools 开发指南

本文件供编程 Agent 和维护者使用。玩家的下载、安装和报名步骤见 [README.md](README.md)。公开首页以已验证的耐力赛车队预约为主，普通 Mazda 个人赛默认收起。更新用户文档时，采用界面实际显示的名称。

## 先找对应模块

| 工作 | 入口 |
| --- | --- |
| 报名网页、资格筛选和预约明细 | `registration/web/index.html`、`team.js`、`app.js`。默认展开车队报名，登录控制台后加载周历。 |
| 调度、报名、本人登记及退出 | `registration/server.mjs`、`registration/lib/`、`registration/native/NativeBridge.cs`。原生连接随 Windows 合装包重新编译。 |
| 调教与遥测 | `launch.py`、`app.py`、`endurance/`、`config/`。使用 Python、Streamlit、Polars、Parquet 和 DuckDB，界面为中文，调教参数保留游戏原名。 |
| 安装和升级 | `scripts/build_windows.ps1`、`scripts/stage_registration.py`、`packaging/windows.iss`、`.github/workflows/windows-installer.yml`。 |

源码调教入口为 `.venv\Scripts\python.exe launch.py --no-browser`，默认端口 19391，安装版为 19392。报名助手独立运行，由合装版的 `registration/NativeBridge.exe` 启动，控制台地址为 `127.0.0.1:19390`。`--open-console` 会在本机服务验证通过后打开控制台。调教助手不切换报名助手正在使用的 iRacing 页面。

## 哪些结果才可以确认

- 赛历按多伦多当地开赛日期分组，以官方赛季赛历和特殊赛事为主。天气、开窗时间缺少明确来源时保留待确认。Team Registration 筛选可辅助浏览。场次、实际车辆列表和是否开放以客户端为准，官方赛历简称需记录对应日期和客户端标题。
- 分别核对驾驶执照、赛车授权和赛道授权。多组别赛事核对所选车型。来源不足时保留待确认。
- 预约保存目标场次、队伍、赛车和名单快照。整队报名、本人登记、退出和启动模拟器分别处理。只有客户端提供相应结果时才标记确认，遇到提交后结果不明先只读核对，避免重复提交。进入模拟器由玩家点击 iRacing 的 Join。
- 点击响应、客户端回执及用户观察分别保存。窗口结束后，待确认任务以 `closed_unverified` 留在历史，退出执行队列。用户观察只补充历史，不能授权提交、本人登记或退赛。
- 调教建议区分实际遥测、主观感受和理论估计。具体参数数值需有对应版本的证据，Passed Tech 由游戏确认。保留失败圈和缺字段记录。

## 测试并构建

先检查 Git 状态和受影响的入口。用合成赛程、假队伍、空数据库回归测试。实机默认只读，真实报名、退出、购买或启用预约需要用户明确授权。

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
