/*
  NETCODEBR TV — CANAIS

  false = utiliza o endereço completo cadastrado.
  true  = utiliza BASE_URL + último trecho do caminho.
*/

const USAR_BASE_URL = true;

const BASE_URL = "https://rdcanais.pro/";

/* Opcional: URLs de logos externas por slug caso queira sobrescrever o logo vetorial embutido */
window.LOGOS_EXTERNAS = {
  // globosp: "https://exemplo.com/globo.png"
};


/* COLE SEUS LINKS ABAIXO */

const linksTexto = `
https://reidoscanais.love/canal/adultswim
https://reidoscanais.love/canal/ae
https://reidoscanais.love/canal/agromais
https://reidoscanais.love/canal/amc
https://reidoscanais.love/canal/animalplanet
https://reidoscanais.love/canal/arte1
https://reidoscanais.love/canal/axn
https://reidoscanais.love/canal/band
https://reidoscanais.love/canal/bandnews
https://reidoscanais.love/canal/bandsports
https://reidoscanais.love/canal/bis
https://reidoscanais.love/canal/canal-brasil
https://reidoscanais.love/canal/canaloff
https://reidoscanais.love/canal/cartoonnetwork
https://reidoscanais.love/canal/cartoonito
https://reidoscanais.love/canal/cazetv
https://reidoscanais.love/canal/cazetv2
https://reidoscanais.love/canal/cazetv3
https://reidoscanais.love/canal/cinemax
https://reidoscanais.love/canal/cnnbrasil
https://reidoscanais.love/canal/combate
https://reidoscanais.love/canal/curta
https://reidoscanais.love/canal/discoverychannel
https://reidoscanais.love/canal/discoveryheh
https://reidoscanais.love/canal/discoveryid
https://reidoscanais.love/canal/discoverykids
https://reidoscanais.love/canal/discoveryscience
https://reidoscanais.love/canal/discoverytheater
https://reidoscanais.love/canal/discoveryturbo
https://reidoscanais.love/canal/discoveryworld
https://reidoscanais.love/canal/dreamworks
https://reidoscanais.love/canal/dumdum
https://reidoscanais.love/canal/e
https://reidoscanais.love/canal/espn
https://reidoscanais.love/canal/espn2
https://reidoscanais.love/canal/espn3
https://reidoscanais.love/canal/espn4
https://reidoscanais.love/canal/fashiontv
https://reidoscanais.love/canal/fishtv
https://reidoscanais.love/canal/foodnetwork
https://reidoscanais.love/canal/futura
https://reidoscanais.love/canal/getv
https://reidoscanais.love/canal/globorj
https://reidoscanais.love/canal/globonews
https://reidoscanais.love/canal/globoplaynovelas
https://reidoscanais.love/canal/gloob
https://reidoscanais.love/canal/gloobinho
https://reidoscanais.love/canal/gnt
https://reidoscanais.love/canal/hbo
https://reidoscanais.love/canal/hbo2
https://reidoscanais.love/canal/hbofamily
https://reidoscanais.love/canal/hbomundi
https://reidoscanais.love/canal/hbopop
https://reidoscanais.love/canal/hbosignature
https://reidoscanais.love/canal/hboxtreme
https://reidoscanais.love/canal/hboplus
https://reidoscanais.love/canal/hgtv
https://reidoscanais.love/canal/history
https://reidoscanais.love/canal/history2
https://reidoscanais.love/canal/jpnews
https://reidoscanais.love/canal/lifetime
https://reidoscanais.love/canal/megapix
https://reidoscanais.love/canal/modoviagem
https://reidoscanais.love/canal/multishow
https://reidoscanais.love/canal/nsports
https://reidoscanais.love/canal/paramountplus
https://reidoscanais.love/canal/paramountplus2
https://reidoscanais.love/canal/paramountplus3
https://reidoscanais.love/canal/paramountplus4
https://reidoscanais.love/canal/premiereclubes
https://reidoscanais.love/canal/premiere2
https://reidoscanais.love/canal/premiere3
https://reidoscanais.love/canal/premiere4
https://reidoscanais.love/canal/premiere5
https://reidoscanais.love/canal/premiere6
https://reidoscanais.love/canal/premiere7
https://reidoscanais.love/canal/premiere8
https://reidoscanais.love/canal/rbtv
https://reidoscanais.love/canal/record
https://reidoscanais.love/canal/recordnews
https://reidoscanais.love/canal/redetv
https://reidoscanais.love/canal/rit
https://reidoscanais.love/canal/saborearte
https://reidoscanais.love/canal/sbt
https://reidoscanais.love/canal/sbtnews
https://reidoscanais.love/canal/sonychannel
https://reidoscanais.love/canal/sonymovies
https://reidoscanais.love/canal/space
https://reidoscanais.love/canal/sportv
https://reidoscanais.love/canal/sportv2
https://reidoscanais.love/canal/sportv3
https://reidoscanais.love/canal/sportynet
https://reidoscanais.love/canal/sportynetplus
https://reidoscanais.love/canal/sportynetplus2
https://reidoscanais.love/canal/sportynetplus3
https://reidoscanais.love/canal/studiouniversal
https://reidoscanais.love/canal/telecineaction
https://reidoscanais.love/canal/telecinecult
https://reidoscanais.love/canal/telecinefun
https://reidoscanais.love/canal/telecinepipoca
https://reidoscanais.love/canal/telecinepremium
https://reidoscanais.love/canal/telecinetouch
https://reidoscanais.love/canal/tlc
https://reidoscanais.love/canal/tnt
https://reidoscanais.love/canal/tntnovelas
https://reidoscanais.love/canal/tntseries
https://reidoscanais.love/canal/tooncast
https://reidoscanais.love/canal/aparecida
https://reidoscanais.love/canal/tvbrasil
https://reidoscanais.love/canal/tvcultura
https://reidoscanais.love/canal/tvgazeta
https://reidoscanais.love/canal/tvnovotempo
https://reidoscanais.love/canal/tvratimbum
https://reidoscanais.love/canal/universaltv
https://reidoscanais.love/canal/usa
https://reidoscanais.love/canal/warnertv
https://reidoscanais.love/canal/woohoo
https://reidoscanais.love/canal/xsports
https://reidoscanais.love/canal/globosp
`;

