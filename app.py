"""Local Streamlit UI. Run with: python -m streamlit run app.py."""
from __future__ import annotations

import csv
from datetime import datetime
import hashlib
import io
import json
import os
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np
import plotly.graph_objects as go
from plotly.subplots import make_subplots
import polars as pl
from polars.exceptions import PolarsError
import streamlit as st

from endurance.analysis import (compare_corner, compare_runs, compatibility, default_segments, endurance_coverage, repeated_corner,
                                lap_frame, pace_summary, validate_corners)
from endurance.ibt import IBTError, is_simulated
from endurance.game_version import read_installed_build
from endurance.paths import data_dir, setup_files, telemetry_dir
from endurance.rules import setup_difference
from endurance.service import Watcher
from endurance.storage import Store
from endurance.snapshot_files import export_snapshot
from endurance.trial import trial_defaults
from endurance.knowledge import initial_baseline
from endurance.ui_guidance import choose_baseline, render_guidance, render_knowledge, subjective_validation
from endurance.ui_garage import render_vehicle_workbench
from endurance.ui_coach import render_coach
from endurance.ui_personal_vehicle import render_personal_vehicle
from endurance.ui_reference import render_full_lap, render_timing_demo
from endurance.ui_adjustment import render_automatic_checks
from endurance.ui_timing_wall import render_timing_wall
from endurance.ui_tools import open_registration, show_registration, show_updates
from endurance.ui_theme import CURRENT, REFERENCE, WARNING, app_css, show_chart
from endurance.ui_video_reference import choose_video_reference, render_video_comparison
from endurance.vehicle_season import CAR_NAMES, CHANGE_LEVELS, FIELD_NAMES, WORKBENCH_IDS, load_season, official_url, vehicle_status

st.set_page_config(page_title="耐力调教 · Endurance Lab", page_icon="🏁", layout="wide", initial_sidebar_state="collapsed")
st.html(app_css())


@st.cache_resource
def services(root: str):
    store = Store(Path(root))
    watcher = Watcher(store)
    if os.environ.get("ENDURANCE_NO_WATCHER") != "1":
        watcher.start()
    return store, watcher


store, watcher = services(str(data_dir().resolve()))


def enter_workspace(page):
    st.session_state["workspace_page"] = page
    if page == "赛事报名":
        st.session_state["registration_launch"] = open_registration()


if "workspace_page" not in st.session_state:
    st.html('<div class="el-wordmark">ENDURANCE LAB</div>')
    st.title("iRacing 工具")
    with st.container(key="home-actions"):
        tuning, registration = st.columns(2)
        with tuning, st.container(border=True):
            st.button("进入耐力调教", key="enter-tuning", type="primary", width="stretch",
                      on_click=enter_workspace, args=("调教流程",))
            st.caption("从确认游戏环境开始，依次准备基准、调整车辆和复盘试跑。")
        with registration, st.container(border=True):
            st.button("赛事报名", key="enter-registration", width="stretch",
                      on_click=enter_workspace, args=("赛事报名",))
            st.caption("查看耐力赛周历、车队预约与报名回执。")
    st.stop()


def local_date(value: str) -> str:
    return datetime.fromisoformat(value).astimezone(ZoneInfo("America/Toronto")).strftime("%m/%d %H:%M")


def seconds(value: float | None) -> str:
    return "待采集" if value is None else f"{int(value // 60)}:{value % 60:06.3f}"


def record_label(r: dict) -> str:
    summary = pace_summary(r["laps"])
    return f"{local_date(r['meta']['start_utc'])} · {summary['valid']} 有效圈 · {r['meta']['source_name']}"


@st.cache_data(max_entries=6, show_spinner=False)
def read_samples(root: str, record_id: str):
    return pl.read_parquet(Path(root) / "recordings" / f"{record_id}.parquet")


def samples(r):
    return read_samples(str(store.root), r["id"])


def lap_table(laps):
    return [{"片段": l["lap_id"], "游戏圈号": l["lap_number"], "驾驶段": l["run_id"],
             "圈时／片段时长": seconds(l["duration_s"]), "有效圈": "是" if l["valid"] else "否",
             "说明": "、".join(l["reasons"]) or "完整且记录内未发现失误",
             "起始燃油 L": l["fuel_start_l"], "赛道温度 °C": l["track_temp_c"],
             "失误增量": l["incident_delta"], "方向输入变化次数": l["steering_changes"]} for l in laps]


def render_metrics(record):
    summary = pace_summary(record["laps"]) if record else {"valid": 0, "total": 0, "median_s": None, "errors": 0, "iqr_s": None}
    for col, title, value, helptext in zip(st.columns(4),
          ["有效完整圈", "代表性圈速", "圈速波动 · IQR", "含失误的圈／片段"],
          [f"{summary['valid']} / {summary['total']}", seconds(summary["median_s"]),
           f"{summary['iqr_s']:.3f} s" if summary["iqr_s"] is not None else "待采集", str(summary["errors"])],
          ["完整且质量通道可核验的圈。其余片段仍保留。", "有效圈的中位数，不采用最快圈。", "有效圈的四分位距，越小表示圈时越集中。", "失误记录保留用于稳定性评价。"]):
        col.metric(title, value, help=helptext)


records = store.list_records()
by_id = {r["id"]: r for r in records}
profile = store.get_setting("profile", {"race_hours": 4.0, "stint_minutes": 60,
    "preference": "车头响应积极、弯中愿意转向；保留可控车尾与有竞争力的长距离稳定性。", "symptom": "弯中推头", "feeling": ""})


def analysis_selection(label, options, *, key, format_func):
    saved_key = f"analysis_selection:{key}"
    saved = st.session_state.get(saved_key)
    selection = st.selectbox(label, options, index=options.index(saved) if saved in options else 0,
                             key=key, format_func=format_func)
    st.session_state[saved_key] = selection
    return selection


