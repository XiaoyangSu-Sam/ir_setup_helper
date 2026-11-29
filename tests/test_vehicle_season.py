from copy import deepcopy

import pytest

from endurance.game_version import read_installed_build
from endurance.vehicle_season import compare_review_sources, load_season, validate_season, workbench_season


def test_bundled_season_reads_both_installed_components_and_scopes_rules(tmp_path):
    pack = load_season()
    (tmp_path / "version_system.txt").write_text(pack["build"], encoding="utf-8")
    for car, article in pack["cars"].items():
        component = tmp_path / "cars" / car
        component.mkdir(parents=True)
        (component / "version.txt").write_text(article["component"], encoding="utf-8")

    profile = workbench_season(pack, read_installed_build([tmp_path]))
    assert not profile["porsche"]["blocked"]
    assert profile["porsche"]["rules"]["gear"]["values"] == ["Short Stack", "FIA", "Daytona"]
    assert "abs" not in profile["porsche"]["rules"]
    assert "tc" in profile["ferrari"]["pending"] and "tc" not in profile["ferrari"]["rules"]

    (tmp_path / "cars/porsche992rgt3/version.txt").write_text("2027.01.01.01", encoding="utf-8")
    profile = workbench_season(pack, read_installed_build([tmp_path]))
    assert not profile["porsche"]["rules"] and profile["ferrari"]["rules"]

    (tmp_path / "version_system.txt").write_text("2027.01.01.01", encoding="utf-8")
    profiles = workbench_season(pack, read_installed_build([tmp_path]))
    assert all(not profile["rules"] for profile in profiles.values())
    assert all("未读到" in profile["notice"] for profile in workbench_season(pack, None).values())


def test_pack_rejects_pending_rules_and_unofficial_sources():
    candidate = deepcopy(load_season())
    ferrari = candidate["cars"]["ferrari296gt3"]
    ferrari["rules"]["tc"] = ferrari["rules"]["throttle"]
    with pytest.raises(ValueError, match="待复核"):
        validate_season(candidate)
    candidate = deepcopy(load_season())
    candidate["cars"]["ferrari296gt3"]["manual"] = "https://www.iracing.com.example.org/car.pdf"
    with pytest.raises(ValueError, match="官方手册"):
        validate_season(candidate)


def test_compare_scanned_sources_identifies_document_edits_and_missing_updates():
    pack = load_season()
    draft = {
        "season": pack["season"],
        "release_notes": [
            {"build": build, "content_sha256": digest}
            for build, digest in pack["release_text_sha256"].items()
        ],
        "manuals": {
            car: {"sha256": info["manual_sha256"], "listed_url": info["manual"]}
            for car, info in pack["cars"].items()
        },
    }
    assert compare_review_sources(pack, draft)["updated_manuals"] == []
    del draft["release_notes"][1]
    draft["release_notes"][0]["content_sha256"] = "0" * 64
    draft["release_notes"].append({"build": "2026.11.30.01", "content_sha256": "0" * 64})
    draft["manuals"]["ferrari296gt3"]["sha256"] = "0" * 64
    result = compare_review_sources(pack, draft)
    assert result["updated_releases"] == ["2026.09.09.01"]
    assert result["new_releases"] == ["2026.11.30.01"]
    assert result["missing_releases"] == ["2026.09.11.01"]
    assert result["updated_manuals"] == ["ferrari296gt3"]
