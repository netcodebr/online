
import csv
import io
import json
import sys
import urllib.request
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path


# =========================================================
# CONFIGURAÇÕES
# =========================================================

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_FILE = BASE_DIR / "data.json"
TEMP_FILE = BASE_DIR / "data.tmp.json"

SOURCES = [
    {
        "name": "SPTrans - GTFS oficial",
        "url": (
            "http://www.sptrans.com.br/"
            "umbraco/Surface/PerfilDesenvolvedor/BaixarGTFS"
        )
    },
    {
        "name": "Transitland - arquivo histórico",
        "url": (
            "https://github.com/transitland/"
            "gtfs-archives-not-hosted-elsewhere/"
            "blob/master/sao-paulo-sptrans.zip?raw=true"
        )
    }
]

REQUIRED_FILES = [
    "routes.txt",
    "trips.txt",
    "stops.txt",
    "stop_times.txt"
]


# =========================================================
# DOWNLOAD DO GTFS
# =========================================================

def download_gtfs():

    errors = []

    for source in SOURCES:

        print()
        print("=" * 60)
        print("Fonte:", source["name"])
        print("=" * 60)

        try:

            request = urllib.request.Request(
                source["url"],
                headers={
                    "User-Agent": "Mozilla/5.0 SPTransBusExplorer/2.0",
                    "Accept": "*/*"
                }
            )

            with urllib.request.urlopen(
                request,
                timeout=180
            ) as response:

                content = response.read()

            if not content:
                raise RuntimeError("O download retornou zero bytes.")

            if not zipfile.is_zipfile(io.BytesIO(content)):
                raise RuntimeError(
                    "O conteúdo recebido não é um ZIP válido."
                )

            archive = zipfile.ZipFile(io.BytesIO(content))

            available_files = {
                Path(name).name.lower()
                for name in archive.namelist()
                if not name.endswith("/")
            }

            missing = [
                filename
                for filename in REQUIRED_FILES
                if filename not in available_files
            ]

            if missing:
                raise RuntimeError(
                    "O ZIP não contém os arquivos: "
                    + ", ".join(missing)
                )

            bad_file = archive.testzip()

            if bad_file:
                raise RuntimeError(
                    f"Arquivo corrompido dentro do ZIP: {bad_file}"
                )

            print("Download válido!")
            print("Tamanho:", len(content), "bytes")
            print("Arquivos GTFS encontrados:", len(available_files))

            return archive

        except Exception as error:

            message = f"{source['name']}: {error}"

            errors.append(message)

            print("Falha:", error)

    raise RuntimeError(
        "Não foi possível obter um GTFS válido.\n\n"
        + "\n".join(errors)
    )


# =========================================================
# LEITURA DOS ARQUIVOS CSV
# =========================================================

def find_gtfs_file(archive, filename):

    for name in archive.namelist():

        if Path(name).name.lower() == filename.lower():
            return name

    raise RuntimeError(
        f"Arquivo obrigatório não encontrado: {filename}"
    )


def read_csv(archive, filename):

    archive_name = find_gtfs_file(archive, filename)

    raw = archive.read(archive_name)

    if not raw:
        raise RuntimeError(
            f"O arquivo {filename} está vazio dentro do ZIP."
        )

    decoded = None

    for encoding in ("utf-8-sig", "latin-1"):

        try:
            decoded = raw.decode(encoding)
            break

        except UnicodeDecodeError:
            continue

    if decoded is None:
        raise RuntimeError(
            f"Não foi possível decodificar {filename}."
        )

    reader = csv.DictReader(io.StringIO(decoded))

    if not reader.fieldnames:
        raise RuntimeError(
            f"O arquivo {filename} não possui cabeçalho."
        )

    rows = list(reader)

    if not rows:
        raise RuntimeError(
            f"O arquivo {filename} não possui registros."
        )

    print(f"{filename}: {len(rows):,} registros")

    return rows


def clean(value):

    return str(value or "").strip()


# =========================================================
# PROCESSAMENTO DO GTFS
# =========================================================