with st.sidebar:
    st.html('<div class="el-wordmark">ENDURANCE LAB</div>')
    st.title("耐力调教")
    st.caption("更愿意转向，也能稳定跑下去。")
    page = st.radio("工作区", ["调教流程", "赛前工作台", "车辆工作台", "弯道与参考圈", "驾驶记录", "试跑验证", "设置档案", "参数与搭配", "车辆资料", "赛事报名"],
                    label_visibility="collapsed", key="workspace_page")
    st.divider()
    if page not in {"调教流程", "车辆工作台", "车辆资料", "赛事报名", "弯道与参考圈"} or (
        page == "弯道与参考圈" and st.session_state.get("reference_view") == "单弯分析"
    ):
        cars = list(dict.fromkeys(["ferrari296gt3"] + [r["meta"]["car"] for r in records]))
        car = analysis_selection("车辆", cars, key="analysis_car", format_func=lambda x: "Ferrari 296 GT3" if x == "ferrari296gt3" else x)
        tracks = list(dict.fromkeys([("262", "nurburgring combinedshortb")] +
                                    [(r["meta"]["track_id"], r["meta"]["track"]) for r in records if r["meta"]["car"] == car]))
        selected_track = analysis_selection("赛道布局", tracks, key=f"analysis_track:{car}", format_func=lambda x: "纽博格林 · Gesamtstrecke VLN" if x == ("262", "nurburgring combinedshortb") else x[1])
        available = [r for r in records if r["meta"]["car"] == car and (r["meta"]["track_id"], r["meta"]["track"]) == selected_track]
        if available:
            record_id = analysis_selection("当前驾驶记录", [r["id"] for r in available], format_func=lambda x: record_label(by_id[x]), key=f"current_record:{car}:{selected_track[0]}")
            current = by_id[record_id]
        else:
            current = None
            st.caption("该组合暂无本机记录")
        st.divider()
    st.caption("本机处理 · 只读游戏数据\n\n比赛时长和单段时长分别记录")
    if st.button("刷新记录与状态", width="stretch"):
        st.rerun()
    show_updates(store.root)


def telemetry_status(record):
    meta = record["meta"]
    missing = {"lap_dist_pct", "time_s", "speed_kph"} & set(meta["missing_channels"])
    if not meta.get("track_length_m") or any(meta.get(key) in (None, "", "unknown") for key in ("track_id", "track")):
        return "布局未识别"
    if missing:
        return "缺少距离、时间或速度通道"
    if not (store.root / "recordings" / f"{record['id']}.parquet").is_file():
        return "本机采样文件缺失"
    if any(lap["valid"] for lap in record["laps"]):
        return "有有效完整圈"
    return "已读取，暂无有效完整圈"


def render_telemetry_intake(*, in_workflow=False):
    with st.expander("遥测与参考圈文件", expanded=True):
        st.write("自己的试跑和参考圈都可上传 .ibt。工具会识别车型、布局和有效圈。")
        st.caption("从 iRacing 录制时，按 Alt + L 开始，跑完回到 Garage 等待文件写完。驾驶记录页可以查看自动扫描目录。教学视频的标记入口在「弯道与参考圈 → 单弯分析」。")
        uploads = st.file_uploader("上传驾驶记录或参考圈", type=["ibt"], accept_multiple_files=True, key="telemetry-intake")
        if uploads and st.button("导入选中的 IBT", type="primary"):
            upload_dir = store.root / "uploads"
            upload_dir.mkdir(exist_ok=True)
            reports = []
            for upload in uploads:
                try:
                    payload = upload.getvalue()
                    dest = upload_dir / (hashlib.sha256(payload).hexdigest() + ".ibt")
                    if not dest.exists():
                        dest.write_bytes(payload)
                    with st.spinner(f"解析 {upload.name}"):
                        identifier, fresh = store.import_file(dest, source_name=upload.name)
                        if fresh:
                            watcher.associate_experiments(identifier)
                    record = store.record(identifier)
                    reports.append({"文件": upload.name, "导入结果": "已导入" if fresh else "已有同内容记录",
                                    "车型／布局": f"{record['meta']['car_name']} · {record['meta']['track']}",
                                    "可用情况": telemetry_status(record)})
                except (IBTError, OSError, ValueError) as exc:
                    reports.append({"文件": upload.name, "导入结果": "读取失败", "车型／布局": "—", "可用情况": str(exc)})
            st.session_state["telemetry_intake_reports"] = reports
            st.rerun()
        if reports := st.session_state.get("telemetry_intake_reports"):
            st.dataframe(reports, hide_index=True, width="stretch")
        route = {"workspace_page": "弯道与参考圈", "reference_view": "全圈遥测"}
        if not current:
            st.info("本次车型与布局下暂无驾驶记录。")
        else:
            status = telemetry_status(current)
            st.caption(f"当前记录 · {status} · 游戏版本 {current['meta']['build']}")
            real = [r for r in available if not is_simulated(r["meta"]) and telemetry_status(r) == "有有效完整圈"]
            count = sum(lap["valid"] for r in real for lap in r["laps"])
            st.caption(f"同车型、同布局有 {len(real)} 份真实完整圈记录，共 {count} 个有效圈。圈速比较还需核对游戏版本和试跑条件。")
            if any(r["id"] == current["id"] for r in real):
                route["full-lap-record"] = current["id"]
        if not in_workflow:
            st.button("查看全圈遥测", on_click=st.session_state.update, kwargs=route)


def show_plan():
    st.title("赛前工作台")
    st.write("在侧栏选择车型和赛道布局，再检查遥测与基准设置。")
    render_telemetry_intake()
    meta, source = choose_baseline(store, current, car, selected_track)
    mode = st.radio("推荐依据", ["凭感觉", "凭数据", "感觉 + 数据"], index=0, horizontal=True)
    render_guidance(store, current, car, selected_track, profile, mode, meta, source)
    if mode != "凭感觉":
        with st.expander("驾驶记录摘要"):
            render_metrics(current)
    with st.expander("比赛目标与基准（可选）"):
        st.subheader("01 · 本次比赛")
        with st.form("race_profile"):
            c1, c2 = st.columns(2)
            race = c1.number_input("比赛总时长（小时）", 3.0, 48.0, float(profile["race_hours"]), .5)
            stint = c2.number_input("预计单次驾驶／燃油段（分钟）", 10, 240, int(profile["stint_minutes"]), 5)
            preference = st.text_area("我的驾驶偏好", profile["preference"], height=100)
            if st.form_submit_button("保存赛前目标", width="stretch"):
                if stint > race * 60:
                    st.error("单段时长不能超过比赛总时长。")
                else:
                    store.set_setting("profile", {**profile, "race_hours": race, "stint_minutes": stint, "preference": preference})
                    st.success("目标已保存，下次打开会继续使用。")
        st.subheader("02 · 选好基准")
        with st.expander("还没有数据或设置：先从这里开始", expanded=not current or mode == "凭感觉"):
            for step in initial_baseline(car, selected_track[1]):
                st.write("• " + step)
            st.markdown("[官方设置选择说明 · 第 21 页](https://s100.iracing.com/wp-content/uploads/2024/06/Ferrari-296-GT3-V4.pdf#page=21)")
        versions = store.versions(car, selected_track[0])
        active = store.get_setting(f"active_baseline:{car}:{selected_track[0]}")
        # Do not silently use a validated setup from another simulator build.
        preferred = next((v for v in versions if v["id"] == active), None)
        validated = [v for v in versions if v.get("locally_validated") and current and v.get("build") == current["meta"]["build"]]
        if preferred:
            st.info(f"当前基准档案：{preferred['name']}。请在游戏中手动加载对应设置。")
        if validated:
            st.success(f"本机有初步验证记录：{validated[0]['name']}。仍需检查本次燃油与环境条件。")
        else:
            st.info("尚无适用的个人验证设置。先在 Garage → iRacing Setups 选择本布局的 endurance 基准，记为“未验证个人适配”。")
        if current and mode != "凭感觉":
            st.caption(f"当前分析快照来自 {local_date(current['meta']['start_utc'])} · 游戏版本 {current['meta']['build']}。不代表游戏现在加载的设置。")
            with st.expander("查看已有设置文件"):
                files = setup_files(car)
                st.write("\n".join(f"• {p.name}" for p in files) if files else "没有找到本车型的个人 .sto 文件。")
                st.caption("文件名仅供查找，不据此宣称设置适用于当前版本或赛道。")


