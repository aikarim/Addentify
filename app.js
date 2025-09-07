// --- Simple state & helpers ---
const $ = (sel, parent=document) => parent.querySelector(sel);
const $$ = (sel, parent=document) => [...parent.querySelectorAll(sel)];

const state = {
  lang: localStorage.getItem('lang') || 'en',
  role: localStorage.getItem('role') || null,
  user: JSON.parse(localStorage.getItem('user') || 'null'),
  interests: JSON.parse(localStorage.getItem('interests') || '["DSA","Web Dev","Aptitude","Communication"]')
};

function saveState() {
  localStorage.setItem('lang', state.lang);
  localStorage.setItem('role', state.role || '');
  localStorage.setItem('user', JSON.stringify(state.user || null));
  localStorage.setItem('interests', JSON.stringify(state.interests || []));
}

function translatePage(root=document) {
  $$('[data-i18n]', root).forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key, state.lang);
  });
}

// --- Index (language -> role -> login) ---
if (location.pathname.endsWith('index.html') || location.pathname.endsWith('/')) {
  const langSec = $('#lang-section');
  const roleSec = $('#role-section');
  const loginSec = $('#login-section');

  translatePage();

  // Language pick
  $$('#lang-section .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.lang = btn.dataset.lang;
      saveState();
      translatePage();
      langSec.classList.add('hidden');
      roleSec.classList.remove('hidden');
    });
  });

  // Role pick
  $$('#role-section .button').forEach(btn => {
    btn.addEventListener('click', () => {
      state.role = btn.dataset.role;
      saveState();
      roleSec.classList.add('hidden');
      translatePage(loginSec);
      loginSec.classList.remove('hidden');
    });
  });

  // Login
  $('#login-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const email = fd.get('email');
    const remember = fd.get('remember') === 'on';
    state.user = { email, name: email.split('@')[0] || 'User' };
    if (!remember) { /* demo: do nothing special */ }
    saveState();
    location.href = 'dashboard.html';
  });
}

