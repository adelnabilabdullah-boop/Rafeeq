window.RAFEEQ_SECURITY = {
  escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .split('&').join('&amp;')
      .split('<').join('&lt;')
      .split('>').join('&gt;')
      .split('"').join('&quot;')
      .split("'").join('&#39;');
  },

  processSingleLandscapeImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('يرجى اختيار ملف صورة صالح فقط.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const targetW = 960;
          const targetH = 540;
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          const srcRatio = img.width / img.height;
          const targetRatio = targetW / targetH;
          let sx = 0, sy = 0, sw = img.width, sh = img.height;
          if (srcRatio > targetRatio) {
            sw = img.height * targetRatio;
            sx = (img.width - sw) / 2;
          } else {
            sh = img.width / targetRatio;
            sy = (img.height - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  },

  generateContractSerial(prefix = 'RFQ') {
    const rand = Math.floor(100000 + Math.random() * 900000);
    const stamp = Date.now().toString(36).toUpperCase();
    return `${prefix}-${stamp}-${rand}`;
  },

  requireVerifiedUser(actionLabel) {
    const user = window.RAFEEQ_STATE.currentUser;
    if (!user) {
      window.openAuthModal();
      return false;
    }
    if (user.banned) {
      alert('تم حظر هذا الحساب لمخالفة شروط المنصة.');
      return false;
    }
    if (user.kycStatus !== 'verified' && user.role !== 'admin') {
      alert(`عذراً، إجراء "${actionLabel}" متاح للحسابات الموثقة بالبطاقة وصورة الوجه فقط. سيتم توجيهك لصفحة التوثيق.`);
      window.navigateTo('account', 'verify');
      return false;
    }
    return true;
  }
};