def show_vehicle_info(car=None):
    if car is None:
        st.title("车辆资料")
        car = st.selectbox("车型", list(CAR_NAMES), format_func=CAR_NAMES.get, key="vehicle-information-car")
    season = load_season()
    installed = read_installed_build()
    car_data = season["cars"][car]
    with st.expander("随工具发布的 GT3 资料", expanded=True):
        st.caption(f"{season['season']} · iRacing {season['build']} · {season['reviewed_on']} 复核")
        problem = vehicle_status(season, installed, car)
        if problem:
            st.info(problem)
        else:
            st.success(f"版本匹配 · 车辆包 {car_data['component']}")
        for change in (*car_data["changes"], *season["shared"]):
            st.markdown(f"**{change['title']} · {CHANGE_LEVELS[change['level']]}**")
            st.write(change["text"])
            st.markdown(f"[iRacing {change['build']} 更新公告]({season['releases'][change['build']]})")
        st.caption(car_data["notes_status"])
        st.markdown(f"[查看官方车型手册]({car_data['manual']})")
        with st.expander("本赛季官方公告"):
            for build, url in sorted(season["releases"].items(), reverse=True):
                st.markdown(f"[iRacing {build}]({url})")
        with st.expander("Garage 车检项目"):
            for entry in (*season["tech"], *car_data["tech"]):
                st.markdown(f"**{entry['title']}**")
                st.write(entry["text"])
                st.markdown(f"[查看官方资料]({entry['url']})")
        with st.expander("档位资料与待复核项"):
            rows = [
                {"参数": FIELD_NAMES.get(field, field), "状态": "手册已复核" if rule["basis"] == "manual" else "Garage 已复核",
                 "依据": rule["note"]}
                for field, rule in car_data["rules"].items()
            ]
            rows.extend({"参数": FIELD_NAMES.get(field, field), "状态": "待复核", "依据": note}
                        for field, note in car_data["pending"].items())
            st.table(rows)
    render_personal_vehicle(store, car, installed)


def show_data():
    st.title("驾驶记录")
    st.write("本机自动发现，原始文件保持不变。没有完整圈也会保留练习片段。")
    @st.fragment(run_every="10s")
    def monitor():
        st.info(watcher.status)
        st.caption("应用进程运行时持续监测；关闭浏览器不停止后台扫描。重新打开或点击刷新载入新增记录。")
    monitor()
    with st.expander("采集与目录设置", expanded=not records):
        with st.form("data_settings"):
            folder = st.text_input("遥测目录", store.get_setting("telemetry_path", str(telemetry_dir())))
            enabled = st.checkbox("自动发现新记录", store.get_setting("watch_enabled", True))
            if st.form_submit_button("保存目录设置"):
                if not Path(folder).is_dir():
                    st.error("目录不存在，请选择实际的 telemetry 文件夹。")
                else:
                    store.set_setting("telemetry_path", folder)
                    store.set_setting("watch_enabled", enabled)
                    st.success("已保存；下一轮扫描使用新设置。")
        st.markdown("没有记录时：进入 iRacing，按 **Alt + L** 开启遥测记录，确认游戏出现 Telemetry 指示；完成试跑后退回车库结束记录。这里只根据实际文件确认采集，不把目录存在当作正在录制。")
        st.markdown("[iRacing 官方录制说明](https://ir-core-sites.iracing.com/dev/atlas/atlas_quickstart.pdf)")
    st.button("去赛前工作台导入文件", on_click=enter_workspace, args=("赛前工作台",))
    if records:
        st.dataframe([{"时间（多伦多）": local_date(r["meta"]["start_utc"]), "车辆": r["meta"]["car"],
                       "布局": r["meta"]["track"], "有效圈": pace_summary(r["laps"])["valid"],
                       "总圈／片段": len(r["laps"]), "游戏版本": r["meta"]["build"], "源文件": r["meta"]["source_name"]} for r in records],
                     hide_index=True, width="stretch")
    if current:
        st.subheader("当前记录 · 圈与质量")
        render_metrics(current)
        st.dataframe(lap_table(current["laps"]), hide_index=True, width="stretch")
        with st.expander("数据来源、缺失项与原始通道"):
            st.write(current["meta"]["source_path"])
            st.write(f"采样率 {current['meta']['tick_rate']} Hz · {current['meta']['record_count']:,} 个样本")
            st.write("缺失标准通道：" + ("、".join(current["meta"]["missing_channels"]) or "无"))
            for warning in current["meta"]["warnings"]:
                st.warning(warning)
            st.dataframe(current["meta"]["channels"], hide_index=True, width="stretch")
    with st.expander("文件扫描详情"):
        st.dataframe([{"文件": Path(p).name, "状态": msg} for p, msg in list(watcher.messages.items())], hide_index=True)