const NOMES_CUSTOM = {
  ae: "A&E",
  amc: "AMC",
  axn: "AXN",
  band: "Band",
  bandnews: "BandNews",
  bandsports: "BandSports",
  cazetv: "CazéTV",
  cazetv2: "CazéTV 2",
  cazetv3: "CazéTV 3",
  cnnbrasil: "CNN Brasil",
  discoverychannel: "Discovery",
  discoveryheh: "Discovery H&H",
  discoveryid: "Discovery ID",
  discoverykids: "Discovery Kids",
  discoveryscience: "Discovery Science",
  discoverytheater: "Discovery Theater",
  discoveryturbo: "Discovery Turbo",
  discoveryworld: "Discovery World",
  e: "E!",
  espn: "ESPN",
  espn2: "ESPN 2",
  espn3: "ESPN 3",
  espn4: "ESPN 4",
  getv: "GE TV",
  globorj: "TV Globo RJ",
  globosp: "TV Globo SP",
  globonews: "GloboNews",
  globoplaynovelas: "Globoplay Novelas",
  gnt: "GNT",
  hbo: "HBO",
  hbo2: "HBO 2",
  hbofamily: "HBO Family",
  hbomundi: "HBO Mundi",
  hbopop: "HBO Pop",
  hbosignature: "HBO Signature",
  hboxtreme: "HBO Xtreme",
  hboplus: "HBO+",
  hgtv: "HGTV",
  jpnews: "Jovem Pan News",
  nsports: "N Sports",
  paramountplus: "Paramount+",
  paramountplus2: "Paramount+ 2",
  paramountplus3: "Paramount+ 3",
  paramountplus4: "Paramount+ 4",
  premiereclubes: "Premiere Clubes",
  rbtv: "RBTV",
  recordnews: "Record News",
  redetv: "RedeTV!",
  rit: "RIT TV",
  sbt: "SBT",
  sbtnews: "SBT News",
  sonychannel: "Sony Channel",
  sonymovies: "Sony Movies",
  sportv: "SporTV",
  sportv2: "SporTV 2",
  sportv3: "SporTV 3",
  sportynet: "SportyNet",
  sportynetplus: "SportyNet+",
  sportynetplus2: "SportyNet+ 2",
  sportynetplus3: "SportyNet+ 3",
  studiouniversal: "Studio Universal",
  telecineaction: "Telecine Action",
  telecinecult: "Telecine Cult",
  telecinefun: "Telecine Fun",
  telecinepipoca: "Telecine Pipoca",
  telecinepremium: "Telecine Premium",
  telecinetouch: "Telecine Touch",
  tlc: "TLC",
  tnt: "TNT",
  tntnovelas: "TNT Novelas",
  tntseries: "TNT Séries",
  aparecida: "TV Aparecida",
  tvbrasil: "TV Brasil",
  tvcultura: "TV Cultura",
  tvgazeta: "TV Gazeta",
  tvnovotempo: "TV Novo Tempo",
  tvratimbum: "TV Rá Tim Bum",
  universaltv: "Universal TV",
  usa: "USA Network",
  warnertv: "Warner TV",
  xsports: "Xsports"
};

