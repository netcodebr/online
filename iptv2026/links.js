
/*
  CANAIS DE TV — BY NEL

  false = utiliza o endereço completo cadastrado.
  true  = utiliza BASE_URL + último trecho do caminho.

  Exemplo:
  Original: https://reidoscanais.im/canal/adultswim
  Resultado: https://rdcanais.cc/adultswim
*/

const USAR_BASE_URL = true;

const BASE_URL = "https://rdcanais.cc/";


/* COLE SEUS LINKS ABAIXO */

const linksTexto = `
https://reidoscanais.im/canal/adultswim
https://reidoscanais.im/canal/ae
https://reidoscanais.im/canal/agromais
https://reidoscanais.im/canal/amc
https://reidoscanais.im/canal/animalplanet
https://reidoscanais.im/canal/arte1
https://reidoscanais.im/canal/axn
https://reidoscanais.im/canal/band
https://reidoscanais.im/canal/bandnews
https://reidoscanais.im/canal/bandsports
https://reidoscanais.im/canal/bis
https://reidoscanais.im/canal/canal-brasil
https://reidoscanais.im/canal/canaloff
https://reidoscanais.im/canal/cartoonnetwork
https://reidoscanais.im/canal/cartoonito
https://reidoscanais.im/canal/cazetv
https://reidoscanais.im/canal/cazetv2
https://reidoscanais.im/canal/cazetv3
https://reidoscanais.im/canal/cinemax
https://reidoscanais.im/canal/cnnbrasil
https://reidoscanais.im/canal/combate
https://reidoscanais.im/canal/curta
https://reidoscanais.im/canal/discoverychannel
https://reidoscanais.im/canal/discoveryheh
https://reidoscanais.im/canal/discoveryid
https://reidoscanais.im/canal/discoverykids
https://reidoscanais.im/canal/discoveryscience
https://reidoscanais.im/canal/discoverytheater
https://reidoscanais.im/canal/discoveryturbo
https://reidoscanais.im/canal/discoveryworld
https://reidoscanais.im/canal/dreamworks
https://reidoscanais.im/canal/dumdum
https://reidoscanais.im/canal/e
https://reidoscanais.im/canal/espn
https://reidoscanais.im/canal/espn2
https://reidoscanais.im/canal/espn3
https://reidoscanais.im/canal/espn4
https://reidoscanais.im/canal/fashiontv
https://reidoscanais.im/canal/fishtv
https://reidoscanais.im/canal/foodnetwork
https://reidoscanais.im/canal/futura
https://reidoscanais.im/canal/getv
https://reidoscanais.im/canal/globorj
https://reidoscanais.im/canal/globonews
https://reidoscanais.im/canal/globoplaynovelas
https://reidoscanais.im/canal/gloob
https://reidoscanais.im/canal/gloobinho
https://reidoscanais.im/canal/gnt
https://reidoscanais.im/canal/hbo
https://reidoscanais.im/canal/hbo2
https://reidoscanais.im/canal/hbofamily
https://reidoscanais.im/canal/hbomundi
https://reidoscanais.im/canal/hbopop
https://reidoscanais.im/canal/hbosignature
https://reidoscanais.im/canal/hboxtreme
https://reidoscanais.im/canal/hboplus
https://reidoscanais.im/canal/hgtv
https://reidoscanais.im/canal/history
https://reidoscanais.im/canal/history2
https://reidoscanais.im/canal/jpnews
https://reidoscanais.im/canal/lifetime
https://reidoscanais.im/canal/megapix
https://reidoscanais.im/canal/modoviagem
https://reidoscanais.im/canal/multishow
https://reidoscanais.im/canal/nsports
https://reidoscanais.im/canal/paramountplus
https://reidoscanais.im/canal/paramountplus2
https://reidoscanais.im/canal/paramountplus3
https://reidoscanais.im/canal/paramountplus4
https://reidoscanais.im/canal/premiereclubes
https://reidoscanais.im/canal/premiere2
https://reidoscanais.im/canal/premiere3
https://reidoscanais.im/canal/premiere4
https://reidoscanais.im/canal/premiere5
https://reidoscanais.im/canal/premiere6
https://reidoscanais.im/canal/premiere7
https://reidoscanais.im/canal/premiere8
https://reidoscanais.im/canal/rbtv
https://reidoscanais.im/canal/record
https://reidoscanais.im/canal/recordnews
https://reidoscanais.im/canal/redetv
https://reidoscanais.im/canal/rit
https://reidoscanais.im/canal/saborearte
https://reidoscanais.im/canal/sbt
https://reidoscanais.im/canal/sbtnews
https://reidoscanais.im/canal/sonychannel
https://reidoscanais.im/canal/sonymovies
https://reidoscanais.im/canal/space
https://reidoscanais.im/canal/sportv
https://reidoscanais.im/canal/sportv2
https://reidoscanais.im/canal/sportv3
https://reidoscanais.im/canal/sportynet
https://reidoscanais.im/canal/sportynetplus
https://reidoscanais.im/canal/sportynetplus2
https://reidoscanais.im/canal/sportynetplus3
https://reidoscanais.im/canal/studiouniversal
https://reidoscanais.im/canal/telecineaction
https://reidoscanais.im/canal/telecinecult
https://reidoscanais.im/canal/telecinefun
https://reidoscanais.im/canal/telecinepipoca
https://reidoscanais.im/canal/telecinepremium
https://reidoscanais.im/canal/telecinetouch
https://reidoscanais.im/canal/tlc
https://reidoscanais.im/canal/tnt
https://reidoscanais.im/canal/tntnovelas
https://reidoscanais.im/canal/tntseries
https://reidoscanais.im/canal/tooncast
https://reidoscanais.im/canal/aparecida
https://reidoscanais.im/canal/tvbrasil
https://reidoscanais.im/canal/tvcultura
https://reidoscanais.im/canal/tvgazeta
https://reidoscanais.im/canal/tvnovotempo
https://reidoscanais.im/canal/tvratimbum
https://reidoscanais.im/canal/universaltv
https://reidoscanais.im/canal/usa
https://reidoscanais.im/canal/warnertv
https://reidoscanais.im/canal/woohoo
https://reidoscanais.im/canal/xsports

https://reidoscanais.im/canal/globosp
`;


