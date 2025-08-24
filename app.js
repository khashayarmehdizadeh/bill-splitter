// Bill Splitter — نسخه حرفه‌ای تکمیل‌شده
// تمرکز: DOM, رویدادها، اعتبارسنجی، محاسبه، رندر تمیز + افزونه‌ها (localStorage, stepper, میانبرها)

// --- گرفتن المان‌های DOM ---
const form = document.getElementById('bill-form');
const billInput = document.getElementById('bill-amount');
const tipInput = document.getElementById('tip');
const peopleInput = document.getElementById('people');
const resultBox = document.getElementById('result');
const outBill = document.getElementById('out-bill');
const outTip = document.getElementById('out-tip');
const outTotal = document.getElementById('out-total');
const outPerPerson = document.getElementById('out-per-person');
const chips = document.querySelectorAll('.chip');
const incBtn = document.getElementById('inc-people');
const decBtn = document.getElementById('dec-people');

// --- ابزار: نگاشت ارقام فارسی/عربی به لاتین ---
const DIGIT_MAP = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' };
function normalizeDigits(str){
  return String(str).replace(/[۰-۹٠-٩]/g, d => DIGIT_MAP[d] ?? d);
}

/**
 * تبدیل امن رشته به عدد
 * - فاصله و کاما حذف می‌شود
 * - ارقام فارسی/عربی پشتیبانی می‌شود
 */
function toNumber(value){
  if (value === null || value === undefined) return NaN;
  const clean = normalizeDigits(String(value)).replace(/[,\s]/g, '').trim();
  if (clean === '') return NaN;
  const n = parseFloat(clean);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * اعتبارسنجی ورودی‌ها
 * خروجی: { ok, errors }
 */
function validateInputs(billAmount, tip, people){
  const errors = { billAmount:'', tip:'', people:'' };

  if (!Number.isFinite(billAmount) || billAmount < 0){
    errors.billAmount = 'مبلغ معتبر نیست (باید عدد و غیرمنفی باشد).';
  }

  if (!Number.isFinite(tip) || tip < 0 || tip > 100){
    errors.tip = 'درصد انعام باید بین ۰ تا ۱۰۰ باشد.';
  }

  // people باید عدد صحیح >= 1 باشد
  if (!Number.isFinite(people) || people < 1 || !Number.isInteger(Math.round(people))){
    errors.people = 'تعداد افراد باید عدد صحیح و حداقل ۱ باشد.';
  }

  const ok = !errors.billAmount && !errors.tip && !errors.people;
  return { ok, errors };
}

/**
 * محاسبه اعداد
 */
function calculate(billAmount, tipPercent, people){
  const tipAmount = billAmount * (tipPercent / 100);
  const total = billAmount + tipAmount;
  const perPerson = total / people;
  return { bill: billAmount, tipAmount, total, perPerson };
}

/**
 * فرمت پولی تومان
 */
const nfFa = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });
function formatCurrency(n){
  if (!Number.isFinite(n)) return '—';
  // اگر بخش اعشاری خیلی کوچک بود، نمایش نده
  const rounded = Math.round(n * 100) / 100;
  return nfFa.format(rounded) + ' تومان';
}

/**
 * نمایش نتیجه در UI
 */
function renderResult(model){
  outBill.textContent = formatCurrency(model.bill);
  outTip.textContent = formatCurrency(model.tipAmount);
  outTotal.textContent = formatCurrency(model.total);
  outPerPerson.textContent = formatCurrency(model.perPerson);

  resultBox.classList.remove('hidden');
  // انیمیشن ظریف
  requestAnimationFrame(() => {
    resultBox.classList.add('show');
  });
}

/**
 * نمایش/پاک‌کردن پیام‌های خطا
 */
function renderErrors(errors){
  const map = {
    billAmount: billInput,
    tip: tipInput,
    people: peopleInput
  };

  Object.entries(errors).forEach(([key, msg]) => {
    const small = document.querySelector(`.error[data-for="${key}"]`);
    if (small){
      small.textContent = msg || '';
    }
    const input = map[key];
    if (input){
      if (msg) input.classList.add('invalid'); else input.classList.remove('invalid');
    }
  });
}

/** ذخیره و بازیابی در localStorage */
const STORAGE_KEY = 'bill-splitter:last';
function saveState(billAmount, tip, people){
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ billAmount, tip, people }));
  }catch(_){/* ignore */}
}
function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data && typeof data === 'object'){
      return data;
    }
  }catch(_){/* ignore */}
  return null;
}

/** رویدادهای کمکی برای پاک کردن خطا هنگام تایپ */
[billInput, tipInput, peopleInput].forEach(inp => {
  inp.addEventListener('input', () => {
    inp.classList.remove('invalid');
    const key = inp.name;
    const small = document.querySelector(`.error[data-for="${key}"]`);
    if (small) small.textContent = '';
  });
});

// چیپ‌های درصد انعام
chips.forEach(chip => {
  chip.addEventListener('click', () => {
    const v = chip.getAttribute('data-tip');
    tipInput.value = v;
    tipInput.dispatchEvent(new Event('input')); // برای sync
  });
});

// استپر تعداد افراد
incBtn.addEventListener('click', () => {
  const v = Math.max(0, toNumber(peopleInput.value) || 0) + 1;
  peopleInput.value = String(v);
  peopleInput.dispatchEvent(new Event('input'));
});
decBtn.addEventListener('click', () => {
  const cur = toNumber(peopleInput.value) || 1;
  const v = Math.max(1, Math.round(cur) - 1);
  peopleInput.value = String(v);
  peopleInput.dispatchEvent(new Event('input'));
});

// رویداد submit فرم
form.addEventListener('submit', (e) => {
  e.preventDefault();

  const billAmount = toNumber(billInput.value);
  const tip = toNumber(tipInput.value);
  const peopleRaw = toNumber(peopleInput.value);
  const people = Math.round(peopleRaw); // مردم باید صحیح باشند

  const { ok, errors } = validateInputs(billAmount, tip, people);
  if (!ok){
    renderErrors(errors);
    return;
  }

  const model = calculate(billAmount, tip, people);
  renderErrors({ billAmount:'', tip:'', people:'' });
  renderResult(model);
  saveState(billAmount, tip, people);
});

// دکمه reset فرم
form.addEventListener('reset', () => {
  // پاک کردن خروجی و خطاها و مخفی کردن resultBox
  renderErrors({ billAmount:'', tip:'', people:'' });
  outBill.textContent = '—';
  outTip.textContent = '—';
  outTotal.textContent = '—';
  outPerPerson.textContent = '—';
  resultBox.classList.remove('show');
  // کمی تاخیر تا انیمیشن مخفی‌سازی حس بهتری داشته باشد
  setTimeout(() => resultBox.classList.add('hidden'), 150);
});

// میانبرهای صفحه: Enter -> submit , Esc -> reset
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (document.activeElement.tagName === 'INPUT')){
    e.preventDefault();
    form.requestSubmit();
  }else if (e.key === 'Escape'){
    form.reset();
  }
});

// مقداردهی اولیه از localStorage
(function init(){
  const s = loadState();
  if (s){
    billInput.value = s.billAmount ?? '';
    tipInput.value = s.tip ?? '';
    peopleInput.value = s.people ?? '';
  }else{
    peopleInput.value = '2';
    tipInput.value = '10';
  }
})();
