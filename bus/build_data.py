
import csv
import io
import json
import urllib.request
import zipfile
from collections import defaultdict
from datetime import datetime
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_FILE = BASE_DIR / "data.json"

SOURCE_URLS = [
    "https://www.sptrans.com.br/umbraco/Surface/PerfilDesenvolvedor/BaixarGTFS",
    "http://www.sptrans.com.br/umbraco/Surface/PerfilDesenvolvedor/BaixarGTFS",
]


def download_gtfs():
    errors = []

    for url in SOURCE_URLS:
        try:
            print(f"Baixando GTFS: {url}")

            request = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "Mozilla/5.0 SPTransBusExplorer/1.0"
                }
            )

            with urllib.request.urlopen(request, timeout=120) as response:
                content = response.read()

            if not zipfile.is_zipfile(io.BytesIO(content)):
                raise ValueError(
                    "A resposta recebida não é um arquivo ZIP GTFS."
                )

            print("Download concluído.")
            return zipfile.ZipFile(io.BytesIO(content))

        except Exception as error:
            errors.append(f"{url}: {error}")
            print(f"Falha: {error}")

    raise RuntimeError(
        "Não foi possível baixar o GTFS.\n" + "\n".join(errors)
    )


def read_csv(gtfs, filename):
    try:
        raw = gtfs.read(filename)
    except KeyError:
        raise RuntimeError(
            f"O arquivo {filename} não existe no GTFS."
        )

    text = None

    for encoding in ("utf-8-sig", "latin-1"):
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError:
            continue

    if text is None:
        raise RuntimeError(f"Não foi possível ler {filename}.")

    return list(csv.DictReader(io.StringIO(text)))


def clean(value):
    return (value or "").strip()


def build():
    gtfs = download_gtfs()

    print("Lendo linhas...")
    route_rows = read_csv(gtfs, "routes.txt")

    print("Lendo paradas...")
    stop_rows = read_csv(gtfs, "stops.txt")

    print("Lendo viagens...")
    trip_rows = read_csv(gtfs, "trips.txt")

    print("Lendo horários e sequências...")
    stop_time_rows = read_csv(gtfs, "stop_times.txt")

    routes = {}

    for row in route_rows:
        route_id = clean(row.get("route_id"))

        if not route_id:
            continue

        routes[route_id] = {
            "id": route_id,
            "number": clean(row.get("route_short_name")),
            "name": clean(row.get("route_long_name")),
            "description": clean(row.get("route_desc")),
            "color": clean(row.get("route_color")),
            "textColor": clean(row.get("route_text_color")),
            "directions": []
        }

    stops = {}

    for row in stop_rows:
        stop_id = clean(row.get("stop_id"))

        if not stop_id:
            continue

        try:
            lat = float(row.get("stop_lat") or 0)
            lon = float(row.get("stop_lon") or 0)
        except ValueError:
            lat = 0
            lon = 0

        stops[stop_id] = {
            "id": stop_id,
            "code": clean(row.get("stop_code")),
            "name": clean(row.get("stop_name")) or "Parada sem nome",
            "lat": lat,
            "lon": lon,
            "routes": set()
        }

    trips = {}

    for row in trip_rows:
        trip_id = clean(row.get("trip_id"))
        route_id = clean(row.get("route_id"))

        if not trip_id or route_id not in routes:
            continue

        direction_id = clean(row.get("direction_id")) or "0"
        headsign = clean(row.get("trip_headsign"))

        trips[trip_id] = {
            "route_id": route_id,
            "direction_id": direction_id,
            "headsign": headsign
        }

    trip_stops = defaultdict(list)

    for row in stop_time_rows:
        trip_id = clean(row.get("trip_id"))
        stop_id = clean(row.get("stop_id"))

        if trip_id not in trips or stop_id not in stops:
            continue

        try:
            sequence = int(row.get("stop_sequence") or 0)
        except ValueError:
            sequence = 0

        trip_stops[trip_id].append((sequence, stop_id))

    # Guarda o maior itinerário encontrado para cada
    # combinação de linha, sentido e destino.
    best_patterns = {}

    print("Organizando itinerários...")

    for trip_id, entries in trip_stops.items():
        trip = trips[trip_id]

        entries.sort(key=lambda item: item[0])

        stop_ids = [
            stop_id for _, stop_id in entries
        ]

        if not stop_ids:
            continue

        route_id = trip["route_id"]
        direction_id = trip["direction_id"]
        headsign = trip["headsign"] or (
            f"Sentido {int(direction_id) + 1}"
            if direction_id.isdigit()
            else f"Sentido {direction_id}"
        )

        # Registra a associação da parada com a linha
        # usando todas as viagens encontradas.
        for stop_id in stop_ids:
            stops[stop_id]["routes"].add(route_id)

        key = (route_id, direction_id, headsign)

        previous = best_patterns.get(key)

        if previous is None or len(stop_ids) > len(previous):
            best_patterns[key] = stop_ids

    for (route_id, direction_id, headsign), stop_ids in best_patterns.items():
        routes[route_id]["directions"].append({
            "id": direction_id,
            "label": headsign,
            "stopIds": stop_ids
        })

    route_list = list(routes.values())

    for route in route_list:
        route["directions"].sort(
            key=lambda item: (
                item["id"],
                item["label"]
            )
        )

    stop_list = []

    for stop in stops.values():
        stop["routes"] = sorted(stop["routes"])
        stop_list.append(stop)

    stop_list.sort(
        key=lambda item: item["name"].casefold()
    )

    route_list.sort(
        key=lambda item: (
            item["number"].casefold(),
            item["name"].casefold()
        )
    )

    data = {
        "metadata": {
            "generatedAt": datetime.now().astimezone().isoformat(),
            "source": "SPTrans GTFS",
            "routeCount": len(route_list),
            "stopCount": len(stop_list)
        },
        "routes": route_list,
        "stops": stop_list
    }

    print("Gravando JSON...")

    OUTPUT_FILE.write_text(
        json.dumps(
            data,
            ensure_ascii=False,
            separators=(",", ":")
        ),
        encoding="utf-8"
    )

    print()
    print("Concluído!")
    print(f"Linhas: {len(route_list)}")
    print(f"Paradas: {len(stop_list)}")
    print(f"Arquivo: {OUTPUT_FILE}")


if __name__ == "__main__":
    build()
