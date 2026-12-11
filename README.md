# SIGEC — Sistema de Gestão de Cemitério

Sistema web completo para administração de cemitério: cadastro de falecidos, controle de sepulturas, registro de sepultamentos, arquivamento de documentos digitalizados, backup e trilha de auditoria.

Roda inteiramente no navegador — **não precisa de servidor, banco de dados externo nem instalação**. Os dados ficam no armazenamento local (IndexedDB) do próprio navegador.

---

## Funcionalidades

### Painel
- Totais de falecidos, sepultamentos, sepulturas e documentos
- Taxa de ocupação das sepulturas
- Sepultamentos do mês
- Sepultamentos recentes e gráficos de barras (sepulturas por status, documentos por tipo)

### Falecidos
- Nome, datas de nascimento e óbito (com cálculo automático da idade)
- CPF com máscara, RG, sexo, estado civil, filiação, naturalidade
- Causa da morte e número da certidão de óbito
- Vínculo com sepultura
- Ficha individual com histórico de sepultamentos e documentos

### Sepulturas
- Quadra/setor, número, tipo (cova, jazigo, gaveta, mausoléu, ossário...)
- Status: livre, ocupada, reservada, em manutenção, perpétua
- Responsável/concessionário, CPF, telefone, endereço
- Datas de aquisição e vencimento da concessão
- Lista de ocupantes

### Sepultamentos
- Vínculo entre falecido e sepultura
- Data e hora, responsável, cartório/serviço funerário, nº da declaração
- Tipo: sepultamento, exumação, translado, crematório, ossário
- Atualiza automaticamente o status da sepultura para "ocupada"

### Documentos
- 13 tipos pré-cadastrados (certidão de óbito, RG, CPF, contrato, autorização de exumação, guia de recolhimento, entre outros)
- Upload do arquivo digitalizado (PDF, imagem) — fica guardado junto do registro
- Número, data de emissão, órgão emissor
- Local de arquivo físico (pasta/gaveta) e situação
- Abrir ou baixar o anexo a qualquer momento

### Backup e auditoria
- **Backup completo** em `.json`, incluindo os documentos anexados codificados em base64
- **Restauração** por arquivo, substituindo os dados atuais
- **Exportação CSV** de falecidos e documentos, pronta para Excel (com acentuação correta)
- **Trilha de auditoria**: registra cadastro, edição, exclusão, backup, restauração e downloads, com data/hora
- Indicador do espaço usado no navegador

---

## Como rodar

### Opção 1 — Publicar no GitHub Pages (recomendado)

1. Crie um repositório no GitHub (pode ser público ou privado).
2. Envie os arquivos deste projeto para o repositório:
   ```bash
   git init
   git add .
   git commit -m "Sistema de gestão de cemitério"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git
   git push -u origin main
   ```
3. No repositório, vá em **Settings → Pages**.
4. Em *Source*, escolha **Deploy from a branch**, selecione a branch `main` e a pasta `/ (root)`.
5. Salve. Em alguns minutos o sistema estará em:
   `https://SEU-USUARIO.github.io/SEU-REPOSITORIO/`

### Opção 2 — Rodar localmente

Basta abrir o arquivo `index.html` no navegador. Ou, para servir por HTTP:

```bash
python3 -m http.server 8000
```
Depois acesse `http://localhost:8000`.

> **Atenção:** o sistema é 100% front-end. No GitHub Pages ele funciona, mas como os dados ficam no navegador de cada pessoa, cada computador terá seu próprio banco. Para uso em rede com vários usuários, seria necessário adicionar um back-end (veja *Evoluções possíveis*).

---

## Estrutura do projeto

```
gestao-cemiterio/
├── index.html          # Interface completa (SPA, uma página só)
├── css/
│   └── style.css       # Estilos (tema escuro, responsivo, com CSS de impressão)
├── js/
│   ├── storage.js      # Camada de dados: IndexedDB, backup, restauração, log
│   └── app.js          # Interface, formulários, relatórios e eventos
├── docs/
│   └── MANUAL.md       # Manual de uso detalhado
├── README.md
├── LICENSE
└── .gitignore
```

---

## Tecnologia

- HTML5, CSS3 e JavaScript puro (ES6+) — sem frameworks, sem build, sem dependências
- IndexedDB para dados e anexos
- FileReader / Blob para manipulação de arquivos
- Compatível com Chrome, Edge, Firefox e Safari atuais

---

## Cuidados importantes

- **Backup é obrigatório.** Os dados vivem no navegador: limpar os dados do navegador, trocar de máquina ou usar outro navegador significa perder tudo o que não tiver backup. Exporte o `.json` com frequência e guarde em local seguro.
- **Não use em modo anônimo/privado** — o banco é apagado ao fechar o navegador.
- **Não commit no GitHub os arquivos de backup** (`.json` com dados de pessoas) — o `.gitignore` já bloqueia isso. Dados de falecidos são dados pessoais sensíveis, protegidos pela LGPD: mantenha o repositório privado e nunca publique backup com dados reais.
- Anexos muito grandes (acima de ~4 MB) podem estourar o limite do navegador. Para grandes volumes, registre o local físico do documento em papel e anexe apenas o essencial.

---

## Evoluções possíveis

- Back-end com autenticação de usuários e banco compartilhado (Node.js + Express + PostgreSQL, ou Supabase/Firebase)
- Geração de contratos e declarações em PDF a partir dos registros
- Mapa visual do cemitério com situação de cada sepultura
- Relatórios de inadimplência das concessões
- Módulo de exumação com prazos legais e notificação de familiares
- App mobile (PWA) com funcionamento offline

---

## Licença

MIT — use, modifique e distribua livremente.
