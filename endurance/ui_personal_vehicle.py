"""Player-supplied sources and one-step trials kept in the local data library."""

from decimal import Decimal
from hashlib import sha256
import os
import re
import unicodedata
from uuid import uuid4

import streamlit as st

from endurance.game_version import normalize_build
from endurance.storage import now


CARS = {"ferrari296gt3", "porsche992rgt3"}
UPLOAD_MB = 10
FIELDS = {
    "left_front_height": ("左前车高 / Left Front · Ride Height", " mm", " mm"),
    "right_front_height": ("右前车高 / Right Front · Ride Height", " mm", " mm"),
    "left_front_camber": ("左前外倾角 / Left Front · Camber", "°", "°"),
    "right_front_camber": ("右前外倾角 / Right Front · Camber", "°", "°"),
    "brake_bias": ("前制动分配 / Brake Bias", "%", " 个百分点"),
    "rear_wing": ("尾翼角度 / Rear Wing Angle", "°", "°"),
}


def _document_key(car):
    if car not in CARS:
        raise ValueError("请选择支持的车型。")
    return f"personal_vehicle:documents:{car}"


def _document_suffix(name, content, car):
    suffix = name.rsplit(".", 1)[-1].lower()
    if "." not in name or suffix not in {"pdf", "txt", "html", "htm"}:
        raise ValueError("请选择 PDF、TXT 或 Garage 导出的 HTM／HTML。")
    if not content or len(content) > UPLOAD_MB * 1024 * 1024:
        raise ValueError(f"资料为空，或文件超过 {UPLOAD_MB} MB。")
    if suffix == "pdf":
        if not re.match(rb"%PDF-(?:1\.[0-7]|2\.0)(?:\r\n?|\n)", content):
            raise ValueError("文件缺少 PDF 文件头，请检查原始资料。")
        return ".pdf"

    try:
        if content.startswith((b"\xff\xfe", b"\xfe\xff")):
            source = content.decode("utf-16")
        else:
            source = content.decode("utf-8-sig")
    except UnicodeError:
        if suffix == "txt":
            raise ValueError("TXT 请保存为 UTF-8 或带 BOM 的 UTF-16。") from None
        try:
            source = content.decode("cp1252")
        except UnicodeError:
            raise ValueError("无法读取 Garage 导出的文本编码。") from None
    if not source.strip() or re.search(r"[\x00-\x08\x0b\x0e-\x1f\x7f-\x9f]", source):
        raise ValueError("资料包含无效的文本内容。")
    if suffix == "txt":
        return ".txt"

    header = source[:4096].casefold()
    if (not re.match(r"\s*(?:<!doctype\s+html\b[^>]*>\s*)?<html(?:\s|>)", header)
            or "iracing.com motorsport simulations car setup" not in header):
        raise ValueError("请选择 iRacing Garage 的原始 Export 文件。")
    stated_car = re.search(r"\b([a-z0-9_]+)\s+setup\s*:", header)
    if stated_car and stated_car[1] != car:
        raise ValueError("Garage 导出内的车型与所选车型不同。")
    return ".htm"


def save_document(store, car, filename, content):
    key = _document_key(car)
    original = re.split(r"[/\\]", filename)[-1]
    suffix = _document_suffix(original, content, car)
    label = "".join(char for char in original if not unicodedata.category(char).startswith("C"))
    label = re.sub(r'[<>:"|?*]', "_", label).strip()
    if len(label) > 120:
        label = label[:116] + suffix
    digest = sha256(content).hexdigest()
    folder = store.root / "personal_vehicle" / car
    with store.lock:
        documents = store.get_setting(key, {})
        existing = documents.get(digest)
        path = folder / (digest + (existing["suffix"] if existing else suffix))
        if not path.is_file():
            folder.mkdir(parents=True, exist_ok=True)
            partial = folder / f".{uuid4().hex}.partial"
            try:
                partial.write_bytes(content)
                os.replace(partial, path)
            finally:
                partial.unlink(missing_ok=True)
        if existing is None:
            documents[digest] = {"id": digest, "name": label, "suffix": suffix, "created_at": now()}
            store.set_setting(key, documents)
        return documents[digest]


def _readout(value):
    value = value.strip()
    if not re.fullmatch(r"[+-]?(?:[0-9]{1,4}(?:\.[0-9]{1,4})?|\.[0-9]{1,4})", value):
        raise ValueError("请填写纯数字，最多保留四位小数。")
    return Decimal(value)


