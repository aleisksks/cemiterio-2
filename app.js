/* ============================================================
   SIGEC — Aplicação (interface, formulários, relatórios)
   ============================================================ */
(function () {
  'use strict';

  const S = window.SIGEC_STORAGE;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const state = {
    falecidos: [],
    sepulturas: [],
    sepultamentos: [],
    documentos: [],
    anexos: [],
    log: [],
    filters: { falecidos: '', sepulturas: '', sepultamentos: '', documentos: '' }
  };

  const TIPOS_SEPULTURA = ['Cova simples', 'Jazigo', 'Gaveta / Nicho', 'Mausoléu', 'Túmulo perpétuo', 'Ossário'];
  const STATUS_SEPULTURA = ['Livre', 'Ocupada', 'Reservada', 'Em manutenção', 'Perpétua'];
  const TIPOS_DOC = [
    'Certidão de óbito',
    'Declaração de óbito',
    'Documento de identidade (RG)',
    'CPF',
    'Certidão de casamento',
    'Certidão de nascimento',
    'Comprovante de residência',
    'Contrato de sepultura',
    'Autorização de exumação',
    'Guia de recolhimento / taxa',
    'Laudo médico',
    'Procuração',
    'Outros'
  ];

  const LABELS = {
    falecidos: 'Falecidos',
    sepulturas: 'Sepulturas',
    sepultamentos: 'Sepultamentos',
    documentos: 'Documentos',
    anexos: 'Anexos',
    log: 'Trilha de auditoria'
  };

  /* ============================================================
     Utilidades
     ============================================================ */
  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    const p = String(iso).slice(0, 10).split('-');
    if (p.length !== 3) return esc(iso);
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  function fmtDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return esc(iso);
    return d.toLocaleString('pt-BR');
  }

  function fmtBytes(b) {
    if (!b && b !== 0) return '—';
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    if (b < 1024 * 1024 * 1024) return (b / 1048576).toFixed(2) + ' MB';
    return (b / 1073741824).toFixed(2) + ' GB';
  }

  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function maskCpf(v) {
    const d = String(v || '').replace(/\D/g, '').slice(0, 11);
    if (d.length <= 3) return d;
    if (d.length <= 6) return d.slice(0, 3) + '.' + d.slice(3);
    if (d.length <= 9) return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6);
    return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9);
  }

  function ageAt(birth, death) {
    if (!birth || !death) return null;
    const b = new Date(birth), d = new Date(death);
    if (isNaN(b) || isNaN(d)) return null;
    let a = d.getFullYear() - b.getFullYear();
    const m = d.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && d.getDate() < b.getDate())) a--;
    return a >= 0 ? a : null;
  }

  function toast(msg, type) {
    const el = $('#toast');
    el.textContent = msg;
    el.className = 'toast toast-' + (type || 'ok');
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, 3400);
  }

  function download(filename, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function csvCell(v) {
    const s = v === null || v === undefined ? '' : String(v);
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function toCsv(headers, rows) {
    const lines = [headers.map(csvCell).join(';')];
    rows.forEach(r => lines.push(r.map(csvCell).join(';')));
    // BOM: faz o Excel pt-BR abrir os acentos corretamente
    return '\uFEFF' + lines.join('\r\n');
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  }

  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl).split(',');
    const meta = parts[0] || '';
    const b64 = parts[1] || '';
    const mime = (meta.match(/:(.*?);/) || [])[1] || 'application/octet-stream';
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function looksLikeText(file) {
    const t = (file && file.type) || '';
    if (t.startsWith('text/')) return true;
    return /\.(txt|csv|json|md|log)$/i.test((file && file.name) || '');
  }

  /* ============================================================
     Carga e estado
     ============================================================ */
  async function reload() {
    state.falecidos = await S.all('falecidos');
    state.sepulturas = await S.all('sepulturas');
    state.sepultamentos = await S.all('sepultamentos');
    state.documentos = await S.all('documentos');
    state.anexos = await S.all('anexos');
    state.log = await S.readLog(200);
  }

  function falecidoById(id) {
    return state.falecidos.find(f => f.id === id) || null;
  }
  function sepulturaById(id) {
    return state.sepulturas.find(s => s.id === id) || null;
  }
  function nomeFalecido(id) {
    const f = falecidoById(id);
    return f ? f.nome : '(não informado)';
  }
  function rotuloSepultura(s) {
    if (!s) return '—';
    return 'Q' + (s.quadra || '?') + ' · Nº ' + (s.numero || '?');
  }
  function docsDoFalecido(falecidoId) {
    return state.documentos.filter(d => d.falecidoId === falecidoId);
  }
  function ocupantesDe(sepulturaId) {
    return state.sepultamentos.filter(s => s.sepulturaId === sepulturaId);
  }
  function anexoByDoc(docId) {
    return state.anexos.find(a => a.documentoId === docId) || null;
  }
  function statusSepultura(s) {
    if (s.status) return s.status;
    return ocupantesDe(s.id).length ? 'Ocupada' : 'Livre';
  }
  function tagClass(v) {
    const t = norm(v);
    if (/livre|ativo|arquivado|conclu/.test(t)) return 'tag-ok';
    if (/ocupada|perpétua|perpetua|reservada/.test(t)) return 'tag-info';
    if (/manuten|pendente|analise|análise/.test(t)) return 'tag-warn';
    if (/exumad|encerrad|cancelad/.test(t)) return 'tag-danger';
    return '';
  }

  /* ============================================================
     Painel
     ============================================================ */
  function renderDashboard() {
    const totalSep = state.sepulturas.length;
    const ocupadas = state.sepulturas.filter(s => norm(statusSepultura(s)) === 'ocupada').length;
    const livres = state.sepulturas.filter(s => norm(statusSepultura(s)) === 'livre').length;
    const ocupacao = totalSep ? Math.round((ocupadas / totalSep) * 100) : 0;
    const docsComAnexo = state.documentos.filter(d => anexoByDoc(d.id)).length;

    const sepMes = state.sepultamentos.filter(s => {
      if (!s.data) return false;
      const d = new Date(s.data);
      const n = new Date();
      return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear();
    }).length;

    const stats = [
      { label: 'Falecidos cadastrados', value: state.falecidos.length, sub: 'registros no sistema' },
      { label: 'Sepultamentos', value: state.sepultamentos.length, sub: sepMes + ' neste mês' },
      { label: 'Sepulturas', value: totalSep, sub: livres + ' livres · ' + ocupadas + ' ocupadas' },
      { label: 'Taxa de ocupação', value: ocupacao + '%', sub: 'das sepulturas cadastradas' },
      { label: 'Documentos', value: state.documentos.length, sub: docsComAnexo + ' com arquivo anexado' }
    ];

    $('#statsGrid').innerHTML = stats.map(s =>
      '<div class="stat"><span class="label">' + esc(s.label) + '</span>' +
      '<span class="value">' + esc(s.value) + '</span>' +
      '<span class="sub">' + esc(s.sub) + '</span></div>'
    ).join('');

    // Sepultamentos recentes
    const recentes = state.sepultamentos.slice().sort((a, b) =>
      String(b.data || '').localeCompare(String(a.data || ''))
    ).slice(0, 6);

    $('#recentBurials').innerHTML = recentes.length
      ? recentes.map(s =>
          '<div class="mini-item"><div><strong>' + esc(nomeFalecido(s.falecidoId)) + '</strong>' +
          '<div class="meta">' + esc(rotuloSepultura(sepulturaById(s.sepulturaId))) +
          (s.responsavel ? ' · Resp.: ' + esc(s.responsavel) : '') + '</div></div>' +
          '<span class="meta">' + fmtDate(s.data) + '</span></div>'
        ).join('')
      : '<p class="empty">Nenhum sepultamento registrado.</p>';

    // Barras: sepulturas por status
    const porStatus = {};
    STATUS_SEPULTURA.forEach(s => { porStatus[s] = 0; });
    state.sepulturas.forEach(s => {
      const st = statusSepultura(s);
      porStatus[st] = (porStatus[st] || 0) + 1;
    });
    $('#graveChart').innerHTML = barChart(porStatus);

    // Barras: documentos por tipo
    const porTipo = {};
    state.documentos.forEach(d => { porTipo[d.tipo || 'Outros'] = (porTipo[d.tipo || 'Outros'] || 0) + 1; });
    $('#docChart').innerHTML = barChart(porTipo, 'Nenhum documento arquivado.');
  }

  function barChart(map, emptyMsg) {
    const entries = Object.keys(map).filter(k => map[k] > 0).sort((a, b) => map[b] - map[a]);
    if (!entries.length) return '<p class="empty">' + esc(emptyMsg || 'Sem dados para exibir.') + '</p>';
    const max = Math.max.apply(null, entries.map(k => map[k]));
    return entries.map(k => {
      const pct = max ? Math.round((map[k] / max) * 100) : 0;
      return '<div class="bar-row"><span>' + esc(k) + '</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + pct + '%"></span></span>' +
        '<span class="bar-val">' + map[k] + '</span></div>';
    }).join('');
  }

  /* ============================================================
     Tabelas
     ============================================================ */
  function renderFalecidos() {
    const q = norm(state.filters.falecidos);
    const rows = state.falecidos.filter(f => {
      if (!q) return true;
      return norm([f.nome, f.cpf, f.rg, f.nomeMae, f.nomePai, f.certidaoObito].join(' ')).includes(q);
    }).sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'));

    $('#tbodyFalecidos').innerHTML = rows.map(f => {
      const sep = f.sepulturaId ? sepulturaById(f.sepulturaId) : null;
      const nDocs = docsDoFalecido(f.id).length;
      return '<tr>' +
        '<td><strong>' + esc(f.nome) + '</strong>' +
          (f.cpf ? '<div class="meta" style="color:var(--muted);font-size:12px">CPF ' + esc(f.cpf) + '</div>' : '') +
          (f.nomeMae ? '<div style="color:var(--muted);font-size:12px">Mãe: ' + esc(f.nomeMae) + '</div>' : '') +
        '</td>' +
        '<td class="num">' + fmtDate(f.nascimento) + '</td>' +
        '<td class="num">' + fmtDate(f.obito) + '</td>' +
        '<td>' + (sep ? esc(rotuloSepultura(sep)) : '<span style="color:var(--muted)">—</span>') + '</td>' +
        '<td><span class="tag ' + (nDocs ? 'tag-info' : '') + '">' + nDocs + '</span></td>' +
        '<td><div class="row">' +
          '<button class="btn btn-sm" data-act="ver-falecido" data-id="' + esc(f.id) + '">Ficha</button>' +
          '<button class="btn btn-sm" data-act="edit-falecido" data-id="' + esc(f.id) + '">Editar</button>' +
          '<button class="btn btn-sm btn-danger" data-act="del-falecido" data-id="' + esc(f.id) + '">Excluir</button>' +
        '</div></td></tr>';
    }).join('');

    $('#emptyFalecidos').hidden = rows.length > 0;
  }

  function renderSepulturas() {
    const q = norm(state.filters.sepulturas);
    const rows = state.sepulturas.filter(s => {
      if (!q) return true;
      return norm([s.quadra, s.numero, s.tipo, s.status, s.responsavel, s.observacoes].join(' ')).includes(q);
    }).sort((a, b) =>
      String(a.quadra || '').localeCompare(String(b.quadra || ''), 'pt-BR') ||
      String(a.numero || '').localeCompare(String(b.numero || ''), 'pt-BR', { numeric: true })
    );

    $('#tbodySepulturas').innerHTML = rows.map(s => {
      const oc = ocupantesDe(s.id).length;
      const st = statusSepultura(s);
      return '<tr>' +
        '<td>' + esc(s.quadra || '—') + '</td>' +
        '<td class="num">' + esc(s.numero || '—') + '</td>' +
        '<td>' + esc(s.tipo || '—') + '</td>' +
        '<td><span class="tag ' + tagClass(st) + '">' + esc(st) + '</span></td>' +
        '<td>' + (s.responsavel ? esc(s.responsavel) : '<span style="color:var(--muted)">—</span>') + '</td>' +
        '<td><span class="tag ' + (oc ? 'tag-info' : '') + '">' + oc + '</span></td>' +
        '<td><div class="row">' +
          '<button class="btn btn-sm" data-act="ver-sepultura" data-id="' + esc(s.id) + '">Detalhes</button>' +
          '<button class="btn btn-sm" data-act="edit-sepultura" data-id="' + esc(s.id) + '">Editar</button>' +
          '<button class="btn btn-sm btn-danger" data-act="del-sepultura" data-id="' + esc(s.id) + '">Excluir</button>' +
        '</div></td></tr>';
    }).join('');

    $('#emptySepulturas').hidden = rows.length > 0;
  }

  function renderSepultamentos() {
    const q = norm(state.filters.sepultamentos);
    const rows = state.sepultamentos.filter(s => {
      if (!q) return true;
      return norm([nomeFalecido(s.falecidoId), s.responsavel, s.cartorio, s.numeroDeclaracao, s.observacoes].join(' ')).includes(q);
    }).sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));

    $('#tbodySepultamentos').innerHTML = rows.map(s => {
      const sep = sepulturaById(s.sepulturaId);
      return '<tr>' +
        '<td class="num">' + fmtDate(s.data) + '</td>' +
        '<td><strong>' + esc(nomeFalecido(s.falecidoId)) + '</strong></td>' +
        '<td>' + esc(rotuloSepultura(sep)) + '</td>' +
        '<td>' + (s.responsavel ? esc(s.responsavel) : '—') + '</td>' +
        '<td>' + esc(s.cartorio || '—') +
          (s.numeroDeclaracao ? '<div style="color:var(--muted);font-size:12px">Decl. ' + esc(s.numeroDeclaracao) + '</div>' : '') +
        '</td>' +
        '<td><div class="row">' +
          '<button class="btn btn-sm" data-act="edit-sepultamento" data-id="' + esc(s.id) + '">Editar</button>' +
          '<button class="btn btn-sm btn-danger" data-act="del-sepultamento" data-id="' + esc(s.id) + '">Excluir</button>' +
        '</div></td></tr>';
    }).join('');

    $('#emptySepultamentos').hidden = rows.length > 0;
  }

  function renderDocumentos() {
    const q = norm(state.filters.documentos);
    const rows = state.documentos.filter(d => {
      if (!q) return true;
      return norm([d.tipo, nomeFalecido(d.falecidoId), d.numero, d.observacoes, d.orgao]).includes(q);
    }).sort((a, b) => String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')));

    $('#tbodyDocumentos').innerHTML = rows.map(d => {
      const an = anexoByDoc(d.id);
      return '<tr>' +
        '<td><span class="tag tag-info">' + esc(d.tipo || 'Outros') + '</span></td>' +
        '<td><strong>' + esc(nomeFalecido(d.falecidoId)) + '</strong></td>' +
        '<td class="num">' + esc(d.numero || '—') + '</td>' +
        '<td class="num">' + fmtDate(d.emissao) + '</td>' +
        '<td>' + (an
          ? esc(an.nome) + '<div style="color:var(--muted);font-size:12px">' + esc(an.tipo || 'arquivo') + '</div>'
          : '<span style="color:var(--muted)">sem arquivo</span>') + '</td>' +
        '<td class="num">' + fmtBytes(an ? an.tamanho : 0) + '</td>' +
        '<td><div class="row">' +
          (an ? '<button class="btn btn-sm" data-act="abrir-anexo" data-id="' + esc(d.id) + '">Abrir</button>' : '') +
          (an ? '<button class="btn btn-sm" data-act="baixar-anexo" data-id="' + esc(d.id) + '">Baixar</button>' : '') +
          '<button class="btn btn-sm" data-act="edit-documento" data-id="' + esc(d.id) + '">Editar</button>' +
          '<button class="btn btn-sm btn-danger" data-act="del-documento" data-id="' + esc(d.id) + '">Excluir</button>' +
        '</div></td></tr>';
    }).join('');

    $('#emptyDocumentos').hidden = rows.length > 0;
  }

  function renderLog() {
    const rows = state.log.slice(0, 80);
    $('#tbodyLog').innerHTML = rows.map(l =>
      '<tr><td class="num">' + fmtDateTime(l.ts) + '</td>' +
      '<td><span class="tag">' + esc(l.action) + '</span></td>' +
      '<td>' + esc(LABELS[l.entity] || l.entity || '—') + '</td>' +
      '<td>' + esc(l.detail || '') + '</td></tr>'
    ).join('');
    $('#emptyLog').hidden = rows.length > 0;
  }

  async function renderStorageInfo() {
    const u = await S.usage();
    const totalAnexos = state.anexos.reduce((a, x) => a + (x.tamanho || 0), 0);
    const itens = [
      ['Anexos armazenados', state.anexos.length + ' arquivo(s)'],
      ['Espaço dos anexos', fmtBytes(totalAnexos)],
      ['Uso total do navegador', fmtBytes(u.usage)],
      ['Cota disponível', u.quota ? fmtBytes(u.quota) : 'não informada'],
      ['Registros de auditoria', state.log.length]
    ];
    $('#storageInfo').innerHTML = itens.map(i =>
      '<div class="mini-item"><span>' + esc(i[0]) + '</span><span class="meta">' + esc(i[1]) + '</span></div>'
    ).join('');
    const badge = $('#storageBadge');
    if (u.quota && u.usage / u.quota > 0.75) {
      badge.className = 'badge badge-warn';
      badge.textContent = 'Armazenamento acima de 75%';
    } else {
      badge.className = 'badge badge-ok';
      badge.textContent = 'Banco local ativo';
    }
  }

  function renderAll() {
    renderDashboard();
    renderFalecidos();
    renderSepulturas();
    renderSepultamentos();
    renderDocumentos();
    renderLog();
    renderStorageInfo();
  }

  /* ============================================================
     Modal e formulários
     ============================================================ */
  let anexoPendente = null;

  function closeModal() {
    $('#modal').hidden = true;
    $('#modalForm').innerHTML = '';
    anexoPendente = null;
  }

  function openModal(title, html, onSubmit) {
    $('#modalTitle').textContent = title;
    const form = $('#modalForm');
    form.innerHTML = html;
    form.onsubmit = (e) => {
      e.preventDefault();
      onSubmit(form);
    };
    $('#modal').hidden = false;
    const first = form.querySelector('input,select,textarea');
    if (first) first.focus();
  }

  function field(label, name, opts) {
    const o = opts || {};
    const id = 'f_' + name;
    let input;
    if (o.type === 'select') {
      input = '<select id="' + id + '" name="' + name + '"' + (o.required ? ' required' : '') + '>' +
        '<option value="">— selecione —</option>' +
        (o.options || []).map(v => '<option value="' + esc(v) + '">' + esc(v) + '</option>').join('') +
        '</select>';
    } else if (o.type === 'textarea') {
      input = '<textarea id="' + id + '" name="' + name + '" placeholder="' + esc(o.placeholder || '') + '"></textarea>';
    } else if (o.type === 'file') {
      input = '<input type="file" id="' + id + '" name="' + name + '" class="input" accept="' + esc(o.accept || '') + '">';
    } else {
      input = '<input type="' + (o.type || 'text') + '" id="' + id + '" name="' + name + '"' +
        ' class="input" placeholder="' + esc(o.placeholder || '') + '"' +
        (o.step ? ' step="' + esc(o.step) + '"' : '') +
        (o.required ? ' required' : '') + '>';
    }
    return '<div class="field"><label for="' + id + '">' + esc(label) +
      (o.required ? ' *' : '') + '</label>' + input + '</div>';
  }

  function fieldRow(inner) { return '<div class="field-row">' + inner + '</div>'; }

  function val(form, name) {
    const el = form.elements[name];
    if (!el) return '';
    return String(el.value || '').trim();
  }

  /* ---------- Falecido ---------- */
  function formFalecido(rec) {
    const r = rec || {};
    const optsSep = state.sepulturas.map(s => ({
      id: s.id,
      label: rotuloSepultura(s) + ' — ' + (s.tipo || 'sem tipo')
    }));
    const sepField =
      '<div class="field"><label for="f_sepulturaId">Sepultura vinculada</label>' +
      '<select id="f_sepulturaId" name="sepulturaId"><option value="">— nenhuma —</option>' +
      optsSep.map(o => '<option value="' + esc(o.id) + '"' + (r.sepulturaId === o.id ? ' selected' : '') + '>' +
        esc(o.label) + '</option>').join('') + '</select></div>';

    return field('Nome completo', 'nome', { required: true, placeholder: 'Nome do falecido' }) +
      fieldRow(
        field('Data de nascimento', 'nascimento', { type: 'date' }) +
        field('Data do óbito', 'obito', { type: 'date' })
      ) +
      fieldRow(
        field('CPF', 'cpf', { placeholder: '000.000.000-00' }) +
        field('RG / Documento', 'rg', { placeholder: 'Número do documento' })
      ) +
      fieldRow(
        field('Sexo', 'sexo', { type: 'select', options: ['Feminino', 'Masculino', 'Não informado'] }) +
        field('Estado civil', 'estadoCivil', { type: 'select', options: ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União estável', 'Não informado'] })
      ) +
      fieldRow(
        field('Nome da mãe', 'nomeMae', { placeholder: 'Filiação materna' }) +
        field('Nome do pai', 'nomePai', { placeholder: 'Filiação paterna' })
      ) +
      field('Naturalidade', 'naturalidade', { placeholder: 'Cidade / UF de nascimento' }) +
      field('Causa da morte', 'causaMorte', { type: 'textarea', placeholder: 'Informação declarada no atestado' }) +
      field('Nº da certidão de óbito', 'certidaoObito', { placeholder: 'Número e livro / folha' }) +
      sepField +
      field('Observações', 'observacoes', { type: 'textarea' });
  }

  async function salvarFalecido(form, id) {
    const rec = {
      id: id || S.uid('fal'),
      nome: val(form, 'nome'),
      nascimento: val(form, 'nascimento'),
      obito: val(form, 'obito'),
      cpf: maskCpf(val(form, 'cpf')),
      rg: val(form, 'rg'),
      sexo: val(form, 'sexo'),
      estadoCivil: val(form, 'estadoCivil'),
      nomeMae: val(form, 'nomeMae'),
      nomePai: val(form, 'nomePai'),
      naturalidade: val(form, 'naturalidade'),
      causaMorte: val(form, 'causaMorte'),
      certidaoObito: val(form, 'certidaoObito'),
      sepulturaId: val(form, 'sepulturaId'),
      observacoes: val(form, 'observacoes'),
      atualizadoEm: new Date().toISOString()
    };
    if (!id) rec.criadoEm = rec.atualizadoEm;
    if (!rec.nome) { toast('Informe o nome do falecido.', 'error'); return; }

    const anterior = id ? falecidoById(id) : null;
    if (anterior && anterior.criadoEm) rec.criadoEm = anterior.criadoEm;

    await S.put('falecidos', rec);

    // sincroniza vínculo sepultura <-> falecido
    if (anterior && anterior.sepulturaId && anterior.sepulturaId !== rec.sepulturaId) {
      const oldS = sepulturaById(anterior.sepulturaId);
      if (oldS && oldS.falecidoId === id) await S.put('sepulturas', Object.assign({}, oldS, { falecidoId: '' }));
    }
    if (rec.sepulturaId) {
      const sep = sepulturaById(rec.sepulturaId);
      if (sep) await S.put('sepulturas', Object.assign({}, sep, { falecidoId: rec.id }));
    }

    await S.log(id ? 'Edição' : 'Cadastro', 'falecidos', rec.nome);
    await reload(); renderAll(); closeModal();
    toast(id ? 'Falecido atualizado.' : 'Falecido cadastrado.', 'ok');
  }

  /* ---------- Sepultura ---------- */
  function formSepultura(rec) {
    const r = rec || {};
    return fieldRow(
      field('Quadra / Setor', 'quadra', { required: true, placeholder: 'Ex.: A' }) +
      field('Número', 'numero', { required: true, placeholder: 'Ex.: 123' })
    ) +
      fieldRow(
        field('Tipo', 'tipo', { type: 'select', options: TIPOS_SEPULTURA }) +
        field('Status', 'status', { type: 'select', options: STATUS_SEPULTURA })
      ) +
      field('Responsável / Concessionário', 'responsavel', { placeholder: 'Nome do titular' }) +
      fieldRow(
        field('CPF do responsável', 'cpfResponsavel', { placeholder: '000.000.000-00' }) +
        field('Telefone de contato', 'telefone', { placeholder: '(00) 00000-0000' })
      ) +
      fieldRow(
        field('Data de aquisição', 'aquisicao', { type: 'date' }) +
        field('Data de vencimento (concessão)', 'vencimento', { type: 'date' })
      ) +
      field('Endereço do responsável', 'endereco', { placeholder: 'Rua, número, bairro, cidade' }) +
      field('Observações', 'observacoes', { type: 'textarea' });
  }

  async function salvarSepultura(form, id) {
    const anterior = id ? sepulturaById(id) : null;
    const rec = {
      id: id || S.uid('sep'),
      quadra: val(form, 'quadra'),
      numero: val(form, 'numero'),
      tipo: val(form, 'tipo'),
      status: val(form, 'status'),
      responsavel: val(form, 'responsavel'),
      cpfResponsavel: maskCpf(val(form, 'cpfResponsavel')),
      telefone: val(form, 'telefone'),
      aquisicao: val(form, 'aquisicao'),
      vencimento: val(form, 'vencimento'),
      endereco: val(form, 'endereco'),
      observacoes: val(form, 'observacoes'),
      falecidoId: anterior ? anterior.falecidoId : '',
      atualizadoEm: new Date().toISOString()
    };
    if (!rec.quadra || !rec.numero) { toast('Informe quadra e número.', 'error'); return; }
    if (anterior && anterior.criadoEm) rec.criadoEm = anterior.criadoEm;
    else rec.criadoEm = rec.atualizadoEm;

    await S.put('sepulturas', rec);
    await S.log(id ? 'Edição' : 'Cadastro', 'sepulturas', rotuloSepultura(rec));
    await reload(); renderAll(); closeModal();
    toast(id ? 'Sepultura atualizada.' : 'Sepultura cadastrada.', 'ok');
  }

  /* ---------- Sepultamento ---------- */
  function formSepultamento(rec) {
    const r = rec || {};
    const optsFal = state.falecidos.map(f => ({ id: f.id, label: f.nome + (f.cpf ? ' — ' + f.cpf : '') }));
    const optsSep = state.sepulturas.map(s => ({ id: s.id, label: rotuloSepultura(s) + ' — ' + (s.tipo || '') }));

    const selFal = '<div class="field"><label for="f_falecidoId">Falecido *</label>' +
      '<select id="f_falecidoId" name="falecidoId" required><option value="">— selecione —</option>' +
      optsFal.map(o => '<option value="' + esc(o.id) + '"' + (r.falecidoId === o.id ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') +
      '</select></div>';

    const selSep = '<div class="field"><label for="f_sepulturaId">Sepultura *</label>' +
      '<select id="f_sepulturaId" name="sepulturaId" required><option value="">— selecione —</option>' +
      optsSep.map(o => '<option value="' + esc(o.id) + '"' + (r.sepulturaId === o.id ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') +
      '</select></div>';

    return selFal + selSep +
      fieldRow(
        field('Data do sepultamento', 'data', { type: 'date', required: true }) +
        field('Hora', 'hora', { type: 'time' })
      ) +
      field('Responsável pela autorização', 'responsavel', { placeholder: 'Nome de quem autorizou' }) +
      fieldRow(
        field('Cartório / Serviço funerário', 'cartorio', { placeholder: 'Nome do cartório ou funerária' }) +
        field('Nº da declaração', 'numeroDeclaracao', { placeholder: 'Número do documento' })
      ) +
      fieldRow(
        field('Tipo de sepultamento', 'tipo', { type: 'select', options: ['Sepultamento', 'Exumação', 'Translado', 'Crematório', 'Ossário'] }) +
        field('Funcionário responsável', 'funcionario', { placeholder: 'Servidor que executou' })
      ) +
      field('Observações', 'observacoes', { type: 'textarea' });
  }

  async function salvarSepultamento(form, id) {
    const rec = {
      id: id || S.uid('bur'),
      falecidoId: val(form, 'falecidoId'),
      sepulturaId: val(form, 'sepulturaId'),
      data: val(form, 'data'),
      hora: val(form, 'hora'),
      responsavel: val(form, 'responsavel'),
      cartorio: val(form, 'cartorio'),
      numeroDeclaracao: val(form, 'numeroDeclaracao'),
      tipo: val(form, 'tipo') || 'Sepultamento',
      funcionario: val(form, 'funcionario'),
      observacoes: val(form, 'observacoes'),
      atualizadoEm: new Date().toISOString()
    };
    if (!rec.falecidoId || !rec.sepulturaId || !rec.data) {
      toast('Falecido, sepultura e data são obrigatórios.', 'error');
      return;
    }
    if (!id) rec.criadoEm = rec.atualizadoEm;

    await S.put('sepultamentos', rec);

    // Marca a sepultura como ocupada e vincula o falecido
    const sep = sepulturaById(rec.sepulturaId);
    if (sep && norm(sep.status) !== 'perpétua' && norm(sep.status) !== 'perpetua') {
      await S.put('sepulturas', Object.assign({}, sep, { status: 'Ocupada', falecidoId: rec.falecidoId }));
    }
    const fal = falecidoById(rec.falecidoId);
    if (fal && fal.sepulturaId !== rec.sepulturaId) {
      await S.put('falecidos', Object.assign({}, fal, { sepulturaId: rec.sepulturaId }));
    }

    await S.log(id ? 'Edição' : 'Cadastro', 'sepultamentos', nomeFalecido(rec.falecidoId) + ' · ' + fmtDate(rec.data));
    await reload(); renderAll(); closeModal();
    toast(id ? 'Sepultamento atualizado.' : 'Sepultamento registrado.', 'ok');
  }

  /* ---------- Documento ---------- */
  function formDocumento(rec) {
    const r = rec || {};
    const optsFal = state.falecidos.map(f => ({ id: f.id, label: f.nome + (f.cpf ? ' — ' + f.cpf : '') }));
    const selFal = '<div class="field"><label for="f_falecidoId">Falecido *</label>' +
      '<select id="f_falecidoId" name="falecidoId" required><option value="">— selecione —</option>' +
      optsFal.map(o => '<option value="' + esc(o.id) + '"' + (r.falecidoId === o.id ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') +
      '</select></div>';

    const an = rec ? anexoByDoc(rec.id) : null;

    return selFal +
      field('Tipo de documento', 'tipo', { type: 'select', options: TIPOS_DOC, required: true }) +
      fieldRow(
        field('Número do documento', 'numero', { placeholder: 'Número / matrícula' }) +
        field('Data de emissão', 'emissao', { type: 'date' })
      ) +
      field('Órgão emissor', 'orgao', { placeholder: 'Cartório, hospital, prefeitura...' }) +
      fieldRow(
        field('Local de arquivo físico', 'localFisico', { placeholder: 'Ex.: Pasta 12, gaveta 3' }) +
        field('Situação', 'situacao', { type: 'select', options: ['Arquivado', 'Pendente', 'Em análise', 'Baixado'] })
      ) +
      '<div class="field"><label for="f_arquivo">Arquivo digitalizado' +
        (an ? ' (atual: ' + esc(an.nome) + ')' : '') + '</label>' +
        '<input type="file" id="f_arquivo" name="arquivo" class="input">' +
        '<span class="hint" style="margin-top:6px">PDF, imagem do documento ou arquivo de texto. Fica salvo no navegador, junto do registro.</span>' +
      '</div>' +
      field('Observações', 'observacoes', { type: 'textarea' });
  }

  async function salvarDocumento(form, id) {
    const rec = {
      id: id || S.uid('doc'),
      falecidoId: val(form, 'falecidoId'),
      tipo: val(form, 'tipo'),
      numero: val(form, 'numero'),
      emissao: val(form, 'emissao'),
      orgao: val(form, 'orgao'),
      localFisico: val(form, 'localFisico'),
      situacao: val(form, 'situacao') || 'Arquivado',
      observacoes: val(form, 'observacoes'),
      atualizadoEm: new Date().toISOString()
    };
    if (!rec.falecidoId || !rec.tipo) { toast('Falecido e tipo são obrigatórios.', 'error'); return; }

    const anterior = id ? state.documentos.find(d => d.id === id) : null;
    if (anterior && anterior.criadoEm) rec.criadoEm = anterior.criadoEm;
    else rec.criadoEm = rec.atualizadoEm;

    await S.put('documentos', rec);

    const fileInput = form.elements['arquivo'];
    const file = fileInput && fileInput.files && fileInput.files[0];
    if (file) {
      if (file.size > 4 * 1024 * 1024) {
        toast('O arquivo passa de 4 MB. Guarde-o fora e registre o local físico; anexos grandes podem estourar o armazenamento do navegador.', 'warn');
      } else {
        const dataUrl = await fileToDataUrl(file);
        const existente = anexoByDoc(rec.id);
        const anexo = {
          id: existente ? existente.id : S.uid('anx'),
          documentoId: rec.id,
          nome: file.name,
          tipo: file.type,
          tamanho: file.size,
          criadoEm: new Date().toISOString(),
          conteudo: dataUrl
        };
        if (looksLikeText(file)) {
          try { anexo.texto = String(dataUrl.split(',')[1] ? atob(dataUrl.split(',')[1]) : '').slice(0, 20000); }
          catch (e) { /* binário disfarçado */ }
        }
        await S.put('anexos', anexo);
      }
    }

    await S.log(id ? 'Edição' : 'Arquivamento', 'documentos', (rec.tipo || '') + ' — ' + nomeFalecido(rec.falecidoId));
    await reload(); renderAll(); closeModal();
    toast(id ? 'Documento atualizado.' : 'Documento arquivado.', 'ok');
  }

  /* ============================================================
     Fichas (visão de detalhe)
     ============================================================ */
  function linha(label, value) {
    return '<div class="mini-item"><span>' + esc(label) + '</span><span class="meta">' +
      (value ? esc(value) : '—') + '</span></div>';
  }

  function verFalecido(id) {
    const f = falecidoById(id);
    if (!f) return;
    const sep = f.sepulturaId ? sepulturaById(f.sepulturaId) : null;
    const docs = docsDoFalecido(f.id);
    const seps = state.sepultamentos.filter(s => s.falecidoId === f.id);
    const idade = ageAt(f.nascimento, f.obito);

    const html =
      '<div class="mini-list">' +
        linha('Nome completo', f.nome) +
        linha('Nascimento', fmtDate(f.nascimento)) +
        linha('Óbito', fmtDate(f.obito) + (idade !== null ? ' (' + idade + ' anos)' : '')) +
        linha('CPF', f.cpf) +
        linha('RG', f.rg) +
        linha('Sexo', f.sexo) +
        linha('Estado civil', f.estadoCivil) +
        linha('Filiação materna', f.nomeMae) +
        linha('Filiação paterna', f.nomePai) +
        linha('Naturalidade', f.naturalidade) +
        linha('Causa da morte', f.causaMorte) +
        linha('Certidão de óbito', f.certidaoObito) +
        linha('Sepultura', sep ? rotuloSepultura(sep) + ' — ' + (sep.tipo || '') : 'Não vinculada') +
        linha('Observações', f.observacoes) +
      '</div>' +
      '<h2 style="margin-top:20px;font-size:15px;color:var(--muted)">Sepultamentos (' + seps.length + ')</h2>' +
      '<div class="mini-list">' + (seps.length ? seps.map(s =>
        '<div class="mini-item"><span>' + esc(fmtDate(s.data)) + ' · ' + esc(rotuloSepultura(sepulturaById(s.sepulturaId))) + '</span>' +
        '<span class="meta">' + esc(s.tipo || '') + '</span></div>'
      ).join('') : '<p class="empty">Nenhum sepultamento vinculado.</p>') + '</div>' +
      '<h2 style="margin-top:20px;font-size:15px;color:var(--muted)">Documentos (' + docs.length + ')</h2>' +
      '<div class="mini-list">' + (docs.length ? docs.map(d =>
        '<div class="mini-item"><span>' + esc(d.tipo) + (d.numero ? ' · nº ' + esc(d.numero) : '') + '</span>' +
        '<span class="meta">' + (anexoByDoc(d.id) ? 'com arquivo' : 'sem arquivo') + '</span></div>'
      ).join('') : '<p class="empty">Nenhum documento arquivado.</p>') + '</div>';

    openModal('Ficha de ' + f.nome, html, () => closeModal());
    $('#modalSave').style.display = 'none';
    $('#modalCancel').textContent = 'Fechar';
    $('#modal').addEventListener('hidden', () => {}, { once: true });
  }

  function verSepultura(id) {
    const s = sepulturaById(id);
    if (!s) return;
    const ocupantes = ocupantesDe(s.id);
    const html =
      '<div class="mini-list">' +
        linha('Quadra / Setor', s.quadra) +
        linha('Número', s.numero) +
        linha('Tipo', s.tipo) +
        linha('Status', statusSepultura(s)) +
        linha('Responsável', s.responsavel) +
        linha('CPF do responsável', s.cpfResponsavel) +
        linha('Telefone', s.telefone) +
        linha('Endereço', s.endereco) +
        linha('Data de aquisição', fmtDate(s.aquisicao)) +
        linha('Vencimento da concessão', fmtDate(s.vencimento)) +
        linha('Criada em', fmtDateTime(s.criadoEm)) +
        linha('Observações', s.observacoes) +
      '</div>' +
      '<h2 style="margin-top:20px;font-size:15px;color:var(--muted)">Ocupantes (' + ocupantes.length + ')</h2>' +
      '<div class="mini-list">' + (ocupantes.length ? ocupantes.map(o =>
        '<div class="mini-item"><span>' + esc(nomeFalecido(o.falecidoId)) + '</span>' +
        '<span class="meta">' + fmtDate(o.data) + '</span></div>'
      ).join('') : '<p class="empty">Nenhum sepultamento nesta sepultura.</p>') + '</div>';

    openModal('Sepultura ' + rotuloSepultura(s), html, () => closeModal());
    $('#modalSave').style.display = 'none';
    $('#modalCancel').textContent = 'Fechar';
  }

  /* ============================================================
     Anexos
     ============================================================ */
  async function abrirAnexo(docId) {
    const an = anexoByDoc(docId);
    if (!an) { toast('Este documento não tem arquivo anexado.', 'warn'); return; }
    const w = window.open('', '_blank');
    if (w) {
      w.document.write('<title>' + esc(an.nome) + '</title>' +
        '<body style="margin:0;background:#111">' +
        (String(an.tipo || '').startsWith('image/')
          ? '<img src="' + an.conteudo + '" style="max-width:100%;display:block;margin:auto">'
          : '<iframe src="' + an.conteudo + '" style="border:0;width:100vw;height:100vh"></iframe>') +
        '</body>');
      w.document.close();
    } else {
      toast('O navegador bloqueou a nova aba. Use "Baixar" para abrir o arquivo.', 'warn');
    }
  }

  function baixarAnexo(docId) {
    const an = anexoByDoc(docId);
    if (!an) { toast('Este documento não tem arquivo anexado.', 'warn'); return; }
    download(an.nome || 'documento', dataUrlToBlob(an.conteudo), an.tipo || 'application/octet-stream');
    S.log('Download', 'documentos', an.nome).then(() => { });
  }

  /* ============================================================
     Backup e exportações
     ============================================================ */
  async function exportarBackup() {
    const dump = await S.exportAll();
    await S.log('Backup', 'log', 'Exportação completa (' + dump.data.anexos.length + ' anexos)');
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    download('sigec-backup-' + stamp + '.json', JSON.stringify(dump), 'application/json');
    toast('Backup gerado com ' + dump.data.falecidos.length + ' falecidos e ' +
      dump.data.documentos.length + ' documentos.', 'ok');
    await reload(); renderAll();
  }

  async function restaurarBackup(file, modo) {
    if (!file) { toast('Selecione um arquivo de backup.', 'error'); return; }
    const texto = await file.text();
    let dump;
    try { dump = JSON.parse(texto); }
    catch (e) { toast('O arquivo não é um JSON válido.', 'error'); return; }

    const replace = modo !== 'merge';
    const confirma = confirm(replace
      ? 'Restaurar SUBSTITUI todos os dados atuais. Deseja continuar?'
      : 'Mesclar os dados do backup com os atuais?');
    if (!confirma) return;

    try {
      const report = await S.importAll(dump, replace ? 'replace' : 'merge');
      await S.log('Restauração', 'log', 'Modo ' + (replace ? 'substituir' : 'mesclar') +
        ' — ' + JSON.stringify(report));
      await reload(); renderAll();
      toast('Backup restaurado: ' + report.falecidos + ' falecidos, ' +
        report.documentos + ' documentos, ' + report.anexos + ' anexos.', 'ok');
    } catch (e) {
      toast('Falha ao restaurar: ' + e.message, 'error');
    }
  }

  function exportarCsv() {
    const headers = ['Nome', 'Nascimento', 'Óbito', 'Sexo', 'CPF', 'RG', 'Mãe', 'Pai',
      'Naturalidade', 'Causa da morte', 'Certidão de óbito', 'Sepultura', 'Observações'];
    const rows = state.falecidos.slice().sort((a, b) =>
      String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR')
    ).map(f => {
      const s = f.sepulturaId ? sepulturaById(f.sepulturaId) : null;
      return [f.nome, f.nascimento, f.obito, f.sexo, f.cpf, f.rg, f.nomeMae, f.nomePai,
        f.naturalidade, f.causaMorte, f.certidaoObito, s ? rotuloSepultura(s) : '', f.observacoes];
    });
    download('sigec-falecidos.csv', toCsv(headers, rows), 'text/csv;charset=utf-8');

    const h2 = ['Tipo', 'Falecido', 'Número', 'Emissão', 'Órgão', 'Local físico', 'Situação', 'Arquivo', 'Observações'];
    const r2 = state.documentos.map(d => {
      const a = anexoByDoc(d.id);
      return [d.tipo, nomeFalecido(d.falecidoId), d.numero, d.emissao, d.orgao,
        d.localFisico, d.situacao, a ? a.nome : '', d.observacoes];
    });
    download('sigec-documentos.csv', toCsv(h2, r2), 'text/csv;charset=utf-8');

    S.log('Exportação', 'falecidos', 'CSV de falecidos e documentos').then(() => { });
    toast('CSV gerado para planilha.', 'ok');
  }

  async function exportarLog() {
    const rows = state.log.map(l => [l.ts, l.action, LABELS[l.entity] || l.entity, l.detail]);
    download('sigec-auditoria.csv',
      toCsv(['Data/hora', 'Ação', 'Entidade', 'Detalhe'], rows), 'text/csv;charset=utf-8');
    toast('Trilha de auditoria exportada.', 'ok');
  }

  /* ============================================================
     Ações
     ============================================================ */
  const FORMS = {
    falecido: { titulo: 'Falecido', html: formFalecido, salvar: salvarFalecido, store: 'falecidos' },
    sepultura: { titulo: 'Sepultura', html: formSepultura, salvar: salvarSepultura, store: 'sepulturas' },
    sepultamento: { titulo: 'Sepultamento', html: formSepultamento, salvar: salvarSepultamento, store: 'sepultamentos' },
    documento: { titulo: 'Documento', html: formDocumento, salvar: salvarDocumento, store: 'documentos' }
  };

  function novo(tipo) {
    const cfg = FORMS[tipo];
    if (!cfg) return;
    if ((tipo === 'sepultamento' || tipo === 'documento') && !state.falecidos.length) {
      toast('Cadastre primeiro um falecido para vincular o registro.', 'warn');
      return;
    }
    if (tipo === 'sepultamento' && !state.sepulturas.length) {
      toast('Cadastre primeiro uma sepultura.', 'warn');
      return;
    }
    $('#modalSave').style.display = '';
    $('#modalCancel').textContent = 'Cancelar';
    openModal('Novo ' + cfg.titulo.toLowerCase(), cfg.html(null), (form) => cfg.salvar(form, null));
  }

  function editar(tipo, id) {
    const cfg = FORMS[tipo];
    const rec = state[cfg.store].find(x => x.id === id);
    if (!rec) return;
    $('#modalSave').style.display = '';
    $('#modalCancel').textContent = 'Cancelar';
    openModal('Editar ' + cfg.titulo.toLowerCase(), cfg.html(rec), (form) => cfg.salvar(form, id));
  }

  async function excluir(tipo, id, nome) {
    if (!confirm('Excluir "' + nome + '" definitivamente? Esta ação não pode ser desfeita.')) return;
    await S.del(tipo, id);

    if (tipo === 'falecidos') {
      for (const d of state.documentos.filter(x => x.falecidoId === id)) {
        const an = anexoByDoc(d.id);
        if (an) await S.del('anexos', an.id);
        await S.del('documentos', d.id);
      }
      for (const b of state.sepultamentos.filter(x => x.falecidoId === id)) {
        await S.del('sepultamentos', b.id);
      }
    }
    if (tipo === 'sepulturas') {
      for (const b of state.sepultamentos.filter(x => x.sepulturaId === id)) {
        await S.del('sepultamentos', b.id);
      }
    }
    if (tipo === 'documentos') {
      const an = anexoByDoc(id);
      if (an) await S.del('anexos', an.id);
    }

    await S.log('Exclusão', tipo, nome);
    await reload(); renderAll();
    toast('Registro excluído.', 'ok');
  }

  /* ============================================================
     Eventos
     ============================================================ */
  function bind() {
    // abas
    $('#tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.tab');
      if (!btn) return;
      $$('.tab').forEach(t => t.classList.toggle('active', t === btn));
      $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + btn.dataset.view));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // botões "novo"
    document.addEventListener('click', (e) => {
      const novoBtn = e.target.closest('[data-new]');
      if (novoBtn) { novo(novoBtn.dataset.new); return; }

      const act = e.target.closest('[data-act]');
      if (!act) return;
      const id = act.dataset.id;
      switch (act.dataset.act) {
        case 'ver-falecido': verFalecido(id); break;
        case 'edit-falecido': editar('falecido', id); break;
        case 'del-falecido': excluir('falecidos', id, (falecidoById(id) || {}).nome || ''); break;
        case 'ver-sepultura': verSepultura(id); break;
        case 'edit-sepultura': editar('sepultura', id); break;
        case 'del-sepultura': excluir('sepulturas', id, rotuloSepultura(sepulturaById(id))); break;
        case 'edit-sepultamento': editar('sepultamento', id); break;
        case 'del-sepultamento':
          excluir('sepultamentos', id, nomeFalecido((state.sepultamentos.find(s => s.id === id) || {}).falecidoId));
          break;
        case 'edit-documento': editar('documento', id); break;
        case 'del-documento':
          excluir('documentos', id, (state.documentos.find(d => d.id === id) || {}).tipo || '');
          break;
        case 'abrir-anexo': abrirAnexo(id); break;
        case 'baixar-anexo': baixarAnexo(id); break;
      }
    });

    // modal
    $('#modalClose').addEventListener('click', closeModal);
    $('#modalCancel').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

    // busca
    ['falecidos', 'sepulturas', 'sepultamentos', 'documentos'].forEach(k => {
      const input = $('#search' + k.charAt(0).toUpperCase() + k.slice(1));
      if (!input) return;
      input.addEventListener('input', () => {
        state.filters[k] = input.value;
        if (k === 'falecidos') renderFalecidos();
        if (k === 'sepulturas') renderSepulturas();
        if (k === 'sepultamentos') renderSepultamentos();
        if (k === 'documentos') renderDocumentos();
      });
    });

    // backup (topo)
    $('#btnBackup').addEventListener('click', exportarBackup);
    $('#btnRestore').addEventListener('click', () => $('#fileRestore').click());
    $('#fileRestore').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      await restaurarBackup(f, 'replace');
    });

    // aba backup
    $('#btnExportFull').addEventListener('click', exportarBackup);
    $('#btnExportCsv').addEventListener('click', exportarCsv);
    $('#btnImportFull').addEventListener('click', async () => {
      const f = $('#fileRestore2').files[0];
      await restaurarBackup(f, 'replace');
      $('#fileRestore2').value = '';
    });
    $('#btnWipe').addEventListener('click', async () => {
      if (!confirm('APAGAR TODOS OS DADOS do sistema? Faça um backup antes. Esta ação não pode ser desfeita.')) return;
      if (!confirm('Confirma a exclusão definitiva de todos os registros e anexos?')) return;
      await S.wipe();
      await S.log('Exclusão total', 'log', 'Banco de dados apagado pelo usuário');
      await reload(); renderAll();
      toast('Todos os dados foram apagados.', 'ok');
    });
    $('#btnExportLog').addEventListener('click', exportarLog);
    $('#btnClearLog').addEventListener('click', async () => {
      if (!confirm('Limpar a trilha de auditoria?')) return;
      await S.clear('log');
      await reload(); renderAll();
      toast('Trilha de auditoria limpa.', 'ok');
    });

    // atalhos de teclado
    document.addEventListener('keydown', (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const atalho = { 1: 'dashboard', 2: 'falecidos', 3: 'sepulturas', 4: 'sepultamentos', 5: 'documentos', 6: 'backup' }[e.key];
        if (atalho) {
          e.preventDefault();
          const tab = $('.tab[data-view="' + atalho + '"]');
          if (tab) tab.click();
        }
      }
    });
  }

  /* ============================================================
     Inicialização
     ============================================================ */
  async function init() {
    try {
      await S.open();
    } catch (e) {
      document.body.innerHTML = '<p style="padding:40px;font-family:sans-serif">' +
        'Não foi possível abrir o banco de dados local do navegador. ' +
        'Verifique se você não está em modo privado/anônimo.</p>';
      return;
    }
    bind();
    await reload();
    renderAll();

    if (!state.falecidos.length && !state.sepulturas.length) {
      toast('Comece cadastrando uma sepultura e depois um falecido.', 'warn');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
