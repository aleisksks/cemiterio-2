# Manual de uso — SIGEC

Guia prático do Sistema de Gestão de Cemitério.

---

## 1. Primeiro acesso

Ao abrir o sistema pela primeira vez, o banco está vazio. A ordem recomendada de trabalho é:

1. Cadastrar as **sepulturas** que o cemitério possui
2. Cadastrar os **falecidos**
3. Registrar os **sepultamentos** (liga falecido ↔ sepultura)
4. Arquivar os **documentos** de cada falecido

Não é obrigatório seguir essa ordem, mas o vínculo entre sepultamento e sepultura só funciona se ambos já existirem.

---

## 2. Navegação

As seis abas no topo cobrem todas as funções:

| Aba | O que faz |
|---|---|
| **Painel** | Números gerais, sepultamentos recentes e gráficos |
| **Falecidos** | Cadastro e ficha de cada falecido |
| **Sepulturas** | Quadras, números, tipos, responsáveis |
| **Sepultamentos** | Registro de cada inumação, exumação ou translado |
| **Documentos** | Arquivo digital dos documentos de cada falecido |
| **Backup & Auditoria** | Exportar, restaurar, exportar CSV e ver o histórico |

**Atalhos de teclado:** `Alt + 1` a `Alt + 6` trocam de aba.

---

## 3. Cadastrar um falecido

Na aba **Falecidos**, clique em **+ Novo falecido**.

Campos obrigatórios: apenas **nome**. Os demais são opcionais, mas quanto mais completo o cadastro, mais útil a ficha fica depois.

- **CPF** é formatado automaticamente enquanto você digita.
- **Idade** é calculada sozinha a partir das datas de nascimento e óbito.
- **Sepultura vinculada** permite ligar o falecido a um jazigo já cadastrado.

Para ver tudo de um falecido — dados, sepultamentos e documentos — clique em **Ficha**.

### Editar e excluir
**Editar** abre o mesmo formulário com os dados preenchidos. **Excluir** remove o registro e, junto dele, os sepultamentos e documentos vinculados — o sistema avisa antes de confirmar.

---

## 4. Cadastrar uma sepultura

Na aba **Sepulturas**, clique em **+ Nova sepultura**.

- **Quadra/Setor** e **Número** identificam a unidade (aparecem como `Q A · Nº 123`).
- **Tipo**: cova simples, jazigo, gaveta/nicho, mausoléu, túmulo perpétuo ou ossário.
- **Status**: livre, ocupada, reservada, em manutenção ou perpétua.
- **Vencimento da concessão** serve para controlar a validade do contrato com a família.
- **Responsável** é o titular/concessionário, com CPF, telefone e endereço de contato.

O status muda automaticamente para **Ocupada** quando você registra um sepultamento nessa sepultura. Sepulturas marcadas como **perpétua** não mudam de status.

Em **Detalhes** você vê todos os ocupantes daquela sepultura.

---

## 5. Registrar um sepultamento

Na aba **Sepultamentos**, clique em **+ Novo sepultamento**.

Obrigatórios: **falecido**, **sepultura** e **data**.

- O sistema vincula o falecido à sepultura automaticamente
- Marca a sepultura como ocupada
- Guarda cartório/serviço funerário, número da declaração e quem autorizou
- **Tipo** cobre sepultamento, exumação, translado, crematório e ossário — use o mesmo formulário para todos

---

## 6. Arquivar documentos

Na aba **Documentos**, clique em **+ Arquivar documento**.

1. Escolha o **falecido** e o **tipo de documento** (13 opções prontas: certidão de óbito, RG, CPF, contrato de sepultura, autorização de exumação, guia de recolhimento e outras)
2. Preencha número, data de emissão e órgão emissor
3. Em **Local de arquivo físico**, registre onde está o papel (ex.: "Pasta 12, gaveta 3")
4. Em **Arquivo digitalizado**, anexe o PDF ou a foto do documento
5. Salve

Depois disso, os botões **Abrir** e **Baixar** ficam disponíveis na lista.

> **Limite de tamanho:** anexos acima de ~4 MB podem estourar o armazenamento do navegador. Para documentos volumosos, registre o local físico do papel e anexe só o essencial.

---

## 7. Backup — a rotina mais importante

Na aba **Backup & Auditoria**:

### Exportar backup completo
Botão **⬇ Exportar backup completo**. Gera um arquivo `sigec-backup-AAAA-MM-DD-HH-MM-SS.json` com:

- Todos os falecidos, sepulturas, sepultamentos e documentos
- Todos os arquivos anexados (codificados em base64)
- A trilha de auditoria

Guarde esse arquivo em local seguro: pendrive, HD externo ou nuvem.

### Restaurar backup
Selecione o `.json` e clique em **⬆ Restaurar agora**. A restauração **substitui** todos os dados atuais — o sistema pede confirmação antes.

Também há o botão **Backup** no topo da tela, que exporta direto sem precisar trocar de aba.

### Exportar para planilha
**⬇ Exportar CSV (planilha)** gera dois arquivos, um de falecidos e um de documentos, já com acentuação correta para abrir no Excel.

### Apagar todos os dados
**🗑 Apagar todos os dados** zera o sistema (com duas confirmações). Use apenas se tiver backup.

### Trilha de auditoria
Todo cadastro, edição, exclusão, backup, restauração e download fica registrado com data e hora. Dá para exportar em CSV para prestação de contas.

---

## 8. Busca

Cada aba tem um campo de busca no topo:

- **Falecidos**: busca por nome, CPF, RG, filiação e nº da certidão
- **Sepulturas**: busca por quadra, número, tipo, status e responsável
- **Sepultamentos**: busca por falecido, responsável, cartório e nº da declaração
- **Documentos**: busca por tipo, falecido, número e observações

A busca ignora acentos e maiúsculas.

---

## 9. Imprimir

O sistema tem folha de estilo de impressão: o menu, os botões e o rodapé desaparecem ao imprimir, restando o conteúdo em fundo branco. Use `Ctrl + P` (ou `Cmd + P`) na aba desejada.

---

## 10. Perguntas frequentes

**Os dados ficam salvos onde?**
No armazenamento local do navegador (IndexedDB), na máquina que você está usando. Nada é enviado para a internet.

**Posso acessar de outro computador?**
Os dados não acompanham você. Para isso, exporte o backup em uma máquina e restaure na outra.

**Perdi os dados ao limpar o histórico do navegador. E agora?**
Se tiver um backup `.json`, restaure pela aba Backup. É exatamente para isso que a rotina de backup existe.

**Funciona no celular?**
A interface é responsiva e funciona, mas o uso em computador é bem mais confortável para cadastros longos.

**Posso usar dois navegadores ao mesmo tempo?**
Pode, mas cada um terá um banco separado. Escolha uma máquina e um navegador como oficial.

**O sistema avisa quando o armazenamento está cheio?**
Sim — o indicador no topo da tela fica amarelo quando o uso passa de 75% da cota do navegador. Quando isso acontecer, exporte e limpe anexos antigos.

**É seguro guardar esses dados no GitHub?**
O repositório guarda apenas o código, nunca os dados. Mantenha o repositório **privado** e jamais faça commit de arquivos de backup — eles contêm dados pessoais de falecidos e familiares, protegidos pela LGPD.
