// ==========================================================================
// Rafeeq | رفيق - Main UI & Workflow Controller (v4.0)
// ==========================================================================
window.RafeeqUI = {
  shopSubTab: "store",       // "store" | "pharmacy"
  shopCategoryFilter: "all", // "all" | "dry_food" | "accessories" | "medicine"
  donationTargetNeedId: null,
  activeChatKey: null,
  activeChatTitle: "",
  activeChatType: "support"  // "support" | "adoption" | "partner"
};

window.showToast = function(msg, type = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const el = document.createElement("div");
  el.className = "toast " + type;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4200);
};

window.openModal = function(title, bodyHtml) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = bodyHtml;
  document.getElementById("globalModal").classList.add("open");
};

window.closeModal = function() {
  document.getElementById("globalModal").classList.remove("open");
};

// Capture GPS helper
window.captureGpsToInput = function(inputId) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      pos => {
        inp.value = pos.coords.latitude.toFixed(5) + "," + pos.coords.longitude.toFixed(5);
        window.showToast(window.getLang() === "en" ? "GPS Coordinates captured!" : "تم التقاط إحداثيات الـ GPS بنجاح!");
      },
      () => {
        inp.value = "30.0444,31.2357";
        window.showToast(window.getLang() === "en" ? "Default Cairo GPS set (location permission blocked)" : "تم إدراج إحداثيات تجريبية (يرجى السماح بالـ GPS)");
      }
    );
  } else {
    inp.value = "30.0444,31.2357";
  }
};

// Main Render Function
window.renderApp = function() {
  window.applyTranslations();
  const lang = window.getLang();
  const state = window.RafeeqCore.state;
  const user = window.RafeeqCore.getCurrentUser();
  const view = window.RafeeqCore.getCurrentView();

  // Header updates
  document.getElementById("headerGovLabel").textContent = window.govName(user.governorate);
  const validCb = window.RafeeqFinance.getValidCashback(user);
  const totalWallet = (user.availableBalance + validCb).toFixed(2);
  document.getElementById("headerWalletLabel").textContent = `${totalWallet} ${window.t("egp")}`;

  // Back Bar visibility
  const backBar = document.getElementById("backNavBar");
  if (window.RafeeqCore.navStack.length > 1) {
    backBar.classList.add("visible");
    document.getElementById("currentPathLabel").textContent = lang === "en" ? (view.labelEn || "") : (view.labelAr || "");
  } else {
    backBar.classList.remove("visible");
  }

  // Demo Role Switcher Bar
  const roleBar = document.getElementById("demoRolePills");
  roleBar.innerHTML = state.users.map(u => {
    const active = u.id === user.id ? "active" : "";
    const roleTag = window.t("role" + u.role.charAt(0).toUpperCase() + u.role.slice(1));
    return `<button class="role-chip ${active}" onclick="RafeeqCore.switchDemoUser('${u.id}')">${u.name.split(" ")[0]} (${roleTag})</button>`;
  }).join("") + ` <button class="role-chip" style="background:var(--primary-light);color:var(--primary-dark);border-color:var(--primary);" onclick="openRegisterModal()">+ ${lang === "en" ? "New Account" : "حساب جديد"}</button>`;

  // Highlight Bottom Nav
  document.querySelectorAll(".nav-item").forEach(el => {
    el.classList.toggle("active", el.getAttribute("data-tab") === view.tab);
  });

  // Render Main Content
  const main = document.getElementById("mainContent");
  if (view.tab === "admin") {
    main.innerHTML = renderAdminView(view);
  } else if (view.tab === "chat") {
    main.innerHTML = renderChatView();
  } else if (view.tab === "adoption") {
    main.innerHTML = renderAdoptionTab();
  } else if (view.tab === "shop") {
    main.innerHTML = renderShopTab();
  } else if (view.tab === "clinics") {
    main.innerHTML = renderClinicsTab();
  } else if (view.tab === "shelters") {
    main.innerHTML = renderSheltersTab();
  } else if (view.tab === "account") {
    main.innerHTML = renderAccountTab();
  }
};

// ==========================================================================
// TAB 1: ADOPTION
// ==========================================================================
function renderAdoptionTab() {
  const lang = window.getLang();
  const user = window.RafeeqCore.getCurrentUser();
  const sorted = window.RafeeqCore.sortByGovernorate(window.RafeeqCore.state.adoptions, "governorate");

  let html = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
      <div>
        <h2 style="font-size:1.15rem;">🐾 ${window.t("navAdoption")}</h2>
        <span style="font-size:0.78rem;color:var(--muted);">${lang === "en" ? "Prioritized by your governorate:" : "مرتبة بالأولوية حسب محافظتك:"} <strong>${window.govName(user.governorate)}</strong></span>
      </div>
      <button class="btn btn-primary btn-sm" onclick="handlePostAdoptionClick()">${window.t("addAdoptionBtn")}</button>
    </div>
    <div class="grid-cards">
  `;

  sorted.forEach(item => {
    const isSameGov = item.governorate === user.governorate;
    html += `
      <div class="card">
        <div>
          <img src="${item.photo}" alt="${item.petName}" class="card-img" />
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
            <span class="badge ${isSameGov ? "badge-green" : "badge-gray"}">
              📍 ${window.govName(item.governorate)} ${isSameGov ? "• " + window.t("sameGovBadge") : ""}
            </span>
            <span class="badge badge-blue">${item.age}</span>
          </div>
          <h3 style="font-size:1rem;margin-bottom:4px;">${item.petName}</h3>
          <p style="font-size:0.8rem;color:var(--muted);margin-bottom:4px;">${item.species}</p>
          <p style="font-size:0.82rem;margin-bottom:10px;">${item.health}</p>
          <p style="font-size:0.76rem;color:var(--muted);margin-bottom:10px;">👤 ${item.ownerName}</p>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button class="btn btn-outline btn-sm" onclick="openChatRoom('adoption_${item.id}', '${item.petName}', 'adoption')">
            💬 ${window.t("chatBtn")}
          </button>
          <button class="btn btn-primary btn-sm" onclick="handleRequestAdoption('${item.id}')">
            📜 ${window.t("requestAdoptBtn")}
          </button>
        </div>
      </div>
    `;
  });

  html += `</div>`;
  return html;
}

window.handlePostAdoptionClick = function() {
  const check = window.RafeeqCore.canPerform("post_adoption");
  if (!check.ok) {
    window.showToast(check.reason, "error");
    openVerificationModal();
    return;
  }
  const lang = window.getLang();
  openModal(window.t("addAdoptionBtn"), `
    <div class="form-group"><label>${lang === "en" ? "Pet Name" : "اسم الحيوان"}</label><input id="newAdpName" class="form-control" placeholder="مثال: كوكي" /></div>
    <div class="form-group"><label>${lang === "en" ? "Species & Breed" : "النوع والفصيلة"}</label><input id="newAdpSpecies" class="form-control" placeholder="مثال: قط رومي مطعّم" /></div>
    <div class="form-group"><label>${lang === "en" ? "Age" : "العمر"}</label><input id="newAdpAge" class="form-control" placeholder="مثال: 6 شهور" /></div>
    <div class="form-group"><label>${lang === "en" ? "Health & Vaccinations" : "الحالة الصحية والتطعيمات"}</label><textarea id="newAdpHealth" class="form-control" rows="2"></textarea></div>
    <button class="btn btn-primary btn-block" onclick="submitNewAdoption()">${lang === "en" ? "Publish Listing" : "نشر الإعلان"}</button>
  `);
};

window.submitNewAdoption = function() {
  const user = window.RafeeqCore.getCurrentUser();
  const name = document.getElementById("newAdpName").value.trim();
  const species = document.getElementById("newAdpSpecies").value.trim();
  const age = document.getElementById("newAdpAge").value.trim();
  const health = document.getElementById("newAdpHealth").value.trim();
  if (!name || !species) return window.showToast("أكمل البيانات المطلوبة", "error");

  window.RafeeqCore.state.adoptions.unshift({
    id: "ADP-" + Math.floor(100 + Math.random() * 900),
    ownerId: user.id,
    ownerName: user.name,
    governorate: user.governorate,
    petName: name,
    species: species,
    age: age || "4 شهور",
    health: health || "بصحة جيدة ومطعم",
    photo: "https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=600&q=80",
    status: "available"
  });
  window.RafeeqCore.save();
  window.closeModal();
  window.showToast(window.getLang() === "en" ? "Adoption listing published!" : "تم نشر إعلان التبني بنجاح!");
  window.renderApp();
};

window.handleRequestAdoption = function(adpId) {
  const check = window.RafeeqCore.canPerform("request_adoption");
  if (!check.ok) {
    window.showToast(check.reason, "error");
    openVerificationModal();
    return;
  }
  const user = window.RafeeqCore.getCurrentUser();
  const adp = window.RafeeqCore.state.adoptions.find(a => a.id === adpId);
  if (!adp) return;

  const newContract = {
    id: "CNT-2026-" + Math.floor(10 + Math.random() * 89),
    petId: "PET-" + Math.floor(100 + Math.random() * 899),
    petName: adp.petName,
    petSpecies: adp.species,
    giverId: adp.ownerId,
    giverName: adp.ownerName,
    giverNationalId: "28801010102233",
    giverPhone: "01000000099",
    giverAddress: window.govName(adp.governorate),
    adopterId: user.id,
    adopterName: user.name,
    adopterNationalId: "29805050105566",
    adopterPhone: user.phone,
    adopterAddress: user.address || window.govName(user.governorate),
    status: "pending_upload",
    signedContractDoc: "",
    handoverPhoto: "",
    approvedAt: null,
    nextCheckInDue: Date.now() + 15 * 86400000,
    checkIns: []
  };
  window.RafeeqCore.state.contracts.unshift(newContract);
  window.RafeeqCore.save();
  window.showToast(window.getLang() === "en" ? "Legal contract generated! Print, sign & upload." : "تم توليد العقد القانوني! اطبعه ووقّعه وارفع صورته.");
  window.RafeeqCore.navigateTo({ tab: "account", subView: "contracts", labelAr: "عقودي (15 يوم)", labelEn: "My Contracts" });
};

// ==========================================================================
// TAB 2: STORES & VETERINARY PHARMACIES (Auto Delivery Zone + Cashback)
// ==========================================================================
function renderShopTab() {
  const lang = window.getLang();
  const user = window.RafeeqCore.getCurrentUser();
  const state = window.RafeeqCore.state;
  const sub = window.RafeeqUI.shopSubTab;
  const catFilter = window.RafeeqUI.shopCategoryFilter;
  const targetNeed = window.RafeeqUI.donationTargetNeedId
    ? state.shelterNeeds.find(n => n.id === window.RafeeqUI.donationTargetNeedId)
    : null;

  let products = state.products.filter(p => p.sellerRole === sub);
  if (catFilter !== "all") {
    products = products.filter(p => p.category === catFilter);
  }

  // If donating to a shelter, check delivery to SHELTER'S governorate; otherwise check USER'S governorate!
  const targetGov = targetNeed ? targetNeed.governorate : user.governorate;

  let html = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
      <div class="sub-tabs" style="margin-bottom:0;">
        <button class="sub-tab ${sub === "store" ? "active" : ""}" onclick="setShopSubTab('store')">🛍️ ${window.t("storesSubTab")}</button>
        <button class="sub-tab ${sub === "pharmacy" ? "active" : ""}" onclick="setShopSubTab('pharmacy')">💊 ${window.t("pharmaciesSubTab")}</button>
      </div>
      ${(user.role === "store" || user.role === "pharmacy") ? `<button class="btn btn-primary btn-sm" onclick="openAddProductModal()">${window.t("addProductBtn")}</button>` : ""}
    </div>
  `;

  if (targetNeed) {
    html += `
      <div style="background:var(--gold-light);border:1.5px solid var(--gold);padding:12px;border-radius:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div>
          <strong>🎁 ${lang === "en" ? "In-Kind Donation Mode for Shelter:" : "وضع التبرع العيني لصالح شيلتر:"} ${targetNeed.shelterName}</strong>
          <div style="font-size:0.8rem;">📍 ${lang === "en" ? "Locked Delivery Address:" : "عنوان التوصيل المُثبّت إجبارياً:"} ${targetNeed.address} (${window.govName(targetNeed.governorate)})</div>
        </div>
        <button class="btn btn-outline btn-sm" onclick="cancelDonationMode()">✕ ${lang === "en" ? "Exit Donation Mode" : "إلغاء وضع التبرع"}</button>
      </div>
    `;
  }

  html += `<div class="grid-cards">`;

  products.forEach(p => {
    const deliverable = window.RafeeqCore.canDeliverTo(p, targetGov);
    const title = lang === "en" ? p.titleEn : p.titleAr;
    const govNames = p.deliveryGovs.includes("ALL")
      ? (lang === "en" ? "All Governorates" : "جميع المحافظات")
      : p.deliveryGovs.map(g => window.govName(g)).join("، ");

    html += `
      <div class="card" style="${!deliverable ? "opacity:0.75;border-color:var(--danger-light);" : ""}">
        <div>
          <img src="${p.photo}" alt="${title}" class="card-img" />
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:4px;flex-wrap:wrap;">
            <span class="badge ${deliverable ? "badge-green" : "badge-red"}">
              ${deliverable ? "✅ " + window.t("inZoneBadge") : "🚫 " + window.t("outOfZoneBadge")}
            </span>
            ${p.requiresPrescription ? `<span class="badge badge-gold">📋 ${lang === "en" ? "Rx Required" : "يتطلب روشتة"}</span>` : ""}
          </div>
          <h3 style="font-size:0.98rem;margin-bottom:4px;">${title}</h3>
          <p style="font-size:0.78rem;color:var(--muted);margin-bottom:4px;">🏪 ${p.sellerName}</p>
          <p style="font-size:0.76rem;color:var(--muted);margin-bottom:8px;">🚚 ${lang === "en" ? "Delivers to:" : "نطاق التوصيل:"} ${govNames}</p>
          <div style="font-size:1.15rem;font-weight:900;color:var(--primary-dark);margin-bottom:10px;">
            ${p.price} ${window.t("egp")}
            <span style="font-size:0.72rem;font-weight:700;color:var(--gold);display:block;">
              +${(p.price * state.settings.cashbackPercent / 100).toFixed(2)} ${window.t("egp")} ${lang === "en" ? "Cashback (30d)" : "كاش باك فوري (30 يوم)"}
            </span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px;">
          <button class="btn btn-outline btn-sm" onclick="openChatRoom('partner_${p.sellerId}', '${p.sellerName}', 'partner')">
            💬 ${p.sellerRole === "pharmacy" ? (lang === "en" ? "Send Rx" : "إرسال روشتة") : window.t("chatBtn")}
          </button>
          ${targetNeed ? `
            <button class="btn btn-gold btn-sm" ${!deliverable ? "disabled" : ""} onclick="executeShelterDonation('${targetNeed.id}', '${p.id}')">
              🎁 ${window.t("donateNowBtn")}
            </button>
          ` : `
            <button class="btn btn-primary btn-sm" ${!deliverable ? "disabled" : ""} onclick="buyProductOnline('${p.id}')">
              🛒 ${window.t("buyNowBtn")}
            </button>
          `}
        </div>
      </div>
    `;
  });

  html += `</div>`;
  return html;
}

