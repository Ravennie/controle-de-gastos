<img src="site/logo.svg" width="72" alt="">

# Folgômetro

App de controle de gastos (PWA) para planejar o mês: entradas, contas fixas, parcelas e a folga de cada mês. Os dados ficam cifrados no seu aparelho; o servidor só consulta a Pluggy, e apenas se você conectar os bancos.

https://github.com/user-attachments/assets/17b4e36e-2559-45fe-b6af-851d6940da27

**Guia de instalação passo a passo: https://folgometro.vercel.app**

## Instalar no PC (Windows)

Você só precisa fazer os passos 1 a 4 uma vez.

### 1. Instale os programas

- **Node.js**, versão LTS (24 ou mais recente): https://nodejs.org
- **Git**: https://git-scm.com/downloads

Nos dois, pode avançar com as opções padrão.

### 2. Abra o Prompt de Comando

Aperte a tecla Windows, digite `cmd` e tecle Enter. Confira se deu certo:

```bat
node -v
git --version
```

Cada comando deve mostrar um número de versão. Se aparecer "não é reconhecido", feche a janela, abra outra e tente de novo.

### 3. Baixe o projeto

```bat
cd %USERPROFILE%\Documents
git clone --depth 1 https://github.com/Ravennie/controle-de-gastos.git
cd controle-de-gastos
```

### 4. Instale as dependências

```bat
npm install
```

### 5. Abra o app

```bat
npm run dev
```

Deixe essa janela aberta e acesse **http://localhost:5173** no Chrome ou no Edge.

Na primeira vez, crie a senha do cofre (12 caracteres ou mais) ou toque em **Ver com dados de exemplo** só para conhecer. **Essa senha não pode ser recuperada**, então guarde-a bem.

Para fechar o app, volte à janela preta e aperte `Ctrl + C`.

### Nas próximas vezes

```bat
cd %USERPROFILE%\Documents\controle-de-gastos
npm run dev
```

### Atualizar para a versão mais nova

```bat
cd %USERPROFILE%\Documents\controle-de-gastos
git pull
npm install
```

## Seus dados não vêm junto com o projeto

Os lançamentos ficam no navegador em que você usa o app, e não neste repositório. Para levá-los a outro PC ou navegador:

1. No app atual, abra **Ajustes** e baixe o backup (arquivo `.gastos`).
2. No app novo, na tela inicial, clique em **Restaurar backup**, escolha o arquivo e digite a senha do cofre.

A versão publicada na internet e a do `localhost` também têm cofres separados.

## Problemas comuns

| O que aparece | O que fazer |
| --- | --- |
| `npm.ps1 não pode ser carregado` | Você está no PowerShell. Use o Prompt de Comando (`cmd`). |
| O endereço mostrado é `localhost:5174`, não `5173` | O app já está aberto em outra janela. Feche-a e rode de novo: em outro endereço, seu cofre não aparece. |
| "Os bancos ainda não foram conectados no servidor" | Falta configurar a Pluggy (abaixo). O resto do app funciona sem ela. |

## Conectar os bancos (opcional)

Usa Open Finance, via Meu Pluggy. Sem isso, basta lançar os gastos à mão.

1. Crie a conta em https://meu.pluggy.ai e conecte Nubank, Inter e Banco do Brasil.
2. Crie a conta em https://dashboard.pluggy.ai (mesmo e-mail) e uma aplicação.
3. Na aplicação, crie uma conexão escolhendo o conector **MeuPluggy** (não o banco direto) e guarde o `itemId` de cada uma.
4. Na pasta do projeto, crie o `.env` a partir do modelo e preencha todos os campos:

   ```bat
   copy .env.example .env
   notepad .env
   ```

5. Reinicie o app (`Ctrl + C` e `npm run dev`), entre em http://localhost:5173/login.html com o `APP_LOGIN` e a `APP_PASSWORD` que você definiu e toque em **Ajustes > Buscar agora**.

O Client Secret da Pluggy vale 180 dias: renove antes disso. O arquivo `.env` guarda suas senhas e nunca deve ser enviado ao GitHub (o `.gitignore` já o bloqueia).

## Publicar na Vercel (opcional)

Cadastre as mesmas variáveis do `.env` como secretas no projeto da Vercel e publique com `vercel deploy --prod`. Depois de mudar uma variável, publique de novo.

## Segurança

- Dados cifrados com AES-256-GCM; chave protegida por senha (Argon2id, 64 MiB) e, opcionalmente, passkey com PRF.
- Não existe recuperação de senha. Baixe um backup com frequência: limpar os dados do navegador apaga o cofre.
- Na versão publicada, há um login único por variáveis (`APP_LOGIN`, `APP_PASSWORD`, `SESSION_SECRET`): sem ele o servidor não entrega o app nem os dados. A sessão dura 30 dias. No `localhost`, só a busca nos bancos pede esse login.
- `/api/sync` exige esse login, não grava nem registra dados. CSP restrita em `vercel.json`.
- A Pluggy, como intermediária, tem acesso aos dados bancários que você autorizar.

## Regras de cálculo

- Compra no cartão conta no mês do vencimento da fatura; o pagamento da fatura é ignorado para não duplicar.
- Gastos variáveis futuros usam a média dos últimos 3 meses fechados, somada aos gastos avulsos já planejados.

## Desenvolvimento

```sh
npm test         # testes
npm run build    # checagem de tipos e versão de produção em dist/
```

O site que ensina a instalar fica em [`site/`](site/index.html): HTML, CSS e JavaScript puros, sem etapa de build.

## Licença

[MIT](LICENSE). A fonte Inter usa a [SIL Open Font License](https://openfontlicense.org).
