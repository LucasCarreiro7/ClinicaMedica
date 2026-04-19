// ================== STATE ==================
const state = {
  pacientes: [],   // { nome, cpf, email, telefone, endereco }
  medicos: [],     // { nome, cpf, especializacao, crm, telefone, agenda: {} }
};

let pendingDesmarcar = null; // { medicoIdx, chave }

// ================== NAVIGATION ==================
const pageMeta = {
  dashboard:            { title: 'Dashboard',         badge: 'Visão Geral', badgeClass: 'badge-blue'  },
  marcar:               { title: 'Marcar Consulta',    badge: 'Agenda',      badgeClass: 'badge-green' },
  consultas:            { title: 'Listar Consultas',   badge: 'Agenda',      badgeClass: 'badge-blue'  },
  'cadastrar-paciente': { title: 'Cadastrar Paciente', badge: 'Cadastro',    badgeClass: 'badge-green' },
  'cadastrar-medico':   { title: 'Cadastrar Médico',   badge: 'Cadastro',    badgeClass: 'badge-green' },
  pacientes:            { title: 'Pacientes',          badge: 'Registros',   badgeClass: 'badge-blue'  },
  medicos:              { title: 'Médicos',            badge: 'Registros',   badgeClass: 'badge-blue'  },
};

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => {
    if (n.getAttribute('onclick') && n.getAttribute('onclick').includes(`'${id}'`)) n.classList.add('active');
  });
  const meta = pageMeta[id];
  document.getElementById('page-title').textContent = meta.title;
  const badge = document.getElementById('page-badge');
  badge.textContent = meta.badge;
  badge.className = 'badge ' + meta.badgeClass;
  if (id === 'dashboard')  renderDashboard();
  if (id === 'consultas')  { populateFiltroMedico(); renderConsultas(); }
  if (id === 'marcar')     populateSelects();
  if (id === 'pacientes')  renderPacientes();
  if (id === 'medicos')    renderMedicos();
}

