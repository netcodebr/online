// Cloudflare Worker: repassa o EPG liberando o acesso pelo navegador
export default {
  async fetch() {
    const r = await fetch("https://epg.lat/files/br.xml.gz", { cf: { cacheTtl: 3600, cacheEverything: true } });
    return new Response(r.body, {
      status: r.status,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Content-Type": "application/gzip",
        "Cache-Control": "public, max-age=3600"
      }
    });
  }
};