def chart_trace(result, video=None):
    headings = ["速度 · km/h", "踏板输入 · 0–1", "方向盘 · °"]
    if result["reference"] is not None:
        headings.append("相对参考耗时 · s")
    fig = make_subplots(rows=len(headings), cols=1, shared_xaxes=True, vertical_spacing=.045, subplot_titles=headings)
    for label, trace, color in (("本圈", result["trace"], CURRENT), ("参考", result["reference"], REFERENCE)):
        if trace is None:
            continue
        for channel, row, title, dash in (("speed_kph", 1, "速度", None), ("throttle", 2, "油门", None),
                                          ("brake", 2, "刹车", "dot"), ("steering_deg", 3, "方向", None)):
            if channel in trace:
                fig.add_trace(go.Scatter(x=trace["distance_m"], y=trace[channel], name=f"{label} {title}",
                                        line=dict(color=color, dash=dash)), row=row, col=1)
    if result["reference"] is not None:
        fig.add_trace(go.Scatter(x=result["trace"]["distance_m"], y=result["trace"]["elapsed_s"] - result["reference"]["elapsed_s"],
                                name="正值：本圈更慢", line=dict(color=WARNING)), row=4, col=1)
    if video and video["aligned"]:
        points = [p for p in video["speeds"] if p["video"] is not None]
        if points:
            fig.add_trace(go.Scatter(x=[p["distance"] for p in points], y=[p["video"] for p in points],
                                     mode="markers", name="视频画面读数", marker=dict(color=REFERENCE, symbol="diamond", size=9),
                                     hovertemplate="%{x:.0f} m · %{y:.1f} km/h<extra>视频画面</extra>"), row=1, col=1)
    fig.update_layout(height=730 if len(headings) == 4 else 590,
                      margin=dict(l=20, r=20, t=40, b=20), legend=dict(orientation="h"))
    fig.update_xaxes(title_text="本布局距离 · m", row=len(headings), col=1)
    return fig


def show_corners(*, in_workflow=False):
    if not in_workflow:
        st.title("弯道与参考圈")
    view = st.radio("分析视图", ["全圈遥测", "单弯分析", "Sebring 对比示例"], horizontal=True,
                    key="reference_view", label_visibility="collapsed")
    if view == "全圈遥测":
        render_full_lap(available if in_workflow else records, samples)
    elif view == "单弯分析":
        show_corner_segment()
    else:
        render_timing_demo()


def show_corner_segment():
    if not current:
        st.info("在侧栏选择有记录的车型和布局。也可以从赛前工作台导入 .ibt。")
        return
    meta = current["meta"]
    try:
        df = samples(current)
    except (OSError, PolarsError):
        st.error("这份记录的采样文件无法读取。请选择其他记录。")
        return
    key = f"corners:{meta['track_id']}:{meta['track']}"
    saved = store.get_setting(key)
    initial_corners, map_note = default_segments(meta)
    corners = saved["corners"] if saved else initial_corners
    st.caption(f"布局 ID {meta['track_id']} · {meta['track_length_m'] / 1000:.4f} km · 不与其他布局合并")
    if not saved:
        st.info(map_note)
    with st.expander("校准弯道／连续弯分段"):
        st.write("先查看下方全圈速度与距离，再新增或修改分段。verified 仅在你核对本布局弯道位置后勾选。")
        edited = st.data_editor(corners, num_rows="dynamic", width="stretch", key=f"corner_editor:{key}")
        if st.button("保存本布局分段"):
            try:
                checked = validate_corners(edited, meta["track_length_m"])
                store.set_setting(key, {"track_id": meta["track_id"], "track": meta["track"], "corners": checked,
                                       "source_record": current["id"]})
                st.success("分段已保存；重新打开本页即可使用。")
            except (ValueError, KeyError, TypeError) as exc:
                st.error(str(exc))
    lap_ids = [l["lap_id"] for l in current["laps"] if l["sample_stop"] - l["sample_start"] > 30]
    if not lap_ids:
        st.warning("没有足够样本进行分段分析。")
        return
    def label_lap(identifier):
        l = next(l for l in current["laps"] if l["lap_id"] == identifier)
        return f"片段 {identifier} / 游戏圈 {l['lap_number']} · {seconds(l['duration_s'])} · {'有效' if l['valid'] else '、'.join(l['reasons'])}"
    default_lap = max(lap_ids, key=lambda i: (next(l for l in current["laps"] if l["lap_id"] == i)["valid"], next(l for l in current["laps"] if l["lap_id"] == i)["duration_s"]))
    chosen = st.selectbox("分析哪一圈／片段", lap_ids, index=lap_ids.index(default_lap), format_func=label_lap)
    user_lap = lap_frame(df, chosen)
    overview = go.Figure(go.Scatter(x=user_lap["distance_m"].to_list()[::6], y=user_lap["speed_kph"].to_list()[::6],
                                   line_color=CURRENT, name="速度"))
    overview.update_layout(height=220, xaxis_title="本布局距离 · m", yaxis_title="km/h", margin=dict(l=15,r=15,t=10,b=10))
    show_chart(overview)
    selected = st.selectbox("弯道／连续弯分段", range(len(corners)), format_func=lambda i: corners[i]["name"])
    corner = corners[selected]
    source = st.radio("参考来源", ["本机遥测 .ibt", "教学视频"], horizontal=True)
    ref_id = None
    video_ref = None
    if source == "教学视频":
        video_ref = choose_video_reference(store, meta, corner)
    else:
        ref_id = st.selectbox("参考记录（可选）", [None] + [r["id"] for r in available],
                             format_func=lambda x: "不使用参考圈" if x is None else record_label(by_id[x]))
    ref_lap = None
    if ref_id:
        reference = by_id[ref_id]
        ids = [l["lap_id"] for l in reference["laps"] if l["valid"] and (ref_id != current["id"] or l["lap_id"] != chosen)]
        if ids:
            rid = st.selectbox("参考有效圈", ids)
            ref_lap = lap_frame(samples(reference), rid)
            differences = compatibility(meta, reference["meta"])
            st.caption("参考圈用于描述差异，不自动认定其为最佳驾驶。燃油、温度及路面条件需另行核对。")
            if differences:
                st.warning("参考条件不同：" + "、".join(differences) + "；以下仅描述曲线差异。")
        else:
            st.warning("该记录没有其他有效完整圈；继续进行无参考分析。")
    try:
        result = compare_corner(user_lap, ref_lap, corner)
    except ValueError as exc:
        st.warning(f"{exc} 请改选覆盖此分段的圈，或校准分段。")
        return
    if not corner.get("verified"):
        result["phases"] = []
        result["facts"] = [f for f in result["facts"] if "开始刹车" not in f and "出弯达到" not in f]
        st.warning("此分段阶段边界尚未核对：仅显示整体曲线，不把草稿阶段解释为真实入弯／弯中／出弯。")
    video = None
    if video_ref is not None:
        own = next(l for l in current["laps"] if l["lap_id"] == chosen)
        video = render_video_comparison(video_ref, meta, corner, result["trace"], own)
        result["facts"] = [f for f in result["facts"] if not f.startswith("未选择参考圈")]
    show_chart(chart_trace(result, video))
    if result["phases"]:
        st.dataframe(result["phases"], hide_index=True, width="stretch")
    st.markdown("**观测事实**")
    for fact in result["facts"]:
        st.write("• " + fact)
    st.markdown("**待验证解释**")
    st.write(result["hypotheses"][0])
    st.caption("本版不诊断赛车走线是否最优，不把方向盘角度直接当作轮胎滑移角。")
    st.session_state["analysis_facts"] = {"record_id": current["id"], "corner": corner["name"], "facts": result["facts"]}
    with st.expander("同一弯道的重复行为（无需参考圈）"):
        repeated = repeated_corner(df, current["laps"], corner)
        st.write(repeated["message"])
        if repeated["rows"]:
            st.dataframe(repeated["rows"], hide_index=True, width="stretch")
        st.caption("保留失误片段；这里只描述重复输入及其范围，不据此诊断调教原因。燃油和温度差异需核对。")
    if "Lat" in user_lap.columns and "Lon" in user_lap.columns:
        with st.expander("查看本圈位置轨迹（用于人工定位）"):
            pts = user_lap.select("Lon", "Lat", "distance_m").gather_every(12).drop_nulls()
            if pts.height and pts["Lat"].std() and pts["Lon"].std():
                origin_lat = float(pts["Lat"].mean())
                x = (pts["Lon"].to_numpy() - float(pts["Lon"].mean())) * 111320 * np.cos(np.radians(origin_lat))
                y = (pts["Lat"].to_numpy() - origin_lat) * 111320
                fig = go.Figure(go.Scatter(x=x, y=y, mode="markers", marker=dict(size=3,color=pts["distance_m"].to_numpy(),colorscale="Viridis",showscale=True),
                                          customdata=pts["distance_m"].to_numpy(), hovertemplate="距离 %{customdata:.0f} m<extra></extra>"))
                fig.update_layout(height=520, yaxis=dict(scaleanchor="x"), xaxis_title="相对东西位置 · m", yaxis_title="相对南北位置 · m")
                show_chart(fig)
            else:
                st.info("没有可用位置变化。")


