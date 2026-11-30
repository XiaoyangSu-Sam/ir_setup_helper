"""Mount the local vehicle workbench in the setup assistant."""

from pathlib import Path
import hashlib
import json

from streamlit.components.v1 import declare_component

from endurance.game_version import read_installed_build
from endurance.vehicle_season import load_season, workbench_season


ASSETS = Path(__file__).resolve().with_name("ui_assets") / "garage"


def render_vehicle_workbench(start_page=3, *, tracks=None, baseline=None, installed=None):
    if installed is None:
        installed = read_installed_build()
    pack = load_season()
    profile = workbench_season(pack, installed)
    stamp = hashlib.sha256(json.dumps(profile, sort_keys=True).encode()).hexdigest()[:12]
    garage = declare_component("vehicle_garage", path=ASSETS)
    return garage(key=f"vehicle_garage:{stamp}:{start_page}", season_profile=profile, start_page=start_page,
                  installation={"path": str(Path(installed["path"]).parent), "build": installed["build"]} if installed else {},
                  season=pack["season"], tracks=tracks or [], baseline=baseline)