window.setShopSubTab = function(sub) {
  window.RafeeqUI.shopSubTab = sub;
  window.RafeeqUI.shopCategoryFilter = "all";
  window.renderApp();
};

window.cancelDonationMode = function() {
  window.RafeeqUI.donationTargetNeedId = null;
  window.RafeeqUI.shopCategoryFilter = "all";
  window.renderApp();
};

window.buyProductOnline = function(productId) {
  const lang = window.getLang();
  const user = window.RafeeqCore.getCurrentUser();
  const product = window.RafeeqCore.state.products.find(p => p.id === productId);
  if (!product) return;

  if (!window.RafeeqCore.canDeliverTo(product, user.governorate)) {
    return window.showToast(window.t("outOfZoneBadge"), "error");
  }

  const res = window.RafeeqFinance.spendFromWallet(
    user.id,
    product.price,
    `شراء: ${product.titleAr}`,
    `Purchase: ${product.titleEn}`,
    true
  );
  if (!res.ok) return window.showToast(res.error, "error");

  // Credit seller net of commission
  const seller = window.RafeeqCore.state.users.find(u => u.id === product.sellerId);
  const admin = window.RafeeqCore.state.users.find(u => u.role === "admin");
  const comm = Number(((product.price * window.RafeeqCore.state.settings.storeCommissionPercent) / 100).toFixed(2));
  if (seller) seller.availableBalance = Number((seller.availableBalance + (product.price - comm)).toFixed(2));
  if (admin) admin.availableBalance = Number((admin.availableBalance + comm).toFixed(2));
  window.RafeeqCore.save();

  window.showToast(
    lang === "en"
      ? `Order placed! Cashback used: ${res.cbUsed} EGP | New 1% Cashback earned: +${res.earned} EGP (valid 30 days)`
      : `تم الطلب بنجاح! كاش باك مستخدم: ${res.cbUsed} ج.م | كاش باك جديد 1%: +${res.earned} ج.م (صالح 30 يوم)`
  );
  window.renderApp();
};

window.openAddProductModal = function() {
  const check = window.RafeeqCore.canPerform("publish_item");
  if (!check.ok) {
    window.showToast(check.reason, "error");
    return;
  }
  const lang = window.getLang();
  const govOptions = window.RafeeqCore.state.users ? window.RAFEEQ_CONFIG.governorates.map(g =>
    `<label style="display:inline-flex;align-items:center;gap:4px;margin:4px 8px;font-weight:500;"><input type="checkbox" class="gov-chk" value="${g.id}" ${g.id === "cairo" ? "checked" : ""}/> ${lang === "en" ? g.en : g.ar}</label>`
  ).join("") : "";

  openModal(window.t("addProductBtn"), `
    <div class="form-group"><label>${lang === "en" ? "Product / Medicine Name (Arabic)" : "اسم المنتج / الدواء بالعربية"}</label><input id="prdTitleAr" class="form-control" /></div>
    <div class="form-group"><label>${lang === "en" ? "Product / Medicine Name (English)" : "اسم المنتج / الدواء بالإنجليزية"}</label><input id="prdTitleEn" class="form-control" /></div>
    <div class="form-group"><label>${lang === "en" ? "Price (EGP)" : "السعر (ج.م)"}</label><input id="prdPrice" type="number" class="form-control" value="250" /></div>
    <div class="form-group">
      <label>${lang === "en" ? "Category" : "التصنيف"}</label>
      <select id="prdCat" class="form-control">
        <option value="dry_food">دراي فود وطعام / Dry Food</option>
        <option value="accessories">مستلزمات ورمل / Accessories</option>
        <option value="medicine">أدوية وتطعيمات / Vet Medicine</option>
      </select>
    </div>
    <div class="form-group">
      <label>${lang === "en" ? "Allowed Delivery Governorates (Auto-rejects others)" : "نطاق المحافظات المتاح للتوصيل (يرفض غيرها تلقائياً)"}</label>
      <div style="max-height:130px;overflow-y:auto;border:1px solid var(--border);padding:8px;border-radius:8px;">
        <label style="display:block;font-weight:800;margin-bottom:4px;"><input type="checkbox" id="govAllChk" /> ${lang === "en" ? "All Governorates" : "جميع المحافظات"}</label>
        ${govOptions}
      </div>
    </div>
    <button class="btn btn-primary btn-block" onclick="submitNewProduct()">${lang === "en" ? "Publish Item" : "نشر المنتج"}</button>
  `);
};