// ================== VALIDATION ==================
function validarCPF(cpf) {
  cpf = cpf.replace(/\D/g, '');
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  let sum = 0, r;
  for (let i = 0; i < 9; i++) sum += parseInt(cpf[i]) * (10 - i);
  r = 11 - (sum % 11);
  if (r >= 10) r = 0;
  if (r !== parseInt(cpf[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(cpf[i]) * (11 - i);
  r = 11 - (sum % 11);
  if (r >= 10) r = 0;
  return r === parseInt(cpf[10]);
}

function validarEmail(email) {
  return /^[\w!#$%&'*+/=?`{|}~^-]+(?:\.[\w!#$%&'*+/=?`{|}~^-]+)*@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,6}$/.test(email);
}

function validarHorario(h) {
  const [hh, mm] = h.split(':').map(Number);
  if (isNaN(hh) || isNaN(mm)) return false;
  return (hh > 8 || (hh === 8 && mm === 0)) && (hh < 19 || (hh === 19 && mm === 0));
}

function validarTelefone(tel) {
  return /^\(\d{2}\) 9\d{4}-\d{4}$/.test(tel);
}

// ================== MASKS ==================
function maskTelefone(input) {
  let v = input.value.replace(/\D/g, '').substring(0, 11);
  if (v.length > 10) {
    v = v.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
  } else if (v.length > 6) {
    v = v.replace(/^(\d{2})(\d{4})(\d+)$/, '($1) $2-$3');
  } else if (v.length > 2) {
    v = v.replace(/^(\d{2})(\d+)$/, '($1) $2');
  } else if (v.length > 0) {
    v = v.replace(/^(\d+)$/, '($1');
  }
  input.value = v;
}

function maskCPF(input) {
  let v = input.value.replace(/\D/g, '').substring(0, 11);
  v = v.replace(/(\d{3})(\d)/, '$1.$2');
  v = v.replace(/(\d{3})(\d)/, '$1.$2');
  v = v.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  input.value = v;
}

// ================== TOAST ==================
function toast(msg, type = 'success') {
  const icons = { success: '✅', error: '❌', warn: '⚠️' };
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span>${icons[type]}</span><span>${msg}</span>`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ================== MODAL ==================
function closeModal() {
  document.getElementById('modal-desmarcar').classList.remove('open');
  pendingDesmarcar = null;
}

function openDesmarcarModal(medicoIdx, chave, pacNome, medNome) {
  pendingDesmarcar = { medicoIdx, chave };
  document.getElementById('modal-pac-nome').textContent = pacNome;
  document.getElementById('modal-med-nome').textContent = medNome;
  document.getElementById('modal-horario').textContent = chave;
  document.getElementById('modal-desmarcar').classList.add('open');
}

function confirmarDesmarcar() {
  if (!pendingDesmarcar) return;
  const m = state.medicos[pendingDesmarcar.medicoIdx];
  delete m.agenda[pendingDesmarcar.chave];
  closeModal();
  toast('Consulta desmarcada com sucesso.', 'warn');
  renderConsultas();
  renderDashboard();
}

// ================== POPULATE SELECTS ==================
function populateSelects() {
  const sm = document.getElementById('marcar-medico');
  const sp = document.getElementById('marcar-paciente');
  sm.innerHTML = '<option value="">— Selecione um médico —</option>';
  sp.innerHTML = '<option value="">— Selecione um paciente —</option>';
  state.medicos.forEach((m, i) => {
    sm.innerHTML += `<option value="${i}">Dr(a). ${m.nome} — ${m.especializacao}</option>`;
  });
  state.pacientes.forEach((p, i) => {
    sp.innerHTML += `<option value="${i}">${p.nome} (${formatCPF(p.cpf)})</option>`;
  });
}

function populateFiltroMedico() {
  const s = document.getElementById('filtro-medico-consulta');
  const cur = s.value;
  s.innerHTML = '<option value="">Todos os médicos</option>';
  state.medicos.forEach((m, i) => {
    s.innerHTML += `<option value="${i}"${cur == i ? ' selected' : ''}>Dr(a). ${m.nome}</option>`;
  });
}

// ================== MARCAR CONSULTA ==================
function marcarConsulta() {
  clearErrors(['marcar-medico', 'marcar-paciente', 'marcar-data', 'marcar-hora']);
  const mi   = document.getElementById('marcar-medico').value;
  const pi   = document.getElementById('marcar-paciente').value;
  const data = document.getElementById('marcar-data').value;
  const hora = document.getElementById('marcar-hora').value;
  let ok = true;

  if (mi === '')          { setError('marcar-medico',    'Selecione um médico.');                              ok = false; }
  if (pi === '')          { setError('marcar-paciente',  'Selecione um paciente.');                            ok = false; }
  if (!data)              { setError('marcar-data',      'Informe a data.');                                   ok = false; }
  if (!hora)              { setError('marcar-hora',      'Informe o horário.');                                ok = false; }
  else if (!validarHorario(hora)) { setError('marcar-hora', 'Horário inválido. Atendimento entre 08:00 e 19:00.'); ok = false; }
  if (!ok) return;

  const chave  = `${formatDate(data)} ${hora}`;
  const medico = state.medicos[parseInt(mi)];

  if (medico.agenda[chave]) {
    toast('Já existe uma consulta marcada para este horário.', 'error');
    return;
  }
  medico.agenda[chave] = parseInt(pi);
  toast(`Consulta marcada: ${medico.nome} — ${chave}`, 'success');
  limparMarcar();
  renderDashboard();
}

function limparMarcar() {
  ['marcar-medico', 'marcar-paciente', 'marcar-data', 'marcar-hora'].forEach(id => {
    document.getElementById(id).value = '';
  });
  clearErrors(['marcar-medico', 'marcar-paciente', 'marcar-data', 'marcar-hora']);
}

// ================== CADASTRAR PACIENTE ==================
function cadastrarPaciente() {
  clearErrors(['pac-nome', 'pac-cpf', 'pac-email', 'pac-tel', 'pac-end']);
  const nome  = document.getElementById('pac-nome').value.trim();
  const cpf   = document.getElementById('pac-cpf').value;
  const email = document.getElementById('pac-email').value.trim();
  const tel   = document.getElementById('pac-tel').value.trim();
  const end   = document.getElementById('pac-end').value.trim();
  let ok = true;

  if (!nome)               { setError('pac-nome',  'Informe o nome.');                              ok = false; }
  if (!validarCPF(cpf))    { setError('pac-cpf',   'CPF inválido.');                                ok = false; }
  else if (state.pacientes.find(p => p.cpf === cpf.replace(/\D/g, ''))) {
                             setError('pac-cpf',   'CPF já cadastrado.');                            ok = false; }
  if (!validarEmail(email)){ setError('pac-email', 'E-mail inválido.');                             ok = false; }
  if (!tel)                { setError('pac-tel',   'Informe o telefone.');                          ok = false; }
  else if (!validarTelefone(tel)) { setError('pac-tel', 'Formato inválido. Use (11) 98765-4321.');  ok = false; }
  if (!end)                { setError('pac-end',   'Informe o endereço.');                          ok = false; }
  if (!ok) return;

  state.pacientes.push({ nome, cpf: cpf.replace(/\D/g, ''), email, telefone: tel, endereco: end });
  toast(`Paciente ${nome} cadastrado com sucesso!`, 'success');
  limparPac();
  renderDashboard();
}

function limparPac() {
  ['pac-nome', 'pac-cpf', 'pac-email', 'pac-tel', 'pac-end'].forEach(id => document.getElementById(id).value = '');
  clearErrors(['pac-nome', 'pac-cpf', 'pac-email', 'pac-tel', 'pac-end']);
}

// ================== CADASTRAR MÉDICO ==================
function cadastrarMedico() {
  clearErrors(['med-nome', 'med-cpf', 'med-esp', 'med-crm', 'med-tel']);
  const nome = document.getElementById('med-nome').value.trim();
  const cpf  = document.getElementById('med-cpf').value;
  const esp  = document.getElementById('med-esp').value.trim();
  const crm  = document.getElementById('med-crm').value.trim();
  const tel  = document.getElementById('med-tel').value.trim();
  let ok = true;

  if (!nome)             { setError('med-nome', 'Informe o nome.');                               ok = false; }
  if (!validarCPF(cpf))  { setError('med-cpf',  'CPF inválido.');                                 ok = false; }
  else if (state.medicos.find(m => m.cpf === cpf.replace(/\D/g, ''))) {
                           setError('med-cpf',  'CPF já cadastrado.');                             ok = false; }
  if (!esp)              { setError('med-esp',  'Informe a especialização.');                      ok = false; }
  if (!crm)              { setError('med-crm',  'Informe o CRM.');                                ok = false; }
  if (!tel)              { setError('med-tel',  'Informe o telefone.');                           ok = false; }
  else if (!validarTelefone(tel)) { setError('med-tel', 'Formato inválido. Use (11) 98765-4321.'); ok = false; }
  if (!ok) return;

  state.medicos.push({ nome, cpf: cpf.replace(/\D/g, ''), especializacao: esp, crm, telefone: tel, agenda: {} });
  toast(`Médico Dr(a). ${nome} cadastrado com sucesso!`, 'success');
  limparMed();
  renderDashboard();
}

function limparMed() {
  ['med-nome', 'med-cpf', 'med-esp', 'med-crm', 'med-tel'].forEach(id => document.getElementById(id).value = '');
  clearErrors(['med-nome', 'med-cpf', 'med-esp', 'med-crm', 'med-tel']);
}

// ================== RENDER DASHBOARD ==================
function renderDashboard() {
  document.getElementById('stat-pac').textContent = state.pacientes.length;
  document.getElementById('stat-med').textContent = state.medicos.length;
  const total = state.medicos.reduce((a, m) => a + Object.keys(m.agenda).length, 0);
  document.getElementById('stat-con').textContent = total;

  let rows = [];
  state.medicos.forEach((m, mi) => {
    Object.entries(m.agenda).forEach(([chave, pi]) => {
      const pac = state.pacientes[pi];
      if (pac) rows.push({ chave, pac, med: m, mi });
    });
  });
  rows.sort((a, b) => a.chave.localeCompare(b.chave));

  const el = document.getElementById('dash-consultas');
  if (rows.length === 0) {
    el.innerHTML = '<div class="empty-state"><div class="icon">📭</div><div>Nenhuma consulta agendada</div></div>';
    return;
  }
  el.innerHTML = rows.slice(0, 6).map(r => `
    <div style="padding:14px 20px;border-bottom:1px solid rgba(42,49,66,0.5);">
      <div class="consulta-row">
        <div class="consulta-time">
          <div class="date">${r.chave.split(' ')[0]}</div>
          <div class="hora">${r.chave.split(' ')[1]}</div>
        </div>
        <div class="consulta-info">
          <div class="pac">${r.pac.nome}</div>
          <div class="med">Dr(a). ${r.med.nome} — ${r.med.especializacao}</div>
        </div>
        <button class="action-btn" title="Desmarcar"
          onclick="openDesmarcarModal(${r.mi}, '${r.chave}', '${r.pac.nome}', '${r.med.nome}')">🗑️</button>
      </div>
    </div>
  `).join('');
}

// ================== RENDER CONSULTAS ==================
function renderConsultas() {
  const filtro = document.getElementById('filtro-medico-consulta').value;
  let rows = [];
  state.medicos.forEach((m, mi) => {
    if (filtro !== '' && mi !== parseInt(filtro)) return;
    Object.entries(m.agenda).forEach(([chave, pi]) => {
      const pac = state.pacientes[pi];
      if (pac) rows.push({ chave, pac, med: m, mi });
    });
  });
  rows.sort((a, b) => a.chave.localeCompare(b.chave));

  const el = document.getElementById('lista-consultas');
  if (rows.length === 0) {
    el.innerHTML = '<div class="empty-state"><div class="icon">📭</div><div>Nenhuma consulta encontrada</div></div>';
    return;
  }
  el.innerHTML = rows.map(r => `
    <div style="padding:14px 20px;border-bottom:1px solid rgba(42,49,66,0.5);">
      <div class="consulta-row">
        <div class="consulta-time">
          <div class="date">${r.chave.split(' ')[0]}</div>
          <div class="hora">${r.chave.split(' ')[1]}</div>
        </div>
        <div class="consulta-info">
          <div class="pac">${r.pac.nome}
            <span class="td-muted" style="font-weight:400">${formatCPF(r.pac.cpf)}</span>
          </div>
          <div class="med">Dr(a). ${r.med.nome} —
            <span class="chip chip-teal">${r.med.especializacao}</span>
          </div>
        </div>
        <button class="btn btn-danger"
          onclick="openDesmarcarModal(${r.mi}, '${r.chave}', '${r.pac.nome}', '${r.med.nome}')">🗑️ Desmarcar</button>
      </div>
    </div>
  `).join('');
}

// ================== RENDER PACIENTES ==================
function renderPacientes() {
  const q = (document.getElementById('search-pac').value || '').toLowerCase();
  const list = state.pacientes.filter(p =>
    p.nome.toLowerCase().includes(q) || p.cpf.includes(q)
  );
  const tbody = document.getElementById('tbody-pacientes');
  const empty = document.getElementById('empty-pacientes');
  if (list.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = '';
    return;
  }
  empty.style.display = 'none';
  tbody.innerHTML = list.map(p => `
    <tr>
      <td><strong>${p.nome}</strong></td>
      <td class="td-muted">${formatCPF(p.cpf)}</td>
      <td class="td-muted">${p.email}</td>
      <td class="td-muted">${p.telefone}</td>
      <td class="td-muted">${p.endereco}</td>
      <td><button class="action-btn" title="Remover"
        onclick="removerPaciente(${state.pacientes.indexOf(p)})">🗑️</button></td>
    </tr>
  `).join('');
}

function removerPaciente(i) {
  const nome = state.pacientes[i].nome;
  state.pacientes.splice(i, 1);
  toast(`Paciente ${nome} removido.`, 'warn');
  renderPacientes();
  renderDashboard();
}

// ================== RENDER MÉDICOS ==================
function renderMedicos() {
  const q = (document.getElementById('search-med').value || '').toLowerCase();
  const list = state.medicos.filter(m =>
    m.nome.toLowerCase().includes(q) ||
    m.especializacao.toLowerCase().includes(q) ||
    m.crm.toLowerCase().includes(q)
  );
  const tbody = document.getElementById('tbody-medicos');
  const empty = document.getElementById('empty-medicos');
  if (list.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = '';
    return;
  }
  empty.style.display = 'none';
  tbody.innerHTML = list.map(m => `
    <tr>
      <td><strong>Dr(a). ${m.nome}</strong></td>
      <td><span class="chip chip-teal">${m.especializacao}</span></td>
      <td class="td-muted">${m.crm}</td>
      <td class="td-muted">${formatCPF(m.cpf)}</td>
      <td class="td-muted">${m.telefone}</td>
      <td><button class="action-btn" title="Remover"
        onclick="removerMedico(${state.medicos.indexOf(m)})">🗑️</button></td>
    </tr>
  `).join('');
}

function removerMedico(i) {
  const nome = state.medicos[i].nome;
  state.medicos.splice(i, 1);
  toast(`Médico Dr(a). ${nome} removido.`, 'warn');
  renderMedicos();
  renderDashboard();
}

// ================== HELPERS ==================
function formatCPF(cpf) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function formatDate(d) {
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

function setError(id, msg) {
  const el = document.getElementById('err-' + id);
  if (el) el.textContent = msg;
  const inp = document.getElementById(id);
  if (inp) inp.classList.add('error');
}

function clearErrors(ids) {
  ids.forEach(id => {
    const el = document.getElementById('err-' + id);
    if (el) el.textContent = '';
    const inp = document.getElementById(id);
    if (inp) inp.classList.remove('error');
  });
}

// ================== INIT ==================
document.getElementById('modal-desmarcar').addEventListener('click', function (e) {
  if (e.target === this) closeModal();
});

renderDashboard();
