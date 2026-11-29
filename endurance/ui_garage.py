"""Mount the local vehicle workbench in the setup assistant."""

from math import isfinite
from pathlib import Path

import plotly.graph_objects as go
from plotly.subplots import make_subplots
from polars.exceptions import PolarsError
import streamlit as st
from streamlit.components.v1 import declare_component

from endurance.analysis import distance_trace, lap_frame
from endurance.ibt import is_simulated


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
    channels = [("speed_kph", "速度 km/h", 1), ("brake", "刹车 %", 100), ("throttle", "油门 %", 100)]
    channels = [channel for channel in channels if all(channel[0] in trace for trace in traces)]
    if not channels:
        st.info("这组参考圈没有可共同绘制的速度、刹车或油门通道。")
        return
    fig = make_subplots(rows=len(channels), cols=1, shared_xaxes=True, vertical_spacing=.08)
    for row, (key, title, scale) in enumerate(channels, 1):
        for i, (trace, label) in enumerate(zip(traces, labels, strict=True)):
            fig.add_scatter(x=trace["distance_m"], y=trace[key] * scale, mode="lines",
                            name=label, legendgroup=label, showlegend=row == 1,
                            line={"color": ("#a77bff", "#7fdcce")[i]}, row=row, col=1)
        fig.update_yaxes(title_text=title, row=row, col=1)
    fig.update_xaxes(title_text="沿圈距离（m）", row=len(channels), col=1)
    fig.update_layout(height=140 * len(channels) + 75, hovermode="x unified", margin=dict(l=8, r=8, t=12, b=12))
    st.plotly_chart(fig, width="stretch")


def _show_reference(records, load_samples):
    real = [r for r in records if not is_simulated(r["meta"])]
    valid = [[lap for lap in r["laps"] if lap["valid"] and lap["duration_s"] is not None] for r in real]
    title = f"本机真实参考圈 · {len(real)} 份记录 / {sum(map(len, valid))} 个有效圈"
    # Keep sample I/O and curve rendering off the initial workbench load.
    panel = st.expander(title, key="garage-real-reference", on_change="rerun")
    if not panel.open:
        return
    with panel:
        options = {r["id"]: (r, laps) for r, laps in zip(real, valid, strict=True) if laps}
        if not options:
            st.info("还没有可用的真实完整圈。导入 .ibt 或跑完一圈后刷新记录。")
            return
        def priority(record_id):
            r, laps = options[record_id]
            meta = r["meta"]
            return meta["car"] in {"ferrari296gt3", "porsche992rgt3"}, len(laps) >= 2, meta["start_utc"]

        def label(record_id):
            r, laps = options[record_id]
            m = r["meta"]
            return (f"{m['car_name']} · {m.get('track_name') or m['track']} {m.get('track_config') or ''}"
                    f" · {m['start_utc'][:10]} · {len(laps)} 圈 · 最快 {_lap_time(min(l['duration_s'] for l in laps))}")

        selected = st.selectbox("本机驾驶记录", sorted(options, key=priority, reverse=True), format_func=label,
                                key="garage-reference-record")
        record, laps = options[selected]
        meta = record["meta"]
        laps = sorted(laps, key=lambda lap: lap["duration_s"])[:2]
        try:
            data = load_samples(record)
            frames = [lap_frame(data, lap["lap_id"]) for lap in laps]
        except (OSError, ValueError, PolarsError):
            st.error("这份记录的遥测样本无法读取，请检查文件或选择其他记录。")
            return
        labels = [_lap_time(lap["duration_s"]) + (" · 参考圈" if i == 0 else " · 对照圈")
                  for i, lap in enumerate(laps)]
        st.caption(f"真实 .ibt · 布局 {meta['track_id']} · iRacing {meta['build']} · 车内读数按各圈遥测统计")
        st.table([{
            "圈时": label, "起始油量": _condition(lap.get("fuel_start_l"), "L"),
            "赛道温度": _condition(lap.get("track_temp_c"), "°C"),
            "车内刹车比 %": _recorded_dial(frame, "dcBrakeBias", ".3f"),
            "ABS": _recorded_dial(frame, "dcABS", "g"),
            "TC": _recorded_dial(frame, "dcTractionControl", "g"),
        } for label, lap, frame in zip(labels, laps, frames, strict=True)])
        if len(laps) > 1:
            delta = laps[1]["duration_s"] - laps[0]["duration_s"]
            st.caption(f"圈时差 {delta:.3f} 秒。两圈来自同一记录，仍需核对油量、环境和设置后才能判断改动效果。")
        st.caption("车内读数可用于回看本圈。Garage 的上一档和下一档需要独立的档位依据。")
        _plot_reference(frames, labels, meta.get("track_length_m") or float("inf"))


def render_vehicle_workbench(records, load_samples):
    _show_reference(records, load_samples)
    garage = declare_component("vehicle_garage", path=ASSETS)
    garage(key="vehicle_garage")
