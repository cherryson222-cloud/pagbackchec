import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public")); // serve o HTML

const PAGBANK_TOKEN = process.env.PAGBANK_TOKEN;
const PAGBANK_ENV = process.env.PAGBANK_ENV || "sandbox";
const SITE_URL = process.env.SITE_URL || "http://localhost:3000";

// URL base da API muda entre sandbox e produção
const PAGBANK_API_BASE =
  PAGBANK_ENV === "producao" || PAGBANK_ENV === "production"
    ? "https://api.pagseguro.com"
    : "https://sandbox.api.pagseguro.com";

// -----------------------------------------------------------------
// ROTA 1: cria o pedido/checkout no PagBank e retorna o link de pagamento
// -----------------------------------------------------------------
app.post("/api/criar-pedido", async (req, res) => {
  try {
    const { descricao, valorEmCentavos, quantidade = 1, emailCliente, nomeCliente } = req.body;

    if (!descricao || !valorEmCentavos) {
      return res.status(400).json({ erro: "descricao e valorEmCentavos são obrigatórios" });
    }

    const payload = {
      reference_id: `pedido-${Date.now()}`,
      customer: {
        name: nomeCliente || "Cliente",
        email: emailCliente || "cliente@example.com",
      },
      items: [
        {
          reference_id: "item-1",
          name: descricao,
          quantity: quantidade,
          unit_amount: valorEmCentavos, // valor em CENTAVOS. R$ 49,90 = 4990
        },
      ],
      // Para onde o PagBank redireciona o cliente após pagar
      redirect_url: `${SITE_URL}/obrigado.html`,
      // Onde o PagBank vai avisar seu backend sobre mudanças de status (assíncrono)
      notification_urls: [`${SITE_URL}/api/webhook-pagbank`],
    };

    const resposta = await fetch(`${PAGBANK_API_BASE}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PAGBANK_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      console.error("Erro do PagBank:", dados);
      return res.status(resposta.status).json({ erro: "Falha ao criar checkout", detalhes: dados });
    }

    // A resposta traz um array de "links". Procuramos o link com rel "PAY"
    const linkPagamento = dados.links?.find((l) => l.rel === "PAY")?.href;

    if (!linkPagamento) {
      return res.status(500).json({ erro: "PagBank não retornou link de pagamento", detalhes: dados });
    }

    return res.json({ linkPagamento });
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: "Erro interno ao criar pedido" });
  }
});

// -----------------------------------------------------------------
// ROTA 2: recebe as notificações de status de pagamento do PagBank
// (é aqui que você deve confirmar de verdade se o pagamento aconteceu,
// e não confiar apenas no redirect do navegador)
// -----------------------------------------------------------------
app.post("/api/webhook-pagbank", (req, res) => {
  console.log("Notificação recebida do PagBank:", JSON.stringify(req.body, null, 2));

  // TODO: aqui você deve:
  // 1. Validar a autenticidade da notificação (ver doc do PagBank sobre assinatura)
  // 2. Consultar o status real do pedido na API do PagBank (GET /orders/{id})
  // 3. Atualizar seu banco de dados (marcar pedido como pago, liberar produto, etc.)

  res.sendStatus(200); // sempre responda 200 rápido, para o PagBank não reenviar
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  console.log(`Ambiente PagBank: ${PAGBANK_ENV} (${PAGBANK_API_BASE})`);
});