def show_validation(*, in_workflow=False):
    if not in_workflow:
        st.title("试跑验证")
    experiments = [e for e in store.experiments()
                   if e["car"] == car and e["track_id"] == selected_track[0]
                   and (e.get("numeric_plan") or {}).get("track", e.get("track", selected_track[1])) == selected_track[1]]
    if not experiments:
        st.info("先在赛前工作台保存一个实验，再完成调整前后的试跑。")
        return
    exp_index = st.selectbox("待验证实验", range(len(experiments)), format_func=lambda i: f"{local_date(experiments[i]['created_at'])} · {experiments[i]['recommendation']['parameter']} · {experiments[i]['status']}")
    exp = experiments[exp_index]
    plan = exp.get("numeric_plan") or {}
    matched_before, matched_after = trial_defaults(plan, available) if plan.get("schema") == 2 else (None, None)
    st.write(f"**问题：** {exp['recommendation']['symptom']} · {exp['recommendation']['corner'] or '尚未指定弯道'}")
    st.write(f"**你的原话：** {exp['recommendation']['feeling'] or '未填写'}")
    st.caption("推荐依据：" + exp.get("mode", "感觉 + 数据"))
    with st.expander("回看本轮实验和起点"):
        st.write(f"**{exp['recommendation']['parameter']}** · 原值：{exp['recommendation']['current']}")
        st.write(exp["recommendation"]["direction"])
        st.write("基准：" + (exp.get("baseline_name") or "查看调整前记录／快照"))
        st.write(exp["recommendation"]["verification"])
    render_automatic_checks(store, exp)
    if plan.get("schema") == 2:
        missing = []
        if not matched_before:
            missing.append(f"原设置 {plan['current']:g} {plan['unit']}")
        if not matched_after:
            missing.append(f"调整后 {plan['target']:g} {plan['unit']}")
        if missing:
            st.info("等待可配对的记录：" + "、".join(missing) + "。同版本、同布局分别试跑并保存遥测后，工具会尝试自动匹配。")
        else:
            st.success("已自动配对调整前后记录。两份记录在可比对的设置快照中仅目标参数不同。")
    subjective_validation(store, exp)
    if not available:
        st.info("没有遥测也可以在上面保存手感反馈；之后导入前后记录即可补充数据验证。")
        return
    # Units are disjoint whole runs, preserving all error laps within each run.
    units = {}
    for r in available:
        for run_id in sorted({l["run_id"] for l in r["laps"]}):
            laps = [l for l in r["laps"] if l["run_id"] == run_id]
            units[f"{r['id']}:{run_id}"] = (r, laps)
    labels = lambda k: f"{record_label(units[k][0])} · 驾驶段 {units[k][1][0]['run_id']} · {pace_summary(units[k][1])['valid']} 有效 / {len(units[k][1])} 圈或片段"
    def preferred_run(record):
        keys = [k for k, (r, _) in units.items() if record and r["id"] == record["id"]]
        return [max(keys, key=lambda k: (pace_summary(units[k][1])["valid"], len(units[k][1])))] if keys else []

    if plan.get("schema") == 2:
        default_before, default_after = preferred_run(matched_before), preferred_run(matched_after)
    else:
        default_before = [k for k, (r, _) in units.items() if r["id"] in exp.get("before_records", [])]
        default_after = [k for k, (r, _) in units.items() if r["id"] in exp.get("candidate_after_records", [])]
    with st.expander("查看或更换对比的驾驶段"):
        selection_key = f"{exp['id']}:{','.join(default_before)}:{','.join(default_after)}"
        before_keys = st.multiselect("调整前驾驶段", list(units), default=default_before, format_func=labels, key=f"before:{selection_key}")
        after_keys = st.multiselect("调整后驾驶段", list(units), default=default_after, format_func=labels, key=f"after:{selection_key}")
    # Snapshots cannot establish per-lap settings or traffic/tyre history.
    # Do not replace missing machine evidence with a novice's checkbox.
    confirmed = conditions = False
    if not before_keys or not after_keys:
        st.caption("计时墙会在选定调整前后的遥测后显示。")
        if plan.get("schema") != 2:
            st.info("在上方选择两组驾驶段。各可比条件组前后均需至少三圈有效圈。")
        return
    if set(before_keys) & set(after_keys):
        st.error("同一个驾驶段不能同时作为调整前与调整后。")
        return
    before, after = [l for k in before_keys for l in units[k][1]], [l for k in after_keys for l in units[k][1]]
    ma, mb = units[before_keys[0]][0]["meta"], units[after_keys[0]][0]["meta"]
    inner = []
    for group_keys, base in ((before_keys, ma), (after_keys, mb)):
        for k in group_keys:
            inner.extend(compatibility(base, units[k][0]["meta"]))
    if inner:
        st.error("选中的同组驾驶段并不一致：" + "、".join(sorted(set(inner))))
        return
    sources = {is_simulated(units[k][0]["meta"]) for k in before_keys + after_keys}
    if len(sources) > 1:
        st.info("请分别比较模拟试跑和真实试跑。")
        return
    if True in sources:
        st.info("当前对比使用模拟遥测，供检查图表和流程。")
    render_timing_wall(store, exp, before, after, by_id, samples)
    result = compare_runs(ma, mb, before, after, confirmed, conditions)
    comparable = [group for group in result["groups"] if group["eligible"]]
    st.subheader("试跑观测" if comparable else result["status"])
    if len(comparable) == 1:
        st.metric("可比条件下，代表圈速变化", f"{comparable[0]['delta_s']:+.2f} 秒／圈",
                  help="负数表示调整后记录圈速更短。")
    elif comparable:
        st.write(f"找到 {len(comparable)} 组配速可对照的条件，详见下表。")
    else:
        st.write(result["conclusion"])
    st.caption("效果判断仍需更多证据。记录可以对照圈速和失误，逐圈设置、轮胎使用和交通尚未完整核实。")
    with st.expander("查看数据核对详情"):
        for blocker in result["blockers"]:
            st.write("• " + blocker)
    if result["groups"]:
        st.dataframe(result["groups"], hide_index=True, width="stretch")
    st.caption("条件组：燃油每 10 L、赛道／气温每 3°C；路面湿润等级、胎种、配重和动力限制分别匹配。边界附近可能需要更多数据，这些分组不代表环境差异已被完全消除。")
    a, b = result["before"], result["after"]
    st.dataframe([{"组别": title, "有效圈": v["valid"], "全部圈／片段": v["total"], "含失误圈／片段": v["errors"],
                   "代表圈速": seconds(v["median_s"]), "波动 IQR 秒": v["iqr_s"],
                   "方向输入变化中位数": v["steering_changes_median"]} for title, v in (("调整前", a), ("调整后", b))], hide_index=True)
    st.caption("方向输入变化包含正常转弯修正，不能直接解释为失控次数。")
    coverage = endurance_coverage(after, mb.get("fuel_capacity_l"), float(profile["stint_minutes"]))
    c1, c2, c3 = st.columns(3)
    c1.metric("高油量有效圈", coverage["high_fuel_laps"])
    c2.metric("低油量有效圈", coverage["low_fuel_laps"])
    c3.metric("最长已记录驾驶段", f"{coverage['longest_run_minutes']:.1f} 分钟")
    st.caption(coverage["message"])
    st.info("当前结果不等同于完整耐力赛验证。长段配速变化还可能来自燃油、温度、交通和驾驶状态，不能直接称为胎衰。")
    trend = [{"组别": group, "记录": l["recording_id"][:6], "驾驶段": l["run_id"], "圈号": l["lap_number"],
              "圈时秒": l["duration_s"], "起始燃油 L": l["fuel_start_l"], "有效": l["valid"]}
             for group, rows in (("前", before), ("后", after)) for l in rows]
    with st.expander("驾驶段趋势与设置差异"):
        st.dataframe(trend, hide_index=True)
        st.dataframe(setup_difference(ma, mb), hide_index=True)
        st.caption("这是文件快照差异，包含燃油和测量值；并非逐圈设置变更证明。")
    if st.button("保存本次数据对比", type="primary"):
        payload = {k: v for k, v in exp.items() if k not in {"id", "created_at"}}
        payload.update(status=result["status"], result=result,
                       before_units=before_keys, after_units=after_keys, coverage=coverage,
                       setup_confirmed=confirmed, conditions_confirmed=conditions)
        if exp.get("workflow_version") == 3:
            # Preserve legacy safety state while allowing additional observations.
            payload["status"] = exp["status"]
        store.save_experiment(payload, exp["id"])
        st.success("数据对比已保存。")


