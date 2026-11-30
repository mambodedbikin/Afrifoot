from collections import deque
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen
import json
import os
import threading
import time
import unicodedata

from flask import Flask, abort, jsonify, request, send_from_directory


ROOT = Path(__file__).resolve().parent
STATIC_DIRECTORIES = {
    "database",
    "docs",
    "player_catalog",
    "player_profile",
    "player_records",
    "statistics_review",
    "web_ui",
}


def load_env(path):
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


load_env(ROOT / ".env")

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
THESPORTSDB_API_KEY = os.getenv("THESPORTSDB_API_KEY", "123")
THESPORTSDB_SEARCH_CACHE = {}
THESPORTSDB_REQUEST_TIMES = deque()
THESPORTSDB_SEARCH_LOCK = threading.Lock()
AFRICAN_COUNTRIES = {
    "algeria", "angola", "benin", "botswana", "burkina faso", "burundi",
    "cabo verde", "cameroon", "cape verde", "central african republic", "chad",
    "comoros", "congo", "congo republic", "cote d'ivoire",
    "democratic republic of the congo", "djibouti", "dr congo", "drc", "egypt",
    "equatorial guinea", "eritrea", "eswatini", "ethiopia", "gabon", "gambia",
    "ghana", "guinea", "guinea-bissau", "ivory coast", "kenya", "lesotho",
    "liberia", "libya", "madagascar", "malawi", "mali", "mauritania",
    "mauritius", "morocco", "mozambique", "namibia", "niger", "nigeria",
    "republic of the congo", "rwanda", "sao tome and principe", "senegal",
    "seychelles", "sierra leone", "somalia", "south africa", "south sudan",
    "sudan", "swaziland", "tanzania", "the gambia", "togo", "tunisia",
    "uganda", "united republic of tanzania", "zambia", "zimbabwe",
}

app = Flask(__name__, static_folder=None)


@app.after_request
def disable_response_cache(response):
    response.headers["Cache-Control"] = "no-store"
    return response


def get_wikipedia_summary(player_name):
    title = quote(player_name.replace(" ", "_"), safe="()_'")
    url = "https://en.wikipedia.org/api/rest_v1/page/summary/{}".format(title)
    wiki_request = Request(url, headers={
        "Accept": "application/json",
        "User-Agent": "Afrifoot/1.0 (player directory)",
    })
    try:
        with urlopen(wiki_request, timeout=8) as response:
            summary = json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        if error.code != 404:
            app.logger.warning("Wikipedia summary request failed with status %s", error.code)
        return None
    except URLError as error:
        app.logger.warning("Wikipedia summary request failed: %s", error.reason)
        return None
    except (UnicodeDecodeError, json.JSONDecodeError):
        app.logger.warning("Wikipedia returned an invalid player summary")
        return None

    description = (summary.get("description") or "").casefold()
    extract = summary.get("extract") or ""
    if "football" not in description and "soccer" not in description:
        if "football" not in extract.casefold() and "soccer" not in extract.casefold():
            return None

    return {
        "description": summary.get("description"),
        "extract": extract,
        "thumbnail": (summary.get("thumbnail") or {}).get("source"),
        "url": ((summary.get("content_urls") or {}).get("desktop") or {}).get("page"),
    }


def is_african_country(country):
    if not isinstance(country, str):
        return False
    normalized = unicodedata.normalize("NFKD", country.strip())
    normalized = "".join(character for character in normalized if not unicodedata.combining(character))
    normalized = normalized.replace("\u2018", "'").replace("\u2019", "'")
    return normalized.casefold() in AFRICAN_COUNTRIES


@app.get("/")
def index():
    return send_from_directory(str(ROOT), "index.html")


@app.get("/api/config")
def get_config():
    response = jsonify({
        "supabaseUrl": SUPABASE_URL,
        "supabaseKey": SUPABASE_KEY,
    })
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/players/search")
def search_players():
    query = request.args.get("q", "").strip()
    if len(query) < 2 or len(query) > 80:
        return jsonify({"error": "Search must be between 2 and 80 characters"}), 400

    cache_key = query.casefold()
    with THESPORTSDB_SEARCH_LOCK:
        cache_hit = cache_key in THESPORTSDB_SEARCH_CACHE
        cached = THESPORTSDB_SEARCH_CACHE.get(cache_key)
        now = time.monotonic()
        while THESPORTSDB_REQUEST_TIMES and now - THESPORTSDB_REQUEST_TIMES[0] >= 60:
            THESPORTSDB_REQUEST_TIMES.popleft()
        if not cache_hit and len(THESPORTSDB_REQUEST_TIMES) >= 30:
            wait_seconds = 60 - (now - THESPORTSDB_REQUEST_TIMES[0])
            retry_after = int(wait_seconds) + 1
        else:
            retry_after = 0
            if not cache_hit:
                THESPORTSDB_REQUEST_TIMES.append(now)

    if cache_hit:
        response = jsonify(cached)
        response.headers["Cache-Control"] = "no-store"
        return response
    if retry_after:
        response = jsonify({
            "error": "TheSportsDB free API is limited to 30 requests per minute",
            "retryAfterSeconds": retry_after,
        })
        response.status_code = 429
        response.headers["Retry-After"] = str(retry_after)
        response.headers["Cache-Control"] = "no-store"
        return response

    url = "https://www.thesportsdb.com/api/v1/json/{}/searchplayers.php?{}".format(
        quote(THESPORTSDB_API_KEY, safe=""),
        urlencode({"p": query}),
    )
    try:
        api_request = Request(url, headers={"Accept": "application/json"})
        with urlopen(api_request, timeout=20) as api_response:
            payload = json.loads(api_response.read().decode("utf-8"))
            payload["player"] = [
                player for player in payload.get("player") or []
                if is_african_country(player.get("strNationality"))
            ]
            for player in payload.get("player") or []:
                player_name = player.get("strPlayer")
                if player_name:
                    wikipedia = get_wikipedia_summary(player_name)
                    if wikipedia:
                        player["wikipedia"] = wikipedia
            with THESPORTSDB_SEARCH_LOCK:
                if len(THESPORTSDB_SEARCH_CACHE) >= 128:
                    THESPORTSDB_SEARCH_CACHE.pop(next(iter(THESPORTSDB_SEARCH_CACHE)))
                THESPORTSDB_SEARCH_CACHE[cache_key] = payload
            response = jsonify(payload)
            response.headers["Cache-Control"] = "no-store"
            return response, api_response.status
    except HTTPError as error:
        payload = {"error": "TheSportsDB request failed with status {}".format(error.code)}
        if error.code == 429:
            retry_after = error.headers.get("Retry-After")
            if retry_after and retry_after.isdigit():
                payload["retryAfterSeconds"] = int(retry_after)
        return jsonify(payload), error.code
    except URLError as error:
        return jsonify({
            "error": "TheSportsDB request failed",
            "detail": str(error.reason),
        }), 502
    except (UnicodeDecodeError, json.JSONDecodeError):
        return jsonify({"error": "TheSportsDB returned an invalid response"}), 502


@app.get("/<path:filename>")
def static_file(filename):
    directory = filename.partition("/")[0]
    if directory not in STATIC_DIRECTORIES:
        abort(404)
    return send_from_directory(str(ROOT), filename)


if __name__ == "__main__":
    print("Afrifoot running at http://127.0.0.1:8081")
    app.run(host="127.0.0.1", port=8081, threaded=True, debug=False)
