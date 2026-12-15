/* أرشيف الدفعة — النسخة الأولى (MVP)
 * HTML + CSS + JS بدون مكتبات. كل البيانات في data/archive.json
 */
(() => {
  'use strict';

  const DATA_URL = 'data/archive.json';
  const CATEGORY = {
    lectures: 'المحاضرات',
    summaries: 'الملخصات والتفريغات',
    lab: 'العملي والمختبرات',
    exams: 'امتحانات سابقة',
  };
  const VARIANT = {
    mobile: 'مضغوط للموبايل',
    print: 'جاهز للطباعة',
    summary: 'ملخص',
  };

  const view = document.getElementById('view');
  const searchInput = document.getElementById('search');
  const brand = document.getElementById('brand');
  const reportLink = document.getElementById('report-link');

  let db = null;       // بيانات الأرشيف كاملة
  let allFiles = [];   // كل الملفات في قائمة واحدة (للبحث وأحدث الإضافات)
  let timer = null;

  // ---------- أدوات مساعدة ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // توحيد النص العربي للبحث: إزالة التشكيل وتوحيد الألف والياء والتاء المربوطة
  const norm = (s) => String(s ?? '').toLowerCase()
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');

  const driveView = (id) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;
  const driveDownload = (id) => `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;
  const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '');
  const hoursText = (h) => (h ? ` · ${h} ساعات` : '');

  // ---------- تحميل البيانات وبناء الفهرس ----------
  async function loadData() {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    db = await res.json();

    allFiles = [];
    for (const sem of db.semesters) {
      for (const sub of sem.subjects) {
        for (const f of sub.files || []) {
          // نضيف سياق المادة والفصل لكل ملف (يُستخدم في البطاقة والبحث)
          Object.assign(f, {
            semId: sem.id, semName: sem.name,
            subId: sub.id, subName: sub.name, lecturer: sub.lecturer,
          });
          allFiles.push(f);
        }
      }
    }

    const title = db.meta?.title || 'أرشيف الدفعة';
    document.title = title;
    brand.textContent = title;
    if (db.meta?.reportForm) reportLink.href = db.meta.reportForm;
  }

  // ---------- التوجيه (Hash routing) ----------
  function currentRoute() {
    const [path = ''] = location.hash.replace(/^#/, '').split('?');
    return path.split('/').filter(Boolean).map(decodeURIComponent);
  }

  function render() {
    if (!db) return;
    const q = searchInput.value.trim();
    if (q) return renderSearch(q);

    const [page, a, b, tab] = currentRoute();
    if (page === 'sem' && a) return renderSemester(a);
    if (page === 'sub' && a && b) return renderSubject(a, b, tab);
    renderHome();
  }

  // ---------- الصفحات ----------
  function renderHome() {
    const latest = [...allFiles].sort(byDateDesc).slice(0, 6);
    view.innerHTML = `
      <h2>الفصول الدراسية</h2>
      <div class="grid">
        ${db.semesters.map((s) => `
          <a class="card" href="#/sem/${esc(s.id)}">
            <h3>${esc(s.name)}</h3>
            <p class="meta">${s.subjects.length} مواد</p>
          </a>`).join('')}
      </div>

      <h2>الأحدث إضافة</h2>
      ${latest.length
        ? `<div class="list">${latest.map(fileCard).join('')}</div>`
        : '<p class="empty">لا توجد ملفات بعد.</p>'}`;
  }

  function renderSemester(semId) {
    const sem = db.semesters.find((s) => s.id === semId);
    if (!sem) return notFound();

    view.innerHTML = `
      ${crumbs([['الرئيسية', '#/'], [sem.name]])}
      <h2>${esc(sem.name)}</h2>
      <div class="grid">
        ${sem.subjects.map((sub) => `
          <a class="card" href="#/sub/${esc(sem.id)}/${esc(sub.id)}">
            <h3>${esc(sub.name)}</h3>
            <p class="meta">${esc(sub.code || '')}${hoursText(sub.hours)}</p>
            <p class="meta">المحاضر: ${esc(sub.lecturer || '—')}</p>
            <p class="meta">${(sub.files || []).length} ملف</p>
          </a>`).join('')}
      </div>`;
  }

  function renderSubject(semId, subId, tabKey) {
    const sem = db.semesters.find((s) => s.id === semId);
    const sub = sem?.subjects.find((s) => s.id === subId);
    if (!sub) return notFound();

    const active = CATEGORY[tabKey] ? tabKey : 'lectures';
    const files = (sub.files || [])
      .filter((f) => f.category === active)
      .sort(byDateDesc);

    view.innerHTML = `
      ${crumbs([['الرئيسية', '#/'], [sem.name, `#/sem/${sem.id}`], [sub.name]])}
      <h2>${esc(sub.name)}</h2>
      <p class="meta">${esc(sub.code || '')}${hoursText(sub.hours)} · المحاضر: ${esc(sub.lecturer || '—')}</p>
      <nav class="tabs">
        ${Object.entries(CATEGORY).map(([key, label]) => `
          <a class="tab ${key === active ? 'active' : ''}"
             href="#/sub/${esc(sem.id)}/${esc(sub.id)}/${key}">${label}</a>`).join('')}
      </nav>
      ${files.length
        ? `<div class="list">${files.map(fileCard).join('')}</div>`
        : '<p class="empty">لا توجد ملفات في هذا القسم بعد.</p>'}`;
  }

  function renderSearch(q) {
    const needle = norm(q);
    const results = allFiles
      .filter((f) => norm([
        f.title, f.subName, f.lecturer,
        CATEGORY[f.category], VARIANT[f.variant],
      ].join(' ')).includes(needle))
      .sort(byDateDesc);

    view.innerHTML = `
      <h2>نتائج البحث: ${esc(q)}</h2>
      ${results.length
        ? `<div class="list">${results.map(fileCard).join('')}</div>`
        : '<p class="empty">لا توجد نتائج مطابقة.</p>'}`;
  }

  function notFound() {
    view.innerHTML = '<p class="empty">الصفحة غير موجودة. <a href="#/">العودة للرئيسية</a></p>';
  }

  // ---------- مكوّنات صغيرة ----------
  function crumbs(items) {
    return `<nav class="crumbs">${items.map(([label, href]) =>
      href ? `<a href="${esc(href)}">${esc(label)}</a>` : `<span>${esc(label)}</span>`
    ).join(' / ')}</nav>`;
  }

  function fileCard(f) {
    return `
      <article class="file">
        <div class="file-main">
          <h4>${esc(f.title)}</h4>
          <p class="meta">${esc(f.subName || '')}${f.semName ? ' · ' + esc(f.semName) : ''}</p>
          <div class="badges">
            <span class="badge">${esc(VARIANT[f.variant] || 'ملف')}</span>
            <span class="badge soft">${esc(CATEGORY[f.category] || '')}</span>
            <span class="meta">${esc(f.date || '')}</span>
          </div>
        </div>
        <div class="file-actions">
          <a class="btn" href="${driveView(f.driveId)}" target="_blank" rel="noopener">فتح</a>
          <a class="btn primary" href="${driveDownload(f.driveId)}" rel="noopener">تحميل</a>
        </div>
      </article>`;
  }

  // ---------- الأحداث والتشغيل ----------
  searchInput.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(render, 150); // تأخير بسيط لتقليل إعادة الرسم أثناء الكتابة
  });

  window.addEventListener('hashchange', () => {
    searchInput.value = '';
    render();
  });

  async function start() {
    view.innerHTML = '<p class="loading">جارٍ التحميل…</p>';
    try {
      await loadData();
      render();
    } catch (err) {
      console.error(err);
      view.innerHTML = `
        <p class="empty">تعذّر تحميل البيانات. تحقّق من الاتصال ثم
        <button class="btn" id="retry">أعد المحاولة</button></p>`;
      document.getElementById('retry').addEventListener('click', start);
    }
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  start();
})();
