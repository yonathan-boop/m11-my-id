(function () {
  var API_URL = "/api/komentar";
  var form = document.getElementById("kmt-form");
  var listEl = document.getElementById("kmt-list");
  var statsEl = document.getElementById("kmt-stats");
  var statusEl = document.getElementById("kmt-status");
  var pesanEl = document.getElementById("kmt-pesan");
  var pesanLabel = document.getElementById("kmt-pesan-label");
  var countEl = document.getElementById("kmt-char-count");
  var submitBtn = document.getElementById("kmt-submit");
  var ratingWrap = document.getElementById("kmt-rating-wrap");
  var ratingInput = document.getElementById("kmt-rating");
  var kategoriInput = document.getElementById("kmt-kategori");
  var starBtns = document.querySelectorAll(".kmt-star-btn");
  var formTabs = document.querySelectorAll("[data-form-tab]");
  var listTabs = document.querySelectorAll("[data-list-tab]");
  var adminBtn = document.getElementById("kmt-admin-toggle");

  if (!form || !listEl) return;

  var adminPin = "";
  var allItems = [];
  var avgRating = 0;
  var activeFormTab = "Pertanyaan";
  var activeListTab = "Pertanyaan";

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
      return (
        d.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }) + " WIB"
      );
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

  function switchFormTab(tab) {
    activeFormTab = tab;
    if (kategoriInput) kategoriInput.value = tab;
    formTabs.forEach(function (btn) {
      var isAct = btn.getAttribute("data-form-tab") === tab;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
    });

    // Bintang HANYA tampil untuk Penilaian
    if (ratingWrap) {
      ratingWrap.hidden = tab !== "Penilaian";
    }

    if (tab === "Pertanyaan") {
      if (pesanLabel) pesanLabel.textContent = "Pertanyaan Anda *";
      if (pesanEl) pesanEl.placeholder = "Tulis pertanyaan seputar PPDB, kegiatan sekolah, atau informasi lainnya...";
      if (submitBtn) submitBtn.textContent = "Kirim Pertanyaan";
    } else if (tab === "Penilaian") {
      if (pesanLabel) pesanLabel.textContent = "Ulasan / Penilaian *";
      if (pesanEl) pesanEl.placeholder = "Bagikan pengalaman atau penilaian Anda terhadap Methodist-11 Medan...";
      if (submitBtn) submitBtn.textContent = "Kirim Penilaian";
    } else {
      if (pesanLabel) pesanLabel.textContent = "Saran & Masukan *";
      if (pesanEl) pesanEl.placeholder = "Tulis saran atau masukan membangun untuk sekolah...";
      if (submitBtn) submitBtn.textContent = "Kirim Saran";
    }
  }

  function switchListTab(tab) {
    activeListTab = tab;
    listTabs.forEach(function (btn) {
      var isAct = btn.getAttribute("data-list-tab") === tab;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
    });
    renderList();
  }

  formTabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      switchFormTab(btn.getAttribute("data-form-tab"));
    });
  });

  listTabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      switchListTab(btn.getAttribute("data-list-tab"));
    });
  });

  starBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      paintRating(btn.getAttribute("data-val"));
    });
  });

  paintRating(5);
  switchFormTab("Pertanyaan");

  if (pesanEl && countEl) {
    pesanEl.addEventListener("input", function () {
      countEl.textContent = pesanEl.value.length + " / 1000";
    });
  }

  function updateTabCounts() {
    var counts = { Pertanyaan: 0, Penilaian: 0, Saran: 0 };
    allItems.forEach(function (it) {
      if (counts[it.kategori] !== undefined) counts[it.kategori]++;
    });
    ["Pertanyaan", "Penilaian", "Saran"].forEach(function (k) {
      var el = document.getElementById("kmt-cnt-" + k);
      if (el) el.textContent = String(counts[k]);
    });
  }

  function renderList() {
    updateTabCounts();
    var filtered = allItems.filter(function (it) {
      return it.kategori === activeListTab;
    });

    if (statsEl) {
      if (activeListTab === "Penilaian") {
        statsEl.innerHTML =
          '<span class="kmt-stat-pill">⭐ ' +
          (filtered.length > 0 ? avgRating.toFixed(1) + " / 5" : "Belum ada") +
          " (" +
          filtered.length +
          " ulasan)</span>";
      } else if (activeListTab === "Pertanyaan") {
        var answered = filtered.filter(function (x) { return Boolean(x.balasan_admin); }).length;
        statsEl.innerHTML =
          '<span class="kmt-stat-pill">❓ ' + filtered.length + " Pertanyaan</span>" +
          (filtered.length > 0 ? '<span class="kmt-stat-pill">✓ ' + answered + " Dijawab</span>" : "");
      } else {
        statsEl.innerHTML = '<span class="kmt-stat-pill">💡 ' + filtered.length + " Saran</span>";
      }
    }

    if (!filtered.length) {
      var emptyMsg = {
        Pertanyaan: "Belum ada pertanyaan. Punya pertanyaan seputar sekolah atau PPDB? Tanyakan di samping!",
        Penilaian: "Belum ada penilaian. Jadilah yang pertama memberikan ulasan untuk Methodist-11! ⭐",
        Saran: "Belum ada saran atau masukan. Masukan Anda sangat berarti bagi kemajuan sekolah! 💡",
      };
      listEl.innerHTML = '<div class="kmt-empty">' + emptyMsg[activeListTab] + "</div>";
      return;
    }

    listEl.innerHTML = filtered
      .map(function (it) {
        var rightBadge = "";
        if (it.kategori === "Penilaian" && Number(it.rating) > 0) {
          rightBadge =
            '<div class="kmt-item-stars" aria-label="Penilaian ' +
            Number(it.rating) +
            ' dari 5">' +
            renderStars(it.rating) +
            "</div>";
        } else if (it.kategori === "Pertanyaan") {
          rightBadge = it.balasan_admin
            ? '<span class="kmt-q-badge answered">✓ Dijawab</span>'
            : '<span class="kmt-q-badge pending">Menunggu Balasan</span>';
        }

        var replyHtml = "";
        if (it.balasan_admin) {
          replyHtml =
            '<div class="kmt-reply-box">' +
            '<div class="kmt-reply-head">' +
            "<span>🏛️ Balasan Resmi Admin Methodist-11</span>" +
            '<span class="kmt-reply-time">' + esc(formatTime(it.balasan_at)) + "</span>" +
            "</div>" +
            '<div class="kmt-reply-text">' + esc(it.balasan_admin) + "</div>" +
            "</div>";
        }

        var adminControls = "";
        if (adminPin) {
          adminControls =
            '<div class="kmt-admin-bar">' +
            '<button type="button" class="kmt-reply-btn" data-reply-id="' + Number(it.id) + '">' +
            (it.balasan_admin ? "✏️ Edit Balasan" : "💬 Balas (Admin)") +
            "</button>" +
            '<button type="button" class="kmt-del-btn" data-del-id="' + Number(it.id) + '">🗑️ Hapus</button>' +
            "</div>" +
            '<div class="kmt-reply-editor" id="kmt-editor-' + Number(it.id) + '" hidden>' +
            '<textarea id="kmt-editor-txt-' + Number(it.id) + '" placeholder="Tulis balasan resmi dari Admin Methodist-11...">' +
            esc(it.balasan_admin || "") +
            "</textarea>" +
            '<div class="kmt-reply-editor-actions">' +
            '<button type="button" class="kmt-reply-save" data-save-reply="' + Number(it.id) + '">Simpan Balasan</button>' +
            '<button type="button" class="kmt-reply-cancel" data-cancel-reply="' + Number(it.id) + '">Batal</button>' +
            "</div>" +
            "</div>";
        }

        return (
          '<article class="kmt-item">' +
          '<div class="kmt-item-top">' +
          '<div class="kmt-author">' +
          '<div class="kmt-avatar">' + esc(initials(it.nama)) + "</div>" +
          "<div>" +
          '<div class="kmt-name">' + esc(it.nama) + "</div>" +
          '<div class="kmt-meta">' +
          "<span>" + esc(it.peran || "Orang Tua / Wali") + "</span>" +
          "<span>•</span><span>" + esc(formatTime(it.created_at)) + "</span>" +
          "</div>" +
          "</div>" +
          "</div>" +
          rightBadge +
          "</div>" +
          '<div class="kmt-msg">' + esc(it.pesan) + "</div>" +
          replyHtml +
          adminControls +
          "</article>"
        );
      })
      .join("");

    if (adminPin) {
      listEl.querySelectorAll("[data-reply-id]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-reply-id");
          var ed = document.getElementById("kmt-editor-" + id);
          if (ed) {
            ed.hidden = !ed.hidden;
            if (!ed.hidden) {
              var ta = document.getElementById("kmt-editor-txt-" + id);
              if (ta) ta.focus();
            }
          }
        });
      });

      listEl.querySelectorAll("[data-cancel-reply]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-cancel-reply");
          var ed = document.getElementById("kmt-editor-" + id);
          if (ed) ed.hidden = true;
        });
      });

      listEl.querySelectorAll("[data-save-reply]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-save-reply");
          var ta = document.getElementById("kmt-editor-txt-" + id);
          var text = (ta && ta.value || "").trim();
          btn.disabled = true;
          btn.textContent = "Menyimpan...";
          fetch(API_URL + "/" + id + "/reply", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Admin-Pin": adminPin,
            },
            body: JSON.stringify({ balasan: text }),
          })
            .then(function (r) { return r.json(); })
            .then(function (res) {
              if (res && res.ok) {
                loadComments();
              } else {
                alert((res && res.message) || "Gagal menyimpan balasan.");
                btn.disabled = false;
                btn.textContent = "Simpan Balasan";
              }
            })
            .catch(function () {
              alert("Koneksi gagal saat menyimpan balasan.");
              btn.disabled = false;
              btn.textContent = "Simpan Balasan";
            });
        });
      });

      listEl.querySelectorAll("[data-del-id]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-del-id");
          if (!confirm("Sembunyikan item ini dari halaman publik?")) return;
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
              }
            })
            .catch(function () { alert("Gagal menghapus item."); });
        });
      });
    }
  }

  function loadComments() {
    fetch(API_URL, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok) {
          allItems = data.items || [];
          avgRating = Number(data.avg_rating || 0);
          renderList();
        } else {
          listEl.innerHTML = '<div class="kmt-empty">Gagal memuat data.</div>';
        }
      })
      .catch(function () {
        listEl.innerHTML = '<div class="kmt-empty">Tidak dapat terhubung ke server saat ini.</div>';
      });
  }

  if (adminBtn) {
    adminBtn.addEventListener("click", function () {
      if (adminPin) {
        adminPin = "";
        adminBtn.textContent = "Kelola";
        adminBtn.classList.remove("active");
        renderList();
        return;
      }
      var pin = prompt("Masukkan PIN Admin untuk membalas & mengelola:");
      if (!pin || !pin.trim()) return;
      var candidate = pin.trim();
      fetch(API_URL + "/verify-admin", {
        method: "POST",
        headers: { "X-Admin-Pin": candidate },
      })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (res && res.ok) {
            adminPin = candidate;
            adminBtn.textContent = "✓ Mode Admin (Keluar)";
            adminBtn.classList.add("active");
            renderList();
          } else {
            alert((res && res.message) || "PIN Admin salah.");
          }
        })
        .catch(function () { alert("Gagal memverifikasi PIN Admin."); });
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var nama = (document.getElementById("kmt-nama").value || "").trim();
    var peran = (document.getElementById("kmt-peran").value || "Orang Tua / Wali").trim();
    var kategori = activeFormTab;
    var rating = kategori === "Penilaian" ? Number((ratingInput && ratingInput.value) || 5) : 0;
    var pesan = (pesanEl && pesanEl.value || "").trim();
    var hp = (document.getElementById("kmt-website").value || "").trim();

    if (nama.length < 2) {
      setStatus("err", "Mohon isi nama minimal 2 karakter.");
      return;
    }
    if (pesan.length < 5) {
      setStatus("err", "Mohon tulis pesan minimal 5 karakter.");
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
        switchFormTab(activeFormTab);
        if (res.data && res.data.ok) {
          setStatus("ok", res.data.message || "Berhasil dikirim!");
          form.reset();
          paintRating(5);
          if (countEl) countEl.textContent = "0 / 1000";
          switchListTab(kategori);
          loadComments();
        } else {
          setStatus("err", (res.data && res.data.message) || "Gagal mengirim.");
        }
      })
      .catch(function () {
        submitBtn.disabled = false;
        switchFormTab(activeFormTab);
        setStatus("err", "Koneksi gagal. Silakan coba lagi.");
      });
  });

  loadComments();
})();
