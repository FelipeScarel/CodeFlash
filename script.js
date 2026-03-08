// --- SELETORES ---
const promptInput = document.getElementById("prompt-principal");
const blocoCodigo = document.getElementById("bloco-codigo");
const resultadoCodigo = document.getElementById("resultado-codigo");
const btnEnviar = document.querySelector(".botao-enviar");
const welcomeScreen = document.getElementById("welcome-screen");
const containerResultado = document.getElementById("container-resultado");
const zonaInputCentral = document.querySelector(".zona-input");

const barraRefinar = document.getElementById("barra-refinar");
const inputRefinar = document.getElementById("input-refinar");
const btnRefinarAcao = document.getElementById("btn-refinar-acao");

const btnCopiar = document.getElementById("btn-copiar");
const btnBaixar = document.getElementById("btn-baixar");

const loaderPreview = document.getElementById("loader-preview");
const loaderCodigo = document.getElementById("loader-codigo");

// --- CONFIGURAÇÃO DA API ---
const ENDERECO_API = "https://models.inference.ai.azure.com/chat/completions";
const MINHA_CHAVE = "Bearer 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";
const MODELO_IA = "gpt-4o"; // Ajustado para o ID oficial disponível no GitHub Models
let historico = JSON.parse(localStorage.getItem("codeflash_history")) || [];

// --- CONTROLE DE LOADING ANIMADO ---
function toggleLoading(estado) {
    if (estado) {
        if (loaderPreview) loaderPreview.style.display = "block";
        if (loaderCodigo) loaderCodigo.style.display = "flex";
        blocoCodigo.style.opacity = "0.2";
        resultadoCodigo.style.opacity = "0.1";
    } else {
        if (loaderPreview) loaderPreview.style.display = "none";
        if (loaderCodigo) loaderCodigo.style.display = "none";
        blocoCodigo.style.opacity = "1";
        resultadoCodigo.style.opacity = "1";
    }
}

