
const CATALOG_URL = "data/catalog.json";

let allChannels = [];
let hls = null;

const $ = id => document.getElementById(id);

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));

}


// CARREGAR CATÁLOGO

async function loadCatalog() {

    $("channels").innerHTML =
        '<p>Carregando catálogo...</p>';

    try {

        const response = await fetch(
            `${CATALOG_URL}?v=${Date.now()}`,
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        allChannels = data.channels || [];

        $("total").textContent =
            allChannels.length.toLocaleString("pt-BR");

        $("online").textContent =
            allChannels.filter(
                c => c.check?.status === "online"
            ).length.toLocaleString("pt-BR");

        $("cats").textContent =
            Object.keys(data.categories || {}).length;

        $("updated").textContent =
            data.updated_at
                ? new Date(data.updated_at).toLocaleString("pt-BR")
                : "—";

        // CATEGORIAS

        const select = $("category");

        select.innerHTML =
            '<option value="">Todas as categorias</option>';

        Object.keys(data.categories || {})
            .sort((a, b) => a.localeCompare(b, "pt-BR"))
            .forEach(category => {

                select.add(
                    new Option(
                        `${category} (${data.categories[category]})`,
                        category
                    )
                );

            });

        renderChannels();

        renderSources(data.sources || []);

        renderHistory();

    } catch (error) {

        $("channels").innerHTML =
            `<p class="empty">
                Erro ao carregar catálogo:
                ${escapeHTML(error.message)}
            </p>`;

    }

}


// PESQUISAR E FILTRAR

function renderChannels() {

    const query = $("search").value
        .trim()
        .toLocaleLowerCase("pt-BR");

    const category = $("category").value;

    const status = $("status").value;

    const filtered = allChannels.filter(channel => {

        const matchesName =
            !query ||
            `${channel.name} ${channel.group}`
                .toLocaleLowerCase("pt-BR")
                .includes(query);

        const matchesCategory =
            !category || channel.group === category;

        const matchesStatus =
            !status ||
            (channel.check?.status || "nao_testado") === status;

        return matchesName && matchesCategory && matchesStatus;

    });

    $("shown").textContent =
        `${filtered.length} canais encontrados`;

    $("channels").innerHTML = filtered
        .slice(0, 1000)
        .map(channel => `

            <button
                class="channel"
                data-id="${escapeHTML(channel.id)}"
            >

                <img
                    class="logo"
                    src="${escapeHTML(channel.logo || "")}"
                    alt=""
                    loading="lazy"
                    onerror="this.style.visibility='hidden'"
                >

                <span class="channel-info">

                    <b>${escapeHTML(channel.name)}</b>

                    <small>
                        ${escapeHTML(channel.group)}
                        ·
                        ${escapeHTML(channel.check?.status || "nao_testado")}
                    </small>

                </span>

                <i
                    class="dot ${escapeHTML(channel.check?.status || "")}"
                ></i>

            </button>

        `).join("") ||
        '<p class="empty">Nenhum canal encontrado.</p>';


    document.querySelectorAll(".channel").forEach(button => {

        button.addEventListener("click", () => {

            playChannel(button.dataset.id);

        });

    });

}


// REPRODUZIR CANAL

function playChannel(id) {

    const channel = allChannels.find(
        item => item.id === id
    );

    if (!channel) return;

    $("playing").textContent = channel.name;

    $("playingGroup").textContent = channel.group;

    $("playError").textContent = "";

    $("placeholder").style.display = "none";

    const video = $("video");

    if (hls) {

        hls.destroy();

        hls = null;

    }

    video.pause();

    video.removeAttribute("src");

    video.load();


    if (window.Hls && Hls.isSupported()) {

        hls = new Hls();

        hls.loadSource(channel.url);

        hls.attachMedia(video);

        hls.on(
            Hls.Events.ERROR,
            (_, data) => {

                if (data.fatal) {

                    $("playError").textContent =
                        "Falha na reprodução. Verifique o link, CORS ou compatibilidade.";

                }

            }
        );

    }

    else if (
        video.canPlayType("application/vnd.apple.mpegurl")
    ) {

        video.src = channel.url;

    }

    else {

        $("playError").textContent =
            "Seu navegador não suporta reprodução HLS.";

        return;

    }

    video.play().catch(() => {

        $("playError").textContent =
            "Não foi possível iniciar. Tente outro canal.";

    });

}


// EXIBIR FONTES

function renderSources(sources) {

    $("sources").innerHTML =

        "<h3>Fontes cadastradas</h3><ul>" +

        sources.map(source => `

            <li>

                ${escapeHTML(source.url)}

                — ${escapeHTML(source.status)}

                (${source.channels || 0} canais)

                ${escapeHTML(source.error || "")}

            </li>

        `).join("") +

        "</ul>";

}


// HISTÓRICO

async function renderHistory() {

    try {

        const response = await fetch(
            `data/history.json?v=${Date.now()}`,
            { cache: "no-store" }
        );

        if (!response.ok) return;

        const history = await response.json();

        $("history").innerHTML =

            "<h3>Histórico de atualizações</h3><ul>" +

            history.map(item => `

                <li>

                    ${new Date(item.updated_at).toLocaleString("pt-BR")}

                    — ${item.channels_total} canais

                    — ${item.online} online

                    — ${item.sources_ok}/${item.sources_total} fontes OK

                </li>

            `).join("") +

            "</ul>";

    } catch (error) {

        console.error("Erro ao carregar histórico:", error);

    }

}


// EVENTOS

$("search").addEventListener(
    "input",
    renderChannels
);

$("category").addEventListener(
    "change",
    renderChannels
);

$("status").addEventListener(
    "change",
    renderChannels
);

$("reload").addEventListener(
    "click",
    loadCatalog
);


// INICIALIZAR

loadCatalog();