window.submitNewProduct = function() {
  const user = window.RafeeqCore.getCurrentUser();
  const titleAr = document.getElementById("prdTitleAr").value.trim();
  const titleEn = document.getElementById("prdTitleEn").value.trim() || titleAr;
  const price = Number(document.getElementById("prdPrice").value || 0);
  const cat = document.getElementById("prdCat").value;
  const allGov = document.getElementById("govAllChk").checked;
  const selectedGovs = allGov
    ? ["ALL"]
    : Array.from(document.querySelectorAll(".gov-chk:checked")).map(el => el.value);

  if (!titleAr || price <= 0 || selectedGovs.length === 0) {
    return window.showToast("أدخل الاسم والسعر ومحافظة توصيل واحدة على الأقل", "error");
  }

  window.RafeeqCore.state.products.unshift({
    id: "PRD-" + Math.floor(100 + Math.random() * 900),
    sellerId: user.id,
    sellerName: user.name,
    sellerRole: user.role,
    category: cat,
    titleAr: titleAr,
    titleEn: titleEn,
    price: price,
    deliveryGovs: selectedGovs,
    photo: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=600&q=80"
  });
  window.RafeeqCore.save();
  window.closeModal();
  window.showToast("تم إضافة المنتج وتفعيل قفل نطاق التوصيل بنجاح!");
  window.renderApp();
};

// ==========================================================================
// TAB 3: VETERINARY CLINICS
// ==========================================================================
function renderClinicsTab() {
  const lang = window.getLang();
  const user = window.RafeeqCore.getCurrentUser();
  const sorted = window.RafeeqCore.sortByGovernorate(window.RafeeqCore.state.clinics, "governorate");

  let html = `
    <div style="margin-bottom:14px;">
      <h2 style="font-size:1.15rem;">🏥 ${window.t("navClinics")}</h2>
      <span style="font-size:0.78rem;color:var(--muted);">${lang === "en" ? "Online booking with instant 1% cashback" : "حجز أونلاين مضمون مع كاش باك 1% فوري"}</span>
    </div>
    <div class="grid-cards">
  `;

  sorted.forEach(c => {
    const isSameGov = c.governorate === user.governorate;
    const name = lang === "en" ? c.nameEn : c.nameAr;
    const spec = lang === "en" ? c.specialtyEn : c.specialtyAr;
    html += `
      <div class="card">
        <div>
          <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
            <span class="badge ${isSameGov ? "badge-green" : "badge-gray"}">📍 ${window.govName(c.governorate)}</span>
            <span class="badge badge-gold">${c.fee} ${window.t("egp")}</span>
          </div>
          <h3 style="font-size:1rem;margin-bottom:4px;">${name}</h3>
          <p style="font-size:0.82rem;color:var(--muted);margin-bottom:6px;">${spec}</p>
          <p style="font-size:0.78rem;margin-bottom:10px;">🗺️ ${c.address} (<a href="https://maps.google.com/?q=${c.gps}" target="_blank">GPS</a>)</p>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px;">
          <button class="btn btn-outline btn-sm" onclick="openChatRoom('partner_${c.ownerId}', '${name}', 'partner')">💬 ${window.t("chatBtn")}</button>
          <button class="btn btn-primary btn-sm" onclick="bookClinicOnline('${c.id}')">📅 ${window.t("bookClinicBtn")}</button>
        </div>
      </div>
    `;
  });

  html += `</div>`;
  return html;
}

window.bookClinicOnline = function(clinicId) {
  const user = window.RafeeqCore.getCurrentUser();
  const clinic = window.RafeeqCore.state.clinics.find(c => c.id === clinicId);
  if (!clinic) return;

  const res = window.RafeeqFinance.spendFromWallet(
    user.id,
    clinic.fee,
    `حجز عيادة: ${clinic.nameAr}`,
    `Clinic Booking: ${clinic.nameEn}`,
    true
  );
  if (!res.ok) return window.showToast(res.error, "error");

  const owner = window.RafeeqCore.state.users.find(u => u.id === clinic.ownerId);
  const admin = window.RafeeqCore.state.users.find(u => u.role === "admin");
  const comm = Number(((clinic.fee * window.RafeeqCore.state.settings.clinicCommissionPercent) / 100).toFixed(2));
  if (owner) owner.availableBalance = Number((owner.availableBalance + (clinic.fee - comm)).toFixed(2));
  if (admin) admin.availableBalance = Number((admin.availableBalance + comm).toFixed(2));
  window.RafeeqCore.save();

  window.showToast(
    window.getLang() === "en"
      ? `Clinic booked! Earned +${res.earned} EGP Cashback (valid 30 days)`
      : `تم تأكيد حجز العيادة! حصلت على +${res.earned} ج.م كاش باك (صالح 30 يوم)`
  );
  window.renderApp();
};

// ==========================================================================
// TAB 4: SHELTERS & IN-KIND DONATIONS (OTP + 3-DAY CONFIRMATION WINDOW)
// ==========================================================================
function renderSheltersTab() {
  const lang = window.getLang();
  const state = window.RafeeqCore.state;
  const user = window.RafeeqCore.getCurrentUser();
  const sortedNeeds = window.RafeeqCore.sortByGovernorate(state.shelterNeeds, "governorate");

  let html = `
    <div style="margin-bottom:14px;">
      <h2 style="font-size:1.15rem;">🏠 ${window.t("navShelters")}</h2>
      <span style="font-size:0.78rem;color:var(--muted);">${lang === "en" ? "100% In-Kind Donations shipped directly to verified shelters with OTP protection" : "تبرعات عينية 100% تُشحن مباشرة للشيلترات الموثقة بحماية كود الاستلام OTP"}</span>
    </div>
    <div class="grid-cards" style="margin-bottom:20px;">
  `;

  sortedNeeds.forEach(need => {
    const pct = Math.min(100, Math.round((need.fulfilledQty / need.requiredQty) * 100));
    const fulfilled = need.status === "fulfilled" || need.fulfilledQty >= need.requiredQty;
    const title = lang === "en" ? need.titleEn : need.titleAr;

    html += `
      <div class="card">
        <div>
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
            <span class="badge badge-green">📍 ${window.govName(need.governorate)}</span>
            <span class="badge ${fulfilled ? "badge-gray" : "badge-gold"}">${need.fulfilledQty} / ${need.requiredQty}</span>
          </div>
          <h3 style="font-size:0.98rem;margin-bottom:4px;">${title}</h3>
          <p style="font-size:0.8rem;color:var(--muted);margin-bottom:4px;">🏠 ${need.shelterName}</p>
          <p style="font-size:0.76rem;color:var(--muted);margin-bottom:8px;">📍 ${need.address} (<a href="https://maps.google.com/?q=${need.gps}" target="_blank">GPS</a>)</p>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>
        <div style="margin-top:10px;">
          ${fulfilled ? `
            <button class="btn btn-outline btn-block" disabled>${window.t("needFulfilled")}</button>
          ` : `
            <button class="btn btn-gold btn-block" onclick="startShelterDonationFlow('${need.id}')">🎁 ${window.t("donateNowBtn")}</button>
          `}
        </div>
      </div>
    `;
  });

  html += `</div>`;

  // Active Escrow Donation Orders (OTP & 3-Day Window Tracker)
  if (state.donationOrders.length > 0) {
    html += `<h3 style="font-size:1rem;margin-bottom:10px;">🔐 ${lang === "en" ? "In-Kind Donation Escrow & OTP Tracking" : "متابعة شحنات التبرعات وكود الاستلام (OTP)"}</h3><div class="grid-cards">`;
    state.donationOrders.forEach(ord => {
      html += `
        <div class="card">
          <div>
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
              <span class="badge badge-blue">${ord.id}</span>
              <span class="badge ${ord.status === "completed" ? "badge-green" : ord.status === "disputed" ? "badge-red" : "badge-gold"}">${ord.status}</span>
            </div>
            <strong>${ord.productTitle}</strong>
            <p style="font-size:0.8rem;color:var(--muted);">🏪 ${ord.storeName} ➔ 🏠 ${ord.shelterName}</p>
            <p style="font-size:0.78rem;margin-top:4px;">💰 ${ord.amount} ${window.t("egp")}</p>
            ${(user.role === "shelter" || user.role === "admin") ? `
              <div style="background:var(--primary-light);padding:8px;border-radius:8px;margin-top:8px;font-size:0.82rem;">
                🔑 <strong>${lang === "en" ? "Shelter Secret OTP:" : "كود استلام الشيلتر السري (OTP):"}</strong> <span style="font-size:1rem;font-weight:900;">${ord.otp}</span>
              </div>
            ` : ""}
            ${(user.role === "store" && ord.status === "in_escrow") ? `
              <div style="background:var(--gold-light);padding:8px;border-radius:8px;margin-top:8px;font-size:0.78rem;">
                ⚠️ ${lang === "en" ? "Mandatory: Collect the 5-digit OTP from the shelter upon delivery to release your funds immediately." : "تنبيه هام: يجب استلام كود الـ OTP من الشيلتر عند التسليم لتحرير مستحقاتك المالية فوراً."}
              </div>
            ` : ""}
          </div>
          <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;">
            ${(user.role === "store" && ord.status === "in_escrow") ? `
              <button class="btn btn-primary btn-sm" onclick="promptStoreOtp('${ord.id}')">🔑 ${lang === "en" ? "Enter Shelter OTP & Release Funds" : "إدخال كود OTP الشيلتر واستلام الأرباح"}</button>
              <button class="btn btn-outline btn-sm" onclick="storeDeliverWithoutOtp('${ord.id}')">📦 ${lang === "en" ? "Delivered Without OTP (3-Day Shelter Confirm)" : "تم التسليم بدون OTP (مهلة 3 أيام للشيلتر)"}</button>
            ` : ""}
            ${(user.role === "shelter" && ord.status === "pending_3day_confirm") ? `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                <button class="btn btn-primary btn-sm" onclick="shelterConfirm3Day('${ord.id}', true)">✅ ${lang === "en" ? "Yes, Received" : "نعم استلمت"}</button>
                <button class="btn btn-danger btn-sm" onclick="shelterConfirm3Day('${ord.id}', false)">❌ ${lang === "en" ? "Not Received" : "لم أستلم"}</button>
              </div>
            ` : ""}
          </div>
        </div>
      `;
    });
    html += `</div>`;
  }

  return html;
}

