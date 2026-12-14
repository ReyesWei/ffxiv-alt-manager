/* ---------- Auth gate ---------- */
/* Password is stored only as a SHA-256 hash, never as plaintext, so it isn't
   readable by scanning the source. This is a light deterrent for a static
   site with no server, not real security. */

const AUTH_KEY = "ffxiv-auth-ok";
const AUTH_HASH = "69481e4583f7a8fbc1200bc629603cb9a0d5b16822de87b0aca965c89cd80f00";

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hashBuffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const authGate = document.getElementById("auth-gate");
const authGateForm = document.getElementById("auth-gate-form");
const authGateInput = document.getElementById("auth-gate-input");
const authGateError = document.getElementById("auth-gate-error");

if (localStorage.getItem(AUTH_KEY) === "1") {
  authGate.classList.add("is-hidden");
} else {
  authGateInput.focus();
}

authGateForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const hash = await sha256Hex(authGateInput.value);
  if (hash === AUTH_HASH) {
    localStorage.setItem(AUTH_KEY, "1");
    authGate.classList.add("is-hidden");
  } else {
    authGateError.hidden = false;
    authGateInput.value = "";
    authGateInput.focus();
  }
});

/* ---------- Debug log (defined first: used during early startup checks) ---------- */

const LOG_KEY = "ffxiv-debug-log";
const MAX_LOG_ENTRIES = 200;

function loadLogs() {
  const raw = localStorage.getItem(LOG_KEY);
  return raw ? JSON.parse(raw) : [];
}

function addLog(message) {
  const logs = loadLogs();
  logs.push({ time: Date.now(), message });
  while (logs.length > MAX_LOG_ENTRIES) logs.shift();
  localStorage.setItem(LOG_KEY, JSON.stringify(logs));
}

const STORAGE_KEY = "ffxiv-accounts";

const form = document.getElementById("account-form");
const nameInput = document.getElementById("account-name");
const crystalInput = document.getElementById("account-crystal");
const accountExpiryInput = document.getElementById("account-expiry");
const sameAsAccountCheckbox = document.getElementById("same-as-account");
const employeeExpiryField = document.getElementById("employee-expiry-field");
const employeeExpiryInput = document.getElementById("employee-expiry");
const accountList = document.getElementById("account-list");
const accountDialog = document.getElementById("account-dialog");
const dialogTitle = document.getElementById("dialog-title");
const openAddAccountBtn = document.getElementById("open-add-account");
const closeDialogBtn = document.getElementById("close-dialog");

let editingId = null;

function loadAccounts() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveAccounts(accounts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

function daysUntil(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + "T00:00:00");
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function statusClassFor(days) {
  if (days < 0) return "status-danger";
  if (days <= 3) return "status-danger";
  if (days <= 7) return "status-warn";
  return "";
}

function formatDaysLabel(days) {
  if (days < 0) return `已過期 ${Math.abs(days)} 天`;
  if (days === 0) return "今天到期";
  return `還剩 ${days} 天`;
}

function formatDate(dateStr) {
  const [y, m, d] = dateStr.split("-");
  return `${y}/${m}/${d}`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function renderAccounts() {
  const accounts = loadAccounts();
  accountList.innerHTML = "";

  if (accounts.length === 0) {
    accountList.innerHTML = '<li class="empty-state">還沒有帳號資料，新增一筆看看吧</li>';
    return;
  }

  const sorted = [...accounts].sort((a, b) => {
    const soonestA = Math.min(daysUntil(a.accountExpiry), daysUntil(a.employeeExpiry));
    const soonestB = Math.min(daysUntil(b.accountExpiry), daysUntil(b.employeeExpiry));
    return soonestA - soonestB;
  });

  for (const acc of sorted) {
    const accDays = daysUntil(acc.accountExpiry);
    const empDays = daysUntil(acc.employeeExpiry);
    const worstDays = Math.min(accDays, empDays);

    const li = document.createElement("li");
    li.className = `account-card ${statusClassFor(worstDays)}`.trim();
    li.innerHTML = `
      <div class="account-card-header">
        <span class="account-name" title="${escapeHtml(acc.name)}">${escapeHtml(acc.name)}</span>
        <span class="crystal-badge">💎 ${(acc.crystal ?? 0).toLocaleString()}</span>
      </div>
      <div class="account-dates">
        <div class="date-line">
          <span>帳號到期日：${formatDate(acc.accountExpiry)}</span>
          <span class="days-left">（${formatDaysLabel(accDays)}）</span>
        </div>
        <div class="date-line">
          <span>雇員到期日：${formatDate(acc.employeeExpiry)}</span>
          <span class="days-left">（${formatDaysLabel(empDays)}）</span>
        </div>
      </div>
      <div class="account-actions">
        <button class="btn-icon" data-action="edit" data-id="${acc.id}">編輯</button>
        <button class="btn-icon danger" data-action="delete" data-id="${acc.id}">刪除</button>
      </div>
    `;
    accountList.appendChild(li);
  }
}

function resetForm() {
  form.reset();
  employeeExpiryField.classList.remove("is-hidden");
  editingId = null;
  dialogTitle.textContent = "新增帳號";
  form.querySelector(".btn-primary").textContent = "新增帳號";
}

openAddAccountBtn.addEventListener("click", () => {
  resetForm();
  accountDialog.showModal();
});

closeDialogBtn.addEventListener("click", () => {
  accountDialog.close();
});

document.querySelectorAll(".date-picker-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    if (!input) return;
    if (typeof input.showPicker === "function") {
      input.showPicker();
    } else {
      input.focus();
    }
  });
});

sameAsAccountCheckbox.addEventListener("change", () => {
  if (sameAsAccountCheckbox.checked) {
    employeeExpiryInput.value = accountExpiryInput.value;
    employeeExpiryField.classList.add("is-hidden");
  } else {
    employeeExpiryField.classList.remove("is-hidden");
  }
});

accountExpiryInput.addEventListener("change", () => {
  if (sameAsAccountCheckbox.checked) {
    employeeExpiryInput.value = accountExpiryInput.value;
  }
});

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const name = nameInput.value.trim();
  const crystal = crystalInput.value === "" ? 0 : Math.max(0, Math.floor(Number(crystalInput.value)));
  const accountExpiry = accountExpiryInput.value;
  const employeeExpiry = sameAsAccountCheckbox.checked
    ? accountExpiry
    : employeeExpiryInput.value;

  if (!name || !accountExpiry || !employeeExpiry) return;

  const accounts = loadAccounts();

  if (editingId) {
    const idx = accounts.findIndex((a) => a.id === editingId);
    if (idx !== -1) {
      accounts[idx] = { ...accounts[idx], name, crystal, accountExpiry, employeeExpiry };
    }
  } else {
    accounts.push({
      id: crypto.randomUUID(),
      name,
      crystal,
      accountExpiry,
      employeeExpiry,
    });
  }

  saveAccounts(accounts);
  accountDialog.close();
  resetForm();
  renderAccounts();
});

accountList.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const id = btn.dataset.id;
  const accounts = loadAccounts();

  if (btn.dataset.action === "delete") {
    if (!confirm("確定要刪除這筆帳號資料嗎？")) return;
    saveAccounts(accounts.filter((a) => a.id !== id));
    renderAccounts();
  }

  if (btn.dataset.action === "edit") {
    const acc = accounts.find((a) => a.id === id);
    if (!acc) return;
    editingId = id;
    nameInput.value = acc.name;
    crystalInput.value = acc.crystal ?? 0;
    accountExpiryInput.value = acc.accountExpiry;
    const isSame = acc.accountExpiry === acc.employeeExpiry;
    sameAsAccountCheckbox.checked = isSame;
    employeeExpiryInput.value = acc.employeeExpiry;
    employeeExpiryField.classList.toggle("is-hidden", isSame);
    dialogTitle.textContent = "編輯帳號";
    form.querySelector(".btn-primary").textContent = "儲存變更";
    accountDialog.showModal();
  }
});

// Sidebar accordion
const accordionToggle = document.getElementById("accounts-accordion-toggle");
const accordionBody = document.getElementById("accounts-accordion-body");

accordionToggle.addEventListener("click", () => {
  const isOpen = accordionToggle.classList.toggle("is-open");
  accordionBody.classList.toggle("is-collapsed", !isOpen);
});

renderAccounts();

/* ---------- Reference image galleries (leveling tables, sea maps) ---------- */

function setupAccordion(toggleId, bodyId) {
  const toggle = document.getElementById(toggleId);
  const body = document.getElementById(bodyId);
  toggle.addEventListener("click", () => {
    const isOpen = toggle.classList.toggle("is-open");
    body.classList.toggle("is-collapsed", !isOpen);
  });
}

setupAccordion("leveling-accordion-toggle", "leveling-accordion-body");
setupAccordion("seamap-accordion-toggle", "seamap-accordion-body");

const levelingDialog = document.getElementById("leveling-dialog");
const levelingDialogTitle = document.getElementById("leveling-dialog-title");
const levelingDialogImg = document.getElementById("leveling-dialog-img");
const closeLevelingDialogBtn = document.getElementById("close-leveling-dialog");

document.addEventListener("click", (e) => {
  const btn = e.target.closest(".leveling-thumb[data-src]");
  if (!btn) return;
  levelingDialogTitle.textContent = btn.dataset.title || "";
  levelingDialogImg.src = btn.dataset.src;
  levelingDialog.showModal();
});

closeLevelingDialogBtn.addEventListener("click", () => {
  levelingDialog.close();
});

/* ---------- Submarines ---------- */

const CATEGORY_KEY = "ffxiv-sub-categories";
const SUBMARINE_KEY = "ffxiv-submarines";
const ALL_CATEGORIES = "__all__";