def show_archive(*, in_workflow=False):
    if not in_workflow:
        st.title("设置档案")
    st.write("保存调教快照、验证记录和你的偏好。切换基准只影响助手里的比较起点。")
    if current:
        with st.form("snapshot"):
            name = st.text_input("给当前快照取个名字", placeholder="例如：纽北 · 满油基准 · 先保留贴地感")
            st.caption(current["meta"]["setup_scope"])
            if st.form_submit_button("保存为未验证基准"):
                if not name.strip():
                    st.error("请输入名称。")
                else:
                    m = current["meta"]
                    identifier = store.save_version({"name": name.strip(), "car": car, "track_id": selected_track[0],
                       "track": m["track"], "build": m["build"], "record_id": current["id"], "setup": m["setup"],
                       "setup_flat": m["setup_flat"], "locally_validated": False, "validation_level": "尚未验证个人适配",
                       "observed_wetness": m.get("observed_wetness", []),
                       "parent_id": store.get_setting(f"active_baseline:{car}:{selected_track[0]}")})
                    store.set_setting(f"active_baseline:{car}:{selected_track[0]}", identifier)
                    st.success("基准快照已保存。")
    versions = store.versions(car, selected_track[0])
    if versions:
        selected = st.selectbox("历史版本", range(len(versions)), format_func=lambda i: f"{versions[i]['name']} · {versions[i]['validation_level']}")
        v = versions[selected]
        st.caption(f"游戏版本 {v['build']} · {local_date(v['created_at'])}")
        st.dataframe([{"参数": k, "值": str(value)} for k, value in v["setup_flat"].items()], hide_index=True, width="stretch")
        if st.button("设为当前基准／回退到此版本"):
            store.set_setting(f"active_baseline:{car}:{selected_track[0]}", v["id"])
            st.success("助手基准已切换。请在游戏内加载相应设置，助手不会覆盖 .sto。")
        try:
            snapshot = export_snapshot(v)
        except (ValueError, TypeError) as exc:
            st.error(f"无法导出设置快照。{exc}")
        else:
            st.download_button("下载可重新导入的设置快照", snapshot, "setup-snapshot.json", "application/json")
    else:
        st.info("尚无设置档案。先保存当前记录中的设置作为基准。")
    st.caption("参数资料和检查由工具处理；这里保留你的设置历史。")
    with st.expander("实验历史"):
        for e in store.experiments():
            if e["car"] == car and e["track_id"] == selected_track[0]:
                st.markdown(f"**{local_date(e['created_at'])} · {e['recommendation']['parameter']} · {e['status']}**")
                st.write(e.get("feedback") or e["recommendation"]["feeling"] or "未填写反馈")