window.startShelterDonationFlow = function(needId) {
  const need = window.RafeeqCore.state.shelterNeeds.find(n => n.id === needId);
  if (!need) return;
  window.RafeeqUI.donationTargetNeedId = needId;
  window.RafeeqUI.shopSubTab = "store";
  window.RafeeqUI.shopCategoryFilter = need.category || "dry_food";
  window.RafeeqCore.navigateTo({
    tab: "shop",
    subView: "donation",
    labelAr: "تبرع عيني: " + need.shelterName,
    labelEn: "Donate to: " + need.shelterName
  });
};

window.executeShelterDonation = function(needId, productId) {
  const res = window.RafeeqFinance.createShelterDonationOrder(needId, productId);
  if (!res.ok) return window.showToast(res.error, "error");
  window.RafeeqUI.donationTargetNeedId = null;
  window.RafeeqUI.shopCategoryFilter = "all";
  window.showToast(
    window.getLang() === "en"
      ? `Donation paid in Escrow! Shelter OTP: ${res.otp} | Earned +${res.earned} EGP Cashback`
      : `تم دفع التبرع في الضمان! كود OTP الشيلتر: ${res.otp} | كاش باك: +${res.earned} ج.م`
  );
  window.RafeeqCore.navigateTo({ tab: "shelters", subView: null, labelAr: "الشيلترات", labelEn: "Shelters" });
};

window.promptStoreOtp = function(orderId) {
  const code = prompt(window.getLang() === "en" ? "Enter 5-digit OTP from Shelter:" : "أدخل كود الـ OTP المكون من 5 أرقام من الشيلتر:");
  if (!code) return;
  const res = window.RafeeqFinance.confirmDonationWithOtp(orderId, code);
  if (!res.ok) return window.showToast(res.error, "error");
  window.showToast(window.getLang() === "en" ? `OTP Verified! ${res.net} EGP released to your withdrawable balance.` : `تم التحقق من الـ OTP! تم إضافة ${res.net} ج.م لرصيدك القابل للسحب.`);
  window.renderApp();
};

window.storeDeliverWithoutOtp = function(orderId) {
  const res = window.RafeeqFinance.confirmDonationWithoutOtp(orderId, "تم التسليم لمقر الشيلتر");
  if (res.ok) {
    window.showToast(window.getLang() === "en" ? "Urgent notification sent to Shelter (3-day confirmation window)." : "تم إرسال إشعار عاجل للشيلتر للتأكيد خلال مهلة 3 أيام.");
    window.renderApp();
  }
};

window.shelterConfirm3Day = function(orderId, received) {
  const res = window.RafeeqFinance.shelterRespondDelivery(orderId, received);
  if (res.ok) {
    window.showToast(received ? "تم تأكيد الاستلام وتحرير مستحقات التاجر!" : "تم تسجيل عدم الاستلام وفتح نزاع للإدارة!", received ? "info" : "error");
    window.renderApp();
  }
};

// ==========================================================================
// TAB 5: ACCOUNT, WALLET (WITHDRAWAL FOR STORE/PHARMACY ONLY), QR & CONTRACTS
// ==========================================================================
function renderAccountTab() {
  const lang = window.getLang();
  const state = window.RafeeqCore.state;
  const user = window.RafeeqCore.getCurrentUser();
  const validCb = window.RafeeqFinance.getValidCashback(user);
  const canWithdraw = user.role === "store" || user.role === "pharmacy";

  // Nearest cashback expiry days
  let nearestDays = 30;
  if (user.cashbackEntries && user.cashbackEntries.length > 0) {
    const minExp = Math.min(...user.cashbackEntries.map(e => e.expiresAt));
    nearestDays = Math.max(1, Math.ceil((minExp - Date.now()) / 86400000));
  }

  let html = `
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <h2 style="font-size:1.15rem;">${user.name}</h2>
          <p style="font-size:0.82rem;color:var(--muted);">
            ${window.t("role" + user.role.charAt(0).toUpperCase() + user.role.slice(1))} • 📍 ${window.govName(user.governorate)} • 📞 ${user.phone}
          </p>
        </div>
        <div>
          ${user.verified
            ? `<span class="badge badge-green">${window.t("verified")}</span>`
            : `<button class="btn btn-gold btn-sm" onclick="openVerificationModal()">⚠️ ${window.t("verifyNow")}</button>`}
        </div>
      </div>
    </div>

    <!-- Wallet Balances -->
    <div class="wallet-grid">
      <div class="wallet-box main">
        <div style="font-size:0.8rem;opacity:0.85;">${window.t("availableBalance")}</div>
        <div class="wallet-amount">${user.availableBalance.toFixed(2)} ${window.t("egp")}</div>
        <div style="font-size:0.74rem;opacity:0.8;">${lang === "en" ? "Usable across all platform services" : "متاح للشراء والحجز والتبرع"}</div>
      </div>
      <div class="wallet-box cashback">
        <div style="font-size:0.8rem;opacity:0.9;">🎁 ${window.t("cashbackBalance")}</div>
        <div class="wallet-amount">${validCb.toFixed(2)} ${window.t("egp")}</div>
        <div style="font-size:0.73rem;opacity:0.95;">
          ${validCb > 0 ? `${window.t("expiresIn")} ${nearestDays} ${window.t("daysLeft")} • ` : ""}
          ${lang === "en" ? "No minimum purchase!" : "يُشترى به أي شيء بدون حد أدنى!"}
        </div>
      </div>
      <div class="wallet-box pending">
        <div style="font-size:0.8rem;opacity:0.9;">⏳ ${window.t("pendingBalance")}</div>
        <div class="wallet-amount">${user.pendingBalance.toFixed(2)} ${window.t("egp")}</div>
        <div style="font-size:0.74rem;opacity:0.85;">${lang === "en" ? "Escrow & pending payouts" : "مبالغ الضمان والعمليات الجارية"}</div>
      </div>
    </div>

    <div style="background:var(--primary-light);padding:10px 14px;border-radius:10px;font-size:0.8rem;color:var(--primary-dark);font-weight:700;margin-bottom:14px;">
      💡 ${window.t("cashbackRuleNote")}
    </div>

    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
      <button class="btn btn-navy btn-sm" onclick="openDepositModal()">➕ ${window.t("depositBtn")}</button>
      <button class="btn btn-primary btn-sm" onclick="openPartnerQrPayModal()">📷 ${window.t("partnerQrPayBtn")}</button>
      ${canWithdraw
        ? `<button class="btn btn-gold btn-sm" onclick="openWithdrawModal()">💸 ${window.t("withdrawBtn")}</button>`
        : `<span class="badge badge-gray" style="padding:8px 12px;">🔒 ${window.t("withdrawNotAllowed")}</span>`
      }
    </div>

    <!-- My Pets & Smart QR Health Cards -->
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <h3 style="font-size:1.05rem;">🏷️ ${window.t("myPetsTitle")}</h3>
      <button class="btn btn-primary btn-sm" onclick="openCreatePetQrModal()">+ ${window.t("quickQrTitle")} (${state.settings.digitalQrPrice === 0 ? (lang === "en" ? "FREE" : "مجاناً") : state.settings.digitalQrPrice + " EGP"})</button>
    </div>
    <div class="grid-cards" style="margin-bottom:20px;">
  `;

  const myPets = state.pets.filter(p => p.ownerId === user.id || user.role === "admin");
  myPets.forEach(pet => {
    const qrSvg = window.RafeeqQR.renderSVG("https://rafeeq.eg/pet-id.html?id=" + pet.id, 96);
    html += `
      <div class="card">
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px;">
          <div>${qrSvg}</div>
          <div>
            <span class="badge badge-green">${pet.id}</span>
            <h4 style="margin:4px 0;">${pet.name}</h4>
            <p style="font-size:0.78rem;color:var(--muted);">${pet.species}</p>
            <p style="font-size:0.75rem;color:var(--muted);">📍 ${pet.address}</p>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <a href="./pet-id.html?id=${pet.id}" target="_blank" class="btn btn-outline btn-sm" style="text-decoration:none;">🚨 ${window.t("openPublicPetId")}</a>
          <button class="btn btn-gold btn-sm" onclick="orderPhysicalQrTag('${pet.id}')">
            📦 ${window.t("orderPhysicalTagBtn")} (${state.settings.physicalTagPrice + state.settings.physicalTagShipping} ${window.t("egp")})
          </button>
        </div>
      </div>
    `;
  });

  html += `</div>`;

  // My Contracts & 15-Day Follow-Up
  html += `<h3 style="font-size:1.05rem;margin-bottom:10px;">📜 ${window.t("myContractsTitle")}</h3><div class="grid-cards">`;
  const myContracts = state.contracts.filter(c => c.adopterId === user.id || c.giverId === user.id || user.role === "admin");
  myContracts.forEach(cnt => {
    const daysToCheckIn = Math.max(0, Math.ceil((cnt.nextCheckInDue - Date.now()) / 86400000));
    html += `
      <div class="card">
        <div>
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
            <span class="badge badge-blue">${cnt.id}</span>
            <span class="badge ${cnt.status === "active" ? "badge-green" : "badge-gold"}">${cnt.status}</span>
          </div>
          <h4>🐾 ${cnt.petName}</h4>
          <p style="font-size:0.8rem;color:var(--muted);">${cnt.giverName} ➔ ${cnt.adopterName}</p>
          <p style="font-size:0.8rem;margin-top:6px;color:var(--primary-dark);font-weight:700;">
            ⏰ ${lang === "en" ? `Next 15-day photo check-in due in ${daysToCheckIn} days` : `موعد صورة المتابعة القادمة (كل 15 يوم) خلال ${daysToCheckIn} يوم`}
          </p>
        </div>
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;">
          <a href="./contract-print.html?id=${cnt.id}" target="_blank" class="btn btn-navy btn-sm" style="text-decoration:none;">🖨️ ${window.t("printContractBtn")}</a>
          ${cnt.status === "pending_upload" ? `
            <button class="btn btn-gold btn-sm" onclick="uploadSignedContractMock('${cnt.id}')">📤 ${window.t("uploadSignedContractBtn")}</button>
          ` : `
            <button class="btn btn-primary btn-sm" onclick="submit15DayPhoto('${cnt.id}')">📸 ${window.t("upload15DayPhotoBtn")}</button>
          `}
        </div>
      </div>
    `;
  });
  html += `</div>`;
  return html;
}