function detectarCategoria(slug) {
  const s = slug.toLowerCase();

  if (
    ["band", "globorj", "globosp", "record", "redetv", "sbt", "tvcultura", "tvbrasil", "tvgazeta", "rbtv", "rit", "aparecida", "tvnovotempo", "futura"].includes(s)
  ) return "TV Aberta";

  if (
    ["bandnews", "cnnbrasil", "globonews", "jpnews", "recordnews", "sbtnews"].includes(s)
  ) return "Notícias";

  if (
    s.startsWith("espn") ||
    s.startsWith("sportv") ||
    s.startsWith("premiere") ||
    s.startsWith("cazetv") ||
    s.startsWith("sportynet") ||
    ["bandsports", "combate", "getv", "nsports", "woohoo", "xsports"].includes(s)
  ) return "Esportes";

  if (
    s.startsWith("hbo") ||
    s.startsWith("telecine") ||
    s.startsWith("paramount") ||
    s.startsWith("tnt") ||
    ["ae", "amc", "axn", "cinemax", "globoplaynovelas", "lifetime", "megapix", "sonychannel", "sonymovies", "space", "studiouniversal", "universaltv", "usa", "warnertv"].includes(s)
  ) return "Filmes & Séries";

  if (
    ["cartoonnetwork", "cartoonito", "discoverykids", "dreamworks", "dumdum", "gloob", "gloobinho", "tooncast", "tvratimbum"].includes(s)
  ) return "Infantil";

  if (
    ["animalplanet", "arte1", "curta", "discoverychannel", "discoveryid", "discoveryscience", "discoverytheater", "discoveryturbo", "discoveryworld", "history", "history2", "agromais"].includes(s)
  ) return "Documentários";

  if (
    ["adultswim", "bis", "canal-brasil", "canaloff", "discoveryheh", "e", "fashiontv", "fishtv", "foodnetwork", "gnt", "hgtv", "modoviagem", "multishow", "saborearte", "tlc"].includes(s)
  ) return "Variedades";

  return "Outros";
}

