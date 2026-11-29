"""Mount the local vehicle workbench in the setup assistant."""

from pathlib import Path
import hashlib
import json

from streamlit.components.v1 import declare_component

from endurance.game_version import read_installed_build
from endurance.vehicle_season import load_season, workbench_season


ASSETS = Path(__file__).resolve().with_name("ui_assets") / "garage"


def render_vehicle_workbench():
    profile = workbench_season(load_season(), read_installed_build())
    stamp = hashlib.sha256(json.dumps(profile, sort_keys=True).encode()).hexdigest()[:12]
    garage = declare_component("vehicle_garage", path=ASSETS)
    garage(key=f"vehicle_garage:{stamp}", season_profile=profile)