window.uploadSignedContractMock = function(cntId) {
  const cnt = window.RafeeqCore.state.contracts.find(c => c.id === cntId);
  if (!cnt) return;
  cnt.status = "pending_admin";
  cnt.signedContractDoc = "Signed_Contract_" + cntId + ".jpg";
  cnt.handoverPhoto = "Handover_Photo_" + cntId + ".jpg";
  window.RafeeqCore.save();
  window.showToast(window.getLang() === "en" ? "Signed contract & handover photo uploaded for Admin approval!" : "تم رفع صورة العقد الموقّع وصورة التسليم وبانتظار اعتماد الإدارة!");
  window.renderApp();
};

window.submit15DayPhoto = function(cntId) {
  const cnt = window.RafeeqCore.state.contracts.find(c => c.id === cntId);
  if (!cnt) return;
  cnt.checkIns.push({
    date: Date.now(),
    note: "متابعة دورية كل 15 يوم - الحالة ممتازة",
    photo: "Checkin_" + Date.now() + ".jpg"
  });
  cnt.nextCheckInDue = Date.now() + 15 * 86400000;
  window.RafeeqCore.save();
  window.showToast(window.getLang() === "en" ? "15-day check-in photo logged! Timer reset for next 15 days." : "تم رفع صورة المتابعة الدورية بنجاح وتجديد عداد الـ 15 يوماً!");
  window.renderApp();
};

window.orderPhysicalQrTag = function(petId) {
  const state = window.RafeeqCore.state;
  const user = window.RafeeqCore.getCurrentUser();
  const total = Number(state.settings.physicalTagPrice) + Number(state.settings.physicalTagShipping);
  const res = window.RafeeqFinance.spendFromWallet(
    user.id,
    total,
    `طلب سلسلة QR محفورة للحيوان ${petId}`,
    `Engraved QR Tag Order for ${petId}`,
    true
  );
  if (!res.ok) return window.showToast(res.error, "error");
  window.showToast(
    window.getLang() === "en"
      ? `Physical QR Tag ordered! Earned +${res.earned} EGP Cashback`
      : `تم طلب السلسلة المحفورة بنجاح! كاش باك مكتسب: +${res.earned} ج.م`
  );
  window.renderApp();
};

// ==========================================================================
// MODALS: REGISTER, VERIFY, DEPOSIT, WITHDRAW, PARTNER QR PAY, PET QR, SOS
// ==========================================================================
window.openRegisterModal = function() {
  const lang = window.getLang();
  const govOpts = window.RAFEEQ_CONFIG.governorates.map(g =>
    `<option value="${g.id}">${lang === "en" ? g.en : g.ar}</option>`
  ).join("");

  // Note: Strictly NO mention of 4% or 10% commission rates in registration!
  openModal(window.t("registerTitle"), `
    <div class="form-group"><label>${window.t("fullNameLabel")}</label><input id="regName" class="form-control" /></div>
    <div class="form-group"><label>${window.t("ageLabel")}</label><input id="regAge" type="number" class="form-control" value="25" /></div>
    <div class="form-group"><label>${window.t("phoneLabel")}</label><input id="regPhone" class="form-control" placeholder="010xxxxxxxx" /></div>
    <div class="form-group"><label>${window.t("govLabel")}</label><select id="regGov" class="form-control">${govOpts}</select></div>
    <div class="form-group">
      <label>${window.t("roleLabel")}</label>
      <select id="regRole" class="form-control">
        <option value="user">${window.t("roleUser")}</option>
        <option value="store">${window.t("roleStore")}</option>
        <option value="pharmacy">${window.t("rolePharmacy")}</option>
        <option value="clinic">${window.t("roleClinic")}</option>
        <option value="shelter">${window.t("roleShelter")}</option>
      </select>
    </div>
    <button class="btn btn-primary btn-block" onclick="submitNewRegistration()">${window.t("saveProfileBtn")}</button>
  `);
};

window.submitNewRegistration = function() {
  const name = document.getElementById("regName").value.trim();
  const age = Number(document.getElementById("regAge").value || 18);
  const phone = document.getElementById("regPhone").value.trim();
  const gov = document.getElementById("regGov").value;
  const role = document.getElementById("regRole").value;
  if (!name || !phone) return window.showToast("يرجى إدخال الاسم ورقم الهاتف", "error");

  const newUser = {
    id: "u_" + Date.now(),
    name: name,
    email: "member@rafeeq.eg",
    age: age,
    phone: phone,
    governorate: gov,
    role: role,
    verified: false,
    idDocName: "",
    availableBalance: 500,
    pendingBalance: 0,
    cashbackEntries: [],
    partnerQrCode: ["store", "pharmacy", "clinic"].includes(role) ? "RAFEEQ-" + Math.floor(100 + Math.random() * 899) : null,
    address: window.govName(gov),
    gps: "30.0444,31.2357"
  };
  window.RafeeqCore.state.users.push(newUser);
  window.RafeeqCore.state.currentUserId = newUser.id;
  window.RafeeqCore.save();
  window.closeModal();
  window.showToast(window.getLang() === "en" ? "Welcome to Rafeeq!" : "أهلاً بك في منصة رفيق!");
  window.renderApp();
};

window.openVerificationModal = function() {
  const lang = window.getLang();
  openModal(window.t("verifyNow"), `
    <p style="font-size:0.84rem;color:var(--muted);margin-bottom:10px;">
      ${lang === "en"
        ? "Upload your National ID (and Syndicate/Commercial License for Stores, Pharmacies, Clinics & Shelters)."
        : "ارفع صورة البطاقة الشخصية (وصورة الترخيص / كارنيه النقابة للمتاجر والصيدليات والعيادات والشيلترات)."}
    </p>
    <div class="form-group">
      <input type="file" id="verifFile" class="form-control" accept="image/*,.pdf" />
    </div>
    <button class="btn btn-primary btn-block" onclick="submitVerificationDoc()">${lang === "en" ? "Submit for Admin Review" : "إرسال للاعتماد من الإدارة"}</button>
  `);
};

window.submitVerificationDoc = function() {
  const user = window.RafeeqCore.getCurrentUser();
  const f = document.getElementById("verifFile");
  user.idDocName = (f && f.files && f.files[0]) ? f.files[0].name : "Uploaded_ID_License.jpg";
  window.RafeeqCore.save();
  window.closeModal();
  window.showToast(window.getLang() === "en" ? "Documents submitted to Admin Verification Queue!" : "تم إرسال مستندات التوثيق للإدارة بنجاح!");
  window.renderApp();
};

window.openDepositModal = function() {
  const lang = window.getLang();
  openModal(window.t("depositBtn"), `
    <div class="form-group"><label>${lang === "en" ? "Amount (EGP)" : "المبلغ المحوّل (ج.م)"}</label><input id="depAmount" type="number" class="form-control" value="300" /></div>
    <div class="form-group"><label>${lang === "en" ? "Transfer Reference (InstaPay / Vodafone Cash)" : "رقم مرجع التحويل (إنستاباي / فودافون كاش)"}</label><input id="depRef" class="form-control" placeholder="REF-99281" /></div>
    <button class="btn btn-primary btn-block" onclick="submitDeposit()">${lang === "en" ? "Credit Wallet (Instant Demo / Admin Desk)" : "إيداع في المحفظة"}</button>
  `);
};

window.submitDeposit = function() {
  const user = window.RafeeqCore.getCurrentUser();
  const amt = Number(document.getElementById("depAmount").value || 0);
  if (amt <= 0) return;
  user.availableBalance = Number((user.availableBalance + amt).toFixed(2));
  window.RafeeqCore.state.transactions.unshift({
    id: "TX-" + Math.floor(1000 + Math.random() * 9000),
    userId: user.id,
    type: "deposit",
    labelAr: "إيداع رصيد عبر شباك الإدارة",
    labelEn: "Wallet Deposit via Admin Desk",
    amount: amt,
    cashbackEarned: 0,
    date: Date.now()
  });
  window.RafeeqCore.save();
  window.closeModal();
  window.showToast(window.getLang() === "en" ? `Deposited ${amt} EGP!` : `تم إيداع ${amt} ج.م في محفظتك بنجاح!`);
  window.renderApp();
};

window.openWithdrawModal = function() {
  const lang = window.getLang();
  openModal(window.t("withdrawBtn"), `
    <div class="form-group"><label>${lang === "en" ? "Withdrawal Amount (EGP)" : "المبلغ المطلوب سحبه (ج.م)"}</label><input id="wdrAmt" type="number" class="form-control" value="200" /></div>
    <div class="form-group"><label>${lang === "en" ? "InstaPay / Bank / Wallet Number" : "حساب الاستلام (إنستاباي / محفظة / بنك)"}</label><input id="wdrAcc" class="form-control" placeholder="store@instapay" /></div>
    <button class="btn btn-gold btn-block" onclick="submitWithdraw()">${lang === "en" ? "Submit Withdrawal Request" : "إرسال طلب السحب"}</button>
  `);
};

window.submitWithdraw = function() {
  const amt = Number(document.getElementById("wdrAmt").value || 0);
  const acc = document.getElementById("wdrAcc").value.trim();
  const res = window.RafeeqFinance.requestWithdrawal(amt, "InstaPay", acc);
  if (!res.ok) return window.showToast(res.error, "error");
  window.closeModal();
  window.showToast(window.getLang() === "en" ? "Withdrawal request sent to Finance Desk!" : "تم إرسال طلب السحب لشباك المالية!");
  window.renderApp();
};

