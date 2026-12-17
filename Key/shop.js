"use strict";

(() => {
  const form = document.getElementById("trade-form");
  const quantity = document.getElementById("quantity");
  const limit = Number(quantity.dataset.limit);
  const decrease = document.getElementById("decrease");
  const increase = document.getElementById("increase");
  const review = document.getElementById("review");
  const total = document.getElementById("total");
  const totalLabel = document.getElementById("total-label");
  const error = document.getElementById("quantity-error");
  const modes = Array.from(form.querySelectorAll('input[name="side"]'));
  const presets = Array.from(form.querySelectorAll("[data-count]"));
  const dialog = document.getElementById("order");
  const title = document.getElementById("order-title");
  const note = document.getElementById("order-note");
  const action = document.getElementById("order-action");
  const mark = document.getElementById("success-mark");
  const money = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const plurals = new Intl.PluralRules("ru-RU");
  const keyWords = { one: "ключ", few: "ключа", many: "ключей", other: "ключа" };
  const copy = {
    buy: { verb: "Купить", total: "Вы заплатите", review: "Проверка покупки", done: "Покупка проверена" },
    sell: { verb: "Продать", total: "Вы получите", review: "Проверка продажи", done: "Продажа проверена" }
  };
  let order = null;
  let confirmed = false;

  function amount(cents) {
    return money.format(cents / 100);
  }

  function countValue() {
    const raw = quantity.value.trim();
    if (!/^[0-9]+$/.test(raw)) return null;
    const count = Number(raw);
    return Number.isSafeInteger(count) && count >= 1 && count <= limit ? count : null;
  }

  function getQuote() {
    const side = modes.find(input => input.checked);
    return { terms: copy[side.value], rate: Number(side.dataset.cents), count: countValue() };
  }

  function render() {
    const { terms, rate, count } = getQuote();
    const invalid = count === null;
    quantity.setAttribute("aria-invalid", String(invalid));
    const message = invalid ? `Введите целое число от 1 до ${limit}.` : "";
    if (error.textContent !== message) error.textContent = message;
    decrease.disabled = invalid || count === 1;
    increase.disabled = invalid || count === limit;
    review.disabled = invalid;
    totalLabel.textContent = terms.total;
    total.textContent = invalid ? "—" : amount(rate * count);
    review.textContent = invalid ? terms.verb : `${terms.verb} ${count} ${keyWords[plurals.select(count)]}`;
    for (const button of presets) {
      button.setAttribute("aria-pressed", String(count === Number(button.dataset.count)));
    }
  }

  function setCount(count) {
    quantity.value = String(count);
    render();
  }

  function step(delta) {
    const count = countValue();
    if (count !== null) setCount(Math.max(1, Math.min(limit, count + delta)));
  }

  for (const mode of modes) {
    mode.closest("label").querySelector("[data-price]").textContent = amount(Number(mode.dataset.cents));
    mode.addEventListener("change", render);
  }
  document.getElementById("quantity-range").textContent = `1–${limit} шт.`;
  quantity.addEventListener("input", render);
  quantity.addEventListener("blur", () => {
    const count = countValue();
    if (count !== null && quantity.value !== String(count)) setCount(count);
  });
  quantity.addEventListener("keydown", event => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      step(event.key === "ArrowUp" ? 1 : -1);
    }
  });
  decrease.addEventListener("click", () => step(-1));
  increase.addEventListener("click", () => step(1));
  for (const button of presets) {
    button.addEventListener("click", () => setCount(Number(button.dataset.count)));
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const quote = getQuote();
    if (quote.count === null || dialog.open) return;
    order = quote;
    confirmed = false;
    mark.hidden = true;
    title.textContent = order.terms.review;
    note.textContent = "Демосделка без оплаты и передачи ключей.";
    document.getElementById("receipt-count").textContent = `${order.count} шт.`;
    document.getElementById("receipt-rate").textContent = `${amount(order.rate)} USDT`;
    document.getElementById("receipt-label").textContent = order.terms.total;
    document.getElementById("receipt-total").textContent = `${amount(order.rate * order.count)} USDT`;
    action.textContent = "Подтвердить в демо";
    dialog.showModal();
    title.focus();
    document.dispatchEvent(new Event("key:dialogchange"));
  });

  action.addEventListener("click", () => {
    if (!order) return;
    if (confirmed) {
      dialog.close();
      return;
    }
    confirmed = true;
    mark.hidden = false;
    title.textContent = order.terms.done;
    note.textContent = "Расчёт подтверждён в деморежиме.";
    action.textContent = "Готово";
    title.focus();
  });
  document.getElementById("close-order").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    order = null;
    review.focus({ preventScroll: true });
    document.dispatchEvent(new Event("key:dialogchange"));
  });
  render();
})();