def workflow_tracks():
    nordschleife = ("262", "nurburgring combinedshortb")
    tracks = {nordschleife: "纽博格林 · Gesamtstrecke VLN"}
    for record in records:
        meta = record["meta"]
        if meta["car"] in CAR_NAMES and not is_simulated(meta) and meta["track_id"] not in ("unknown", ""):
            label = "Sebring · International" if meta["track_id"] == "95" else meta["track"]
            tracks.setdefault((meta["track_id"], meta["track"]), label)
    if not any(track_id == "95" for track_id, _ in tracks):
        tracks[("95", "sebring")] = "Sebring · International"
    return {json.dumps(key, ensure_ascii=False): (key, label) for key, label in tracks.items()}


def garage_baseline(meta, track, installed):
    actual_build = meta.get("file_build", meta.get("build"))
    matched = bool(installed and actual_build == installed.get("build"))
    payload = {
        "workbench_car": WORKBENCH_IDS[meta["car"]],
        "context": track,
        "name": meta.get("source_name") or "本机设置快照",
        "matched": matched,
        "rows": meta.get("raw_fields", []),
        "settings": {key: str(value) for key, value in meta.get("setup_flat", {}).items()
                     if type(value) in (str, int, float)},
    }
    payload["key"] = hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    return payload


def workflow_environment(installed):
    pack = load_season()
    if installed:
        st.success(f"已读取 iRacing {installed['build']} · {Path(installed['path']).parent}")
        if installed["build"] != pack["build"]:
            st.warning(f"当前资料包已复核至 {pack['build']}。尚未复核的档位保持只读。")
    else:
        st.info("没有检测到 iRacing 安装。仍可查看手册和导入本机资料。")
    if st.button("重新读取本机安装"):
        st.session_state.pop("garage_install", None)
        st.rerun()
    with st.form("garage-custom-path"):
        preferred_path = st.text_input("自定义安装目录（可选）", help="也可填该目录里的 iRacingSim64DX11.exe 或 iRacing UI 的可执行文件路径。")
        if st.form_submit_button("读取该路径的版本"):
            path = Path(preferred_path.strip().strip('"'))
            if not path.is_absolute() or str(path).startswith(("\\\\", "//")):
                st.error("请选择本机的完整安装目录。")
            else:
                if path.name.casefold() in {"iracingsim64dx11.exe", "iracingui.exe"}:
                    path = path.parent.parent if path.parent.name.casefold() == "ui" else path.parent
                result = read_installed_build([path])
                if result is None:
                    st.error("该路径未找到可读的 iRacing 版本文件。")
                else:
                    st.session_state["garage_install"] = result
                    st.rerun()
    year, season = pack["season"].split(" S")
    if st.button(f"扫描 {pack['season']} 官方公告"):
        from scripts.scan_vehicle_season import scan_releases
        try:
            with st.spinner("核对 iRacing 官方公告…"):
                _, releases = scan_releases(year, season)
            st.session_state["garage_release_scan"] = releases
        except (OSError, ValueError) as exc:
            st.error(f"这次无法读取官方公告。{exc}")
    for release in st.session_state.get("garage_release_scan", []):
        unchanged = pack["release_text_sha256"].get(release["build"]) == release["content_sha256"]
        st.markdown(f"[{release['build']}]({release['url']}) · {'与资料包一致' if unchanged else '有更新，待复核'}")


def workflow_documents(car):
    pack = load_season()
    if st.button("核对官方手册是否更新"):
        from scripts.scan_vehicle_season import scan_manuals
        try:
            with st.spinner("读取 iRacing 官方车型手册…"):
                _, manuals = scan_manuals()
            info = manuals[car]
            reviewed = pack["cars"][car]
            unchanged = info["sha256"] == reviewed["manual_sha256"] and info["listed_url"] == reviewed["manual"]
            st.markdown(f"[官方车型手册]({info['listed_url']}) · {'与资料包一致' if unchanged else '有更新，待复核'}")
        except (OSError, ValueError) as exc:
            st.error(f"这次无法读取官方手册。{exc}")
    key = f"garage:links:{car}"
    with st.form(key, clear_on_submit=True):
        link = st.text_input("保存官方资料链接（可选）", max_chars=2048)
        if st.form_submit_button("保存链接"):
            try:
                accepted = official_url(link)
            except ValueError:
                accepted = False
            if accepted:
                links = store.get_setting(key, [])
                store.set_setting(key, list(dict.fromkeys([*links, link])))
            else:
                st.error("请输入 iRacing 的官方 HTTPS 地址。")
    for link in store.get_setting(key, []):
        st.link_button("打开保存的官方资料", link)
    show_vehicle_info(car)


def changed_garage_fields(event):
    draft = event.get("draft")
    if not isinstance(draft, dict) or not isinstance(draft.get("fields"), list) or len(draft["fields"]) > 200:
        return []
    keys = ("id", "group", "label", "zh", "base", "value")
    return [{key: field[key] for key in keys}
            for field in draft["fields"] if isinstance(field, dict) and field.get("dirty") is True
            and all(isinstance(field.get(key), str) and len(field[key]) <= 160 for key in keys)
            and field["base"] != field["value"]]


def save_garage_trial(event, car, track):
    changes = changed_garage_fields(event)
    if not changes:
        return
    name = str(event["draft"].get("baseline", ""))[:160]
    focus = st.session_state.get(f"garage-focus:{car}:{track[0]}:{track[1]}", "")
    context = {"car": car, "track_id": track[0], "track": track[1], "baseline_name": name, "garage_changes": changes}
    existing = next((e for e in store.experiments() if all(e.get(k) == v for k, v in context.items())), None)
    if not existing:
        store.save_experiment({**context, "mode": "车辆工作台", "status": "待试跑",
                               "before_records": [], "candidate_after_records": [],
                               "recommendation": {"symptom": "车辆工作台试调", "corner": focus, "feeling": "",
                                                  "parameter": "、".join(r["zh"] or r["label"] for r in changes),
                                                  "current": " / ".join(r["base"] for r in changes),
                                                  "direction": " / ".join(r["value"] for r in changes),
                                                  "verification": "先在 iRacing Garage 核对车检，再选同布局的调整前后驾驶段。"}})
    st.success("试跑记录已建立。可以保存手感，或配对调整前后的遥测。")