window.openPartnerQrPayModal = function() {
  const lang = window.getLang();
  openModal(window.t("partnerQrPayBtn"), `
    <p style="font-size:0.82rem;color:var(--muted);margin-bottom:10px;">
      ${lang === "en"
        ? "Scan or enter the Partner Store/Pharmacy/Clinic QR code to pay from your wallet and earn 1% Cashback (30 days validity, no min order)."
        : "امسح أو أدخل كود QR المتجر أو الصيدلية أو العيادة الشريكة للدفع من محفظتك والحصول على 1% كاش باك فوري."}
    </p>
    <div class="form-group">
      <label>${lang === "en" ? "Partner QR Code" : "كود QR الشريك (أمثلة: RAFEEQ-STORE-01 / RAFEEQ-PHARM-01 / RAFEEQ-CLINIC-01)"}</label>
      <input id="pQrCode" class="form-control" value="RAFEEQ-STORE-01" />
    </div>
    <div class="form-group">
      <label>${lang === "en" ? "Invoice Amount (EGP)" : "قيمة الفاتورة (ج.م)"}</label>
      <input id="pQrAmt" type="number" class="form-control" value="150" />
    </div>
    <button class="btn btn-primary btn-block" onclick="submitPartnerQrPay()">${lang === "en" ? "Confirm QR Payment" : "تأكيد الدفع بالـ QR"}</button>
  `);
};

window.submitPartnerQrPay = function() {
  const code = document.getElementById("pQrCode").value;
  const amt = Number(document.getElementById("pQrAmt").value || 0);
  const res = window.RafeeqFinance.payPartnerQr(code, amt);
  if (!res.ok) return window.showToast(res.error, "error");
  window.closeModal();
  window.showToast(
    window.getLang() === "en"
      ? `Paid ${amt} EGP to ${res.partnerName}! Earned +${res.earned} EGP Cashback (30 days)`
      : `تم دفع ${amt} ج.م لـ ${res.partnerName}! كاش باك فوري: +${res.earned} ج.م (صالح 30 يوم)`
  );
  window.renderApp();
};

window.openCreatePetQrModal = function() {
  const lang = window.getLang();
  const price = window.RafeeqCore.state.settings.digitalQrPrice;
  openModal(window.t("quickQrTitle"), `
    <div class="badge badge-green" style="margin-bottom:10px;">
      ${price === 0 ? (lang === "en" ? "Digital QR Card is currently 100% FREE!" : "تفعيل كارت الـ QR الرقمي مجاني 100% حالياً!") : `${price} ${window.t("egp")}`}
    </div>
    <div class="form-group"><label>${lang === "en" ? "Pet Name" : "اسم الحيوان"}</label><input id="petQrName" class="form-control" placeholder="مثال: روكي" /></div>
    <div class="form-group"><label>${lang === "en" ? "Species & Breed" : "النوع والفصيلة"}</label><input id="petQrSpecies" class="form-control" placeholder="قط شيرازي / كلب هاسكي" /></div>
    <div class="form-group"><label>${lang === "en" ? "Vaccinations & Medical Notes" : "التطعيمات والتنبيهات الطبية والحساسية"}</label><input id="petQrMed" class="form-control" placeholder="تطعيم السعار والثلاثي - لا يأكل منتجات الألبان" /></div>
    <div class="form-group"><label>${lang === "en" ? "Detailed Text Address" : "العنوان التفصيلي (المحافظة، الحي، الشارع)"}</label><input id="petQrAddr" class="form-control" placeholder="المعادي، شارع 9، القاهرة" /></div>
    <div class="form-group">
      <label>${lang === "en" ? "GPS Coordinates (Required)" : "إحداثيات اللوكيشن (GPS)"}</label>
      <div style="display:flex;gap:6px;">
        <input id="petQrGps" class="form-control" placeholder="30.0444,31.2357" />
        <button type="button" class="btn btn-navy btn-sm" onclick="captureGpsToInput('petQrGps')">📍 GPS</button>
      </div>
    </div>
    <button class="btn btn-primary btn-block" onclick="submitCreatePetQr()">${lang === "en" ? "Generate Smart QR Card" : "إنشاء كارت الـ QR الذكي"}</button>
  `);
};

window.submitCreatePetQr = function() {
  const user = window.RafeeqCore.getCurrentUser();
  const price = Number(window.RafeeqCore.state.settings.digitalQrPrice || 0);
  const name = document.getElementById("petQrName").value.trim();
  const species = document.getElementById("petQrSpecies").value.trim();
  const med = document.getElementById("petQrMed").value.trim();
  const addr = document.getElementById("petQrAddr").value.trim();
  const gps = document.getElementById("petQrGps").value.trim() || "30.0444,31.2357";

  if (!name || !addr) return window.showToast("يرجى إدخال اسم الحيوان والعنوان", "error");

  if (price > 0) {
    const res = window.RafeeqFinance.spendFromWallet(user.id, price, "تفعيل كارت QR رقمي", "Digital Pet QR Activation", true);
    if (!res.ok) return window.showToast(res.error, "error");
  }

  window.RafeeqCore.state.pets.unshift({
    id: "PET-" + Math.floor(100 + Math.random() * 899),
    ownerId: user.id,
    name: name,
    species: species || "حيوان أليف",
    age: "سنة",
    vaccines: med || "مطعّم بالكامل",
    medicalNotes: med || "لا يوجد حساسية مسجلة",
    ownerName: user.name,
    ownerPhone: user.phone,
    address: addr,
    gps: gps,
    photo: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80",
    tagOrderStatus: "none"
  });
  window.RafeeqCore.save();
  window.closeModal();
  window.showToast(window.getLang() === "en" ? "Smart Pet QR Card created!" : "تم إنشاء كارت الـ QR الذكي بنجاح!");
  window.RafeeqCore.navigateTo({ tab: "account", subView: "pets", labelAr: "حيواناتي QR", labelEn: "My Pets QR" });
};

// Emergency SOS Modal (Address + GPS Both Required!)
window.openSosModal = function() {
  const lang = window.getLang();
  const alertsHtml = window.RafeeqCore.state.sosAlerts.map(a => `
    <div style="background:var(--danger-light);padding:10px;border-radius:10px;margin-bottom:8px;font-size:0.82rem;">
      <strong>🚨 ${a.petDesc}</strong>
      <div>📍 ${a.address} | <a href="https://maps.google.com/?q=${a.gps}" target="_blank">🗺️ GPS (${a.gps})</a></div>
      <div>📞 ${a.reporterName} (${a.phone})</div>
    </div>
  `).join("");

  openModal(window.t("quickSosTitle"), `
    <div class="form-group"><label>${lang === "en" ? "Lost/Injured Pet Description" : "وصف الحالة / الحيوان المفقود"}</label><input id="sosDesc" class="form-control" placeholder="قط شيرازي أبيض مفقود..." /></div>
    <div class="form-group"><label>${lang === "en" ? "Detailed Street Address (Required)" : "العنوان النصي التفصيلي (إلزامي)"}</label><input id="sosAddr" class="form-control" placeholder="المحافظة، الحي، اسم الشارع" /></div>
    <div class="form-group">
      <label>${lang === "en" ? "GPS Location Coordinates (Required)" : "اللوكيشن الجغرافي GPS (إلزامي)"}</label>
      <div style="display:flex;gap:6px;">
        <input id="sosGps" class="form-control" placeholder="30.0444,31.2357" />
        <button type="button" class="btn btn-danger btn-sm" onclick="captureGpsToInput('sosGps')">📍 ${window.t("detectGpsBtn")}</button>
      </div>
    </div>
    <button class="btn btn-danger btn-block" style="margin-bottom:14px;" onclick="submitSosAlert()">🚨 ${lang === "en" ? "Broadcast Emergency SOS" : "نشر بلاغ طوارئ SOS فوراً"}</button>
    <hr style="margin:12px 0;border:none;border-top:1px solid var(--border);" />
    <h4 style="margin-bottom:8px;">📡 ${lang === "en" ? "Active SOS Alerts" : "بلاغات الطوارئ النشطة حالياً"}</h4>
    ${alertsHtml}
  `);
};

window.submitSosAlert = function() {
  const user = window.RafeeqCore.getCurrentUser();
  const desc = document.getElementById("sosDesc").value.trim();
  const addr = document.getElementById("sosAddr").value.trim();
  const gps = document.getElementById("sosGps").value.trim();
  if (!desc || !addr || !gps) {
    return window.showToast(window.getLang() === "en" ? "Both Text Address and GPS Location are required!" : "يجب إدخال العنوان النصي واللوكيشن (GPS) معاً!", "error");
  }
  window.RafeeqCore.state.sosAlerts.unshift({
    id: "SOS-" + Math.floor(100 + Math.random() * 900),
    reporterName: user.name,
    phone: user.phone,
    governorate: user.governorate,
    petDesc: desc,
    address: addr,
    gps: gps,
    createdAt: Date.now()
  });
  window.RafeeqCore.save();
  window.closeModal();
  window.showToast(window.getLang() === "en" ? "SOS Alert broadcasted with Address & GPS!" : "تم نشر بلاغ الطوارئ بالعنوان واللوكيشن بنجاح!");
};

// ==========================================================================
// 3-CHANNEL CHAT SYSTEM (Admin Support / Adoption Open Chat / Partner Chat)
// ==========================================================================
window.openChatRoom = function(chatKey, title, type) {
  window.RafeeqUI.activeChatKey = chatKey;
  window.RafeeqUI.activeChatTitle = title;
  window.RafeeqUI.activeChatType = type;
  if (!window.RafeeqCore.state.chats[chatKey]) {
    window.RafeeqCore.state.chats[chatKey] = [];
  }
  window.RafeeqCore.navigateTo({
    tab: "chat",
    subView: chatKey,
    labelAr: "محادثة: " + title,
    labelEn: "Chat: " + title
  });
};

