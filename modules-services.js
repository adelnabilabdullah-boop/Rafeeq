// Rafeeq | رفيق - Adoption QR Contracts, Stores/Pharmacies (4% + -300 COD), 24/7 Clinics (10%), Shelters, SOS & Health Passport
import {
  db,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  increment,
  compressImageToBase64,
  generateOTP,
  formatPrice,
  escapeHtml
} from "./firebase-config.js";
import { state, showToast, openModal, closeModal, hasAdminAccess } from "./app-core.js";

let activeUnsubscribers = [];

const DEMO_PETS = [
  {
    id: "demo-pet-1",
    name: "لوزة (قطة شيرازي)",
    species: "cat",
    age: "8 شهور",
    city: "القاهرة - المعادي",
    vaccinated: true,
    fee: 0,
    ownerName: "أحمد محمود",
    ownerId: "demo-owner-1",
    notes: "هادئة جداً ومتعودة على الليتر بوكس، للتبني المجاني بشرط الرعاية وتوقيع عقد رفيق.",
    image: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=75",
    status: "available"
  },
  {
    id: "demo-pet-2",
    name: "ماكس (جولدن ريتريفر)",
    species: "dog",
    age: "سنة وشهرين",
    city: "الجيزة - الشيخ زايد",
    vaccinated: true,
    fee: 0,
    ownerName: "سارة إبراهيم",
    ownerId: "demo-owner-2",
    notes: "ذكي وودود مع الأطفال، حاصل على جميع التطعيمات بالدفتر الصحي.",
    image: "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=600&q=75",
    status: "available"
  }
];

const DEMO_PRODUCTS = [
  {
    id: "demo-prod-1",
    title: "دراي فود رويال كانين للقطط المعقمة 2 كجم",
    category: "store",
    storeName: "متجر بيتس زون المعتمد",
    sellerUid: "demo-seller-1",
    price: 950,
    image: "https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=600&q=75"
  },
  {
    id: "demo-prod-2",
    title: "أمبولات وقاية من الحشرات والطفيليات (صيدلية بيطرية)",
    category: "pharmacy",
    storeName: "صيدلية الشفاء البيطرية",
    sellerUid: "demo-seller-2",
    price: 280,
    image: "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=75"
  }
];

const DEMO_CLINICS = [
  {
    id: "demo-clinic-1",
    name: "مستشفى الرحمة البيطري للطوارئ 24/7",
    doctor: "د. كريم عبد العزيز - جراحة وطوارئ",
    city: "القاهرة - مدينة نصر",
    is24h: true,
    fee: 300,
    phone: "01000000011",
    image: "https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?auto=format&fit=crop&w=600&q=75"
  },
  {
    id: "demo-clinic-2",
    name: "عيادة د. نورهان للرعاية البيطرية",
    doctor: "د. نورهان سامي - باطنة وتطعيمات",
    city: "الإسكندرية - سموحة",
    is24h: true,
    fee: 250,
    phone: "01000000022",
    image: "https://images.unsplash.com/photo-1576201836106-db1758fd1c97?auto=format&fit=crop&w=600&q=75"
  }
];

const DEMO_SHELTERS = [
  {
    id: "demo-shelter-1",
    name: "ملجأ أمل لإنقاذ الكلاب والقطط",
    city: "الجيزة - المريوطية",
    verified: true,
    urgentNeeds: "دراي فود كلاب 50 كجم، مضادات حيوية، بطاطين شتوية",
    goalItems: 100,
    donatedItems: 68,
    image: "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=600&q=75"
  }
];

function clearSubscriptions() {
  activeUnsubscribers.forEach(unsub => { try { unsub(); } catch (_) {} });
  activeUnsubscribers = [];
}

// Subscribe to Realtime Collections
export function subscribeAllModules() {
  clearSubscriptions();

  activeUnsubscribers.push(
    onSnapshot(collection(db, "pets"), (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      state.pets = list.length ? list : DEMO_PETS;
      renderActiveTab();
    }, () => {
      state.pets = DEMO_PETS;
      renderActiveTab();
    })
  );

  activeUnsubscribers.push(
    onSnapshot(collection(db, "products"), (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      state.products = list.length ? list : DEMO_PRODUCTS;
      renderActiveTab();
    }, () => {
      state.products = DEMO_PRODUCTS;
    })
  );

  activeUnsubscribers.push(
    onSnapshot(collection(db, "clinics"), (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      state.clinics = list.length ? list : DEMO_CLINICS;
      renderActiveTab();
    }, () => {
      state.clinics = DEMO_CLINICS;
    })
  );

  activeUnsubscribers.push(
    onSnapshot(collection(db, "shelters"), (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      state.shelters = list.length ? list : DEMO_SHELTERS;
      renderActiveTab();
    }, () => {
      state.shelters = DEMO_SHELTERS;
    })
  );

  activeUnsubscribers.push(
    onSnapshot(collection(db, "sos_reports"), (snap) => {
      state.sosReports = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const sosCounter = document.getElementById("sosActiveCount");
      if (sosCounter) sosCounter.textContent = state.sosReports.filter(s => s.status !== "rescued").length;
      renderActiveTab();
    })
  );

  if (state.user) {
    activeUnsubscribers.push(
      onSnapshot(query(collection(db, "contracts"), where("participants", "array-contains", state.user.uid)), (snap) => {
        state.contracts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        renderActiveTab();
      })
    );

    activeUnsubscribers.push(
      onSnapshot(query(collection(db, "orders"), where("participants", "array-contains", state.user.uid)), (snap) => {
        state.orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        renderActiveTab();
      })
    );

    activeUnsubscribers.push(
      onSnapshot(query(collection(db, "health_records"), where("ownerUid", "==", state.user.uid)), (snap) => {
        state.healthRecords = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        renderActiveTab();
      })
    );
  } else {
    state.contracts = [];
    state.orders = [];
    state.healthRecords = [];
  }
}

