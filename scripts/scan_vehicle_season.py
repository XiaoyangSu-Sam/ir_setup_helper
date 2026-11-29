"""Build a private GT3 evidence draft from iRacing's public release notes and manuals."""

import argparse
from collections import deque
from datetime import datetime, timezone
import hashlib
from html.parser import HTMLParser
from http.client import HTTPException
import json
from pathlib import Path
import re
import sys
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


RELEASE_INDEX = "https://support.iracing.com/support/solutions/31000076778"
MANUAL_INDEX = "https://www.iracing.com/resources/user-manuals/"
OFFICIAL_HOSTS = {"support.iracing.com", "www.iracing.com", "iracing.com", "s100.iracing.com"}
CARS = {"ferrari296gt3": "Ferrari 296 GT3", "porsche992rgt3": "Porsche 911 GT3 R (992)"}
BUILD = r"\d{4}\.\d{2}\.\d{2}\.\d{2}"
FOLDER_PATH = r"/support/solutions/folders/\d+"
ARTICLE_PATH = re.compile(r"/support/solutions/articles/(\d+)(?:-[^/]*)?/?")
SECTION_NAMES = {"gt3": {"<car class> gt3", "<car class> gt3 cars", "gt3", "gt3 cars", "gt3 class"}}
SECTION_NAMES.update({car: {name.casefold()} for car, name in CARS.items()})
BLOCK_TAGS = {"p", "div", "li", "h1", "h2", "h3", "h4", "h5", "h6"}
HTML_LIMIT = 4 * 1024 * 1024
PDF_LIMIT = 64 * 1024 * 1024
NOTES_LIMIT = 64 * 1024


def normalized(value: str) -> str:
    return " ".join(value.split())


def official_url(url: str) -> str:
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.netloc.casefold() not in OFFICIAL_HOSTS:
        raise ValueError(f"Expected an official iRacing HTTPS URL: {url}")
    return parts._replace(fragment="").geturl()


class OfficialRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return super().redirect_request(req, fp, code, msg, headers, official_url(newurl))


def download(url: str, *, pdf: bool = False) -> tuple[str, bytes]:
    limit = PDF_LIMIT if pdf else HTML_LIMIT
    request = Request(official_url(url), headers={"User-Agent": "iRacingTools-season-review/1.0"})
    try:
        with build_opener(OfficialRedirect()).open(request, timeout=20) as response:
            resolved = official_url(response.geturl())
            data = response.read(limit + 1)
            length = response.headers.get("Content-Length")
            if length is not None and length.isdecimal() and int(length) != len(data) and len(data) <= limit:
                raise ValueError(f"Incomplete download: {resolved}")
    except (OSError, HTTPException) as error:
        raise ValueError(f"Could not download {url}: {error}") from error
    if not data or len(data) > limit:
        raise ValueError(f"Invalid download size: {resolved}")
    return resolved, data


