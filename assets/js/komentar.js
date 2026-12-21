(function () {
  var API_URL = "/api/komentar";
  var form = document.getElementById("kmt-form");
  var listEl = document.getElementById("kmt-list");
  var statsEl = document.getElementById("kmt-stats");
  var statusEl = document.getElementById("kmt-status");
  var pesanEl = document.getElementById("kmt-pesan");
  var countEl = document.getElementById("kmt-char-count");
  var submitBtn = document.getElementById("kmt-submit");
  var ratingInput = document.getElementById("kmt-rating");
  var starBtns = document.querySelectorAll(".kmt-star-btn");
  var adminBtn = document.getElementById("kmt-admin-toggle");

  if (!form || !listEl) return;

  var adminPin = "";
  var cachedItems = [];

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initials(name) {
    var parts = String(name || "?").trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || "?").slice(0, 2).toUpperCase();
  }

  function formatTime(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return "Baru saja";
    if (diffSec < 3600) return Math.floor(diffSec / 60) + " menit lalu";
    if (diffSec < 86400) return Math.floor(diffSec / 3600) + " jam lalu";
    try {
      return d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }) + " WIB";
    } catch (e) {
      return iso.slice(0, 10);
    }
  }

  function renderStars(n) {
    var v = Math.max(1, Math.min(5, Number(n) || 5));
    return "★".repeat(v) + "☆".repeat(5 - v);
  }

  function setStatus(type, msg) {
    if (!statusEl) return;
    statusEl.className = "kmt-status " + type;
    statusEl.textContent = msg;
  }

  function paintRating(val) {
    var v = Math.max(1, Math.min(5, Number(val) || 5));
    if (ratingInput) ratingInput.value = String(v);
    starBtns.forEach(function (btn) {
      var sv = Number(btn.getAttribute("data-val"));
      btn.classList.toggle("active", sv <= v);
      btn.setAttribute("aria-pressed", sv === v ? "true" : "false");
    });
  }

  starBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      paintRating(btn.getAttribute("data-val"));
    });
  });
  paintRating(5);

  if (pesanEl && countEl) {
    pesanEl.addEventListener("input", function () {
      countEl.textContent = pesanEl.value.length + " / 1000";
    });
  }

  function renderList(items, total, avg) {
    cachedItems = items || [];
    if (statsEl) {
      var t = Number(total || cachedItems.length || 0);
      var a = Number(avg || 0);
      statsEl.innerHTML =
        '<span class="kmt-stat-pill">💬 ' + t + " Masukan</span>" +
        (t > 0 ? '<span class="kmt-stat-pill">★ ' + a.toFixed(1) + " / 5</span>" : "");
    }

    if (!cachedItems.length) {
      listEl.innerHTML =
        '<div class="kmt-empty">Belum ada komentar atau saran. Jadilah yang pertama memberikan masukan untuk Methodist-11! ✨</div>';
      return;
    }

    listEl.innerHTML = cachedItems
      .map(function (it) {
        var delHtml = adminPin
          ? '<button type="button" class="kmt-del-btn" data-del-id="' + Number(it.id) + '">Hapus</button>'
          : "";
        return (
          '<article class="kmt-item">' +
          '<div class="kmt-item-top">' +
          '<div class="kmt-author">' +
          '<div class="kmt-avatar">' + esc(initials(it.nama)) + "</div>" +
          "<div>" +
          '<div class="kmt-name">' + esc(it.nama) + "</div>" +
          '<div class="kmt-meta">' +
          "<span>" + esc(it.peran || "Orang Tua / Wali") + "</span>" +
          '<span>•</span><span class="kmt-cat">' + esc(it.kategori || "Saran") + "</span>" +
          "<span>•</span><span>" + esc(formatTime(it.created_at)) + "</span>" +
          "</div>" +
          "</div>" +
          "</div>" +
          '<div class="kmt-item-stars" aria-label="Penilaian ' + Number(it.rating || 5) + ' dari 5">' +
          renderStars(it.rating) +
          "</div>" +
          "</div>" +
          '<div class="kmt-msg">' + esc(it.pesan) + "</div>" +
          delHtml +
          "</article>"
        );
      })
      .join("");

    if (adminPin) {
      listEl.querySelectorAll("[data-del-id]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-del-id");
          if (!confirm("Sembunyikan komentar ini?")) return;
          fetch(API_URL + "/" + id, {
            method: "DELETE",
            headers: { "X-Admin-Pin": adminPin },
          })
            .then(function (r) { return r.json(); })
            .then(function (res) {
              if (res && res.ok) {
                loadComments();
              } else {
                alert((res && res.message) || "PIN Admin salah.");
                adminPin = "";
              }
            })
            .catch(function () { alert("Gagal menghapus komentar."); });
        });
      });
    }
  }

  function loadComments() {
    fetch(API_URL, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok) {
          renderList(data.items || [], data.total, data.avg_rating);
        } else {
          listEl.innerHTML = '<div class="kmt-empty">Gagal memuat daftar komentar.</div>';
        }
      })
      .catch(function () {
        listEl.innerHTML = '<div class="kmt-empty">Tidak dapat terhubung ke server komentar saat ini.</div>';
      });
  }

  if (adminBtn) {
    adminBtn.addEventListener("click", function () {
      if (adminPin) {
        adminPin = "";
        adminBtn.textContent = "Kelola";
        loadComments();
        return;
      }
      var pin = prompt("Masukkan PIN Admin untuk moderasi komentar:");
      if (pin && pin.trim()) {
        adminPin = pin.trim();
        adminBtn.textContent = "Selesai Kelola";
        renderList(cachedItems, cachedItems.length, 0);
        loadComments();
      }
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var nama = (document.getElementById("kmt-nama").value || "").trim();
    var peran = (document.getElementById("kmt-peran").value || "Orang Tua / Wali").trim();
    var kategori = (document.getElementById("kmt-kategori").value || "Saran").trim();
    var rating = Number((ratingInput && ratingInput.value) || 5);
    var pesan = (pesanEl && pesanEl.value || "").trim();
    var hp = (document.getElementById("kmt-website").value || "").trim();

    if (nama.length < 2) {
      setStatus("err", "Mohon isi nama minimal 2 karakter.");
      return;
    }
    if (pesan.length < 5) {
      setStatus("err", "Mohon tulis komentar atau saran minimal 5 karakter.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Mengirim...";
    if (statusEl) statusEl.style.display = "none";

    fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nama: nama,
        peran: peran,
        kategori: kategori,
        rating: rating,
        pesan: pesan,
        website: hp,
      }),
    })
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, data: j }; }); })
      .then(function (res) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Kirim Komentar & Saran";
        if (res.data && res.data.ok) {
          setStatus("ok", res.data.message || "Terima kasih! Masukan Anda berhasil dikirim.");
          form.reset();
          paintRating(5);
          if (countEl) countEl.textContent = "0 / 1000";
          loadComments();
        } else {
          setStatus("err", (res.data && res.data.message) || "Gagal mengirim komentar.");
        }
      })
      .catch(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = "Kirim Komentar & Saran";
        setStatus("err", "Koneksi gagal. Silakan coba lagi.");
      });
  });

  loadComments();
})();
