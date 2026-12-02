#!/usr/bin/env python3
"""Check the live regional replay flag without capturing events or creating people.

Run with Python 3; --list lists the cases without making network requests.
Only this verification script sends synthetic person_properties and disables
request GeoIP enrichment. Production must keep using the real request location.
The public write-only project token is read from the existing website script.
Expected decisions and regexes come from config/regional-replay-policy.json.
No token, IP address, response body, or visitor data is printed or saved.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
import json
from pathlib import Path
import re
from threading import Event
import urllib.error
import urllib.request


ENDPOINT = "https://us.i.posthog.com/flags?v=2"
FLAG_KEY = "session-replay-auto-region"
STATELESS_ID = "regional-replay-policy-check"
COUNTRY_KEY = "$geoip_country_code"
STATE_KEY = "$geoip_subdivision_1_code"
COUNTRY_SAMPLES = "CA AU NZ HK SG JP BR MX TW IN".split()
ALL_US_STATES_AND_DC = set(
    "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA "
    "MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN "
    "TX UT VT VA WA WV WI WY".split()
)
MAX_REQUESTS = 80
MAX_WORKERS = 4
REPO_ROOT = Path(__file__).resolve().parents[1]


@dataclass(frozen=True)
class Case:
    label: str
    properties: dict[str, str | None]
    enabled: bool


def load_and_check_policy() -> dict:
    policy = json.loads((REPO_ROOT / "config/regional-replay-policy.json").read_text())
    fields = [
        "recognized_country_codes", "consent_country_codes", "review_hold_country_codes",
        "us_automatic_subdivisions", "us_consent_or_review_subdivisions",
    ]
    for field in fields:
        values = policy[field]
        assert isinstance(values, list) and all(isinstance(value, str) for value in values)
        assert len(values) == len(set(values))
        assert all(re.fullmatch(r"[A-Z]{2}", value) for value in values)
    recognized = set(policy["recognized_country_codes"])
    consent = set(policy["consent_country_codes"])
    holds = set(policy["review_hold_country_codes"])
    auto_us = set(policy["us_automatic_subdivisions"])
    consent_us = set(policy["us_consent_or_review_subdivisions"])
    assert len(recognized) == 249
    assert consent <= recognized and holds <= recognized
    assert not consent & holds and "US" not in consent | holds
    assert len(auto_us) == 41 and len(consent_us) == 10
    assert not auto_us & consent_us
    assert auto_us | consent_us == ALL_US_STATES_AND_DC
    country_pattern = re.compile(policy["posthog_country_regex"])
    us_country_pattern = re.compile(policy["posthog_us_country_regex"])
    us_state_pattern = re.compile(policy["posthog_us_subdivision_regex"])
    for country in recognized:
        expected = country not in consent | holds | {"US"}
        assert bool(country_pattern.fullmatch(country)) is expected
        assert country_pattern.fullmatch(country.lower()) is None
        assert bool(us_country_pattern.fullmatch(country)) is (country == "US")
        assert us_country_pattern.fullmatch(country.lower()) is None
    for state in ALL_US_STATES_AND_DC:
        assert bool(us_state_pattern.fullmatch(state)) is (state in auto_us)
        assert us_state_pattern.fullmatch(state.lower()) is None
    for malformed in ["", "ZZ", "us", "USA", "US-NY", "not-a-country", "not-a-state"]:
        assert country_pattern.fullmatch(malformed) is None
        assert us_country_pattern.fullmatch(malformed) is None
        assert us_state_pattern.fullmatch(malformed) is None
    return policy


def expected_decision(policy: dict, properties: dict[str, str | None]) -> bool:
    country = properties.get(COUNTRY_KEY)
    if country not in policy["recognized_country_codes"]:
        return False
    if country == "US":
        return properties.get(STATE_KEY) in policy["us_automatic_subdivisions"]
    return country not in policy["consent_country_codes"] + policy["review_hold_country_codes"]


def build_cases(policy: dict) -> list[Case]:
    def case(label: str, properties: dict[str, str | None]) -> Case:
        return Case(label, properties, expected_decision(policy, properties))

    cases = [case(f"country/{code}", {COUNTRY_KEY: code}) for code in COUNTRY_SAMPLES]
    assert all(item.enabled for item in cases)
    cases += [
        case(f"US/{code}", {COUNTRY_KEY: "US", STATE_KEY: code})
        for code in policy["us_automatic_subdivisions"]
    ]
    cases += [
        case(f"US/{code}", {COUNTRY_KEY: "US", STATE_KEY: code})
        for code in policy["us_consent_or_review_subdivisions"]
    ]
    cases.append(case("US/state-missing", {COUNTRY_KEY: "US"}))
    for label, code in [
        ("unknown", "ZZ"),
        ("empty", ""),
        ("lowercase", "ny"),
        ("bogus", "not-a-state"),
    ]:
        cases.append(case(f"US/state-{label}", {COUNTRY_KEY: "US", STATE_KEY: code}))
    for code in ["FR", "GB", "CN", "KR", "ZZ", "", "AE", "CH", "SA", "RU", "VN"]:
        cases.append(case(f"country/{code or 'empty'}", {COUNTRY_KEY: code}))
    cases += [
        case("country-lowercase/us+NY", {COUNTRY_KEY: "us", STATE_KEY: "NY"}),
        case("country-bogus+NY", {COUNTRY_KEY: "not-a-country", STATE_KEY: "NY"}),
        case("CN+NY", {COUNTRY_KEY: "CN", STATE_KEY: "NY"}),
    ]
    assert len(cases) <= MAX_REQUESTS
    assert len({case.label for case in cases}) == len(cases)
    return cases


def project_token() -> str:
    source = REPO_ROOT / "assets/js/session-replay.js"
    match = re.search(r'const\s+projectToken\s*=\s*[\"\'](phc_[A-Za-z0-9]+)[\"\']', source.read_text())
    if not match:
        raise ValueError("Public project token not found")
    return match.group(1)


def validate(data: object, case: Case) -> bool:
    if not isinstance(data, dict) or data.get("errorsWhileComputingFlags") is not False:
        return False
    if "feature_flags" in (data.get("quotaLimited") or []):
        return False
    flags = data.get("flags")
    flag = flags.get(FLAG_KEY) if isinstance(flags, dict) else None
    if not isinstance(flag, dict) or flag.get("enabled") is not case.enabled:
        return False
    if case.enabled:
        if flag.get("reason", {}).get("code") != "condition_match":
            return False
        try:
            payload = json.loads(flag.get("metadata", {}).get("payload", "null"))
        except (ValueError, TypeError, AttributeError):
            return False
        if not isinstance(payload, dict) or payload.get("policy") != "regional-replay-v1":
            return False
    return True


def check(case: Case, token: str, stop: Event) -> str:
    if stop.is_set():
        return "SKIPPED"
    # geoip_disable makes missing/empty/invalid-location cases independent of the
    # machine running this test. This is a /flags evaluation, not an event call.
    body = {
        "api_key": token,
        "distinct_id": STATELESS_ID,
        "geoip_disable": True,
        "person_properties": case.properties,
    }
    request = urllib.request.Request(
        ENDPOINT,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json", "Cache-Control": "no-store"},
        method="POST",
    )
    try:
        if stop.is_set():
            return "SKIPPED"
        with urllib.request.urlopen(request, timeout=15) as response:
            data = json.loads(response.read(1_000_000))
        return "PASS" if validate(data, case) else "FAIL"
    except urllib.error.HTTPError as error:
        if error.code == 429:
            stop.set()
            return "RATE_LIMITED"
        return "FAIL"
    except (urllib.error.URLError, TimeoutError, ValueError, TypeError, AttributeError):
        return "FAIL"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list", action="store_true", help="List cases without sending requests")
    parser.add_argument("--local-only", action="store_true", help="Check policy partitions without sending requests")
    parser.add_argument("--case", action="append", default=[], metavar="LABEL", help="Run only the named case (repeatable)")
    args = parser.parse_args()
    try:
        policy = load_and_check_policy()
        cases = build_cases(policy)
    except (OSError, ValueError, KeyError, TypeError, AssertionError, re.error):
        print("policy-partition: FAIL")
        return 2
    print("policy-partition (249 countries; 50 US states + DC): PASS")
    if args.local_only:
        return 0
    if args.case:
        available = {case.label: case for case in cases}
        if not set(args.case) <= available.keys():
            print("case-selection: FAIL")
            return 2
        cases = [available[label] for label in dict.fromkeys(args.case)]
    if args.list:
        for case in cases:
            print(case.label)
        print(f"SUMMARY: {len(cases)} cases")
        return 0
    try:
        token = project_token()
    except (OSError, ValueError):
        print("configuration: FAIL")
        return 2
    stop = Event()
    results: list[str] = []
    # Only one batch is submitted at a time: after a 429, no new batch starts.
    # At most the other three already-in-flight requests can still complete.
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        for start in range(0, len(cases), MAX_WORKERS):
            batch = cases[start : start + MAX_WORKERS]
            futures = [pool.submit(check, case, token, stop) for case in batch]
            for case, future in zip(batch, futures):
                result = future.result()
                results.append(result)
                print(f"{case.label}: {result}", flush=True)
            if stop.is_set():
                print("SUMMARY: STOPPED (429; no retries)")
                return 3
    passed = results.count("PASS")
    print(f"SUMMARY: {passed}/{len(cases)} PASS")
    return 0 if passed == len(cases) else 1


if __name__ == "__main__":
    raise SystemExit(main())
