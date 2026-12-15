(() => {
  let state = null;
  let activeTab = "rooms"; // "rooms" | "buses"
  let activeFilter = "ALL";
  let poolSearchQuery = "";
  let globalFindQuery = "";
  let selectedPersonId = null;
  let dragPayload = null; // { personId, fromType, fromId }
  const undoStack = [];

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  function cloneState(s) {
    return JSON.parse(JSON.stringify(s));
  }

  function pushUndo() {
    if (!state) return;
    undoStack.push(cloneState(state));
    if (undoStack.length > 40) undoStack.shift();
    $("btnUndo").disabled = undoStack.length === 0;
  }

  const STORAGE_KEY = "m11_retreat_2027_kamar_bus_v2";

  function saveToServer() {
    const badge = $("saveStatus");
    if (!state) return;
    try {
      const now = new Date();
      state.updatedAt = now.toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      badge.className = "save-badge saved";
      const hhmmss = now.toTimeString().slice(0, 8);
      badge.textContent = `Tersimpan (${hhmmss})`;
    } catch (err) {
      badge.className = "save-badge error";
      badge.textContent = "Gagal simpan lokal!";
      showToast("Penyimpanan browser penuh/terkunci. Gunakan tombol Backup (.json): " + err.message);
    }
  }

  function personMap() {
    const m = new Map();
    for (const p of state.participants) m.set(p.id, p);
    return m;
  }

  function getRoomAssignments() {
    const assigned = new Map(); // personId -> room
    for (const r of state.rooms) {
      for (const pid of r.members) assigned.set(pid, r);
    }
    return assigned;
  }

  function getBusAssignments() {
    const assigned = new Map(); // personId -> bus
    for (const b of state.buses) {
      for (const pid of b.members) assigned.set(pid, b);
    }
    return assigned;
  }

  function removeFromAllContainers(personId, mode) {
    if (mode === "rooms") {
      for (const r of state.rooms) {
        r.members = r.members.filter((id) => id !== personId);
      }
    } else {
      for (const b of state.buses) {
        b.members = b.members.filter((id) => id !== personId);
      }
    }
  }

  function assignPerson(personId, targetType, targetId, commit = true) {
    if (targetType === "room") {
      const rm = state.rooms.find((r) => r.id === targetId);
      if (rm && !rm.gender) {
        showToast(`Pilih dulu Putra (L) atau Putri (P) pada Kamar ${rm.number}!`);
        const el = document.querySelector(`.room-card[data-room-id="${rm.id}"]`);
        if (el) {
          el.classList.remove("pulse-warn");
          void el.offsetWidth;
          el.classList.add("pulse-warn");
        }
        return;
      }
      if (rm && !rm.members.includes(personId)) {
        const maxCap = Math.min(3, Number(rm.capacity || 3));
        if (rm.members.length >= maxCap) {
          showToast(`Kamar ${rm.number} sudah penuh (maksimal ${maxCap} orang)!`);
          const el = document.querySelector(`.room-card[data-room-id="${rm.id}"]`);
          if (el) {
            el.classList.remove("pulse-warn");
            void el.offsetWidth;
            el.classList.add("pulse-warn");
          }
          return;
        }
      }
    }
    if (commit) pushUndo();
    if (targetType === "pool") {
      removeFromAllContainers(personId, activeTab);
    } else if (targetType === "room") {
      removeFromAllContainers(personId, "rooms");
      const rm = state.rooms.find((r) => r.id === targetId);
      if (rm && !rm.members.includes(personId)) rm.members.push(personId);
    } else if (targetType === "bus") {
      removeFromAllContainers(personId, "buses");
      const bus = state.buses.find((b) => b.id === targetId);
      if (bus && !bus.members.includes(personId)) bus.members.push(personId);
    }
    if (selectedPersonId === personId) selectedPersonId = null;
    if (commit) {
      render();
      saveToServer();
    }
  }

  function matchesFilter(p) {
    if (activeFilter === "MURID" && p.category !== "Murid") return false;
    if (activeFilter === "GURU" && p.category !== "Guru/Panitia") return false;
    if (activeFilter === "NCO" && p.category !== "NCO") return false;
    if (activeFilter === "CNCO" && p.category !== "CNCO") return false;
    if (activeFilter === "L" && p.gender !== "L") return false;
    if (activeFilter === "P" && p.gender !== "P") return false;
    if (["6A", "6B", "9A", "9B"].includes(activeFilter) && p.className !== activeFilter) return false;
    if (poolSearchQuery.trim()) {
      const q = poolSearchQuery.trim().toLowerCase();
      const hay = `${p.name} ${p.className} ${p.role} ${p.kelompok}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function renderSummary() {
    const pAll = state.participants;
    const totalL = pAll.filter((p) => p.gender === "L").length;
    const totalP = pAll.filter((p) => p.gender === "P").length;
    const muridCount = pAll.filter((p) => p.category === "Murid").length;
    const staffCount = pAll.filter((p) => p.category !== "Murid").length;

    const assignedMap = activeTab === "rooms" ? getRoomAssignments() : getBusAssignments();
    const assignedCount = assignedMap.size;
    const unassignedCount = pAll.length - assignedCount;

    let extraChips = "";
    if (activeTab === "rooms") {
      const slotL = state.rooms.filter((r) => r.gender === "L").reduce((a, r) => a + Number(r.capacity || 0), 0);
      const slotP = state.rooms.filter((r) => r.gender === "P").reduce((a, r) => a + Number(r.capacity || 0), 0);
      const unsetRooms = state.rooms.filter((r) => !r.gender).length;
      const clsL = slotL < totalL ? "danger" : "ok";
      const clsP = slotP < totalP ? "danger" : "ok";
      extraChips = `
        <span class="stat-chip ${clsL}">Slot Putra (L): ${slotL} / ${totalL} org</span>
        <span class="stat-chip ${clsP}">Slot Putri (P): ${slotP} / ${totalP} org</span>
        ${unsetRooms > 0 ? `<span class="stat-chip warn">Belum diset L/P: <b>${unsetRooms} kamar</b></span>` : ""}
      `;
    } else {
      const totalBusCap = state.buses.reduce((a, b) => a + Number(b.capacity || 0), 0);
      const clsBus = totalBusCap < pAll.length ? "danger" : "ok";
      extraChips = `
        <span class="stat-chip ${clsBus}">Kapasitas 3 Bus: ${totalBusCap} kursi (Peserta ${pAll.length} org)</span>
      `;
    }

    $("summaryRibbon").innerHTML = `
      <span class="stat-chip">Total Peserta: <b>${pAll.length}</b> (${muridCount} Murid + ${staffCount} Guru/Panitia/NCO/CNCO)</span>
      <span class="stat-chip ok">Sudah Masuk: <b>${assignedCount}</b></span>
      <span class="stat-chip ${unassignedCount > 0 ? "warn" : "ok"}">Belum Masuk: <b>${unassignedCount}</b></span>
      ${extraChips}
    `;
  }

  function renderFilterPills() {
    const defs = [
      ["ALL", "Semua"],
      ["MURID", "Murid"],
      ["GURU", "Guru/Panitia"],
      ["NCO", "NCO"],
      ["CNCO", "CNCO"],
      ["L", "Putra (L)"],
      ["P", "Putri (P)"],
      ["6A", "6A"],
      ["6B", "6B"],
      ["9A", "9A"],
      ["9B", "9B"],
    ];
    $("filterPills").innerHTML = defs
      .map(([k, lbl]) => `<button class="filter-pill ${activeFilter === k ? "active" : ""}" data-filter="${k}">${lbl}</button>`)
      .join("");
  }

  function renderSidebar() {
    const assignedMap = activeTab === "rooms" ? getRoomAssignments() : getBusAssignments();
    const unassigned = state.participants.filter((p) => !assignedMap.has(p.id));
    const filtered = unassigned.filter(matchesFilter);

    $("poolTitle").textContent =
      (activeTab === "rooms" ? "Belum Masuk Kamar" : "Belum Masuk Bus") + ` (${unassigned.length} org)`;

    if (activeTab === "buses") {
      $("busQuickBar").classList.remove("hidden");
      $("roomQuickBar").classList.add("hidden");
      const klps = Array.from(new Set(state.participants.map((p) => p.kelompok).filter(Boolean)));
      const prevVal = $("kelompokSelect").value;
      $("kelompokSelect").innerHTML = klps
        .map((k) => {
          const rem = unassigned.filter((p) => p.kelompok === k).length;
          return `<option value="${k}">${k} (sisa ${rem})</option>`;
        })
        .join("");
      if (prevVal && klps.includes(prevVal)) $("kelompokSelect").value = prevVal;
    } else {
      $("busQuickBar").classList.add("hidden");
      $("roomQuickBar").classList.remove("hidden");
    }

    const pMap = personMap();
    const selObj = selectedPersonId ? pMap.get(selectedPersonId) : null;
    $("selectedTip").textContent = selObj
      ? `Terpilih: ${selObj.name} → klik ${activeTab === "rooms" ? "kamar" : "bus"} tujuan`
      : "Klik nama untuk pilih cepat";

    const listEl = $("poolList");
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-slot" style="padding:16px;">${
        unassigned.length === 0 ? "Semua peserta sudah masuk! 🎉" : "Tidak ada nama yang cocok dengan filter."
      }</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((p) => {
        const catTag =
          p.category === "Murid"
            ? `<span class="tag tag-cls">${p.className}</span>`
            : p.category === "NCO"
            ? `<span class="tag tag-nco">NCO</span>`
            : p.category === "CNCO"
            ? `<span class="tag tag-cnco">CNCO</span>`
            : `<span class="tag tag-guru">Guru/Panitia</span>`;
        const klpTag = p.kelompok ? `<span class="tag tag-klp">${p.kelompok}</span>` : "";
        const selCls = selectedPersonId === p.id ? "selected" : "";
        return `
          <div class="p-card ${selCls}" draggable="true" data-person-id="${p.id}" data-from-type="pool" data-from-id="pool">
            <div class="p-info">
              <div class="p-name" title="${p.name}">${p.name}</div>
              <div class="p-meta">
                <span class="tag tag-${p.gender}">${p.gender}</span>
                ${catTag}
                ${klpTag}
              </div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderGlobalFind() {
    const q = globalFindQuery.trim().toLowerCase();
    const resEl = $("globalFindResult");
    if (!q) {
      resEl.textContent = "";
      return;
    }
    const matches = state.participants.filter((p) => p.name.toLowerCase().includes(q));
    if (matches.length === 0) {
      resEl.textContent = "Tidak ditemukan";
      return;
    }
    const rMap = getRoomAssignments();
    const bMap = getBusAssignments();
    const first = matches[0];
    const rm = rMap.get(first.id);
    const bs = bMap.get(first.id);
    const parts = [];
    parts.push(rm ? `Kamar ${rm.number}` : "Belum masuk kamar");
    parts.push(bs ? bs.name : "Belum masuk bus");
    resEl.textContent = `${first.name}: ${parts.join(" • ")}${matches.length > 1 ? ` (+${matches.length - 1} lain)` : ""}`;
  }

  function renderRooms() {
    const pMap = personMap();
    const q = globalFindQuery.trim().toLowerCase();
    const sections = [];
    const bySec = new Map();
    for (const r of state.rooms) {
      const sec = r.section || "Lainnya";
      if (!bySec.has(sec)) {
        sections.push(sec);
        bySec.set(sec, []);
      }
      bySec.get(sec).push(r);
    }

    $("roomsView").innerHTML = sections
      .map((sec) => {
        const list = bySec.get(sec);
        const secOcc = list.reduce((a, r) => a + r.members.length, 0);
        const secCap = list.reduce((a, r) => a + Number(r.capacity || 0), 0);

        const cardsHtml = list
          .map((rm) => {
            const members = rm.members.map((pid) => pMap.get(pid)).filter(Boolean);
            const cap = Number(rm.capacity || 0);
            const capCls = members.length > cap ? "over" : members.length === cap && cap > 0 ? "full" : "";

            // Gender validation
            const genders = new Set(members.map((m) => m.gender));
            let warnTxt = "";
            if (genders.size > 1) warnTxt = "Campur L/P!";
            else if (members.length > 0 && rm.gender && !genders.has(rm.gender)) {
              warnTxt = rm.gender === "L" ? "Khusus Putra (L)!" : "Khusus Putri (P)!";
            }

            const hasMatch = q && members.some((m) => m.name.toLowerCase().includes(q));
            const clickReady = selectedPersonId && rm.gender ? "click-ready" : "";

            const genderBadgeHtml = rm.gender
              ? `<button class="gender-mini-btn tag tag-${rm.gender}" data-toggle-room-gender="${rm.id}" title="Klik untuk ganti Putra / Putri">${rm.gender} &#8644;</button>`
              : "";

            const genderGateHtml = !rm.gender
              ? `
                <div class="gender-gate">
                  <div class="gender-gate-label">Pilih jenis kamar dulu:</div>
                  <div class="gender-choice-row">
                    <button type="button" class="gender-choice-btn btn-L" data-set-room-gender="${rm.id}" data-gender="L">&#9794; Putra (L)</button>
                    <button type="button" class="gender-choice-btn btn-P" data-set-room-gender="${rm.id}" data-gender="P">&#9792; Putri (P)</button>
                  </div>
                </div>
              `
              : members.length === 0
              ? `<button type="button" class="gender-reset-btn" data-reset-room-gender="${rm.id}" title="Kembalikan ke belum pilih jenis kamar (terkunci)">&#8634; Reset pilihan jenis kamar</button>`
              : "";

            const memberRows = members
              .map((m) => {
                const matched = q && m.name.toLowerCase().includes(q) ? "matched" : "";
                const subTag =
                  m.category === "Murid"
                    ? `<span class="tag tag-cls">${m.className}</span>`
                    : m.category === "NCO"
                    ? `<span class="tag tag-nco">NCO</span>`
                    : m.category === "CNCO"
                    ? `<span class="tag tag-cnco">CNCO</span>`
                    : `<span class="tag tag-guru">Guru</span>`;
                return `
                  <div class="member-pill ${matched}" draggable="true" data-person-id="${m.id}" data-from-type="room" data-from-id="${rm.id}">
                    <div class="member-pill-main">
                      <span class="tag tag-${m.gender}">${m.gender}</span>
                      <span class="member-pill-name" title="${m.name}">${m.name}</span>
                      ${subTag}
                    </div>
                    <button class="remove-btn" data-remove-person="${m.id}" data-mode="rooms" title="Keluarkan ke daftar belum masuk">&times;</button>
                  </div>
                `;
              })
              .join("");

            const emptyCount = Math.max(0, cap - members.length);
            const emptyRows = Array.from(
              { length: emptyCount },
              () => `<div class="empty-slot ${!rm.gender ? "locked" : ""}">${!rm.gender ? "Terkunci" : "Kosong"}</div>`
            ).join("");

            return `
              <div class="room-card ${clickReady} ${warnTxt ? "has-warning" : ""} ${hasMatch ? "match-highlight" : ""}" data-drop-zone="room" data-room-id="${rm.id}">
                <div class="room-hdr">
                  <div class="room-title-grp">
                    <input class="room-num-input" type="text" maxlength="16" data-room-num="${rm.id}" value="${(rm.number || "").replace(/"/g, "&quot;")}" title="Klik untuk ganti nomor/nama kamar">
                    ${genderBadgeHtml}
                    <span class="room-cap ${capCls}">${members.length}/${cap}</span>
                  </div>
                  <div class="room-tools">
                    <button class="icon-btn" data-room-cap="${rm.id}" data-delta="-1" title="Kurangi kapasitas" ${cap <= 1 ? "disabled" : ""}>-</button>
                    <button class="icon-btn" data-room-cap="${rm.id}" data-delta="1" title="Tambah kapasitas (maks. 3)" ${cap >= 3 ? "disabled" : ""}>+</button>
                    <button class="icon-btn del" data-delete-room="${rm.id}" title="Hapus kamar">&times;</button>
                  </div>
                </div>
                <div class="room-sub">
                  <input class="room-note-input" data-room-note="${rm.id}" value="${(rm.note || "").replace(/"/g, "&quot;")}" placeholder="Catatan kamar...">
                  ${warnTxt ? `<span class="warn-badge">⚠ ${warnTxt}</span>` : ""}
                </div>
                <div class="room-members">
                  ${genderGateHtml}
                  ${memberRows}
                  ${emptyRows}
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <div class="section-block">
            <div class="section-hdr">
              <h3>
                ${sec}
                <span style="font-size:12px;font-weight:600;color:#616d7e;">(${secOcc}/${secCap} terisi • ${list.length} kamar)</span>
              </h3>
              <button class="btn btn-sm btn-outline" data-add-room-section="${sec}" data-add-room-gender="">+ Tambah Kamar</button>
            </div>
            <div class="rooms-grid">${cardsHtml}</div>
          </div>
        `;
      })
      .join("");
  }

  function renderBuses() {
    const pMap = personMap();
    const q = globalFindQuery.trim().toLowerCase();

    $("busesView").innerHTML = state.buses
      .map((bus) => {
        const members = bus.members.map((pid) => pMap.get(pid)).filter(Boolean);
        const cap = Number(bus.capacity || 40);
        const guruCnt = members.filter((m) => m.category !== "Murid").length;
        const muridCnt = members.filter((m) => m.category === "Murid").length;
        const lCnt = members.filter((m) => m.gender === "L").length;
        const pCnt = members.filter((m) => m.gender === "P").length;
        const hasMatch = q && members.some((m) => m.name.toLowerCase().includes(q));
        const clickReady = selectedPersonId ? "click-ready" : "";

        const rowsHtml = members
          .map((m, idx) => {
            const matched = q && m.name.toLowerCase().includes(q) ? "matched" : "";
            const subTag =
              m.category === "Murid"
                ? `<span class="tag tag-cls">${m.className}</span>`
                : m.category === "NCO"
                ? `<span class="tag tag-nco">NCO</span>`
                : m.category === "CNCO"
                ? `<span class="tag tag-cnco">CNCO</span>`
                : `<span class="tag tag-guru">Guru</span>`;
            const klpTag = m.kelompok ? `<span class="tag tag-klp">${m.kelompok}</span>` : "";
            return `
              <div class="member-pill ${matched}" draggable="true" data-person-id="${m.id}" data-from-type="bus" data-from-id="${bus.id}">
                <div class="member-pill-main">
                  <span class="bus-row-num">${idx + 1}.</span>
                  <span class="tag tag-${m.gender}">${m.gender}</span>
                  <span class="member-pill-name" title="${m.name}">${m.name}</span>
                  ${subTag}
                  ${klpTag}
                </div>
                <button class="remove-btn" data-remove-person="${m.id}" data-mode="buses" title="Keluarkan dari bus">&times;</button>
              </div>
            `;
          })
          .join("");

        return `
          <div class="bus-col ${clickReady} ${hasMatch ? "match-highlight" : ""}" data-drop-zone="bus" data-bus-id="${bus.id}">
            <div class="bus-hdr">
              <h3>🚌 ${bus.name} (${members.length}/${cap})</h3>
              <div class="bus-cap-box">
                <span>Kursi:</span>
                <input class="bus-cap-input" type="number" min="10" max="65" value="${cap}" data-bus-cap="${bus.id}">
              </div>
            </div>
            <div class="bus-stats">
              <span>Guru/Panitia/NCO/CNCO: ${guruCnt}</span>
              <span>• Murid: ${muridCnt}</span>
              <span>• L: ${lCnt} / P: ${pCnt}</span>
            </div>
            <div class="bus-list">
              ${rowsHtml || `<div class="empty-slot" style="padding:24px;">Seret nama ke sini atau klik nama lalu klik bus ini</div>`}
            </div>
          </div>
        `;
      })
      .join("");
  }

  function render() {
    if (!state) return;
    renderSummary();
    renderFilterPills();
    renderSidebar();
    renderGlobalFind();
    if (activeTab === "rooms") {
      $("roomsView").classList.remove("hidden");
      $("busesView").classList.add("hidden");
      renderRooms();
    } else {
      $("roomsView").classList.add("hidden");
      $("busesView").classList.remove("hidden");
      renderBuses();
    }
    $("btnUndo").disabled = undoStack.length === 0;
  }

  // Event Delegation
  document.addEventListener("click", (e) => {
    const tabBtn = e.target.closest(".tab-btn");
    if (tabBtn) {
      activeTab = tabBtn.dataset.tab;
      selectedPersonId = null;
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === tabBtn));
      render();
      return;
    }

    const filterBtn = e.target.closest(".filter-pill");
    if (filterBtn) {
      activeFilter = filterBtn.dataset.filter;
      render();
      return;
    }

    const setGenBtn = e.target.closest("[data-set-room-gender]");
    if (setGenBtn) {
      e.stopPropagation();
      const rm = state.rooms.find((r) => r.id === setGenBtn.dataset.setRoomGender);
      const gen = setGenBtn.dataset.gender;
      if (rm && (gen === "L" || gen === "P")) {
        pushUndo();
        rm.gender = gen;
        render();
        saveToServer();
        showToast(`Kamar ${rm.number} diset ${gen === "L" ? "Putra (L)" : "Putri (P)"}.`);
      }
      return;
    }

    const togGenBtn = e.target.closest("[data-toggle-room-gender]");
    if (togGenBtn) {
      e.stopPropagation();
      const rm = state.rooms.find((r) => r.id === togGenBtn.dataset.toggleRoomGender);
      if (rm) {
        pushUndo();
        rm.gender = rm.gender === "L" ? "P" : "L";
        render();
        saveToServer();
        showToast(`Kamar ${rm.number} diganti ke ${rm.gender === "L" ? "Putra (L)" : "Putri (P)"}.`);
      }
      return;
    }

    const resetGenBtn = e.target.closest("[data-reset-room-gender]");
    if (resetGenBtn) {
      e.stopPropagation();
      const rm = state.rooms.find((r) => r.id === resetGenBtn.dataset.resetRoomGender);
      if (rm) {
        if (rm.members.length > 0) {
          showToast(`Kamar ${rm.number} masih terisi. Keluarkan penghuninya dulu untuk reset jenis kamar.`);
          return;
        }
        pushUndo();
        rm.gender = "";
        render();
        saveToServer();
        showToast(`Jenis kamar ${rm.number} direset (terkunci kembali).`);
      }
      return;
    }

    const rmBtn = e.target.closest("[data-remove-person]");
    if (rmBtn) {
      e.stopPropagation();
      const pid = rmBtn.dataset.removePerson;
      assignPerson(pid, "pool", "pool");
      return;
    }

    const capBtn = e.target.closest("[data-room-cap]");
    if (capBtn) {
      e.stopPropagation();
      const rm = state.rooms.find((r) => r.id === capBtn.dataset.roomCap);
      if (rm) {
        const next = Math.max(1, Math.min(3, Number(rm.capacity || 3) + Number(capBtn.dataset.delta)));
        if (next !== rm.capacity) {
          if (next < rm.members.length) {
            showToast(`Kamar ${rm.number} sudah terisi ${rm.members.length} orang. Keluarkan dulu sebelum mengurangi kapasitas.`);
            return;
          }
          pushUndo();
          rm.capacity = next;
          render();
          saveToServer();
        }
      }
      return;
    }

    const delRoomBtn = e.target.closest("[data-delete-room]");
    if (delRoomBtn) {
      e.stopPropagation();
      const rm = state.rooms.find((r) => r.id === delRoomBtn.dataset.deleteRoom);
      if (!rm) return;
      if (rm.members.length > 0 && !confirm(`Kamar ${rm.number} masih berisi ${rm.members.length} orang. Hapus kamar dan kembalikan penghuninya ke daftar belum masuk?`)) {
        return;
      }
      pushUndo();
      state.rooms = state.rooms.filter((r) => r.id !== rm.id);
      render();
      saveToServer();
      return;
    }

    const addRoomBtn = e.target.closest("[data-add-room-section]");
    if (addRoomBtn) {
      const sec = addRoomBtn.dataset.addRoomSection;
      const gen = addRoomBtn.dataset.addRoomGender;
      $("newRoomSection").value = sec;
      $("newRoomGender").value = gen;
      // Suggest next room number in section
      const nums = state.rooms
        .filter((r) => r.section === sec)
        .map((r) => parseInt(r.number, 10))
        .filter((n) => !Number.isNaN(n));
      $("newRoomNumber").value = nums.length ? String(Math.max(...nums) + 1) : "";
      $("newRoomCap").value = "3";
      $("newRoomNote").value = "";
      $("addRoomModal").classList.remove("hidden");
      $("newRoomNumber").focus();
      return;
    }

    const quickBusBtn = e.target.closest("[data-quick-bus]");
    if (quickBusBtn) {
      const klp = $("kelompokSelect").value;
      const busId = quickBusBtn.dataset.quickBus;
      if (!klp) return;
      const bMap = getBusAssignments();
      const candidates = state.participants.filter((p) => p.kelompok === klp && !bMap.has(p.id));
      if (candidates.length === 0) {
        showToast(`Semua anggota ${klp} sudah masuk bus.`);
        return;
      }
      pushUndo();
      for (const p of candidates) assignPerson(p.id, "bus", busId, false);
      render();
      saveToServer();
      showToast(`${candidates.length} anggota ${klp} dimasukkan ke ${busId.replace("_", " ").toUpperCase()}.`);
      return;
    }

    const poolCard = e.target.closest(".p-card");
    if (poolCard) {
      const pid = poolCard.dataset.personId;
      selectedPersonId = selectedPersonId === pid ? null : pid;
      render();
      return;
    }

    // Click-to-assign on room or bus when a pool card is selected
    if (selectedPersonId) {
      const roomCard = e.target.closest(".room-card");
      if (roomCard && !e.target.closest("input, button")) {
        assignPerson(selectedPersonId, "room", roomCard.dataset.roomId);
        return;
      }
      const busCol = e.target.closest(".bus-col");
      if (busCol && !e.target.closest("input, button")) {
        assignPerson(selectedPersonId, "bus", busCol.dataset.busId);
        return;
      }
    }
  });

  // Room number / note / capacity inputs
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches("[data-room-num], [data-room-note]")) {
      e.preventDefault();
      e.target.blur();
    }
  });

  document.addEventListener("change", (e) => {
    if (e.target.matches("[data-room-num]")) {
      const rm = state.rooms.find((r) => r.id === e.target.dataset.roomNum);
      if (!rm) return;
      const val = e.target.value.trim();
      if (!val) {
        showToast("Nomor/nama kamar tidak boleh kosong.");
        render();
        return;
      }
      if (val.toLowerCase() !== rm.number.toLowerCase() && state.rooms.some((r) => r.id !== rm.id && r.number.toLowerCase() === val.toLowerCase())) {
        showToast(`Kamar "${val}" sudah ada!`);
        render();
        return;
      }
      if (val !== rm.number) {
        pushUndo();
        rm.number = val;
        render();
        saveToServer();
        showToast(`Nama kamar diganti menjadi ${val}.`);
      }
    } else if (e.target.matches("[data-room-note]")) {
      const rm = state.rooms.find((r) => r.id === e.target.dataset.roomNote);
      if (rm && rm.note !== e.target.value) {
        pushUndo();
        rm.note = e.target.value;
        saveToServer();
      }
    } else if (e.target.matches("[data-bus-cap]")) {
      const bus = state.buses.find((b) => b.id === e.target.dataset.busCap);
      const val = Math.max(10, Math.min(65, parseInt(e.target.value, 10) || 40));
      if (bus && bus.capacity !== val) {
        pushUndo();
        bus.capacity = val;
        render();
        saveToServer();
      }
    }
  });

  // HTML5 Drag & Drop
  document.addEventListener("dragstart", (e) => {
    const card = e.target.closest("[data-person-id]");
    if (!card) return;
    dragPayload = {
      personId: card.dataset.personId,
      fromType: card.dataset.fromType,
      fromId: card.dataset.fromId,
    };
    card.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", card.dataset.personId);
  });

  document.addEventListener("dragend", () => {
    document.querySelectorAll(".dragging, .drag-over").forEach((el) => {
      el.classList.remove("dragging", "drag-over");
    });
    dragPayload = null;
  });

  document.addEventListener("dragover", (e) => {
    const zone = e.target.closest("[data-drop-zone]");
    if (!zone || !dragPayload) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    document.querySelectorAll(".drag-over").forEach((el) => {
      if (el !== zone) el.classList.remove("drag-over");
    });
    zone.classList.add("drag-over");
  });

  document.addEventListener("drop", (e) => {
    const zone = e.target.closest("[data-drop-zone]");
    if (!zone || !dragPayload) return;
    e.preventDefault();
    zone.classList.remove("drag-over");
    const kind = zone.dataset.dropZone;
    if (kind === "pool") {
      assignPerson(dragPayload.personId, "pool", "pool");
    } else if (kind === "room") {
      assignPerson(dragPayload.personId, "room", zone.dataset.roomId);
    } else if (kind === "bus") {
      assignPerson(dragPayload.personId, "bus", zone.dataset.busId);
    }
    dragPayload = null;
  });

  // Topbar / Sidebar controls
  $("poolSearch").addEventListener("input", (e) => {
    poolSearchQuery = e.target.value;
    renderSidebar();
  });
  $("globalFindInput").addEventListener("input", (e) => {
    globalFindQuery = e.target.value;
    renderGlobalFind();
    if (activeTab === "rooms") renderRooms();
    else renderBuses();
  });

  $("btnUndo").addEventListener("click", () => {
    if (undoStack.length === 0) return;
    state = undoStack.pop();
    selectedPersonId = null;
    render();
    saveToServer();
    showToast("Langkah terakhir dibatalkan.");
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.target.matches("input, textarea")) {
      e.preventDefault();
      $("btnUndo").click();
    }
  });

  function cleanDisplayName(name) {
    return String(name || "")
      .replace(/^(?:Dra|Drs)\.\s+/i, "")
      .replace(/,?\s+(?:S\.\w+\.?|M\.\w+\.?|A\.Md\.?|SE|ST|SH)\b.*$/i, "")
      .replace(/\s+/g, " ")
      .replace(/^[\s,]+|[\s,]+$/g, "");
  }

  function renderPrintSheet() {
    if (!state) return;
    const pMap = personMap();
    const sheet = $("printSheet");
    if (activeTab === "rooms") {
      const rooms = state.rooms || [];
      const rows = Math.ceil(rooms.length / 4);
      const fs = rows > 10 ? 7.8 : 8.6;
      const cards = rooms
        .map((rm) => {
          const members = (rm.members || []).map((id) => pMap.get(id)).filter(Boolean);
          const cap = Math.min(3, Number(rm.capacity || 3));
          const slots = Math.max(cap, members.length);
          const gen = rm.gender ? ` (${rm.gender})` : "";
          const note = rm.note ? ` - ${rm.note}` : "";
          const lines = Array.from({ length: slots }, (_, i) => {
            if (i < members.length) {
              const cls = i === 0 ? "print-room-line first" : "print-room-line";
              return `<div class="${cls}" style="font-size:${fs}px;">${cleanDisplayName(members[i].name)}</div>`;
            }
            return `<div class="print-room-line empty" style="font-size:${fs}px;">-</div>`;
          }).join("");
          return `
            <div class="print-room-box">
              <div class="print-room-hdr" style="font-size:${fs + 0.5}px;">${rm.number}${gen}${note}</div>
              <div class="print-room-body">${lines}</div>
            </div>
          `;
        })
        .join("");
      sheet.innerHTML = `
        <div class="print-rooms-grid">${cards}</div>
      `;
    } else {
      const buses = state.buses || [];
      const maxLen = Math.max(0, ...buses.map((b) => (b.members || []).length));
      const displayRows = Math.max(39, maxLen);
      const fs = displayRows > 41 ? 7.2 : 7.8;
      const ths = buses
        .map((b) => {
          const cnt = (b.members || []).length;
          const lbl = cnt ? `${b.name.toUpperCase()} (${cnt})` : b.name.toUpperCase();
          return `<th style="width:15px;font-size:${fs}px;">No</th><th style="font-size:${fs}px;">Peserta Retreat<br>${lbl}</th>`;
        })
        .join("");
      const trs = Array.from({ length: displayRows }, (_, r) => {
        const tds = buses
          .map((b) => {
            const m = (b.members || [])[r] ? pMap.get(b.members[r]) : null;
            const boldCls = r === 0 && m ? "first-row" : "";
            const noTxt = m ? r + 1 : `<span class="empty">-</span>`;
            const nmTxt = m ? cleanDisplayName(m.name) : `<span class="empty">-</span>`;
            return `<td class="${boldCls}" style="text-align:center;font-size:${fs}px;">${noTxt}</td><td class="${boldCls}" style="font-size:${fs}px;">${nmTxt}</td>`;
          })
          .join("");
        return `<tr class="${r % 2 === 1 ? "zebra" : ""}">${tds}</tr>`;
      }).join("");
      sheet.innerHTML = `
        <table class="print-bus-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>
      `;
    }
  }

  $("btnExportXlsx").addEventListener("click", () => {
    if (!state || !window.RetreatExporters) return;
    try {
      window.RetreatExporters.exportXlsx(state);
      showToast("Excel (.xlsx) berhasil dibuat.");
    } catch (err) {
      showToast("Gagal membuat Excel: " + err.message);
    }
  });

  $("btnExportDocx").addEventListener("click", () => {
    if (!state || !window.RetreatExporters) return;
    try {
      window.RetreatExporters.exportDocx(state);
      showToast("Word (.docx) berhasil dibuat.");
    } catch (err) {
      showToast("Gagal membuat Word: " + err.message);
    }
  });

  $("btnExportPdf").addEventListener("click", () => {
    if (!state || !window.RetreatExporters) return;
    try {
      window.RetreatExporters.exportPdf(state, activeTab);
      showToast("PDF (14 × 16,4 cm) berhasil dibuat.");
    } catch (err) {
      showToast("Gagal membuat PDF: " + err.message);
    }
  });

  $("btnExportPng").addEventListener("click", () => {
    if (!state || !window.RetreatExporters) return;
    try {
      window.RetreatExporters.exportPng(state, activeTab);
      showToast("PNG 300 DPI (14 × 16,4 cm) berhasil dibuat.");
    } catch (err) {
      showToast("Gagal membuat PNG: " + err.message);
    }
  });

  $("btnExportJson").addEventListener("click", () => {
    if (!state) return;
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Susunan_Kamar_Bus_Retreat_2027_Backup.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast("Backup (.json) berhasil diunduh.");
  });

  $("btnImportJson").addEventListener("click", () => {
    $("importJsonInput").value = "";
    $("importJsonInput").click();
  });

  $("importJsonInput").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt);
      if (
        !parsed ||
        typeof parsed !== "object" ||
        !Array.isArray(parsed.participants) ||
        !Array.isArray(parsed.rooms) ||
        !Array.isArray(parsed.buses)
      ) {
        throw new Error("Format file tidak valid (wajib memiliki participants, rooms, dan buses).");
      }
      pushUndo();
      state = parsed;
      selectedPersonId = null;
      render();
      saveToServer();
      showToast(`Data berhasil dimuat dari ${file.name}.`);
    } catch (err) {
      showToast("Gagal memuat .json: " + err.message);
    } finally {
      e.target.value = "";
    }
  });

  window.addEventListener("beforeprint", renderPrintSheet);
  $("btnPrint").addEventListener("click", () => {
    renderPrintSheet();
    window.print();
  });

  $("btnAddPerson").addEventListener("click", () => {
    $("addPersonForm").reset();
    $("addPersonModal").classList.remove("hidden");
    $("newPersonName").focus();
  });
  $("btnCancelAddPerson").addEventListener("click", () => $("addPersonModal").classList.add("hidden"));
  $("addPersonForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("newPersonName").value.trim();
    if (!name) return;
    const cat = $("newPersonCat").value;
    const gender = $("newPersonGender").value;
    const role = $("newPersonRole").value.trim() || cat;
    const kelompok = $("newPersonKelompok").value.trim().toUpperCase();
    pushUndo();
    const newId = `p_custom_${Date.now()}`;
    state.participants.push({
      id: newId,
      name,
      category: cat,
      className: cat === "Murid" ? role : "",
      role,
      gender,
      kelompok,
    });
    $("addPersonModal").classList.add("hidden");
    render();
    saveToServer();
    showToast(`Ditambahkan: ${name}`);
  });

  $("btnCancelAddRoom").addEventListener("click", () => $("addRoomModal").classList.add("hidden"));
  $("addRoomForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const num = $("newRoomNumber").value.trim();
    const sec = $("newRoomSection").value;
    const gen = $("newRoomGender").value;
    const cap = Math.max(1, Math.min(3, parseInt($("newRoomCap").value, 10) || 3));
    const note = $("newRoomNote").value.trim();
    if (!num) return;
    if (state.rooms.some((r) => r.number.toLowerCase() === num.toLowerCase())) {
      showToast(`Kamar ${num} sudah ada!`);
      return;
    }
    pushUndo();
    const newRoom = {
      id: `r_${num}_${Date.now()}`,
      number: num,
      section: sec,
      gender: gen,
      capacity: cap,
      note,
      members: [],
    };
    // Insert right after the last room of the same section
    let lastIdx = -1;
    state.rooms.forEach((r, i) => {
      if (r.section === sec) lastIdx = i;
    });
    if (lastIdx >= 0) state.rooms.splice(lastIdx + 1, 0, newRoom);
    else state.rooms.push(newRoom);
    $("addRoomModal").classList.add("hidden");
    render();
    saveToServer();
    showToast(`Kamar ${num} ditambahkan.`);
  });

  $("btnAutoDistribute").addEventListener("click", () => {
    const bMap = getBusAssignments();
    const unassigned = state.participants.filter((p) => !bMap.has(p.id));
    if (unassigned.length === 0) {
      showToast("Semua peserta sudah masuk bus.");
      return;
    }
    if (!confirm(`Bagi rata ${unassigned.length} peserta yang belum masuk ke 3 bus secara otomatis? (Anda tetap bisa geser/ubah manual sesudahnya)`)) {
      return;
    }
    pushUndo();
    // Balance staff first, then students by kelompok
    const staff = unassigned.filter((p) => p.category !== "Murid");
    const murids = unassigned.filter((p) => p.category === "Murid").sort((a, b) => (a.kelompok || "").localeCompare(b.kelompok || ""));
    const pickSmallestBus = () =>
      state.buses.slice().sort((a, b) => a.members.length - b.members.length)[0];
    for (const p of [...staff, ...murids]) {
      pickSmallestBus().members.push(p.id);
    }
    render();
    saveToServer();
    showToast(`${unassigned.length} peserta berhasil dibagi rata ke 3 bus.`);
  });

  $("btnResetRooms").addEventListener("click", () => {
    if (!confirm("Kosongkan semua isi kamar? (Daftar nama tetap aman, hanya penghuninya dikeluarkan)")) return;
    pushUndo();
    for (const r of state.rooms) r.members = [];
    render();
    saveToServer();
  });

  $("btnResetTab").addEventListener("click", () => {
    if (!confirm("Kosongkan semua isi Bus A, B, dan C?")) return;
    pushUndo();
    for (const b of state.buses) b.members = [];
    render();
    saveToServer();
  });

  async function init() {
    if (window.location.hash === "#buses") {
      activeTab = "buses";
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === "buses"));
    }
    try {
      const savedRaw = localStorage.getItem(STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (
          parsed &&
          typeof parsed === "object" &&
          Array.isArray(parsed.participants) &&
          Array.isArray(parsed.rooms) &&
          Array.isArray(parsed.buses)
        ) {
          state = parsed;
          let migrated = false;
          const zef = state.participants.find((p) => p.id === "p_049" && p.category === "NCO");
          if (zef) {
            zef.category = "Guru/Panitia";
            zef.role = "PD (Panitia)";
            migrated = true;
          }
          const charlotte = state.participants.find((p) => p.id === "p_097" && p.category !== "CNCO");
          if (charlotte) {
            charlotte.category = "CNCO";
            charlotte.role = "CNCO";
            migrated = true;
          }
          const helious = state.participants.find(
            (p) =>
              p.id === "p_117" ||
              String(p.name || "").trim().toLowerCase() === "helious" ||
              String(p.name || "").trim().toLowerCase() === "helious putra laurence"
          );
          if (!helious) {
            state.participants.push({
              id: "p_117",
              name: "Helious Putra Laurence",
              category: "CNCO",
              className: "",
              role: "CNCO",
              gender: "L",
              kelompok: "",
            });
            migrated = true;
          } else if (helious.name !== "Helious Putra Laurence" || helious.category !== "CNCO" || helious.gender !== "L") {
            helious.name = "Helious Putra Laurence";
            helious.category = "CNCO";
            helious.role = "CNCO";
            helious.gender = "L";
            migrated = true;
          }
          const hadRafael = state.participants.some((p) => p.id === "p_090");
          if (hadRafael) {
            state.participants = state.participants.filter((p) => p.id !== "p_090");
            for (const r of state.rooms) {
              if (Array.isArray(r.members)) r.members = r.members.filter((id) => id !== "p_090");
            }
            for (const b of state.buses) {
              if (Array.isArray(b.members)) b.members = b.members.filter((id) => id !== "p_090");
            }
            migrated = true;
          }
          if (migrated) saveToServer();
          render();
          const hhmmss = (state.updatedAt || "").slice(11, 19);
          $("saveStatus").textContent = hhmmss ? `Tersimpan (${hhmmss})` : "Tersimpan di browser";
          return;
        }
      }
    } catch (_) {
      // Fallback ke data awal JSON jika localStorage kosong atau tidak dapat dibaca
    }
    try {
      const res = await fetch("./initial-state.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state = await res.json();
      render();
      saveToServer();
    } catch (err) {
      showToast("Gagal memuat data awal: " + err.message);
    }
  }

  init();
})();