def fingerprint(url: str, data: bytes) -> dict:
    return {"url": url, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


class PageLinks(HTMLParser):
    def __init__(self, html: str):
        super().__init__()
        self.links = []
        self.figures = []
        self._anchor = None
        self._label = []
        self._figure_links = None
        self._caption = None
        self._in_caption = False
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "a" and attrs.get("href"):
            self._anchor = (attrs["href"], attrs.get("title") or "")
            self._label = []
            if self._figure_links is not None:
                self._figure_links.append(attrs["href"])
        elif tag == "figure":
            self._figure_links = []
            self._caption = []
        elif tag == "figcaption" and self._figure_links is not None:
            self._in_caption = True

    def handle_endtag(self, tag):
        if tag == "a" and self._anchor:
            href, title = self._anchor
            self.links.append((href, normalized("".join(self._label)), normalized(title)))
            self._anchor = None
        elif tag == "figcaption":
            self._in_caption = False
        elif tag == "figure" and self._figure_links is not None:
            self.figures.append((normalized("".join(self._caption)), self._figure_links))
            self._figure_links = None
            self._caption = None
            self._in_caption = False

    def handle_data(self, data):
        if self._anchor:
            self._label.append(data)
        if self._in_caption:
            self._caption.append(data)


class ReleaseBody(HTMLParser):
    def __init__(self, html: str):
        super().__init__()
        self.blocks = []
        self._active = False
        self._text = []
        self._block = None
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag == "article" and dict(attrs).get("id") == "article-body":
            self._active = True
        elif self._active and tag in BLOCK_TAGS:
            self._flush()
            self._block = tag
        elif self._active and tag == "br":
            self._text.append(" ")

    def handle_endtag(self, tag):
        if not self._active:
            return
        if tag == "article":
            self._flush()
            self._active = False
        elif tag == self._block:
            self._flush(keep_blank=tag == "p")
            self._block = None

    def handle_data(self, data):
        if self._active:
            self._text.append(data)

    def _flush(self, *, keep_blank=False):
        value = normalized("".join(self._text))
        if value or keep_blank:
            heading = self._block is not None and self._block.startswith("h")
            self.blocks.append((value, heading))
        self._text.clear()


def release_folder(year: str) -> tuple[str, int | None, dict]:
    url, data = download(RELEASE_INDEX)
    label_pattern = re.compile(rf"{year} Release Notes(?:\s+(\d+))?", re.IGNORECASE)
    folders = {}
    for href, label, title in PageLinks(data.decode("utf-8-sig")).links:
        joined = urljoin(url, href)
        match = label_pattern.fullmatch(label) or label_pattern.fullmatch(title)
        if match and re.fullmatch(FOLDER_PATH + "/?", urlsplit(joined).path):
            folders[official_url(joined)] = int(match[1]) if match[1] else None
    if len(folders) != 1:
        raise ValueError(f"Expected one official Release Notes folder for {year}; found {len(folders)}")
    folder, expected_count = next(iter(folders.items()))
    return folder, expected_count, fingerprint(url, data)


def discover_releases(folder: str, expected_count: int | None, year: str, number: str):
    pages = deque([folder])
    seen_pages = set()
    checked_pages = []
    article_ids = set()
    releases = {}
    season = re.compile(rf"{year}\s+(?:Season\s+|Se\.\s*){number}\b", re.IGNORECASE)
    folder_path = re.escape(urlsplit(folder).path.rstrip("/"))
    path_page = re.compile(folder_path + r"/page/(\d+)/?")
    while pages:
        page = pages.popleft()
        if page in seen_pages:
            continue
        if len(seen_pages) >= 20:
            raise ValueError(f"Release Notes folder has more than 20 pages: {folder}")
        seen_pages.add(page)
        url, data = download(page)
        checked_pages.append(fingerprint(url, data))
        page_articles = set()
        for href, label, _ in PageLinks(data.decode("utf-8-sig")).links:
            joined = urljoin(url, href)
            parts = urlsplit(joined)
            article = ARTICLE_PATH.fullmatch(parts.path)
            if article and label:
                source = official_url(joined)
                page_articles.add(article[1])
                if season.match(label):
                    build = re.search(rf"\[({BUILD})\]", label)
                    if not build:
                        raise ValueError(f"Missing build in Release Notes title: {label}")
                    record = (article[1], label, source)
                    existing = releases.setdefault(build[1], record)
                    if existing[0] != record[0]:
                        raise ValueError(f"More than one Release Notes article lists build {build[1]}")
            else:
                page_number = path_page.fullmatch(parts.path)
                if not page_number and re.fullmatch(folder_path + "/?", parts.path):
                    page_number = re.fullmatch(r"page=(\d+)", parts.query)
                if page_number and int(page_number[1]) > 1:
                    pages.append(official_url(joined))
        if not page_articles:
            raise ValueError(f"No Release Notes articles found on official folder page: {url}")
        article_ids.update(page_articles)
    if expected_count is not None and expected_count != len(article_ids):
        raise ValueError(f"Official Release Notes folder advertised {expected_count} articles; found {len(article_ids)}")
    initial = re.compile(r"^\s*(?:Initial\s+)?(?:-\s+)?Release Notes\b", re.IGNORECASE)
    if not any(initial.match(season.sub("", title, count=1)) for _, title, _ in releases.values()):
        raise ValueError(f"Initial Release Notes are missing for {year} S{number}")
    return releases, checked_pages


def release_findings(blocks: list[tuple[str, bool]]) -> tuple[dict, dict]:
    findings = {group: [] for group in SECTION_NAMES}
    mentions = {group: [] for group in SECTION_NAMES}
    current = None
    in_cars = False
    found_paragraph = False
    for value, heading in blocks:
        key = value.casefold().rstrip(":")
        if key in {"cars", "tracks"}:
            in_cars = key == "cars"
            current = None
            continue
        if in_cars:
            group = next((group for group, names in SECTION_NAMES.items() if key in names), None)
            if group:
                current = group
                found_paragraph = False
                continue
        if not value:
            if found_paragraph:
                current = None
            continue
        # Freshdesk also publishes adjacent plain paragraphs as unmarked car headings.
        sentence = value.endswith((".", "!", "?", ".”", '."')) and " " in value
        if heading or not sentence or key.startswith(("<car class>", "[legacy]")):
            current = None
        if current:
            findings[current].append(value)
            found_paragraph = True
        elif sentence and not heading and "[legacy]" not in key:
            if re.search(r"\bgt3 (?:cars|class)\b", key):
                mentions["gt3"].append(value)
            for car, name in CARS.items():
                if re.search(rf"(?<!\w){re.escape(name.casefold())}(?![\w-])", key):
                    mentions[car].append(value)
    return findings, mentions


def scan_releases(year: str, number: str) -> tuple[dict, list[dict]]:
    folder, expected_count, index = release_folder(year)
    releases, pages = discover_releases(folder, expected_count, year, number)
    results = []
    for build, (_, title, article) in sorted(releases.items()):
        url, data = download(article)
        blocks = ReleaseBody(data.decode("utf-8-sig")).blocks
        paragraphs = [value for value, _ in blocks if value]
        if not any(f"[{build}]" in value for value in paragraphs[:5]):
            raise ValueError(f"Article body does not confirm expected build {build}: {url}")
        findings, mentions = release_findings(blocks)
        results.append({
            **fingerprint(url, data),
            "title": title,
            "build": build,
            "content_sha256": hashlib.sha256("\n".join(paragraphs).encode("utf-8")).hexdigest(),
            "findings": findings,
            "mentions": mentions,
        })
    return {"index": index, "year_folder_pages": pages}, results


def scan_manuals() -> tuple[dict, dict]:
    url, data = download(MANUAL_INDEX)
    figures = PageLinks(data.decode("utf-8-sig")).figures
    manuals = {}
    for car, name in CARS.items():
        links = {
            official_url(urljoin(url, href))
            for caption, hrefs in figures if caption.casefold() == name.casefold()
            for href in hrefs if urlsplit(href).path.lower().endswith(".pdf")
        }
        if len(links) != 1:
            raise ValueError(f"Expected one official PDF manual for {name}; found {len(links)}")
        listed_url = next(iter(links))
        pdf_url, pdf = download(listed_url, pdf=True)
        if not pdf.startswith(b"%PDF-") or not pdf.rstrip().endswith(b"%%EOF"):
            raise ValueError(f"Manual response is not a complete PDF: {pdf_url}")
        manuals[car] = {**fingerprint(pdf_url, pdf), "name": name, "listed_url": listed_url}
    return fingerprint(url, data), manuals


def garage_notes(values: list[str], build: str | None) -> dict:
    if build and (not values or not re.fullmatch(BUILD, build)):
        raise ValueError("--garage-build requires --garage-notes and a build in YYYY.MM.DD.NN form")
    notes = {}
    for value in values:
        car, separator, raw_path = value.partition("=")
        path = Path(raw_path)
        if not separator or car not in CARS or car in notes or path.suffix.lower() != ".txt":
            raise ValueError("--garage-notes requires a unique CAR_ID=PATH to a .txt file per vehicle")
        with path.open("rb") as stream:
            data = stream.read(NOTES_LIMIT + 1)
        if not data or len(data) > NOTES_LIMIT:
            raise ValueError(f"Garage NOTES text file is empty or larger than 64 KiB: {path.name}")
        encoding = "utf-16" if data.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
        content = data.decode(encoding)
        if not content.strip() or "\x00" in content:
            raise ValueError(f"Garage NOTES text is empty or invalid: {path.name}")
        notes[car] = {
            "source": "local_garage_notes", "filename": path.name, "declared_build": build,
            "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "text": content,
        }
    return notes


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--season", required=True, help='iRacing season, for example "2026 S4"')
    parser.add_argument("--output", required=True, type=Path, help="new, private JSON draft file")
    parser.add_argument("--garage-notes", action="append", default=[], metavar="CAR_ID=PATH",
                        help=f"optional local Garage NOTES .txt for {', '.join(CARS)}")
    parser.add_argument("--garage-build", help="optional build declared by the Garage NOTES maintainer")
    parser.add_argument("--compare-published", action="store_true",
                        help="include differences from the packaged review fingerprints")
    args = parser.parse_args(argv)
    try:
        match = re.fullmatch(r"(20\d{2}) S([1-4])", normalized(args.season).upper())
        if not match:
            raise ValueError('Use a season in YYYY S1 through YYYY S4 form (e.g. "2026 S4")')
        reviewed_pack = Path(__file__).resolve().parents[1] / "config" / "vehicle_season.json"
        if args.output.suffix.lower() != ".json" or args.output.exists() or args.output.resolve() == reviewed_pack:
            raise ValueError("Choose a new private output file with a .json extension")
        notes = garage_notes(args.garage_notes, args.garage_build)
        release_sources, releases = scan_releases(*match.groups())
        manual_source, manuals = scan_manuals()
        document = {
            "schema": 1,
            "status": "draft",
            "season": match[0],
            "class": "GT3",
            "build": releases[-1]["build"],
            "scanned_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "sources": {"release_notes": release_sources, "manuals_index": manual_source},
            "release_notes": releases,
            "manuals": manuals,
            "garage_notes": notes,
        }
        if args.compare_published:
            from endurance.vehicle_season import compare_review_sources, load_season

            document["comparison"] = compare_review_sources(load_season(), document)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with args.output.open("x", encoding="utf-8", newline="\n") as output:
            output.write(json.dumps(document, ensure_ascii=False, indent=2) + "\n")
    except (OSError, ValueError) as error:
        print(f"Season scan failed: {error}", file=sys.stderr)
        return 1
    print(f"{match[0]}: checked {len(releases)} release notes and {len(manuals)} official manuals")
    for release in releases:
        hits = sum(map(len, release["findings"].values())) + sum(map(len, release["mentions"].values()))
        label = {0: "no matching review candidates", 1: "1 review candidate"}.get(hits, f"{hits} review candidates")
        print(f"  {release['build']}: {label}")
    print(f"Private draft: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
