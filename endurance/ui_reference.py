"""Whole-lap telemetry and the Sebring timing demonstration."""

from math import isfinite
from pathlib import Path

import plotly.graph_objects as go
from plotly.subplots import make_subplots
from polars.exceptions import PolarsError
import streamlit as st
from endurance.analysis import compatibility, distance_trace, lap_frame
from endurance.ibt import is_simulated
from endurance.ui_theme import CURRENT, REFERENCE, display_font, show_chart


ASSETS = Path(__file__).resolve().with_name("ui_assets") / "garage"


def _lap_time(value):
    ms = round(value * 1000)
    minutes, ms = divmod(ms, 60000)
    return f"{minutes}:{ms / 1000:06.3f}"


def _recorded_dial(frame, channel, spec):
    if channel not in frame.columns:
        return "未记录"
    values = sorted({format(n, spec) for n in frame[channel].drop_nulls().unique().to_list() if isfinite(n)}, key=float)
    return " / ".join(values) if values else "未记录"


def _condition(value, unit):
    return "未记录" if value is None else f"{value:.1f} {unit}"


def _plot_reference(frames, labels, length):
    try:
        lo = max(0, *(frame["distance_m"].min() for frame in frames))
        hi = min(length, *(frame["distance_m"].max() for frame in frames))
        traces = [distance_trace(frame, lo, hi, points=800) for frame in frames]
    except (KeyError, TypeError, ValueError, PolarsError) as exc:
        st.info(f"这组记录的距离曲线不可对齐。{exc}")
        return
    channels = [("speed_kph", "速度 km/h", 1), ("brake", "刹车 %", 100), ("throttle", "油门 %", 100),
                ("steering_deg", "方向盘 °", 1)]
    channels = [channel for channel in channels if all(channel[0] in trace for trace in traces)]
    if not channels:
        st.info("这组参考圈没有可共同绘制的驾驶通道。")
        return
    fig = make_subplots(rows=len(channels), cols=1, shared_xaxes=True, vertical_spacing=.08)
    for row, (key, title, scale) in enumerate(channels, 1):
        for i, (trace, label) in enumerate(zip(traces, labels, strict=True)):
            fig.add_scatter(x=trace["distance_m"], y=trace[key] * scale, mode="lines",
                            name=label, legendgroup=label, showlegend=row == 1,
                            line={"color": (CURRENT, REFERENCE)[i], "dash": "solid" if i == 0 else "dash"},
                            row=row, col=1)
        fig.update_yaxes(title_text=title, row=row, col=1)
    fig.update_xaxes(title_text="沿圈距离（m）", row=len(channels), col=1)
    fig.update_layout(height=140 * len(channels) + 75, hovermode="x unified",
                      legend=dict(orientation="h", x=0, y=1.02),
                      margin=dict(l=8, r=8, t=40, b=20))
    show_chart(fig)


def render_full_lap(records, load_samples):
    real = [r for r in records if not is_simulated(r["meta"])]
    laps_by_id = {
        r["id"]: sorted((lap for lap in r["laps"] if lap["valid"] and lap["duration_s"] is not None),
                        key=lambda lap: lap["duration_s"])
        for r in real
    }
    st.caption(f"本机真实参考圈 · {len(real)} 份记录 / {sum(map(len, laps_by_id.values()))} 个有效圈")
    options = {r["id"]: r for r in real if laps_by_id[r["id"]]}
    if not options:
        st.info("还没有可用的真实完整圈。可以从赛前工作台导入 .ibt。")
        return

    def priority(record_id):
        meta = options[record_id]["meta"]
        return meta["car"] in {"ferrari296gt3", "porsche992rgt3"}, len(laps_by_id[record_id]) >= 2, meta["start_utc"]

    def record_label(record_id):
        meta, laps = options[record_id]["meta"], laps_by_id[record_id]
        return (
            f"{meta['car_name']} · {meta.get('track_name') or meta['track']} {meta.get('track_config') or ''}"
            f" · {meta['start_utc'][:10]} · {len(laps)} 圈 · 最快 {_lap_time(laps[0]['duration_s'])}"
        )

    selected = st.selectbox("本机驾驶记录", sorted(options, key=priority, reverse=True),
                            format_func=record_label, key="full-lap-record")
    record = options[selected]
    meta = record["meta"]
    own = st.selectbox("本圈", laps_by_id[selected], format_func=_lap_label, key=f"full-lap-own:{selected}")
    scope = ("car", "track_id", "track")
    references = [
        record_id for record_id, ref in options.items()
        if all(meta[key] == ref["meta"][key] for key in scope)
        and (record_id != selected or len(laps_by_id[record_id]) > 1)
    ]
    ref_id = st.selectbox("参考遥测记录", [None, *references],
                          index=references.index(selected) + 1 if selected in references else 0,
                          format_func=lambda rid: "仅看本圈" if rid is None else record_label(rid),
                          key=f"full-lap-ref:{selected}")
    pairs = [(record, own)]
    if ref_id is not None:
        lap = st.selectbox("参考圈", [lap for lap in laps_by_id[ref_id]
                                    if ref_id != selected or lap["lap_id"] != own["lap_id"]],
                           format_func=_lap_label, key=f"full-lap-other:{ref_id}:{own['lap_id']}")
        pairs.append((options[ref_id], lap))
        differences = compatibility(meta, options[ref_id]["meta"])
        if differences:
            st.warning("参考条件不同 · " + "、".join(differences))
    try:
        frames = [lap_frame(load_samples(r), lap["lap_id"]) for r, lap in pairs]
    except (OSError, ValueError, PolarsError):
        st.error("这份记录的遥测样本无法读取，请选择其他记录。")
        return
    labels = [_lap_time(lap["duration_s"]) + (" · 本圈" if i == 0 else " · 参考圈")
              for i, (_, lap) in enumerate(pairs)]
    st.caption(f"真实 .ibt · 布局 {meta['track_id']} · iRacing {meta['build']} · 车内读数按各圈遥测统计")
    st.table([{
        "圈时": label, "起始油量": _condition(lap.get("fuel_start_l"), "L"),
        "赛道温度": _condition(lap.get("track_temp_c"), "°C"),
        "车内刹车比 %": _recorded_dial(frame, "dcBrakeBias", ".3f"),
        "ABS": _recorded_dial(frame, "dcABS", "g"),
        "TC": _recorded_dial(frame, "dcTractionControl", "g"),
    } for label, (_, lap), frame in zip(labels, pairs, frames, strict=True)])
    if len(pairs) == 2:
        delta = pairs[0][1]["duration_s"] - pairs[1][1]["duration_s"]
        st.caption(f"本圈相对参考圈 {delta:+.3f} 秒。判断调教效果前，先核对油量、环境和设置。")
    _plot_reference(frames, labels, meta.get("track_length_m") or float("inf"))


def _lap_label(lap):
    return f"游戏圈 {lap['lap_number']} · {_lap_time(lap['duration_s'])} · 片段 {lap['lap_id']}"


def render_timing_demo():
    markup = (ASSETS / "timing-demo.html").read_text(encoding="utf-8")
    css = (ASSETS / "dashboard.css").read_text(encoding="utf-8").split("\n", 1)[1]
    script = (ASSETS / "timing-demo.js").read_text(encoding="utf-8")
    st.caption("Sebring 国际布局 · 模拟圈时、速度与示意分段")
    st.iframe(f"<style>{display_font()}\n{css}</style>{markup}<script>{script}</script>", height="content",
              alt="Sebring 对比示例，含赛道图、分段及弯中速度")
