// ============================================================
// DigiLocker — app.js (Frontend JavaScript)
// ============================================================
const API = 'http://localhost:5000/api';
let authToken = localStorage.getItem('dl_token') || null;
let currentUser = JSON.parse(localStorage.getItem('dl_user') || 'null');
let currentView = 'grid';
let shareDocId  = null;
let categories  = [];

// ── INIT ──────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
    setupDragAndDrop();
    if (authToken && currentUser) {
        enterApp();
    }
});

// ═══════════════════════════════════════════════════════════
//  AUTH
// ═══════════════════════════════════════════════════════════
function switchTab(tab) {
    document.getElementById('loginForm').classList.toggle('hidden',    tab !== 'login');
    document.getElementById('registerForm').classList.toggle('hidden', tab !== 'register');
    document.getElementById('loginTabBtn').classList.toggle('active',    tab === 'login');
    document.getElementById('registerTabBtn').classList.toggle('active', tab === 'register');
}

function togglePwd(id, btn) {
    const input = document.getElementById(id);
    const isText = input.type === 'text';
    input.type = isText ? 'password' : 'text';
    btn.innerHTML = isText ? '<i class="bi bi-eye"></i>' : '<i class="bi bi-eye-slash"></i>';
}

async function handleLogin(e) {
    e.preventDefault();
    const btn = document.getElementById('loginBtn');
    const errEl = document.getElementById('loginError');
    errEl.classList.add('hidden');
    btn.innerHTML = '<i class="bi bi-arrow-clockwise spin"></i> Signing in...';
    btn.disabled = true;

    try {
        const res  = await fetch(`${API}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email:    document.getElementById('loginEmail').value.trim(),
                password: document.getElementById('loginPassword').value
            })
        });
        const data = await res.json();

        if (data.success) {
            authToken   = data.token;
            currentUser = data.user;
            localStorage.setItem('dl_token', authToken);
            localStorage.setItem('dl_user',  JSON.stringify(currentUser));
            showToast('Welcome back, ' + currentUser.full_name + '! 👋', 'success');
            enterApp();
        } else {
            errEl.textContent = data.message;
            errEl.classList.remove('hidden');
        }
    } catch (_) {
        errEl.textContent = 'Cannot connect to server. Make sure backend is running.';
        errEl.classList.remove('hidden');
    }

    btn.innerHTML = '<span>Sign In</span><i class="bi bi-arrow-right"></i>';
    btn.disabled = false;
}

async function handleRegister(e) {
    e.preventDefault();
    const errEl = document.getElementById('registerError');
    errEl.classList.add('hidden');

    const pwd  = document.getElementById('regPassword').value;
    const cpwd = document.getElementById('regConfirmPwd').value;
    if (pwd !== cpwd) {
        errEl.textContent = 'Passwords do not match!';
        errEl.classList.remove('hidden');
        return;
    }

    const btn = document.getElementById('registerBtn');
    btn.innerHTML = '<i class="bi bi-arrow-clockwise spin"></i> Creating...';
    btn.disabled = true;

    try {
        const res  = await fetch(`${API}/auth/register`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                full_name:     document.getElementById('regName').value.trim(),
                email:         document.getElementById('regEmail').value.trim(),
                phone:         document.getElementById('regPhone').value.trim(),
                aadhaar_number: document.getElementById('regAadhaar').value.trim(),
                password:      pwd
            })
        });
        const data = await res.json();

        if (data.success) {
            showToast('Account created! Please log in.', 'success');
            switchTab('login');
            document.getElementById('loginEmail').value = document.getElementById('regEmail').value;
        } else {
            errEl.textContent = data.message;
            errEl.classList.remove('hidden');
        }
    } catch (_) {
        errEl.textContent = 'Cannot connect to server. Make sure backend is running.';
        errEl.classList.remove('hidden');
    }

    btn.innerHTML = '<span>Create Account</span><i class="bi bi-person-plus"></i>';
    btn.disabled = false;
}

function handleLogout() {
    authToken = null; currentUser = null;
    localStorage.removeItem('dl_token');
    localStorage.removeItem('dl_user');
    document.getElementById('appSection').classList.add('hidden');
    document.getElementById('authSection').classList.remove('hidden');
    showToast('Logged out successfully.', 'info');
}

// ═══════════════════════════════════════════════════════════
//  ENTER APP
// ═══════════════════════════════════════════════════════════
function enterApp() {
    document.getElementById('authSection').classList.add('hidden');
    document.getElementById('appSection').classList.remove('hidden');

    // Set user info in UI
    const name  = currentUser.full_name;
    const init  = name.charAt(0).toUpperCase();
    document.getElementById('welcomeName').textContent = name.split(' ')[0];
    document.getElementById('userNameChip').textContent = name.split(' ')[0];
    document.getElementById('userAvatar').textContent   = init;
    document.getElementById('profileAvatarLg').textContent = init;

    loadDashboard();
    loadCategories();
    loadNotifications();
}

// ═══════════════════════════════════════════════════════════
//  PAGE NAVIGATION
// ═══════════════════════════════════════════════════════════
function showPage(page) {
    // Hide all pages
    document.querySelectorAll('.page').forEach(p => {
        p.classList.remove('active');
        p.classList.add('hidden');
    });
    // Deactivate nav links
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

    const pageMap = {
        dashboard:  { el: 'pageDashboard',  nav: 'navDashboard',  fn: loadDashboard  },
        documents:  { el: 'pageDocuments',  nav: 'navDocuments',  fn: loadDocuments  },
        upload:     { el: 'pageUpload',      nav: 'navUpload',     fn: null           },
        favorites:  { el: 'pageFavorites',  nav: 'navFavorites',  fn: loadFavorites  },
        shared:     { el: 'pageShared',      nav: 'navShared',     fn: loadShared     },
        profile:    { el: 'pageProfile',     nav: 'navProfile',    fn: loadProfile    }
    };

    const cfg = pageMap[page];
    if (!cfg) return;

    document.getElementById(cfg.el).classList.remove('hidden');
    document.getElementById(cfg.el).classList.add('active');
    if (cfg.nav) document.getElementById(cfg.nav)?.classList.add('active');
    if (cfg.fn) cfg.fn();

    // Close sidebar on mobile
    if (window.innerWidth <= 768) document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// ═══════════════════════════════════════════════════════════
//  DASHBOARD
// ═══════════════════════════════════════════════════════════
async function loadDashboard() {
    try {
        const res  = await apiGet('/auth/dashboard-stats');
        const data = await res.json();
        if (!data.success) return;

        const s = data.stats;
        document.getElementById('statTotal').textContent   = s.total_docs   || 0;
        document.getElementById('statStorage').textContent = formatBytes(s.total_size);
        document.getElementById('statShared').textContent  = s.shared_count || 0;
        document.getElementById('statFav').textContent     = s.fav_count    || 0;

        // Storage bar (assume 100 MB max)
        const sizeNum = Number(s.total_size) || 0;
        const pct = Math.min(100, (sizeNum / (100*1024*1024)) * 100);
        document.getElementById('storageFill').style.width = pct + '%';
        document.getElementById('storageText').textContent = formatBytes(sizeNum) + ' used';

        // Profile stats
        document.getElementById('pstatDocs').textContent = s.total_docs   || 0;
        document.getElementById('pstatSize').textContent = formatBytes(s.total_size);
        document.getElementById('pstatFav').textContent  = s.fav_count    || 0;

        // Recent docs
        const rl = document.getElementById('recentDocList');
        if (s.recent_docs.length === 0) {
            rl.innerHTML = '<div class="empty-state-sm">No documents yet. Upload your first document!</div>';
        } else {
            rl.innerHTML = s.recent_docs.map(d => `
                <div class="recent-doc-item" onclick="showPage('documents')">
                  <div class="recent-doc-icon"><i class="bi ${d.icon_class}"></i></div>
                  <div>
                    <div class="recent-doc-name">${escHtml(d.doc_name)}</div>
                    <div class="recent-doc-meta">${escHtml(d.category_name)}</div>
                  </div>
                  <div class="recent-doc-date">${formatDate(d.uploaded_at)}</div>
                </div>`).join('');
        }

        // Category breakdown
        const cb = document.getElementById('categoryBreakdown');
        if (s.by_category.length === 0) {
            cb.innerHTML = '<div class="empty-state-sm">No data yet.</div>';
        } else {
            const max = Math.max(...s.by_category.map(c => c.count));
            cb.innerHTML = s.by_category.map(c => `
                <div class="cat-row">
                  <span class="cat-label">${escHtml(c.category_name)}</span>
                  <div class="cat-bar"><div class="cat-bar-fill" style="width:${(c.count/max)*100}%"></div></div>
                  <span class="cat-count">${c.count}</span>
                </div>`).join('');
        }
    } catch(e) { console.error('Dashboard load error:', e); }
}

// ═══════════════════════════════════════════════════════════
//  CATEGORIES
// ═══════════════════════════════════════════════════════════
async function loadCategories() {
    try {
        const res  = await apiGet('/documents/categories');
        const data = await res.json();
        if (!data.success) return;
        categories = data.categories;

        // Populate selects
        ['filterCategory','upCategory'].forEach(id => {
            const sel = document.getElementById(id);
            if (!sel) return;
            const first = sel.options[0];
            sel.innerHTML = '';
            if (first) sel.add(first);
            data.categories.forEach(c => {
                const opt = new Option(c.category_name, c.category_id);
                sel.add(opt);
            });
        });
    } catch(e) { console.error('Category error:', e); }
}

// ═══════════════════════════════════════════════════════════
//  DOCUMENTS
// ═══════════════════════════════════════════════════════════
async function loadDocuments(search = '') {
    const sg = document.getElementById('documentsGrid');
    sg.innerHTML = '<div class="empty-state"><i class="bi bi-arrow-clockwise spin" style="font-size:2rem;margin-bottom:0"></i></div>';

    const cat    = document.getElementById('filterCategory')?.value || '';
    const params = new URLSearchParams();
    if (cat)    params.append('category_id', cat);
    if (search) params.append('search', search);

    try {
        const res  = await apiGet(`/documents?${params}`);
        const data = await res.json();
        if (!data.success) { sg.innerHTML = '<div class="empty-state"><i class="bi bi-exclamation-triangle"></i><p>Failed to load documents.</p></div>'; return; }
        renderDocGrid(data.documents, sg);
    } catch(e) {
        sg.innerHTML = '<div class="empty-state"><i class="bi bi-wifi-off"></i><h3>Cannot connect to server</h3><p>Make sure the backend is running.</p></div>';
    }
}

async function loadFavorites() {
    const sg = document.getElementById('favDocGrid');
    sg.innerHTML = '<div class="empty-state"><i class="bi bi-arrow-clockwise spin" style="font-size:2rem;margin-bottom:0"></i></div>';
    try {
        const res  = await apiGet('/documents?favorite=1');
        const data = await res.json();
        if (!data.success) return;
        renderDocGrid(data.documents, sg, 'No favourite documents yet. Click the ⭐ on any document!');
    } catch(e) { console.error(e); }
}

async function loadShared() {
    const wrap = document.getElementById('sharedTable');
    wrap.innerHTML = '<div class="empty-state"><i class="bi bi-arrow-clockwise spin" style="font-size:2rem;margin-bottom:0"></i></div>';
    // We'll show a simple message as the shared endpoint returns per-doc
    wrap.innerHTML = `
        <div class="empty-state">
          <i class="bi bi-share-fill"></i>
          <h3>Shared Links</h3>
          <p>Share individual documents using the Share button on each document card.</p>
        </div>`;
}

function renderDocGrid(docs, container, emptyMsg = 'No documents found.') {
    container.className = `documents-grid ${currentView === 'list' ? 'list-view' : ''}`;
    if (docs.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
              <i class="bi bi-folder2-open"></i>
              <h3>No Documents</h3>
              <p>${emptyMsg}</p>
              <button class="btn-primary" onclick="showPage('upload')"><i class="bi bi-plus-lg"></i> Upload Document</button>
            </div>`;
        return;
    }

    container.innerHTML = docs.map(doc => {
        const isPdf = doc.file_mime === 'application/pdf';
        const isImg = doc.file_mime?.startsWith('image/');
        const iconClass = isPdf ? 'bi-file-earmark-pdf pdf-icon'
                        : isImg ? 'bi-file-earmark-image img-icon'
                        : `${doc.icon_class || 'bi-file-earmark'}`;

        return `
        <div class="doc-card" onclick="openDocModal(${doc.doc_id})">
          <div class="doc-card-header">
            <div class="doc-card-icon ${isPdf ? 'pdf-icon' : (isImg ? 'img-icon' : '')}">
              <i class="bi ${iconClass.split(' ')[0]}"></i>
            </div>
            <div style="flex:1;min-width:0">
              <div class="doc-card-name" title="${escHtml(doc.doc_name)}">${escHtml(doc.doc_name)}</div>
              <div class="doc-card-type">${escHtml(doc.category_name)}</div>
            </div>
            <button class="doc-card-fav ${doc.is_favorite ? 'active' : ''}"
                    onclick="event.stopPropagation(); toggleFav(${doc.doc_id}, this)"
                    title="${doc.is_favorite ? 'Remove from Favourites' : 'Add to Favourites'}">
              <i class="bi ${doc.is_favorite ? 'bi-star-fill' : 'bi-star'}"></i>
            </button>
          </div>
          <div class="doc-card-meta">
            ${doc.doc_number ? `<span class="meta-chip"><i class="bi bi-hash"></i>${escHtml(doc.doc_number)}</span>` : ''}
            ${doc.issue_date ? `<span class="meta-chip"><i class="bi bi-calendar"></i>${formatDate(doc.issue_date)}</span>` : ''}
            <span class="meta-chip"><i class="bi bi-hdd"></i>${formatBytes(doc.file_size)}</span>
          </div>
          <div class="doc-card-actions" onclick="event.stopPropagation()">
            <button class="btn-ghost" onclick="downloadDoc(${doc.doc_id})"><i class="bi bi-download"></i> Download</button>
            <button class="btn-ghost" onclick="openShareModal(${doc.doc_id})"><i class="bi bi-share"></i> Share</button>
            <button class="btn-danger" onclick="deleteDoc(${doc.doc_id}, event)"><i class="bi bi-trash"></i></button>
          </div>
        </div>`;
    }).join('');
}

function setView(v) {
    currentView = v;
    document.getElementById('btnGrid').classList.toggle('active', v === 'grid');
    document.getElementById('btnList').classList.toggle('active', v === 'list');
    loadDocuments();
}

// ── SEARCH ─────────────────────────────────────────────────
let searchTimer;
function handleSearch(val) {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        if (val.trim()) {
            showPage('documents');
            loadDocuments(val.trim());
        }
    }, 400);
}

