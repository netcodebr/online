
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