// Verify QR Contract via URL Query (?contract=RFQ-XXXXXX)
export async function checkQrContractVerification() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("contract");
  if (!code) return;

  try {
    const q = query(collection(db, "contracts"), where("contractCode", "==", code));
    const snap = await getDocs(q);
    const preview = document.getElementById("contractPreviewArea");
    if (!preview) return;

    if (snap.empty) {
      preview.innerHTML = `<div class="card"><div class="card-body"><h3 style="color:var(--danger)">⚠️ عقد غير موجود</h3><p>لم يتم العثور على عقد موثق بالكود: <strong>${escapeHtml(code)}</strong></p></div></div>`;
    } else {
      const c = snap.docs[0].data();
      preview.innerHTML = `
        <div class="contract-paper">
          <span class="badge badge-teal">✓ عقد تبني إلكتروني موثق وصحيح</span>
          <h3 style="margin:10px 0">كود العقد: ${escapeHtml(c.contractCode)}</h3>
          <p><strong>الحيوان:</strong> ${escapeHtml(c.petName)}</p>
          <p><strong>المُسلِّم:</strong> ${escapeHtml(c.ownerName)}</p>
          <p><strong>المُتبنّي الموثق:</strong> ${escapeHtml(c.adopterName)}</p>
          <p><strong>حالة التسليم:</strong> ${c.status === "completed" ? "مكتمل التسليم بتأكيد OTP" : "نشط بانتظار التسليم"}</p>
        </div>
      `;
    }
    openModal("contractModal");
  } catch (e) {
    console.warn("Contract lookup failed:", e.message);
  }
}

export function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".nav-tab, .bottom-nav button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  renderActiveTab();
}

export function renderActiveTab() {
  const root = document.getElementById("mainContent");
  if (!root) return;

  switch (state.activeTab) {
    case "adoption":
      renderAdoptionView(root);
      break;
    case "market":
      renderMarketView(root);
      break;
    case "clinics":
      renderClinicsView(root);
      break;
    case "shelters":
      renderSheltersView(root);
      break;
    case "sos":
      renderSosView(root);
      break;
    case "health":
      renderHealthView(root);
      break;
    case "wallet":
      renderWalletAndContractsView(root);
      break;
    case "admin":
      if (hasAdminAccess() && window.renderEmbeddedAdmin) {
        window.renderEmbeddedAdmin(root);
      } else {
        root.innerHTML = `<div class="card"><div class="card-body"><h3>غير مصرح بالدخول</h3><p>هذه المنطقة مخصصة للإدارة المعتمدة فقط.</p></div></div>`;
      }
      break;
  }
}

