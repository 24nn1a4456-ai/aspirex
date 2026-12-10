(function () {
  var API = (window.ASPIREX_API_BASE) || (window.location.protocol + '//' + window.location.hostname + ':3000');
  var currentTab = 'dashboard';

  function $(id) { return document.getElementById(id); }

  async function api(path, opts) {
    var res = await fetch(API + path, Object.assign({ credentials: 'include', headers: { 'Content-Type': 'application/json' } }, opts || {}));
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
    return data;
  }

  function showApp() {
    $('admin-login-view').style.display = 'none';
    $('admin-app-view').style.display = 'block';
    loadTab(currentTab);
  }

  function showLogin() {
    $('admin-app-view').style.display = 'none';
    $('admin-login-view').style.display = 'flex';
  }

  $('pw-toggle').onclick = function () {
    var inp = $('admin-pass');
    var isPw = inp.type === 'password';
    inp.type = isPw ? 'text' : 'password';
    this.textContent = isPw ? 'Hide' : 'Show';
  };

  $('admin-login-form').onsubmit = async function (e) {
    e.preventDefault();
    var err = $('login-err');
    err.style.display = 'none';
    try {
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username: $('admin-user').value.trim(), password: $('admin-pass').value })
      });
      showApp();
    } catch (ex) {
      err.textContent = ex.message || 'Invalid credentials';
      err.style.display = 'block';
    }
  };

  $('admin-logout-btn').onclick = async function () {
    await api('/api/admin/logout', { method: 'POST' }).catch(function () {});
    showLogin();
  };

  document.querySelectorAll('.nav-btn[data-tab]').forEach(function (btn) {
    btn.onclick = function () {
      document.querySelectorAll('.nav-btn').forEach(function (b) { b.classList.remove('on'); });
      btn.classList.add('on');
      currentTab = btn.getAttribute('data-tab');
      loadTab(currentTab);
    };
  });

  async function uploadFileToBackend(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = async function () {
        try {
          var res = await api('/api/admin/upload', {
            method: 'POST',
            body: JSON.stringify({ fileName: file.name, base64: reader.result })
          });
          resolve(res.fileUrl);
        } catch (e) { reject(e); }
      };
      reader.onerror = function () { reject(new Error('Failed to read file')); };
      reader.readAsDataURL(file);
    });
  }

  function closeModal() { $('admin-modal-bg').style.display = 'none'; }
  $('admin-modal-bg').onclick = function (e) { if (e.target === $('admin-modal-bg')) closeModal(); };

  function openItemModal(type, existing) {
    var item = existing || { title: '', description: '', category: 'General', duration: '', level: 'Beginner', skills: '', url: '', thumbnail: '', published: true };
    var isRoadmap = type === 'roadmaps';
    var isCourse = type === 'courses';
    $('admin-modal').innerHTML =
      '<h2 style="margin-bottom:16px">' + (existing ? 'Edit ' : 'Add ') + type.slice(0, -1).toUpperCase() + '</h2>' +
      '<form id="item-form">' +
        '<div class="field"><label>Title</label><input id="f-title" required value="' + (item.title || '').replace(/"/g, '&quot;') + '"></div>' +
        '<div class="field"><label>Category</label><input id="f-cat" value="' + (item.category || '').replace(/"/g, '&quot;') + '"></div>' +
        '<div class="field"><label>Description</label><textarea id="f-desc" rows="3">' + (item.description || '') + '</textarea></div>' +
        (isCourse || isRoadmap ? '<div class="field"><label>Duration (e.g. 3 Months)</label><input id="f-dur" value="' + (item.duration || '').replace(/"/g, '&quot;') + '"></div>' : '') +
        (isCourse || isRoadmap ? '<div class="field"><label>Difficulty (Beginner / Intermediate / Advanced)</label><input id="f-lvl" value="' + (item.level || 'Beginner').replace(/"/g, '&quot;') + '"></div>' : '') +
        (isCourse || isRoadmap ? '<div class="field"><label>Skills (comma-separated)</label><input id="f-skills" value="' + (Array.isArray(item.skills) ? item.skills.join(', ') : (item.skills || '')).replace(/"/g, '&quot;') + '"></div>' : '') +
        '<div class="field"><label>Resource / Video / Enroll URL</label><input id="f-url" value="' + (item.url || '').replace(/"/g, '&quot;') + '"></div>' +
        (isRoadmap ? '<div class="field"><label>Levels / Stages (one per line: Level Title | Resource URL)</label><textarea id="f-stages" rows="4">' + (Array.isArray(item.stages) ? item.stages.map(function (s) { return s.title + ' | ' + (s.url || ''); }).join('\n') : '') + '</textarea></div>' : '') +
        '<div class="field"><label>Upload File (PDF / Image / Video)</label><input id="f-file" type="file"></div>' +
        '<div class="field"><label><input id="f-pub" type="checkbox" ' + (item.published !== false ? 'checked' : '') + ' style="width:auto;margin-right:8px">Published (visible to students)</label></div>' +
        '<div style="display:flex;gap:10px;justify-content:flex-end">' +
          '<button type="button" class="btn btn-secondary" id="m-cancel">Cancel</button>' +
          '<button type="submit" class="btn btn-primary">Save</button>' +
        '</div>' +
      '</form>';
    $('admin-modal-bg').style.display = 'flex';
    $('m-cancel').onclick = closeModal;
    $('item-form').onsubmit = async function (e) {
      e.preventDefault();
      var fileInput = $('f-file');
      var uploadedUrl = item.url || '';
      if (fileInput.files && fileInput.files[0]) {
        uploadedUrl = await uploadFileToBackend(fileInput.files[0]);
      }
      var payload = {
        title: $('f-title').value.trim(),
        category: $('f-cat').value.trim() || 'General',
        description: $('f-desc').value.trim(),
        url: $('f-url').value.trim() || uploadedUrl,
        published: $('f-pub').checked
      };
      if (isCourse || isRoadmap) {
        payload.duration = $('f-dur').value.trim();
        payload.level = $('f-lvl').value.trim() || 'Beginner';
        payload.skills = $('f-skills').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      }
      if (isRoadmap) {
        payload.stages = $('f-stages').value.split('\n').filter(Boolean).map(function (line) {
          var parts = line.split('|');
          return { title: (parts[0] || '').trim(), url: (parts[1] || '').trim() };
        });
      }
      if (existing) {
        await api('/api/admin/' + type + '/' + existing.id, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await api('/api/admin/' + type, { method: 'POST', body: JSON.stringify(payload) });
      }
      closeModal();
      loadTab(type);
    };
  }

  async function loadTab(tab) {
    var main = $('admin-main');
    main.innerHTML = '<p>Loading...</p>';
    try {
      if (tab === 'dashboard') {
        var data = await api('/api/admin/stats');
        var s = data.stats;
        main.innerHTML =
          '<div class="topbar"><h1>Dashboard Overview</h1></div>' +
          '<div class="stats-grid">' +
            '<div class="stat-card"><div class="lbl">Total Students</div><div class="val">' + s.totalStudents + '</div></div>' +
            '<div class="stat-card"><div class="lbl">Courses (Published)</div><div class="val">' + s.totalCourses + ' (' + s.publishedCourses + ')</div></div>' +
            '<div class="stat-card"><div class="lbl">Roadmaps (Published)</div><div class="val">' + s.totalRoadmaps + ' (' + s.publishedRoadmaps + ')</div></div>' +
            '<div class="stat-card"><div class="lbl">Recordings</div><div class="val">' + s.totalRecordings + '</div></div>' +
            '<div class="stat-card"><div class="lbl">Notes</div><div class="val">' + s.totalNotes + '</div></div>' +
            '<div class="stat-card"><div class="lbl">Uploaded Files</div><div class="val">' + s.totalUploads + '</div></div>' +
          '</div>' +
          '<div class="card"><h3>Recent Uploads</h3>' +
            (data.recentUploads.length ? '<table><tr><th>File</th><th>By</th><th>Date</th></tr>' + data.recentUploads.map(function (u) {
              return '<tr><td>' + u.originalName + '</td><td>' + u.uploadedBy + '</td><td>' + new Date(u.createdAt).toLocaleString() + '</td></tr>';
            }).join('') + '</table>' : '<p style="margin-top:10px;color:#64748b">No uploads yet.</p>') +
          '</div>';
      } else if (['courses', 'roadmaps', 'recordings', 'notes', 'categories'].indexOf(tab) >= 0) {
        var res = await api('/api/admin/' + tab);
        var items = res.items || [];
        main.innerHTML =
          '<div class="topbar"><h1>' + tab.charAt(0).toUpperCase() + tab.slice(1) + ' Management</h1>' +
          '<button class="btn btn-primary" id="add-new-btn">+ Add New</button></div>' +
          '<div class="card">' +
          (items.length ? '<table><tr><th>Title</th><th>Category</th><th>Status</th><th>Actions</th></tr>' + items.map(function (it) {
            return '<tr><td><strong>' + it.title + '</strong></td><td>' + (it.category || '-') + '</td>' +
              '<td><span class="pill ' + (it.published ? 'pill-pub' : 'pill-draft') + '">' + (it.published ? 'Published' : 'Draft') + '</span></td>' +
              '<td style="display:flex;gap:8px">' +
                '<button class="btn btn-secondary btn-sm edit-btn" data-id="' + it.id + '">Edit</button>' +
                '<button class="btn btn-danger btn-sm del-btn" data-id="' + it.id + '">Delete</button>' +
              '</td></tr>';
          }).join('') + '</table>' : '<p style="color:#64748b">No items yet. Click + Add New to create one.</p>') +
          '</div>';
        $('add-new-btn').onclick = function () { openItemModal(tab, null); };
        main.querySelectorAll('.edit-btn').forEach(function (b) {
          b.onclick = function () {
            var found = items.find(function (x) { return x.id === b.getAttribute('data-id'); });
            openItemModal(tab, found);
          };
        });
        main.querySelectorAll('.del-btn').forEach(function (b) {
          b.onclick = async function () {
            if (!confirm('Delete this item?')) return;
            await api('/api/admin/' + tab + '/' + b.getAttribute('data-id'), { method: 'DELETE' });
            loadTab(tab);
          };
        });
      } else if (tab === 'students') {
        var st = await api('/api/admin/students');
        main.innerHTML = '<div class="topbar"><h1>Students</h1></div><div class="card">' +
          (st.students.length ? '<table><tr><th>Name</th><th>Email</th><th>College</th><th>Interviews</th></tr>' + st.students.map(function (u) {
            return '<tr><td>' + u.name + '</td><td>' + u.email + '</td><td>' + (u.college || '-') + '</td><td>' + u.interviewsCount + '</td></tr>';
          }).join('') + '</table>' : '<p style="color:#64748b">No registered students yet.</p>') + '</div>';
      } else if (tab === 'uploads') {
        var up = await api('/api/admin/uploads');
        main.innerHTML = '<div class="topbar"><h1>Upload History</h1></div><div class="card">' +
          (up.uploads.length ? '<table><tr><th>Original Name</th><th>URL</th><th>Date</th></tr>' + up.uploads.map(function (u) {
            return '<tr><td>' + u.originalName + '</td><td><a href="' + u.fileUrl + '" target="_blank">Open</a></td><td>' + new Date(u.createdAt).toLocaleString() + '</td></tr>';
          }).join('') + '</table>' : '<p style="color:#64748b">No uploads yet.</p>') + '</div>';
      } else if (tab === 'settings') {
        main.innerHTML = '<div class="topbar"><h1>Admin Settings</h1></div><div class="card"><p>Initial development credentials are configured via <code>ADMIN_USERNAME</code> and <code>ADMIN_PASSWORD</code> in <code>aspirex-main/.env</code>. Change them before production deployment.</p></div>';
      }
    } catch (ex) {
      if (String(ex.message).toLowerCase().includes('auth')) showLogin();
      else main.innerHTML = '<div class="card"><p style="color:#b91c1c">' + ex.message + '</p></div>';
    }
  }

  api('/api/admin/me').then(showApp).catch(showLogin);
})();
