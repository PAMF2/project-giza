"""Generate or check the sitemap for the static viewer, without contacting the site."""
import argparse
import difflib
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1] / "web"
ORIGIN = "https://giza.ac"


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.indexable = True
        self.canonicals = []

    def handle_starttag(self, tag, attrs):
        values = {k: v or "" for k, v in attrs}
        if tag == "meta":
            directives = values.get("content", "").lower().replace(",", " ").split()
            if values.get("name", "").lower() == "robots" and {"noindex", "none"}.intersection(directives):
                self.indexable = False
            if values.get("http-equiv", "").lower() == "refresh":
                self.indexable = False
        if tag == "link" and "canonical" in values.get("rel", "").lower().split():
            self.canonicals.append(values.get("href"))


def render(root):
    urls = []
    for page in sorted(root.rglob("*")):
        if page.suffix.lower() not in {".htm", ".html"} or not page.is_file():
            continue
        meta = Metadata()
        meta.feed(page.read_text(encoding="utf-8"))
        meta.close()
        if not meta.indexable:
            continue
        path = page.relative_to(root).as_posix()
        if page.name == "index.html":
            path = path[:-len("index.html")]
        url = ORIGIN + "/" + quote(path)
        if meta.canonicals and meta.canonicals != [url]:
            raise ValueError(f"{page} must have one matching canonical URL: {url}")
        urls.append(url)
    if ORIGIN + "/" not in urls:
        raise ValueError("Missing indexable homepage")
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "".join(f"  <url><loc>{escape(url)}</loc></url>\n" for url in sorted(urls))
            + "</urlset>\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    output = ROOT / "sitemap.xml"
    expected = render(ROOT)
    if args.check:
        actual = output.read_text(encoding="utf-8") if output.exists() else ""
        if actual != expected:
            print("".join(difflib.unified_diff(actual.splitlines(True), expected.splitlines(True),
                                               "web/sitemap.xml", "expected")))
            raise SystemExit("Run python3 scripts/sitemap.py and commit web/sitemap.xml")
        if f"Sitemap: {ORIGIN}/sitemap.xml" not in (ROOT / "robots.txt").read_text().splitlines():
            raise SystemExit("Add the sitemap to web/robots.txt")
    else:
        output.write_text(expected, encoding="utf-8")
    print(f"{expected.count('<url>')} public pages in web/sitemap.xml")
