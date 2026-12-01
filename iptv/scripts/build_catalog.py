
import json
import re
import time
import socket
import ipaddress
import hashlib
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlparse
from urllib.request import (
    Request,
    build_opener,
    HTTPRedirectHandler
)

BASE = Path(__file__).resolve().parent.parent
CONFIG_FILE = BASE / "config.json"
SOURCES_FILE = BASE / "sources.txt"
CATALOG_FILE = BASE / "data" / "catalog.json"
HISTORY_FILE = BASE / "data" / "history.json"


def agora():
    return datetime.now(timezone.utc).isoformat()


def url_publica(url):
    try:
        parsed = urlparse(url)

        if parsed.scheme not in ("http", "https"):
            return False

        if not parsed.hostname:
            return False

        host = parsed.hostname.lower()

        if host in ("localhost", "127.0.0.1", "::1"):
            return False

        if host.endswith(".local"):
            return False

        ips = socket.getaddrinfo(
            host,
            parsed.port or (443 if parsed.scheme == "https" else 80),
            type=socket.SOCK_STREAM
        )

        if not ips:
            return False

        for item in ips:
            ip = ipaddress.ip_address(item[4][0])

            if not ip.is_global:
                return False

        return True

    except Exception:
        return False


class RedirecionamentoSeguro(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not url_publica(newurl):
            raise ValueError("Redirecionamento para endereço não permitido")

        return super().redirect_request(
            req, fp, code, msg, headers, newurl
        )


OPENER = build_opener(RedirecionamentoSeguro())


def baixar(url, timeout, limite):
    if not url_publica(url):
        raise ValueError("URL não permitida")

    req = Request(
        url,
        headers={
            "User-Agent": "MeuIPTV/1.0",
            "Accept": "*/*"
        }
    )

    with OPENER.open(req, timeout=timeout) as resposta:
        if not url_publica(resposta.geturl()):
            raise ValueError("Destino final não permitido")

        dados = resposta.read(limite + 1)

    if len(dados) > limite:
        raise ValueError("Lista excede o tamanho permitido")

    return dados.decode("utf-8-sig", errors="replace")


def ler_fontes():
    if not SOURCES_FILE.exists():
        return []

    fontes = []

    for linha in SOURCES_FILE.read_text(
        encoding="utf-8"
    ).splitlines():

        linha = linha.strip()

        if not linha or linha.startswith("#"):
            continue

        if linha.startswith("http://") or linha.startswith("https://"):
            fontes.append(linha)

    return list(dict.fromkeys(fontes))


def interpretar_m3u(conteudo, origem, limite):
    canais = []
    linhas = conteudo.splitlines()

    nome_pendente = None
    atributos_pendentes = {}

    for linha in linhas:
        linha = linha.strip()

        if not linha:
            continue

        if linha.startswith("#EXTINF:"):
            partes = linha.split(",", 1)

            nome = partes[1].strip() if len(partes) > 1 else "Canal sem nome"

            atributos = dict(
                re.findall(
                    r'([\w-]+)="([^"]*)"',
                    linha.split(",", 1)[0]
                )
            )

            nome_pendente = nome
            atributos_pendentes = atributos

        elif linha.startswith("#"):
            continue

        elif linha.startswith(("http://", "https://")):
            if nome_pendente is None:
                continue

            grupo = atributos_pendentes.get(
                "group-title",
                "Sem categoria"
            )

            canal = {
                "id": hashlib.sha256(
                    linha.encode("utf-8")
                ).hexdigest()[:16],

                "name": nome_pendente,
                "url": linha,
                "logo": atributos_pendentes.get("tvg-logo", ""),
                "tvg_id": atributos_pendentes.get("tvg-id", ""),
                "group": grupo or "Sem categoria",
                "source": origem,
                "status": "nao_verificado"
            }

            canais.append(canal)

            nome_pendente = None
            atributos_pendentes = {}

            if len(canais) >= limite:
                break

    return canais


def testar_stream(url, timeout):
    try:
        req = Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 MeuIPTV/1.0",
                "Range": "bytes=0-1023"
            }
        )

        with OPENER.open(req, timeout=timeout) as resposta:
            if 200 <= resposta.status < 300:
                return "online"

        return "offline"

    except Exception:
        return "offline"


def carregar_json(caminho, padrao):
    try:
        with caminho.open("r", encoding="utf-8") as arquivo:
            return json.load(arquivo)
    except Exception:
        return padrao


def salvar_json(caminho, dados):
    caminho.parent.mkdir(parents=True, exist_ok=True)

    with caminho.open("w", encoding="utf-8") as arquivo:
        json.dump(
            dados,
            arquivo,
            ensure_ascii=False,
            indent=2
        )


def main():
    inicio = time.time()

    config = carregar_json(CONFIG_FILE, {})

    timeout = int(config.get("request_timeout_seconds", 10))
    limite_canais = int(config.get("max_channels_per_source", 10000))
    max_testes = int(config.get("max_test_channels", 100))
    testar = bool(config.get("test_streams", True))
    max_historico = int(config.get("history_runs", 30))
    limite_mb = int(config.get("max_playlist_size_mb", 30))

    fontes = ler_fontes()

    canais_por_url = {}
    resultados_fontes = []

    for fonte in fontes:
        print("Baixando:", fonte)

        resultado = {
            "url": fonte,
            "status": "erro",
            "channels": 0
        }

        try:
            conteudo = baixar(
                fonte,
                timeout,
                limite_mb * 1024 * 1024
            )

            canais = interpretar_m3u(
                conteudo,
                fonte,
                limite_canais
            )

            for canal in canais:
                chave = canal["url"].strip()

                if chave not in canais_por_url:
                    canais_por_url[chave] = canal

            resultado["status"] = "ok"
            resultado["channels"] = len(canais)

            print("Canais encontrados:", len(canais))

        except Exception as erro:
            resultado["error"] = str(erro)
            print("Erro:", erro)

        resultados_fontes.append(resultado)

    canais = list(canais_por_url.values())

    if testar:
        for canal in canais[:max_testes]:
            canal["status"] = testar_stream(
                canal["url"],
                timeout
            )

    categorias = {}

    for canal in canais:
        grupo = canal.get("group") or "Sem categoria"

        categorias.setdefault(grupo, 0)
        categorias[grupo] += 1

    online = sum(
        1 for canal in canais
        if canal["status"] == "online"
    )

    catalogo = {
        "updated_at": agora(),
        "summary": {
            "sources_total": len(fontes),
            "sources_ok": sum(
                1 for fonte in resultados_fontes
                if fonte["status"] == "ok"
            ),
            "channels_total": len(canais),
            "online": online,
            "categories_total": len(categorias)
        },
        "sources": resultados_fontes,
        "categories": categorias,
        "channels": canais
    }

    salvar_json(CATALOG_FILE, catalogo)

    historico = carregar_json(HISTORY_FILE, [])

    historico.insert(0, {
        "date": agora(),
        "sources": len(fontes),
        "channels": len(canais),
        "online": online,
        "categories": len(categorias),
        "duration_seconds": round(time.time() - inicio, 2)
    })

    historico = historico[:max_historico]

    salvar_json(HISTORY_FILE, historico)

    print("--------------------------------")
    print("ATUALIZACAO CONCLUIDA")
    print("Fontes:", len(fontes))
    print("Canais:", len(canais))
    print("Online:", online)
    print("Categorias:", len(categorias))
    print("Tempo:", round(time.time() - inicio, 2), "segundos")


if __name__ == "__main__":
    main()