def workflow_exports(car, track):
    trials = [e for e in store.experiments() if e.get("garage_changes") and
              (e["car"], e["track_id"], e.get("track")) == (car, *track)]
    if not trials:
        return
    trial = st.selectbox("导出试跑记录", trials, format_func=lambda e: f"{local_date(e['created_at'])} · {e['recommendation']['parameter']}")
    rows = trial["garage_changes"]
    csv_output = io.StringIO()
    writer = csv.writer(csv_output)
    writer.writerow(["分组", "游戏字段", "基准", "调后"])
    def spreadsheet_text(value):
        return "'" + value if value.lstrip().startswith(("=", "+", "-", "@")) else value
    writer.writerows(tuple(spreadsheet_text(r[key]) for key in ("group", "label", "base", "value")) for r in rows)
    lines = [f"# {CAR_NAMES[car]} 调教试跑", track[1], trial["status"], "",
             *[f"- {r['group']} / {r['label']}   {r['base']} → {r['value']}" for r in rows], "",
             *[f"- {item['verdict']}。{item['notes']}" for item in trial.get("subjective_history", [])]]
    columns = st.columns(3)
    columns[0].download_button("改动 CSV", "\ufeff" + csv_output.getvalue(), "garage-changes.csv", "text/csv")
    columns[1].download_button("复盘 Markdown", "\n".join(lines), "garage-review.md", "text/markdown")
    columns[2].download_button("试跑资料 JSON", json.dumps(trial, ensure_ascii=False, indent=2), "garage-trial.json", "application/json")


def show_garage_workflow(start_page):
    global car, selected_track, available, current
    choices = workflow_tracks()
    installed = st.session_state.get("garage_install") or read_installed_build()
    event = render_vehicle_workbench(start_page, tracks=[{"value": value, "label": label} for value, (_, label) in choices.items()],
                                     baseline=st.session_state.get("garage_baseline"), installed=installed)
    event = event if isinstance(event, dict) else {}
    step = event.get("page", start_page)
    garage_car = event.get("car", "porsche")
    track_key = event.get("track", "general")
    car = next((identifier for identifier, alias in WORKBENCH_IDS.items() if alias == garage_car), None)
    if car is None or type(step) is not int or step not in range(7) or not isinstance(track_key, str):
        return
    if step == 0:
        workflow_environment(installed)
        return
    if step == 1:
        workflow_documents(car)
        return
    if step == 3:
        return
    if track_key not in choices:
        if step == 2:
            st.info("在上方选择实际赛道布局。也可先导入 .ibt，识别后会补进赛道列表。")
            available, current = [], None
            render_telemetry_intake(in_workflow=True)
            return
        st.info("本次仍是通用预览。回到「选择赛前基准」选定实际布局后可读取相应记录。")
        return
    selected_track = choices[track_key][0]
    focus_key = f"garage-focus:{car}:{selected_track[0]}:{selected_track[1]}"
    scope = f"{car}:{track_key}"
    coach_context = f"{CAR_NAMES[car]} · {choices[track_key][1]}"
    available = [r for r in records if (r["meta"]["car"], r["meta"]["track_id"], r["meta"]["track"]) == (car, *selected_track)]
    current = (by_id[analysis_selection("本次驾驶记录", [r["id"] for r in available],
                                       key=f"garage-record:{car}:{track_key}", format_func=lambda x: record_label(by_id[x]))]
               if available else None)
    if step == 2:
        render_telemetry_intake(in_workflow=True)
        meta, source = choose_baseline(store, current, car, selected_track)
        if meta and meta.get("setup_flat") and not is_simulated(meta) and st.button("在车辆工作台使用这份基准"):
            st.session_state["garage_baseline"] = garage_baseline(meta, track_key, installed)
            st.rerun()
        active = st.session_state.get("garage_baseline")
        if active and (active["context"], active["workbench_car"]) == (track_key, garage_car):
            st.success(f"工作台基准已选定 · {active['name']}")
            if st.button("恢复工作台示例基准"):
                st.session_state.pop("garage_baseline")
                st.rerun()
        mode = st.radio("推荐依据", ["凭感觉", "凭数据", "感觉 + 数据"], horizontal=True)
        render_guidance(store, current, car, selected_track, profile, mode, meta, source)
        render_coach(f"prepare:{scope}", coach_context + f"\n建议依据 · {mode}")
    elif step == 4:
        st.text_input("本次重点弯道（可选）", key=f"input:{focus_key}",
                      value=st.session_state.get(focus_key, ""), max_chars=120)
        st.session_state[focus_key] = st.session_state[f"input:{focus_key}"]
        render_telemetry_intake(in_workflow=True)
        show_corners(in_workflow=True)
    elif step == 5:
        if event.get("action") == "trial":
            save_garage_trial(event, car, selected_track)
        render_telemetry_intake(in_workflow=True)
        show_validation(in_workflow=True)
        trial = next((e for e in store.experiments() if e.get("garage_changes") and
                      (e["car"], e["track_id"], e.get("track")) == (car, *selected_track)), None)
        if trial:
            for field in trial["garage_changes"]:
                coach_context += f"\n{field['group']} / {field['label']}  {field['base']} → {field['value']}"
            for feedback in trial.get("subjective_history", [])[-1:]:
                coach_context += f"\n手感记录 · {feedback['verdict']}。{feedback['notes'][:300]}"
            result = trial.get("result")
            if result:
                coach_context += f"\n本机对比观测 · {result.get('conclusion', '')}"
        render_coach(f"trial:{scope}", coach_context)
    elif step == 6:
        workflow_exports(car, selected_track)
        show_archive(in_workflow=True)


{"调教流程": lambda: show_garage_workflow(0),
 "车辆工作台": lambda: show_garage_workflow(3), "赛前工作台": show_plan, "驾驶记录": show_data, "弯道与参考圈": show_corners,
 "试跑验证": show_validation, "设置档案": show_archive, "赛事报名": show_registration,
 "参数与搭配": lambda: render_knowledge(store, current, car, selected_track), "车辆资料": show_vehicle_info}[page]()