function extrairUltimoTrecho(valor) {
  try {
    const url = new URL(valor);
    const partes = url.pathname.split("/").filter(Boolean);
    return partes.length ? decodeURIComponent(partes[partes.length - 1]) : "";
  } catch {
    return valor.split(/[/?#]/).filter(Boolean).pop() || "";
  }
}

function tituloDoLink(valor) {
  const slug = extrairUltimoTrecho(valor).toLowerCase();
  if (NOMES_CUSTOM[slug]) return NOMES_CUSTOM[slug];

  return extrairUltimoTrecho(valor)
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, letra => letra.toUpperCase()) || "Canal sem nome";
}

window.CANAIS = linksTexto
  .split(/\r?\n/)
  .map(linha => linha.trim())
  .filter(linha => linha && !linha.startsWith("#"))
  .map((entrada, indice) => {
    const slug = extrairUltimoTrecho(entrada).toLowerCase();
    const endereco = USAR_BASE_URL
      ? BASE_URL.replace(/\/+$/, "") + "/" + encodeURIComponent(slug)
      : entrada;

    return {
      id: `canal-${indice + 1}`,
      slug,
      nome: tituloDoLink(entrada),
      categoria: detectarCategoria(slug),
      logo: window.LOGOS_EXTERNAS?.[slug] || "",
      url: endereco
    };
  })
  .filter(canal => canal.url);

window.PLAYLISTS_M3U = [
  {
    id: "lista-tv-principal",
    nome: "Canais ao vivo — NetCodeBR TV",
    descricao: "Lista de canais ao vivo",
    conteudo: `
#EXTM3U
#EXTINF:-1 group-title="Notícias",STV Plus
https://d25usgadphhwvr.cloudfront.net/hls/stv-plus1920x1080/playlist.m3u8
#EXTINF:-1 group-title="Notícias",SBT News
https://sbtnews.maissbt.com/index.m3u8
#EXTINF:-1 group-title="Notícias",Record News (Samsung TV Plus)
https://rnw-rn-samsungtvplus.otteravision.com/rnw/rn/rnw_rn.m3u8
#EXTINF:-1 group-title="TV Aberta",Globo SP
http://138.204.86.4:8080/GLOBO_HD/index.m3u8
#EXTINF:-1 group-title="TV Aberta",SBT Ao Vivo
https://aovivo.maissbt.com/indexMobile.m3u8
#EXTINF:-1 group-title="TV Aberta",TV Thathi Band
https://tvthativcdn.multitv.tv.br:5444/TVThathi_Band/index.m3u8
#EXTINF:-1 group-title="TV Aberta",Band / JMVStream
https://cdn.live.br1.jmvstream.com/w/LVW-10841/LVW10841_mT77z9o2cP/playlist.m3u8
#EXTINF:-1 group-title="TV Aberta",TV Pampa
https://video04.logicahost.com.br/tvpampa/tvpampa/playlist.m3u8
#EXTINF:-1 group-title="TV Aberta",TV Brasil
https://tvbrasil-stream.ebc.com.br/index.m3u8
#EXTINF:-1 group-title="TV Aberta",TV Cultura
https://player-tvcultura.stream.uol.com.br/live/tvcultura.m3u8
#EXTINF:-1 group-title="Esportes",Globo / GE Fast (TCL)
https://amg00716-globo-amg00716c1-tcl-br-9495.playouts.now.amagi.tv/playlist1080p.m3u8
#EXTINF:-1 group-title="Infantil",Nicktoons
https://stmv2.srvif.com/nicktoons/nicktoons/playlist.m3u8
#EXTINF:-1 group-title="Infantil",Tooncast
http://170.83.16.50/TOONCAST/index.m3u8
#EXTINF:-1 group-title="Infantil",Anime TV
https://stmv1.srvif.com/anime/anime/playlist.m3u8
#EXTINF:-1 group-title="Infantil",Retro TV
https://stmv1.video.brstream.com.br/retrotv/retrotv/playlist.m3u8
#EXTINF:-1 group-title="Infantil",Loading TV
https://stmv1.srvif.com/loadingtv/loadingtv/playlist.m3u8
#EXTINF:-1 group-title="Infantil",Gospel Cartoon
https://stmv1.srvif.com/gospelcartoon/gospelcartoon/playlist.m3u8
#EXTINF:-1 group-title="Infantil",DreamWorks
https://cdn-aovivo-atualplay.nxtv.com.br/DREAMWORKS/index.m3u8?token=ff3ca6a3-1f5e-4ad2-a2fc-609daadc8b88
#EXTINF:-1 group-title="Filmes e Séries",Gringo TV (Plex)
https://amogonetworx-gringo-1-eu.plex.wurl.tv/playlist.m3u8
#EXTINF:-1 group-title="Filmes e Séries",Multicanais
https://srv2.painelvideocast.com.br/multicanais/multicanais/playlist.m3u8
#EXTINF:-1 group-title="Filmes e Séries",MovieSphere Brazil
https://amg00353-amg00353c29-plex-us-3205.playouts.now.amagi.tv/ts-us-e2-n2/playlist/amg00353-lionsgatevfast-moviespherebrazil-plexus/playlist.m3u8
#EXTINF:-1 group-title="Filmes e Séries",Runtime Ação
https://run-rt-ra.otteravision.com/run/rt_ra/rt_ra_720.m3u8
#EXTINF:-1 group-title="Filmes e Séries",Sony One Clássicas
https://spt-sonyoneclassicas-1-br.samsung.wurl.tv/playlist.m3u8
#EXTINF:-1 group-title="Religioso",TV Aparecida / CloudFront
https://d12e4o88jd8gex.cloudfront.net/out/v1/cea3de0b76ac4e82ab8ee0fd3f17ce12/index.m3u8
#EXTINF:-1 group-title="Religioso",TV Pai Eterno
https://video09.logicahost.com.br/paieterno/paieterno/playlist.m3u8
#EXTINF:-1 group-title="Religioso",TV Novo Tempo
https://streamtv.novotempo.com/CDN-TV-PT/smil:tvnovotempo.smil/playlist.m3u8
#EXTINF:-1 group-title="Música e Variedades",Top TV
https://isaocorp.cloudecast.com/toptv/index.m3u8
#EXTINF:-1 group-title="Música e Variedades",Now 90s (Rakuten)
https://lightning-now90s-rakuten.amagi.tv/playlist.m3u8
#EXTINF:-1 group-title="Música e Variedades",Retro TV Music
https://newstream.mediawork.cz/retrotv/smil:retrotv_new.smil/playlist.m3u8
#EXTINF:-1 group-title="Música e Variedades",Trace Urban
https://amg01076-lightningintern-traceurban-xiaomi-m78n3.amagi.tv/playlist/amg01076-lightningintern-traceurban-xiaomi/playlist.m3u8
#EXTINF:-1 group-title="Música e Variedades",Trace Brazuca
https://amg01131-tracetv-tracebrazuca-xiaomi-vv19.amagi.tv/playlist/amg01131-tracetv-tracebrazuca-xiaomi/playlist.m3u8
`
  }
];

window.processarPlaylistM3U = function(conteudo) {
  const linhas = conteudo
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map(linha => linha.trim())
    .filter(Boolean);

  const canais = [];
  let dados = { nome: "", categoria: "Outros", logo: "" };

  for (const linha of linhas) {
    if (linha.startsWith("#EXTINF:")) {
      const separador = linha.lastIndexOf(",");
      const metadados = separador >= 0 ? linha.substring(0, separador) : linha;

      dados.nome = separador >= 0
        ? linha.substring(separador + 1).trim()
        : "Canal sem nome";

      dados.categoria =
        metadados.match(/group-title="([^"]*)"/i)?.[1] || "Outros";

      dados.logo =
        metadados.match(/tvg-logo="([^"]*)"/i)?.[1] || "";
    } else if (!linha.startsWith("#") && /^https?:\/\//i.test(linha)) {
      canais.push({
        id: `m3u-${canais.length + 1}`,
        nome: dados.nome || "Canal sem nome",
        categoria: dados.categoria || "Outros",
        logo: dados.logo,
        url: linha
      });
      dados = { nome: "", categoria: "Outros", logo: "" };
    }
  }

  return canais;
};