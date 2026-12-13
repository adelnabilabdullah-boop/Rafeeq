window.RAFEEQ_SERVICES = {
  // Format price automatically in user's detected country currency
  formatMoney(amountEGP) {
    const user = window.RAFEEQ_STATE.currentUser;
    const cCode = (user && user.country) || localStorage.getItem('rafeeq_country') || 'EG';
    const c = window.RAFEEQ_CONFIG.countries[cCode] || window.RAFEEQ_CONFIG.countries.EG;
    const converted = Math.round(Number(amountEGP || 0) * c.rate);
    return window.RAFEEQ_I18N.lang === 'ar'
      ? `${converted} ${c.symbolAr}`
      : `${converted} ${c.symbolEn}`;
  },

  // Publish Urgent Street Emergency Report (1 Landscape Photo + Auto GPS)
  publishStreetEmergency(title, emergencyType, governorate, photoData) {
    const state = window.RAFEEQ_STATE;
    const user = state.currentUser;
    if (!user) {
      window.openAuthModal();
      return;
    }
    const item = {
      id: 'SOS-' + Date.now(),
      type: 'emergency',
      title,
      emergencyType,
      governorate: governorate || user.governorate,
      photo: photoData,
      gps: '30.0444, 31.2357',
      status: 'needed', // needed (🔴) -> rescuing (🟡) -> rescued (🟢)
      reporterId: user.id,
      reporterName: user.name,
      rescuerName: '',
      createdAt: new Date().toLocaleString('ar-EG')
    };
    state.emergencies.unshift(item);

    // Notify all verified Rescuers, Shelters & Vet Hospitals in the same governorate
    state.users
      .filter(
        (u) =>
          u.governorate === item.governorate &&
          ['rescuer', 'shelter', 'hospital'].includes(u.role)
      )
      .forEach((responder) => {
        window.pushNotification(
          responder.id,
          `🚨 استغاثة طوارئ عاجلة في ${item.governorate}: ${item.title}`
        );
      });

    window.saveState();
    window.renderAllViews();
  },

  advanceEmergencyStatus(sosId) {
    if (!window.RAFEEQ_SECURITY.requireVerifiedUser('الاستجابة لبلاغ طوارئ')) return;
    const state = window.RAFEEQ_STATE;
    const sos = state.emergencies.find((e) => e.id === sosId);
    if (!sos) return;
    if (sos.status === 'needed') {
      sos.status = 'rescuing';
      sos.rescuerName = state.currentUser.name;
    } else if (sos.status === 'rescuing') {
      sos.status = 'rescued';
    }
    window.pushNotification(
      sos.reporterId,
      `تحديث حالة بلاغ الطوارئ (${sos.title}): ${
        sos.status === 'rescuing' ? '🟡 جاري الإنقاذ بواسطة ' + sos.rescuerName : '🟢 تم الإنقاذ بسلام'
      }`
    );
    window.saveState();
    window.renderAllViews();
  },

  // Create Smart QR Collar (User can create multiple collars for multiple pets)
  createSmartCollar(petName, species, medicalNotes) {
    const state = window.RAFEEQ_STATE;
    const user = state.currentUser;
    if (!user) {
      window.openAuthModal();
      return;
    }
    const tagId = 'TAG-' + Math.floor(1000 + Math.random() * 9000);
    const collar = {
      id: tagId,
      petName,
      species,
      medicalNotes,
      ownerId: user.id,
      ownerName: user.name,
      ownerPhone: user.phone,
      createdAt: new Date().toISOString().slice(0, 10)
    };
    state.collars.unshift(collar);
    localStorage.setItem('rafeeq_collars', JSON.stringify(state.collars));
    window.saveState();
    window.renderAllViews();
    alert(`✅ تم إنشاء الميدالية الذكية بكود (${tagId})! يمكنك مسحها أو طلب طباعتها من السلة.`);
  },

  // Print Legal Contract (Adoption / Open-Ended Hosting / Hosting Handover Release)
  openPrintableContract(contractObj) {
    localStorage.setItem('rafeeq_active_print_contract', JSON.stringify(contractObj));
    window.open('contract-print.html', '_blank');
  },

  createContractRecord(type, partyBId, petSummary, amountEGP) {
    if (!window.RAFEEQ_SECURITY.requireVerifiedUser('إبرام عقد قانوني موثق')) return null;
    const state = window.RAFEEQ_STATE;
    const partyA = state.currentUser;
    const partyB = state.users.find((u) => u.id === partyBId) || {
      id: 'USR-DEMO-2',
      name: 'سارة محمود علي',
      nationalId: '29908122104432',
      phone: '01099887766',
      address: 'المعادي - القاهرة'
    };

    // For Hosting Start Contract, escrow payment is mandatory
    if (type === 'hosting_open') {
      if (partyA.walletBalance < amountEGP) {
        alert('رصيد محفظتك غير كافٍ لتفعيل عقد الاستضافة المفتوح. يرجى شحن المحفظة أولاً.');
        window.navigateTo('account', 'wallet');
        return null;
      }
      partyA.walletBalance -= amountEGP;
      partyA.escrowBalance += amountEGP;
      state.transactions.unshift({
        id: 'TX-' + Date.now(),
        userId: partyA.id,
        type: 'escrow_hold',
        label: `حجز ضمان عقد استضافة مفتوح (${petSummary})`,
        amount: -amountEGP,
        status: 'confirmed',
        date: new Date().toLocaleDateString('ar-EG')
      });
    }

    const serial = window.RAFEEQ_SECURITY.generateContractSerial(
      type === 'adoption' ? 'ADP' : type === 'hosting_open' ? 'HST' : 'HND'
    );

    const titles = {
      adoption: 'عقد تبني حيوان أليف مشروط وموثق إلكترونياً',
      hosting_open: 'عقد استضافة حيوان أليف مفتوح المدة بضمان مالي عبر منصة رفيق',
      hosting_handover: 'عقد إخلاء طرف واستلام حيوان أليف من الاستضافة سليماً ومعافى'
    };

    const clausesByType = {
      adoption: [
        'يلتزم الطرف الثاني (المُتبنّي) بتوفير الرعاية الصحية والغذائية الكاملة وعدم إيذاء الحيوان أو إهماله.',
        'يُحظر تماماً بيع الحيوان أو التنازل عنه لطرف ثالث أو تركه في الشارع.',
        'يلتزم المُتبنّي بإرسال صور وفيديو للحيوان داخل محادثة المنصة كل 15 يوماً للاطمئنان عليه.',
        'في حالة الإخلال بأي بند يحق للمُسلِّم استرداد الحيوان فوراً وملاحقة المُتبنّي جنائياً ومدنياً بموجب هذا العقد.'
      ],
      hosting_open: [
        'مدة الاستضافة مفتوحة تبدأ من تاريخ استلام المستضيف للحيوان وحتى تاريخ عودة المالك واستلامه.',
        `تم سداد وحجز مبلغ (${this.formatMoney(amountEGP)}) عبر محفظة منصة رفيق، ويحق للمالك تمديد الرصيد إلكترونياً طوال فترة سفره دون الحاجة لإعادة التوقيع الورقي.`,
        'يلتزم المستضيف بإرسال فيديو حي وصور مؤرخة كل 48 ساعة داخل الدردشة لإثبات سلامة الحيوان ونظافة مكان الإقامة.',
        'يُحظر نقل الحيوان لمكان آخر أو تسليمه لأي شخص آخر، ويلتزم المستضيف بالرعاية البيطرية الطارئة فوراً.',
        'في حال الإهمال أو انقطاع التواصل: يتم تجميد مستحقات المستضيف المالية فوراً، حظر حسابه، وملاحقته قضائياً ببيانات بطاقته القومية الموثقة.'
      ],
      hosting_handover: [
        'يقر الطرف الأول (المالك) بأنه قد استلم حيوانه الأليف من الطرف الثاني (المستضيف) وهو بحالة صحية جيدة وسليم ومعافى تماماً من كافة الأمراض والإصابات.',
        'يُعد توقيع ورفع هذا العقد إبراءً للذمة عن فترة الاستضافة وتحريراً للمستحقات المالية المحتجزة بالضمان لصالح المستضيف.'
      ]
    };

    const contract = {
      serial,
      type,
      title: titles[type],
      date: new Date().toLocaleDateString('ar-EG'),
      partyAId: partyA.id,
      partyAName: partyA.name,
      partyANid: partyA.nationalId,
      partyAPhone: partyA.phone,
      partyAAddress: partyA.address,
      partyBId: partyB.id,
      partyBName: partyB.name,
      partyBNid: partyB.nationalId,
      partyBPhone: partyB.phone,
      partyBAddress: partyB.address,
      petSummary: `${petSummary} | القيمة المالية: ${this.formatMoney(amountEGP)}`,
      amountEGP,
      signedImageUploaded: false,
      status: type === 'hosting_open' ? 'active_escrow' : 'awaiting_signed_upload',
      clauses: clausesByType[type]
    };

    state.contracts.unshift(contract);
    state.orders.unshift({
      id: serial,
      buyerId: partyA.id,
      sellerId: partyB.id,
      category: 'contract',
      title: `${titles[type]} (${petSummary})`,
      totalEGP: amountEGP,
      status: 'بانتظار رفع صورة العقد الموقّع يدوياً',
      date: contract.date
    });

    // If handover release contract is completed, release escrow to host
    if (type === 'hosting_handover' && amountEGP > 0) {
      partyA.escrowBalance = Math.max(0, partyA.escrowBalance - amountEGP);
      partyB.walletBalance = (partyB.walletBalance || 0) + amountEGP;
      state.transactions.unshift({
        id: 'TX-' + (Date.now() + 1),
        userId: partyB.id,
        type: 'hosting_payout',
        label: `تحرير مستحقات استضافة بعد عقد الاستلام (${serial})`,
        amount: amountEGP,
        status: 'confirmed',
        date: contract.date
      });
    }

    window.saveState();
    window.renderAllViews();
    this.openPrintableContract(contract);
    return contract;
  },

  uploadSignedContractImage(serial, imgData) {
    const state = window.RAFEEQ_STATE;
    const c = state.contracts.find((item) => item.serial === serial);
    if (!c) return;
    c.signedImageUploaded = true;
    c.signedImage = imgData;
    c.status = 'verified_signed';
    const ord = state.orders.find((o) => o.id === serial);
    if (ord) ord.status = '✅ موثق ومرفوع بصورة التوقيع اليدوي';
    window.saveState();
    window.renderAllViews();
    alert('✅ تم رفع صورة العقد الموقّع وتوثيقه بنجاح على المنصة!');
  },

  // Submit Paid Legal Consultation to Platform Lawyer
  requestLegalConsultation(caseType, details, phone) {
    const state = window.RAFEEQ_STATE;
    const user = state.currentUser;
    if (!user) {
      window.openAuthModal();
      return;
    }
    const fee = state.settings.legalConsultFee || 100;
    if (user.walletBalance < fee) {
      alert(`رصيدك غير كافٍ. رسوم الاستشارة القانونية هي ${this.formatMoney(fee)}.`);
      window.navigateTo('account', 'wallet');
      return;
    }
    user.walletBalance -= fee;
    state.platformRevenue += fee;
    const ticketId = 'LAW-' + Date.now();
    state.legalConsults.unshift({
      id: ticketId,
      userId: user.id,
      userName: user.name,
      phone: phone || user.phone,
      caseType,
      details,
      fee,
      status: 'تم الإرسال للمستشار القانوني للمنصة - سيتواصل معك هاتفياً',
      date: new Date().toLocaleString('ar-EG')
    });
    state.transactions.unshift({
      id: 'TX-' + Date.now(),
      userId: user.id,
      type: 'legal_fee',
      label: `رسوم استشارة قانونية (${caseType})`,
      amount: -fee,
      status: 'confirmed',
      date: new Date().toLocaleDateString('ar-EG')
    });
    state.orders.unshift({
      id: ticketId,
      buyerId: user.id,
      category: 'legal',
      title: `استشارة قانونية: ${caseType}`,
      totalEGP: fee,
      status: 'قيد المتابعة من المستشار القانوني',
      date: new Date().toLocaleDateString('ar-EG')
    });
    window.saveState();
    window.renderAllViews();
    alert('✅ تم حجز الاستشارة القانونية بنجاح! سيتواصل معك المستشار القانوني للمنصة على رقم هاتفك قريباً.');
  }
};