const categoryDialog = document.getElementById("category-dialog");
const categoryForm = document.getElementById("category-form");
const categoryNameInput = document.getElementById("category-name");
const categoryDialogTitle = document.getElementById("category-dialog-title");
const categorySubmitBtn = document.getElementById("category-submit-btn");
const categoryGoldFarmInput = document.getElementById("category-gold-farm");
const categoryMissingPartsInput = document.getElementById("category-missing-parts");
let editingCategoryId = null;
const closeCategoryDialogBtn = document.getElementById("close-category-dialog");
const categoryPillsEl = document.getElementById("category-pills");

const submarineDialog = document.getElementById("submarine-dialog");
const submarineForm = document.getElementById("submarine-form");
const submarineDurationInput = document.getElementById("submarine-duration");
const submarineLootLevelInput = document.getElementById("submarine-loot-level");
const submarineLootGoldInput = document.getElementById("submarine-loot-gold");
const submarineLootMaterialInput = document.getElementById("submarine-loot-material");
const submarineToast = document.getElementById("submarine-toast");
const submarineBatchFourInput = document.getElementById("submarine-batch-four");
const SUBMARINE_BATCH_SIZE = 4;
const GOLD_BAR_SVG = `<svg class="gold-bar-icon" viewBox="0 0 52 24" role="img" aria-label="撈金" xmlns="http://www.w3.org/2000/svg"><title>撈金</title><g stroke="#7a5608" stroke-width="1.2" stroke-linejoin="round"><path d="M12 3h38l-8 7H4z" fill="#ffe68a"/><path d="M4 10h38v11H4z" fill="#f5c542"/><path d="M42 10l8-7v11l-8 7z" fill="#c98f17"/></g><path d="M8 13h14" stroke="#fff6cc" stroke-width="1.6" stroke-linecap="round"/></svg>`;

[submarineLootLevelInput, submarineLootGoldInput, submarineLootMaterialInput, submarineBatchFourInput].forEach((input) => {
  input.addEventListener("change", () => {
    submarineDurationInput.focus();
  });
});

let submarineToastTimer = null;

function showSubmarineToast(count = 1) {
  submarineToast.textContent = count > 1 ? `✓ 已新增 ${count} 艘` : "✓ 已新增";
  if (submarineToastTimer) clearTimeout(submarineToastTimer);
  submarineToast.classList.add("is-visible");
  submarineToastTimer = setTimeout(() => {
    submarineToast.classList.remove("is-visible");
  }, 1500);
}
const openAddSubmarineBtn = document.getElementById("open-add-submarine");
const closeSubmarineDialogBtn = document.getElementById("close-submarine-dialog");
const submarineListEl = document.getElementById("submarine-list");
const pinnedListEl = document.getElementById("pinned-list");
const pinnedSectionEl = document.getElementById("pinned-section");
const clearArrivedBtn = document.getElementById("clear-arrived-btn");

let selectedCategoryId = ALL_CATEGORIES;
const notifiedIds = new Set();

// Submarines that already expired before this page load should not
// re-trigger the arrival sound/notification just because the page reloaded.
(function suppressStaleArrivals() {
  const now = Date.now();
  let staleCount = 0;
  for (const sub of loadSubmarines()) {
    if (sub.returnAt <= now) {
      notifiedIds.add(sub.id);
      staleCount++;
    }
  }
  if (staleCount > 0) {
    addLog(`載入時略過 ${staleCount} 筆已過期的潛水艇資料，不重複播放提醒`);
  }
})();

