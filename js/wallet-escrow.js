// ==========================================================================
// Rafeeq | رفيق - Wallet, 1% Cashback (30d, No Min), Escrow OTP & 15d Tracker
// ==========================================================================
window.RafeeqFinance = {
  // Purge expired cashback entries and return active total
  getValidCashback: function(user) {
    if (!user) return 0;
    const now = Date.now();
    if (!Array.isArray(user.cashbackEntries)) user.cashbackEntries = [];
    user.cashbackEntries = user.cashbackEntries.filter(entry => entry.expiresAt > now && entry.amount > 0);
    return Number(user.cashbackEntries.reduce((sum, e) => sum + e.amount, 0).toFixed(2));
  },

  // Award 1% Cashback valid for 30 days with NO minimum order requirement
  awardCashback: function(userId, txAmount, reasonAr, reasonEn) {
    const state = window.RafeeqCore.state;
    const user = state.users.find(u => u.id === userId);
    if (!user || txAmount <= 0) return 0;

    const pct = Number(state.settings.cashbackPercent || 1);
    const days = Number(state.settings.cashbackValidityDays || 30);
    const cbAmount = Number(((txAmount * pct) / 100).toFixed(2));
    if (cbAmount <= 0) return 0;

    const now = Date.now();
    user.cashbackEntries.push({
      id: "CB-" + Math.floor(10000 + Math.random() * 90000),
      amount: cbAmount,
      source: window.getLang() === "en" ? reasonEn : reasonAr,
      createdAt: now,
      expiresAt: now + days * 86400000
    });
    return cbAmount;
  },

  // Spend from Wallet: uses valid Cashback FIRST (no min purchase!), then Available Balance
  spendFromWallet: function(userId, totalAmount, labelAr, labelEn, earnCashback = true) {
    const state = window.RafeeqCore.state;
    const user = state.users.find(u => u.id === userId);
    if (!user) return { ok: false, error: "User not found" };

    const validCb = this.getValidCashback(user);
    const totalPurchasingPower = Number((validCb + user.availableBalance).toFixed(2));

    if (totalPurchasingPower < totalAmount) {
      return {
        ok: false,
        error: window.getLang() === "en"
          ? `Insufficient balance! Needed: ${totalAmount} EGP, Available (Wallet + Cashback): ${totalPurchasingPower} EGP`
          : `الرصيد غير كافٍ! المطلوب: ${totalAmount} ج.م، المتاح (المحفظة + الكاش باك): ${totalPurchasingPower} ج.م`
      };
    }

    let remaining = totalAmount;
    let cbUsed = 0;

    // Sort cashback entries by earliest expiration (FIFO)
    user.cashbackEntries.sort((a, b) => a.expiresAt - b.expiresAt);
    for (let entry of user.cashbackEntries) {
      if (remaining <= 0) break;
      const take = Math.min(entry.amount, remaining);
      entry.amount = Number((entry.amount - take).toFixed(2));
      remaining = Number((remaining - take).toFixed(2));
      cbUsed = Number((cbUsed + take).toFixed(2));
    }
    user.cashbackEntries = user.cashbackEntries.filter(e => e.amount > 0);

    if (remaining > 0) {
      user.availableBalance = Number((user.availableBalance - remaining).toFixed(2));
    }

    const earned = earnCashback ? this.awardCashback(userId, totalAmount, labelAr, labelEn) : 0;

    state.transactions.unshift({
      id: "TX-" + Math.floor(1000 + Math.random() * 9000),
      userId: user.id,
      type: "purchase",
      labelAr: `${labelAr} ${cbUsed > 0 ? `(استخدم ${cbUsed} ج.م كاش باك)` : ""}`,
      labelEn: `${labelEn} ${cbUsed > 0 ? `(Used ${cbUsed} EGP cashback)` : ""}`,
      amount: -totalAmount,
      cashbackEarned: earned,
      date: Date.now()
    });

    window.RafeeqCore.save();
    return { ok: true, cbUsed, earned };
  },

  // Partner QR Scan & Pay (Guarantees Platform Commission + Awards 1% Cashback)
  payPartnerQr: function(partnerCode, amount) {
    const state = window.RafeeqCore.state;
    const buyer = window.RafeeqCore.getCurrentUser();
    const partner = state.users.find(u => u.partnerQrCode && u.partnerQrCode.toUpperCase() === partnerCode.trim().toUpperCase());

    if (!partner) {
      return {
        ok: false,
        error: window.getLang() === "en" ? "Invalid Partner QR Code" : "كود QR الشريك غير صحيح"
      };
    }
    if (amount <= 0) {
      return {
        ok: false,
        error: window.getLang() === "en" ? "Enter a valid amount" : "أدخل مبلغاً صحيحاً"
      };
    }

    const res = this.spendFromWallet(
      buyer.id,
      amount,
      `دفع QR لدى ${partner.name}`,
      `QR Payment at ${partner.name}`,
      true
    );
    if (!res.ok) return res;

    // Deduct platform commission automatically and credit partner
    const commPct = partner.role === "clinic"
      ? state.settings.clinicCommissionPercent
      : state.settings.storeCommissionPercent;
    const comm = Number(((amount * commPct) / 100).toFixed(2));
    const netPartner = Number((amount - comm).toFixed(2));

    partner.availableBalance = Number((partner.availableBalance + netPartner).toFixed(2));
    const admin = state.users.find(u => u.role === "admin");
    if (admin) admin.availableBalance = Number((admin.availableBalance + comm).toFixed(2));

    window.RafeeqCore.save();
    return { ok: true, partnerName: partner.name, earned: res.earned, cbUsed: res.cbUsed };
  },

  // Withdrawals STRICTLY restricted to Store & Pharmacy roles only!
  requestWithdrawal: function(amount, method, details) {
    const state = window.RafeeqCore.state;
    const user = window.RafeeqCore.getCurrentUser();

    if (user.role !== "store" && user.role !== "pharmacy") {
      return {
        ok: false,
        error: window.t("withdrawNotAllowed")
      };
    }
    if (amount <= 0 || amount > user.availableBalance) {
      return {
        ok: false,
        error: window.getLang() === "en" ? "Invalid withdrawal amount" : "مبلغ السحب غير صحيح أو يتجاوز الرصيد المتاح"
      };
    }

    user.availableBalance = Number((user.availableBalance - amount).toFixed(2));
    user.pendingBalance = Number((user.pendingBalance + amount).toFixed(2));

    state.withdrawals.unshift({
      id: "WDR-" + Math.floor(1000 + Math.random() * 9000),
      userId: user.id,
      userName: user.name,
      role: user.role,
      amount: amount,
      method: method,
      details: details,
      status: "pending",
      createdAt: Date.now()
    });

    window.RafeeqCore.save();
    return { ok: true };
  },

  // Create In-Kind Shelter Donation Order (Locked Shelter Address + 5-digit OTP Escrow)
  createShelterDonationOrder: function(needId, productId) {
    const state = window.RafeeqCore.state;
    const donor = window.RafeeqCore.getCurrentUser();
    const need = state.shelterNeeds.find(n => n.id === needId);
    const product = state.products.find(p => p.id === productId);

    if (!need || !product) return { ok: false, error: "Item not found" };
    if (need.status === "fulfilled" || need.fulfilledQty >= need.requiredQty) {
      return { ok: false, error: window.t("needFulfilled") };
    }
    if (!window.RafeeqCore.canDeliverTo(product, need.governorate)) {
      return {
        ok: false,
        error: window.getLang() === "en"
          ? "This store does not deliver to the shelter's governorate."
          : "هذا المتجر لا يغطي نطاق توصيل محافظة الشيلتر."
      };
    }

    const payRes = this.spendFromWallet(
      donor.id,
      product.price,
      `تبرع عيني (${product.titleAr}) لصالح ${need.shelterName}`,
      `In-kind donation (${product.titleEn}) to ${need.shelterName}`,
      true
    );
    if (!payRes.ok) return payRes;

    const otp = String(Math.floor(10000 + Math.random() * 90000));
    state.donationOrders.unshift({
      id: "DON-" + Math.floor(100 + Math.random() * 900),
      needId: need.id,
      donorName: donor.name,
      storeId: product.sellerId,
      storeName: product.sellerName,
      shelterId: need.shelterId,
      shelterName: need.shelterName,
      lockedAddress: need.address,
      lockedGps: need.gps,
      productTitle: window.getLang() === "en" ? product.titleEn : product.titleAr,
      amount: product.price,
      otp: otp,
      status: "in_escrow",
      disputeDeadline: null,
      createdAt: Date.now()
    });

    // Update need progress and auto-close when fulfilled
    need.fulfilledQty += 1;
    if (need.fulfilledQty >= need.requiredQty) {
      need.status = "fulfilled";
    }

    window.RafeeqCore.save();
    return { ok: true, otp, earned: payRes.earned };
  },

  // Store confirms delivery with Shelter's 5-digit OTP -> Immediate Escrow Release
  confirmDonationWithOtp: function(orderId, enteredOtp) {
    const state = window.RafeeqCore.state;
    const order = state.donationOrders.find(o => o.id === orderId);
    if (!order) return { ok: false, error: "Order not found" };

    if (String(enteredOtp).trim() !== String(order.otp)) {
      return {
        ok: false,
        error: window.getLang() === "en"
          ? "Incorrect OTP! Ask the shelter for the 5-digit delivery OTP to release your funds."
          : "كود الـ OTP غير صحيح! يجب الحصول على الكود المكون من 5 أرقام من الشيلتر لتحرير مستحقاتك."
      };
    }

    return this._releaseDonationEscrow(order);
  },

  // Store marks delivered WITHOUT OTP -> Triggers 3-Day (72h) Shelter Confirmation Window
  confirmDonationWithoutOtp: function(orderId, proofNote) {
    const state = window.RafeeqCore.state;
    const order = state.donationOrders.find(o => o.id === orderId);
    if (!order) return { ok: false, error: "Order not found" };

    order.status = "pending_3day_confirm";
    order.proofNote = proofNote || "تم التسليم لمقر الشيلتر";
    order.disputeDeadline = Date.now() + 3 * 86400000;
    window.RafeeqCore.save();
    return { ok: true };
  },

  // Shelter responds to 3-day delivery notification (received = true/false)
  shelterRespondDelivery: function(orderId, received) {
    const state = window.RafeeqCore.state;
    const order = state.donationOrders.find(o => o.id === orderId);
    if (!order) return { ok: false };

    if (received) {
      return this._releaseDonationEscrow(order);
    } else {
      order.status = "disputed";
      window.RafeeqCore.save();
      return { ok: true, disputed: true };
    }
  },

  _releaseDonationEscrow: function(order) {
    const state = window.RafeeqCore.state;
    const store = state.users.find(u => u.id === order.storeId);
    const admin = state.users.find(u => u.role === "admin");
    const comm = Number(((order.amount * state.settings.storeCommissionPercent) / 100).toFixed(2));
    const net = Number((order.amount - comm).toFixed(2));

    if (store) store.availableBalance = Number((store.availableBalance + net).toFixed(2));
    if (admin) admin.availableBalance = Number((admin.availableBalance + comm).toFixed(2));

    order.status = "completed";
    window.RafeeqCore.save();
    return { ok: true, net };
  }
};
