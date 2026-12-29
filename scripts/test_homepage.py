"""Regression tests for the public research register and pull request review."""
from copy import deepcopy
from html.parser import HTMLParser
import re
import unittest
from urllib.parse import urlsplit

from scripts import homepage as home


class Page(HTMLParser):
    def __init__(self, content):
        super().__init__()
        self.links, self.ids = [], []
        self.feed(content)
        self.close()

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        for key in ("src", "href"):
            if key in values:
                self.links.append(values[key])
        if "id" in values:
            self.ids.append(values["id"])


class ReviewTests(unittest.TestCase):
    def test_decisions(self):
        same = "Homepage impact: unchanged | Corrected spelling in the quarry report."
        new = "Homepage impact: updated | Added a timing limit to the lane findings."
        self.assertEqual(home.check_impact(same, ["notes.md"]), "unchanged")
        self.assertEqual(home.check_impact(new, [home.REGISTER, "web/index.html"]), "updated")
        self.assertEqual(home.check_impact(new, ["web/home/site.css"]), "updated")
        for line, paths in [(same, [home.REGISTER]), (same, ["web/index.html"]), (new, []),
                            (None, []), (same + "\n" + new, []), ("<!--" + same + "-->", []),
                            ("Homepage impact: unchanged | n/a", []), ("\x60\x60\x60\n" + same + "\n\x60\x60\x60", [])]:
            with self.subTest(line=line), self.assertRaises(ValueError):
                home.check_impact(line, paths)

    def test_unedited_template_is_not_a_decision(self):
        template = (home.ROOT / ".github/PULL_REQUEST_TEMPLATE.md").read_text()
        with self.assertRaises(ValueError):
            home.check_impact(template, [])
        for line in template.splitlines():
            if line.startswith("Homepage impact:"):
                with self.subTest(line=line), self.assertRaises(ValueError):
                    home.check_impact(line, [home.REGISTER] if "updated" in line else [])

    def test_findings_remain_in_register(self):
        data = home.read(home.REGISTER)
        previously = deepcopy(data)
        data["findings"].pop()
        with self.assertRaisesRegex(ValueError, "Keep earlier findings"):
            home.validate(data, home.files(), previously)


class HomepageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = home.read(home.REGISTER)
        cls.files = home.files()
        cls.sources = home.validate(cls.data, cls.files)
        cls.html = home.render(cls.data, cls.sources)

    def test_public_page(self):
        self.assertEqual(self.html, home.OUTPUT.read_text())
        self.assertNotIn("@@", self.html)
        self.assertIn('href="https://giza.ac/"', self.html)
        self.assertIn('aria-label="Created by Tokens4Humanity"', self.html)
        self.assertIn('<title>Giza ·', self.html)
        self.assertIn('href="lift.html"', self.html)
        self.assertEqual(self.html.count('class="cell level'), len(self.data["areas"]) * len(home.COLUMNS))
        self.assertEqual(self.html.count('id="question-'), home.counts(self.data)["questions"])

    def test_link_targets(self):
        page = Page(self.html)
        self.assertEqual(len(page.ids), len(set(page.ids)))
        for href in page.links:
            target = urlsplit(href)
            if target.hostname:
                self.assertEqual(target.scheme, "https")
                continue
            if target.path not in ("", "./"):
                self.assertIn("web/" + target.path, self.files)
            elif target.fragment.startswith("map/"):
                self.assertIn(target.fragment[4:].replace("/", "-"), page.ids)
            elif target.fragment.startswith("theories/questions/"):
                self.assertIn("area-" + target.fragment.split("/")[-1], page.ids)
            elif target.fragment:
                self.assertIn(target.fragment, page.ids)

    def test_counts_are_derived(self):
        data = deepcopy(self.data)
        before = home.counts(data)
        item = deepcopy(data["proposals"][0])
        item.update(id="new-variant", status="challenged", origin="project", next="One more test?")
        data["proposals"].append(item)
        counts = home.counts(data)
        for k in ("all", "project", "challenged", "questions"):
            self.assertEqual(counts[k], before[k]+1)
        self.assertEqual(counts["falsified"], before["falsified"])
        item.update(next=None, resolution="A follow-up located the missing record.")
        self.assertEqual(home.counts(data)["questions"], before["questions"])
        home.validate(data, self.files, self.data)

    def test_no_unsupported_promotions(self):
        for state in ("validated", "falsified"):
            data = deepcopy(self.data)
            entry = data["proposals"][0]
            entry.update(status=state, scope="One test", reviewer="Reviewer", review=entry["study"])
            with self.assertRaises(ValueError):
                home.validate(data, self.files)
            entry.pop("review")
            with self.assertRaises(ValueError):
                home.validate(data, self.files)

    def test_reject_incomplete_or_duplicate_records(self):
        for edits in [dict(origin="unknown"), dict(study="no-such-study"), dict(lab="javascript:0"),
                      dict(next=None), dict(source="unknown-source"), dict(area="missing"),
                      dict(id=self.data["areas"][0]["id"]), dict(next=self.data["areas"][0]["next"])]:
            data = deepcopy(self.data)
            data["proposals"][0].update(edits)
            with self.subTest(edits=edits), self.assertRaises(ValueError):
                home.validate(data, self.files)
        data = deepcopy(self.data)
        data["areas"][0]["simulation"]["level"] = 99
        with self.assertRaises(ValueError):
            home.validate(data, self.files)

    def test_preserve_earlier_records_and_map_hypotheses(self):
        previous = deepcopy(self.data)
        previous["proposals"].append({"id": "missing-proposal"})
        with self.assertRaisesRegex(ValueError, "Keep earlier"):
            home.validate(self.data, self.files, previous)
        data = deepcopy(self.data)
        for item in data["proposals"]:
            item.pop("hypothesis", None)
        with self.assertRaisesRegex(ValueError, "registered hypotheses"):
            home.validate(data, self.files)

    def test_prose_is_escaped(self):
        data = deepcopy(self.data)
        data["areas"][0]["headline"] = '<script>alert(1)</script>'
        html = home.render(data, self.sources)
        self.assertIn('&lt;script&gt;alert(1)&lt;/script&gt;', html)
        self.assertNotIn('<script>alert(1)</script>', html)

    def test_derived_figures_are_published(self):
        for name in ("hill", "fit", "haul", "schedules"):
            self.assertIn(f'{home.facts()[name]:,}', self.html)
        for k, n in home.counts(self.data).items():
            self.assertRegex(self.html, re.compile(f'data-filter="{k}" aria-pressed="false">[^<]+<span>{n}</span>'))


if __name__ == "__main__":
    unittest.main()
