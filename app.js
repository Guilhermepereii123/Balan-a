let port = null, reader = null, pesoAtual = 0, timeoutWatchdog;

document.addEventListener('DOMContentLoaded', () => {
    if (!localStorage.getItem('numero_comanda')) {
        localStorage.setItem('numero_comanda', '5001');
    }
    atualizarInterfaceHistorico();
});

async function conectar() {
    try {
        port = await navigator.serial.requestPort();
        await port.open({ baudRate: 9600 });
        document.getElementById('statusBox').innerText = "✅ BALANÇA CONECTADA";
        document.getElementById('statusBox').style.color = "#27ae60";
        lerDados();
    } catch (err) { alert("Erro ao conectar."); }
}

async function lerDados() {
    const decoder = new TextDecoder();
    let acumulador = "";
    while (port && port.readable) {
        reader = port.readable.getReader();
        try {
            while (true) {
                const { value, done } = await reader.read();
                if (done) break;
                acumulador += decoder.decode(value);
                clearTimeout(timeoutWatchdog);
                timeoutWatchdog = setTimeout(() => { atualizarVisores(0); }, 1000);
                if (acumulador.includes("\r") || acumulador.includes("\n")) {
                    let num = acumulador.replace(/[^0-9]/g, '');
                    if (num.length > 0) {
                        atualizarVisores(parseFloat(num) / 1000);
                    }
                    acumulador = "";
                }
            }
        } catch (err) { break; } finally { reader.releaseLock(); }
    }
}

function atualizarVisores(peso) {
    pesoAtual = peso;
    document.getElementById('pesoVisor').innerText = peso.toFixed(3).replace('.', ',');
    let totalRef = peso * 74.90; 
    document.getElementById('totalVisor').innerText = totalRef.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function imprimirDireto(preco, nome) {
    if (pesoAtual <= 0.015) {
        document.getElementById('logMsg').innerHTML = "<span style='color:var(--danger)'>COLOQUE O PRATO!</span>";
        return;
    }

    const agora = new Date();
    const dataFormatada = agora.toLocaleDateString('pt-BR');
    const horaFormatada = agora.toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'});
    
    let comandaAtual = parseInt(localStorage.getItem('numero_comanda'));
    let valorNumerico = pesoAtual * preco;
    let totalFormatado = valorNumerico.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    let pesoFormatado = pesoAtual.toFixed(3).replace('.', ',');

    salvarVenda({ 
        comanda: comandaAtual,
        data: dataFormatada, 
        hora: horaFormatada, 
        produto: nome, 
        peso: pesoFormatado, 
        total: totalFormatado, 
        valorNum: valorNumerico 
    });

    document.getElementById('print-comanda').innerText = comandaAtual;
    document.getElementById('print-data').innerText = dataFormatada + " " + horaFormatada;
    document.getElementById('print-prod').innerText = nome;
    document.getElementById('print-peso').innerText = pesoFormatado;
    document.getElementById('print-preco').innerText = preco.toFixed(2).replace('.',',');
    document.getElementById('print-total').innerText = totalFormatado;

    window.print();

    localStorage.setItem('numero_comanda', comandaAtual + 1);

    document.getElementById('logMsg').innerHTML = `<span style="color:var(--success)">✅ COMANDA ${comandaAtual} IMPRESSA</span>`;
    setTimeout(() => { document.getElementById('logMsg').innerText = ""; }, 2500);
}

function toggleMenu() { document.getElementById('sideMenu').classList.toggle('active'); }

function salvarVenda(item) {
    let dados = JSON.parse(localStorage.getItem('buffet_data') || '[]');
    dados.unshift(item);
    localStorage.setItem('buffet_data', JSON.stringify(dados));
    atualizarInterfaceHistorico();
}

function atualizarInterfaceHistorico() {
    let dados = JSON.parse(localStorage.getItem('buffet_data') || '[]');
    let html = "";
    let soma = 0;
    dados.forEach(item => {
        html += `<tr><td>${item.comanda}</td><td>${item.hora}</td><td>${item.total}</td></tr>`;
        soma += item.valorNum || 0;
    });
    document.getElementById('tabelaCorpo').innerHTML = html;
    document.getElementById('somaDia').innerText = soma.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    document.getElementById('proxComandaDisplay').innerText = localStorage.getItem('numero_comanda');
}

function configurarComanda() {
    let novoNum = prompt("Próximo número da comanda:", localStorage.getItem('numero_comanda'));
    if (novoNum !== null && !isNaN(novoNum)) {
        localStorage.setItem('numero_comanda', novoNum);
        atualizarInterfaceHistorico();
    }
}

function limparHistorico() {
    if(confirm("Deseja apagar o histórico e faturamento?")) {
        localStorage.removeItem('buffet_data');
        atualizarInterfaceHistorico();
    }
}

function exportarCSV() {
    let dados = JSON.parse(localStorage.getItem('buffet_data') || '[]');
    let csv = "Comanda;Data;Hora;Produto;Peso;Total\n" + dados.map(i => `${i.comanda};${i.data};${i.hora};${i.produto};${i.peso};${i.total}`).join("\n");
    let blob = new Blob(["\ufeff" + csv], { type: 'text/csv;charset=utf-8' });
    let link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "caixa_vendas.csv";
    link.click();
}

window.addEventListener('keydown', (e) => { if (e.key === "F4") conectar(); });