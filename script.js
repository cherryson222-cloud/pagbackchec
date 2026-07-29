const btnComprar = document.getElementById("btnComprar");
const mensagemErro = document.getElementById("mensagemErro");

btnComprar.addEventListener("click", async () => {
  btnComprar.disabled = true;
  btnComprar.textContent = "Processando...";
  mensagemErro.textContent = "";

  try {
    const resposta = await fetch("/api/criar-pedido", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        descricao: "Nome do Produto",
        valorEmCentavos: 4990, // R$ 49,90
        quantidade: 1,
        nomeCliente: "Cliente Teste",
        emailCliente: "cliente@example.com"
      })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error(dados.erro || "Erro ao criar pedido");
    }

    // Redireciona o cliente para a página de pagamento do PagBank
    window.location.href = dados.linkPagamento;

  } catch (erro) {
    mensagemErro.textContent = "Não foi possível iniciar o pagamento. Tente novamente.";
    btnComprar.disabled = false;
    btnComprar.textContent = "Finalizar compra";
  }
});