/* EXTRAI O ÚLTIMO TRECHO DA URL */

function extrairUltimoTrecho(valor) {
  try {
    const url = new URL(valor);
    const partes = url.pathname.split("/").filter(Boolean);

    return partes.length
      ? decodeURIComponent(partes[partes.length - 1])
      : "";

  } catch {
    return valor
      .split(/[/?#]/)
      .filter(Boolean)
      .pop() || "";
  }
}


/* GERA O NOME DO CANAL */

function tituloDoLink(valor) {
  return extrairUltimoTrecho(valor)
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, letra => letra.toUpperCase())
    || "Canal sem nome";
}


/* MONTA A LISTA DE CANAIS */

window.CANAIS = linksTexto
  .split(/\r?\n/)
  .map(linha => linha.trim())
  .filter(linha => linha && !linha.startsWith("#"))
  .map((entrada, indice) => {

    const slug = extrairUltimoTrecho(entrada);

    const endereco = USAR_BASE_URL
      ? BASE_URL.replace(/\/+$/, "") + "/" + encodeURIComponent(slug)
      : entrada;

    return {
      id: `canal-${indice + 1}`,
      nome: tituloDoLink(entrada),
      categoria: "Outros",
      url: endereco
    };

  })
  .filter(canal => canal.url);


/* VERIFICAÇÃO */

console.log("CANAIS DE TV — BY NEL");
console.log("Total de canais:", window.CANAIS.length);
console.log("Primeiro canal:", window.CANAIS[0]);
console.table(window.CANAIS);


/* ==========================================
   PLAYLISTS M3U / M3U8 — BY NEL
   ========================================== */

window.PLAYLISTS_M3U = [

  {
    id: "lista-tv-principal",
    nome: "TV Ao Vivo — By Nel",
    descricao: "Lista de canais ao vivo",
    conteudo: `
#EXTM3U
#EXTINF:-1 group-title="Notícias",STV Plus
https://d25usgadphhwvr.cloudfront.net/hls/stv-plus1920x1080/playlist.m3u8
#EXTINF:-1 group-title="Notícias",SBT News
https://sbtnews.maissbt.com/index.m3u8
#EXTINF:-1 group-title="Notícias",Record News (Samsung TV Plus)
https://rnw-rn-samsungtvplus.otteravision.com/rnw/rn/rnw_rn.m3u8
#EXTINF:-1 group-title="TV Aberta",Globo HD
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


/* ==========================================
   LEITOR DE PLAYLISTS M3U
   ========================================== */

window.processarPlaylistM3U = function(conteudo) {

  const linhas = conteudo
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map(linha => linha.trim())
    .filter(Boolean);

  const canais = [];

  let dados = {
    nome: "",
    categoria: "Outros",
    logo: ""
  };

  for (const linha of linhas) {

    if (linha.startsWith("#EXTINF:")) {

      const separador = linha.lastIndexOf(",");

      const metadados = separador >= 0
        ? linha.substring(0, separador)
        : linha;

      dados.nome = separador >= 0
        ? linha.substring(separador + 1).trim()
        : "Canal sem nome";

      dados.categoria =
        metadados.match(/group-title="([^"]*)"/i)?.[1]
        || "Outros";

      dados.logo =
        metadados.match(/tvg-logo="([^"]*)"/i)?.[1]
        || "";

    } else if (
      !linha.startsWith("#") &&
      /^https?:\/\//i.test(linha)
    ) {

      canais.push({
        id: `m3u-${canais.length + 1}`,
        nome: dados.nome || "Canal sem nome",
        categoria: dados.categoria || "Outros",
        logo: dados.logo,
        url: linha
      });

      dados = {
        nome: "",
        categoria: "Outros",
        logo: ""
      };

    }

  }

  return canais;
};


/* ==========================================
   RESUMO DAS PLAYLISTS
   ========================================== */

console.log("PLAYLISTS M3U:", window.PLAYLISTS_M3U.length);

window.PLAYLISTS_M3U.forEach(lista => {
  const canais = window.processarPlaylistM3U(lista.conteudo);

  console.log(
    `${lista.nome}: ${canais.length} canais`
  );
});
