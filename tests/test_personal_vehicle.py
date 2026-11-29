import hashlib
from pathlib import Path

import pytest
from streamlit.testing.v1 import AppTest

from endurance.storage import Store


FERRARI = "ferrari296gt3"
PORSCHE = "porsche992rgt3"
CURRENT = "2026.11.02.01"
HISTORICAL = "2026.09.10.01"


def test_upload_and_version_scoped_trial(tmp_path):
    app = AppTest.from_string(f"""
from endurance.storage import Store
from endurance.ui_personal_vehicle import render_personal_vehicle

store = Store({str(tmp_path)!r})
try:
    render_personal_vehicle(store, {FERRARI!r}, {{'build': {CURRENT!r}}})
finally:
    store.close()
""", default_timeout=30).run()
    key = f"personal-vehicle:{FERRARI}"
    document = "Left Front Ride Height: one step 10 mm\nRear Wing Angle\n3.10° to 3.00°".encode()
    digest = hashlib.sha256(document).hexdigest()
    app.file_uploader(key=f"{key}:upload").upload("manual.txt", document, "text/plain").run()
    app.button(key=f"{key}:save-document").click().run()
    assert not app.exception
    target = app.text_input(key=f"{key}:target:{CURRENT}")
    assert target.value == CURRENT
    target.set_value(HISTORICAL).run()
    scope = f"{key}:{HISTORICAL}"
    form = f"{scope}:{digest}:left_front_height:step"
    app.text_input(key=f"{form}:current").set_value("37.9")
    app.text_input(key=f"{form}:readout").set_value("10")
    app.text_input(key=f"{form}:reference").set_value("Ride Height 章节")
    next(button for button in app.button if button.label == "保存自定义试算").click().run()
    assert not app.exception
    assert any("37.9 mm → 47.9 mm（+10 mm）" in line.value for line in app.text)

    app.selectbox(key=f"{scope}:field").set_value("rear_wing").run()
    app.radio(key=f"{scope}:mode").set_value("adjacent").run()
    form = f"{scope}:{digest}:rear_wing:adjacent"
    app.text_input(key=f"{form}:current").set_value("3.10")
    app.text_input(key=f"{form}:readout").set_value("3.00")
    app.text_input(key=f"{form}:reference").set_value("第 25 页，Rear Wing Angle")
    next(button for button in app.button if button.label == "保存自定义试算").click().run()
    assert not app.exception
    assert any("3.10° → 3.00°（−0.10°）" in line.value for line in app.text)

    stored = tmp_path / "personal_vehicle" / FERRARI / (digest + ".txt")
    assert stored.read_bytes() == document
    store = Store(tmp_path)
    try:
        assert store.versions() == []
        trial, height = store.get_setting(f"personal_vehicle:drafts:{FERRARI}:{HISTORICAL}")
        assert trial["document_id"] == digest
        assert trial["delta"] == "-0.10"
        assert height["input_kind"] == "step"
        assert height["readout"] == "10"
        assert store.get_setting(f"personal_vehicle:drafts:{FERRARI}:{CURRENT}") is None
    finally:
        store.close()
    app.text_input(key=f"{key}:target:{CURRENT}").set_value(CURRENT).run()
    assert not any("3.10° → 3.00°" in line.value for line in app.text)


def test_validates_sources_and_draft_evidence(tmp_path):
    from endurance.ui_personal_vehicle import save_document, save_trial

    store = Store(tmp_path)
    try:
        with pytest.raises(ValueError):
            save_document(store, FERRARI, "pretend.pdf", b"MZ program")
        with pytest.raises(ValueError):
            save_document(store, FERRARI, "pretend.txt", b"text\x00\x03")
        with pytest.raises(ValueError):
            save_document(store, FERRARI, "pretend.htm", b"<html><script>alert(1)</script></html>")
        content = (Path(__file__).parent / "fixtures" / "ferrari296_real_export.htm").read_bytes()
        with pytest.raises(ValueError):
            save_document(store, PORSCHE, "setup.htm", content)
        source = save_document(store, FERRARI, r"..\private\garage.htm", content)
        assert source["name"] == "garage.htm"
        assert save_document(store, FERRARI, "another.html", content) == source
        assert len(list((tmp_path / "personal_vehicle" / FERRARI).iterdir())) == 1

        invalid = [
            (FERRARI, "2026.99.01.01", "52.1", "52.2", "第 5 页"),
            (FERRARI, CURRENT, "52.1", "52.100", "第 5 页"),
            (FERRARI, CURRENT, "NaN", "52.2", "第 5 页"),
            (FERRARI, CURRENT, "52.1", "101", "第 5 页"),
            (FERRARI, CURRENT, "52.1", "52.2", ""),
            (PORSCHE, CURRENT, "52.1", "52.2", "第 5 页"),
        ]
        for car, build, current, adjacent, reference in invalid:
            with pytest.raises(ValueError):
                save_trial(store, car, build, source["id"], "brake_bias", current, adjacent, reference)

        pdf = b"%PDF-1.4\n%\x00\xff\nsource\n%%EOF\n"
        manual = save_document(store, FERRARI, "manual.pdf", pdf)
        saved = tmp_path / "personal_vehicle" / FERRARI / (manual["id"] + ".pdf")
        assert saved.read_bytes() == pdf
        installed = {"build": CURRENT, "car_components": {FERRARI: {"build": HISTORICAL}}}
        with pytest.raises(ValueError):
            save_trial(store, FERRARI, CURRENT, manual["id"], "brake_bias", "52.5", "-0.3", "第 5 页",
                       installed, input_kind="step", direction="decrease")
        save_trial(store, FERRARI, CURRENT, manual["id"], "brake_bias", "52.5", "0.3", "第 5 页",
                   installed, input_kind="step", direction="decrease")
        trial, = store.get_setting(f"personal_vehicle:drafts:{FERRARI}:{CURRENT}")
        assert (trial["adjacent"], trial["delta"], trial["car_component_build"]) == ("52.2", "-0.3", HISTORICAL)
    finally:
        store.close()