// ── TOGGLE FAVOURITE ──────────────────────────────────────
async function toggleFav(docId, btn) {
    try {
        const res  = await apiPatch(`/documents/${docId}/favorite`, {});
        const data = await res.json();
        if (data.success) {
            const icon = btn.querySelector('i');
            btn.classList.toggle('active', !!data.is_favorite);
            icon.className = data.is_favorite ? 'bi bi-star-fill' : 'bi bi-star';
            showToast(data.message, 'success');
        }
    } catch(e) { showToast('Error updating favourite.', 'error'); }
}

// ── DOWNLOAD ───────────────────────────────────────────────
function downloadDoc(docId) {
    const a = document.createElement('a');
    a.href  = `${API}/documents/${docId}/download`;
    a.setAttribute('Authorization', authToken);
    // Use fetch to download with auth header
    fetch(`${API}/documents/${docId}/download`, {
        headers: { 'Authorization': `Bearer ${authToken}` }
    }).then(res => {
        const cd = res.headers.get('Content-Disposition');
        return res.blob().then(blob => ({ blob, cd }));
    }).then(({ blob, cd }) => {
        const fname = cd ? cd.split('filename=')[1]?.replace(/"/g,'') : 'document';
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = fname; a.click();
        URL.revokeObjectURL(url);
        showToast('Download started!', 'info');
    }).catch(() => showToast('Download failed.', 'error'));
}

// ── DELETE ────────────────────────────────────────────────
async function deleteDoc(docId, e) {
    if (e) e.stopPropagation();
    if (!confirm('Are you sure you want to delete this document?')) return;
    try {
        const res  = await apiDelete(`/documents/${docId}`);
        const data = await res.json();
        if (data.success) {
            showToast(data.message, 'success');
            loadDocuments();
            loadDashboard();
        } else {
            showToast(data.message, 'error');
        }
    } catch(e) { showToast('Delete failed.', 'error'); }
}

// ═══════════════════════════════════════════════════════════
//  DOCUMENT MODAL
// ═══════════════════════════════════════════════════════════
async function openDocModal(docId) {
    try {
        const res  = await apiGet(`/documents/${docId}`);
        const data = await res.json();
        if (!data.success) return;

        const d = data.document;
        const isPdf = d.file_mime === 'application/pdf';
        const isImg = d.file_mime?.startsWith('image/');

        document.getElementById('docModalContent').innerHTML = `
            <div class="modal-doc-header">
              <div class="modal-doc-icon ${isPdf ? 'pdf-icon' : ''}">
                <i class="bi ${isPdf ? 'bi-file-earmark-pdf' : (isImg ? 'bi-file-earmark-image' : d.icon_class || 'bi-file-earmark')}"></i>
              </div>
              <div>
                <div class="modal-doc-title">${escHtml(d.doc_name)}</div>
                <div class="modal-doc-subtitle">${escHtml(d.category_name)} • ${escHtml(d.doc_type)}</div>
              </div>
            </div>
            <div class="modal-info-grid">
              ${row('Document Number', d.doc_number || '—')}
              ${row('Issuing Authority', d.issuing_auth || '—')}
              ${row('Issue Date', d.issue_date ? formatDate(d.issue_date) : '—')}
              ${row('Expiry Date', d.expiry_date ? formatDate(d.expiry_date) : '—')}
              ${row('File Size', formatBytes(d.file_size))}
              ${row('Uploaded On', formatDateTime(d.uploaded_at))}
              ${row('Tags', d.tags || '—')}
              ${row('Status', `<span class="badge badge-active"><i class="bi bi-check-circle-fill"></i> ${d.status}</span>`)}
            </div>
            <div class="modal-actions">
              <button class="btn-primary" onclick="downloadDoc(${d.doc_id})"><i class="bi bi-download"></i> Download</button>
              <button class="btn-ghost"   onclick="openShareModal(${d.doc_id}); closeModal('docModal')"><i class="bi bi-share"></i> Share</button>
              <button class="btn-ghost"   onclick="toggleFavModal(${d.doc_id},${d.is_favorite})"><i class="bi bi-star${d.is_favorite?'-fill':''}"></i> ${d.is_favorite?'Unfavourite':'Favourite'}</button>
              <button class="btn-danger"  onclick="deleteDoc(${d.doc_id}); closeModal('docModal')"><i class="bi bi-trash"></i> Delete</button>
            </div>`;

        document.getElementById('docModal').classList.remove('hidden');
    } catch(e) { showToast('Error loading document details.', 'error'); }
}

async function toggleFavModal(docId, current) {
    await toggleFav(docId, { classList: { toggle: ()=>{}, contains: ()=>current }, querySelector: ()=>({className:''}) });
    closeModal('docModal');
    loadDocuments();
}

function row(label, value) {
    return `<div class="modal-info-item"><label>${label}</label><span>${value}</span></div>`;
}

// ═══════════════════════════════════════════════════════════
//  SHARE MODAL
// ═══════════════════════════════════════════════════════════
function openShareModal(docId) {
    shareDocId = docId;
    document.getElementById('shareResult').classList.add('hidden');
    document.getElementById('shareEmail').value  = '';
    document.getElementById('shareAccess').value = 'view';
    document.getElementById('shareExpiry').value = '';
    document.getElementById('shareModal').classList.remove('hidden');
}

async function submitShare() {
    if (!shareDocId) return;

    const email   = document.getElementById('shareEmail').value.trim();
    const access  = document.getElementById('shareAccess').value;
    const expiry  = document.getElementById('shareExpiry').value;

    if (!email) { showToast('Please enter a recipient email.', 'error'); return; }

    try {
        const res  = await apiPost(`/documents/${shareDocId}/share`, {
            shared_with: email,
            access_type: access,
            expires_at:  expiry || null
        });
        const data = await res.json();

        if (data.success) {
            document.getElementById('shareLinkText').textContent = data.share_link;
            document.getElementById('shareResult').classList.remove('hidden');
            showToast('Share link generated!', 'success');
        } else {
            showToast(data.message, 'error');
        }
    } catch(e) { showToast('Share failed. Check server connection.', 'error'); }
}

function copyShareLink() {
    const text = document.getElementById('shareLinkText').textContent;
    navigator.clipboard.writeText(text)
        .then(() => showToast('Link copied to clipboard!', 'success'))
        .catch(() => showToast('Copy failed.', 'error'));
}

// ═══════════════════════════════════════════════════════════
//  UPLOAD
// ═══════════════════════════════════════════════════════════
let selectedFile = null;

function setupDragAndDrop() {
    const dz = document.getElementById('dropZone');
    if (!dz) return;

    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag-over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
    dz.addEventListener('drop', e => {
        e.preventDefault();
        dz.classList.remove('drag-over');
        const file = e.dataTransfer.files[0];
        if (file) setSelectedFile(file);
    });
}

function handleFileSelect(input) {
    if (input.files[0]) setSelectedFile(input.files[0]);
}

function setSelectedFile(file) {
    const allowed = ['application/pdf','image/jpeg','image/jpg','image/png','image/webp'];
    if (!allowed.includes(file.type)) {
        showToast('Invalid file type. Use PDF, JPG, PNG, or WEBP.', 'error');
        return;
    }
    if (file.size > 10 * 1024 * 1024) {
        showToast('File too large. Maximum size is 10MB.', 'error');
        return;
    }
    selectedFile = file;
    document.getElementById('dropPreview').classList.remove('hidden');
    document.getElementById('dropZone').querySelector('.drop-zone-inner').classList.add('hidden');
    document.getElementById('dropFileName').textContent = file.name;
}

function clearFile(e) {
    e.stopPropagation();
    selectedFile = null;
    document.getElementById('fileInput').value = '';
    document.getElementById('dropPreview').classList.add('hidden');
    document.getElementById('dropZone').querySelector('.drop-zone-inner').classList.remove('hidden');
}

async function handleUpload(e) {
    e.preventDefault();
    if (!selectedFile) { showToast('Please select a file first.', 'error'); return; }

    const errEl = document.getElementById('uploadError');
    errEl.classList.add('hidden');

    const btn  = document.getElementById('uploadBtn');
    btn.disabled = true;
    btn.innerHTML = '<i class="bi bi-arrow-clockwise spin"></i> Uploading...';

    document.getElementById('uploadProgress').classList.remove('hidden');

    const form = new FormData();
    form.append('document',    selectedFile);
    form.append('doc_name',    document.getElementById('upDocName').value.trim());
    form.append('doc_type',    document.getElementById('upDocType').value.trim());
    form.append('category_id', document.getElementById('upCategory').value);
    form.append('issue_date',  document.getElementById('upIssueDate').value);
    form.append('expiry_date', document.getElementById('upExpiryDate').value);
    form.append('doc_number',  document.getElementById('upDocNumber').value.trim());
    form.append('issuing_auth',document.getElementById('upIssuer').value.trim());
    form.append('tags',        document.getElementById('upTags').value.trim());

    try {
        const res  = await fetch(`${API}/documents/upload`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` },
            body: form
        });
        const data = await res.json();
        document.getElementById('uploadProgress').classList.add('hidden');

        if (data.success) {
            showToast('Document uploaded successfully! 🎉', 'success');
            document.getElementById('uploadForm').reset();
            clearFile({ stopPropagation: ()=>{} });
            loadDashboard();
            setTimeout(() => showPage('documents'), 1000);
        } else {
            errEl.textContent = data.message;
            errEl.classList.remove('hidden');
        }
    } catch(e) {
        document.getElementById('uploadProgress').classList.add('hidden');
        errEl.textContent = 'Upload failed. Check server connection.';
        errEl.classList.remove('hidden');
    }

    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-cloud-upload-fill"></i> Upload Document';
}

// ═══════════════════════════════════════════════════════════
//  PROFILE
// ═══════════════════════════════════════════════════════════
async function loadProfile() {
    try {
        const res  = await apiGet('/auth/profile');
        const data = await res.json();
        if (!data.success) return;

        const u = data.user;
        document.getElementById('profileName').textContent  = u.full_name;
        document.getElementById('profileEmail').textContent = u.email;
        document.getElementById('detailName').textContent   = u.full_name;
        document.getElementById('detailEmail').textContent  = u.email;
        document.getElementById('detailPhone').textContent  = u.phone;
        document.getElementById('detailAadhaar').textContent = maskAadhaar(u.aadhaar_number);
        document.getElementById('detailJoined').textContent = formatDate(u.created_at);
    } catch(e) { console.error(e); }

    // Stats from dashboard
    loadDashboard();
}

// ═══════════════════════════════════════════════════════════
//  NOTIFICATIONS
// ═══════════════════════════════════════════════════════════
async function loadNotifications() {
    try {
        const res  = await apiGet('/documents/user/notifications');
        const data = await res.json();
        if (!data.success) return;

        const badge = document.getElementById('notifBadge');
        if (data.unread_count > 0) {
            badge.textContent = data.unread_count;
            badge.classList.remove('hidden');
        } else {
            badge.classList.add('hidden');
        }
    } catch(e) {}
}

// ═══════════════════════════════════════════════════════════
//  MODAL HELPERS
// ═══════════════════════════════════════════════════════════
function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
}

// Close modal on overlay click
document.addEventListener('click', e => {
    if (e.target.classList.contains('modal-overlay')) {
        e.target.classList.add('hidden');
    }
});

// ═══════════════════════════════════════════════════════════
//  TOAST NOTIFICATIONS
// ═══════════════════════════════════════════════════════════
function showToast(message, type = 'info') {
    const icons = { success: 'bi-check-circle-fill', error: 'bi-x-circle-fill', info: 'bi-info-circle-fill' };
    const tc = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="bi ${icons[type] || icons.info} toast-icon"></i><span>${escHtml(message)}</span>`;
    tc.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(100%)'; toast.style.transition = 'all .3s'; setTimeout(() => toast.remove(), 300); }, 3500);
}

// ═══════════════════════════════════════════════════════════
//  API HELPERS
// ═══════════════════════════════════════════════════════════
function apiGet(path) {
    return fetch(`${API}${path}`, { headers: { 'Authorization': `Bearer ${authToken}` } });
}
function apiPost(path, body) {
    return fetch(`${API}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
        body: JSON.stringify(body)
    });
}
function apiPatch(path, body) {
    return fetch(`${API}${path}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
        body: JSON.stringify(body)
    });
}
function apiDelete(path) {
    return fetch(`${API}${path}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${authToken}` }
    });
}

// ═══════════════════════════════════════════════════════════
//  UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════
function escHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function formatBytes(bytes) {
    const n = Number(bytes);
    if (!n || n === 0) return '0 B';
    const k = 1024;
    const sizes = ['B','KB','MB','GB'];
    const i = Math.floor(Math.log(n) / Math.log(k));
    return parseFloat((n / Math.pow(k,i)).toFixed(1)) + ' ' + sizes[i];
}

function formatDate(dateStr) {
    if (!dateStr) return '—';
    try {
        return new Date(dateStr).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
    } catch { return dateStr; }
}

function formatDateTime(dateStr) {
    if (!dateStr) return '—';
    try {
        return new Date(dateStr).toLocaleString('en-IN', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
    } catch { return dateStr; }
}

function maskAadhaar(num) {
    if (!num) return '—';
    return 'XXXX-XXXX-' + String(num).slice(-4);
}

// Add spin CSS for loading icons
const style = document.createElement('style');
style.textContent = '@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 0.8s linear infinite; display:inline-block; }';
document.head.appendChild(style);