function loadCategories() {
  const raw = localStorage.getItem(CATEGORY_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveCategories(categories) {
  localStorage.setItem(CATEGORY_KEY, JSON.stringify(categories));
}

function loadSubmarines() {
  const raw = localStorage.getItem(SUBMARINE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveSubmarines(submarines) {
  localStorage.setItem(SUBMARINE_KEY, JSON.stringify(submarines));
}

function categoryNameById(id) {
  const cat = loadCategories().find((c) => c.id === id);
  return cat ? cat.name : "未分類";
}

function parseDurationCode(code) {
  const digits = code.replace(/\D/g, "");
  let days = 0, hours = 0, minutes = 0;

  if (digits.length === 2) {
    minutes = Number(digits);
  } else if (digits.length === 4) {
    hours = Number(digits.slice(0, 2));
    minutes = Number(digits.slice(2));
  } else if (digits.length === 6) {
    days = Number(digits.slice(0, 2));
    hours = Number(digits.slice(2, 4));
    minutes = Number(digits.slice(4));
  } else {
    return null;
  }

  if (minutes > 59 || hours > 23) return null;

  return (days * 24 * 60 + hours * 60 + minutes) * 60000;
}

// Stored values: "level" | "farmgold" | "material". Older records used "gold"
// for the combined 撈金幣/練級 option, which is treated as 練級.
function normalizeLoot(loot) {
  return loot === "gold" ? "level" : loot;
}

function lootLabel(loot) {
  const value = normalizeLoot(loot);
  if (value === "level") return "練級";
  if (value === "farmgold") return "撈金";
  if (value === "material") return "撈材料";
  return "";
}

function indexToLetter(n) {
  let label = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return label;
}

function formatClock(ts) {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${mm}/${dd} ${hh}:${mi}`;
}

function formatRemaining(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  let label = "還剩 ";
  if (days > 0) label += `${days}天`;
  if (days > 0 || hours > 0) label += `${hours}小時`;
  label += `${minutes}分${seconds}秒`;
  return label;
}

function categoryById(id) {
  return loadCategories().find((c) => c.id === id);
}

function renderCategoryPills() {
  const categories = loadCategories();
  categoryPillsEl.innerHTML = "";

  const allPill = document.createElement("button");
  allPill.type = "button";
  allPill.className = `category-pill ${selectedCategoryId === ALL_CATEGORIES ? "is-active" : ""}`.trim();
  allPill.dataset.id = ALL_CATEGORIES;
  allPill.textContent = "全部";
  categoryPillsEl.appendChild(allPill);

  for (const cat of categories) {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = `category-pill ${cat.id === selectedCategoryId ? "is-active" : ""} ${cat.missingParts ? "is-missing-parts" : ""}`.trim();
    pill.dataset.id = cat.id;
    pill.innerHTML = `<span>${escapeHtml(cat.name)}</span><span class="edit-category" data-edit-id="${cat.id}" title="編輯名稱">✎</span><span class="remove-category" data-remove-id="${cat.id}">✕</span>`;
    categoryPillsEl.appendChild(pill);
  }

  const addPill = document.createElement("button");
  addPill.type = "button";
  addPill.className = "category-pill is-add";
  addPill.dataset.action = "add-category";
  addPill.textContent = "＋ 新增分類";
  categoryPillsEl.appendChild(addPill);

  openAddSubmarineBtn.disabled = selectedCategoryId === ALL_CATEGORIES;

  renderSubmarines();
}

// Boats of the selected category whose return time has passed.
function arrivedSubmarinesInSelectedCategory() {
  if (selectedCategoryId === ALL_CATEGORIES) return [];
  const now = Date.now();
  return loadSubmarines().filter((s) => s.categoryId === selectedCategoryId && s.returnAt <= now);
}

// Keep the clear button exactly as wide as one boat card.
function syncClearBtnWidth() {
  const card = document.querySelector("#pinned-list .submarine-card, #submarine-list .submarine-card");
  if (card) clearArrivedBtn.style.width = `${card.getBoundingClientRect().width}px`;
  else clearArrivedBtn.style.width = "";
}

const clearBtnResizeObserver = new ResizeObserver(syncClearBtnWidth);
clearBtnResizeObserver.observe(submarineListEl);
clearBtnResizeObserver.observe(pinnedListEl);

function updateClearArrivedBtn() {
  const count = arrivedSubmarinesInSelectedCategory().length;
  clearArrivedBtn.disabled = count === 0;
  clearArrivedBtn.textContent = count > 0 ? `一鍵刪除已回港（${count}）` : "一鍵刪除已回港";
}

// A boat goes to the pinned section only when it is a finished 撈金 boat.
function isPinnedSubmarine(sub, nowMs) {
  return sub.loot === "farmgold" && sub.returnAt <= nowMs;
}

let isRenderingSubmarines = false;

function buildSubmarineCard(sub, index) {
  const li = document.createElement("li");
  li.className = "submarine-card";
  li.dataset.id = sub.id;
  li.dataset.categoryId = sub.categoryId;
  li.dataset.loot = sub.loot || "";
  li.innerHTML = `
      <div class="submarine-card-header">
        <div class="submarine-title">
          <span class="category-badge">${escapeHtml(categoryNameById(sub.categoryId))}</span>
          <span class="submarine-name">潛水艇 ${indexToLetter(index)}</span>
        </div>
        <div class="submarine-status-group">
          ${sub.loot ? `<span class="loot-badge">${lootLabel(sub.loot)}</span>` : ""}
          <span class="submarine-status">探索中</span>
        </div>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:0%"></div></div>
      <div class="submarine-times">
        <span>出航：${formatClock(sub.departedAt)}</span>
        <span>回港：<b>${formatClock(sub.returnAt)}</b></span>
      </div>
      <div class="submarine-card-footer">
        <span class="submarine-countdown" data-departed-at="${sub.departedAt}" data-return-at="${sub.returnAt}"></span>
        <div class="footer-btn-group">
          ${sub.loot === "farmgold" ? GOLD_BAR_SVG : ""}
          <button class="btn-icon danger" data-action="delete-submarine" data-id="${sub.id}">刪除</button>
        </div>
      </div>
    `;
  return li;
}

function renderSubmarines() {
  isRenderingSubmarines = true;
  try {
    submarineListEl.innerHTML = "";
    pinnedListEl.innerHTML = "";
    pinnedSectionEl.hidden = true;
    updateClearArrivedBtn();

    const categories = loadCategories();
    const all = loadSubmarines();
    const subs = (selectedCategoryId === ALL_CATEGORIES
      ? all
      : all.filter((s) => s.categoryId === selectedCategoryId)
    ).sort((a, b) => a.returnAt - b.returnAt);

    if (categories.length === 0) {
      submarineListEl.innerHTML = '<li class="empty-state">請先新增分類，再手動新增潛水艇</li>';
      return;
    }

    if (subs.length === 0) {
      submarineListEl.innerHTML = '<li class="empty-state">目前沒有潛水艇資料，選一個分類手動新增吧</li>';
      return;
    }

    // Letters (A, B, C…) are assigned over the full sorted list BEFORE the
    // boats are split between the two sections, so pinning never renames a boat.
    const nowMs = Date.now();
    const countByCategory = {};

    for (const sub of subs) {
      countByCategory[sub.categoryId] = (countByCategory[sub.categoryId] || 0) + 1;
      const card = buildSubmarineCard(sub, countByCategory[sub.categoryId]);
      (isPinnedSubmarine(sub, nowMs) ? pinnedListEl : submarineListEl).appendChild(card);
    }

    pinnedSectionEl.hidden = pinnedListEl.children.length === 0;
    syncClearBtnWidth();
    tickCountdowns();
  } finally {
    isRenderingSubmarines = false;
  }
}

let sharedAudioCtx = null;
document.addEventListener("click", () => {
  if (!sharedAudioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) sharedAudioCtx = new Ctx();
  } else if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume();
  }
});

function playAlertSound() {
  if (!sharedAudioCtx) return;
  const now = sharedAudioCtx.currentTime;
  for (let i = 0; i < 3; i++) {
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, now + i * 0.4);
    gain.gain.exponentialRampToValueAtTime(0.3, now + i * 0.4 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.4 + 0.3);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now + i * 0.4);
    osc.stop(now + i * 0.4 + 0.35);
  }
}

function tickCountdowns() {
  let needRerender = false;
  document.querySelectorAll("#pinned-list .submarine-card, #submarine-list .submarine-card").forEach((card) => {
    const countdownEl = card.querySelector(".submarine-countdown");
    if (!countdownEl) return;

    const departedAt = Number(countdownEl.dataset.departedAt);
    const returnAt = Number(countdownEl.dataset.returnAt);
    const now = Date.now();
    const remaining = returnAt - now;
    const totalMs = returnAt - departedAt;
    const progressFill = card.querySelector(".progress-fill");
    const statusEl = card.querySelector(".submarine-status");

    if (remaining <= 0) {
      countdownEl.textContent = "已回港！";
      if (statusEl) statusEl.textContent = "已回港！";
      card.classList.add("is-arrived");
      // A 撈金 boat that just finished must move into the pinned section.
      if (card.dataset.loot === "farmgold" && !card.closest("#pinned-list")) needRerender = true;
      if (progressFill) progressFill.style.width = "100%";
      if (!notifiedIds.has(card.dataset.id)) {
        notifiedIds.add(card.dataset.id);
        playAlertSound();
        const categoryText = card.querySelector(".category-badge")?.textContent || "";
        const nameText = card.querySelector(".submarine-name")?.textContent || "潛水艇";
        sendNtfyNotification("潛水艇回港提醒", `${categoryText}的${nameText}已經返航！`);
        addLog(`播放提醒音效：${categoryText} 的 ${nameText}（回港時間 ${formatClock(returnAt)}）`);
      }
    } else {
      countdownEl.textContent = formatRemaining(remaining);
      if (statusEl) statusEl.textContent = "探索中";
      card.classList.remove("is-arrived");
      if (card.closest("#pinned-list")) needRerender = true;
      if (progressFill) {
        const pct = totalMs > 0 ? Math.min(100, Math.max(0, ((now - departedAt) / totalMs) * 100)) : 0;
        progressFill.style.width = `${pct}%`;
      }
    }
  });
  // Re-render once so a boat that changed state lands in the right section.
  // Skipped while already rendering to rule out any recursion.
  if (needRerender && !isRenderingSubmarines) renderSubmarines();
}

setInterval(() => {
  tickCountdowns();
  updateClearArrivedBtn();
}, 1000);

clearArrivedBtn.addEventListener("click", () => {
  const arrived = arrivedSubmarinesInSelectedCategory();
  if (arrived.length === 0) return;
  const categoryName = categoryNameById(selectedCategoryId);
  if (!confirm(`確定要刪除「${categoryName}」已回港的 ${arrived.length} 艘潛水艇嗎？`)) return;
  const removeIds = new Set(arrived.map((s) => s.id));
  saveSubmarines(loadSubmarines().filter((s) => !removeIds.has(s.id)));
  removeIds.forEach((id) => notifiedIds.delete(id));
  addLog(`一鍵刪除已回港潛水艇：${categoryName} 共 ${arrived.length} 艘`);
  renderSubmarines();
});

closeCategoryDialogBtn.addEventListener("click", () => {
  categoryDialog.close();
});

categoryForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = categoryNameInput.value.trim();
  if (!name) return;

  const categories = loadCategories();
  if (editingCategoryId) {
    const target = categories.find((c) => c.id === editingCategoryId);
    if (target) {
      target.name = name;
      target.goldFarm = categoryGoldFarmInput.checked;
      target.missingParts = categoryMissingPartsInput.checked;
    }
    saveCategories(categories);
  } else {
    const newCategory = { id: crypto.randomUUID(), name, goldFarm: categoryGoldFarmInput.checked, missingParts: categoryMissingPartsInput.checked };
    categories.push(newCategory);
    saveCategories(categories);
    selectedCategoryId = newCategory.id;
  }

  categoryDialog.close();
  categoryForm.reset();
  renderCategoryPills();
});

categoryPillsEl.addEventListener("click", (e) => {
  const addBtn = e.target.closest('[data-action="add-category"]');
  if (addBtn) {
    editingCategoryId = null;
    categoryDialogTitle.textContent = "新增分類";
    categorySubmitBtn.textContent = "新增分類";
    categoryForm.reset();
    categoryDialog.showModal();
    categoryNameInput.focus();
    return;
  }

  const editBtn = e.target.closest("[data-edit-id]");
  if (editBtn) {
    e.stopPropagation();
    const cat = loadCategories().find((c) => c.id === editBtn.dataset.editId);
    if (!cat) return;
    editingCategoryId = cat.id;
    categoryDialogTitle.textContent = "編輯分類";
    categorySubmitBtn.textContent = "儲存";
    categoryNameInput.value = cat.name;
    categoryGoldFarmInput.checked = !!cat.goldFarm;
    categoryMissingPartsInput.checked = !!cat.missingParts;
    categoryDialog.showModal();
    categoryNameInput.focus();
    return;
  }

  const removeBtn = e.target.closest("[data-remove-id]");
  if (removeBtn) {
    e.stopPropagation();
    if (!confirm("確定要刪除這個分類嗎？底下的潛水艇資料也會一併刪除")) return;
    const removeId = removeBtn.dataset.removeId;
    saveCategories(loadCategories().filter((c) => c.id !== removeId));
    saveSubmarines(loadSubmarines().filter((s) => s.categoryId !== removeId));
    if (selectedCategoryId === removeId) selectedCategoryId = ALL_CATEGORIES;
    renderCategoryPills();
    return;
  }

  const pill = e.target.closest(".category-pill");
  if (pill && pill.dataset.id) {
    selectedCategoryId = pill.dataset.id;
    renderCategoryPills();
  }
});

openAddSubmarineBtn.addEventListener("click", () => {
  if (selectedCategoryId === ALL_CATEGORIES) return;
  submarineDurationInput.value = "";
  const goldFarm = !!categoryById(selectedCategoryId)?.goldFarm;
  submarineLootLevelInput.checked = !goldFarm;
  submarineLootGoldInput.checked = goldFarm;
  submarineLootMaterialInput.checked = false;
  submarineBatchFourInput.checked = goldFarm;
  submarineDialog.showModal();
  submarineDurationInput.focus();
});

// Loot selection and the "add four" checkbox only persist while the dialog
// stays open across consecutive additions; once fully closed they reset.
function resetSubmarineDialogChoices() {
  clearCaptureResults();
  submarineLootLevelInput.checked = true;
  submarineLootGoldInput.checked = false;
  submarineLootMaterialInput.checked = false;
  submarineBatchFourInput.checked = false;
}

closeSubmarineDialogBtn.addEventListener("click", () => {
  submarineDialog.close();
  resetSubmarineDialogChoices();
});

submarineDialog.addEventListener("click", (e) => {
  if (e.target === submarineDialog) resetSubmarineDialogChoices();
});

submarineDialog.addEventListener("close", resetSubmarineDialogChoices);
submarineDialog.addEventListener("cancel", resetSubmarineDialogChoices);

submarineForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const code = submarineDurationInput.value.trim();
  const ms = parseDurationCode(code);

  if (ms === null || ms <= 0) {
    alert("請輸入正確格式：2碼（分）、4碼（時分）或 6碼（日時分）的數字");
    return;
  }

  const loot = submarineLootGoldInput.checked ? "farmgold" : submarineLootMaterialInput.checked ? "material" : "level";

  const addCount = submarineBatchFourInput.checked ? SUBMARINE_BATCH_SIZE : 1;
  const submarines = loadSubmarines();
  const departedAt = Date.now();
  for (let i = 0; i < addCount; i++) {
    submarines.push({
      id: crypto.randomUUID(),
      categoryId: selectedCategoryId,
      departedAt,
      returnAt: departedAt + ms,
      loot,
    });
  }
  saveSubmarines(submarines);

  submarineDurationInput.value = "";
  renderSubmarines();
  submarineDurationInput.focus();
  showSubmarineToast(addCount);
});

function handleSubmarineListClick(e) {
  const btn = e.target.closest('button[data-action="delete-submarine"]');
  if (btn) {
    if (!confirm("確定要刪除這艘潛水艇的倒數嗎？")) return;
    saveSubmarines(loadSubmarines().filter((s) => s.id !== btn.dataset.id));
    renderSubmarines();
    return;
  }

  const card = e.target.closest(".submarine-card[data-category-id]");
  if (card && selectedCategoryId !== card.dataset.categoryId) {
    selectedCategoryId = card.dataset.categoryId;
    renderCategoryPills();
  }
}

submarineListEl.addEventListener("click", handleSubmarineListClick);
pinnedListEl.addEventListener("click", handleSubmarineListClick);

renderCategoryPills();

/* ---------- Screen capture + OCR: read 剩餘時間 rows from the game window ---------- */
const TESSERACT_SRC = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
const TESSERACT_SRI = "sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F";
const TESSDATA_PATH = "https://cdn.jsdelivr.net/gh/naptha/tessdata@gh-pages/4.0.0_fast";
const CAPTURE_MAX_BOATS = 4;

const captureRecognizeBtn = document.getElementById("capture-recognize-btn");
const captureStopBtn = document.getElementById("capture-stop-btn");
const captureStatusEl = document.getElementById("capture-status");
const captureResultsEl = document.getElementById("capture-results");
const captureRowsEl = document.getElementById("capture-rows");
const captureAddBtn = document.getElementById("capture-add-btn");
const captureDiscardBtn = document.getElementById("capture-discard-btn");
const captureRawDetails = document.getElementById("capture-raw-details");
const captureRawEl = document.getElementById("capture-raw");

let captureStream = null;
// Keep the frames we OCR in plain CPU memory: no GPU canvas, no GPU read-back when the pixels are read.
const SOFTWARE_CANVAS = { willReadFrequently: true };
let captureFrameTime = 0; // when the frame that was read was grabbed
let ocrWorker = null;
let tesseractLoading = null;
const captureVideo = document.createElement("video");
captureVideo.muted = true;
captureVideo.playsInline = true;

function setCaptureStatus(text) {
  captureStatusEl.textContent = text || "";
  captureStatusEl.hidden = !text;
}

function updateCaptureButtons() {
  captureRecognizeBtn.textContent = captureStream ? "📷 重新截圖辨識（分享中）" : "📷 截圖辨識剩餘時間";
  captureStopBtn.hidden = !captureStream;
}

function stopCaptureStream() {
  if (captureStream) captureStream.getTracks().forEach((t) => t.stop());
  captureStream = null;
  captureVideo.pause();
  captureVideo.srcObject = null;
  captureVideo.removeAttribute("src");
  captureVideo.load(); // drop the decoder / last frame
  updateCaptureButtons();
}

// Shut the OCR engine down completely (worker thread + wasm memory).
// The language data stays in the browser cache, so the next run only needs a short reload.
function releaseOcrWorker() {
  const worker = ocrWorker;
  ocrWorker = null;
  if (worker) worker.terminate().catch(() => {});
}

async function ensureCaptureStream() {
  if (captureStream && captureStream.active) return true;
  if (!navigator.mediaDevices?.getDisplayMedia) {
    setCaptureStatus("這個瀏覽器不支援螢幕擷取，請改用電腦版 Chrome 或 Edge");
    return false;
  }
  try {
    // CaptureController (Chrome/Edge) lets us keep focus on this page instead of
    // jumping to the shared window (e.g. the game).
    const controller = typeof CaptureController === "function" ? new CaptureController() : null;
    // we only need one frame per click, so keep the capture very light on the game
    const opts = { video: { frameRate: { ideal: 2, max: 5 } }, audio: false };
    if (controller) opts.controller = controller;
    captureStream = await navigator.mediaDevices.getDisplayMedia(opts);
    try {
      // must run right after the picker resolves, before anything else awaits
      controller?.setFocusBehavior("focus-capturing-application");
    } catch (e) {
      /* not supported for this surface; ignore */
    }
  } catch (err) {
    captureStream = null;
    return false; // user dismissed the picker
  }
  window.focus();
  captureStream.getVideoTracks()[0].addEventListener("ended", stopCaptureStream);
  captureVideo.srcObject = captureStream;
  await captureVideo.play();
  if (!captureVideo.videoWidth) {
    await new Promise((resolve) => captureVideo.addEventListener("loadedmetadata", resolve, { once: true }));
  }
  updateCaptureButtons();
  return true;
}

function loadTesseract() {
  if (window.Tesseract) return Promise.resolve();
  if (tesseractLoading) return tesseractLoading;
  tesseractLoading = new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = TESSERACT_SRC;
    el.integrity = TESSERACT_SRI;
    el.crossOrigin = "anonymous";
    el.onload = () => resolve();
    el.onerror = () => {
      tesseractLoading = null;
      reject(new Error("tesseract script failed to load"));
    };
    document.head.appendChild(el);
  });
  return tesseractLoading;
}

async function getOcrWorker() {
  if (ocrWorker) return ocrWorker;
  await loadTesseract();
  ocrWorker = await Tesseract.createWorker("chi_tra", 1, {
    langPath: TESSDATA_PATH,
    logger: (m) => {
      if (m.status === "recognizing text") setCaptureStatus(`辨識中… ${Math.round((m.progress || 0) * 100)}%`);
    },
  });
  // 11 = sparse text: finds scattered text blobs, which suits a full game screen
  await ocrWorker.setParameters({ tessedit_pageseg_mode: "11" });
  return ocrWorker;
}

function grabFrameCanvas() {
  const w = captureVideo.videoWidth;
  const h = captureVideo.videoHeight;
  if (!w || !h) return null;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d", SOFTWARE_CANVAS).drawImage(captureVideo, 0, 0, w, h);
  captureFrameTime = Date.now();
  return canvas;
}

function invertedCopy(src) {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext("2d", SOFTWARE_CANVAS);
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 255 - d[i];
    d[i + 1] = 255 - d[i + 1];
    d[i + 2] = 255 - d[i + 2];
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Clean up typical OCR slips before parsing.
function normalizeOcrLine(line) {
  return line
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\s+/g, "")
    .replace(/[曰日夭]/g, "天") // game shows 天; also catch common misreads (and 日)
    .replace(/[时畤]/g, "時")
    .replace(/钟/g, "鐘")
    .replace(/余/g, "餘")
    .replace(/(?<=\d)[Oo○]|[Oo○](?=\d)/g, "0")
    .replace(/(?<=\d)[lI|]|[lI|](?=\d)/g, "1");
}

// Returns { minutes, units } for text such as "1天2小時30分鐘", or null.
function parseRemainingTime(text) {
  const day = text.match(/(\d+)天/);
  const hour = text.match(/(\d+)(?:小時|時|h)/i);
  const minute = text.match(/(\d+)(?:分鐘|分|m)/i);
  const units = [day, hour, minute].filter(Boolean).length;
  if (units === 0) return null;
  const minutes = (day ? Number(day[1]) * 1440 : 0) + (hour ? Number(hour[1]) * 60 : 0) + (minute ? Number(minute[1]) : 0);
  return { minutes, units, day: day ? Number(day[1]) : 0, hour: hour ? Number(hour[1]) : 0, minute: minute ? Number(minute[1]) : 0 };
}

// Pull the 剩餘時間 rows (top to bottom) out of the OCR text.
function extractRemainingRows(rawText) {
  const rows = [];
  let pendingLabel = false;
  for (const rawLine of rawText.split("\n")) {
    const line = normalizeOcrLine(rawLine);
    if (!line) continue;
    const hasLabel = /剩[餘余]|剩/.test(line);
    const parsed = parseRemainingTime(line);

    if (parsed && (hasLabel || parsed.units >= 2 || pendingLabel)) {
      rows.push({ ...parsed, src: rawLine.trim() });
      pendingLabel = false;
    } else if (hasLabel) {
      pendingLabel = true; // label and value may come as separate text blobs
    } else {
      pendingLabel = false;
    }
  }
  return rows;
}

function renderCaptureRows(rows) {
  captureRowsEl.innerHTML = "";
  rows.forEach((row, i) => {
    const div = document.createElement("div");
    div.className = "capture-row";
    div.title = `辨識原文：${row.src}`;
    div.innerHTML = `
      <span class="capture-row-name">第 ${i + 1} 艘</span>
      <input type="number" min="0" inputmode="numeric" data-unit="day" value="${row.day}"> 天
      <input type="number" min="0" inputmode="numeric" data-unit="hour" value="${row.hour}"> 小時
      <input type="number" min="0" inputmode="numeric" data-unit="minute" value="${row.minute}"> 分鐘`;
    captureRowsEl.appendChild(div);
  });
  captureAddBtn.textContent = `新增 ${rows.length} 艘`;
  captureResultsEl.hidden = rows.length === 0;
}

function clearCaptureResults() {
  captureRowsEl.innerHTML = "";
  captureResultsEl.hidden = true;
  captureRawDetails.hidden = true;
  setCaptureStatus("");
}

// OCR one frame (canvas) and show the rows. Always frees the OCR engine and the canvas afterwards.
const OCR_MAX_WIDTH = 1920; // bigger frames (4K) are scaled down: much less CPU/RAM, text is still large enough

function shrinkFrameIfHuge(frame) {
  if (frame.width <= OCR_MAX_WIDTH) return frame;
  const scale = OCR_MAX_WIDTH / frame.width;
  const small = document.createElement("canvas");
  small.width = OCR_MAX_WIDTH;
  small.height = Math.round(frame.height * scale);
  small.getContext("2d", SOFTWARE_CANVAS).drawImage(frame, 0, 0, small.width, small.height);
  frame.width = 0;
  frame.height = 0;
  return small;
}

async function recognizeFrame(frame) {
  captureRecognizeBtn.disabled = true;
  const startedAt = performance.now();
  frame = shrinkFrameIfHuge(frame);
  const sizeLabel = `${frame.width}×${frame.height}`;
  try {
    setCaptureStatus("載入辨識元件…（第一次使用需下載約 2MB，之後會快取）");
    const worker = await getOcrWorker();

    setCaptureStatus("辨識中…");
    let text = (await worker.recognize(frame)).data.text;
    let rows = extractRemainingRows(text);
    if (rows.length === 0) {
      // light text on a dark background sometimes reads better inverted
      text += "\n----- 反相 -----\n";
      const second = (await worker.recognize(invertedCopy(frame))).data.text;
      text += second;
      rows = extractRemainingRows(second);
    }

    const secs = ((performance.now() - startedAt) / 1000).toFixed(1);
    captureRawEl.textContent = `[辨識畫面 ${sizeLabel}，耗時 ${secs} 秒]\n` + text;
    captureRawDetails.hidden = false;

    if (rows.length === 0) {
      setCaptureStatus("找不到「剩餘時間」。請確認截圖裡有顯示潛水艇的剩餘時間彈窗，或展開下方原文看看辨識到什麼。");
      return;
    }
    const used = rows.slice(0, CAPTURE_MAX_BOATS);
    renderCaptureRows(used);
    setCaptureStatus(
      rows.length > CAPTURE_MAX_BOATS
        ? `辨識到 ${rows.length} 列，只取前 ${CAPTURE_MAX_BOATS} 列。請確認後再新增。`
        : `辨識到 ${used.length} 艘，請確認時間後按「新增」。`
    );
  } catch (err) {
    console.error(err);
    setCaptureStatus("辨識失敗：可能是辨識元件下載不到，請確認網路後再試一次。");
  } finally {
    // nothing stays alive between runs: free the OCR engine and the frame
    releaseOcrWorker();
    frame.width = 0;
    frame.height = 0;
    captureRecognizeBtn.disabled = false;
  }
}

async function recognizeFromScreen() {
  clearCaptureResults();
  captureRecognizeBtn.disabled = true;
  let frame = null;
  try {
    if (!(await ensureCaptureStream())) return;
    // short pause so the freshly shared window has painted a real frame
    await new Promise((resolve) => setTimeout(resolve, 250));
    frame = grabFrameCanvas();
    // one frame is all we need: stop sharing right away so nothing keeps recording the game
    stopCaptureStream();
  } catch (err) {
    console.error(err);
  } finally {
    stopCaptureStream();
    captureRecognizeBtn.disabled = false;
  }
  if (!frame) {
    setCaptureStatus("抓不到畫面，請重新分享螢幕後再試一次");
    return;
  }
  await recognizeFrame(frame);
}

// Paste path: no screen sharing at all. Take a screenshot with the OS (Win+Shift+S / PrtScn) and press Ctrl+V.
async function recognizeFromImageBlob(blob) {
  clearCaptureResults();
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch (err) {
    setCaptureStatus("貼上的內容讀不出圖片，請重新截圖再貼上");
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d", SOFTWARE_CANVAS).drawImage(bitmap, 0, 0);
  bitmap.close();
  captureFrameTime = Date.now();
  await recognizeFrame(canvas);
}

document.addEventListener("paste", (event) => {
  if (!submarineDialog.open || captureRecognizeBtn.disabled) return;
  const item = [...(event.clipboardData?.items || [])].find((it) => it.type.startsWith("image/"));
  if (!item) return;
  event.preventDefault();
  recognizeFromImageBlob(item.getAsFile());
});

captureRecognizeBtn.addEventListener("click", recognizeFromScreen);
captureStopBtn.addEventListener("click", () => {
  stopCaptureStream();
  setCaptureStatus("已停止分享螢幕");
});
captureDiscardBtn.addEventListener("click", clearCaptureResults);

captureAddBtn.addEventListener("click", () => {
  const loot = submarineLootGoldInput.checked ? "farmgold" : submarineLootMaterialInput.checked ? "material" : "level";
  const added = [];
  const now = Date.now();
  captureRowsEl.querySelectorAll(".capture-row").forEach((rowEl) => {
    const get = (unit) => Number(rowEl.querySelector(`[data-unit="${unit}"]`).value) || 0;
    const ms = (get("day") * 1440 + get("hour") * 60 + get("minute")) * 60000;
    if (ms <= 0) return;
    // time left is measured at the moment of the screenshot, not at the click
    const returnAt = captureFrameTime + ms;
    if (returnAt <= now) return;
    added.push({ id: crypto.randomUUID(), categoryId: selectedCategoryId, departedAt: now, returnAt, loot });
  });

  if (added.length === 0) {
    setCaptureStatus("沒有可新增的時間，請檢查數字");
    return;
  }

  saveSubmarines([...loadSubmarines(), ...added]);
  renderSubmarines();
  showSubmarineToast(added.length);
  clearCaptureResults();
  submarineDurationInput.focus();
});

/* ---------- ntfy push notifications ---------- */

const NTFY_TOPIC_KEY = "ffxiv-ntfy-topic";

const ntfyDialog = document.getElementById("ntfy-dialog");
const ntfyForm = document.getElementById("ntfy-form");
const ntfyTopicInput = document.getElementById("ntfy-topic");
const openNtfySettingsBtn = document.getElementById("open-ntfy-settings");
const closeNtfyDialogBtn = document.getElementById("close-ntfy-dialog");
const regenerateTopicBtn = document.getElementById("regenerate-topic");
const testNtfyBtn = document.getElementById("test-ntfy");

function randomTopic() {
  return "ffxiv-" + crypto.randomUUID().split("-")[0];
}

function sendNtfyNotification(title, message) {
  const topic = localStorage.getItem(NTFY_TOPIC_KEY);
  if (!topic) return;
  const url = `https://ntfy.sh/${encodeURIComponent(topic)}?title=${encodeURIComponent(title)}&tags=ship`;
  fetch(url, { method: "POST", body: message }).catch(() => {});
}

openNtfySettingsBtn.addEventListener("click", () => {
  let topic = localStorage.getItem(NTFY_TOPIC_KEY);
  if (!topic) {
    topic = randomTopic();
    localStorage.setItem(NTFY_TOPIC_KEY, topic);
  }
  ntfyTopicInput.value = topic;
  ntfyDialog.showModal();
});

closeNtfyDialogBtn.addEventListener("click", () => {
  ntfyDialog.close();
});

regenerateTopicBtn.addEventListener("click", () => {
  ntfyTopicInput.value = randomTopic();
});

testNtfyBtn.addEventListener("click", () => {
  const topic = ntfyTopicInput.value.trim();
  if (!topic) {
    alert("請先輸入頻道名稱");
    return;
  }
  const url = `https://ntfy.sh/${encodeURIComponent(topic)}?title=${encodeURIComponent("FFXIV 潛水艇提醒測試")}`;
  fetch(url, { method: "POST", body: "這是一則測試通知，設定成功！" })
    .then((res) => {
      if (res.ok) {
        alert("測試通知已送出，看看手機有沒有收到");
      } else {
        alert(`發送失敗（伺服器回應 ${res.status}），請確認頻道名稱只用英數字和連字號`);
      }
    })
    .catch((err) => {
      alert(`發送失敗：${err.message || "網路連線問題"}`);
    });
});

ntfyForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const topic = ntfyTopicInput.value.trim();
  if (topic) {
    localStorage.setItem(NTFY_TOPIC_KEY, topic);
  } else {
    localStorage.removeItem(NTFY_TOPIC_KEY);
  }
  ntfyDialog.close();
});

/* ---------- Debug log ---------- */

const logDialog = document.getElementById("log-dialog");
const logListEl = document.getElementById("log-list");
const openLogBtn = document.getElementById("open-log");
const closeLogDialogBtn = document.getElementById("close-log-dialog");
const closeLogDialogBtn2 = document.getElementById("close-log-dialog-2");
const clearLogBtn = document.getElementById("clear-log");

function formatLogTime(ts) {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${mm}/${dd} ${hh}:${mi}:${ss}`;
}

function renderLogs() {
  const logs = [...loadLogs()].reverse();
  if (logs.length === 0) {
    logListEl.innerHTML = '<p class="empty-state">還沒有紀錄</p>';
    return;
  }
  logListEl.innerHTML = logs
    .map(
      (entry) =>
        `<div class="log-entry"><span class="log-time">${formatLogTime(entry.time)}</span>${escapeHtml(entry.message)}</div>`
    )
    .join("");
}

openLogBtn.addEventListener("click", () => {
  renderLogs();
  logDialog.showModal();
});

closeLogDialogBtn.addEventListener("click", () => logDialog.close());
closeLogDialogBtn2.addEventListener("click", () => logDialog.close());

clearLogBtn.addEventListener("click", () => {
  if (!confirm("確定要清除所有 Log 紀錄嗎？")) return;
  localStorage.removeItem(LOG_KEY);
  renderLogs();
});

/* ---------- Data info dialog ---------- */

const dataInfoDialog = document.getElementById("data-info-dialog");
const openDataInfoBtn = document.getElementById("open-data-info");
const closeDataInfoDialogBtn = document.getElementById("close-data-info-dialog");
const closeDataInfoDialogBtn2 = document.getElementById("close-data-info-dialog-2");

openDataInfoBtn.addEventListener("click", () => dataInfoDialog.showModal());
closeDataInfoDialogBtn.addEventListener("click", () => dataInfoDialog.close());
closeDataInfoDialogBtn2.addEventListener("click", () => dataInfoDialog.close());

/* ---------- Click outside any dialog to close it ---------- */

document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
});

/* ---------- Treasure map cooldown timers ---------- */

const TREASURE_KEY = "ffxiv-treasure-timers";
const TREASURE_DURATION_MS = 18 * 60 * 60 * 1000;

setupAccordion("treasure-accordion-toggle", "treasure-accordion-body");

const treasureDialog = document.getElementById("treasure-dialog");
const treasureDialogTitle = document.getElementById("treasure-dialog-title");
const treasureForm = document.getElementById("treasure-form");
const treasureNameInput = document.getElementById("treasure-name");
const openAddTreasureBtn = document.getElementById("open-add-treasure");
const closeTreasureDialogBtn = document.getElementById("close-treasure-dialog");
const treasureListEl = document.getElementById("treasure-list");

let editingTreasureId = null;

function loadTreasures() {
  const raw = localStorage.getItem(TREASURE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveTreasures(items) {
  localStorage.setItem(TREASURE_KEY, JSON.stringify(items));
}

function renderTreasures() {
  const items = loadTreasures();
  treasureListEl.innerHTML = "";

  if (items.length === 0) {
    treasureListEl.innerHTML = '<li class="empty-state">還沒有角色資料，新增一筆看看吧</li>';
    return;
  }

  for (const item of items) {
    const li = document.createElement("li");
    li.className = "submarine-card";
    li.dataset.id = item.id;
    li.innerHTML = `
      <div class="submarine-card-header">
        <span class="submarine-name">${escapeHtml(item.name)}</span>
        <span class="submarine-status">倒數中</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:0%"></div></div>
      <div class="submarine-countdown" data-departed-at="${item.readyAt - TREASURE_DURATION_MS}" data-return-at="${item.readyAt}"></div>
      <div class="footer-btn-group">
        <button class="btn-icon" data-action="edit-treasure" data-id="${item.id}">編輯</button>
        <button class="btn-icon" data-action="reset-treasure" data-id="${item.id}">刷新</button>
        <button class="btn-icon danger" data-action="delete-treasure" data-id="${item.id}">刪除</button>
      </div>
    `;
    treasureListEl.appendChild(li);
  }

  tickTreasureCountdowns();
}

function tickTreasureCountdowns() {
  document.querySelectorAll("#treasure-list .submarine-card").forEach((card) => {
    const countdownEl = card.querySelector(".submarine-countdown");
    if (!countdownEl) return;

    const departedAt = Number(countdownEl.dataset.departedAt);
    const returnAt = Number(countdownEl.dataset.returnAt);
    const now = Date.now();
    const remaining = returnAt - now;
    const totalMs = returnAt - departedAt;
    const progressFill = card.querySelector(".progress-fill");
    const statusEl = card.querySelector(".submarine-status");

    if (remaining <= 0) {
      countdownEl.textContent = "可挖掘！";
      if (statusEl) statusEl.textContent = "可挖掘！";
      card.classList.add("is-arrived");
      if (progressFill) progressFill.style.width = "100%";
    } else {
      countdownEl.textContent = formatRemaining(remaining);
      if (statusEl) statusEl.textContent = "倒數中";
      card.classList.remove("is-arrived");
      if (progressFill) {
        const pct = totalMs > 0 ? Math.min(100, Math.max(0, ((now - departedAt) / totalMs) * 100)) : 0;
        progressFill.style.width = `${pct}%`;
      }
    }
  });
}

setInterval(tickTreasureCountdowns, 1000);

openAddTreasureBtn.addEventListener("click", () => {
  editingTreasureId = null;
  treasureDialogTitle.textContent = "新增角色";
  treasureForm.querySelector(".btn-primary").textContent = "新增";
  treasureForm.reset();
  treasureDialog.showModal();
});

closeTreasureDialogBtn.addEventListener("click", () => {
  treasureDialog.close();
});

treasureForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = treasureNameInput.value.trim();
  if (!name) return;

  const items = loadTreasures();

  if (editingTreasureId) {
    const item = items.find((i) => i.id === editingTreasureId);
    if (item) item.name = name;
  } else {
    items.push({
      id: crypto.randomUUID(),
      name,
      readyAt: Date.now() + TREASURE_DURATION_MS,
    });
  }
  saveTreasures(items);

  treasureDialog.close();
  treasureForm.reset();
  renderTreasures();
});

treasureListEl.addEventListener("click", (e) => {
  const editBtn = e.target.closest('button[data-action="edit-treasure"]');
  if (editBtn) {
    const item = loadTreasures().find((i) => i.id === editBtn.dataset.id);
    if (!item) return;
    editingTreasureId = item.id;
    treasureDialogTitle.textContent = "編輯角色";
    treasureForm.querySelector(".btn-primary").textContent = "儲存";
    treasureNameInput.value = item.name;
    treasureDialog.showModal();
    return;
  }

  const resetBtn = e.target.closest('button[data-action="reset-treasure"]');
  if (resetBtn) {
    const items = loadTreasures();
    const item = items.find((i) => i.id === resetBtn.dataset.id);
    if (item) {
      item.readyAt = Date.now() + TREASURE_DURATION_MS;
      saveTreasures(items);
      renderTreasures();
    }
    return;
  }

  const deleteBtn = e.target.closest('button[data-action="delete-treasure"]');
  if (deleteBtn) {
    if (!confirm("確定要刪除這個角色的藏寶圖倒數嗎？")) return;
    saveTreasures(loadTreasures().filter((i) => i.id !== deleteBtn.dataset.id));
    renderTreasures();
  }
});

renderTreasures();

/* ---------- Farming (種菜) elapsed-time timers ---------- */

const FARMING_KEY = "ffxiv-farming-timers";
const FARMING_CAP_MS = 48 * 60 * 60 * 1000;
const FARMING_GREEN_THRESHOLD_MS = 24 * 60 * 60 * 1000;
const FARMING_OLD_DURATION_MS = 24 * 60 * 60 * 1000; // used only to migrate old records

setupAccordion("farming-accordion-toggle", "farming-accordion-body");

const farmingDialog = document.getElementById("farming-dialog");
const farmingDialogTitle = document.getElementById("farming-dialog-title");
const farmingForm = document.getElementById("farming-form");
const farmingNameInput = document.getElementById("farming-name");
const openAddFarmingBtn = document.getElementById("open-add-farming");
const closeFarmingDialogBtn = document.getElementById("close-farming-dialog");
const farmingListEl = document.getElementById("farming-list");

let editingFarmingId = null;

function loadFarming() {
  const raw = localStorage.getItem(FARMING_KEY);
  const items = raw ? JSON.parse(raw) : [];

  // Migrate old "countdown to 24h" records to the new "count up, capped at
  // 48h" model, preserving how much time had already elapsed.
  let migrated = false;
  const upgraded = items.map((item) => {
    if (item.startedAt !== undefined) return item;
    migrated = true;
    return {
      id: item.id,
      name: item.name,
      startedAt: item.readyAt - FARMING_OLD_DURATION_MS,
    };
  });
  if (migrated) saveFarming(upgraded);

  return upgraded;
}

function saveFarming(items) {
  localStorage.setItem(FARMING_KEY, JSON.stringify(items));
}

function formatElapsed(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  let label = "已經過 ";
  if (days > 0) label += `${days}天`;
  if (days > 0 || hours > 0) label += `${hours}小時`;
  label += `${minutes}分${seconds}秒`;
  return label;
}

function renderFarming() {
  const items = loadFarming();
  farmingListEl.innerHTML = "";

  if (items.length === 0) {
    farmingListEl.innerHTML = '<li class="empty-state">還沒有角色資料，新增一筆看看吧</li>';
    return;
  }

  for (const item of items) {
    const li = document.createElement("li");
    li.className = "submarine-card";
    li.dataset.id = item.id;
    li.innerHTML = `
      <div class="submarine-card-header">
        <span class="submarine-name">${escapeHtml(item.name)}</span>
        <span class="submarine-status">累計中</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:0%"></div></div>
      <div class="submarine-countdown" data-started-at="${item.startedAt}"></div>
      <div class="footer-btn-group">
        <button class="btn-icon" data-action="edit-farming" data-id="${item.id}">編輯</button>
        <button class="btn-icon" data-action="reset-farming" data-id="${item.id}">刷新</button>
        <button class="btn-icon danger" data-action="delete-farming" data-id="${item.id}">刪除</button>
      </div>
    `;
    farmingListEl.appendChild(li);
  }

  tickFarmingCountdowns();
}

function tickFarmingCountdowns() {
  document.querySelectorAll("#farming-list .submarine-card").forEach((card) => {
    const countdownEl = card.querySelector(".submarine-countdown");
    if (!countdownEl) return;

    const startedAt = Number(countdownEl.dataset.startedAt);
    const now = Date.now();
    const elapsed = Math.min(now - startedAt, FARMING_CAP_MS);
    const progressFill = card.querySelector(".progress-fill");
    const statusEl = card.querySelector(".submarine-status");

    countdownEl.textContent = formatElapsed(elapsed);
    if (progressFill) progressFill.style.width = `${(elapsed / FARMING_CAP_MS) * 100}%`;

    if (statusEl) statusEl.textContent = elapsed >= FARMING_CAP_MS ? "已達上限" : "累計中";
    card.classList.toggle("is-arrived", elapsed >= FARMING_GREEN_THRESHOLD_MS);
  });
}

setInterval(tickFarmingCountdowns, 1000);

openAddFarmingBtn.addEventListener("click", () => {
  editingFarmingId = null;
  farmingDialogTitle.textContent = "新增角色";
  farmingForm.querySelector(".btn-primary").textContent = "新增";
  farmingForm.reset();
  farmingDialog.showModal();
});

closeFarmingDialogBtn.addEventListener("click", () => {
  farmingDialog.close();
});

farmingForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = farmingNameInput.value.trim();
  if (!name) return;

  const items = loadFarming();

  if (editingFarmingId) {
    const item = items.find((i) => i.id === editingFarmingId);
    if (item) item.name = name;
  } else {
    items.push({
      id: crypto.randomUUID(),
      name,
      startedAt: Date.now(),
    });
  }
  saveFarming(items);

  farmingDialog.close();
  farmingForm.reset();
  renderFarming();
});

farmingListEl.addEventListener("click", (e) => {
  const editBtn = e.target.closest('button[data-action="edit-farming"]');
  if (editBtn) {
    const item = loadFarming().find((i) => i.id === editBtn.dataset.id);
    if (!item) return;
    editingFarmingId = item.id;
    farmingDialogTitle.textContent = "編輯角色";
    farmingForm.querySelector(".btn-primary").textContent = "儲存";
    farmingNameInput.value = item.name;
    farmingDialog.showModal();
    return;
  }

  const resetBtn = e.target.closest('button[data-action="reset-farming"]');
  if (resetBtn) {
    const items = loadFarming();
    const item = items.find((i) => i.id === resetBtn.dataset.id);
    if (item) {
      item.startedAt = Date.now();
      saveFarming(items);
      renderFarming();
    }
    return;
  }

  const deleteBtn = e.target.closest('button[data-action="delete-farming"]');
  if (deleteBtn) {
    if (!confirm("確定要刪除這個角色的種菜計時嗎？")) return;
    saveFarming(loadFarming().filter((i) => i.id !== deleteBtn.dataset.id));
    renderFarming();
  }
});

renderFarming();

/* ---------- Leve allowances (理符次數) ---------- */

const LEVE_KEY = "ffxiv-leves";
const LEVE_CAP = 100;
const LEVE_GAIN = 3;
const LEVE_GREEN_ABOVE = 80;
const LEVE_TICK_HOURS = [8, 20];

setupAccordion("leve-accordion-toggle", "leve-accordion-body");

const leveDialog = document.getElementById("leve-dialog");
const leveDialogTitle = document.getElementById("leve-dialog-title");
const leveForm = document.getElementById("leve-form");
const leveNameInput = document.getElementById("leve-name");
const leveCountInput = document.getElementById("leve-count");
const openAddLeveBtn = document.getElementById("open-add-leve");
const closeLeveDialogBtn = document.getElementById("close-leve-dialog");
const leveListEl = document.getElementById("leve-list");

let editingLeveId = null;

function loadLeves() {
  const raw = localStorage.getItem(LEVE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveLeves(items) {
  localStorage.setItem(LEVE_KEY, JSON.stringify(items));
}

// Counts the 08:00 / 20:00 (local time) boundaries in (fromMs, toMs].
// Stops early at maxTicks so very stale data stays cheap to compute.
function leveTicksBetween(fromMs, toMs, maxTicks) {
  if (toMs <= fromMs || maxTicks <= 0) return 0;
  let count = 0;
  const day = new Date(fromMs);
  day.setHours(0, 0, 0, 0);
  while (day.getTime() <= toMs && count < maxTicks) {
    for (const hour of LEVE_TICK_HOURS) {
      const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour).getTime();
      if (t > fromMs && t <= toMs) count++;
    }
    day.setDate(day.getDate() + 1);
  }
  return count;
}

// The stored count is a snapshot taken at updatedAt; the live value is
// derived from it, so allowances earned while the page was closed are
// still credited the next time it opens.
function leveCurrentCount(item, nowMs) {
  if (item.count >= LEVE_CAP) return LEVE_CAP;
  const maxTicks = Math.ceil((LEVE_CAP - item.count) / LEVE_GAIN);
  const ticks = leveTicksBetween(item.updatedAt, nowMs, maxTicks);
  return Math.min(LEVE_CAP, item.count + LEVE_GAIN * ticks);
}

function leveNextTickMs(nowMs) {
  const day = new Date(nowMs);
  day.setHours(0, 0, 0, 0);
  for (let i = 0; i < 2; i++) {
    for (const hour of LEVE_TICK_HOURS) {
      const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour).getTime();
      if (t > nowMs) return t;
    }
    day.setDate(day.getDate() + 1);
  }
  return null;
}

function formatLeveNext(nextMs, nowMs) {
  const next = new Date(nextMs);
  const today = new Date(nowMs);
  const sameDay = next.toDateString() === today.toDateString();
  const hh = String(next.getHours()).padStart(2, "0");
  const mm = String(next.getMinutes()).padStart(2, "0");
  const totalMinutes = Math.max(0, Math.ceil((nextMs - nowMs) / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const remain = hours > 0 ? `${hours}小時${minutes}分` : `${minutes}分`;
  return `下次 +${LEVE_GAIN}：${sameDay ? "今天" : "明天"} ${hh}:${mm}（還有 ${remain}）`;
}

function renderLeves() {
  const items = loadLeves();
  leveListEl.innerHTML = "";

  if (items.length === 0) {
    leveListEl.innerHTML = '<li class="empty-state">還沒有角色資料，新增一筆看看吧</li>';
    return;
  }

  for (const item of items) {
    const li = document.createElement("li");
    li.className = "submarine-card";
    li.dataset.id = item.id;
    li.dataset.count = item.count;
    li.dataset.updatedAt = item.updatedAt;
    li.innerHTML = `
      <div class="submarine-card-header">
        <span class="submarine-name">${escapeHtml(item.name)}</span>
        <span class="submarine-status">累計中</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:0%"></div></div>
      <div class="submarine-countdown"></div>
      <div class="leve-next"></div>
      <div class="footer-btn-group">
        <button class="btn-icon" data-action="edit-leve" data-id="${item.id}">編輯</button>
        <button class="btn-icon" data-action="reset-leve" data-id="${item.id}">刷新</button>
        <button class="btn-icon danger" data-action="delete-leve" data-id="${item.id}">刪除</button>
      </div>
    `;
    leveListEl.appendChild(li);
  }

  tickLeves();
}

function tickLeves() {
  const now = Date.now();
  document.querySelectorAll("#leve-list .submarine-card").forEach((card) => {
    const item = { count: Number(card.dataset.count), updatedAt: Number(card.dataset.updatedAt) };
    const current = leveCurrentCount(item, now);
    const full = current >= LEVE_CAP;

    card.querySelector(".submarine-countdown").textContent = `理符 ${current} / ${LEVE_CAP}`;
    card.querySelector(".progress-fill").style.width = `${(current / LEVE_CAP) * 100}%`;
    card.querySelector(".submarine-status").textContent = full ? "已達上限" : "累計中";
    card.querySelector(".leve-next").textContent = full
      ? "已達上限，不會再增加"
      : formatLeveNext(leveNextTickMs(now), now);
    card.classList.toggle("is-arrived", current > LEVE_GREEN_ABOVE);
  });
}

setInterval(tickLeves, 1000);

openAddLeveBtn.addEventListener("click", () => {
  editingLeveId = null;
  leveDialogTitle.textContent = "新增角色";
  leveForm.querySelector(".btn-primary").textContent = "新增";
  leveForm.reset();
  leveDialog.showModal();
  leveNameInput.focus();
});

closeLeveDialogBtn.addEventListener("click", () => {
  leveDialog.close();
});

leveForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = leveNameInput.value.trim();
  if (!name) return;

  const raw = leveCountInput.value === "" ? 0 : Math.floor(Number(leveCountInput.value));
  const count = Math.min(LEVE_CAP, Math.max(0, Number.isFinite(raw) ? raw : 0));

  const items = loadLeves();

  if (editingLeveId) {
    const item = items.find((i) => i.id === editingLeveId);
    if (item) {
      item.name = name;
      item.count = count;
      item.updatedAt = Date.now();
    }
  } else {
    items.push({ id: crypto.randomUUID(), name, count, updatedAt: Date.now() });
  }
  saveLeves(items);

  leveDialog.close();
  leveForm.reset();
  renderLeves();
});

leveListEl.addEventListener("click", (e) => {
  const editBtn = e.target.closest('button[data-action="edit-leve"]');
  if (editBtn) {
    const item = loadLeves().find((i) => i.id === editBtn.dataset.id);
    if (!item) return;
    editingLeveId = item.id;
    leveDialogTitle.textContent = "編輯角色";
    leveForm.querySelector(".btn-primary").textContent = "儲存";
    leveNameInput.value = item.name;
    leveCountInput.value = leveCurrentCount(item, Date.now());
    leveDialog.showModal();
    leveNameInput.focus();
    return;
  }

  const resetBtn = e.target.closest('button[data-action="reset-leve"]');
  if (resetBtn) {
    const items = loadLeves();
    const item = items.find((i) => i.id === resetBtn.dataset.id);
    if (item) {
      item.count = 0;
      item.updatedAt = Date.now();
      saveLeves(items);
      renderLeves();
    }
    return;
  }

  const deleteBtn = e.target.closest('button[data-action="delete-leve"]');
  if (deleteBtn) {
    if (!confirm("確定要刪除這個角色的理符次數嗎？")) return;
    saveLeves(loadLeves().filter((i) => i.id !== deleteBtn.dataset.id));
    renderLeves();
  }
});

renderLeves();

/* ---------- Guilds (公會資訊) ---------- */

const GUILD_KEY = "ffxiv-guilds";

setupAccordion("guild-accordion-toggle", "guild-accordion-body");

const guildDialog = document.getElementById("guild-dialog");
const guildDialogTitle = document.getElementById("guild-dialog-title");
const guildForm = document.getElementById("guild-form");
const guildLeaderInput = document.getElementById("guild-leader");
const guildMembersInput = document.getElementById("guild-members");
const guildLevelInput = document.getElementById("guild-level");
const guildFoundedInput = document.getElementById("guild-founded");
const guildJoinedInput = document.getElementById("guild-joined");
const guildJoinedField = document.getElementById("guild-joined-field");
const guildJoinedSameCheckbox = document.getElementById("guild-joined-same-as-founded");
const guildLandMarkedInput = document.getElementById("guild-land-marked");
const openAddGuildBtn = document.getElementById("open-add-guild");
const closeGuildDialogBtn = document.getElementById("close-guild-dialog");
const guildListEl = document.getElementById("guild-list");

let editingGuildId = null;

function loadGuilds() {
  const raw = localStorage.getItem(GUILD_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveGuilds(items) {
  localStorage.setItem(GUILD_KEY, JSON.stringify(items));
}

function guildTransferDate(joined) {
  if (!joined) return null;
  const transferDate = new Date(joined + "T00:00:00");
  transferDate.setDate(transferDate.getDate() + 30);
  return transferDate;
}

function guildTransferHtml(joined) {
  const transferDate = guildTransferDate(joined);
  if (!transferDate) return "";

  const y = transferDate.getFullYear();
  const m = String(transferDate.getMonth() + 1).padStart(2, "0");
  const d = String(transferDate.getDate()).padStart(2, "0");
  const transferDateStr = `${y}-${m}-${d}`;
  const daysLeft = daysUntil(transferDateStr);
  const transferDateLabel = formatDate(transferDateStr);

  return daysLeft <= 0
    ? `<div class="guild-transfer is-ready">於${transferDateLabel}可轉移，已可轉移</div>`
    : `<div class="guild-transfer">於${transferDateLabel}可轉移，還有${daysLeft}天</div>`;
}

function renderGuilds() {
  const items = loadGuilds();
  guildListEl.innerHTML = "";

  if (items.length === 0) {
    guildListEl.innerHTML = '<li class="empty-state">還沒有公會資料，新增一筆看看吧</li>';
    return;
  }

  const sorted = [...items].sort((a, b) => {
    const dateA = guildTransferDate(a.joined);
    const dateB = guildTransferDate(b.joined);
    if (!dateA && !dateB) return 0;
    if (!dateA) return 1;
    if (!dateB) return -1;
    return dateA - dateB;
  });

  for (const item of sorted) {
    const li = document.createElement("li");
    li.className = "account-card";
    li.innerHTML = `
      <div class="account-card-header">
        <span class="account-name" title="${escapeHtml(item.leader)}">${escapeHtml(item.leader)}</span>
        <span class="category-badge">Lv.${item.level ?? 0}</span>
      </div>
      <div class="account-dates">
        <div class="date-line">
          <span>創建日期：${item.founded ? formatDate(item.founded) : "未填寫"}</span>
        </div>
        <div class="date-line">
          <span>小號加入時間：${item.joined ? formatDate(item.joined) : "未填寫"}</span>
        </div>
      </div>
      ${guildTransferHtml(item.joined)}
      ${item.landMarked ? '<span class="loot-badge" style="align-self:flex-start">已標土地</span>' : ""}
      <div class="guild-members">${item.members ? escapeHtml(item.members) : "尚未填寫成員名單"}</div>
      <div class="account-actions">
        <button class="btn-icon" data-action="edit-guild" data-id="${item.id}">編輯</button>
        <button class="btn-icon danger" data-action="delete-guild" data-id="${item.id}">刪除</button>
      </div>
    `;
    guildListEl.appendChild(li);
  }
}

function resetGuildForm() {
  guildForm.reset();
  guildJoinedField.classList.remove("is-hidden");
  editingGuildId = null;
  guildDialogTitle.textContent = "新增公會";
  guildForm.querySelector(".btn-primary").textContent = "新增公會";
}

openAddGuildBtn.addEventListener("click", () => {
  resetGuildForm();
  guildDialog.showModal();
});

closeGuildDialogBtn.addEventListener("click", () => {
  guildDialog.close();
});

guildJoinedSameCheckbox.addEventListener("change", () => {
  if (guildJoinedSameCheckbox.checked) {
    guildJoinedInput.value = guildFoundedInput.value;
    guildJoinedField.classList.add("is-hidden");
  } else {
    guildJoinedField.classList.remove("is-hidden");
  }
});

guildFoundedInput.addEventListener("change", () => {
  if (guildJoinedSameCheckbox.checked) {
    guildJoinedInput.value = guildFoundedInput.value;
  }
});

guildForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const leader = guildLeaderInput.value.trim();
  const members = guildMembersInput.value.trim();
  const level = guildLevelInput.value === "" ? null : Math.max(0, Math.floor(Number(guildLevelInput.value)));
  const founded = guildFoundedInput.value;
  const joined = guildJoinedSameCheckbox.checked ? founded : guildJoinedInput.value;
  const landMarked = guildLandMarkedInput.checked;

  if (!leader) return;

  const guilds = loadGuilds();

  if (editingGuildId) {
    const idx = guilds.findIndex((g) => g.id === editingGuildId);
    if (idx !== -1) {
      guilds[idx] = { ...guilds[idx], leader, members, level, founded, joined, landMarked };
    }
  } else {
    guilds.push({ id: crypto.randomUUID(), leader, members, level, founded, joined, landMarked });
  }

  saveGuilds(guilds);
  guildDialog.close();
  resetGuildForm();
  renderGuilds();
});

guildListEl.addEventListener("click", (e) => {
  const editBtn = e.target.closest('button[data-action="edit-guild"]');
  if (editBtn) {
    const item = loadGuilds().find((g) => g.id === editBtn.dataset.id);
    if (!item) return;
    editingGuildId = item.id;
    guildDialogTitle.textContent = "編輯公會";
    guildForm.querySelector(".btn-primary").textContent = "儲存";
    guildLeaderInput.value = item.leader;
    guildMembersInput.value = item.members || "";
    guildLevelInput.value = item.level ?? "";
    guildFoundedInput.value = item.founded || "";
    const isJoinedSame = Boolean(item.founded) && item.joined === item.founded;
    guildJoinedSameCheckbox.checked = isJoinedSame;
    guildJoinedInput.value = item.joined || "";
    guildJoinedField.classList.toggle("is-hidden", isJoinedSame);
    guildLandMarkedInput.checked = Boolean(item.landMarked);
    guildDialog.showModal();
    return;
  }

  const deleteBtn = e.target.closest('button[data-action="delete-guild"]');
  if (deleteBtn) {
    if (!confirm("確定要刪除這個公會資料嗎？")) return;
    saveGuilds(loadGuilds().filter((g) => g.id !== deleteBtn.dataset.id));
    renderGuilds();
  }
});

renderGuilds();

/* ---------- Lottery calendar (抽選期/公告期) ---------- */

// Anchor: the start of a known 抽選期 (5-day lottery window), derived from
// the confirmed 公告期 of 2026/09/29 - 2026/10/02 (so the preceding 抽選期
// is 2026/09/24 - 2026/09/28).
const LOTTERY_CYCLE_ANCHOR = new Date(2026, 8, 24);
const LOTTERY_PHASE_DAYS = 5;
const ANNOUNCE_PHASE_DAYS = 4;
const LOTTERY_CYCLE_DAYS = LOTTERY_PHASE_DAYS + ANNOUNCE_PHASE_DAYS;

function lotteryPhaseFor(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((d - LOTTERY_CYCLE_ANCHOR) / (1000 * 60 * 60 * 24));
  const m = ((diffDays % LOTTERY_CYCLE_DAYS) + LOTTERY_CYCLE_DAYS) % LOTTERY_CYCLE_DAYS;
  return m < LOTTERY_PHASE_DAYS ? "lottery" : "announce";
}

const lotteryCalendarDialog = document.getElementById("lottery-calendar-dialog");
const closeLotteryCalendarBtn = document.getElementById("close-lottery-calendar-dialog");
const openLotteryCalendarBtn = document.getElementById("open-lottery-calendar");
const lotteryCalendarGrid = document.getElementById("lottery-calendar-grid");
const lotteryCalendarLabel = document.getElementById("lottery-calendar-label");
const lotteryCalendarPrevBtn = document.getElementById("lottery-calendar-prev");
const lotteryCalendarNextBtn = document.getElementById("lottery-calendar-next");

let lotteryCalendarViewDate = new Date();

function renderLotteryCalendar() {
  const year = lotteryCalendarViewDate.getFullYear();
  const month = lotteryCalendarViewDate.getMonth();
  lotteryCalendarLabel.textContent = `${year}年${month + 1}月`;

  const startWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  let html = "";
  for (let i = 0; i < startWeekday; i++) {
    html += '<div class="calendar-day is-other-month"></div>';
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const cellDate = new Date(year, month, day);
    const phase = lotteryPhaseFor(cellDate);
    const phaseClass = phase === "lottery" ? "is-lottery" : "is-announce";
    const phaseLabel = phase === "lottery" ? "抽" : "公";
    const isToday =
      cellDate.getFullYear() === today.getFullYear() &&
      cellDate.getMonth() === today.getMonth() &&
      cellDate.getDate() === today.getDate();
    html += `<div class="calendar-day ${phaseClass}${isToday ? " is-today" : ""}">
      <span class="calendar-day-num">${day}</span>
      <span class="calendar-day-phase">${phaseLabel}</span>
    </div>`;
  }
  const trailing = (7 - ((startWeekday + daysInMonth) % 7)) % 7;
  for (let i = 0; i < trailing; i++) {
    html += '<div class="calendar-day is-other-month"></div>';
  }

  lotteryCalendarGrid.innerHTML = html;
}

openLotteryCalendarBtn.addEventListener("click", () => {
  lotteryCalendarViewDate = new Date();
  lotteryCalendarViewDate.setDate(1);
  renderLotteryCalendar();
  lotteryCalendarDialog.showModal();
});

closeLotteryCalendarBtn.addEventListener("click", () => {
  lotteryCalendarDialog.close();
});

lotteryCalendarPrevBtn.addEventListener("click", () => {
  lotteryCalendarViewDate.setMonth(lotteryCalendarViewDate.getMonth() - 1);
  renderLotteryCalendar();
});

lotteryCalendarNextBtn.addEventListener("click", () => {
  lotteryCalendarViewDate.setMonth(lotteryCalendarViewDate.getMonth() + 1);
  renderLotteryCalendar();
});

addLog("網頁載入");
