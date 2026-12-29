#!/usr/bin/env python3
"""Small, dependency-free quality gate for the static site."""

from __future__ import annotations

import json
import posixpath
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parent
SITE_ORIGIN = "https://www.funkyoushift.com"
LOBBY_TABS = {
    "afk-lobbies/games.html": "./games.html",
    "afk-lobbies/wonderlands.html": "./wonderlands.html",
    "afk-lobbies/index.html": "./",
}


class PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title_depth = 0
        self.title = ""
        self.h1_count = 0
        self.description = ""
        self.canonical = ""
        self.canonical_count = 0
        self.metadata: dict[str, str] = {}
        self.noindex = False
        self.references: list[str] = []
        self.game_links: list[str] = []
        self.current_game_links: list[str] = []
        self._game_switch_depth = 0
        self.json_ld: list[str] = []
        self._json_depth = 0
        self._json_buffer: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        if tag == "div" and (self._game_switch_depth or "game-switch" in (values.get("class") or "").split()):
            self._game_switch_depth += 1
        if tag == "a" and self._game_switch_depth:
            self.game_links.append(values.get("href") or "")
            if values.get("aria-current") == "page":
                self.current_game_links.append(values.get("href") or "")
        if tag == "title":
            self.title_depth += 1
        elif tag == "h1":
            self.h1_count += 1
        elif tag == "meta":
            name = (values.get("name") or "").lower()
            self.metadata[(values.get("property") or name).lower()] = values.get("content") or ""
            if name == "description":
                self.description = values.get("content") or ""
            if name == "robots" and "noindex" in (values.get("content") or "").lower():
                self.noindex = True
        elif tag == "link" and "canonical" in (values.get("rel") or "").lower():
            self.canonical_count += 1
            self.canonical = values.get("href") or ""
        elif tag == "script" and (values.get("type") or "").lower() == "application/ld+json":
            self._json_depth += 1
            self._json_buffer = []

        for name in ("href", "src", "poster"):
            if values.get(name):
                self.references.append(values[name] or "")
        if values.get("srcset"):
            self.references.extend(item.strip().split()[0] for item in values["srcset"].split(","))

    def handle_endtag(self, tag: str) -> None:
        if tag == "div" and self._game_switch_depth:
            self._game_switch_depth -= 1
        if tag == "title" and self.title_depth:
            self.title_depth -= 1
        elif tag == "script" and self._json_depth:
            self._json_depth -= 1
            self.json_ld.append("".join(self._json_buffer).strip())

    def handle_data(self, data: str) -> None:
        if self.title_depth:
            self.title += data
        if self._json_depth:
            self._json_buffer.append(data)


def tracked_files() -> set[str]:
    output = subprocess.check_output(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard"], cwd=ROOT, text=True, encoding="utf-8"
    )
    deleted = set(
        subprocess.check_output(
            ["git", "diff", "--name-only", "--diff-filter=D"],
            cwd=ROOT,
            text=True,
            encoding="utf-8",
        ).splitlines()
    )
    return {name.replace("\\", "/") for name in output.splitlines()} - deleted


def local_target(page: str, reference: str) -> str | None:
    if not reference or reference.startswith(("#", "//", "data:", "mailto:", "tel:", "javascript:")):
        return None
    parsed = urlsplit(reference)
    if parsed.scheme or parsed.netloc:
        return None
    path = unquote(parsed.path)
    if not path or path == "/":
        return "index.html"
    if path.startswith("/"):
        path = path[1:]
    else:
        path = posixpath.join(posixpath.dirname(page), path)
    directory_reference = path.endswith("/") or path.endswith("/.")
    path = posixpath.normpath(path)
    if directory_reference:
        path = posixpath.join(path, "index.html")
    return path