// --- FUNÇÃO DE LIMPEZA DE MARKDOWN ---
function limparCodigo(str) {
    return str
        .replace(/```html/gi, "")
        .replace(/```sql/gi, "")
        .replace(/```css/gi, "")
        .replace(/```javascript/gi, "")
        .replace(/```/g, "")
        .trim();
}

// --- FUNÇÃO ATUALIZAR INTERFACE ---
function atualizarPreview(codigo) {
    const codigoLimpo = limparCodigo(codigo);
    blocoCodigo.textContent = codigoLimpo;
    
    setTimeout(() => {
        resultadoCodigo.srcdoc = codigoLimpo;
    }, 50);

    if (window.Prism) Prism.highlightElement(blocoCodigo);
    return codigoLimpo;
}

// --- FUNÇÃO GERAR ---
async function handleGerar() {
    const promptUsuario = promptInput.value.trim();
    if (!promptUsuario) return;

    welcomeScreen.style.display = "none";
    containerResultado.style.display = "flex";
    zonaInputCentral.style.display = "none";
    
    toggleLoading(true);
    btnEnviar.disabled = true;

    try {
        const resposta = await fetch(ENDERECO_API, {
            method: "POST",
            headers: { 
                "Content-Type": "application/json", 
                "Authorization": MINHA_CHAVE 
            },
            body: JSON.stringify({
                model: MODELO_IA,
                messages: [
                    { role: "system", content: "Você é o CodeFlash. Retorne APENAS HTML." },
                    { role: "user", content: `Crie: ${promptUsuario}` }
                ],
                temperature: 0.1 
            })
        });

        if (!resposta.ok) {
            const erroTxt = await resposta.text();
            throw new Error(`Erro ${resposta.status}: ${erroTxt}`);
        }

        const dados = await resposta.json();
        if (dados.choices) {
            const final = atualizarPreview(dados.choices[0].message.content);
            barraRefinar.style.display = "block";
            salvarNoHistorico(promptUsuario, final);
        }
    } catch (erro) {
        console.error(erro);
        alert("A API parou: " + erro.message);
    } finally {
        toggleLoading(false);
        btnEnviar.disabled = false;
    }
}

// --- FUNÇÃO REFINAR ---
async function executarRefinamento() {
    const ajuste = inputRefinar.value.trim();
    let codigoAtual = blocoCodigo.textContent;
    
    if (!ajuste || !codigoAtual) return;

    toggleLoading(true);
    btnRefinarAcao.disabled = true;

    const codigoReduzido = codigoAtual.length > 8000 ? codigoAtual.substring(0, 8000) : codigoAtual;

    try {
        const resposta = await fetch(ENDERECO_API, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": MINHA_CHAVE },
            body: JSON.stringify({
                model: MODELO_IA,
                messages: [
                    { 
                        role: "system", 
                        content: "Você é um especialista em UI/UX. Retorne o código INTEIRO atualizado com os ajustes. Não use explicações, retorne apenas o código." 
                    },
                    { role: "user", content: `CÓDIGO BASE:\n${codigoReduzido}\n\nAJUSTE SOLICITADO: ${ajuste}` }
                ],
                temperature: 0.2
            })
        });

        const dados = await resposta.json();
        if (dados.choices) {
            const final = atualizarPreview(dados.choices[0].message.content);
            salvarNoHistorico(`Ajuste: ${ajuste}`, final);
            inputRefinar.value = "";
        } else {
            alert("A API demorou a responder. Tente um ajuste mais simples.");
        }
    } catch (e) {
        alert("Erro ao refinar. Tente novamente em alguns segundos.");
    } finally {
        toggleLoading(false);
        btnRefinarAcao.disabled = false;
    }
}

// --- BOTÕES E HISTÓRICO ---
btnCopiar.onclick = () => {
    navigator.clipboard.writeText(blocoCodigo.textContent).then(() => {
        const originalText = btnCopiar.innerText;
        btnCopiar.innerText = "Copiado! ✅";
        setTimeout(() => btnCopiar.innerText = originalText, 2000);
    });
};

btnBaixar.onclick = () => {
    const blob = new Blob([blocoCodigo.textContent], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `codeflash-${Date.now()}.html`;
    a.click();
};

window.limparTodoHistorico = function() {
    if(confirm("Deseja apagar todo o histórico e resetar a tela?")) {
        historico = [];
        localStorage.removeItem("codeflash_history");
        renderizarHistorico();
        location.reload(); 
    }
};

function salvarNoHistorico(titulo, codigo) {
    const novoItem = {
        id: Date.now(),
        titulo: titulo.length > 30 ? titulo.substring(0, 30) + "..." : titulo,
        codigo: codigo
    };
    historico = [novoItem, ...historico.slice(0, 19)];
    localStorage.setItem("codeflash_history", JSON.stringify(historico));
    renderizarHistorico();
}

function renderizarHistorico() {
    const lista = document.getElementById("lista-historico");
    if (!lista) return;
    lista.innerHTML = "";
    historico.forEach(item => {
        const div = document.createElement("div");
        div.className = "item-historico";
        div.innerHTML = `<span>${item.titulo}</span><button class="btn-remover-item" onclick="excluirItem(${item.id}, event)">×</button>`;
        div.onclick = () => {
            welcomeScreen.style.display = "none";
            containerResultado.style.display = "flex";
            barraRefinar.style.display = "block";
            zonaInputCentral.style.display = "none";
            atualizarPreview(item.codigo);
        };
        lista.appendChild(div);
    });
}

window.excluirItem = function(id, event) {
    event.stopPropagation();
    historico = historico.filter(i => i.id !== id);
    localStorage.setItem("codeflash_history", JSON.stringify(historico));
    renderizarHistorico();
};

promptInput.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleGerar(); }};
inputRefinar.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); executarRefinamento(); }};

renderizarHistorico();