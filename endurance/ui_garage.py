"""Mount the local vehicle workbench in the setup assistant."""

from pathlib import Path

from streamlit.components.v1 import declare_component


ASSETS = Path(__file__).resolve().with_name("ui_assets") / "garage"


def render_vehicle_workbench():
    garage = declare_component("vehicle_garage", path=ASSETS)
    garage(key="vehicle_garage")