def check_discovery(canonicals: set[str], errors: list[str]) -> None:
    sitemap = ElementTree.parse(ROOT / "sitemap.xml")
    namespace = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    listed: set[str] = set()
    for element in sitemap.findall("sm:url/sm:loc", namespace):
        url = (element.text or "").strip()
        if url in listed:
            errors.append(f"sitemap.xml: duplicate URL: {url}")
        listed.add(url)
    for url in sorted(listed - canonicals):
        errors.append(f"sitemap.xml: no indexable page with canonical: {url}")
    for url in sorted(canonicals - listed):
        errors.append(f"sitemap.xml: missing indexable page: {url}")

    brief = (ROOT / "llms.txt").read_text(encoding="utf-8")
    if brief != (ROOT / ".well-known/llms.txt").read_text(encoding="utf-8"):
        errors.append("llms.txt: update the .well-known/llms.txt mirror too")
    links = set(re.findall(r"\]\((https?://[^)]+)\)", brief))
    for url in sorted(links):
        if urlsplit(url).hostname in ("funkyoushift.com", "www.funkyoushift.com") and url not in canonicals:
            errors.append(f"llms.txt: link to the indexable canonical page: {url}")
    for path in ("/", "/afk-lobbies/", "/afk-lobbies/games.html", "/afk-lobbies/wonderlands.html",
                 "/wonderlands/", "/community/",
                 "/community/builds/", "/borderlands-resources.html", "/borderlands-3-item-codes.html"):
        if SITE_ORIGIN + path not in links:
            errors.append(f"llms.txt: missing discovery link: {path}")


def main() -> int:
    tracked = tracked_files()
    pages = sorted(name for name in tracked if name.endswith(".html") and (ROOT / name).exists())
    errors: list[str] = []
    canonical_urls: set[str] = set()
    unique: dict[tuple[str, str], str] = {}

    for page in pages:
        parser = PageParser()
        parser.feed((ROOT / page).read_text(encoding="utf-8"))
        if page in LOBBY_TABS:
            if parser.game_links != list(LOBBY_TABS.values()):
                errors.append(f"{page}: expected lobby tabs in Borderlands 3, Wonderlands, Borderlands 4 order")
            if parser.current_game_links != [LOBBY_TABS[page]]:
                errors.append(f"{page}: wrong current lobby tab")
        if not parser.title.strip():
            errors.append(f"{page}: missing title")
        if parser.h1_count != 1:
            errors.append(f"{page}: expected one h1, found {parser.h1_count}")
        if parser.canonical_count != 1 or not parser.canonical:
            errors.append(f"{page}: expected exactly one canonical URL")
        if not parser.noindex:
            path = "/" + page
            expected = SITE_ORIGIN + (path.removesuffix("index.html") if path.endswith("/index.html") else path)
            if parser.canonical != expected:
                errors.append(f"{page}: expected canonical {expected}")
            canonical_urls.add(parser.canonical)
            for field, value in (("title", parser.title), ("description", parser.description)):
                key = (field, " ".join(value.casefold().split()))
                if not key[1]:
                    errors.append(f"{page}: missing {field}")
                elif key in unique:
                    errors.append(f"{page}: duplicate {field} with {unique[key]}")
                unique[key] = page
            if parser.metadata.get("og:url") != parser.canonical:
                errors.append(f"{page}: og:url must match the canonical")
            for field in ("og:title", "og:description", "og:type", "og:image", "twitter:card"):
                if not parser.metadata.get(field, "").strip():
                    errors.append(f"{page}: missing {field}")
            image = parser.metadata.get("og:image", "")
            if image.startswith(SITE_ORIGIN + "/") and urlsplit(image).path[1:] not in tracked:
                errors.append(f"{page}: missing social preview image {image}")
            if not parser.json_ld:
                errors.append(f"{page}: missing JSON-LD")
        for block in parser.json_ld:
            try:
                json.loads(block)
            except json.JSONDecodeError as exc:
                errors.append(f"{page}: invalid JSON-LD ({exc.msg})")
        for reference in parser.references:
            if "games.html?game=ttw" in reference:
                errors.append(f"{page}: link directly to /afk-lobbies/wonderlands.html")
            target = local_target(page, reference)
            if target and target not in tracked:
                errors.append(f"{page}: missing local target {reference!r}")

    check_discovery(canonical_urls, errors)

    forbidden = ("flingtrainer.com", "downloads/borderlands-4-trainer.html")
    for page in pages:
        if page == "downloads/borderlands-4-trainer.html":
            continue
        text = (ROOT / page).read_text(encoding="utf-8").lower()
        for value in forbidden:
            if value in text:
                errors.append(f"{page}: contains retired reference {value}")

    if subprocess.run([sys.executable, "tools/afk-partners/package.py", "--check"], cwd=ROOT).returncode:
        errors.append("Rebuild the AFK Player downloads with python tools/afk-partners/package.py")

    if errors:
        print("Site validation failed:")
        for error in errors:
            print(f"- {error}")
        return 1
    print(f"Site validation passed: {len(pages)} HTML pages, {len(canonical_urls)} indexable URLs.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