function renderChatView() {
  const lang = window.getLang();
  const user = window.RafeeqCore.getCurrentUser();
  const key = window.RafeeqUI.activeChatKey;
  const type = window.RafeeqUI.activeChatType;
  const msgs = window.RafeeqCore.state.chats[key] || [];

  const ruleBanner = type === "adoption"
    ? (lang === "en" ? "Adoption Chat: Sharing Photos, GPS Locations & Phone Numbers is freely enabled." : "شات التبني: متاح إرسال الصور، اللوكيشن (GPS)، وأرقام الهواتف بحرية تامة.")
    : type === "partner"
      ? (lang === "en" ? "Partner Chat: Upload Rx photos & GPS. Phone numbers are masked pre-order to protect platform cashback." : "شات المتجر/الصيدلية/العيادة: متاح إرسال صور الروشتة واللوكيشن (يتم حجب الأرقام قبل تأكيد الطلب).")
      : (lang === "en" ? "Direct Admin Support & Complaints Channel." : "قناة الشكاوى والدعم المباشر مع إدارة المنصة.");

  const bubbles = msgs.map(m => {
    const isMe = m.senderId === user.id;
    return `
      <div class="msg-bubble ${isMe ? "msg-me" : "msg-other"}">
        <div style="font-size:0.7rem;opacity:0.8;margin-bottom:2px;">${m.senderName} • ${m.time}</div>
        <div>${m.text}</div>
      </div>
    `;
  }).join("");

  return `
    <div class="card">
      <h3 style="margin-bottom:4px;">💬 ${window.RafeeqUI.activeChatTitle}</h3>
      <p style="font-size:0.76rem;color:var(--primary-dark);background:var(--primary-light);padding:6px 10px;border-radius:8px;margin-bottom:10px;">${ruleBanner}</p>
      <div class="chat-messages">${bubbles || `<p style="color:var(--muted);text-align:center;">${lang === "en" ? "Start conversation..." : "ابدأ المحادثة الآن..."}</p>`}</div>
      <div style="display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap;">
        <button class="btn btn-outline btn-sm" onclick="sendChatAttachment('photo')">🖼️ ${lang === "en" ? "Send Photo / Rx" : "إرسال صورة / روشتة"}</button>
        <button class="btn btn-outline btn-sm" onclick="sendChatAttachment('gps')">📍 ${lang === "en" ? "Send My GPS" : "إرسال اللوكيشن GPS"}</button>
      </div>
      <div style="display:flex;gap:8px;">
        <input id="chatTextInput" class="form-control" placeholder="${lang === "en" ? "Type a message..." : "اكتب رسالتك هنا..."}" />
        <button class="btn btn-primary" onclick="sendChatText()">${lang === "en" ? "Send" : "إرسال"}</button>
      </div>
    </div>
  `;
}

window.sendChatText = function() {
  const inp = document.getElementById("chatTextInput");
  if (!inp || !inp.value.trim()) return;
  let txt = inp.value.trim();

  // Mask phone numbers in pre-order partner chat only (allow freely in adoption & support chat!)
  if (window.RafeeqUI.activeChatType === "partner") {
    txt = txt.replace(/(01[0125][0-9]{8})/g, "[رقم محجوب قبل الطلب]");
  }

  const user = window.RafeeqCore.getCurrentUser();
  window.RafeeqCore.state.chats[window.RafeeqUI.activeChatKey].push({
    senderId: user.id,
    senderName: user.name,
    text: txt,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  });
  window.RafeeqCore.save();
  window.renderApp();
};

window.sendChatAttachment = function(kind) {
  const user = window.RafeeqCore.getCurrentUser();
  const lang = window.getLang();
  const txt = kind === "photo"
    ? (lang === "en" ? "📷 [Attached Image / Prescription.jpg]" : "📷 [تم إرفاق صورة / روشتة طبية.jpg]")
    : `📍 [GPS Location: https://maps.google.com/?q=${user.gps || "30.0444,31.2357"}]`;

  window.RafeeqCore.state.chats[window.RafeeqUI.activeChatKey].push({
    senderId: user.id,
    senderName: user.name,
    text: txt,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  });
  window.RafeeqCore.save();
  window.renderApp();
};

// ==========================================================================
// MODULAR CARD-BASED ADMIN DASHBOARD (8 INDEPENDENT SECTIONS)
// ==========================================================================
function renderAdminView(view) {
  const lang = window.getLang();
  const state = window.RafeeqCore.state;

  if (!view.subView) {
    const modules = [
      { id: "accounts", ico: "👥", title: window.t("adminAccounts"), desc: window.t("adminAccountsDesc"), count: state.users.length },
      { id: "verifications", ico: "✅", title: window.t("adminVerifications"), desc: window.t("adminVerificationsDesc"), count: state.users.filter(u => !u.verified).length },
      { id: "contracts", ico: "📜", title: window.t("adminContracts"), desc: window.t("adminContractsDesc"), count: state.contracts.length },
      { id: "qr_cashback", ico: "🏷️", title: window.t("adminQrCashback"), desc: window.t("adminQrCashbackDesc"), count: `${state.settings.cashbackPercent}%` },
      { id: "finance", ico: "💰", title: window.t("adminFinance"), desc: window.t("adminFinanceDesc"), count: state.withdrawals.length },
      { id: "partners", ico: "🏪", title: window.t("adminPartners"), desc: window.t("adminPartnersDesc"), count: state.donationOrders.length },
      { id: "support", ico: "💬", title: window.t("adminSupport"), desc: window.t("adminSupportDesc"), count: Object.keys(state.chats).filter(k => k.startsWith("support_")).length },
      { id: "sos", ico: "🚨", title: window.t("adminSos"), desc: window.t("adminSosDesc"), count: state.sosAlerts.length }
    ];

    return `
      <h2 style="margin-bottom:12px;">🛡️ ${window.t("adminPanel")}</h2>
      <div class="admin-grid">
        ${modules.map(m => `
          <div class="admin-module-card" onclick="RafeeqCore.navigateTo({tab:'admin', subView:'${m.id}', labelAr:'${m.title}', labelEn:'${m.title}'})">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div class="admin-module-icon">${m.ico}</div>
              <span class="badge badge-green">${m.count}</span>
            </div>
            <h3 style="font-size:0.98rem;margin-bottom:4px;">${m.title}</h3>
            <p style="font-size:0.78rem;color:var(--muted);">${m.desc}</p>
          </div>
        `).join("")}
      </div>
    `;
  }

  // Section 1: Accounts & Full User Profile Inspection
  if (view.subView === "accounts") {
    if (view.detailId) {
      const target = state.users.find(u => u.id === view.detailId);
      if (!target) return "";
      const cb = window.RafeeqFinance.getValidCashback(target);
      return `
        <div class="card">
          <h3>👤 ${target.name}</h3>
          <p style="font-size:0.84rem;color:var(--muted);margin-bottom:10px;">
            ${target.email} • ${target.phone} • ${lang === "en" ? "Age:" : "السن:"} ${target.age} • 📍 ${window.govName(target.governorate)}
          </p>
          <div style="background:var(--bg);padding:12px;border-radius:10px;margin-bottom:12px;font-size:0.84rem;">
            <div><strong>${lang === "en" ? "Role:" : "الصفة:"}</strong> ${target.role}</div>
            <div><strong>${lang === "en" ? "Verification Status:" : "حالة التوثيق:"}</strong> ${target.verified ? window.t("verified") : window.t("unverified")}</div>
            <div><strong>${lang === "en" ? "Uploaded ID/License:" : "مستند التوثيق:"}</strong> ${target.idDocName || (lang === "en" ? "None" : "لم يُرفع بعد")}</div>
            <div><strong>${lang === "en" ? "Available Balance:" : "الرصيد المتاح:"}</strong> ${target.availableBalance} ${window.t("egp")}</div>
            <div><strong>${lang === "en" ? "Cashback Balance (30d):" : "رصيد الكاش باك (30 يوم):"}</strong> ${cb} ${window.t("egp")}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="adminToggleVerify('${target.id}')">
              ${target.verified ? (lang === "en" ? "Revoke Verification" : "إلغاء التوثيق") : (lang === "en" ? "Approve Verification ✅" : "اعتماد التوثيق ✅")}
            </button>
            <button class="btn btn-navy btn-sm" onclick="adminTopupUser('${target.id}')">+100 ${window.t("egp")} ${lang === "en" ? "Credit" : "شحن يدوي"}</button>
          </div>
        </div>
      `;
    }

    return `
      <h3 style="margin-bottom:12px;">👥 ${window.t("adminAccounts")}</h3>
      <div class="grid-cards">
        ${state.users.map(u => `
          <div class="card" style="cursor:pointer;" onclick="RafeeqCore.navigateTo({tab:'admin', subView:'accounts', detailId:'${u.id}', labelAr:'ملف: ${u.name}', labelEn:'Profile: ${u.name}'})">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
              <span class="badge badge-blue">${u.role}</span>
              <span class="badge ${u.verified ? "badge-green" : "badge-red"}">${u.verified ? window.t("verified") : window.t("unverified")}</span>
            </div>
            <h4>${u.name}</h4>
            <p style="font-size:0.78rem;color:var(--muted);">📍 ${window.govName(u.governorate)} • 📞 ${u.phone}</p>
            <p style="font-size:0.8rem;font-weight:700;margin-top:6px;">💰 ${u.availableBalance} ${window.t("egp")}</p>
          </div>
        `).join("")}
      </div>
    `;
  }

  // Section 2: Verifications
  if (view.subView === "verifications") {
    const unverified = state.users.filter(u => !u.verified);
    return `
      <h3 style="margin-bottom:12px;">✅ ${window.t("adminVerifications")}</h3>
      ${unverified.length === 0 ? `<div class="card"><p>${lang === "en" ? "All accounts verified!" : "لا توجد طلبات توثيق معلقة حالياً."}</p></div>` : `
        <div class="grid-cards">
          ${unverified.map(u => `
            <div class="card">
              <h4>${u.name} (${u.role})</h4>
              <p style="font-size:0.8rem;color:var(--muted);">📄 ${u.idDocName || "بانتظار رفع الملف"}</p>
              <button class="btn btn-primary btn-sm" style="margin-top:8px;" onclick="adminToggleVerify('${u.id}')">✅ ${lang === "en" ? "Approve Account" : "اعتماد التوثيق"}</button>
            </div>
          `).join("")}
        </div>
      `}
    `;
  }

  // Section 3: Contracts & 15-Day Follow-up
  if (view.subView === "contracts") {
    return `
      <h3 style="margin-bottom:12px;">📜 ${window.t("adminContracts")}</h3>
      <div class="grid-cards">
        ${state.contracts.map(c => `
          <div class="card">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
              <span class="badge badge-blue">${c.id}</span>
              <span class="badge ${c.status === "active" ? "badge-green" : "badge-gold"}">${c.status}</span>
            </div>
            <h4>🐾 ${c.petName}</h4>
            <p style="font-size:0.8rem;">${c.giverName} ➔ ${c.adopterName}</p>
            <p style="font-size:0.76rem;color:var(--muted);margin:6px 0;">📸 ${lang === "en" ? "15-Day Check-ins logged:" : "عدد صور المتابعة المسجلة:"} <strong>${c.checkIns.length}</strong></p>
            ${c.status !== "active" ? `<button class="btn btn-primary btn-sm" onclick="adminApproveContract('${c.id}')">✅ ${lang === "en" ? "Approve Signed Contract" : "اعتماد العقد الموقّع ونقل الملف"}</button>` : ""}
          </div>
        `).join("")}
      </div>
    `;
  }

  // Section 4: Smart QR Pricing & Cashback Settings
  if (view.subView === "qr_cashback") {
    const s = state.settings;
    return `
      <div class="card" style="max-width:520px;">
        <h3 style="margin-bottom:12px;">🏷️ ${window.t("adminQrCashback")}</h3>
        <div class="form-group">
          <label>${lang === "en" ? "Digital QR Activation Price (0 = FREE currently)" : "سعر تفعيل كارت الـ QR الرقمي (0 = مجاني حالياً)"}</label>
          <input id="admDigQr" type="number" class="form-control" value="${s.digitalQrPrice}" />
        </div>
        <div class="form-group">
          <label>${lang === "en" ? "Physical Engraved QR Tag Price (EGP)" : "سعر السلسلة المحفورة بالـ QR (ج.م)"}</label>
          <input id="admPhysQr" type="number" class="form-control" value="${s.physicalTagPrice}" />
        </div>
        <div class="form-group">
          <label>${lang === "en" ? "Shipping Fee for Physical Tag (EGP)" : "مصاريف شحن السلسلة (ج.م)"}</label>
          <input id="admShipQr" type="number" class="form-control" value="${s.physicalTagShipping}" />
        </div>
        <div class="form-group">
          <label>${lang === "en" ? "Cashback Percentage (%)" : "نسبة الكاش باك على كل معاملة (%)"}</label>
          <input id="admCbPct" type="number" step="0.5" class="form-control" value="${s.cashbackPercent}" />
        </div>
        <div class="form-group">
          <label>${lang === "en" ? "Cashback Validity (Days - No Min Order)" : "مدة صلاحية الكاش باك بالأيام (بدون حد أدنى للشراء)"}</label>
          <input id="admCbDays" type="number" class="form-control" value="${s.cashbackValidityDays}" />
        </div>
        <button class="btn btn-primary btn-block" onclick="saveAdminQrCashbackSettings()">💾 ${lang === "en" ? "Save Settings" : "حفظ الإعدادات"}</button>
      </div>
    `;
  }

  // Section 5: Finance & Store/Pharmacy Withdrawals
  if (view.subView === "finance") {
    return `
      <h3 style="margin-bottom:12px;">💰 ${window.t("adminFinance")}</h3>
      <div class="grid-cards">
        ${state.withdrawals.length === 0 ? `<div class="card"><p>${lang === "en" ? "No pending withdrawal requests." : "لا توجد طلبات سحب من المتاجر أو الصيدليات حالياً."}</p></div>` : state.withdrawals.map(w => `
          <div class="card">
            <h4>${w.userName} (${w.role})</h4>
            <p>💰 ${w.amount} ${window.t("egp")} • ${w.method} (${w.details})</p>
            <span class="badge ${w.status === "approved" ? "badge-green" : "badge-gold"}">${w.status}</span>
            ${w.status === "pending" ? `<button class="btn btn-primary btn-sm" style="margin-top:8px;" onclick="adminApproveWithdraw('${w.id}')">✅ ${lang === "en" ? "Approve Payout" : "تأكيد التحويل"}</button>` : ""}
          </div>
        `).join("")}
      </div>
    `;
  }

  // Section 6: Partners & OTP Disputes
  if (view.subView === "partners") {
    return `
      <h3 style="margin-bottom:12px;">🏪 ${window.t("adminPartners")}</h3>
      <div class="grid-cards">
        ${state.donationOrders.map(o => `
          <div class="card">
            <h4>${o.id} — ${o.productTitle}</h4>
            <p style="font-size:0.8rem;">${o.storeName} ➔ ${o.shelterName}</p>
            <p style="font-size:0.8rem;">OTP: <strong>${o.otp}</strong> | Status: <strong>${o.status}</strong></p>
          </div>
        `).join("")}
      </div>
    `;
  }

  // Section 7: Direct Admin Support Chats
  if (view.subView === "support") {
    const supportKeys = Object.keys(state.chats).filter(k => k.startsWith("support_"));
    return `
      <h3 style="margin-bottom:12px;">💬 ${window.t("adminSupport")}</h3>
      <div class="grid-cards">
        ${supportKeys.map(k => `
          <div class="card">
            <h4>${k}</h4>
            <p style="font-size:0.8rem;color:var(--muted);">${state.chats[k].length} messages</p>
            <button class="btn btn-primary btn-sm" style="margin-top:8px;" onclick="openChatRoom('${k}', 'دعم: ${k}', 'support')">💬 ${lang === "en" ? "Open Chat" : "فتح المحادثة والرد"}</button>
          </div>
        `).join("")}
      </div>
    `;
  }

  // Section 8: Emergency SOS Feed
  if (view.subView === "sos") {
    return `
      <h3 style="margin-bottom:12px;">🚨 ${window.t("adminSos")}</h3>
      <div class="grid-cards">
        ${state.sosAlerts.map(a => `
          <div class="card">
            <span class="badge badge-red">${a.id}</span>
            <h4 style="margin:6px 0;">${a.petDesc}</h4>
            <p style="font-size:0.8rem;">📍 ${a.address}</p>
            <a href="https://maps.google.com/?q=${a.gps}" target="_blank" style="font-size:0.8rem;font-weight:700;">🗺️ GPS: ${a.gps}</a>
            <p style="font-size:0.78rem;color:var(--muted);margin-top:4px;">📞 ${a.reporterName} (${a.phone})</p>
          </div>
        `).join("")}
      </div>
    `;
  }

  return "";
}