// --- Dashboard ---
if (location.pathname.endsWith('dashboard.html')) {
  const greetTitle = $('#greetTitle');
  const greetSub = $('#greetSub');
  const role = state.role || 'student';
  const userName = (state.user?.name || 'User');

  // Greeting
  greetTitle.textContent = role === 'teacher' ? t('greet_teacher', state.lang) : t('greet_student', state.lang);
  greetSub.textContent = t('greet_sub', state.lang, { lang: I18N[state.lang] ? I18N[state.lang].choose_language ? I18N[state.lang].choose_language : state.lang : state.lang });

  // Panels
  const teacherPanel = $('#teacherPanel');
  const studentPanel = $('#studentPanel');
  if (role === 'teacher') teacherPanel.classList.remove('hidden'); else studentPanel.classList.remove('hidden');

  // --- Timetable (demo) ---
  const timetable = [
    { time: '09:00 - 10:00', subject: 'CSE101 — Intro to CS' },
    { time: '10:00 - 11:00', subject: 'ENG201 — Technical Writing' },
    { time: '11:00 - 12:00', subject: 'FREE' },
    { time: '12:00 - 13:00', subject: 'MTH110 — Calculus' },
    { time: '13:00 - 14:00', subject: 'FREE' },
    { time: '14:00 - 15:00', subject: 'PHY130 — Mechanics' },
  ];
  const ttEl = $('#timetable');
  ttEl.innerHTML = '';
  timetable.forEach(slot => {
    const li = document.createElement('li');
    li.innerHTML = `<strong>${slot.time}</strong> — ${slot.subject}`;
    ttEl.appendChild(li);
  });

  // --- Smart Suggestions based on FREE slots + interests ---
  const suggestions = $('#suggestions');
  const interestChips = $('#interestChips');
  function renderInterests() {
    interestChips.innerHTML = '';
    const all = ["DSA","Web Dev","AI/ML","Operating Systems","DBMS","Aptitude","Communication","Cloud","Cybersecurity"];
    all.forEach(x => {
      const b = document.createElement('button');
      b.className = 'chip' + (state.interests.includes(x) ? ' active' : '');
      b.textContent = x;
      b.onclick = () => {
        const i = state.interests.indexOf(x);
        if (i>=0) state.interests.splice(i,1); else state.interests.push(x);
        saveState();
        renderInterests(); renderSuggestions();
      };
      interestChips.appendChild(b);
    });
  }
  function renderSuggestions() {
    suggestions.innerHTML = '';
    const free = timetable.filter(s => s.subject==='FREE');
    free.forEach((slot, idx) => {
      const focus = state.interests[idx % state.interests.length];
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <strong>${slot.time}</strong>
        <p class="muted">Try a 25-minute Pomodoro on <b>${focus}</b>, then reflect 5 minutes. Or revise notes from the previous class.</p>
        <div class="row">
          <button class="button small">Start Pomodoro</button>
          <button class="button small secondary">Micro-quiz</button>
        </div>`;
      suggestions.appendChild(card);
    });
  }
  renderInterests(); renderSuggestions();

  // --- Attendance data store (localStorage demo) ---
  const ATT_KEY = 'attendance_records';
  const records = JSON.parse(localStorage.getItem(ATT_KEY) || '[]');
  function pushRecord(r){
    records.push(r);
    localStorage.setItem(ATT_KEY, JSON.stringify(records));
  }

  // --- Teacher: Generate QR for a time-bound session ---
  const genBtn = $('#genQrBtn');
  const classInput = $('#classCode');
  const qrCanvas = $('#qrCanvas');
  const teacherTableBody = $('#attTableTeacher tbody');

  function renderTeacherTable() {
    teacherTableBody.innerHTML = '';
    records.filter(r => r.role==='student').slice(-50).reverse().forEach(r=>{
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${new Date(r.ts).toLocaleTimeString()}</td><td>${r.student}</td><td class="ok">Present</td>`;
      teacherTableBody.appendChild(tr);
    });
  }
  renderTeacherTable();

  genBtn?.addEventListener('click', ()=>{
    const cls = classInput.value.trim() || 'CSE101';
    const expiryMinutes = 3; // QR valid for 3 minutes (demo)
    const payload = {
      type: 'ATTENDIFY_QR',
      class: cls,
      issuedAt: Date.now(),
      expiresAt: Date.now() + expiryMinutes*60*1000
    };
    // Draw QR
    const text = JSON.stringify(payload);
    qrCanvas.getContext('2d').clearRect(0,0,qrCanvas.width,qrCanvas.height);
    QRCode.toCanvas(qrCanvas, text, { width: 220 }, (err)=>{ if(err) alert(err) });
  });

  // --- Student: Scan QR and mark present ---
  const startScanBtn = $('#startScanBtn');
  const stopScanBtn = $('#stopScanBtn');
  const studentTableBody = $('#attTableStudent tbody');
  const manualClass = $('#manualClass');
  const markManualBtn = $('#markManualBtn');

  function renderStudentTable() {
    studentTableBody.innerHTML = '';
    records.filter(r => r.student === userName).slice(-50).reverse().forEach(r=>{
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${new Date(r.ts).toLocaleTimeString()}</td><td>${r.class}</td><td class="ok">Present</td>`;
      studentTableBody.appendChild(tr);
    });
  }
  renderStudentTable();

  let qrScanner = null;
  startScanBtn?.addEventListener('click', async ()=>{
    const elId = 'qr-reader';
    qrScanner = new Html5Qrcode(elId);
    try {
      await qrScanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: 220 },
        (decodedText)=>{
          try {
            const data = JSON.parse(decodedText);
            if (data.type==='ATTENDIFY_QR' && Date.now() < data.expiresAt) {
              pushRecord({ role:'student', student:userName, class:data.class, ts:Date.now() });
              renderStudentTable();
              alert(`Marked present for ${data.class}`);
            } else {
              alert('QR expired or invalid.');
            }
          } catch {
            alert('Invalid QR.');
          }
        },
        (err)=>{/* ignore scan errors */}
      );
    } catch (e) {
      alert('Camera start failed. Use manual mark or run via http server.');
    }
  });
  stopScanBtn?.addEventListener('click', ()=>{
    qrScanner?.stop().then(()=> qrScanner.clear()).catch(()=>{});
  });

  // Manual mark (fallback)
  markManualBtn?.addEventListener('click', ()=>{
    const cls = manualClass.value.trim();
    if (!cls) return alert('Enter class code');
    pushRecord({ role:'student', student:userName, class:cls, ts:Date.now() });
    renderStudentTable();
  });

  // --- YaarAI Chat ---
  const chatBox = $('#chatBox');
  const chatInput = $('#chatInput');
  const sendBtn = $('#sendBtn');
  const chatLang = $('#chatLang');

  // Populate language options
  Object.entries(YAARAI_LANGS).forEach(([code, label])=>{
    const opt = document.createElement('option');
    opt.value = code; opt.textContent = label;
    if (code===state.lang) opt.selected = true;
    chatLang.appendChild(opt);
  });

  function addMsg(who, text){
    const wrap = document.createElement('div');
    wrap.className = `msg ${who}`;
    const b = document.createElement('div');
    b.className = 'bubble';
    b.textContent = text;
    wrap.appendChild(b);
    chatBox.appendChild(wrap);
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  sendBtn?.addEventListener('click', ()=>{
    const msg = chatInput.value.trim();
    if(!msg) return;
    addMsg('user', msg);
    const res = yaarAIRespond(msg, chatLang.value, { role, interests: state.interests });
    setTimeout(()=> addMsg('bot', res.text), 200);
    chatInput.value='';
  });
  chatInput?.addEventListener('keydown', (e)=>{ if(e.key==='Enter') sendBtn.click(); });

  // --- Logout ---
  $('#logoutBtn')?.addEventListener('click', ()=>{
    localStorage.removeItem('user');
    location.href = 'index.html';
  });
}