// 1. ADOPTION & QR ELECTRONIC CONTRACTS
function renderAdoptionView(root) {
  const filterSpecies = document.getElementById("petSpeciesFilter")?.value || "all";
  const filtered = state.pets.filter(p => filterSpecies === "all" || p.species === filterSpecies);

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2>🐾 التبني الموثّق بعقود QR إلكترونية</h2>
        <p class="card-meta">يتم توثيق هوية المتبني بالرقم القومي وإصدار عقد إلزامي برمز QR وكود استلام OTP.</p>
      </div>
      <button class="btn btn-teal" onclick="openAddPetModal()">+ عرض حيوان للتبني</button>
    </div>

    <div class="filter-bar">
      <select id="petSpeciesFilter" style="max-width:220px" onchange="renderActiveTab()">
        <option value="all" ${filterSpecies === "all" ? "selected" : ""}>كل الفصائل</option>
        <option value="cat" ${filterSpecies === "cat" ? "selected" : ""}>قطط</option>
        <option value="dog" ${filterSpecies === "dog" ? "selected" : ""}>كلاب</option>
        <option value="bird" ${filterSpecies === "bird" ? "selected" : ""}>طيور وأخرى</option>
      </select>
    </div>

    <div class="cards-grid">
      ${filtered.map(pet => `
        <div class="card">
          <img class="card-img" src="${escapeHtml(pet.image || 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=600&q=75')}" alt="${escapeHtml(pet.name)}">
          <div class="card-body">
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <span class="badge badge-teal">${pet.vaccinated ? "✓ مطعّم" : "يحتاج تطعيم"}</span>
              <span class="badge badge-navy">${escapeHtml(pet.city)}</span>
              <span class="badge badge-amber">${pet.fee > 0 ? formatPrice(pet.fee, state.currency, state.lang) : "تبني مجاني"}</span>
            </div>
            <h3 class="card-title">${escapeHtml(pet.name)}</h3>
            <p class="card-meta">العمر: ${escapeHtml(pet.age)} | المعلن: ${escapeHtml(pet.ownerName)}</p>
            <p style="font-size:0.86rem">${escapeHtml(pet.notes || "")}</p>
          </div>
          <div class="card-footer">
            <span class="badge badge-teal">عقد QR + OTP</span>
            <button class="btn btn-navy btn-sm" onclick="startAdoptionContract('${escapeHtml(pet.id)}')">طلب تبني وتوقيع العقد</button>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

export function openAddPetModal() {
  if (!state.user) return openModal("authModal");
  openModal("addPetModal");
}

export async function submitNewPet(e) {
  e.preventDefault();
  if (!state.user) return openModal("authModal");

  const name = document.getElementById("petName").value.trim();
  const species = document.getElementById("petSpecies").value;
  const age = document.getElementById("petAge").value.trim();
  const city = document.getElementById("petCity").value.trim();
  const vaccinated = document.getElementById("petVaccinated").checked;
  const notes = document.getElementById("petNotes").value.trim();
  const imgFile = document.getElementById("petImageFile").files[0];

  try {
    showToast("جاري نشر إعلان التبني...");
    const image = await compressImageToBase64(imgFile, 800, 0.72);
    await addDoc(collection(db, "pets"), {
      name,
      species,
      age,
      city,
      vaccinated,
      fee: 0,
      notes,
      image,
      ownerId: state.user.uid,
      ownerName: state.profile?.displayName || state.user.email,
      status: "available",
      createdAt: serverTimestamp()
    });
    closeModal("addPetModal");
    showToast("تم نشر إعلان التبني بنجاح!");
  } catch (err) {
    alert("خطأ: " + err.message);
  }
}

export function startAdoptionContract(petId) {
  if (!state.user) return openModal("authModal");
  if (state.profile?.kycStatus !== "verified") {
    showToast("يجب توثيق الهوية بالرقم القومي أولاً لإصدار عقد التبني.");
    return openModal("kycModal");
  }

  const pet = state.pets.find(p => p.id === petId);
  if (!pet) return;

  const contractCode = "RFQ-" + Math.floor(100000 + Math.random() * 900000);
  const otp = generateOTP();
  const verifyUrl = `${window.location.origin}${window.location.pathname}?contract=${contractCode}`;
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(verifyUrl)}`;

  const preview = document.getElementById("contractPreviewArea");
  preview.innerHTML = `
    <div class="contract-paper" id="printableContract">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0F172A;padding-bottom:10px;margin-bottom:12px">
        <div>
          <h3 style="margin:0">عقد تبني ورعاية حيوان أليف</h3>
          <small>منصة رفيق العالمية | كود العقد: <strong>${contractCode}</strong></small>
        </div>
        <div class="qr-box">
          <img src="${qrImgUrl}" alt="QR Code" width="100" height="100">
          <small style="font-size:10px">${contractCode}</small>
        </div>
      </div>

      <p><strong>الطرف الأول (المُسلِّم):</strong> ${escapeHtml(pet.ownerName)}</p>
      <p><strong>الطرف الثاني (المُتبنّي):</strong> ${escapeHtml(state.profile.displayName)} — رقم قومي: <strong>${escapeHtml(state.profile.nationalId || "موثق")}</strong></p>
      <p><strong>بيانات الحيوان:</strong> ${escapeHtml(pet.name)} (${escapeHtml(pet.age)} - ${escapeHtml(pet.city)})</p>

      <div style="background:#fff;padding:10px;border-radius:8px;margin:10px 0;font-size:0.84rem">
        <strong>بنود الالتزام القانوني والأخلاقي:</strong>
        <ul style="padding-inline-start:18px;margin-top:4px">
          <li>يلتزم الطرف الثاني بتوفير المأوى الآمن والغذاء والرعاية البيطرية والتطعيمات الدورية.</li>
          <li>يُحظر تماماً التخلي عن الحيوان في الشارع أو بيعه أو تعريضه لأي أذى.</li>
          <li>يحق للطرف الأول أو إدارة منصة رفيق الاطمئنان الدوري على حالة الحيوان.</li>
          <li>لا يُعد التسليم مكتملاً إلا بتزويد الطرف الأول بكود الاستلام السري: <strong style="color:#DC2626;font-size:1rem">${otp}</strong></li>
        </ul>
      </div>

      <div style="display:flex;justify-content:space-between;margin-top:12px;font-size:0.82rem">
        <span>توقيع المُتبنّي: <strong>${escapeHtml(state.profile.displayName)}</strong> (موثق إلكترونياً)</span>
        <span>التاريخ: ${new Date().toLocaleDateString("ar-EG")}</span>
      </div>
    </div>

    <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap" class="no-print">
      <button class="btn btn-teal" onclick="confirmSaveContract('${escapeHtml(pet.id)}', '${contractCode}', '${otp}')">تأكيد وتوثيق العقد وحفظه</button>
      <button class="btn btn-outline" onclick="window.print()">طباعة / حفظ PDF</button>
    </div>
  `;
  openModal("contractModal");
}

export async function confirmSaveContract(petId, contractCode, otp) {
  const pet = state.pets.find(p => p.id === petId);
  if (!pet || !state.user) return;

  try {
    await addDoc(collection(db, "contracts"), {
      contractCode,
      otp,
      petId: pet.id,
      petName: pet.name,
      ownerId: pet.ownerId || "demo",
      ownerName: pet.ownerName,
      adopterId: state.user.uid,
      adopterName: state.profile.displayName,
      adopterNationalId: state.profile.nationalId || "",
      participants: [state.user.uid, pet.ownerId || "demo"],
      status: "active_pending_handover",
      createdAt: serverTimestamp()
    });
    closeModal("contractModal");
    showToast(`تم توثيق العقد ${contractCode}! كود التسليم OTP هو ${otp}`);
    switchTab("wallet");
  } catch (err) {
    alert("خطأ أثناء حفظ العقد: " + err.message);
  }
}

// 2. PET STORES & VET PHARMACIES (4% Commission + Escrow / COD -300 EGP Limit)
function renderMarketView(root) {
  const catFilter = document.getElementById("marketCatFilter")?.value || "all";
  const items = state.products.filter(p => catFilter === "all" || p.category === catFilter);
  const canAddProduct = hasAdminAccess() || (state.profile?.partnerApproved && ["store", "pharmacy"].includes(state.profile?.partnerType));

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2>🛍️ متاجر المستلزمات والصيدليات البيطرية</h2>
        <p class="card-meta">حماية مالية كاملة بنظام الضمان (Escrow + OTP) أو الدفع عند الاستلام — عمولة المنصة ${state.settings.storeCommissionRate}% فقط.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${canAddProduct ? `<button class="btn btn-teal" onclick="openModal('addProductModal')">+ إضافة منتج / دواء</button>` : ""}
        <button class="btn btn-outline" onclick="openModal('partnerModal')">+ تسجيل متجر / صيدلية</button>
        <button class="btn btn-amber" onclick="openCartModal()">🛒 السلة (${state.cart.length})</button>
      </div>
    </div>

    <div class="filter-bar">
      <select id="marketCatFilter" style="max-width:240px" onchange="renderActiveTab()">
        <option value="all" ${catFilter === "all" ? "selected" : ""}>الكل (متاجر + صيدليات)</option>
        <option value="store" ${catFilter === "store" ? "selected" : ""}>متاجر مستلزمات وأغذية</option>
        <option value="pharmacy" ${catFilter === "pharmacy" ? "selected" : ""}>صيدليات وأدوية بيطرية</option>
      </select>
    </div>

    <div class="cards-grid">
      ${items.map(item => `
        <div class="card">
          <img class="card-img" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}">
          <div class="card-body">
            <span class="badge ${item.category === "pharmacy" ? "badge-danger" : "badge-teal"}">
              ${item.category === "pharmacy" ? "💊 صيدلية بيطرية" : "🦴 متجر مستلزمات"}
            </span>
            <h3 class="card-title">${escapeHtml(item.title)}</h3>
            <p class="card-meta">البائع: ${escapeHtml(item.storeName)}</p>
            <strong style="color:var(--teal-dark);font-size:1.1rem">${formatPrice(item.price, state.currency, state.lang)}</strong>
          </div>
          <div class="card-footer">
            <span class="card-meta">ضمان OTP</span>
            <button class="btn btn-teal btn-sm" onclick="addToCart('${escapeHtml(item.id)}')">+ أضف للسلة</button>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

export async function submitNewProduct(e) {
  e.preventDefault();
  if (!state.user) return openModal("authModal");

  const title = document.getElementById("prodTitle").value.trim();
  const category = document.getElementById("prodCategory").value;
  const price = Number(document.getElementById("prodPrice").value);
  const imgFile = document.getElementById("prodImgFile").files[0];

  try {
    showToast("جاري إضافة المنتج...");
    const image = await compressImageToBase64(imgFile, 750, 0.72);
    await addDoc(collection(db, "products"), {
      title,
      category,
      price,
      storeName: state.profile?.partnerBusinessName || state.profile?.displayName || "متجر رفيق المعتمد",
      sellerUid: state.user.uid,
      image: image || "https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=600&q=75",
      createdAt: serverTimestamp()
    });
    closeModal("addProductModal");
    showToast("تم نشر المنتج في المتجر بنجاح!");
  } catch (err) {
    alert("خطأ: " + err.message);
  }
}

export function addToCart(productId) {
  const item = state.products.find(p => p.id === productId);
  if (!item) return;
  state.cart.push(item);
  showToast(`تمت إضافة "${item.title}" للسلة`);
  renderActiveTab();
}

export function openCartModal() {
  const box = document.getElementById("cartItemsArea");
  if (!state.cart.length) {
    box.innerHTML = `<p>السلة فارغة حالياً.</p>`;
  } else {
    const totalEGP = state.cart.reduce((sum, i) => sum + Number(i.price || 0), 0);
    const commRate = state.settings.storeCommissionRate;
    const commEGP = +(totalEGP * (commRate / 100)).toFixed(2);

    box.innerHTML = `
      ${state.cart.map(item => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #E2E8F0">
          <span>${escapeHtml(item.title)}</span>
          <strong>${formatPrice(item.price, state.currency, state.lang)}</strong>
        </div>
      `).join("")}
      <div style="margin-top:12px;padding:12px;background:#F8FAFC;border-radius:10px">
        <p><strong>الإجمالي:</strong> ${formatPrice(totalEGP, state.currency, state.lang)}</p>
        <p class="card-meta">عمولة المنصة (${commRate}% تُخصم من التاجر): ${formatPrice(commEGP, state.currency, state.lang)}</p>
      </div>
      <div class="form-group" style="margin-top:12px">
        <label>طريقة الدفع:</label>
        <select id="checkoutPaymentMethod">
          <option value="escrow">دفع إلكتروني محمي بالضمان (Escrow + كود OTP)</option>
          <option value="cod">الدفع عند الاستلام (COD - خاضع لحد -300 ج.م للتاجر)</option>
        </select>
      </div>
      <button class="btn btn-teal" style="width:100%" onclick="completeCheckout()">تأكيد الطلب وإصدار كود الاستلام OTP</button>
    `;
  }
  openModal("cartModal");
}

export async function completeCheckout() {
  if (!state.user) return openModal("authModal");
  if (!state.cart.length) return;

  const method = document.getElementById("checkoutPaymentMethod").value;
  const totalEGP = state.cart.reduce((sum, i) => sum + Number(i.price || 0), 0);
  const commRate = state.settings.storeCommissionRate;
  const commissionEGP = +(totalEGP * (commRate / 100)).toFixed(2);
  const sellerUid = state.cart[0].sellerUid || "demo-seller-1";
  const otp = generateOTP();

  try {
    if (method === "cod" && !sellerUid.startsWith("demo")) {
      const sellerSnap = await getDoc(doc(db, "users", sellerUid));
      if (sellerSnap.exists()) {
        const currentBal = Number(sellerSnap.data().walletBalance || 0);
        if (currentBal - commissionEGP < state.settings.maxCodNegativeLimit) {
          alert(`عذراً، هذا المتجر وصل للحد الأقصى للمديونية (${state.settings.maxCodNegativeLimit} ج.م) لطلبات الدفع عند الاستلام. يرجى اختيار الدفع الإلكتروني المحمي (Escrow).`);
          return;
        }
        await updateDoc(doc(db, "users", sellerUid), {
          walletBalance: increment(-commissionEGP)
        });
      }
    }

    await addDoc(collection(db, "orders"), {
      buyerUid: state.user.uid,
      buyerName: state.profile?.displayName || state.user.email,
      sellerUid,
      items: state.cart.map(i => ({ title: i.title, price: i.price })),
      totalEGP,
      commissionRate: commRate,
      commissionEGP,
      paymentMethod: method,
      otp,
      participants: [state.user.uid, sellerUid],
      status: "pending_delivery_otp",
      createdAt: serverTimestamp()
    });

    state.cart = [];
    closeModal("cartModal");
    showToast(`تم تأكيد الطلب! كود الاستلام السري OTP: ${otp}`);
    switchTab("wallet");
  } catch (err) {
    alert("حدث خطأ أثناء إتمام الطلب: " + err.message);
  }
}

// 3. 24/7 EMERGENCY VET CLINICS (10% Commission)
function renderClinicsView(root) {
  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2>🏥 العيادات البيطرية وطوارئ 24 ساعة</h2>
        <p class="card-meta">احجز كشفاً فورياً أو استشارة طوارئ مع تأكيد الحضور بكود OTP (عمولة المنصة ${state.settings.clinicCommissionRate}%).</p>
      </div>
      <button class="btn btn-outline" onclick="openModal('partnerModal')">+ انضمام كعيادة / طبيب بيطري</button>
    </div>

    <div class="cards-grid">
      ${state.clinics.map(c => `
        <div class="card">
          <img class="card-img" src="${escapeHtml(c.image)}" alt="${escapeHtml(c.name)}">
          <div class="card-body">
            <div style="display:flex;gap:6px">
              <span class="badge badge-danger">🚨 طوارئ 24/7</span>
              <span class="badge badge-navy">${escapeHtml(c.city)}</span>
            </div>
            <h3 class="card-title">${escapeHtml(c.name)}</h3>
            <p class="card-meta">${escapeHtml(c.doctor)}</p>
            <strong>سعر الكشف: ${formatPrice(c.fee, state.currency, state.lang)}</strong>
          </div>
          <div class="card-footer">
            <span class="card-meta">حجز مؤكد بـ OTP</span>
            <button class="btn btn-teal btn-sm" onclick="bookClinic('${escapeHtml(c.id)}')">حجز موعد الآن</button>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

export async function bookClinic(clinicId) {
  if (!state.user) return openModal("authModal");
  const clinic = state.clinics.find(c => c.id === clinicId);
  if (!clinic) return;

  const otp = generateOTP();
  const commRate = state.settings.clinicCommissionRate;
  const commissionEGP = +(Number(clinic.fee) * (commRate / 100)).toFixed(2);

  try {
    await addDoc(collection(db, "orders"), {
      type: "clinic_booking",
      buyerUid: state.user.uid,
      buyerName: state.profile?.displayName || state.user.email,
      sellerUid: clinic.ownerUid || "demo-clinic",
      items: [{ title: `حجز كشف: ${clinic.name}`, price: clinic.fee }],
      totalEGP: clinic.fee,
      commissionRate: commRate,
      commissionEGP,
      paymentMethod: "escrow",
      otp,
      participants: [state.user.uid, clinic.ownerUid || "demo-clinic"],
      status: "confirmed_otp",
      createdAt: serverTimestamp()
    });
    showToast(`تم حجز ${clinic.name}! كود تأكيد الدخول للعيادة OTP: ${otp}`);
    switchTab("wallet");
  } catch (err) {
    alert("خطأ في الحجز: " + err.message);
  }
}

// 4. OFFICIAL SHELTERS & IN-KIND DONATIONS
function renderSheltersView(root) {
  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2>🏠 الشيلدرات الرسمية والتبرع العيني الموثّق</h2>
        <p class="card-meta">تبرع بالمستلزمات والأغذية والأدوية مباشرة للشيلدر مع إثبات الاستلام بالصور وكود OTP (بدون تحويلات نقدية مجهولة).</p>
      </div>
      <button class="btn btn-outline" onclick="openModal('partnerModal')">+ تسجيل شيلدر رسمي</button>
    </div>

    <div class="cards-grid">
      ${state.shelters.map(s => {
        const pct = Math.min(100, Math.round(((s.donatedItems || 0) / (s.goalItems || 100)) * 100));
        return `
          <div class="card">
            <img class="card-img" src="${escapeHtml(s.image)}" alt="${escapeHtml(s.name)}">
            <div class="card-body">
              <span class="badge badge-teal">✓ شيلدر موثّق</span>
              <h3 class="card-title">${escapeHtml(s.name)}</h3>
              <p class="card-meta">📍 ${escapeHtml(s.city)}</p>
              <p style="font-size:0.85rem"><strong>الاحتياجات العاجلة:</strong> ${escapeHtml(s.urgentNeeds)}</p>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
              <small class="card-meta">تم تغطية ${pct}% من احتياجات الشهر</small>
            </div>
            <div class="card-footer">
              <span class="card-meta">تبرع عيني 100%</span>
              <button class="btn btn-amber btn-sm" onclick="donateInKind('${escapeHtml(s.id)}')">تقديم تبرع عيني</button>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

export async function donateInKind(shelterId) {
  if (!state.user) return openModal("authModal");
  const itemDesc = prompt("اكتب تفاصيل التبرع العيني (مثال: 10 كجم دراي فود أو أدوية بيطرية):");
  if (!itemDesc) return;

  const otp = generateOTP();
  try {
    await addDoc(collection(db, "donations"), {
      shelterId,
      donorUid: state.user.uid,
      donorName: state.profile?.displayName || state.user.email,
      itemDesc,
      otp,
      status: "pledged",
      createdAt: serverTimestamp()
    });
    showToast(`جزاك الله خيراً! تم تسجيل تبرعك العيني بكود استلام للشيلدر: ${otp}`);
  } catch (err) {
    alert("خطأ: " + err.message);
  }
}

// 5. SOS EMERGENCY GEO-ALERTS
function renderSosView(root) {
  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2>🚨 بلاغات الطوارئ والإنقاذ الجغرافي (SOS)</h2>
        <p class="card-meta">أبلغ عن حالة إصابة خطيرة، حيوان مفقود، أو إنقاذ عاجل لتنبيه المنقذين والعيادات القريبة فوراً.</p>
      </div>
      <button class="btn btn-danger" onclick="openModal('sosModal')">+ إطلاق نداء استغاثة SOS</button>
    </div>

    <div class="cards-grid">
      ${state.sosReports.length ? state.sosReports.map(r => `
        <div class="card" style="border-color:var(--danger)">
          ${r.image ? `<img class="card-img" src="${escapeHtml(r.image)}" alt="SOS">` : ""}
          <div class="card-body">
            <span class="badge ${r.status === "rescued" ? "badge-teal" : "badge-danger"}">
              ${r.status === "rescued" ? "✓ تم الإنقاذ" : "🚨 حالة طارئة نشطة"}
            </span>
            <h3 class="card-title">${escapeHtml(r.title)}</h3>
            <p class="card-meta">📍 ${escapeHtml(r.locationText)} ${r.coords ? `(${escapeHtml(r.coords)})` : ""}</p>
            <p style="font-size:0.86rem">${escapeHtml(r.details)}</p>
          </div>
          <div class="card-footer">
            <span class="card-meta">بواسطة: ${escapeHtml(r.reporterName)}</span>
            ${r.status !== "rescued" ? `<button class="btn btn-teal btn-sm" onclick="respondToSos('${escapeHtml(r.id)}')">استجابة وتأكيد الإنقاذ</button>` : ""}
          </div>
        </div>
      `).join("") : `<div class="card"><div class="card-body"><p>لا توجد بلاغات طوارئ مفتوحة حالياً. يمكنك إطلاق بلاغ جديد عند الحاجة.</p></div></div>`}
    </div>
  `;
}

export async function submitSosReport(e) {
  e.preventDefault();
  if (!state.user) return openModal("authModal");

  const title = document.getElementById("sosTitle").value.trim();
  const locationText = document.getElementById("sosLocation").value.trim();
  const details = document.getElementById("sosDetails").value.trim();
  const imgFile = document.getElementById("sosImg").files[0];

  let coords = "";
  if (navigator.geolocation) {
    try {
      const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000 }));
      coords = `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
    } catch (_) {}
  }

  try {
    showToast("جاري بث نداء الاستغاثة...");
    const image = await compressImageToBase64(imgFile, 750, 0.7);
    await addDoc(collection(db, "sos_reports"), {
      title,
      locationText,
      coords,
      details,
      image,
      reporterUid: state.user.uid,
      reporterName: state.profile?.displayName || state.user.email,
      status: "active",
      createdAt: serverTimestamp()
    });
    closeModal("sosModal");
    showToast("تم نشر بلاغ الطوارئ SOS وتنبيه القريبين!");
  } catch (err) {
    alert("خطأ: " + err.message);
  }
}

export async function respondToSos(sosId) {
  if (!state.user) return openModal("authModal");
  await updateDoc(doc(db, "sos_reports", sosId), {
    status: "rescued",
    rescuerUid: state.user.uid,
    rescuerName: state.profile?.displayName || state.user.email
  });
  showToast("تم تسجيل استجابتك وتحديث الحالة إلى (تم الإنقاذ)!");
}

// 6. DIGITAL HEALTH PASSPORT & LOST PET QR TAG
function renderHealthView(root) {
  if (!state.user) {
    root.innerHTML = `<div class="card"><div class="card-body"><h3>السجل الصحي الرقمي وبطاقة المفقودات</h3><p>سجل الدخول لإنشاء جواز سفر صحي رقمي ورمز QR لحيوانك الأليف.</p><button class="btn btn-teal" onclick="openModal('authModal')">تسجيل الدخول</button></div></div>`;
    return;
  }

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2>🩺 السجل الصحي الرقمي وبطاقة تتبع المفقودات</h2>
        <p class="card-meta">احفظ مواعيد التطعيمات واطبع رمز QR لتعليقه في طوق حيوانك الأليف للعثور عليه فوراً إذا فُقد.</p>
      </div>
      <button class="btn btn-teal" onclick="openModal('healthModal')">+ إضافة سجل صحي لحيوان</button>
    </div>

    <div class="cards-grid">
      ${state.healthRecords.length ? state.healthRecords.map(rec => {
        const tagUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent("RAFEEQ-PET:" + rec.petName + "|TEL:" + rec.ownerPhone)}`;
        return `
          <div class="card">
            <div class="card-body">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <div>
                  <span class="badge badge-teal">جواز صحي موثق</span>
                  <h3 class="card-title" style="margin-top:6px">${escapeHtml(rec.petName)}</h3>
                  <p class="card-meta">آخر تطعيم: ${escapeHtml(rec.lastVaccine)}</p>
                  <p class="card-meta">الموعد القادم: ${escapeHtml(rec.nextDue)}</p>
                  <p style="font-size:0.84rem">${escapeHtml(rec.medicalNotes || "")}</p>
                </div>
                <div class="qr-box">
                  <img src="${tagUrl}" alt="Pet Tag QR" width="84" height="84">
                  <small style="font-size:9px">طوق الأمان</small>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join("") : `<div class="card"><div class="card-body"><p>لم تقم بإضافة سجل صحي بعد. اضغط على زر الإضافة بالأعلى.</p></div></div>`}
    </div>
  `;
}

export async function submitHealthRecord(e) {
  e.preventDefault();
  if (!state.user) return;
  await addDoc(collection(db, "health_records"), {
    ownerUid: state.user.uid,
    petName: document.getElementById("hrPetName").value.trim(),
    lastVaccine: document.getElementById("hrLastVaccine").value.trim(),
    nextDue: document.getElementById("hrNextDue").value,
    ownerPhone: document.getElementById("hrPhone").value.trim(),
    medicalNotes: document.getElementById("hrNotes").value.trim(),
    createdAt: serverTimestamp()
  });
  closeModal("healthModal");
  showToast("تم حفظ السجل الصحي وإصدار رمز QR للطوق!");
}

// 7. WALLET, ESCROW OTP VERIFICATION & CONTRACTS
function renderWalletAndContractsView(root) {
  if (!state.user || !state.profile) {
    root.innerHTML = `<div class="card"><div class="card-body"><p>يرجى تسجيل الدخول لعرض المحفظة والعقود.</p><button class="btn btn-teal" onclick="openModal('authModal')">تسجيل الدخول</button></div></div>`;
    return;
  }

  const bal = Number(state.profile.walletBalance || 0);
  root.innerHTML = `
    <div class="section-header">
      <h2>💳 المحفظة، الضمان المالي (OTP)، وعقود التبني</h2>
      ${state.profile.kycStatus !== "verified" ? `<button class="btn btn-amber" onclick="openModal('kycModal')">توثيق الهوية بالرقم القومي الآن</button>` : `<span class="badge badge-teal">✓ حسابك موثّق بالرقم القومي</span>`}
    </div>

    <div class="stats-grid">
      <div class="stat-box">
        <span>رصيد المحفظة الحالي</span>
        <strong style="color:${bal < 0 ? 'var(--danger)' : 'var(--teal-dark)'}">${formatPrice(bal, state.currency, state.lang)}</strong>
        <small class="card-meta">الحد الأقصى للسالب (COD): ${state.settings.maxCodNegativeLimit} ج.م</small>
      </div>
      <div class="stat-box">
        <span>عقود التبني الإلكترونية</span>
        <strong>${state.contracts.length}</strong>
      </div>
      <div class="stat-box">
        <span>الطلبات والحجوزات</span>
        <strong>${state.orders.length}</strong>
      </div>
    </div>

    <h3 style="margin-bottom:10px">📄 عقود التبني الموثّقة</h3>
    <div class="table-wrap" style="margin-bottom:20px">
      <table>
        <thead>
          <tr><th>كود العقد</th><th>الحيوان</th><th>المُتبنّي</th><th>كود التسليم OTP</th><th>الحالة</th><th>إجراء</th></tr>
        </thead>
        <tbody>
          ${state.contracts.length ? state.contracts.map(c => `
            <tr>
              <td><strong>${escapeHtml(c.contractCode)}</strong></td>
              <td>${escapeHtml(c.petName)}</td>
              <td>${escapeHtml(c.adopterName)}</td>
              <td><span class="badge badge-amber">${escapeHtml(c.otp)}</span></td>
              <td>${c.status === "completed" ? "✓ مكتمل التسليم" : "بانتظار تأكيد OTP"}</td>
              <td>${c.status !== "completed" ? `<button class="btn btn-teal btn-sm" onclick="verifyHandoverOtp('contracts', '${escapeHtml(c.id)}', '${escapeHtml(c.otp)}')">إدخال OTP وإتمام</button>` : "—"}</td>
            </tr>
          `).join("") : `<tr><td colspan="6">لا توجد عقود تبني مسجلة بعد.</td></tr>`}
        </tbody>
      </table>
    </div>

    <h3 style="margin-bottom:10px">📦 الطلبات والحجوزات المحمية بكود OTP</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>التفاصيل</th><th>الإجمالي</th><th>طريقة الدفع</th><th>كود الاستلام OTP</th><th>الحالة</th><th>تأكيد الاستلام</th></tr>
        </thead>
        <tbody>
          ${state.orders.length ? state.orders.map(o => `
            <tr>
              <td>${(o.items || []).map(i => escapeHtml(i.title)).join(" + ")}</td>
              <td>${formatPrice(o.totalEGP, state.currency, state.lang)}</td>
              <td>${o.paymentMethod === "cod" ? "دفع عند الاستلام" : "ضمان Escrow"}</td>
              <td><span class="badge badge-danger">${escapeHtml(o.otp)}</span></td>
              <td>${o.status === "completed" ? "✓ تم التسليم" : "قيد التنفيذ"}</td>
              <td>${o.status !== "completed" ? `<button class="btn btn-navy btn-sm" onclick="verifyHandoverOtp('orders', '${escapeHtml(o.id)}', '${escapeHtml(o.otp)}')">تأكيد OTP</button>` : "—"}</td>
            </tr>
          `).join("") : `<tr><td colspan="6">لا توجد طلبات حالياً.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

export async function verifyHandoverOtp(colName, docId, expectedOtp) {
  const entered = prompt("أدخل كود الاستلام السري المكون من 4 أرقام (OTP):");
  if (!entered) return;
  if (entered.trim() !== String(expectedOtp)) {
    alert("كود OTP غير صحيح! يرجى التأكد من الطرف الآخر.");
    return;
  }
  await updateDoc(doc(db, colName, docId), { status: "completed", completedAt: serverTimestamp() });
  showToast("تم التحقق من كود OTP وإغلاق المعاملة بنجاح وأمان!");
}

// Smart AI Support Assistant
export function askRafeeqAI(e) {
  e.preventDefault();
  const input = document.getElementById("aiQuestionInput");
  const log = document.getElementById("aiChatLog");
  const q = input.value.trim();
  if (!q) return;

  log.innerHTML += `<div style="text-align:end;margin:6px 0"><span class="badge badge-navy">${escapeHtml(q)}</span></div>`;
  input.value = "";

  let reply = "مرحباً بك في مساعد رفيق الذكي! يمكنك توثيق حسابك بالرقم القومي لإصدار عقود التبني بـ QR، أو الطلب من المتاجر والعيادات بحماية كود OTP.";
  if (q.includes("تسمم") || q.includes("طوارئ") || q.includes("نزيف") || q.includes("حادث")) {
    reply = "🚨 تنبيه طوارئ بيطرية: لا تعطِ الحيوان أي أدوية بشرية أو حليب! توجه فوراً لأقرب عيادة طوارئ 24/7 من تبويب (العيادات) وأطلق نداء استغاثة SOS بموقعك الجغرافي.";
  } else if (q.includes("عقد") || q.includes("تبني") || q.includes("qr")) {
    reply = "لتبني حيوان: 1) وثّق هويتك بالرقم القومي من زر التوثيق. 2) اختر الحيوان واضغط (طلب تبني وتوقيع العقد). 3) سيصدر عقد إلكتروني برمز QR وكود OTP يسلمه المتبني للمُعلن عند الاستلام الفعلي.";
  } else if (q.includes("عمولة") || q.includes("سالب") || q.includes("300") || q.includes("دفع")) {
    reply = `عمولة منصة رفيق هي ${state.settings.storeCommissionRate}% للمتاجر والصيدليات و${state.settings.clinicCommissionRate}% للعيادات، مع حماية Escrow وكود OTP، وحد أقصى للمديونية ${state.settings.maxCodNegativeLimit} ج.م لطلبات الدفع عند الاستلام.`;
  }

  log.innerHTML += `<div style="background:#F1F5F9;padding:10px;border-radius:10px;margin:6px 0;font-size:0.86rem">🤖 <strong>مساعد رفيق:</strong> ${reply}</div>`;
  log.scrollTop = log.scrollHeight;
}

window.switchTab = switchTab;
window.renderActiveTab = renderActiveTab;
window.openAddPetModal = openAddPetModal;
window.submitNewPet = submitNewPet;
window.startAdoptionContract = startAdoptionContract;
window.confirmSaveContract = confirmSaveContract;
window.submitNewProduct = submitNewProduct;
window.addToCart = addToCart;
window.openCartModal = openCartModal;
window.completeCheckout = completeCheckout;
window.bookClinic = bookClinic;
window.donateInKind = donateInKind;
window.submitSosReport = submitSosReport;
window.respondToSos = respondToSos;
window.submitHealthRecord = submitHealthRecord;
window.verifyHandoverOtp = verifyHandoverOtp;
window.askRafeeqAI = askRafeeqAI;