def save_trial(store, car, build, document_id, field, current, readout, reference, installed=None,
               *, input_kind="adjacent", direction="increase"):
    documents_key = _document_key(car)
    build = normalize_build(build)
    if not build:
        raise ValueError("请填写完整的 iRacing Build，例如 2026.11.02.01。")
    if field not in FIELDS:
        raise ValueError("请选择要试算的 Garage 参数。")
    reference = reference.strip()
    if not reference or len(reference) > 160 or any(unicodedata.category(c).startswith("C") for c in reference):
        raise ValueError("请填写资料的页码、章节或 Garage 分组，限 160 字。")
    current = _readout(current)
    readout = _readout(readout)
    if input_kind == "step" and direction in {"increase", "decrease"}:
        if readout <= 0:
            raise ValueError("单档步长须大于 0。用调整方向选择增加或减少。")
        delta = readout if direction == "increase" else -readout
        adjacent = current + delta
    elif input_kind == "adjacent":
        adjacent, delta = readout, readout - current
    else:
        raise ValueError("请选一种资料读数和对应的调整方向。")
    if delta == 0:
        raise ValueError("当前值与相邻一档的值必须不同。")
    if field == "brake_bias" and not (0 <= current <= 100 and 0 <= adjacent <= 100):
        raise ValueError("制动分配的百分比须介于 0% 和 100% 之间。")

    installation = installed or {}
    local_build = build == normalize_build(installation.get("build"))
    component = installation.get("car_components", {}).get(car, {}).get("build") if local_build else None
    trial = {"document_id": document_id, "reference": reference, "field": field,
             "input_kind": input_kind, "readout": format(readout, "f"),
             "current": format(current, "f"), "adjacent": format(adjacent, "f"),
             "delta": format(delta, "f"), "car_component_build": normalize_build(component)}
    key = f"personal_vehicle:drafts:{car}:{build}"
    with store.lock:
        if document_id not in store.get_setting(documents_key, {}):
            raise ValueError("请先为该车型保存并选择一份资料。")
        trials = store.get_setting(key, [])
        if trial not in trials:
            store.set_setting(key, [trial, *trials])


def render_personal_vehicle(store, car, installed):
    prefix = f"personal-vehicle:{car}"
    with st.expander("我的车辆资料"):
        st.caption("资料保存在本机。自定义试算只在这里显示。实际使用前，请在对应版本的 Garage 核对并完成本场车检。")
        upload = st.file_uploader("选择车型资料", type=["pdf", "txt", "htm", "html"],
                                  key=f"{prefix}:upload", max_upload_size=UPLOAD_MB)
        if st.button("保存到我的资料", key=f"{prefix}:save-document", disabled=upload is None):
            try:
                document = save_document(store, car, upload.name, upload.getvalue())
                st.session_state[f"{prefix}:source"] = document["id"]
                st.success("资料已保存到本机。")
            except ValueError as exc:
                st.error(str(exc))
            except OSError:
                st.error("无法写入本机资料目录。")

        documents = store.get_setting(_document_key(car), {})
        if not documents:
            return
        st.subheader("自定义试算")
        source = st.selectbox("资料来源", list(reversed(documents)),
                              format_func=lambda digest: f"{documents[digest]['name']} · {digest[:8]}",
                              key=f"{prefix}:source")
        local_build = normalize_build((installed or {}).get("build")) or ""
        target = st.text_input("目标 iRacing Build", value=local_build, placeholder="2026.11.02.01",
                               max_chars=24, key=f"{prefix}:target:{local_build}",
                               help="默认填入检测到的本机安装版本。旧版资料请填写需要复核的历史 Build。")
        build = normalize_build(target)
        if not build:
            st.caption("填写完整的目标 Build 后即可录入单档步长或相邻档位。")
            return
        scope = f"{prefix}:{build}"
        field = st.selectbox("Garage 参数", list(FIELDS), format_func=lambda option: FIELDS[option][0],
                             key=f"{scope}:field")
        _, unit, delta_unit = FIELDS[field]
        kinds = {"step": "单档步长", "adjacent": "两个相邻档位"}
        mode = st.radio("资料提供的是", list(kinds), format_func=kinds.get, horizontal=True, key=f"{scope}:mode")
        form = f"{scope}:{source}:{field}:{mode}"
        with st.form(form, clear_on_submit=False):
            left, right = st.columns(2)
            current = left.text_input(f"当前值（{unit.strip()}）", max_chars=10, key=f"{form}:current")
            direction = "increase"
            if mode == "step":
                readout = right.text_input(f"单档步长（{delta_unit.strip()}）", max_chars=10, key=f"{form}:readout")
                directions = {"increase": "增加", "decrease": "减少"}
                direction = st.radio("调整方向", list(directions), format_func=directions.get, horizontal=True)
            else:
                readout = right.text_input(f"相邻一档的值（{unit.strip()}）", max_chars=10, key=f"{form}:readout")
            reference = st.text_input("资料中的页码、章节或 Garage 分组", max_chars=160, key=f"{form}:reference")
            if st.form_submit_button("保存自定义试算"):
                try:
                    save_trial(store, car, build, source, field, current, readout, reference, installed,
                               input_kind=mode, direction=direction)
                    st.success("已保存自定义试算。")
                except ValueError as exc:
                    st.error(str(exc))

        trials = store.get_setting(f"personal_vehicle:drafts:{car}:{build}", [])
        if trials:
            st.markdown(f"**{build} · 已保存的自定义试算**")
        for trial in trials:
            label, unit, delta_unit = FIELDS[trial["field"]]
            delta = trial["delta"]
            signed = f"−{delta[1:]}" if delta.startswith("-") else f"+{delta}"
            name = documents[trial["document_id"]]["name"]
            st.text(f"{label} · {trial['current']}{unit} → {trial['adjacent']}{unit}（{signed}{delta_unit}）")
            st.text(f"资料 · {name} · {trial['reference']}")
