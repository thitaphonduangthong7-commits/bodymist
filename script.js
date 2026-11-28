/* =========================================================
   Body Scent — shared script (all pages)
   Each section runs only if its elements exist on the page.
   ========================================================= */

var APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbxf04drYBGTLWWH0fUEKsaQmwMDVrRQ1rc4bMmW6iBQIceNpO3tnU0qYNcqct5aic2Jbg/exec";

var ORDERS_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vTPVlyXZDgtbvcEP59Z8PRmjd6lEic8fhTVAapBOMZg9oM3GiUlxd6Lih8p5rx8aF2sSGCqc8VdYcUt/pub?gid=0&single=true&output=csv";

var MOODS = [
  { key: "all", label: "ทั้งหมด" },
  { key: "fresh", label: "Fresh" },
  { key: "sweet", label: "Sweet" },
  { key: "confident", label: "Confident" },
  { key: "romance", label: "Romance" }
];

document.addEventListener("DOMContentLoaded", function () {
  initProductPage();
  initOrderPage();
  initAdminPage();
});

/* ---------------------------------------------------------
   1) product.html — load products.json, cards + mood filter
   --------------------------------------------------------- */
function initProductPage() {
  var filterBar = document.getElementById("filter-bar");
  var list = document.getElementById("product-list");
  if (!filterBar || !list) return;

  var products = [];
  var currentMood = "all";

  // Read ?mood=xxx (only accept known moods)
  var params = new URLSearchParams(window.location.search);
  var moodParam = (params.get("mood") || "").toLowerCase();
  if (MOODS.some(function (m) { return m.key === moodParam; })) {
    currentMood = moodParam;
  }

  renderFilterBar();

  fetch("products.json")
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      products = data;
      renderProducts();
    })
    .catch(function (error) {
      console.error(error);
      list.innerHTML = "";
      list.appendChild(makeEmptyState("โหลดข้อมูลสินค้าไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง"));
    });

  function renderFilterBar() {
    filterBar.innerHTML = "";
    MOODS.forEach(function (m) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-btn" + (m.key === currentMood ? " active" : "");
      btn.setAttribute("data-mood", m.key);
      btn.setAttribute("aria-pressed", m.key === currentMood ? "true" : "false");
      btn.textContent = m.label;
      btn.addEventListener("click", function () {
        currentMood = m.key;
        updateActiveButton();
        renderProducts();
      });
      filterBar.appendChild(btn);
    });
  }

  function updateActiveButton() {
    var buttons = filterBar.querySelectorAll(".filter-btn");
    buttons.forEach(function (b) {
      var active = b.getAttribute("data-mood") === currentMood;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function renderProducts() {
    list.innerHTML = "";
    var shown = products.filter(function (p) {
      return currentMood === "all" || p.mood === currentMood;
    });

    if (shown.length === 0) {
      list.appendChild(makeEmptyState("ยังไม่มีสินค้าในหมวดนี้"));
      return;
    }

    shown.forEach(function (p) {
      list.appendChild(makeCard(p));
    });
  }

  function makeCard(p) {
    var itemName = p.size ? p.name + " " + p.size : p.name;
    var moodLabel = moodLabelOf(p.mood);

    var card = document.createElement("article");
    card.className = "product-card";
    card.setAttribute("data-mood", p.mood);

    var img = document.createElement("img");
    img.className = "product-image";
    img.src = p.image;
    img.alt = itemName;
    img.loading = "lazy";

    var body = document.createElement("div");
    body.className = "product-body";

    var mood = document.createElement("div");
    mood.className = "product-mood";
    var dot = document.createElement("span");
    dot.className = "mood-dot mood-" + p.mood;
    mood.appendChild(dot);
    mood.appendChild(document.createTextNode(moodLabel));

    var title = document.createElement("h3");
    title.textContent = p.name;

    body.appendChild(mood);
    body.appendChild(title);

    if (p.size) {
      var size = document.createElement("div");
      size.className = "product-size";
      size.textContent = p.size;
      body.appendChild(size);
    }

    var price = document.createElement("div");
    price.className = "product-price";
    price.textContent = Number(p.price).toLocaleString("th-TH") + " บาท";

    var order = document.createElement("a");
    order.className = "order-btn";
    order.textContent = "สั่งซื้อ";
    order.href =
      "order.html?item=" + encodeURIComponent(itemName) +
      "&price=" + encodeURIComponent(p.price);

    body.appendChild(price);
    body.appendChild(order);

    card.appendChild(img);
    card.appendChild(body);
    return card;
  }

  function moodLabelOf(key) {
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i].key === key) return MOODS[i].label;
    }
    return key;
  }

  function makeEmptyState(text) {
    var div = document.createElement("div");
    div.className = "empty-state";
    div.textContent = text;
    return div;
  }
}

/* ---------------------------------------------------------
   2) order.html — prefill from URL, submit to Apps Script
   --------------------------------------------------------- */
function initOrderPage() {
  var form = document.getElementById("orderForm");
  if (!form) return;

  var itemsField = document.getElementById("items");
  var totalField = document.getElementById("total");

  // Prefill items + total from ?item=...&price=...
  var params = new URLSearchParams(window.location.search);
  var item = params.get("item");
  var price = params.get("price");

  if (item && itemsField) itemsField.value = item;
  if (price && totalField) totalField.value = price;

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var payload = {
      customerName: valueOf("customerName"),
      contact: valueOf("contact"),
      items: valueOf("items"),
      total: valueOf("total"),
      note: valueOf("note")
    };

    var submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    fetch(APPS_SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    })
    .then(() => { window.location.href = 'thankyou.html'; })
    .catch(error => {
      console.error(error);
      alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      if (submitBtn) submitBtn.disabled = false;
    });
  });

  function valueOf(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }
}

/* ---------------------------------------------------------
   3) admin.html — read published CSV, show newest first
   --------------------------------------------------------- */
function initAdminPage() {
  var tbody = document.querySelector("#ordersTable tbody");
  if (!tbody) return;

  showMessage("กำลังโหลดข้อมูล...");

  fetch(ORDERS_CSV_URL)
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.text();
    })
    .then(function (text) {
      var rows = parseCSV(text);

      // Drop header row, drop fully empty rows
      rows = rows.slice(1).filter(function (r) {
        return r.some(function (cell) { return cell.trim() !== ""; });
      });

      // Sheet appends new orders at the bottom → newest first
      rows.reverse();

      if (rows.length === 0) {
        showMessage("ยังไม่มีรายการสั่งซื้อ");
        return;
      }

      tbody.innerHTML = "";
      rows.forEach(function (r) {
        var tr = document.createElement("tr");
        for (var i = 0; i < 6; i++) {
          var td = document.createElement("td");
          td.textContent = r[i] !== undefined ? r[i] : "";
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
    })
    .catch(function (error) {
      console.error(error);
      showMessage("โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง");
    });

  function showMessage(text) {
    tbody.innerHTML = "";
    var tr = document.createElement("tr");
    var td = document.createElement("td");
    td.colSpan = 6;
    td.textContent = text;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }
}

/* Minimal CSV parser: quoted fields, "" escapes, commas and
   line breaks inside quotes, CRLF / LF line endings. */
function parseCSV(text) {
  var rows = [];
  var row = [];
  var field = "";
  var inQuotes = false;

  // Strip BOM if present
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  for (var i = 0; i < text.length; i++) {
    var ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  // Last field/row without trailing newline
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}
