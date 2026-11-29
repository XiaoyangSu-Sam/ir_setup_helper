"""Workbench styling for Streamlit and the telemetry figures."""
from base64 import b64encode
from functools import cache
from pathlib import Path

import streamlit as st


ASSETS = Path(__file__).with_name("ui_assets")
INK = "#e9f0ee"
PANEL = "#131e1f"
CANVAS = "#0a1112"
RULE = "#324341"
CURRENT = "#71e3d9"
REFERENCE = "#8fc9ee"
WARNING = "#f1d68f"


@cache
def display_font():
    font = b64encode((ASSETS / "garage" / "Rajdhani-SemiBold.ttf").read_bytes()).decode("ascii")
    return f"@font-face {{font-family:SwRaj;src:url(data:font/ttf;base64,{font}) format('truetype');font-weight:600;font-display:swap;}}"


@cache
def app_css():
    return f"<style>{display_font()}\n{(ASSETS / 'workbench.css').read_text(encoding='utf-8')}</style>"


def show_chart(fig):
    fig.update_layout(
        template="plotly_dark",
        paper_bgcolor=PANEL,
        plot_bgcolor=CANVAS,
        font=dict(family="Segoe UI, Microsoft YaHei UI, sans-serif", color=INK, size=12),
        hoverlabel=dict(bgcolor=PANEL, bordercolor=RULE, font_color=INK),
    )
    fig.update_xaxes(gridcolor=RULE, zerolinecolor=RULE)
    fig.update_yaxes(gridcolor=RULE, zerolinecolor=RULE)
    st.plotly_chart(fig, width="stretch", theme=None)