def build_data():

    archive = download_gtfs()

    print()
    print("=" * 60)
    print("LENDO ARQUIVOS GTFS")
    print("=" * 60)

    route_rows = read_csv(archive, "routes.txt")
    stop_rows = read_csv(archive, "stops.txt")
    trip_rows = read_csv(archive, "trips.txt")
    stop_time_rows = read_csv(archive, "stop_times.txt")

    # -----------------------------------------------------
    # LINHAS
    # -----------------------------------------------------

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

    if not routes:
        raise RuntimeError(
            "Nenhuma linha foi encontrada em routes.txt."
        )

    # -----------------------------------------------------
    # PARADAS
    # -----------------------------------------------------

    stops = {}

    for row in stop_rows:

        stop_id = clean(row.get("stop_id"))

        if not stop_id:
            continue

        try:
            lat = float(clean(row.get("stop_lat")) or 0)
            lon = float(clean(row.get("stop_lon")) or 0)

        except ValueError:
            lat = 0
            lon = 0

        stops[stop_id] = {
            "id": stop_id,
            "code": clean(row.get("stop_code")),
            "name": (
                clean(row.get("stop_name"))
                or "Parada sem nome"
            ),
            "lat": lat,
            "lon": lon,
            "routes": set()
        }

    if not stops:
        raise RuntimeError(
            "Nenhuma parada foi encontrada em stops.txt."
        )

    # -----------------------------------------------------
    # VIAGENS
    # -----------------------------------------------------

    trips = {}

    for row in trip_rows:

        trip_id = clean(row.get("trip_id"))
        route_id = clean(row.get("route_id"))

        if not trip_id or route_id not in routes:
            continue

        direction_id = (
            clean(row.get("direction_id")) or "0"
        )

        headsign = clean(row.get("trip_headsign"))

        trips[trip_id] = {
            "route_id": route_id,
            "direction_id": direction_id,
            "headsign": headsign
        }

    if not trips:
        raise RuntimeError(
            "Nenhuma viagem válida foi encontrada em trips.txt."
        )

    # -----------------------------------------------------
    # HORÁRIOS E SEQUÊNCIAS DAS PARADAS
    # -----------------------------------------------------

    trip_stops = defaultdict(list)

    valid_stop_times = 0

    for row in stop_time_rows:

        trip_id = clean(row.get("trip_id"))
        stop_id = clean(row.get("stop_id"))

        if trip_id not in trips:
            continue

        if stop_id not in stops:
            continue

        try:
            sequence = int(
                clean(row.get("stop_sequence")) or 0
            )

        except ValueError:
            continue

        trip_stops[trip_id].append(
            (sequence, stop_id)
        )

        valid_stop_times += 1

    if not trip_stops:
        raise RuntimeError(
            "Nenhuma sequência de paradas foi encontrada."
        )

    print()
    print("Sequências válidas:", f"{valid_stop_times:,}")
    print("Viagens com paradas:", f"{len(trip_stops):,}")

    # -----------------------------------------------------
    # ASSOCIAÇÃO ENTRE LINHAS E PARADAS
    # -----------------------------------------------------

    best_patterns = {}

    print()
    print("Organizando itinerários...")

    for trip_id, entries in trip_stops.items():

        trip = trips[trip_id]

        entries.sort(key=lambda item: item[0])

        stop_ids = [
            stop_id
            for _, stop_id in entries
        ]

        if not stop_ids:
            continue

        route_id = trip["route_id"]
        direction_id = trip["direction_id"]

        headsign = trip["headsign"]

        if not headsign:

            if direction_id.isdigit():
                headsign = (
                    f"Sentido {int(direction_id) + 1}"
                )
            else:
                headsign = f"Sentido {direction_id}"

        # Todas as viagens contribuem para a associação
        # entre linha e parada.
        for stop_id in set(stop_ids):
            stops[stop_id]["routes"].add(route_id)

        # Escolhe o maior itinerário por linha,
        # sentido e destino.
        key = (
            route_id,
            direction_id,
            headsign
        )

        previous = best_patterns.get(key)

        if (
            previous is None
            or len(stop_ids) > len(previous)
        ):
            best_patterns[key] = stop_ids

    # -----------------------------------------------------
    # MONTAGEM DOS SENTIDOS
    # -----------------------------------------------------

    for key, stop_ids in best_patterns.items():

        route_id, direction_id, headsign = key

        routes[route_id]["directions"].append({
            "id": direction_id,
            "label": headsign,
            "stopIds": stop_ids
        })

    for route in routes.values():

        route["directions"].sort(
            key=lambda item: (
                item["id"],
                item["label"]
            )
        )

    # -----------------------------------------------------
    # CONVERSÃO DAS PARADAS
    # -----------------------------------------------------

    stop_list = []

    for stop in stops.values():

        stop["routes"] = sorted(stop["routes"])

        stop_list.append(stop)

    stop_list.sort(
        key=lambda item: item["name"].casefold()
    )

    # -----------------------------------------------------
    # CONVERSÃO DAS LINHAS
    # -----------------------------------------------------

    route_list = list(routes.values())

    route_list.sort(
        key=lambda item: (
            item["number"].casefold(),
            item["name"].casefold()
        )
    )

    # -----------------------------------------------------
    # VALIDAÇÃO FINAL
    # -----------------------------------------------------

    if len(route_list) == 0:
        raise RuntimeError("O resultado possui zero linhas.")

    if len(stop_list) == 0:
        raise RuntimeError("O resultado possui zero paradas.")

    if not any(
        direction["stopIds"]
        for route in route_list
        for direction in route["directions"]
    ):
        raise RuntimeError(
            "Nenhum itinerário válido foi montado."
        )

    # -----------------------------------------------------
    # JSON FINAL
    # -----------------------------------------------------

    data = {
        "metadata": {
            "generatedAt": datetime.now(
                timezone.utc
            ).astimezone().isoformat(),

            "source": "SPTrans GTFS",

            "routeCount": len(route_list),
            "stopCount": len(stop_list),

            "tripCount": len(trips),
            "patternCount": len(best_patterns),

            "stopTimeCount": valid_stop_times
        },

        "routes": route_list,
        "stops": stop_list
    }

    print()
    print("=" * 60)
    print("VALIDAÇÃO DO RESULTADO")
    print("=" * 60)

    print("Linhas:", f"{len(route_list):,}")
    print("Paradas:", f"{len(stop_list):,}")
    print("Viagens:", f"{len(trips):,}")
    print("Itinerários:", f"{len(best_patterns):,}")

    # -----------------------------------------------------
    # GRAVAÇÃO SEGURA
    # -----------------------------------------------------

    print()
    print("Gerando data.json...")

    serialized = json.dumps(
        data,
        ensure_ascii=False,
        separators=(",", ":")
    )

    # Valida novamente o JSON antes de gravar.
    json.loads(serialized)

    TEMP_FILE.write_text(
        serialized,
        encoding="utf-8"
    )

    # Confere se o arquivo temporário é válido.
    with TEMP_FILE.open(
        "r",
        encoding="utf-8"
    ) as file:

        check = json.load(file)

    if (
        not check.get("routes")
        or not check.get("stops")
    ):
        TEMP_FILE.unlink(missing_ok=True)

        raise RuntimeError(
            "O JSON gerado não passou na validação."
        )

    # Só substitui o arquivo definitivo após validar.
    TEMP_FILE.replace(OUTPUT_FILE)

    print()
    print("=" * 60)
    print("SUCESSO!")
    print("=" * 60)

    print("Arquivo:", OUTPUT_FILE)
    print("Tamanho:", OUTPUT_FILE.stat().st_size, "bytes")
    print("Linhas:", len(route_list))
    print("Paradas:", len(stop_list))


# =========================================================
# EXECUÇÃO
# =========================================================

if __name__ == "__main__":

    try:
        build_data()

    except Exception as error:

        print()
        print("=" * 60)
        print("ERRO AO GERAR OS DADOS")
        print("=" * 60)

        print(str(error))

        print()
        print(
            "O data.json anterior não foi substituído "
            "por um arquivo vazio."
        )

        sys.exit(1)