window.adminToggleVerify = function(userId) {
  const u = window.RafeeqCore.state.users.find(x => x.id === userId);
  if (!u) return;
  u.verified = !u.verified;
  window.RafeeqCore.save();
  window.showToast(u.verified ? "تم اعتماد توثيق الحساب بنجاح!" : "تم إلغاء توثيق الحساب");
  window.renderApp();
};

window.adminTopupUser = function(userId) {
  const u = window.RafeeqCore.state.users.find(x => x.id === userId);
  if (!u) return;
  u.availableBalance += 100;
  window.RafeeqCore.save();
  window.showToast("تم شحن 100 ج.م لحساب المستخدم");
  window.renderApp();
};

window.adminApproveContract = function(cntId) {
  const c = window.RafeeqCore.state.contracts.find(x => x.id === cntId);
  if (!c) return;
  c.status = "active";
  c.approvedAt = Date.now();
  c.nextCheckInDue = Date.now() + 15 * 86400000;
  window.RafeeqCore.save();
  window.showToast("تم اعتماد العقد وتفعيل متابعة الـ 15 يوماً!");
  window.renderApp();
};

window.saveAdminQrCashbackSettings = function() {
  const s = window.RafeeqCore.state.settings;
  s.digitalQrPrice = Number(document.getElementById("admDigQr").value || 0);
  s.physicalTagPrice = Number(document.getElementById("admPhysQr").value || 120);
  s.physicalTagShipping = Number(document.getElementById("admShipQr").value || 45);
  s.cashbackPercent = Number(document.getElementById("admCbPct").value || 1);
  s.cashbackValidityDays = Number(document.getElementById("admCbDays").value || 30);
  window.RafeeqCore.save();
  window.showToast(window.getLang() === "en" ? "Settings saved!" : "تم حفظ إعدادات الـ QR والكاش باك بنجاح!");
  window.renderApp();
};

window.adminApproveWithdraw = function(wId) {
  const w = window.RafeeqCore.state.withdrawals.find(x => x.id === wId);
  if (!w) return;
  w.status = "approved";
  const u = window.RafeeqCore.state.users.find(x => x.id === w.userId);
  if (u) u.pendingBalance = Math.max(0, u.pendingBalance - w.amount);
  window.RafeeqCore.save();
  window.showToast("تم اعتماد تحويل السحب للتاجر/الصيدلية!");
  window.renderApp();
};

// Bootstrap on DOM Ready
document.addEventListener("DOMContentLoaded", function() {
  window.RafeeqCore.init();
  window.renderApp();
});


window.openChangeGovModal = function() {
  const lang = window.getLang();
  const user = window.RafeeqCore.getCurrentUser();
  const opts = window.RAFEEQ_CONFIG.governorates.map(g =>
    `<option value="${g.id}" ${g.id === user.governorate ? "selected" : ""}>${lang === "en" ? g.en : g.ar}</option>`
  ).join("");
  openModal(lang === "en" ? "Change Active Governorate" : "تغيير المحافظة الحالية", `
    <p style="font-size:0.82rem;color:var(--muted);margin-bottom:10px;">
      ${lang === "en"
        ? "Listings are prioritized by your governorate, and store/pharmacy delivery zones are automatically enforced."
        : "يتم ترتيب الإعلانات والعيادات حسب محافظتك أولاً، وتطبيق قفل نطاق التوصيل للمتاجر والصيدليات تلقائياً."}
    </p>
    <div class="form-group">
      <select id="switchGovSelect" class="form-control">${opts}</select>
    </div>
    <button class="btn btn-primary btn-block" onclick="applyHeaderGovChange()">${lang === "en" ? "Apply Governorate" : "تطبيق المحافظة"}</button>
  `);
};

window.applyHeaderGovChange = function() {
  const user = window.RafeeqCore.getCurrentUser();
  user.governorate = document.getElementById("switchGovSelect").value;
  window.RafeeqCore.save();
  window.closeModal();
  window.showToast(window.getLang() === "en" ? "Governorate updated!" : "تم تحديث المحافظة وإعادة ترتيب النتائج!");
  window.renderApp();
};
