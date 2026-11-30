"""Versioned, reviewed vehicle information shipped with each tool release."""

from functools import cache
import json
import re
from urllib.parse import urlsplit

from endurance.game_version import normalize_build
from endurance.paths import ROOT

CAR_NAMES = {
    "ferrari296gt3": "Ferrari 296 GT3",
    "porsche992rgt3": "Porsche 911 GT3 R (992)",
}
WORKBENCH_IDS = {"ferrari296gt3": "ferrari", "porsche992rgt3": "porsche"}
FIELD_NAMES = {
    "type": "Tire type · 胎型",
    "throttle": "Throttle shape · 油门响应",
    "pads": "Brake pads · 刹车片",
    "gear": "Gear stack · 齿比组",
    "abs": "ABS",
    "tc": "Traction Control · 牵引力控制",
    "bias": "Brake pressure bias · 刹车比",
}
SEASON_PATH = ROOT / "config" / "vehicle_season.json"
SHA256 = re.compile(r"[a-f0-9]{64}")
CHANGE_LEVELS = {"major": "重点复核", "limited": "小幅改动", "unknown": "幅度未公布"}


def official_url(value):
    parts = urlsplit(value)
    return (parts.scheme == "https" and parts.hostname in {"support.iracing.com", "www.iracing.com", "s100.iracing.com"}
            and parts.netloc == parts.hostname)


def validate_season(pack):
    if pack["schema"] != 1 or pack["class"] != "GT3" or set(pack["cars"]) != set(CAR_NAMES):
        raise ValueError("赛季资料的车型范围或格式无效。")
    if not normalize_build(pack["build"]):
        raise ValueError("赛季资料缺少有效的模拟器版本。")
    release_sources = pack["releases"]
    if pack["build"] not in release_sources or any(
        not normalize_build(build) or not official_url(url) for build, url in release_sources.items()
    ):
        raise ValueError("赛季资料缺少对应的官方公告。")
    release_fingerprints = pack["release_text_sha256"]
    if set(release_fingerprints) != set(release_sources) or any(
        not SHA256.fullmatch(value) for value in release_fingerprints.values()
    ):
        raise ValueError("官方公告复核记录缺少正文校验值。")
    for data in pack["cars"].values():
        if not normalize_build(data["component"]) or not official_url(data["manual"]):
            raise ValueError("车辆包版本或官方手册地址无效。")
        if not SHA256.fullmatch(data["manual_sha256"]):
            raise ValueError("官方手册复核记录缺少文件校验值。")
        if set(data["rules"]) & set(data["pending"]):
            raise ValueError("待复核参数不能同时开放档位。")
        for change in (*pack["shared"], *data["changes"]):
            if change["build"] not in release_sources:
                raise ValueError("更新摘要必须对应一条官方公告。")
            if change["level"] not in CHANGE_LEVELS or not change["title"] or not change["text"]:
                raise ValueError("更新摘要缺少已复核的改动级别或说明。")
            fields = change["fields"]
            if not isinstance(fields, list) or any(not re.fullmatch(r"[a-zA-Z0-9]+", field) for field in fields):
                raise ValueError("更新摘要缺少可识别的工作台字段。")
        for entry in (*pack["tech"], *data["tech"]):
            if not entry["title"] or not entry["text"] or not official_url(entry["url"]):
                raise ValueError("车检资料必须链接到官方来源。")
        for rule in data["rules"].values():
            values = rule["values"]
            if len(values) < 2 or any(not isinstance(v, str) or not v.strip() for v in values) or len(set(values)) != len(values):
                raise ValueError("档位必须至少包含两个不同的有序值。")
            if rule["basis"] not in {"manual", "garage"} or not official_url(rule["url"]) or not rule["note"]:
                raise ValueError("启用档位需要官方来源与复核说明。")
            if not isinstance(rule.get("dry", False), bool):
                raise ValueError("档位缺少可识别的干胎适用条件。")
    return pack


@cache
def load_season():
    return validate_season(json.loads(SEASON_PATH.read_text(encoding="utf-8")))


def compare_review_sources(pack, draft):
    previous = pack["release_text_sha256"]
    scanned = {entry["build"]: entry["content_sha256"] for entry in draft["release_notes"]}
    new = sorted(scanned.keys() - previous.keys())
    missing = sorted(previous.keys() - scanned.keys()) if draft["season"] == pack["season"] else []
    changed = sorted(build for build in previous.keys() & scanned.keys() if previous[build] != scanned[build])
    manuals = [
        car for car, official in pack["cars"].items()
        if draft["manuals"][car]["sha256"] != official["manual_sha256"]
        or draft["manuals"][car]["listed_url"] != official["manual"]
    ]
    return {
        "published_season": pack["season"],
        "published_build": pack["build"],
        "new_releases": new,
        "missing_releases": missing,
        "updated_releases": changed,
        "updated_manuals": manuals,
    }


def vehicle_status(pack, installed, car):
    if not installed or not installed.get("build"):
        return "未读到模拟器版本，档位只读"
    if installed["build"] != pack["build"]:
        return f"本机模拟器 {installed['build']}，该版本的档位待复核"
    version = installed.get("car_components", {}).get(car, {}).get("build")
    if version != pack["cars"][car]["component"]:
        return f"车辆包 {version or '未识别'}，该版本的档位待复核"
    return None


def workbench_season(pack, installed):
    result = {}
    for car, data in pack["cars"].items():
        problem = vehicle_status(pack, installed, car)
        result[WORKBENCH_IDS[car]] = {
            "notice": problem or f"{pack['season']} · 当前版本匹配",
            "blocked": problem,
            "rules": {} if problem else data["rules"],
            "pending": data["pending"],
            "notes_status": data["notes_status"],
            "season": pack["season"],
            "changes": [
                {**change, "url": pack["releases"][change["build"]], "label": CHANGE_LEVELS[change["level"]]}
                for change in (*data["changes"], *pack["shared"])
            ],
            "tech": [*pack["tech"], *data["tech"]],
        }
    return result
