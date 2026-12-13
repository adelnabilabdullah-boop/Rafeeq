window.RAFEEQ_COMMERCE = {
  addToCart(productId, targetShelterId = null) {
    const state = window.RAFEEQ_STATE;
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;
    state.cart.push({
      cartItemId: 'CRT-' + Date.now() + Math.random().toString(36).slice(2, 5),
      productId: prod.id,
      title: prod.title,
      category: prod.category,
      priceEGP: prod.priceEGP,
      sellerId: prod.sellerId,
      sellerName: prod.sellerName,
      targetShelterId
    });
    window.saveState();
    window.updateTopBarAuth();
    window.renderAllViews();
    alert(
      targetShelterId
        ? `✅ تمت إضافة (${prod.title}) كتبرع عيني للشيلدر في السلة.`
        : `✅ تمت إضافة (${prod.title}) إلى السلة.`
    );
  },

  checkoutCart(customAddress) {
    const state = window.RAFEEQ_STATE;
    const user = state.currentUser;
    if (!user) {
      window.openAuthModal();
      return;
    }
    if (state.cart.length === 0) {
      alert('السلة فارغة حالياً.');
      return;
    }
    const totalEGP = state.cart.reduce((sum, item) => sum + item.priceEGP, 0);
    if (user.walletBalance < totalEGP) {
      alert('رصيد المحفظة غير كافٍ لإتمام الطلب. يرجى شحن الرصيد أولاً.');
      window.navigateTo('account', 'wallet');
      return;
    }

    user.walletBalance -= totalEGP;
    const deliveryAddr = customAddress && customAddress.trim() ? customAddress.trim() : user.address;
    const cashback = Math.round(totalEGP * (window.RAFEEQ_CONFIG.fees.cashbackPct / 100));
    user.cashbackBalance = (user.cashbackBalance || 0) + cashback;

    state.cart.forEach((item, idx) => {
      const orderId = 'ORD-' + (Date.now() + idx);
      const shelter = item.targetShelterId
        ? state.users.find((u) => u.id === item.targetShelterId)
        : null;
      const finalAddress = shelter
        ? `تبرع عيني مباشر إلى مقر الشيلدر: ${shelter.name} - ${shelter.address} (${shelter.phone})`
        : `${deliveryAddr} | هاتف: ${user.phone}`;

      const commRate = item.category === 'pharmacies' ? 0.04 : 0.02;
      state.platformRevenue += Math.round(item.priceEGP * commRate);

      state.orders.unshift({
        id: orderId,
        buyerId: user.id,
        sellerId: item.sellerId,
        category: shelter ? 'shelter_donation' : 'store',
        title: shelter ? `🎁 تبرع عيني (${item.title}) لـ ${shelter.name}` : item.title,
        totalEGP: item.priceEGP,
        deliveryAddress: finalAddress,
        statusStep: 1, // 1: بانتظار تأكيد التاجر | 2: تم تأكيد الطلب من التاجر | 3: الطلب في الطريق | 4: تم توصيل الطلب
        status: 'بانتظار تأكيد الطلب من التاجر',
        date: new Date().toLocaleDateString('ar-EG')
      });

      window.pushNotification(
        item.sellerId,
        `📦 طلب جديد (${orderId}): ${item.title} - العنوان: ${finalAddress}`
      );
    });

    state.transactions.unshift({
      id: 'TX-' + Date.now(),
      userId: user.id,
      type: 'purchase',
      label: `سداد طلبات السلة (${state.cart.length} منتج) + كاش باك ${cashback} ج.م`,
      amount: -totalEGP,
      status: 'confirmed',
      date: new Date().toLocaleDateString('ar-EG')
    });

    state.cart = [];
    window.saveState();
    window.updateTopBarAuth();
    window.renderAllViews();
    alert('✅ تم تأكيد طلبك بنجاح! ستصلك إشعارات فورية بكل خطوة من التاجر حتى التوصيل.');
    window.navigateTo('orders');
  },

  advanceOrderStep(orderId) {
    const state = window.RAFEEQ_STATE;
    const ord = state.orders.find((o) => o.id === orderId);
    if (!ord) return;
    if (ord.statusStep === 1) {
      ord.statusStep = 2;
      ord.status = '✅ تم تأكيد الطلب من التاجر';
    } else if (ord.statusStep === 2) {
      ord.statusStep = 3;
      ord.status = '🚚 الطلب في الطريق إليك';
    } else if (ord.statusStep === 3) {
      ord.statusStep = 4;
      ord.status = '🎉 تم توصيل الطلب بنجاح';
      const seller = state.users.find((u) => u.id === ord.sellerId);
      if (seller) seller.walletBalance = (seller.walletBalance || 0) + Math.round(ord.totalEGP * 0.96);
    }
    window.pushNotification(ord.buyerId, `تحديث طلبك (${ord.id}): ${ord.status}`);
    window.saveState();
    window.renderAllViews();
  },

  // Deposit (ALL accounts) & Withdrawal (Providers ONLY)
  submitWalletRequest(kind, amountEGP, methodNote) {
    const state = window.RAFEEQ_STATE;
    const user = state.currentUser;
    if (!user) {
      window.openAuthModal();
      return;
    }
    const amt = Number(amountEGP);
    if (!amt || amt <= 0) {
      alert('يرجى إدخال مبلغ صحيح.');
      return;
    }

    if (kind === 'withdraw') {
      const accDef = window.RAFEEQ_CONFIG.accountTypes.find((a) => a.id === user.role);
      if (!accDef || !accDef.canWithdraw) {
        alert('عذراً، السحب متاح فقط للمتاجر والصيدليات والعيادات والمستشفيات ومستضيفي الحيوانات.');
        return;
      }
      if (user.walletBalance < amt) {
        alert('رصيدك المتاح غير كافٍ للسحب.');
        return;
      }
      user.walletBalance -= amt;
    }

    const reqId = (kind === 'deposit' ? 'DEP-' : 'WDR-') + Date.now();
    state.orders.unshift({
      id: reqId,
      buyerId: user.id,
      category: kind,
      title: kind === 'deposit' ? `طلب إيداع رصيد (${methodNote})` : `طلب سحب أرباح (${methodNote})`,
      totalEGP: amt,
      status: '⏳ قيد المراجعة من الإدارة',
      date: new Date().toLocaleDateString('ar-EG')
    });

    state.transactions.unshift({
      id: reqId,
      userId: user.id,
      type: kind,
      label: kind === 'deposit' ? `طلب إيداع (${methodNote})` : `طلب سحب (${methodNote})`,
      amount: kind === 'deposit' ? amt : -amt,
      status: 'pending',
      date: new Date().toLocaleDateString('ar-EG')
    });

    window.saveState();
    window.renderAllViews();
    alert('✅ تم تسجيل طلبك بنجاح ويمكنك متابعة حالته في «طلباتي» وسجل معاملات المحفظة.');
  },

  // QR Scan Pay (e.g., Pay 500 EGP to merchant/clinic)
  executeQRPay(merchantCode, amountEGP) {
    const state = window.RAFEEQ_STATE;
    const user = state.currentUser;
    if (!user) {
      window.openAuthModal();
      return;
    }
    const amt = Number(amountEGP);
    if (!amt || amt <= 0) {
      alert('أدخل مبلغ الدفع أولاً.');
      return;
    }
    if (user.walletBalance < amt) {
      alert('رصيد المحفظة غير كافٍ لإتمام الدفع بـ QR.');
      return;
    }
    const merchant =
      state.users.find((u) => u.id === merchantCode || u.name.includes(merchantCode)) ||
      state.users.find((u) => ['store', 'pharmacy', 'clinic', 'hospital'].includes(u.role));

    user.walletBalance -= amt;
    const cashback = Math.round(amt * 0.01);
    user.cashbackBalance = (user.cashbackBalance || 0) + cashback;
    if (merchant) {
      merchant.walletBalance = (merchant.walletBalance || 0) + amt;
      window.pushNotification(merchant.id, `💰 استلمت دفعة QR بقيمة ${amt} ج.م من ${user.name}`);
    }

    const txId = 'QRP-' + Date.now();
    state.transactions.unshift({
      id: txId,
      userId: user.id,
      type: 'qr_pay',
      label: `دفع مباشر بـ QR إلى (${merchant ? merchant.name : merchantCode}) + كاش باك ${cashback} ج.م`,
      amount: -amt,
      status: 'confirmed',
      date: new Date().toLocaleDateString('ar-EG')
    });
    state.orders.unshift({
      id: txId,
      buyerId: user.id,
      category: 'qr_pay',
      title: `دفع QR إلى ${merchant ? merchant.name : merchantCode}`,
      totalEGP: amt,
      status: '✅ تم الدفع بنجاح',
      date: new Date().toLocaleDateString('ar-EG')
    });
    window.saveState();
    window.renderAllViews();
    alert(`✅ تم دفع ${amt} ج.م بنجاح وحصلت على كاش باك ${cashback} ج.م!`);
  },

  // QR Verify (Verify Smart Collar OR Adoption/Hosting Contract authenticity)
  verifyQRCode(codeInput) {
    const code = (codeInput || '').trim().toUpperCase();
    const state = window.RAFEEQ_STATE;
    const collar = state.collars.find((c) => c.id.toUpperCase() === code);
    if (collar) {
      return `✅ ميدالية ذكية موثقة تابعة لمنصة رفيق!
الحيوان: ${collar.petName} (${collar.species})
المالك الموثق: ${collar.ownerName} (${collar.ownerPhone})
تنبيهات طبية: ${collar.medicalNotes}`;
    }
    const contract = state.contracts.find((c) => c.serial.toUpperCase() === code);
    if (contract) {
      return `✅ عقد قانوني موثق تابع لمنصة رفيق!
نوع العقد: ${contract.title}
الطرف الأول: ${contract.partyAName}
الطرف الثاني: ${contract.partyBName}
الحالة: ${contract.status}`;
    }
    return '❌ هذا الكود غير مسجل أو غير موثق في قاعدة بيانات منصة رفيق.';
  },

  // Unified Chat (Adoption, Hosting, Rescuers, Shelters, Clinics — NO Stores)
  sendChatMessage(chatId, text, photoData = '', gpsText = '') {
    const state = window.RAFEEQ_STATE;
    const user = state.currentUser;
    if (!user) {
      window.openAuthModal();
      return;
    }
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    chat.messages.push({
      id: 'MSG-' + Date.now(),
      senderId: user.id,
      senderName: user.name,
      text: text || '',
      photo: photoData || '',
      gps: gpsText || '',
      time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    });
    window.saveState();
    window.renderAllViews();
  }
};
