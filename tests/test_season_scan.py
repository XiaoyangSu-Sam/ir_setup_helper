import hashlib
import json
from urllib.request import Request

import pytest

from endurance import vehicle_season
from scripts import scan_vehicle_season as scanner


FOLDER_URL = "https://support.iracing.com/support/solutions/folders/100"
INITIAL_URL = "https://support.iracing.com/support/solutions/articles/101-initial"
PATCH_URL = "https://support.iracing.com/support/solutions/articles/102-patch"
FERRARI_PDF = "https://s100.iracing.com/uploads/ferrari-v7.pdf"
PORSCHE_PDF = "https://s100.iracing.com/uploads/porsche-v6.pdf"


def official_pages():
    initial_title = "2027 Season 1 Initial Release Notes [2026.12.08.01]"
    patch_title = "2027 Season 1 Patch 1 Release Notes [2027.01.04.01]"
    return {
        scanner.RELEASE_INDEX: (
            f'<a href="{FOLDER_URL}" title="2027 Release Notes">2027 Release Notes '
            '<span class="item-count">3</span></a>'
        ),
        FOLDER_URL: (
            f'<a href="{PATCH_URL}">{patch_title}</a>'
            '<a href="/support/solutions/articles/103">2027 Season 2 Release Notes [2027.03.09.01]</a>'
            '<a href="/support/solutions/folders/100/page/2">Next »</a>'
        ),
        FOLDER_URL + "/page/2": (
            f'<a href="{INITIAL_URL}">{initial_title}</a>'
            '<a href="/support/solutions/folders/100/page/1">Previous</a>'
        ),
        INITIAL_URL: (
            f'<article id="article-body"><p>{initial_title}</p>'
            '<p>Cars</p><p>-------</p><p>&lt;Car Class&gt; GT3</p><p>Pit service order changed.</p>'
            '<p>&lt;Car Class&gt; [Legacy] GT3</p><p>Legacy suspension changed.</p>'
            '<p><strong>Ferrari 296 GT3</strong></p><p><br></p><p>The rear suspension changed.</p>'
            '<p>Ferrari 296 Challenge</p><p>Challenge tires changed.</p><p>Tracks</p></article>'
        ),
        PATCH_URL: (
            f'<article id="article-body"><p>{patch_title}</p><p>Cars</p>'
            '<p>Porsche 911 GT3 Cup (992)</p><p>Cup-only warning changed.</p>'
            '<p>Porsche 911 GT3 R (992)</p><p>R-only warning changed.</p>'
            '<p>[Legacy] Porsche 911 GT3 R</p><p>Legacy gearing changed.</p></article>'
        ),
        scanner.MANUAL_INDEX: (
            f'<figure><a href="{FERRARI_PDF}"><img alt=""></a><figcaption>Ferrari 296 GT3</figcaption></figure>'
            '<figure><a href="https://s100.iracing.com/legacy.pdf"><img alt=""></a>'
            '<figcaption>Porsche 911 GT3 R</figcaption></figure>'
            f'<figure><a href="{PORSCHE_PDF}"><img alt=""></a><figcaption>Porsche 911 GT3 R (992)</figcaption></figure>'
        ),
        FERRARI_PDF: "%PDF-1.7\nFerrari manual\n%%EOF\n",
        PORSCHE_PDF: "%PDF-1.7\nPorsche manual\n%%EOF\n",
    }


def serve_pages(monkeypatch, pages):
    def download(url, *, pdf=False):
        return url, pages[url].encode("utf-8")

    monkeypatch.setattr(scanner, "download", download)


def test_cli_scans_all_pages_and_keeps_only_current_vehicle_sections(monkeypatch, tmp_path):
    pages = official_pages()
    serve_pages(monkeypatch, pages)
    output = tmp_path / "2027-S1.json"
    garage = tmp_path / "garage.txt"
    garage.write_text("Driver copied NOTES.", encoding="utf-8")
    args = [
        "--season", "2027 S1", "--output", str(output),
        "--garage-notes", f"ferrari296gt3={garage}", "--garage-build", "2026.12.08.01",
    ]

    assert scanner.main(args) == 0

    draft = json.loads(output.read_text(encoding="utf-8"))
    assert draft["status"] == "draft"
    assert draft["build"] == "2027.01.04.01"
    assert [release["build"] for release in draft["release_notes"]] == ["2026.12.08.01", "2027.01.04.01"]
    initial, patch = draft["release_notes"]
    assert initial["findings"] == {
        "gt3": ["Pit service order changed."],
        "ferrari296gt3": ["The rear suspension changed."],
        "porsche992rgt3": [],
    }
    assert patch["findings"]["porsche992rgt3"] == ["R-only warning changed."]
    assert draft["manuals"]["porsche992rgt3"]["url"] == PORSCHE_PDF
    assert draft["manuals"]["porsche992rgt3"]["sha256"] == hashlib.sha256(pages[PORSCHE_PDF].encode()).hexdigest()
    assert draft["garage_notes"]["ferrari296gt3"]["declared_build"] == "2026.12.08.01"
    assert draft["garage_notes"]["ferrari296gt3"]["text"] == "Driver copied NOTES."
    assert str(garage) not in output.read_text(encoding="utf-8")
    assert scanner.main(args) == 1
    assert json.loads(output.read_text(encoding="utf-8")) == draft


def test_cli_leaves_no_draft_when_year_index_advertises_a_missing_article(monkeypatch, tmp_path):
    pages = official_pages()
    pages[FOLDER_URL + "/page/2"] = "<p>Unexpected empty result</p>"
    serve_pages(monkeypatch, pages)
    output = tmp_path / "incomplete.json"
    assert scanner.main(["--season", "2027 S1", "--output", str(output)]) == 1
    assert not output.exists()


def test_cli_leaves_no_draft_when_a_manual_download_is_truncated(monkeypatch, tmp_path):
    pages = official_pages()
    pages[PORSCHE_PDF] = "%PDF-1.7\nIncomplete"
    serve_pages(monkeypatch, pages)
    output = tmp_path / "incomplete.json"
    assert scanner.main(["--season", "2027 S1", "--output", str(output)]) == 1
    assert not output.exists()


def test_cli_can_include_a_comparison_without_writing_the_published_pack(monkeypatch, tmp_path):
    serve_pages(monkeypatch, official_pages())
    published = {"season": "2026 S4"}
    monkeypatch.setattr(vehicle_season, "load_season", lambda: published)
    monkeypatch.setattr(
        vehicle_season,
        "compare_review_sources",
        lambda pack, draft: {"seasons": [pack["season"], draft["season"]]},
        raising=False,
    )
    output = tmp_path / "comparison.json"

    assert scanner.main(["--season", "2027 S1", "--output", str(output), "--compare-published"]) == 0

    draft = json.loads(output.read_text(encoding="utf-8"))
    assert draft["comparison"] == {"seasons": ["2026 S4", "2027 S1"]}
    assert draft["status"] == "draft"
    assert published == {"season": "2026 S4"}


def test_disallows_redirect_to_lookalike_domain():
    handler = scanner.OfficialRedirect()
    with pytest.raises(ValueError, match="official iRacing HTTPS"):
        handler.redirect_request(Request(scanner.RELEASE_INDEX), None, 302, "Found", {}, "https://iracing.com.example/notes")
